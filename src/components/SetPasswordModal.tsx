'use client'

import { useId, useState } from 'react'
import AppModal from '@/components/AppModal'
import PasswordInput from '@/components/PasswordInput'

interface SetPasswordModalProps {
  title: string
  description: string
  subject: string
  subjectLabel?: string
  confirmLabel?: string
  busy?: boolean
  error?: string
  onConfirm: (password: string) => void
  onClose: () => void
}

export default function SetPasswordModal({
  title,
  description,
  subject,
  subjectLabel,
  confirmLabel = 'Set password',
  busy = false,
  error,
  onConfirm,
  onClose,
}: SetPasswordModalProps) {
  const formId = useId()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setLocalError('')
    if (password.length < 8) { setLocalError('Password must be at least 8 characters.'); return }
    if (password !== confirm) { setLocalError('Passwords do not match.'); return }
    onConfirm(password)
  }

  return (
    <AppModal
      title={title}
      eyebrow={subjectLabel ?? subject}
      description={description}
      width={440}
      dirty={password !== '' || confirm !== ''}
      onClose={onClose}
      footer={<button className="primary-button" type="submit" form={formId} disabled={busy}>{busy ? 'Saving...' : confirmLabel}</button>}
    >
      <p className="muted" style={{ margin: '0 0 16px' }}><strong>{subject}</strong></p>
      <form id={formId} onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'flex', flexDirection: 'column', gap: 5 }}>
          New password
          <PasswordInput autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" style={{ height: 40, borderRadius: 8, border: '1px solid var(--line)', padding: '0 12px', fontSize: 13, width: '100%' }} />
        </label>
        <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'flex', flexDirection: 'column', gap: 5 }}>
          Confirm new password
          <PasswordInput autoComplete="new-password" minLength={8} value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Repeat the password" style={{ height: 40, borderRadius: 8, border: '1px solid var(--line)', padding: '0 12px', fontSize: 13, width: '100%' }} />
        </label>
        {(localError || error) && <p role="alert" style={{ color: '#b42318', fontSize: 12, margin: 0 }}>{localError || error}</p>}
      </form>
    </AppModal>
  )
}
