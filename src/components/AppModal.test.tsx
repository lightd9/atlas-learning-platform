// @vitest-environment jsdom
import { useState } from 'react'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AppModal from '@/components/AppModal'

afterEach(() => { cleanup(); vi.useRealTimers(); document.body.style.overflow = '' })

function Harness({ dirty = false }: { dirty?: boolean }) {
  const [open, setOpen] = useState(false)
  return <><button onClick={() => setOpen(true)}>Edit profile</button>{open && <AppModal title="Edit profile" dirty={dirty} onClose={() => setOpen(false)} footer={<button>Save</button>}><label>Name<input defaultValue="Jamie" /></label></AppModal>}</>
}

describe('modal focus and dismissal', () => {
  it('contains focus and returns it to the opener on Escape', () => {
    vi.useFakeTimers()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Edit profile' })
    opener.focus(); fireEvent.click(opener)
    const dialog = screen.getByRole('dialog')
    const close = within(dialog).getByRole('button', { name: 'Close' })
    const save = within(dialog).getByRole('button', { name: 'Save' })
    save.focus(); fireEvent.keyDown(save, { key: 'Tab' })
    expect(close).toHaveFocus()
    fireEvent.keyDown(close, { key: 'Escape' })
    act(() => vi.advanceTimersByTime(200))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('keeps changes when cancelling discard and traps focus in the confirmation', () => {
    render(<Harness dirty />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New name' } })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    const confirm = screen.getByRole('alertdialog')
    const discard = within(confirm).getByRole('button', { name: 'Discard changes' })
    const keep = within(confirm).getByRole('button', { name: 'Keep editing' })
    discard.focus(); fireEvent.keyDown(discard, { key: 'Tab' })
    expect(keep).toHaveFocus()
    fireEvent.keyDown(keep, { key: 'Escape' })
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('New name')
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('closes completely after confirming discard', () => {
    vi.useFakeTimers()
    render(<Harness dirty />)
    const opener = screen.getByRole('button', { name: 'Edit profile' })
    opener.focus(); fireEvent.click(opener)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
    act(() => vi.advanceTimersByTime(200))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })
})
