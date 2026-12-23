import { useEffect } from 'react'

const APP = 'KYDON'

/**
 * Jede Seite trägt ihren eigenen Titel (WCAG 2.4.2): die Hauptüberschrift,
 * die ohnehin in der eingestellten Sprache dasteht. Steht in der Überschrift
 * ein Name, nennt `data-title` stattdessen die Seite — Namen gehören nicht in
 * den Verlauf des Browsers.
 */
export function useSeitentitel() {
  useEffect(() => {
    const fallback = document.title
    const set = () => {
      const h = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('h1')
      const text = (h?.dataset.title ?? h?.textContent ?? '').replace(/[\u00ad\u200b]/g, '').trim()
      const next = text && text !== APP ? `${text} · ${APP}` : fallback
      if (document.title !== next) document.title = next
    }
    set()
    const watch = new MutationObserver(set)
    watch.observe(document.body, { subtree: true, childList: true, characterData: true })
    return () => watch.disconnect()
  }, [])
}
