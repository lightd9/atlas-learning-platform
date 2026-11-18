'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { useFocusTrap } from '@/hooks/useFocusTrap'

interface AppModalProps {
  title: string
  eyebrow?: string
  description?: string
  icon?: React.ReactNode
  width?: number
  dirty?: boolean
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  confirmMessage?: string
}

export default function AppModal({
  title,
  eyebrow,
  description,
  icon,
  width = 520,
  dirty = false,
  onClose,
  children,
  footer,
  confirmMessage = 'You have unsaved changes. Are you sure you want to close? Your changes will be lost.',
}: AppModalProps) {
  const titleId = useId()
  const [phase, setPhase] = useState<'enter' | 'exit'>('enter')
  const [confirming, setConfirming] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const confirmRef = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const confirmTitleId = useId()
  useFocusTrap(panelRef, !confirming)
  useFocusTrap(confirmRef, confirming)
  useEffect(() => () => clearTimeout(closeTimer.current), [])

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    function updateViewport() {
      const root = viewportRef.current
      if (!root) return
      // The on-screen keyboard can shrink the visual viewport without changing
      // CSS viewport units. Keep the form and footer inside the usable area.
      if (viewport!.scale !== 1) {
        root.style.removeProperty('--app-modal-viewport-height')
        root.style.removeProperty('--app-modal-viewport-top')
        return
      }
      root.style.setProperty('--app-modal-viewport-height', `${viewport!.height}px`)
      root.style.setProperty('--app-modal-viewport-top', `${viewport!.offsetTop}px`)
    }
    updateViewport()
    viewport.addEventListener('resize', updateViewport)
    viewport.addEventListener('scroll', updateViewport)
    return () => {
      viewport.removeEventListener('resize', updateViewport)
      viewport.removeEventListener('scroll', updateViewport)
    }
  }, [])

  const close = useCallback(() => {
    setPhase('exit')
    clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      onClose()
    }, 160)
  }, [onClose])

  const requestClose = useCallback(() => {
    if (dirty && !confirming) {
      setConfirming(true)
      return
    }
    close()
  }, [dirty, confirming, close])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      const root = panelRef.current
      if (!root) return
      if (confirming) {
        setConfirming(false)
        return
      }
      requestClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [confirming, requestClose])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  return (
    <div
      className={`app-modal-root ${phase === 'exit' ? 'app-modal-exit' : ''}`}
      ref={viewportRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="app-modal-backdrop"
        onClick={requestClose}
        aria-hidden="true"
      />
      <div className="app-modal-panel" style={{ maxWidth: width }} role="none" ref={panelRef} tabIndex={-1} inert={confirming}>
        <div className="app-modal-scroll">
          <div className="app-modal-header">
            {icon ? <span className="app-modal-icon">{icon}</span> : null}
            <div className="app-modal-heading">
              {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
              <h3 id={titleId}>{title}</h3>
              {description ? <p className="muted">{description}</p> : null}
            </div>
            <button
              type="button"
              className="icon-button app-modal-close"
              onClick={requestClose}
              aria-label="Close"
            >
              <X size={17} />
            </button>
          </div>
          <div className="app-modal-content">{children}</div>
        </div>
        {footer ? <div className="app-modal-footer">{footer}</div> : null}
      </div>

      {confirming && (
        <div className="app-modal-confirm" role="alertdialog" aria-modal="true" aria-labelledby={confirmTitleId}>
          <div className="app-modal-confirm-card" ref={confirmRef} tabIndex={-1}>
            <div className="app-modal-confirm-icon">
              <AlertTriangle size={20} />
            </div>
            <h4 id={confirmTitleId}>Discard unsaved changes?</h4>
            <p>{confirmMessage}</p>
            <div className="app-modal-confirm-actions">
              <button type="button" className="secondary-button" onClick={() => setConfirming(false)}>
                Keep editing
              </button>
              <button type="button" className="primary-button app-modal-confirm-danger" onClick={close}>
                Discard changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
