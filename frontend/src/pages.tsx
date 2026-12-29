import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { api, supabase, type Profile, type Report } from './api'
import { useAuth } from './auth'
import { Attachments, Nav } from './citizen'
import { DISTRICTS, Form, email, password, required } from './forms'

export function Landing() {
  return <Screen title="Welcome to Bartaa">
    <p>Report flood emergencies, find verified relief centers and pledge supplies.</p>
    <p><strong>In immediate danger, call 999.</strong></p>
    <Link className="btn btn-primary block text-center no-underline" to="/signin">Sign in</Link>
    <Link className="btn btn-outline block text-center no-underline" to="/signup">Sign up</Link>
    <p className="link-txt"><Link to="/terms">Terms</Link> and <Link to="/privacy">privacy</Link></p>
  </Screen>
}
const LEGAL = {
  Terms: ['Draft, not yet legally reviewed.', 'Bartaa is not an emergency service and cannot promise a response. In immediate danger call 999.', 'Submit only truthful reports. Misuse may disable your account.', 'A donation pledge is a statement of intent, not a payment.'],
  Privacy: ['Draft, not yet legally reviewed.', 'We store your name, email, phone, district, reports, photos and pledges.', 'Your reports are visible to you, authorities assigned to that district and administrators.', 'Administrators can see account details and pledges.'],
}
export function Legal({ name }: { name: keyof typeof LEGAL }) {
  return <Screen title={name}>{LEGAL[name].map(t => <p key={t}>{t}</p>)}<Link to="/">Back</Link></Screen>
}
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return <main className="page-wrapper"><div className="phone-frame">
    <div className="hero"><h1 className="hero-title">{title}</h1></div>
    <div className="form-body">{children}</div>
  </div></main>
}
const check = ({ error }: { error: Error | null }) => { if (error) throw error }
const emailField = { name: 'email', label: 'Email address', type: 'email' }
const passwordField = { name: 'password', label: 'Password', type: 'password' }

export function SignIn() {
  const { profile } = useAuth()
  if (profile) return <Navigate to={`/${profile.role}`} replace />
  return <Screen title="Welcome back">
    <Form schema={z.object({ email, password: required })} fields={[emailField, passwordField]} submit="Sign in"
      onSubmit={async v => check(await supabase.auth.signInWithPassword(v))} />
    <p className="link-txt"><Link to="/forgot-password">Forgot password?</Link></p>
    <p className="link-txt">No account? <Link to="/signup">Sign up</Link></p>
  </Screen>
}
export function SignUp() {
  const { profile } = useAuth()
  if (profile) return <Navigate to={`/${profile.role}`} replace />
  return <Screen title="Create your account">
    <Form schema={z.object({ full_name: required, email, phone: z.string().max(30), district: required, password })}
      fields={[{ name: 'full_name', label: 'Full name' }, emailField, { name: 'phone', label: 'Phone (optional)' },
        { name: 'district', label: 'District', options: DISTRICTS }, passwordField]}
      submit="Create account"
      onSubmit={async ({ email, password, ...data }) => {
        check(await supabase.auth.signUp({ email, password, options: { data } }))
        return 'Account request sent. If asked, confirm your email, then sign in.'
      }} />
    <p className="link-txt"><Link to="/signin">Sign in</Link></p>
  </Screen>
}
export function Forgot() {
  return <Screen title="Reset your password">
    <Form schema={z.object({ email })} fields={[emailField]} submit="Send reset link" onSubmit={async v => {
      check(await supabase.auth.resetPasswordForEmail(v.email, { redirectTo: `${location.origin}/reset-password` }))
      return 'If that account exists, a reset link is on its way.'
    }} />
    <p className="link-txt"><Link to="/signin">Sign in</Link></p>
  </Screen>
}
export function Reset() {
  return <Screen title="Choose a new password">
    <Form schema={z.object({ password })} fields={[passwordField]} submit="Save password" onSubmit={async v => {
      check(await supabase.auth.updateUser(v))
      return 'Password saved.'
    }} />
    <p className="link-txt"><Link to="/signin">Continue</Link></p>
  </Screen>
}
export function Card({ r }: { r: Report }) {
  return <div className="card"><div className="card-title">{r.title}</div>
    <div className="card-sub">{r.district}, {r.category}, {new Date(r.created_at).toLocaleString()}</div>
    <span className={`badge badge-${{ Critical: 'red', Resolved: 'green', 'Rescue sent': 'blue' }[r.status] ?? 'amber'}`}>{r.status}</span>
    {r.authority_note && <div className="authority-note">Authority note: {r.authority_note}</div>}</div>
}
const CATEGORIES = ['Rescue needed', 'Medical emergency', 'Road blocked', 'Food & water shortage', 'Shelter capacity']

