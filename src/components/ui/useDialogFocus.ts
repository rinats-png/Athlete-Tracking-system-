import { useEffect, useRef, type RefObject } from 'react'

/**
 * Was jeder modale Dialog braucht: der Fokus springt beim Öffnen hinein,
 * bleibt dort (Tab läuft im Kreis), Escape schliesst, danach steht der Fokus
 * wieder beim Auslöser. Der Dialog selbst gehört per Portal an `body`, weil
 * die Seite dahinter gesperrt wird.
 */
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])'

/** Die Seite hinter einem Blatt ist nicht bedienbar: auch für Vorlesehilfen, die `aria-modal` nicht beachten. */
let openSheets = 0
function lockPage(step: 1 | -1) {
  openSheets += step
  document.getElementById('root')?.toggleAttribute('inert', openSheets > 0)
}

export function useDialogFocus(open: boolean, onClose: () => void, box: RefObject<HTMLElement | null>) {
  // Die Aufrufer reichen bei jedem Neurendern eine neue Funktion herein; hinge
  // der Effekt an ihr, spränge der Fokus beim Tippen zurück an den Anfang.
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    lockPage(1)
    box.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      const own = box.current
      // Liegen mehrere Dialoge übereinander, gilt nur der oberste.
      if (!own || Array.from(document.querySelectorAll('[aria-modal="true"]')).at(-1) !== own) return
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab') return
      const items = Array.from(own.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0)
      const first = items[0]
      const last = items.at(-1)
      const at = document.activeElement
      const outside = !own.contains(at)
      if (!first || !last) {
        e.preventDefault()
        own.focus()
      } else if (e.shiftKey && (outside || at === first || at === own)) {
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
      lockPage(-1)
      before?.focus?.()
    }
  }, [open, box])
}
