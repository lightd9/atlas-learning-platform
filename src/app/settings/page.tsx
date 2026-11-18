'use client'

import { useEffect, useState } from 'react'
import { signOut, useSession } from 'next-auth/react'
import { Bell, CheckCircle2, KeyRound, LockKeyhole, Trash2, UserRound } from 'lucide-react'
import AccountShell from '@/components/AccountShell'
import { useToast } from '@/components/Toast'
import PasswordInput from '@/components/PasswordInput'
import { fetchJson } from '@/lib/client-fetch'

type SettingsTab = 'profile' | 'password' | 'notifications' | 'delete'

export default function SettingsPage() {
  const { data: session, update } = useSession(); const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile'); const [schoolName, setSchoolName] = useState('Atlas Learning'); const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [role, setRole] = useState('')
  const [currentPassword, setCurrentPassword] = useState(''); const [newPassword, setNewPassword] = useState(''); const [confirmPassword, setConfirmPassword] = useState(''); const [passwordError, setPasswordError] = useState(''); const [passwordMessage, setPasswordMessage] = useState(''); const [savingPassword, setSavingPassword] = useState(false)
  const [emailUpdates, setEmailUpdates] = useState(true); const [profileSaving, setProfileSaving] = useState(false); const [profileError, setProfileError] = useState(''); const [profileMessage, setProfileMessage] = useState(''); const [deletePassword, setDeletePassword] = useState(''); const [deleteConfirmation, setDeleteConfirmation] = useState(''); const [deleteError, setDeleteError] = useState(''); const [deleting, setDeleting] = useState(false)
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileLoadError, setProfileLoadError] = useState('')
  const [profileRetry, setProfileRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/school', { signal: controller.signal }).then((response) => response.json()).then((data) => {
      if (!controller.signal.aborted) setSchoolName(data.schoolName ?? 'Atlas Learning')
    }).catch(() => {})
    try { setEmailUpdates(window.localStorage.getItem('atlas-email-updates') !== 'false') } catch {}
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setProfileLoading(true)
    setProfileLoadError('')
    fetchJson<{ user: { name: string; email: string; role: string } }>('/api/account/profile', { signal: controller.signal }, 'Unable to load your profile.')
      .then((data) => {
        if (controller.signal.aborted) return
        if (!data.user) throw new Error('Unable to load your profile.')
        setName(data.user.name); setEmail(data.user.email); setRole(data.user.role)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setProfileLoadError(error instanceof Error ? error.message : 'Unable to load your profile.')
      })
      .finally(() => { if (!controller.signal.aborted) setProfileLoading(false) })
    return () => controller.abort()
  }, [profileRetry])
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setProfileError(''); setProfileMessage(''); setProfileSaving(true)
    try {
      const data = await fetchJson<{ user: { name: string; email: string } }>('/api/account/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email }) }, 'Unable to update your profile.')
      await update({ name: data.user.name, email: data.user.email })
      setProfileMessage('Profile updated successfully.'); toast('Changes saved', 'success')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to update your profile.'
      setProfileError(message); toast(message, 'error')
    } finally { setProfileSaving(false) }
  }
  async function updatePassword(e: React.FormEvent) {
    e.preventDefault(); setPasswordError(''); setPasswordMessage('')
    if (newPassword !== confirmPassword) { setPasswordError('New passwords do not match.'); return }
    setSavingPassword(true)
    try {
      await fetchJson('/api/account/password', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) }, 'Unable to update your password.')
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setPasswordMessage('Password updated successfully.'); toast('Password updated', 'success')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to update your password.'
      setPasswordError(message); toast(message, 'error')
    } finally { setSavingPassword(false) }
  }
  function savePreferences(value: boolean) {
    try {
      window.localStorage.setItem('atlas-email-updates', String(value))
      setEmailUpdates(value); toast('Notification preference saved', 'success')
    } catch { toast('Unable to save your notification preference on this device.', 'error') }
  }
  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault(); setDeleteError('')
    if (deleteConfirmation !== 'DELETE') { setDeleteError('Type DELETE exactly to confirm account deletion.'); return }
    setDeleting(true)
    try {
      await fetchJson('/api/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: deletePassword, confirmation: deleteConfirmation }) }, 'Unable to delete your account.')
      await signOut({ callbackUrl: '/login?deleted=1' })
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Unable to delete your account.')
    } finally { setDeleting(false) }
  }
  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [{ id: 'profile', label: 'Profile', icon: <UserRound size={17} /> }, { id: 'password', label: 'Password', icon: <KeyRound size={17} /> }, { id: 'notifications', label: 'Notifications', icon: <Bell size={17} /> }, { id: 'delete', label: 'Delete account', icon: <Trash2 size={17} /> }]
  return <AccountShell active="settings"><div className="page-wrap settings-page"><div className="page-heading compact"><div><h1>Account settings</h1></div></div><div className="settings-frame"><aside className="settings-sidebar" aria-label="Account settings sections"><p className="settings-sidebar-title">Settings</p><nav>{tabs.map((tab) => <button key={tab.id} type="button" className={`settings-nav-item ${activeTab === tab.id ? 'active' : ''} ${tab.id === 'delete' ? 'danger' : ''}`} onClick={() => setActiveTab(tab.id)}>{tab.icon}<span>{tab.label}</span></button>)}</nav></aside><main className="settings-content">
    {activeTab === 'profile' && <section><SectionHeading icon={<UserRound size={19} />} eyebrow="" title="My profile" description="Keep your Atlas account information up to date." />
      {profileLoading && <p className="settings-helper" role="status">Loading your profile...</p>}
      {profileLoadError && <div className="load-error" role="alert"><p>{profileLoadError}</p><button type="button" className="secondary-button" onClick={() => setProfileRetry((value) => value + 1)}>Try again</button></div>}
      <div className="settings-card profile-summary"><div className="profile-avatar">{(name || session?.user?.name || 'A').slice(0, 1).toUpperCase()}</div><div><strong>{name || 'Your name'}</strong><span>{formatRole(role)}</span><small>{schoolName}</small></div></div><div className="settings-card"><CardHeading title="Personal information" icon={<UserRound size={17} />} /><form onSubmit={saveProfile}><div className="settings-field-grid"><label style={labelStyle}>Full name<input value={name} onChange={(e) => setName(e.target.value)} required disabled={profileLoading || Boolean(profileLoadError)} style={inputStyle} /></label><label style={labelStyle}>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={profileLoading || Boolean(profileLoadError)} style={inputStyle} /></label></div><div className="settings-field-grid"><label style={labelStyle}>Role<input value={formatRole(role)} readOnly style={readOnlyInput} /></label><label style={labelStyle}>School or workspace<input value={schoolName} readOnly style={readOnlyInput} /></label></div><p className="settings-helper">Your role and workspace are managed by Atlas or your school administrator.</p>{profileError && <InlineMessage error>{profileError}</InlineMessage>}{profileMessage && <InlineMessage>{profileMessage}</InlineMessage>}<button className="primary-button" type="submit" disabled={profileSaving || profileLoading || Boolean(profileLoadError)}>{profileSaving ? 'Saving...' : 'Save profile'}</button></form></div></section>}
    {activeTab === 'password' && <section><SectionHeading icon={<LockKeyhole size={19} />} eyebrow="Security" title="Password" description="Update the password you use to sign in to Atlas." /><div className="settings-card settings-form-card"><form onSubmit={updatePassword}><label style={labelStyle}>Current password<PasswordInput autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required style={inputStyle} /></label><label style={labelStyle}>New password<PasswordInput autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required style={inputStyle} /></label><label style={labelStyle}>Confirm new password<PasswordInput autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required style={inputStyle} /></label><p className="settings-helper">Use at least 8 characters. You will stay signed in after updating your password.</p>{passwordError && <InlineMessage error>{passwordError}</InlineMessage>}{passwordMessage && <InlineMessage>{passwordMessage}</InlineMessage>}<button className="primary-button" type="submit" disabled={savingPassword}>{savingPassword ? 'Updating...' : 'Update password'}</button></form></div></section>}
    {activeTab === 'notifications' && <section><SectionHeading icon={<Bell size={19} />} eyebrow="Preferences" title="Notifications" description="Choose which non-essential email updates you receive from Atlas." /><div className="settings-card"><CardHeading title="Email notifications" icon={<Bell size={17} />} /><label className="settings-toggle-row"><span><strong>Atlas updates</strong><small>Receive important learning, product and account updates by email.</small></span><input type="checkbox" checked={emailUpdates} onChange={(e) => savePreferences(e.target.checked)} /></label><p className="settings-helper settings-card-note">Security, invitation and password emails cannot be disabled.</p></div></section>}
    {activeTab === 'delete' && <section><SectionHeading icon={<Trash2 size={19} />} eyebrow="Danger zone" title="Delete account" description="Permanently remove your Atlas account and associated access." /><div className="settings-card danger-card"><h2>Delete your account</h2><p>This action cannot be undone. Your sign-in access will be removed permanently. Historical learning records may be retained for school analytics.</p><form onSubmit={deleteAccount}><label style={labelStyle}>Current password<PasswordInput autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} required style={inputStyle} /></label><label style={labelStyle}>Type DELETE to confirm<input value={deleteConfirmation} onChange={(e) => setDeleteConfirmation(e.target.value)} required placeholder="DELETE" style={inputStyle} /></label>{deleteError && <InlineMessage error>{deleteError}</InlineMessage>}<button className="danger-button" type="submit" disabled={deleting || deleteConfirmation !== 'DELETE'}><Trash2 size={16} />{deleting ? 'Deleting account...' : 'Delete account permanently'}</button></form></div></section>}
  </main></div></div></AccountShell>
}
function SectionHeading({ icon, eyebrow, title, description }: { icon: React.ReactNode; eyebrow: string; title: string; description: string }) { return <div className="settings-section-heading"><span className="settings-heading-icon">{icon}</span><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2><p className="muted">{description}</p></div></div> }
function CardHeading({ title, icon }: { title: string; icon: React.ReactNode }) { return <div className="settings-card-heading"><h3>{title}</h3><span>{icon}</span></div> }
function InlineMessage({ children, error = false }: { children: React.ReactNode; error?: boolean }) { return <p role={error ? 'alert' : 'status'} className={`settings-message ${error ? 'error' : ''}`}>{!error && <CheckCircle2 size={14} />}{children}</p> }
function formatRole(role: string) { return role === 'ATLAS_ADMIN' ? 'Atlas Admin' : role === 'ATLAS_EMPLOYEE' ? 'Atlas Employee' : role === 'INSTRUCTOR' ? 'Instructor' : role === 'HEADTEACHER' ? 'Headteacher' : role === 'TEACHER' ? 'Teacher' : role === 'PARENT' ? 'Parent' : 'Loading...' }
const labelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 600, color: '#374151' }
const inputStyle: React.CSSProperties = { height: 42, borderRadius: 8, border: '1px solid var(--line)', padding: '0 12px', fontSize: 13, background: '#fff', width: '100%' }
const readOnlyInput: React.CSSProperties = { ...inputStyle, background: '#f7f8fb', color: 'var(--muted)' }
