'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ArrowLeft, FileUp, Upload, CheckCircle2, AlertCircle, Download } from 'lucide-react'
import AuthShell from '@/components/AuthShell'
import AdminShell from '@/components/AdminShell'
import { useToast } from '@/components/Toast'
import { fetchJson } from '@/lib/client-fetch'

export default function ImportTeachersPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const { toast } = useToast()
  const [adminSchoolId, setAdminSchoolId] = useState<string | null>(null)
  useEffect(() => { setAdminSchoolId(new URLSearchParams(window.location.search).get('schoolId')) }, [])
  const isAdminImport = session?.user?.role === 'ATLAS_ADMIN' && Boolean(adminSchoolId)
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState('')
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<any>(null)

  async function handleUpload() {
    if (!file) return
    setLoading(true)
    setError('')
    setResult(null)

    const formData = new FormData()
    formData.append('file', file)
    if (adminSchoolId) formData.append('schoolId', adminSchoolId)

    try {
      const res = await fetch('/api/invitations/import-csv', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok) {
        const message = data.error || 'Unable to process this CSV.'
        setError(message)
        toast(message, 'error')
        setResult(data.results ? { ...data, canImport: 0, invalidRows: data.results.filter((row: any) => !row.valid).length } : null)
        return
      }
      setResult(data)
    } catch {
      const message = 'Unable to preview the CSV. Check your connection and try again.'
      setError(message)
      toast(message, 'error')
    } finally { setLoading(false) }
  }

  async function handleConfirmImport() {
    if (!result || !file) return
    setImporting(true)
    setError('')

    // Now create the invitations
    const validEmails = result.results?.filter((r: any) => r.valid && !result.existingActive?.includes(r.email) && !result.existingPending?.includes(r.email)) || []

    try {
      const createData = await fetchJson<{ invitations: { id: string }[] }>('/api/invitations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(adminSchoolId ? { schoolId: adminSchoolId } : {}),
          invitations: validEmails.map((r: any) => ({ name: r.name, email: r.email })),
        }),
      }, 'Unable to send the invitations.')
      setImportResult({ sent: createData.invitations.length })
      toast(`${createData.invitations.length} user${createData.invitations.length === 1 ? '' : 's'} added`, 'success')
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'Unable to send the invitations.'
      setError(message)
      toast(message, 'error')
    } finally { setImporting(false) }
  }

  function downloadErrorReport() {
    const invalidRows = result?.results?.filter((row: any) => !row.valid) ?? []
    const csv = ['row,name,email,error', ...invalidRows.map((row: any) => [row.row, row.name, row.email, row.error].map((value) => {
      const text = String(value ?? '')
      const safe = /^\s*[=+@-]/.test(text) ? `'${text}` : text
      return `"${safe.replace(/"/g, '""')}"`
    }).join(','))].join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'atlas-teacher-import-errors.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const hasExistingConflict = result?.existingActive?.length > 0 || result?.existingPending?.length > 0

  const PageShell = isAdminImport ? AdminShell : AuthShell
  return <PageShell active={isAdminImport ? 'schools' : 'Manage teachers'}>
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <button className="text-button" onClick={() => router.push(isAdminImport ? `/admin/schools/${adminSchoolId}` : '/school/teachers')} style={{ marginBottom: 8, display: 'inline-flex' }}>
            <ArrowLeft size={16} /> Back to teachers
          </button>
          <p className="eyebrow">{isAdminImport ? 'School management' : 'Your school'}</p>
          <h1>Import teachers</h1>
          <p className="muted">Upload a CSV file to invite multiple teachers at once.</p>
        </div>
      </div>

      {!importResult ? (
        <div className="panel" style={{ maxWidth: 600 }}>
          <h3 style={{ margin: '0 0 8px' }}>Upload CSV</h3>
          <p className="muted" style={{ fontSize: 13, margin: '0 0 12px' }}>
            Your CSV should have <strong>name</strong> and <strong>email</strong> columns.
          </p>
          <a className="text-button" href="/api/invitations/template" download style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 20, fontSize: 13 }}>
            <Download size={15} /> Download template
          </a>

          <button
            type="button"
            className="upload-card csv-upload"
            disabled={loading || importing}
            onClick={() => fileInput.current?.click()}
          >
            <FileUp size={32} style={{ color: 'var(--blue)' }} />
            <strong>{file ? file.name : 'Choose a CSV file'}</strong>
            {file && <span className="muted" style={{ fontSize: 12 }}>{(file.size / 1024).toFixed(1)} KB</span>}
          </button>
          <input ref={fileInput} aria-label="Teacher CSV file" type="file" accept=".csv,text/csv" hidden disabled={loading || importing} onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); setError('') }} />

          {file && !result && (
            <button className="primary-button" onClick={handleUpload} disabled={loading} style={{ marginTop: 16, width: '100%', justifyContent: 'center' }}>
              {loading ? 'Processing...' : <><Upload size={17} /> Preview import</>}
            </button>
          )}

          {error && (
            <div role="alert" style={{ marginTop: 16, padding: '12px 16px', background: '#b42318', borderRadius: 8, color: '#fff', fontSize: 14 }}>
              <AlertCircle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />{error}
            </div>
          )}

          {result && (
            <div style={{ marginTop: 20 }}>
              <div className="csv-import-summary">
                <div className="team-stat" style={{ flex: 1, textAlign: 'center' }}>
                  <span>Valid</span>
                  <strong style={{ color: 'var(--green)' }}>{result.canImport}</strong>
                </div>
                <div className="team-stat" style={{ flex: 1, textAlign: 'center' }}>
                  <span>Invalid</span>
                  <strong style={{ color: '#e53e3e' }}>{result.invalidRows}</strong>
                </div>
                <div className="team-stat" style={{ flex: 1, textAlign: 'center' }}>
                  <span>Existing</span>
                  <strong style={{ color: '#d97706' }}>{(result.existingActive?.length || 0) + (result.existingPending?.length || 0)}</strong>
                </div>
              </div>

              {hasExistingConflict && (
                <div className="csv-import-conflicts" style={{ padding: '10px 14px', background: '#f5b700', borderRadius: 8, fontSize: 14, color: '#101828', marginBottom: 12 }}>
                  {result.existingActive?.length > 0 && <div>Active accounts: {result.existingActive.join(', ')}</div>}
                  {result.existingPending?.length > 0 && <div>Pending invitations: {result.existingPending.join(', ')}</div>}
                </div>
              )}

              {result.results?.filter((r: any) => !r.valid).length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div className="csv-import-errors-head"><p style={{ fontSize: 14, fontWeight: 600, margin: '0 0 8px' }}>Invalid rows:</p><button className="text-button" onClick={downloadErrorReport}><Download size={14} /> Download error report</button></div>
                  <div className="table-wrap responsive-table-wrap"><table className="admin-table responsive-table" role="table" aria-label="Invalid CSV rows" style={{ fontSize: 12 }}>
                    <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Row</th><th scope="col" role="columnheader">Name</th><th scope="col" role="columnheader">Email</th><th scope="col" role="columnheader">Error</th></tr></thead>
                    <tbody role="rowgroup">
                      {result.results.filter((r: any) => !r.valid).map((r: any) => (
                        <tr role="row" key={r.row}>
                          <td role="cell" data-label="Row">{r.row}</td>
                          <td role="cell" className="responsive-name"><strong>{r.name || 'Unnamed teacher'}</strong></td>
                          <td role="cell" data-label="Email">{r.email || 'Missing email'}</td>
                          <td role="cell" data-label="Error" style={{ color: '#b42318' }}>{r.error}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                </div>
              )}

              {result.canImport > 0 && (
                <button className="primary-button" onClick={handleConfirmImport} disabled={importing} style={{ width: '100%', justifyContent: 'center' }}>
                  {importing ? 'Sending invitations...' : `Send ${result.canImport} invitation${result.canImport !== 1 ? 's' : ''}`}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="panel" style={{ maxWidth: 600, textAlign: 'center', padding: 40 }}>
          <CheckCircle2 size={48} style={{ color: 'var(--green)', marginBottom: 12 }} />
          <h2 style={{ margin: '0 0 8px' }}>Invitations sent</h2>
          <p className="muted">{importResult.sent} invitation{importResult.sent !== 1 ? 's' : ''} sent successfully.</p>
          <button className="primary-button" onClick={() => router.push(isAdminImport ? `/admin/schools/${adminSchoolId}` : '/school/teachers')} style={{ marginTop: 20 }}>
            Back to teachers
          </button>
        </div>
      )}
    </div>
  </PageShell>
}
