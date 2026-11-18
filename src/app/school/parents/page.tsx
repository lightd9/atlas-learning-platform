'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, HeartHandshake, Play } from 'lucide-react'
import AuthShell from '@/components/AuthShell'
import CourseCard from '@/components/CourseCard'
import { useToast } from '@/components/Toast'
import { formatClock } from '@/lib/format'
import { fetchJson } from '@/lib/client-fetch'

type Parent = { id: string; name: string; email: string; status: string; lastActiveAt: string | null; createdAt: string }
type ParentCourse = { id: string; title: string; description: string; coverImageUrl: string | null; durationMinutes: number; durationSeconds: number; label: string; moduleCount: number; lessonCount: number }
type Data = { schoolName: string; link: { token: string | null; enabled: boolean }; parents: Parent[]; courses: ParentCourse[] }

function formatWhen(dateStr: string | null) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  const now = new Date()
  const diffDay = Math.floor((now.getTime() - d.getTime()) / 86400000)
  if (diffDay <= 0) return 'Today'
  if (diffDay === 1) return 'Yesterday'
  if (diffDay < 7) return `${diffDay} days ago`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export default function SchoolParentsPage() {
  const { toast } = useToast()
  const router = useRouter()
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [origin, setOrigin] = useState('')
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    setOrigin(window.location.origin)
    const controller = new AbortController()
    fetchJson<Data>('/api/school/parents', { signal: controller.signal }, 'Unable to load parents.')
      .then((result) => { setData(result); setLoadError('') })
      .catch((error) => { if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Unable to load parents.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [retry])

  const shareUrl = data?.link?.token ? `${origin}/register?school=${data.link.token}` : ''

  async function copyLink() {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast('Link copied', 'success')
    } catch {
      toast('Press and hold the registration link to copy it.', 'error')
    }
  }

  if (loading) return <AuthShell active="Parents"><div className="page-wrap"><p>Loading parents...</p></div></AuthShell>

  return <AuthShell active="Parents">
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <p className="eyebrow">Your school</p>
          <h1>Parents</h1>
          <p className="muted">Share the registration link with parents and see who has joined {data?.schoolName ?? 'your school'}.</p>
        </div>
      </div>

      {loadError && <div className="load-error" role="alert"><p>{loadError}</p><button className="secondary-button" onClick={() => { setLoading(true); setRetry((value) => value + 1) }}>Try again</button></div>}
      {data && <><section className="panel" style={{ marginBottom: 24 }}>
        <div className="panel-head"><div><p className="eyebrow">Registration link</p><h2 style={{ margin: 0 }}>Parent sign-up link</h2></div></div>
        {!data?.link.token
          ? <p className="muted">No registration link has been generated for your school yet. Ask Atlas Support to create one.</p>
          : <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="parent-share-controls">
              <input className="parent-share-input" readOnly value={shareUrl} aria-label="Parent registration link" onFocus={(event) => event.currentTarget.select()} />
              <button className="secondary-button" onClick={copyLink}><Copy size={16} /> Copy</button>
            </div>
            <span className={`badge ${data.link.enabled ? 'badge-parent' : 'badge-inactive'}`} style={{ width: 'fit-content' }}>{data.link.enabled ? 'Enabled' : 'Disabled'}</span>
          </div>}
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <div className="panel-head"><div><p className="eyebrow">Registered parents</p></div></div>
        {!data || data.parents.length === 0
          ? <p className="muted">No parents have registered yet.</p>
          : <div className="table-wrap responsive-table-wrap"><table className="admin-table responsive-table" role="table" aria-label="Registered parents"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Name</th><th scope="col" role="columnheader">Email</th><th scope="col" role="columnheader">Status</th><th scope="col" role="columnheader">Joined</th><th scope="col" role="columnheader">Last active</th></tr></thead><tbody role="rowgroup">{data.parents.map((parent) => <tr role="row" key={parent.id}><td role="cell" className="responsive-name"><strong>{parent.name}</strong></td><td role="cell" data-label="Email">{parent.email}</td><td role="cell" data-label="Status"><span className={`badge ${parent.status === 'ACTIVE' ? 'badge-parent' : 'badge-inactive'}`}>{parent.status}</span></td><td role="cell" data-label="Joined">{new Date(parent.createdAt).toLocaleDateString('en-GB')}</td><td role="cell" data-label="Last active">{formatWhen(parent.lastActiveAt)}</td></tr>)}</tbody></table></div>}
      </section>

      <section className="panel">
        <div className="panel-head"><div><h2>Courses available to your parents</h2><p className="muted">Select a course to preview it. Previews are read-only and are never recorded in your analytics.</p></div></div>
        {!data || data.courses.length === 0
          ? <div className="content-empty"><div><HeartHandshake size={22} /></div><h3>No parent courses yet</h3><p>No parent courses are available to your school yet. Atlas will let you know when courses are shared.</p></div>
          : <><div className="course-grid">{data.courses.map((course, index) => <CourseCard key={course.id} index={index} showProgress={false} onClick={() => router.push(`/school/parents/courses/${course.id}`)} course={{ id: course.id, title: course.title, description: course.description, label: course.label, coverImageUrl: course.coverImageUrl, duration: formatClock(course.durationSeconds), lessons: `${course.lessonCount} ${course.lessonCount === 1 ? 'lesson' : 'lessons'}`, tone: ['blue', 'mint', 'lilac', 'peach', 'violet'][index % 5] }} />)}</div><p className="muted" style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 16, fontSize: 12 }}><Play size={13} /> Select a course to open a read-only preview.</p></>}
      </section>
      </>}
    </div>
  </AuthShell>
}
