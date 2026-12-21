import type { Page, ConsoleMessage } from '@playwright/test'

/** Sammelt Konsolenfehler, Laufzeitfehler und fehlgeschlagene Anfragen. */
export function beobachte(page: Page) {
  const fehler: string[] = []
  const anfragenFehl: string[] = []
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error') fehler.push(m.text())
  })
  page.on('pageerror', (e) => fehler.push(String(e)))
  page.on('requestfailed', (r) => {
    const text = r.failure()?.errorText ?? ''
    // Ein vorgeladener Clip, der beim Seitenwechsel nicht mehr gebraucht wird, wird vom Browser abgebrochen.
    if (r.resourceType() === 'media' && /ERR_ABORTED/.test(text)) return
    anfragenFehl.push(`${r.url()} ${text}`)
  })
  return { fehler, anfragenFehl }
}

export const WIDTHS = [320, 360, 375, 390, 412, 430, 480, 600, 768, 820, 1024, 1280, 1440, 1536, 1920, 2560]
export const SPRACHEN = ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl'] as const
