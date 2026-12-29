import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { api, supabase, type Profile } from './api'

export function useAuth() {
  const [session, setSession] = useState<Session | null>()
  const client = useQueryClient()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_OUT') client.clear()
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [client])
  const me = useQuery({ queryKey: ['me', session?.user.id], enabled: !!session, queryFn: () => api<{ data: Profile }>('/auth/me') })
  return { session, profile: me.data?.data, error: me.error, loading: session === undefined || (!!session && me.isPending) }
}

// Convenience only: the API and database enforce access.
export function Guard({ role, children }: { role: Profile['role']; children: (p: Profile) => ReactNode }) {
  const { session, profile, error, loading } = useAuth()
  if (loading) return <p role="status">Loading…</p>
  if (!session) return <Navigate to="/signin" replace />
  if (!profile) return <div role="alert">{error?.message} <button className="btn btn-outline" onClick={() => supabase.auth.signOut()}>Sign out</button></div>
  if (profile.role !== role) return <Navigate to={`/${profile.role}`} replace />
  return children(profile)
}
