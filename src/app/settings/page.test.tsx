// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import SettingsPage from '@/app/settings/page'

const mocks = vi.hoisted(() => ({ update: vi.fn(), toast: vi.fn() }))
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: { user: { name: 'Jamie Taylor', role: 'PARENT' } }, update: mocks.update }), signOut: vi.fn() }))
vi.mock('@/components/AccountShell', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/Toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

const user = { name: 'Jamie Taylor', email: 'jamie@example.test', role: 'PARENT' }
const json = (data: unknown, ok = true) => ({ ok, json: async () => data })
let profileRequest: () => Promise<ReturnType<typeof json>>
let patchOffline: boolean
let patches: RequestInit[]

beforeEach(() => {
  profileRequest = async () => json({ user })
  patchOffline = false; patches = []
  mocks.update.mockReset().mockResolvedValue(undefined)
  mocks.toast.mockClear()
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    if (url === '/api/school') return json({ schoolName: 'Example School' })
    if (url === '/api/account/profile' && options?.method === 'PATCH') {
      patches.push(options)
      if (patchOffline) throw new TypeError('Failed to fetch')
      return json({ user: { ...user, ...JSON.parse(String(options.body)) } })
    }
    return profileRequest()
  }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('profile loading and editing on slow connections', () => {
  it('waits for the stored profile before allowing edits and saves the entered name', async () => {
    let finish!: (value: ReturnType<typeof json>) => void
    profileRequest = () => new Promise((resolve) => { finish = resolve })
    render(<SettingsPage />)
    const name = screen.getByLabelText('Full name')
    expect(name).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save profile' })).toBeDisabled()
    await act(async () => finish(json({ user })))
    expect(name).toBeEnabled()
    expect(name).toHaveValue('Jamie Taylor')
    fireEvent.change(name, { target: { value: 'Jamie Morgan' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ name: 'Jamie Morgan', email: 'jamie@example.test' }))
    expect(JSON.parse(String(patches[0].body))).toEqual({ name: 'Jamie Morgan', email: 'jamie@example.test' })
  })

  it('recovers from an initial load failure and retains edits when saving goes offline', async () => {
    profileRequest = async () => json({ error: 'Profile temporarily unavailable.' }, false)
    render(<SettingsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Profile temporarily unavailable.')
    expect(screen.getByLabelText('Full name')).toBeDisabled()
    profileRequest = async () => json({ user })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByDisplayValue('Jamie Taylor')
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Jamie Morgan' } })
    patchOffline = true
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection and try again')
    expect(screen.getByLabelText('Full name')).toHaveValue('Jamie Morgan')
    expect(screen.getByRole('button', { name: 'Save profile' })).toBeEnabled()
  })
})
