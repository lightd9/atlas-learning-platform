// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import ImportTeachersPage from '@/app/school/teachers/import/page'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: { user: { role: 'HEADTEACHER' } } }) }))
vi.mock('@/components/AuthShell', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/AdminShell', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }))

const preview = { canImport: 1, invalidRows: 1, existingActive: [], existingPending: [], results: [{ row: 2, name: 'New teacher', email: 'new@example.test', valid: true }, { row: 3, name: 'Invalid teacher', email: 'invalid', valid: false, error: 'Invalid email' }] }
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  window.history.replaceState(null, '', '/school/teachers/import')
  fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => preview })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.replaceState(null, '', '/') })

function chooseFile() {
  fireEvent.change(screen.getByLabelText('Teacher CSV file'), { target: { files: [new File(['name,email\nNew teacher,new@example.test'], 'teachers.csv', { type: 'text/csv' })] } })
  fireEvent.click(screen.getByRole('button', { name: 'Preview import' }))
}

describe('CSV import recovery', () => {
  it('allows preview retry without losing the chosen file', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    render(<ImportTeachersPage />)
    chooseFile()
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection and try again')
    expect(screen.getByRole('button', { name: 'Preview import' })).toBeEnabled()
    expect(screen.getByRole('button', { name: /teachers.csv/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }))
    expect(await screen.findByRole('button', { name: 'Send 1 invitation' })).toBeEnabled()
  })

  it('displays confirmation failures while keeping the import preview available', async () => {
    render(<ImportTeachersPage />)
    chooseFile()
    await screen.findByRole('button', { name: 'Send 1 invitation' })
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fireEvent.click(screen.getByRole('button', { name: 'Send 1 invitation' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to send the invitations')
    expect(screen.getByRole('table', { name: 'Invalid CSV rows' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send 1 invitation' })).toBeEnabled()
  })

  it('shows conflicting rows and prevents sending a rejected preview', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Duplicate emails found in CSV.', results: preview.results }) })
    render(<ImportTeachersPage />)
    chooseFile()
    expect(await screen.findByRole('alert')).toHaveTextContent('Duplicate emails found in CSV')
    expect(screen.getByRole('table', { name: 'Invalid CSV rows' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send .* invitation/ })).not.toBeInTheDocument()
  })
})
