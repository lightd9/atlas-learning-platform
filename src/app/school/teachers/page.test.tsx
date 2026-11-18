// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import TeachersPage from '@/app/school/teachers/page'

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/AuthShell', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/Toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

const teachers = [
  { id: 'manager', name: 'School manager', email: 'manager@example.test', role: 'HEADTEACHER', status: 'ACTIVE', lastActiveAt: null },
  { id: 'maya', name: 'Maya Morgan', email: 'maya@example.test', role: 'TEACHER', status: 'ACTIVE', lastActiveAt: null },
  { id: 'sam', name: 'Sam Taylor', email: 'sam@example.test', role: 'TEACHER', status: 'ACTIVE', lastActiveAt: null },
]
const invitations = [
  { id: 'pending', name: 'Pending teacher', email: 'pending@example.test', status: 'PENDING' },
  { id: 'expired', name: 'Expired teacher', email: 'expired@example.test', status: 'EXPIRED' },
]
const json = (data: unknown, ok = true) => ({ ok, json: async () => data })
let offline: boolean
let requests: { url: string; options?: RequestInit }[]
beforeEach(() => {
  offline = false; requests = []
  mocks.toast.mockClear()
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    requests.push({ url, options })
    if (url === '/api/school/teachers') return json({ teachers })
    if (url === '/api/invitations' && options?.method === 'POST') {
      if (offline) throw new TypeError('Failed to fetch')
      return json({ invitations: [{ id: 'created' }] })
    }
    if (url === '/api/invitations') return json({ invitations })
    return json({ success: true })
  }))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('teacher management after mobile reflow', () => {
  it('keeps headteachers protected when selecting visible members', async () => {
    render(<TeachersPage />)
    await screen.findByText('Maya Morgan')
    fireEvent.click(screen.getByRole('button', { name: 'Select' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select all visible' }))
    expect(screen.queryByRole('checkbox', { name: 'Select School manager' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(4)
    expect(screen.getAllByRole('checkbox').every((box) => (box as HTMLInputElement).checked)).toBe(true)
    expect(screen.getByRole('button', { name: 'Delete selected (4)' })).toBeEnabled()
  })

  it('submits the entire selected group even when search hides a selected member', async () => {
    render(<TeachersPage />)
    await screen.findByText('Maya Morgan')
    fireEvent.click(screen.getByRole('button', { name: 'Select' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Maya Morgan' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Sam Taylor' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search teachers' }), { target: { value: 'Maya' } })
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected (2)' }))
    await waitFor(() => expect(requests.some((request) => request.url === '/api/school/teachers/bulk-delete')).toBe(true))
    const request = requests.find((entry) => entry.url === '/api/school/teachers/bulk-delete')!
    expect(JSON.parse(String(request.options?.body))).toEqual({ userIds: ['maya', 'sam'], invitationIds: [] })
  })

  it('keeps invitation input and enables retry after a network failure', async () => {
    offline = true
    render(<TeachersPage />)
    await screen.findByText('Maya Morgan')
    fireEvent.click(screen.getByRole('button', { name: /Add teacher/ }))
    const modal = screen.getByRole('dialog', { name: 'Invite a teacher' })
    fireEvent.change(within(modal).getByLabelText('Full name'), { target: { value: 'New teacher' } })
    fireEvent.change(within(modal).getByLabelText('Email address'), { target: { value: 'new@example.test' } })
    fireEvent.click(within(modal).getByRole('button', { name: 'Send invitation' }))
    expect(await within(modal).findByRole('alert')).toHaveTextContent('Check your connection and try again')
    expect(within(modal).getByLabelText('Full name')).toHaveValue('New teacher')
    expect(within(modal).getByRole('button', { name: 'Send invitation' })).toBeEnabled()
    offline = false
    fireEvent.click(within(modal).getByRole('button', { name: 'Send invitation' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mocks.toast).toHaveBeenCalledWith('Invitation sent', 'success')
  })
})
