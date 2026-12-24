import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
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
 * Öffnen ins Blatt, bleibt dort (Tab läuft im Kreis) und springt beim
 * Schließen zurück.
 */
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])'

/** Die Seite hinter einem Blatt ist nicht bedienbar: auch für Vorlesehilfen, die `aria-modal` nicht beachten. */
let openSheets = 0
function lockPage(step: 1 | -1) {
  openSheets += step
  document.getElementById('root')?.toggleAttribute('inert', openSheets > 0)
}

/**
 * Tastatur eines Dialogs: Fokus beim Öffnen hinein, Tab läuft im Kreis, Escape
 * ruft `onClose`, beim Schliessen geht der Fokus zurück. Auch für Blätter, die
 * nicht `Sheet` sind (Abschluss, Kamera).
 */
export function useDialogFocus(box: RefObject<HTMLElement | null>, onClose: () => void, { open = true, from, fallback }: {
  open?: boolean
  /** Auslöser, falls er schon beim Zeichnen festgehalten werden muss. */
  from?: HTMLElement | null
  /** Ziel, wenn der Auslöser inzwischen ersetzt wurde (CSS-Selektor). */
  fallback?: string
} = {}) {
  // Die Aufrufer reichen bei jedem Neurendern eine neue Funktion herein; hinge
  // der Effekt an ihr, spränge der Fokus beim Tippen zurück an den Anfang.
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const before = from ?? (document.activeElement as HTMLElement | null)
    box.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      const own = box.current
      // Liegen mehrere Dialoge übereinander, gilt nur der oberste.
      const top = Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]')).at(-1)
      if (!own || !top || !own.contains(top)) return
      // Ein Dialog im Dialog (Satz-Zusammenfassung) behält Tab für sich; Escape schliesst dann nicht den äusseren.
      if (e.key === 'Escape' && top === own) close.current()
      if (e.key !== 'Tab') return
      const items = Array.from(top.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0)
      const first = items[0]
      const last = items.at(-1)
      const at = document.activeElement
      const outside = !top.contains(at)
      if (!first || !last) {
        e.preventDefault()
        top.focus()
      } else if (e.shiftKey && (outside || at === first || at === top)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (outside || at === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      const back = before?.isConnected ? before : fallback ? document.querySelector<HTMLElement>(fallback) : null
      back?.focus?.({ preventScroll: true })
    }
  }, [open])
}

export function Sheet({ open, onClose, title, label, children, testId = 'sheet', className }: {
  open: boolean
  onClose: () => void
  title?: string
  /** Name des Dialogs, wenn er keine sichtbare Überschrift hat. */
  label?: string
  children: ReactNode
  testId?: string
  className?: string
}) {
  const { t } = useTranslation()
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  // Vor `useDialogFocus`: beim Schliessen muss die Seite frei sein, bevor der Fokus zurückgeht.
  useEffect(() => {
    if (!open) return
    lockPage(1)
    return () => lockPage(-1)
  }, [open])
  useDialogFocus(box, onClose, { open })
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? id : undefined}
        aria-label={title ? undefined : label}
        tabIndex={-1}
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className={cn('max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[var(--radius-hero)] border border-glass-border bg-surface px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-3)] outline-none sm:rounded-[var(--radius-hero)]', className)}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-pill bg-line-strong/60" aria-hidden />
        <div className="flex items-start justify-between gap-3">
          {title ? <h2 id={id} className="font-display text-[24px] leading-tight font-semibold">{title}</h2> : <span />}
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
