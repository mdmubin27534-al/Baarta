import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { z } from 'zod'
import { api, supabase, type Profile } from './api'
import { DISTRICTS, Form, password, required } from './forms'
import { Screen } from './pages'

type List<T> = { data: T[]; meta: { total: number } }
type Center = { id: string; name: string; org: string; district: string; address: string }

export function Nav() {
  return <nav className="btn-row" aria-label="Main">
    {[['', 'Home'], ['/centers', 'Centers'], ['/donate', 'Donate'], ['/notifications', 'Alerts'], ['/profile', 'Profile']].map(([to, label]) =>
      <NavLink key={label} to={`/citizen${to}`} end className="btn-sm aria-[current=page]:font-bold">{label}</NavLink>)}
  </nav>
}

export function Pager({ page, total, set }: { page: number; total: number; set: (p: number) => void }) {
  return <div className="btn-row">
    <button className="btn-sm" disabled={page === 1} onClick={() => set(page - 1)}>Previous</button>
    <button className="btn-sm" disabled={page * 20 >= total} onClick={() => set(page + 1)}>Next</button>
  </div>
}

export function State({ q, empty }: { q: { isPending: boolean; error: Error | null; data?: List<unknown> }; empty: string }) {
  if (q.isPending) return <p role="status">Loading…</p>
  if (q.error) return <p role="alert">{q.error.message}</p>
  return q.data?.data.length ? null : <p className="empty-issues">{empty}</p>
}

export function Centers() {
  const [district, setDistrict] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const centers = useQuery({
    queryKey: ['centers', district, search, page],
    queryFn: () => api<List<Center>>(`/centers?${new URLSearchParams({ district, q: search, page: String(page) })}`),
  })
  return <Screen title="Relief centers"><Nav />
    <div className="filter-row">
      <select className="field-input" aria-label="District" value={district} onChange={e => { setDistrict(e.target.value); setPage(1) }}>
        <option value="">All districts</option>{DISTRICTS.map(d => <option key={d}>{d}</option>)}
      </select>
      <input className="field-input" aria-label="Search by name" placeholder="Search by name" maxLength={100} value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
    </div>
    <State q={centers} empty="No verified centers match." />
    {centers.data?.data.map(c => <div className="card" key={c.id}><div className="card-title">{c.name}</div><div className="card-sub">{c.org}, {c.address}, {c.district}</div></div>)}
    <Pager page={page} total={centers.data?.meta.total ?? 0} set={setPage} />
    <h2 className="sect-label">Suggest a center</h2>
    <Form schema={z.object({ name: required.max(150), org: required.max(150), district: required, address: required.max(300) })}
      fields={[{ name: 'name', label: 'Center name' }, { name: 'org', label: 'Organization' }, { name: 'district', label: 'Center district', options: DISTRICTS }, { name: 'address', label: 'Address' }]}
      submit="Send for review" onSubmit={async v => { await api('/centers/submissions', 'POST', v); return 'Sent. It appears after an admin verifies it.' }} />
  </Screen>
}

const ITEMS = [['water', 'Water', 20], ['food', 'Food packs', 60], ['candles', 'Candles', 15]] as const

