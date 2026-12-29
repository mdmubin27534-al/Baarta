import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

const state = vi.hoisted(() => ({ session: null as any, role: 'citizen', signUp: vi.fn() }))
vi.mock('./api', () => ({
  api: async (path: string) => path === '/admin/analytics' ? { data: { reports: { total: 7 }, donations: { total_bdt: 115, count: 1 }, centers: {}, pending_submissions: 0 } } : path === '/auth/me' ? { data: { id: 'u', full_name: 'Rina', role: state.role } } : { data: [], meta: { total: 0 } },
  supabase: { auth: {
    signUp: state.signUp,
    onAuthStateChange: (cb: any) => { cb('INITIAL_SESSION', state.session); return { data: { subscription: { unsubscribe() {} } } } },
  } },
}))
afterEach(cleanup)
const open = (path: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></QueryClientProvider>)

test('signed-out visitor is sent to sign in', async () => {
  state.session = null
  open('/admin')
  expect(await screen.findByText('Welcome back')).toBeTruthy()
})
test('a citizen cannot open the admin route', async () => {
  state.session = { user: { id: 'u' } }
  open('/admin')
  expect(await screen.findByText('Hi, Rina')).toBeTruthy()
  expect(await screen.findByText('No reports yet.')).toBeTruthy()
})
test('registration validates before calling Supabase', async () => {
  state.session = null
  open('/signup')
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText('Use at least 8 characters.')).toBeTruthy()
  expect(state.signUp).not.toHaveBeenCalled()
})
test('donation total follows the quantities', async () => {
  state.session = { user: { id: 'u' } }
  open('/citizen/donate')
  fireEvent.change(await screen.findByLabelText(/Water/), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText(/Food packs/), { target: { value: '1' } })
  expect(screen.getByText('BDT 100')).toBeTruthy()
})
test('profile form starts with the saved name', async () => {
  state.session = { user: { id: 'u' } }
  open('/citizen/profile')
  expect(((await screen.findByLabelText('Full name')) as HTMLInputElement).value).toBe('Rina')
})
test('admin sees analytics and can switch tabs', async () => {
  state.session = { user: { id: 'u' } }
  state.role = 'admin'
  open('/admin')
  expect(await screen.findByText(/BDT 115/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Chatbot' }))
  expect(await screen.findByText('No entries yet.')).toBeTruthy()
})
test('authority gets its dashboard', async () => {
  state.session = { user: { id: 'u' } }
  state.role = 'authority'
  open('/authority')
  expect(await screen.findByText('Authority dashboard')).toBeTruthy()
  expect(await screen.findByText('No reports match.')).toBeTruthy()
})
