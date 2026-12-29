import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { z } from 'zod'
import { api, supabase, type Report } from './api'
import { Pager, State } from './citizen'
import { DISTRICTS, Form, email, required } from './forms'
import { Card, ReportDetail, Screen } from './pages'

type List = { data: any[]; meta: { total: number } }

function useAction() {
  const client = useQueryClient()
  return useMutation({ mutationFn: ([path, method, body]: [string, string, unknown?]) => api(path, method, body), onSuccess: () => client.invalidateQueries() })
}
const Failed = ({ error }: { error: Error | null }) => error && <p role="alert">{error.message}</p>

export const StaffNav = () => <nav className="btn-row"><Link className="btn-sm" to="/authority">Reports</Link>
  <Link className="btn-sm" to="/authority/notifications">Alerts</Link>
  <button className="btn-sm" onClick={() => supabase.auth.signOut()}>Sign out</button></nav>

function Stats({ data }: { data?: Record<string, number> }) {
  return <div className="stats-grid">{Object.entries(data ?? {}).map(([k, v]) => <div className="stat-box" key={k}><div className="stat-num">{v}</div><div className="stat-lbl">{k.replace('_', ' ')}</div></div>)}</div>
}

function Reports({ base }: { base: string }) {
  const [f, setF] = useState({ district: '', status: '', q: '' })
  const [page, setPage] = useState(1)
  const set = (change: Partial<typeof f>) => { setF({ ...f, ...change }); setPage(1) }
  const params = new URLSearchParams({ page: String(page) })
  Object.entries(f).forEach(([k, v]) => v && params.set(k, v))
  const list = useQuery({ queryKey: ['reports', params.toString()], queryFn: () => api<List>(`/reports?${params}`) })
  return <>
    <div className="filter-row">
      <select className="field-input" aria-label="District" value={f.district} onChange={e => set({ district: e.target.value })}><option value="">All my districts</option>{DISTRICTS.map(d => <option key={d}>{d}</option>)}</select>
      <select className="field-input" aria-label="Status" value={f.status} onChange={e => set({ status: e.target.value })}><option value="">All statuses</option>{['Critical', 'Pending', 'Rescue sent', 'Resolved'].map(s => <option key={s}>{s}</option>)}</select>
    </div>
    <input className="field-input" aria-label="Search reports" placeholder="Search titles" maxLength={100} value={f.q} onChange={e => set({ q: e.target.value })} />
    <State q={list} empty="No reports match." />
    {list.data?.data.map((r: Report) => <Link key={r.id} to={`${base}/reports/${r.id}`} className="block no-underline"><Card r={r} /></Link>)}
    <Pager page={page} total={list.data?.meta.total ?? 0} set={setPage} />
  </>
}

export function AuthorityHome() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api<{ data: Record<string, number> }>('/authority/dashboard') })
  return <Screen title="Authority dashboard"><StaffNav /><Failed error={stats.error} /><Stats data={stats.data?.data} /><Reports base="/authority" /></Screen>
}

export function StaffReport({ back }: { back: string }) {
  const act = useAction()
  return <ReportDetail back={back} actions={r => <>
    <div className="btn-row">{['Rescue sent', 'Resolved'].map(status => <button key={status} className="resp-btn"
      disabled={act.isPending || r.status === 'Resolved' || r.status === status}
      onClick={() => confirm(`Mark this report "${status}"?`) && act.mutate([`/reports/${r.id}/status`, 'PATCH', { status }])}>{status}</button>)}</div>
    <Failed error={act.error} />
    <Form schema={z.object({ note: required.max(2000) })} fields={[{ name: 'note', label: 'Response note' }]} submit="Save note"
      onSubmit={async v => { await act.mutateAsync([`/reports/${r.id}/notes`, 'POST', v]); return 'Note saved.' }} />
  </>} />
}

