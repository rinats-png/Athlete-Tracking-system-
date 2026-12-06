import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Blatt von unten (ruhiges Design, docs/design-ruhig.md): Erklärungen,
 * Formulare und Rückfragen liegen hier statt im Bildschirm. So bleibt jeder
 * Hinweis erhalten, steht aber nicht im Weg.
 *
 * Schließt mit ✕, Tippen auf den Grund oder Escape; der Fokus springt beim
 * Öffnen ins Blatt und beim Schließen zurück.
 */
export function Sheet({ open, onClose, title, children, testId = 'sheet', className }: {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  testId?: string
  className?: string
}) {
  const { t } = useTranslation()
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const dialog = box.current
    if (!dialog) return
    const before = document.activeElement as HTMLElement | null
    dialog.focus()
    const onKey = (e: KeyboardEvent) => {
      // Bei einem verschachtelten Blatt ist nur das aktive Blatt zuständig.
      if (!dialog.contains(document.activeElement)) return
      if (e.key === 'Escape') {
        e.preventDefault()
        close.current()
      }
      if (e.key !== 'Tab') return
      const buttons = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, summary, [tabindex]',
      )).filter((entry) => entry.tabIndex >= 0 && !entry.matches(':disabled') && entry.getClientRects().length > 0)
      const first = buttons[0]
      const last = buttons.at(-1)
      if (e.shiftKey && (document.activeElement === dialog || document.activeElement === first)) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [open])
  if (!open) return null
  return createPortal(
    <div data-kydon-sheet className="fixed inset-0 z-[95] flex items-end justify-center bg-[var(--scrim)] sm:items-center" onClick={onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? id : undefined}
        tabIndex={-1}
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className={cn('kydon-sheet max-h-[88dvh] w-full max-w-lg overflow-y-auto overscroll-contain bg-surface px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-elev-3 outline-none', className)}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-pill bg-line-strong/60" aria-hidden />
        <div className="flex items-start justify-between gap-3">
          {title ? <h2 id={id} className="text-[22px] leading-tight font-bold">{title}</h2> : <span />}
          <button type="button" onClick={onClose} aria-label={t('sheet.close')} data-testid={`${testId}-close`} className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-secondary">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="mt-2">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Erklärtext im Blatt: lesbare Zeilenlänge, ruhige Farbe. */
export function SheetText({ children }: { children: ReactNode }) {
  return <div className="max-w-[60ch] space-y-3 text-[15.5px] leading-relaxed text-ink-secondary">{children}</div>
}
