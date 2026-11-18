'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ReactNode, useEffect, useId, useRef, useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import {
  BarChart3, BookOpen, ChevronRight, HeartHandshake, Home, LogOut,
  Menu, Search, Settings, ShieldCheck, Users, X, Shield,
} from 'lucide-react'
import Logo from '@/components/Logo'
import NotificationBell from '@/components/NotificationBell'
import { useFocusTrap } from '@/hooks/useFocusTrap'

function getInitials(name: string) {
  return name.split(' ').map((n) => n[0]).join('')
}

export default function AuthShell({ children, active }: { children: ReactNode; active: string }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const sidebarId = useId()
  const mainId = useId()
  const { data: session } = useSession()
  const pathname = usePathname()
  const user = session?.user
  const isHeadteacher = user?.role === 'HEADTEACHER'
  const isAtlasAdmin = user?.role === 'ATLAS_ADMIN'
  const isAtlasEmployee = user?.role === 'ATLAS_EMPLOYEE'
  const isInstructor = user?.role === 'INSTRUCTOR'
  const initials = user?.name ? getInitials(user.name) : '??'
  const [schoolName, setSchoolName] = useState<string | null>(null)
  const drawerOpen = compact && sidebarOpen
  useFocusTrap(sidebarRef, drawerOpen)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)')
    const update = () => {
      setCompact(media.matches)
      if (!media.matches) setSidebarOpen(false)
    }
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => { setSidebarOpen(false) }, [pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setSidebarOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [drawerOpen])

  useEffect(() => {
    fetch('/api/school').then((r) => r.json()).then((d) => setSchoolName(d.schoolName)).catch(() => {})
  }, [])

  return <div className="app-shell learner-shell">
    <a className="skip-link" href={`#${mainId}`}>Skip to content</a>
    <header className="topbar" inert={drawerOpen}>
      <button type="button" className="icon-button mobile-menu" aria-label="Open menu" aria-expanded={drawerOpen} aria-controls={sidebarId} onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
      <Link href="/dashboard" className="learner-brand" aria-label="Atlas Learning overview"><Logo /></Link>
      <form className="top-search header-course-search" action="/courses" role="search"><Search size={17} /><input type="search" name="q" placeholder="Search courses" aria-label="Search courses" /></form>
      <nav className="top-nav">
        <Link href="/courses">Explore <ChevronRight size={14} /></Link>
        {isHeadteacher && <Link href="/school/analytics">Analysis</Link>}
        {(isAtlasAdmin || isInstructor) && <Link href="/admin/courses">Course studio</Link>}
        <Link href="/help">Support</Link>
      </nav>
      <div className="top-actions">
        <span className="school-name">{schoolName || 'Atlas Learning'}</span>
        <NotificationBell />
        <div className="avatar">{initials}</div>
        <span className="user-name">{user?.name || 'Loading...'}<small>{user?.role === 'HEADTEACHER' ? 'Headteacher' : user?.role === 'ATLAS_ADMIN' ? 'Atlas Admin' : user?.role === 'ATLAS_EMPLOYEE' ? 'Atlas Employee' : user?.role === 'INSTRUCTOR' ? 'Instructor' : user?.role === 'PARENT' ? 'Parent' : 'Teacher'}</small></span>
      </div>
    </header>
    <div className="body-layout">
      {drawerOpen && <button type="button" className="sidebar-scrim" aria-label="Close menu" tabIndex={-1} onClick={() => setSidebarOpen(false)} />}
      <aside id={sidebarId} ref={sidebarRef} className={`sidebar ${drawerOpen ? 'open' : ''}`} role={drawerOpen ? 'dialog' : undefined} aria-modal={drawerOpen || undefined} aria-label="Workspace navigation" aria-hidden={compact && !drawerOpen ? true : undefined} inert={compact && !drawerOpen} tabIndex={-1}>
        <div className="sidebar-head">
          <Logo />
          <button type="button" className="icon-button close-menu" onClick={() => setSidebarOpen(false)} aria-label="Close menu" data-dialog-initial-focus><X size={19} /></button>
        </div>
        <div className="side-label">Workspace</div>
        {isInstructor ? <>
          <Link href="/admin" className={`side-item ${pathname === '/admin' ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <Home size={18} /><span>Overview</span>{pathname === '/admin' && <span className="active-pill" />}
          </Link>
          <Link href="/admin/courses" className={`side-item ${pathname.startsWith('/admin/courses') ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <Shield size={18} /><span>Course management</span>{pathname.startsWith('/admin/courses') && <span className="active-pill" />}
          </Link>
        </> : <>
          <Link href="/dashboard" className={`side-item ${pathname === '/dashboard' ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <Home size={18} /><span>Overview</span>{pathname === '/dashboard' && <span className="active-pill" />}
          </Link>
          <Link href="/courses" className={`side-item ${pathname.startsWith('/courses') ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <BookOpen size={18} /><span>My learning</span>{pathname.startsWith('/courses') && <span className="active-pill" />}
          </Link>
        </>}
        {isHeadteacher && <Link href="/school/analytics" className={`side-item ${pathname === '/school/analytics' ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
          <BarChart3 size={18} /><span>School analytics</span>{pathname === '/school/analytics' && <span className="active-pill" />}
        </Link>}
        {isHeadteacher && <Link href="/school/teachers" className={`side-item ${pathname === '/school/teachers' ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
          <Users size={18} /><span>Manage teachers</span>{pathname === '/school/teachers' && <span className="active-pill" />}
        </Link>}
        {isHeadteacher && <Link href="/school/parents" className={`side-item ${pathname === '/school/parents' ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
          <HeartHandshake size={18} /><span>Parents</span>{pathname === '/school/parents' && <span className="active-pill" />}
        </Link>}
        <div className="side-divider" />
        <div className="side-label">Account</div>
        <Link href="/settings" className={`side-item ${pathname === '/settings' ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
          <Settings size={18} /><span>Settings</span>{pathname === '/settings' && <span className="active-pill" />}
        </Link>
        <div className="sidebar-bottom">
          <Link href="/help" className="support-card" onClick={() => setSidebarOpen(false)}><ShieldCheck size={20} /><div><strong>Need a hand?</strong><span>Atlas Support is here</span></div><ChevronRight size={16} /></Link>
          <button className="logout" onClick={() => signOut({ callbackUrl: '/login' })}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>
      <main id={mainId} tabIndex={-1} className="main-content" inert={drawerOpen}>{children}</main>
    </div>
  </div>
}