function Table({ path, empty, render }: { path: string; empty: string; render: (row: any) => React.ReactNode }) {
  const [page, setPage] = useState(1)
  const list = useQuery({ queryKey: [path, page], queryFn: () => api<List>(`${path}${path.includes('?') ? '&' : '?'}page=${page}`) })
  return <><State q={list} empty={empty} />{list.data?.data.map(row => <div className="card" key={row.id}>{render(row)}</div>)}
    <Pager page={page} total={list.data?.meta.total ?? 0} set={setPage} /></>
}

function Analytics() {
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => api<{ data: any }>('/admin/analytics') })
  const d = q.data?.data
  if (!d) return <p role="status">{q.error?.message ?? 'Loading…'}</p>
  const items = ['water', 'food', 'candles'].map(name => ({ name, pledged: d.donations[name] }))
  return <><h2 className="sect-label">Reports</h2><Stats data={d.reports} />
    <h2 className="sect-label">Pledged supplies (BDT {d.donations.total_bdt} from {d.donations.count} pledges)</h2>
    <ResponsiveContainer width="100%" height={180}><BarChart data={items}><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="pledged" fill="#2563eb" /></BarChart></ResponsiveContainer>
    <h2 className="sect-label">Centers</h2><Stats data={{ ...d.centers, pending_submissions: d.pending_submissions }} /></>
}

function User({ u }: { u: any }) {
  const act = useAction()
  const districts = useQuery({ queryKey: ['districts', u.id], enabled: u.role === 'authority', queryFn: () => api<{ data: string[] }>(`/admin/users/${u.id}/districts`) })
  return <><div className="card-title">{u.full_name || u.email}</div><div className="card-sub">{u.email}{u.is_active ? '' : ' (disabled)'}</div>
    <select className="field-input" aria-label={`Role of ${u.email}`} value={u.role} onChange={e => confirm(`Change role to ${e.target.value}?`) && act.mutate([`/admin/users/${u.id}/role`, 'PATCH', { role: e.target.value }])}>
      {['citizen', 'authority', 'admin'].map(r => <option key={r}>{r}</option>)}</select>
    {u.role === 'authority' && districts.data && <select multiple className="field-input" aria-label={`Districts of ${u.email}`} value={districts.data.data}
      onChange={e => act.mutate([`/admin/users/${u.id}/districts`, 'PUT', { districts: Array.from(e.target.selectedOptions, o => o.value) }])}>{DISTRICTS.map(d => <option key={d}>{d}</option>)}</select>}
    <button className="btn-sm" onClick={() => confirm('Change account access?') && act.mutate([`/admin/users/${u.id}/status`, 'POST', { is_active: !u.is_active }])}>{u.is_active ? 'Disable' : 'Enable'}</button>
    <Failed error={act.error} /></>
}

const centerSchema = z.object({ name: required, org: required, district: required, address: required })
const centerFields = [{ name: 'name', label: 'Center name' }, { name: 'org', label: 'Organization' }, { name: 'district', label: 'District', options: DISTRICTS }, { name: 'address', label: 'Address' }]
const qaSchema = z.object({ question: required, keyword: required, answer: required })
const qaFields = [{ name: 'question', label: 'Question' }, { name: 'keyword', label: 'Keywords, comma separated' }, { name: 'answer', label: 'Answer' }]

function Editable({ row, path, schema, fields, title }: { row: any; path: string; schema: typeof centerSchema | typeof qaSchema; fields: typeof qaFields; title: string }) {
  const act = useAction()
  const [edit, setEdit] = useState(false)
  return <><div className="card-title">{title}</div><Failed error={act.error} />
    <button className="btn-sm" onClick={() => setEdit(!edit)}>{edit ? 'Close' : 'Edit'}</button>
    <button className="btn-sm danger" onClick={() => confirm(`Delete "${title}"?`) && act.mutate([`${path}/${row.id}`, 'DELETE'])}>Delete</button>
    {edit && <Form schema={schema} fields={fields} values={row} submit="Save changes" onSubmit={async v => { await act.mutateAsync([`${path}/${row.id}`, 'PATCH', v]); setEdit(false) }} />}</>
}

