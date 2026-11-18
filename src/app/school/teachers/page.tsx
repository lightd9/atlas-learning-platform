'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, CheckSquare, FileUp, Search, Trash2, Users, Plus, RefreshCw, Ban } from 'lucide-react'
import AuthShell from '@/components/AuthShell'
import AppModal from '@/components/AppModal'
import SetPasswordModal from '@/components/SetPasswordModal'
import { useToast } from '@/components/Toast'
import ActionMenu from '@/components/ActionMenu'
import BulkResendSummary from '@/components/BulkResendSummary'
import { useInvitationResend } from '@/hooks/useInvitationResend'
import { fetchJson } from '@/lib/client-fetch'

interface TeacherWithInvitation {
  id: string
  name: string
  email: string
  role: string
  status: string
  lastActiveAt: string | null
  averageProgress: number
}

interface InvitationRow {
  id: string
  email: string
  name: string
  status: string
  invitedBy: string
  expiresAt: string
  createdAt: string
}

function formatWhen(dateStr: string | null) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  const diffHr = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHr / 24)
  if (diffMin < 60) return `${diffMin} min ago`
  if (diffHr < 24) return `${diffHr}h ago`
  if (diffDay === 1) return 'Yesterday'
  if (diffDay < 7) return `${diffDay} days ago`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export default function TeachersPage() {
  const { toast } = useToast()
  const [teachers, setTeachers] = useState<TeacherWithInvitation[]>([])
  const [invitations, setInvitations] = useState<InvitationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [showInvite, setShowInvite] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteError, setInviteError] = useState('')
  const [inviteSending, setInviteSending] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [deleting, setDeleting] = useState(false)
  const [selectMode, setSelectMode] = useState(false)
  const [acceptTarget, setAcceptTarget] = useState<{ id: string; name: string; email: string } | null>(null)
  const [acceptBusy, setAcceptBusy] = useState(false)
  const [acceptError, setAcceptError] = useState('')
  const [revoking, setRevoking] = useState(false)
  const { resend, busy: resendBusy, results: resendResults } = useInvitationResend()

  async function loadData() {
    try {
      const [tData, iData] = await Promise.all([
        fetchJson<{ teachers: TeacherWithInvitation[] }>('/api/school/teachers', {}, 'Unable to load teachers.'),
        fetchJson<{ invitations: InvitationRow[] }>('/api/invitations', {}, 'Unable to load invitations.'),
      ])
      setTeachers(tData.teachers ?? [])
      setInvitations(iData.invitations ?? [])
      setLoadError('')
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load your team.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadData() }, [])

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    setInviteError('')
    setInviteSending(true)
    try {
      await fetchJson('/api/invitations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitations: [{ name: inviteName, email: inviteEmail }] }),
      }, 'Unable to send the invitation.')
      setShowInvite(false)
      setInviteName('')
      setInviteEmail('')
      toast('Invitation sent', 'success')
      loadData()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to send the invitation.'
      setInviteError(message)
      toast(message, 'error')
    } finally { setInviteSending(false) }
  }

  async function handleResend(ids: string[]) {
    const summary = await resend(ids)
    if (!summary) return
    toast(`${summary.sent} invitation${summary.sent === 1 ? '' : 's'} resent`, summary.failed ? 'error' : 'success')
    setSelectedIds((current) => current.filter((id) => !ids.includes(id)))
    loadData()
  }

  async function handleRevoke(id: string) {
    setRevoking(true)
    try {
      await fetchJson(`/api/invitations/${id}`, { method: 'PATCH' }, 'Unable to revoke the invitation.')
      toast('Invitation revoked', 'success')
      loadData()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Unable to revoke the invitation.', 'error')
    } finally { setRevoking(false) }
  }

  async function acceptInvitation(inv: { id: string; name: string; email: string }, password: string) {
    setAcceptError('')
    setAcceptBusy(true)
    try {
      await fetchJson(`/api/invitations/${inv.id}/accept`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }, 'Unable to accept the invitation.')
      setAcceptTarget(null)
      toast('Invitation accepted and account created', 'success')
      loadData()
    } catch (error) {
      setAcceptError(error instanceof Error ? error.message : 'Unable to accept the invitation.')
    } finally { setAcceptBusy(false) }
  }

  function isProtectedMember(m: { type: 'teacher' | 'invitation'; role?: string }) {
    return m.type === 'teacher' && m.role === 'HEADTEACHER'
  }

  async function deleteMembers(userIds: string[], invitationIds: string[]) {
    if (userIds.length === 0 && invitationIds.length === 0) return
    const count = userIds.length + invitationIds.length
    if (!window.confirm(`Delete ${count} selected ${count === 1 ? 'teacher' : 'teachers'}? Active accounts, their course progress and sent invitations are permanently removed.`)) return
    setDeleting(true)
    try {
      await fetchJson('/api/school/teachers/bulk-delete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userIds, invitationIds }),
      }, 'Unable to delete the selected teachers.')
      setSelectedIds([])
      toast('Deleted', 'success')
      loadData()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Unable to delete the selected teachers.', 'error')
    } finally { setDeleting(false) }
  }

  function deleteMember(m: { type: 'teacher' | 'invitation'; id: string }) {
    if (m.type === 'teacher') deleteMembers([m.id], [])
    else deleteMembers([], [m.id])
  }

  function deleteSelected() {
    const selectedMembers = allMembers.filter((m) => selectedIds.includes(m.id) && !isProtectedMember(m))
    const userIds = selectedMembers.filter((m) => m.type === 'teacher').map((m) => m.id)
    const invitationIds = selectedMembers.filter((m) => m.type === 'invitation').map((m) => m.id)
    deleteMembers(userIds, invitationIds)
  }

  function toggleSelect() { setSelectedIds([]); setSelectMode((v) => !v) }
  function exitSelect() { setSelectedIds([]); setSelectMode(false) }

  const allMembers = [
    ...teachers.map((t) => ({ type: 'teacher' as const, ...t })),
    ...invitations.filter((i) => i.status === 'PENDING' || i.status === 'EXPIRED').map((i) => ({
      type: 'invitation' as const, id: i.id, name: i.name, email: i.email, role: 'TEACHER' as const,
      status: i.status, lastActiveAt: null, averageProgress: 0,
      invitationStatus: i.status,
    })),
  ]

  const filtered = search
    ? allMembers.filter((m) => m.name.toLowerCase().includes(search.toLowerCase()) || m.email.toLowerCase().includes(search.toLowerCase()))
    : allMembers

  const activeCount = teachers.filter((t) => t.status === 'ACTIVE').length
  const pendingCount = invitations.filter((i) => i.status === 'PENDING').length
  const pendingIds = invitations.filter((i) => i.status === 'PENDING' || i.status === 'EXPIRED').map((i) => i.id)
  const selectedInvitationIds = pendingIds.filter((id) => selectedIds.includes(id))
  const selectableIds = filtered.filter((member) => !isProtectedMember(member)).map((member) => member.id)
  const allVisibleSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id))
  function toggleAllVisible() {
    setSelectedIds((current) => allVisibleSelected ? current.filter((id) => !selectableIds.includes(id)) : [...new Set([...current, ...selectableIds])])
  }

  return <AuthShell active="Manage teachers">
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <p className="eyebrow">Your school</p>
          <h1>Manage teachers</h1>
          <p className="muted">Invite and manage your school&apos;s learning team.</p>
        </div>
        <button className="primary-button" onClick={() => { setInviteError(''); setShowInvite(true) }}>
          <Plus size={17} /> Add teacher
        </button>
      </div>

      {acceptTarget && <SetPasswordModal
        title="Accept invitation & set password"
        subject={acceptTarget.name}
        subjectLabel={acceptTarget.email}
        description="Create this teacher's account now by choosing the password they will sign in with."
        confirmLabel="Create account & set password"
        busy={acceptBusy}
        error={acceptError}
        onConfirm={(password) => acceptInvitation(acceptTarget, password)}
        onClose={() => { setAcceptTarget(null); setAcceptError('') }}
      />}

      {showInvite && (
        <AppModal
          title="Invite a teacher"
          eyebrow="Your school"
          description="Send an invitation so a new teacher can join your school."
          icon={<Users size={18} />}
          width={480}
          dirty={inviteName.trim() !== '' || inviteEmail.trim() !== ''}
          onClose={() => { setShowInvite(false); setInviteName(''); setInviteEmail(''); setInviteError('') }}
          footer={
            <>
              <button className="secondary-button" onClick={() => { setShowInvite(false); setInviteName(''); setInviteEmail(''); setInviteError('') }}>Cancel</button>
              <button className="primary-button" type="submit" form="invite-teacher-form" disabled={inviteSending}>{inviteSending ? 'Sending...' : 'Send invitation'}</button>
            </>
          }
        >
          <form id="invite-teacher-form" onSubmit={handleInvite} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600 }}>Full name<input placeholder="Full name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} required style={{ ...inputStyle, width: '100%' }} /></label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600 }}>Email address<input placeholder="Email address" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} required style={{ ...inputStyle, width: '100%' }} /></label>
            {inviteError && <p role="alert" style={{ color: '#b42318', fontSize: 14, margin: 0 }}>{inviteError}</p>}
          </form>
        </AppModal>
      )}

      <div className="team-actions">
        <Link className="upload-card" href="/school/teachers/import">
          <div className="upload-icon"><FileUp size={22} /></div>
          <div><h3>Bulk invite teachers</h3><p>Upload a CSV file to invite multiple teachers at once.</p></div>
          <span className="secondary-button">Upload CSV</span>
        </Link>
        <div className="team-stat">
          <span>Team members</span>
          <strong>{teachers.length + pendingCount}</strong>
          <small>{activeCount} active · {pendingCount} pending</small>
        </div>
      </div>

      <section className="panel teacher-table">
        <div className="panel-head">
          <div><p className="eyebrow">Your school</p><h3>All teachers</h3></div>
          <div className="teacher-toolbar-search">
            <div className="table-search"><Search size={16} /> <input type="search" aria-label="Search teachers" placeholder="Search teachers" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          </div>
        </div>
        <div className="invitation-resend-toolbar">
          <button className="secondary-button" style={selectMode ? { ...compactSelectStyle, borderColor: '#2b5ea2', color: '#2b5ea2' } : compactSelectStyle} onClick={toggleSelect} disabled={resendBusy}><CheckSquare size={14} /> {selectMode ? 'Selecting…' : 'Select'}</button>
          <button type="button" className="secondary-button" onClick={() => handleResend(pendingIds)} disabled={resendBusy || loading || pendingIds.length === 0}><RefreshCw size={14} /> Resend all pending ({pendingIds.length})</button>
          {selectMode && <button type="button" className="primary-button" onClick={() => handleResend(selectedInvitationIds)} disabled={resendBusy || selectedInvitationIds.length === 0}>{resendBusy ? 'Sending...' : `Resend selected (${selectedInvitationIds.length})`}</button>}
          {selectMode && <button type="button" className="secondary-button" onClick={toggleAllVisible} disabled={!selectableIds.length || deleting || resendBusy}>{allVisibleSelected ? 'Deselect visible' : 'Select all visible'}</button>}
        </div>
        {loadError && <div className="load-error" role="alert"><p>{loadError}</p><button className="secondary-button" onClick={() => { setLoading(true); loadData() }}>Try again</button></div>}
        <BulkResendSummary results={resendResults} busy={resendBusy} />
        <div className="table-wrap responsive-table-wrap">
          {loading
            ? <p className="muted" style={{ padding: 20 }}>Loading teachers...</p>
            : <table className={`responsive-table teacher-members-table ${selectMode ? 'is-selecting' : ''}`} role="table" aria-label="Teachers and pending invitations">
              <thead role="rowgroup"><tr role="row">{selectMode && <th scope="col" role="columnheader" style={{ width: 36 }}>Select</th>}<th scope="col" role="columnheader">Teacher</th><th scope="col" role="columnheader">Email</th><th scope="col" role="columnheader">Role</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Last active</th><th scope="col" role="columnheader">Actions</th></tr></thead>
              <tbody role="rowgroup">
                {filtered.length === 0
                  ? <tr className="responsive-empty" role="row"><td role="cell" colSpan={selectMode ? 7 : 6} style={{ textAlign: 'center', padding: 24, color: '#667085' }}>{loadError ? 'Your team could not be loaded.' : 'No teachers found'}</td></tr>
                  : filtered.map((m) => {
                    const roleLabel = m.role === 'HEADTEACHER' ? 'Headteacher' : m.role === 'ATLAS_ADMIN' ? 'Atlas Admin' : 'Teacher'
                    const isInvitation = 'invitationStatus' in m && m.invitationStatus
                    const statusLabel = isInvitation ? (m.invitationStatus === 'EXPIRED' ? 'Expired' : 'Pending invite') : (m.status === 'ACTIVE' ? 'Active' : 'Disabled')
                    const protectedRow = isProtectedMember(m)
                    const initials = m.name.split(' ').map((n: string) => n[0]).join('')
                    return <tr key={m.id} role="row">
                      {selectMode && <td role="cell" className="selection-cell">{protectedRow ? null : <label className="member-checkbox"><input type="checkbox" checked={selectedIds.includes(m.id)} onChange={(e) => setSelectedIds(e.target.checked ? [...selectedIds, m.id] : selectedIds.filter((id) => id !== m.id))} aria-label={`Select ${m.name}`} /></label>}</td>}
                      <td role="cell" className="responsive-name" style={{ whiteSpace: 'nowrap' }}><span className="table-avatar" style={avatarInlineStyle}>{initials}</span><strong>{m.name}</strong></td>
                      <td role="cell" data-label="Email">{m.email}</td>
                      <td role="cell" data-label="Role">{roleLabel}</td>
                      <td role="cell" data-label="Status"><span className={`status ${isInvitation ? 'pending' : m.status === 'ACTIVE' ? 'success' : 'error'}`}><i />{statusLabel}</span></td>
                      <td role="cell" data-label="Last active">{isInvitation ? '—' : formatWhen(m.lastActiveAt)}</td>
                      <td role="cell" className="responsive-actions">
                        {isInvitation && <ActionMenu label={`Actions for invitation to ${m.name}`} disabled={resendBusy || acceptBusy || deleting || revoking} actions={[
                          { label: 'Accept & set password', icon: <CheckCircle2 size={14} />, onSelect: () => setAcceptTarget({ id: m.id, name: m.name, email: m.email }) },
                          { label: 'Resend invitation', icon: <RefreshCw size={14} />, onSelect: () => handleResend([m.id]) },
                          { label: 'Revoke invitation', icon: <Ban size={14} />, onSelect: () => handleRevoke(m.id), destructive: true },
                        ]} />}
                        {!isInvitation && !protectedRow && (
                          <button type="button" className="text-button" onClick={() => deleteMember(m)} aria-label={`Delete ${m.name}`} disabled={deleting} style={{ ...iconButtonStyle, color: '#b42318' }}><Trash2 size={14} /></button>
                        )}
                      </td>
                    </tr>
                  })
                }
              </tbody>
            </table>
          }
        </div>
        {selectMode && <div className="bulk-selection-footer"><button className="secondary-button" style={{ color: '#b42318', borderColor: '#feb2b2' }} onClick={deleteSelected} disabled={deleting || selectedIds.length === 0}><Trash2 size={14} /> Delete selected ({selectedIds.length})</button><button className="secondary-button" onClick={exitSelect} disabled={deleting || resendBusy}>Done</button></div>}
      </section>
    </div>
  </AuthShell>
}

const inputStyle: React.CSSProperties = {
  height: 40, borderRadius: 8, border: '1px solid var(--line)', padding: '0 12px', fontSize: 13, background: '#fff',
}
const iconButtonStyle: React.CSSProperties = { width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', verticalAlign: 'middle', borderRadius: 6 }
const compactSelectStyle: React.CSSProperties = { height: 28, fontSize: 12, padding: '0 10px' }
const avatarInlineStyle: React.CSSProperties = { display: 'inline-grid', verticalAlign: 'middle', marginRight: 10 }
