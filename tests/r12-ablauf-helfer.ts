import type { Page } from '@playwright/test'

/**
 * Gemeinsame Hilfen der Nutzerablauf-Prüffälle (R12.1b).
 *
 * Alles, was ein Mensch tut, geht über die Oberfläche. Der Bestand wird nur
 * GELESEN (um zu belegen, was gespeichert wurde) — und dort, wo ein Ablauf
 * Wochen an Vorgeschichte bräuchte, mit `seed` vorbelegt (jeweils im Fall
 * ausdrücklich genannt).
 */

type Roh = {
  role: 'solo' | 'coach'
  lastExportAt: string | null
  athletes: Array<{
    id: string
    name: string
    profile: Record<string, any>
    biometrics: Array<Record<string, any>>
    results: Array<Record<string, any>>
    [k: string]: any
  }>
  [k: string]: any
}

/** Der gespeicherte Gesamtbestand, wie er auf dem Gerät liegt. */
export async function bestand(page: Page): Promise<Roh> {
  return JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.data.v1')) ) ?? '{}')
}

/** Die Ergebnisse des ersten Athleten. */
export async function ergebnisse(page: Page) {
  return (await bestand(page)).athletes?.[0]?.results ?? []
}

/**
 * Bestand ändern und neu laden — nur für Vorgeschichte, die ein Ablauf nicht
 * in vertretbarer Zeit selbst aufbauen kann (z. B. Messungen über Monate).
 */
export async function seed(page: Page, fn: (store: Roh) => void) {
  await page.evaluate((src) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    // eslint-disable-next-line no-new-func
    new Function('store', src)(store)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, `(${fn.toString()})(store)`)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

const breit = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024

/** Öffnet «Mehr» über die Hauptnavigation (Leiste oder Kopfzeile). */
export async function mehrOeffnen(page: Page) {
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await nav.getByRole('button', { name: 'Mehr' }).click()
  await page.getByTestId('more-screen').waitFor()
}

/** Über «Mehr» zu einem Eintrag (Titel wie in der Liste). */
export async function ueberMehr(page: Page, titel: string | RegExp) {
  await mehrOeffnen(page)
  await page.getByTestId('more-screen').getByRole('link', { name: titel }).first().click()
}

/** Profil über die Navigation. */
export async function profilOeffnen(page: Page) {
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  if (!breit(page)) {
    await nav.getByRole('button', { name: 'Profil' }).click()
    return
  }
  await ueberMehr(page, 'Profil')
}

/** Heutiges Datum (Ortstag) als JJJJ-MM-TT, plus Versatz in Tagen. */
export const tag = (offset = 0) => {
  const d = new Date(Date.now() + offset * 86_400_000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
