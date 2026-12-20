import { expect, type Page } from '@playwright/test'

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

/**
 * Öffnet «Mehr»: unter lg liegt es hinter dem Profil (Leiste hat nur fünf
 * Plätze), ab lg in der Kopfzeile.
 */
export async function mehrOeffnen(page: Page) {
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  if (breit(page)) await nav.getByRole('button', { name: 'Mehr' }).click()
  else {
    // Ein Tipp auf den schon aktiven Reiter tut nichts (BottomNav): wer in
    // einem Unterbereich von «Mehr» steht, geht erst über «Heute».
    if ((await nav.getByRole('button', { name: 'Profil' }).getAttribute('aria-current')) === 'page') {
      await nav.getByRole('button', { name: 'Heute' }).click()
      // Erst weiter, wenn «Profil» nicht mehr aktiv ist — sonst verwirft die
      // Leiste den nächsten Tipp als Tipp auf den aktiven Reiter (R12.1b,
      // Tablet-Aussetzer unter Last).
      await expect(nav.getByRole('button', { name: 'Profil' })).not.toHaveAttribute('aria-current', 'page')
    }
    await nav.getByRole('button', { name: 'Profil' }).click()
    await page.waitForURL('**/profil')
    await page.getByTestId('profile-more').getByRole('link', { name: 'Mehr' }).click()
  }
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
    if ((await nav.getByRole('button', { name: 'Profil' }).getAttribute('aria-current')) === 'page') {
      await nav.getByRole('button', { name: 'Heute' }).click()
      // Erst weiter, wenn «Profil» nicht mehr aktiv ist — sonst verwirft die
      // Leiste den nächsten Tipp als Tipp auf den aktiven Reiter (R12.1b,
      // Tablet-Aussetzer unter Last).
      await expect(nav.getByRole('button', { name: 'Profil' })).not.toHaveAttribute('aria-current', 'page')
    }
    await nav.getByRole('button', { name: 'Profil' }).click()
    await page.waitForURL('**/profil')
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

/**
 * Eine Messung über die Oberfläche: Test öffnen, Pflichtwerte der Reihe nach
 * eintragen (in der Reihenfolge des Formulars), optional ein Datum, speichern.
 * Endet auf der Ergebnisseite.
 */
export async function messen(page: Page, slug: string, werte: Array<string | number>, datum?: string) {
  await page.goto(`/tests/${slug}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Ergebnis speichern' }).waitFor()
  if (datum) await page.getByLabel('Datum', { exact: true }).fill(datum)
  const felder = page.locator('main input:not([type=date]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=search])')
  for (const [i, w] of werte.entries()) await felder.nth(i).fill(String(w))
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
}

/** Profil über die Oberfläche: Geschlecht und Geburtsdatum (Referenzen brauchen beides). */
export async function profilAngaben(page: Page, sex: 'Männlich' | 'Weiblich', geburt: string) {
  await profilOeffnen(page)
  await page.getByRole('radiogroup', { name: 'Geschlecht' }).getByRole('radio', { name: sex }).click()
  await page.getByLabel('Geburtsdatum').fill(geburt)
}

/**
 * Tagebuchtag über die Oberfläche (aktueller Tag der Seite): Energie, Schlaf,
 * optional eine Einheit (Art, Dauer in Minuten, RPE). Die Eingaben werden
 * beim Tippen gespeichert.
 */
export async function tagebuchEintrag(
  page: Page,
  e: { energie?: number; schlaf?: string; gewicht?: string; einheit?: { art: string; dauer: string; rpe: number } },
) {
  if (e.energie) await page.getByRole('radio', { name: `Energie: ${e.energie}` }).click()
  if (e.schlaf) await page.getByLabel('Schlaf', { exact: true }).fill(e.schlaf)
  if (e.gewicht) await page.getByLabel('Gewicht', { exact: true }).fill(e.gewicht)
  if (e.einheit) {
    await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
    await page.getByRole('radio', { name: e.einheit.art, exact: true }).click()
    await page.getByLabel('Dauer').fill(e.einheit.dauer)
    await page.getByRole('radio', { name: `Anstrengung (RPE 1–10): ${e.einheit.rpe}` }).click()
    await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  }
}
