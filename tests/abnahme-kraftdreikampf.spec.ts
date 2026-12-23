import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { resetState } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import type { AppLocale } from '../src/i18n/locales'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme A07 (docs/sprint/ABNAHME-PAKETE.md): Kraftdreikampf-Vergleich in der Oberfläche.
 * Seit der Regel der Gruppengrössen (jede Person einmal) gilt OpenPowerlifting statt van den Hoek:
 * belegter Bereich und Viertel innerhalb des Wettkampffelds, keine Stufe.
 */
const BILDER = process.env.ABNAHME_BILDER
const GRUPPE = (JSON.parse(readFileSync(new URL('../docs/forschung/referenzdb/werte/openpowerlifting.json', import.meta.url), 'utf-8')) as { gruppen: Record<string, never>[] }).gruppen
  .find((g: Record<string, any>) => g.test === 'back_squat_1rm' && g.kennzahl === 'last' && g.geschlecht === 'm' && g.alter_von === 30 && g.merkmale.gewichtsklasse === '-83' && g.merkmale.wettkampfart === 'dreikampf' && g.merkmale.doping === 'geprueft')! as Record<string, number>
/** Die zwei Marken der Auswertung um 180 kg; ein einzelner Rang steht nirgends (Entscheid 02 vom 23.12.2026). */
const MARKEN = (() => {
  const p = [5, 10, 25, 50, 75, 90, 95]
  const i = p.findIndex((x) => GRUPPE[`p${x}`] > 180)
  return [p[i - 1], p[i]]
})()
const imBereich = new RegExp(`\\b${MARKEN[0]}\\b.*\\b${MARKEN[1]}\\b`)
const SPEICHERN = /speichern|save|enregistrer|guardar|opslaan|gem\b|gem |spara|lagre/i
const heber = (gewicht: number | null) => {
  const data = emptyData()
  const a = data.athletes[0]
  Object.assign(a.profile, { sex: 'male', birthDate: '1996-01-01', disciplineId: 'powerlifting', performanceLevel: 'competitive', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' })
  if (gewicht) a.biometrics = [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: gewicht, createdAt: '2026-01-01T08:00:00.000Z' }] as never
  return JSON.stringify(data)
}
/** Rahmen des Versuchs, den die Vergleichsgruppe verlangt. */
async function wettkampf(page: Page) {
  for (const feld of ['liftEvent', 'liftGear', 'dopingTested']) await page.getByTestId(`variant-${feld}`).selectOption('1')
}
async function messen(page: Page, locale: AppLocale, theme: string, kg: string, reps: string, gewicht: number | null = 80) {
  await resetState(page)
  await page.evaluate(([d, l, t]) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l); localStorage.setItem('kydon.theme', t) }, [heber(gewicht), locale, theme])
  await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
  const felder = page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]')
  await expect(felder.first()).toBeVisible()
  await felder.nth(0).fill(kg)
  await felder.nth(1).fill(reps)
  await wettkampf(page)
  await page.getByRole('button', { name: SPEICHERN }).first().click()
  await page.waitForURL('**/ergebnis/**')
}

for (const [i, locale] of (['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'] as AppLocale[]).entries())
  test(`${locale}: Einer mit 180 kg wird im Wettkampffeld eingeordnet, 320 px ohne Überlauf`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await messen(page, locale, i % 2 ? 'dark' : 'light', '180', '1')
    const stand = page.getByTestId('result-standing').first()
    // Klasse bis 83 kg, 30 bis 39 Jahre, geprüft: die Marken aus der Auswertung, unabhängig vom Produktcode gelesen.
    await expect(stand).toContainText(imBereich)
    await page.getByTestId('result-sources').first().locator('summary').click()
    const text = await page.getByTestId('result-sources').first().innerText()
    expect(text).toContain('OpenPowerlifting')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    if (BILDER) { await page.waitForTimeout(700); await page.screenshot({ path: `${BILDER}/kdk-${locale}.png`, fullPage: true }) }
  })

test('fünf Wiederholungen oder fehlendes Körpergewicht: kein Perzentil', async ({ page }) => {
  await messen(page, 'de', 'light', '160', '5')
  await expect(page.locator('main')).not.toContainText(/Perzentil \d/)
  await messen(page, 'de', 'light', '180', '1', null)
  await expect(page.locator('main')).not.toContainText(/Perzentil \d/)
})

test('ohne Netz nach dem ersten Laden: messen und einordnen', async ({ page, context }) => {
  await resetState(page)
  await page.evaluate(([d]) => { localStorage.setItem('kydon.data.v1', d); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', 'de') }, [heber(80)])
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await netz(context, false)
  await page.goto('/tests/back_squat_1rm')
  const felder = page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]')
  await felder.nth(0).fill('180')
  await felder.nth(1).fill('1')
  await wettkampf(page)
  await page.getByRole('button', { name: SPEICHERN }).first().click()
  await page.waitForURL('**/ergebnis/**')
  await expect(page.getByTestId('result-standing').first()).toContainText(imBereich)
})

test('320 px: der grosse Messwert bleibt innerhalb der Karte', async ({ page }) => {
  test.fail(true, 'Mangel A07-1: «kg» läuft bei dreistelligen Werten bis an den Kartenrand und wird angeschnitten')
  await page.setViewportSize({ width: 320, height: 720 })
  await messen(page, 'de', 'light', '180', '1')
  await page.waitForTimeout(1500)
  const mass = await page.evaluate(() => {
    const blaetter = [...document.querySelectorAll<HTMLElement>('main *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
    const groesse = (e: Element) => parseFloat(getComputedStyle(e).fontSize)
    const gross = blaetter.sort((a, b) => groesse(b) - groesse(a))[0]
    const r = document.createRange(); r.selectNodeContents(gross)
    let karte: HTMLElement = gross
    while (karte.parentElement && parseFloat(getComputedStyle(karte).borderTopLeftRadius) < 8) karte = karte.parentElement
    return { inhalt: gross.textContent, text: r.getBoundingClientRect().right, karte: karte.getBoundingClientRect().right }
  })
  expect(mass.inhalt).toContain('180')
  expect(mass.text).toBeLessThanOrEqual(mass.karte - 12)
})
