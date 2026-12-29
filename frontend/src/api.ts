import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = (await supabase.auth.getSession()).data.session?.access_token
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/v1${path}`, {
    method,
    headers: { ...(!(body instanceof FormData) && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error?.message ?? 'Request failed. Please check your input and try again.')
  return json
}
export type Profile = { id: string; full_name: string; district: string | null; phone: string; role: 'citizen' | 'authority' | 'admin' }
export type Report = { id: string; title: string; category: string; district: string; status: string; description: string; authority_note: string; created_at: string }