export function Citizen({ profile }: { profile: Profile }) {
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [reply, setReply] = useState('')
  const reports = useQuery({ queryKey: ['reports', page], queryFn: () => api<{ data: Report[]; meta: { total: number } }>(`/reports?page=${page}&size=10`) })
  return <Screen title={`Hi, ${profile.full_name || 'there'}`}>
    <Nav />
    <div className="alert-bar">In immediate danger? Call 999.</div>
    <h2 className="sect-label">Flood assistant</h2>
    {reply && <p className="msg-bot" role="status">{reply}</p>}
    <Form schema={z.object({ message: required.max(500) })} fields={[{ name: 'message', label: 'Your question' }]} submit="Ask"
      onSubmit={async v => setReply((await api<{ data: { reply: string } }>('/chatbot/ask', 'POST', v)).data.reply)} />
    <h2 className="sect-label">Report a flood issue</h2>
    <Form schema={z.object({ category: required, title: required.max(200), district: required, address: z.string().max(300), description: z.string().max(5000), urgent: z.boolean() })}
      fields={[{ name: 'category', label: 'Category', options: CATEGORIES }, { name: 'title', label: 'Issue summary' },
        { name: 'district', label: 'District', options: DISTRICTS }, { name: 'address', label: 'Location or landmark' },
        { name: 'description', label: 'Description' }, { name: 'urgent', label: 'Urgent: life is in danger', type: 'checkbox' }]}
      submit="Submit report" onSubmit={async v => {
        await api('/reports', 'POST', v)
        await client.invalidateQueries({ queryKey: ['reports'] })
        return 'Report submitted.'
      }} />
    <h2 className="sect-label">My reports</h2>
    {reports.isPending && <p role="status">Loading reports…</p>}
    {reports.error && <p role="alert">{reports.error.message}</p>}
    {reports.data?.data.length === 0 && <p className="empty-issues">No reports yet.</p>}
    {reports.data?.data.map(r => <Link key={r.id} to={`/citizen/reports/${r.id}`} className="block no-underline"><Card r={r} /></Link>)}
    <div className="btn-row">
      <button className="btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      <button className="btn-sm" disabled={page * 10 >= (reports.data?.meta.total ?? 0)} onClick={() => setPage(page + 1)}>Next</button>
    </div>
    <button className="btn btn-outline" onClick={() => supabase.auth.signOut()}>Sign out</button>
  </Screen>
}
export function ReportDetail({ back = '/citizen', actions }: { back?: string; actions?: (r: Report) => ReactNode }) {
  const { id } = useParams()
  const report = useQuery({ queryKey: ['reports', id], queryFn: () => api<{ data: Report }>(`/reports/${id}`) })
  const history = useQuery({ queryKey: ['reports', id, 'history'], queryFn: () => api<{ data: { id: string; status: string; note: string; created_at: string }[] }>(`/reports/${id}/history`) })
  const error = report.error ?? history.error
  return <Screen title="Report details">
    {error && <p role="alert">{error.message}</p>}
    <Attachments id={id!} canUpload={!actions} />
    {report.data && <><Card r={report.data.data} /><p>{report.data.data.description}</p>{actions?.(report.data.data)}</>}
    <ul>{history.data?.data.map(h => <li key={h.id}>{new Date(h.created_at).toLocaleString()}: {h.status}. {h.note}</li>)}</ul>
    <Link to={back}>Back to reports</Link>
  </Screen>
}