function Centers() {
  const act = useAction()
  return <><h2 className="sect-label">Submissions</h2><Failed error={act.error} />
    <Table path="/centers/submissions" empty="No submissions." render={s => <><div className="card-title">{s.name}</div><div className="card-sub">{s.org}, {s.address}, {s.district}: {s.status}</div>
      {s.status === 'Pending' && ['Verified', 'Rejected'].map(status => <button key={status} className="btn-sm" onClick={() => act.mutate([`/centers/submissions/${s.id}`, 'PATCH', { status }])}>{status === 'Verified' ? 'Verify' : 'Reject'}</button>)}</>} />
    <h2 className="sect-label">Verified centers</h2>
    <Table path="/centers" empty="No centers." render={c => <Editable row={c} path="/centers" schema={centerSchema} fields={centerFields} title={c.name} />} />
    <h2 className="sect-label">Add a center</h2>
    <Form schema={centerSchema} fields={centerFields} submit="Add center" onSubmit={async v => { await act.mutateAsync(['/centers', 'POST', v]); return 'Center added.' }} /></>
}

function Chatbot() {
  const act = useAction()
  const list = useQuery({ queryKey: ['qa'], queryFn: () => api<List>('/chatbot/entries') })
  return <><State q={list} empty="No entries yet." /><Failed error={act.error} />
    {list.data?.data.map(e => <div className="card" key={e.id}><Editable row={e} path="/chatbot/entries" schema={qaSchema} fields={qaFields} title={e.question} />
      <button className="btn-sm" onClick={() => act.mutate([`/chatbot/entries/${e.id}`, 'PATCH', { status: e.status === 'Active' ? 'Disabled' : 'Active' }])}>{e.status === 'Active' ? 'Deactivate' : 'Activate'}</button></div>)}
    <h2 className="sect-label">Add an answer</h2>
    <Form schema={qaSchema} fields={qaFields} submit="Add answer" onSubmit={async v => { await act.mutateAsync(['/chatbot/entries', 'POST', v]); return 'Answer added.' }} /></>
}

function Users() {
  const act = useAction()
  return <><Table path="/admin/users" empty="No users." render={u => <User u={u} />} />
    <h2 className="sect-label">Invite staff</h2>
    <Form schema={z.object({ full_name: required, email, role: required, district: z.string() })}
      fields={[{ name: 'full_name', label: 'Full name' }, { name: 'email', label: 'Email' }, { name: 'role', label: 'Role', options: ['authority', 'admin'] }, { name: 'district', label: 'First district (authorities)', options: DISTRICTS }]}
      submit="Send invitation" onSubmit={async ({ district, ...v }) => { await act.mutateAsync(['/admin/users', 'POST', { ...v, districts: district ? [district] : [] }]); return 'Invitation sent.' }} /></>
}

const TABS = {
  Analytics: () => <Analytics />, Users: () => <Users />, Centers: () => <Centers />, Chatbot: () => <Chatbot />, Reports: () => <Reports base="/admin" />,
  'Audit log': () => <Table path="/admin/audit-logs" empty="No activity yet." render={a => <>{new Date(a.created_at).toLocaleString()}: {a.action} on {a.table_name}<div className="card-sub">By {a.actor_id ?? 'system'}, record {a.row_id}</div></>} />,
}

export function Admin() {
  const [tab, setTab] = useState<keyof typeof TABS>('Analytics')
  return <Screen title="Admin dashboard">
    <div className="admin-tabs flex-wrap">{(Object.keys(TABS) as (keyof typeof TABS)[]).map(t => <button key={t} className={`atab ${t === tab ? 'active' : ''}`} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div key={tab}>{TABS[tab]()}</div>
    <button className="btn btn-outline" onClick={() => supabase.auth.signOut()}>Sign out</button>
  </Screen>
}
