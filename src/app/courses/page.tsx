'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useEffect } from 'react'
import { BookOpen, Search } from 'lucide-react'
import AuthShell from '@/components/AuthShell'
import CourseCard from '@/components/CourseCard'
import type { ApiCourse } from '@/types/api'
import { fetchJson } from '@/lib/client-fetch'

function mapCourse(c: ApiCourse, index: number) {
  const tones = ['blue', 'mint', 'lilac', 'peach', 'violet']
  const p = c.progress?.[0]
  const mins = c.durationMinutes
  const lessons = Math.max(1, Math.round(mins / 6))
  return {
    id: c.id,
    title: c.title,
    label: c.description?.slice(0, 30) || 'Course',
    duration: mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h ${mins % 60 ? ` ${mins % 60}m` : ''}`,
    lessons: `${lessons} ${lessons === 1 ? 'lesson' : 'lessons'}`,
    tone: tones[index % tones.length],
    progress: p ? Math.round(Number(p.percentComplete)) : 0,
    description: c.description,
    coverImageUrl: c.coverImageUrl,
    section: c.section,
  }
}

export default function CoursesPage() {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [courses, setCourses] = useState<ApiCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => { setSearch(new URLSearchParams(window.location.search).get('q') ?? '') }, [])

  useEffect(() => {
    let active = true
    let refreshing = false
    const controller = new AbortController()
    const refreshCourses = async () => {
      if (refreshing || document.visibilityState === 'hidden') return
      refreshing = true
      try {
        const data = await fetchJson<{ courses: ApiCourse[] }>('/api/courses', { cache: 'no-store', signal: controller.signal }, 'Unable to load your courses.')
        if (active) { setCourses(data.courses ?? []); setLoadError('') }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load your courses.')
      } finally {
        refreshing = false
        if (active) setLoading(false)
      }
    }
    refreshCourses()
    window.addEventListener('focus', refreshCourses)
    document.addEventListener('visibilitychange', refreshCourses)
    return () => {
      active = false
      controller.abort()
      window.removeEventListener('focus', refreshCourses)
      document.removeEventListener('visibilitychange', refreshCourses)
    }
  }, [retry])

  const mapped = courses.map((c, i) => mapCourse(c, i))

  const filtered = useMemo(() => {
    let result = mapped
    if (search) result = result.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
    if (filter === 'in-progress') result = result.filter((c) => c.progress > 0 && c.progress < 100)
    if (filter === 'not-started') result = result.filter((c) => c.progress === 0)
    if (filter === 'completed') result = result.filter((c) => c.progress >= 100)
    return result
  }, [mapped, search, filter])

  return <AuthShell active="My learning">
    <div className="page-wrap">
      <div className="page-heading compact">
        <div>
          <p className="eyebrow">Learning library</p>
          <h1>Courses for your school</h1>
          <p className="muted">Clear, practical learning for your school community.</p>
        </div>
        <div className="library-count"><BookOpen size={18} /><strong>{filtered.length}</strong><span>available courses</span></div>
      </div>
      <div className="library-tools">
        <div className="top-search">
          <Search size={16} />
          <label htmlFor="library-search" className="sr-only">Search courses</label>
          <input id="library-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search courses…" />
        </div>
        <div className="course-filter-tabs" role="group" aria-label="Filter courses by progress">
          <button type="button" aria-pressed={filter === 'all'} className={`filter ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All courses</button>
          <button type="button" aria-pressed={filter === 'in-progress'} className={`filter ${filter === 'in-progress' ? 'active' : ''}`} onClick={() => setFilter('in-progress')}>In progress</button>
          <button type="button" aria-pressed={filter === 'not-started'} className={`filter ${filter === 'not-started' ? 'active' : ''}`} onClick={() => setFilter('not-started')}>Not started</button>
          <button type="button" aria-pressed={filter === 'completed'} className={`filter ${filter === 'completed' ? 'active' : ''}`} onClick={() => setFilter('completed')}>Completed</button>
        </div>
      </div>
      {loadError && <div className="load-error" role="alert"><p>{loadError}</p><button className="secondary-button" onClick={() => { setLoading(true); setRetry((value) => value + 1) }}>Try again</button></div>}
      {search && <p className="search-result">Showing results for &ldquo;{search}&rdquo;</p>}
      {loading
        ? <div className="library-grid">{[0, 1, 2].map((i) => <div key={i} className="course-card" style={{ height: 260, opacity: 0.4 }} />)}</div>
        : filtered.length > 0
          ? <div className="library-grid">{filtered.map((course, i) => <CourseCard key={course.id} course={course} index={i} onClick={() => router.push(`/courses/${course.id}`)} />)}</div>
          : !loadError && <div className="panel"><h3>{courses.length ? 'No courses match your filters' : 'No courses available yet'}</h3><p className="muted">{courses.length ? 'Try another search or clear your filters.' : 'Your school will let you know when courses are available.'}</p>{(search || filter !== 'all') && <button className="secondary-button" style={{ marginTop: 16 }} onClick={() => { setSearch(''); setFilter('all') }}>Clear filters</button>}</div>
      }
    </div>
  </AuthShell>
}