export function Donate() {
  const client = useQueryClient()
  const [qty, setQty] = useState({ water: 0, food: 0, candles: 0 })
  const [center, setCenter] = useState('')
  // shortcut: first 100 verified centers; add search here once there are more
  const centers = useQuery({ queryKey: ['centers', 'all'], queryFn: () => api<List<Center>>('/centers?size=100') })
  const history = useQuery({ queryKey: ['donations'], queryFn: () => api<List<{ id: string; center_name: string; total_bdt: number; created_at: string }>>('/donations/my') })
  const pledge = useMutation({
    mutationFn: () => api('/donations', 'POST', { ...qty, center_id: center || null }),
    onSuccess: () => { setQty({ water: 0, food: 0, candles: 0 }); return client.invalidateQueries({ queryKey: ['donations'] }) },
  })
  const total = ITEMS.reduce((sum, [key, , price]) => sum + qty[key] * price, 0)
  return <Screen title="Pledge supplies"><Nav />
    <p>This records a pledge. No payment is taken.</p>
    {ITEMS.map(([key, label, price]) => <label className="donate-row" key={key}>
      <span className="donate-lbl">{label} (BDT {price} each)</span>
      <input className="donate-input" type="number" min={0} max={100000} value={qty[key]}
        onChange={e => setQty({ ...qty, [key]: Math.min(100000, Math.max(0, Math.floor(Number(e.target.value)) || 0)) })} />
    </label>)}
    <select className="field-input" aria-label="Relief center" value={center} onChange={e => setCenter(e.target.value)}>
      <option value="">General relief pool</option>{centers.data?.data.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
    <div className="total-box"><span className="total-lbl">Estimated total</span><span className="total-val">BDT {total}</span></div>
    <button className="btn btn-primary" disabled={!total || pledge.isPending} onClick={() => pledge.mutate()}>Record pledge</button>
    <p role="status">{pledge.isSuccess ? 'Pledge recorded.' : pledge.error?.message}</p>
    <h2 className="sect-label">My pledges</h2>
    <State q={history} empty="No pledges yet." />
    {history.data?.data.map(d => <div className="card" key={d.id}><div className="card-title">{d.center_name}</div><div className="card-sub">BDT {d.total_bdt}, {new Date(d.created_at).toLocaleDateString()}</div></div>)}
  </Screen>
}

export function Notifications({ nav = <Nav /> }: { nav?: ReactNode }) {
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const list = useQuery({ queryKey: ['notifications', page], queryFn: () => api<List<{ id: string; message: string; read_at: string | null }>>(`/notifications?page=${page}`) })
  const read = useMutation({ mutationFn: (id: string) => api(`/notifications/${id}/read`, 'PATCH'), onSuccess: () => client.invalidateQueries({ queryKey: ['notifications'] }) })
  return <Screen title="Notifications">{nav}
    <State q={list} empty="No notifications." />
    {read.error && <p role="alert">{read.error.message}</p>}
    {list.data?.data.map(n => <div className="card" key={n.id}>{n.message}
      {!n.read_at && <button className="btn-sm" onClick={() => read.mutate(n.id)}>Mark as read</button>}</div>)}
    <Pager page={page} total={list.data?.meta.total ?? 0} set={setPage} />
  </Screen>
}

export function ProfilePage({ profile }: { profile: Profile }) {
  const client = useQueryClient()
  return <Screen title="My profile"><Nav />
    <Form values={{ full_name: profile.full_name, phone: profile.phone, district: profile.district ?? '' }}
      schema={z.object({ full_name: required.max(100), phone: z.string().max(30), district: required })}
      fields={[{ name: 'full_name', label: 'Full name' }, { name: 'phone', label: 'Phone' }, { name: 'district', label: 'District', options: DISTRICTS }]}
      submit="Save profile" onSubmit={async v => { await api('/profiles/me', 'PATCH', v); await client.invalidateQueries({ queryKey: ['me'] }); return 'Profile saved.' }} />
    <h2 className="sect-label">Change password</h2>
    <Form schema={z.object({ current: required, password })}
      fields={[{ name: 'current', label: 'Current password', type: 'password' }, { name: 'password', label: 'New password', type: 'password' }]}
      submit="Change password" onSubmit={async v => {
        const email = (await supabase.auth.getSession()).data.session!.user.email!
        if ((await supabase.auth.signInWithPassword({ email, password: v.current })).error) throw new Error('Current password is incorrect.')
        const { error } = await supabase.auth.updateUser({ password: v.password })
        if (error) throw error
        return 'Password changed.'
      }} />
  </Screen>
}

export function Attachments({ id, canUpload = true }: { id: string; canUpload?: boolean }) {
  const client = useQueryClient()
  const list = useQuery({ queryKey: ['reports', id, 'files'], queryFn: () => api<{ data: { id: string; url: string }[] }>(`/reports/${id}/attachments`) })
  const upload = useMutation({
    mutationFn: (file: File) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
        return Promise.reject(new Error('Choose a JPEG, PNG or WebP image up to 5 MB.'))
      const body = new FormData()
      body.append('file', file)
      return api(`/reports/${id}/attachments`, 'POST', body)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['reports', id, 'files'] }),
  })
  return <section>
    {list.data?.data.map((a, i) => <a key={a.id} href={a.url} target="_blank" rel="noreferrer"><img className="max-w-full" src={a.url} alt={`Report photo ${i + 1}`} /></a>)}
    {canUpload && <label className="field-label">Add a photo
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={upload.isPending} onChange={e => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
    </label>}
    <p role="status">{upload.isPending ? 'Uploading…' : (upload.error ?? list.error)?.message}</p>
  </section>
}
