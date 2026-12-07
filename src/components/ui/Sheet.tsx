import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Blatt von unten (ruhiges Design, docs/design-ruhig.md): Erklärungen,
 * Formulare und Rückfragen liegen hier statt im Bildschirm. So bleibt jeder
 * Hinweis erhalten, steht aber nicht im Weg.
 *
 * Fokus, Scrollsperre und Aktionen folgen dem offenen Zustand. Der
 * Austritt zeigt nur noch das letzte Bild und verzögert keine Aktion.
 */
export function Sheet({ open, onClose, title, children, testId = 'sheet', className, placement = 'center' }: {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  testId?: string
  className?: string
  placement?: 'center' | 'side'
}) {
  const { t } = useTranslation()
  const id = useId()
  const [present, setPresent] = useState(false)
  const layer = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const backdropPressed = useRef(false)
  const content = useRef({ title, children })
  const close = useRef(onClose)
  useLayoutEffect(() => {
    close.current = onClose
    if (open) content.current = { title, children }
  }, [open, onClose, title, children])

  useLayoutEffect(() => {
    if (open) {
      setPresent(true)
      return
    }
    if (!present) return

    // Beim erneuten Öffnen wird der alte Austritt aufgehoben.
    const exit = layer.current?.getAnimations?.()[0]
    if (!exit) {
      setPresent(false)
      return
    }
    let active = true
    const done = () => { if (active) setPresent(false) }
    // Ein angehaltener oder gedrosselter Browser darf den Austritt nicht festhalten.
    const duration = exit.effect?.getComputedTiming().endTime
    const backup = window.setTimeout(done, typeof duration === 'number' && Number.isFinite(duration) ? duration + 50 : 260)
    void exit.finished.then(done, done)
    return () => {
      active = false
      window.clearTimeout(backup)
    }
  }, [open, present])

  useLayoutEffect(() => {
    if (!open) return
    const dialog = box.current
    if (!dialog) return
    const before = document.activeElement as HTMLElement | null
    const isTop = () => Array.from(document.querySelectorAll('[data-kydon-sheet="open"]')).at(-1) === layer.current
    dialog.focus({ preventScroll: true })
    const onFocus = (e: FocusEvent) => {
      if (isTop() && e.target instanceof Node && !dialog.contains(e.target)) dialog.focus({ preventScroll: true })
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !isTop()) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close.current()
      }
      if (e.key !== 'Tab') return
      const buttons = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, summary, [tabindex]',
      )).filter((entry) => entry.tabIndex >= 0 && !entry.matches(':disabled') && entry.getClientRects().length > 0)
      const first = buttons[0]
      const last = buttons.at(-1)
      const active = document.activeElement
      if (!first) {
        e.preventDefault()
      } else if (e.shiftKey && (active === dialog || active === first)) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && (active === dialog || active === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('focusin', onFocus)
    return () => {
      backdropPressed.current = false
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('focusin', onFocus)
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [open])
  if (!open && !present) return null
  const view = open ? { title, children } : content.current
  return createPortal(
    <div
      ref={layer}
      data-kydon-sheet={open ? 'open' : 'closing'}
      data-sheet-placement={placement === 'side' ? 'side' : undefined}
      inert={!open}
      aria-hidden={!open || undefined}
      className={cn(
        'fixed inset-0 z-[95] flex items-end justify-center bg-[var(--scrim)]',
        placement === 'side' ? 'sm:items-stretch sm:justify-end' : 'sm:items-center',
      )}
      onPointerDown={(e) => { backdropPressed.current = e.isPrimary && e.target === e.currentTarget }}
      onPointerUp={(e) => {
        if (document.elementFromPoint(e.clientX, e.clientY) !== e.currentTarget) backdropPressed.current = false
      }}
      onPointerCancel={() => { backdropPressed.current = false }}
      onClick={(e) => {
        if (open && backdropPressed.current && e.target === e.currentTarget) onClose()
        backdropPressed.current = false
      }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal={open || undefined}
        aria-labelledby={view.title ? id : undefined}
        tabIndex={-1}
        data-testid={testId}
        onClick={(e) => {
          backdropPressed.current = false
          e.stopPropagation()
        }}
        className={cn('kydon-sheet max-h-[88dvh] w-full max-w-lg overflow-y-auto overscroll-contain bg-surface px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-elev-3 outline-none', className)}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-pill bg-line-strong/60" aria-hidden />
        <div className="flex items-start justify-between gap-3">
          {view.title ? <h2 id={id} className="text-[22px] leading-tight font-bold">{view.title}</h2> : <span />}
          <button type="button" onClick={onClose} aria-label={t('sheet.close')} data-testid={`${testId}-close`} className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-secondary">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="mt-2">{view.children}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Erklärtext im Blatt: lesbare Zeilenlänge, ruhige Farbe. */
export function SheetText({ children }: { children: ReactNode }) {
  return <div className="max-w-[60ch] space-y-3 text-[15.5px] leading-relaxed text-ink-secondary">{children}</div>
}
