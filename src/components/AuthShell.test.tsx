// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnchorHTMLAttributes } from 'react'
import AuthShell from '@/components/AuthShell'

const mocks = vi.hoisted(() => ({ pathname: '/dashboard', role: 'TEACHER', signOut: vi.fn() }))
vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }))
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: { user: { name: 'Jamie Taylor', role: mocks.role } } }), signOut: mocks.signOut }))
vi.mock('next/link', () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }))
vi.mock('@/components/NotificationBell', () => ({ default: () => <button>Notifications</button> }))

let media: MediaQueryList
let changeListener: (() => void) | undefined
beforeEach(() => {
  mocks.pathname = '/dashboard'; mocks.role = 'TEACHER'
  media = { matches: true, addEventListener: vi.fn((_name: string, listener: EventListener) => { changeListener = listener as () => void }), removeEventListener: vi.fn() } as unknown as MediaQueryList
  vi.stubGlobal('matchMedia', vi.fn(() => media))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ schoolName: 'Example School' }) }))
  document.body.style.overflow = 'auto'
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.style.overflow = ''; changeListener = undefined })

function shell() { return render(<AuthShell active="Overview"><button>Content action</button></AuthShell>) }

describe('learner navigation on compact screens', () => {
  it('contains keyboard focus, locks scrolling, and restores focus after Escape', async () => {
    shell()
    const trigger = screen.getByRole('button', { name: 'Open menu' })
    trigger.focus(); fireEvent.click(trigger)
    const drawer = await screen.findByRole('dialog', { name: 'Workspace navigation' })
    const close = within(drawer).getByRole('button', { name: 'Close menu' })
    const last = within(drawer).getByRole('button', { name: /Sign out/ })
    expect(close).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden')
    expect(screen.getByRole('main', { hidden: true })).toHaveAttribute('inert')
    last.focus(); fireEvent.keyDown(last, { key: 'Tab' })
    expect(close).toHaveFocus()
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true })
    expect(last).toHaveFocus()
    fireEvent.keyDown(last, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(document.body.style.overflow).toBe('auto')
  })

  it('closes on route changes and removes the background interaction lock', async () => {
    const result = shell()
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    await screen.findByRole('dialog')
    mocks.pathname = '/courses'
    result.rerender(<AuthShell active="My learning"><button>Content action</button></AuthShell>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('main')).not.toHaveAttribute('inert')
    expect(document.body.style.overflow).toBe('auto')
  })

  it('releases the drawer and scroll lock when resized to desktop', async () => {
    shell()
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    await screen.findByRole('dialog')
    act(() => { Object.defineProperty(media, 'matches', { value: false }); changeListener?.() })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('auto')
    expect(screen.getByRole('link', { name: 'My learning' })).toBeInTheDocument()
  })

  it.each(['TEACHER', 'PARENT', 'HEADTEACHER'])('keeps the correct destinations for %s', async (role) => {
    mocks.role = role
    shell()
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByRole('link', { name: 'My learning' })).toHaveAttribute('href', '/courses')
    expect(within(drawer).getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    if (role === 'HEADTEACHER') {
      expect(within(drawer).getByRole('link', { name: 'Manage teachers' })).toHaveAttribute('href', '/school/teachers')
      expect(within(drawer).getByRole('link', { name: 'Parents' })).toHaveAttribute('href', '/school/parents')
    } else {
      expect(within(drawer).queryByRole('link', { name: 'Manage teachers' })).not.toBeInTheDocument()
      expect(within(drawer).queryByRole('link', { name: 'School analytics' })).not.toBeInTheDocument()
    }
  })

  it('restores scrolling if an open drawer is unmounted', async () => {
    const result = shell()
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    await screen.findByRole('dialog')
    result.unmount()
    expect(document.body.style.overflow).toBe('auto')
  })
})
