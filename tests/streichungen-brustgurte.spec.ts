import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { HEART_RATE_STRAPS } from '../src/data/heartRateStraps'
import { openGuest } from './helpers'
import { SPRACHEN, type Sprache } from './streichungen'

/** Brustgurte ohne «Empfohlen» und ohne Qualitätsaussage (Vorschlag 72), App. Die Website bleibt unverändert, der Vorschlag steht in docs/offen.md. */
const datei = (pfad: string) => readFileSync(new URL(`../${pfad}`, import.meta.url), 'utf-8')
const hrv = (sprache: Sprache) => JSON.parse(datei(`src/i18n/${sprache}.extra.json`)).hrv

/** Wortstamm von «geprüft» je Sprache. */
const nichtGeprueft: Record<Sprache, string> = {
  de: 'nicht geprüft', en: 'Not checked', es: 'No comprobado', fr: 'Non vérifié', nl: 'niet gecontroleerd', sv: 'Inte kontrollerat', da: 'Ikke kontrolleret', nb: 'Ikke kontrollert',
}
const qualitaet: Record<Sprache, string> = {
  de: 'Qualität', en: 'quality', es: 'calidad', fr: 'qualité', nl: 'kwaliteit', sv: 'kvalitet', da: 'kvalitet', nb: 'kvalitet',
}

test('kein Gurt trägt eine Empfehlung', () => {
  for (const strap of HEART_RATE_STRAPS) expect(strap).not.toHaveProperty('recommended')
})

test('alle Sprachen: keine Empfehlung, keine Qualitätsaussage, dafür der Vorbehalt', () => {
  for (const sprache of SPRACHEN) {
    const app = hrv(sprache)
    expect(app.straps, sprache).not.toHaveProperty('recommended')
    expect(app.strapNote.budget, sprache).not.toContain(qualitaet[sprache])
    expect(app.straps.unchecked, sprache).toContain(nichtGeprueft[sprache])
  }
  expect(hrv('de').straps.title).toBe('Welche Gurte in der Regel funktionieren')
})

test('der Bildschirm zeigt den Vorbehalt und keine Empfehlung', async ({ page }) => {
  await openGuest(page)
  await page.goto('/hrv-messung', { waitUntil: 'domcontentloaded' })
  const gurte = page.getByTestId('hrv-straps')
  await expect(gurte).toContainText('Von KYDON nicht geprüft')
  await expect(gurte).toContainText('Welche Gurte in der Regel funktionieren')
  await expect(gurte).not.toContainText('Empfohlen')
})
