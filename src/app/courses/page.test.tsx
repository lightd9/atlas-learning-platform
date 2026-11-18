// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import CoursesPage from '@/app/courses/page'

const mocks = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/components/AuthShell', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }))

const courses = [
  { id: 'new', title: 'Online safety', description: 'For families', durationMinutes: 12, progress: [] },
  { id: 'active', title: 'Classroom confidence', description: 'For teachers', durationMinutes: 18, progress: [{ percentComplete: 40 }] },
  { id: 'done', title: 'Completed wellbeing', description: 'For everyone', durationMinutes: 20, progress: [{ percentComplete: 100 }] },
]
const response = (data = courses) => ({ ok: true, json: async () => ({ courses: data }) })
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  window.history.replaceState(null, '', '/courses')
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  fetchMock = vi.fn().mockResolvedValue(response())
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); Reflect.deleteProperty(document, 'visibilityState'); window.history.replaceState(null, '', '/') })

describe('course library search and recovery', () => {
  it('keeps search, progress filters, and course navigation working together', async () => {
    render(<CoursesPage />)
    await screen.findByRole('button', { name: /Online safety/ })
    fireEvent.change(screen.getByLabelText('Search courses'), { target: { value: 'CLASSROOM' } })
    expect(screen.queryByRole('button', { name: /Online safety/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'In progress' }))
    expect(screen.getByRole('button', { name: 'In progress' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /Classroom confidence/ }))
    expect(mocks.push).toHaveBeenCalledWith('/courses/active')
    fireEvent.click(screen.getByRole('button', { name: 'Completed' }))
    expect(screen.getByText('No courses match your filters')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('button', { name: /Online safety/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Completed wellbeing/ })).toBeInTheDocument()
  })

  it('applies searches submitted from the shared header', async () => {
    window.history.replaceState(null, '', '/courses?q=Online')
    render(<CoursesPage />)
    await screen.findByRole('button', { name: /Online safety/ })
    expect(screen.getByLabelText('Search courses')).toHaveValue('Online')
    expect(screen.queryByRole('button', { name: /Classroom confidence/ })).not.toBeInTheDocument()
  })

  it('keeps loaded courses visible during a focus refresh', async () => {
    render(<CoursesPage />)
    await screen.findByRole('button', { name: /Online safety/ })
    let finish!: (value: ReturnType<typeof response>) => void
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    fireEvent.focus(window)
    fireEvent(document, new Event('visibilitychange'))
    expect(screen.getByRole('button', { name: /Online safety/ })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await act(async () => finish(response()))
    expect(screen.getByRole('button', { name: /Online safety/ })).toBeInTheDocument()
  })

  it('shows a load error and recovers through retry', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Courses are temporarily unavailable.' }) })
    render(<CoursesPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Courses are temporarily unavailable.')
    expect(screen.queryByText('No courses available yet')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByRole('button', { name: /Online safety/ })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
