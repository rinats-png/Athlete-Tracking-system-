import { useEffect, useRef } from 'react'

/**
 * Nach einem Seitenwechsel steht der Fokus auf der Überschrift der neuen
 * Seite (WCAG 2.4.3): Vorlesehilfen lesen sie vor, die Tastatur macht dort
 * weiter. Hat die Seite selbst ein Feld fokussiert oder ist ein Dialog offen,
 * bleibt es dabei. Ein Wechsel nur der Adressangaben ist keine neue Seite.
 */
export function useFokusNachSeitenwechsel(pathname: string, hash: string) {
  const shown = useRef(pathname)
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    if (hash) return
    const main = document.getElementById('main')
    if (!main) return
    const move = () => {
      // Lädt die Seite noch, warten.
      if (main.querySelector('[aria-busy="true"]')) return false
      const h = main.querySelector<HTMLElement>('h1')
      if (!h) return false
      const at = document.activeElement
      if (at && (main.contains(at) || at.closest('dialog,[role="dialog"]'))) return true
      if (!h.hasAttribute('tabindex')) h.tabIndex = -1
      h.focus({ preventScroll: true })
      return true
    }
    if (move()) return
    const watch = new MutationObserver(() => {
      if (move()) stop()
    })
    // Kommt keine Überschrift, nimmt der Inhaltsbereich den Fokus.
    const late = window.setTimeout(() => {
      stop()
      if (!main.contains(document.activeElement)) {
        main.tabIndex = -1
        main.focus({ preventScroll: true })
      }
    }, 4000)
    const stop = () => {
      watch.disconnect()
      window.clearTimeout(late)
    }
    watch.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-busy'] })
    return stop
  }, [pathname, hash])
}
