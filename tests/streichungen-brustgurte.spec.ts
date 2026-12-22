import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { HEART_RATE_STRAPS } from '../src/data/heartRateStraps'
import { da } from '../landing/src/i18n/da'
import { de } from '../landing/src/i18n/de'
import { en } from '../landing/src/i18n/en'
import { es } from '../landing/src/i18n/es'
import { fr } from '../landing/src/i18n/fr'
import { nb } from '../landing/src/i18n/nb'
import { nl } from '../landing/src/i18n/nl'
import { sv } from '../landing/src/i18n/sv'
import { openGuest } from './helpers'
import { SPRACHEN, type Sprache } from './streichungen'

/** Brustgurte ohne «Empfohlen» und ohne Qualitätsaussage (Vorschlag 72), App und Landingpage. */
const datei = (pfad: string) => readFileSync(new URL(`../${pfad}`, import.meta.url), 'utf-8')
const hrv = (sprache: Sprache) => JSON.parse(datei(`src/i18n/${sprache}.extra.json`)).hrv
const landing: Record<Sprache, Record<string, string>> = { de, en, es, fr, nl, sv, da, nb }

/** Wortstamm von «geprüft» je Sprache. */
const nichtGeprueft: Record<Sprache, string> = {
  de: 'nicht geprüft', en: 'Not checked', es: 'No comprobado', fr: 'Non vérifié', nl: 'niet gecontroleerd', sv: 'Inte kontrollerat', da: 'Ikke kontrolleret', nb: 'Ikke kontrollert',
}
const qualitaet: Record<Sprache, string> = {
  de: 'Qualität', en: 'quality', es: 'calidad', fr: 'qualité', nl: 'kwaliteit', sv: 'kvalitet', da: 'kvalitet', nb: 'kvalitet',
}

test('kein Gurt trägt eine Empfehlung', () => {
  for (const strap of HEART_RATE_STRAPS) expect(strap).not.toHaveProperty('recommended')
  for (const pfad of ['landing/index.html', 'landing/src/style.css']) expect(datei(pfad)).not.toContain('straps__rec')
})

test('alle Sprachen: keine Empfehlung, keine Qualitätsaussage, dafür der Vorbehalt', () => {
  for (const sprache of SPRACHEN) {
    const app = hrv(sprache)
    expect(app.straps, sprache).not.toHaveProperty('recommended')
    expect(app.strapNote.budget, sprache).not.toContain(qualitaet[sprache])
    expect(app.straps.unchecked, sprache).toContain(nichtGeprueft[sprache])
    expect(landing[sprache], sprache).not.toHaveProperty(['straps.recommended'])
    expect(landing[sprache]['straps.unchecked'], `Landing ${sprache}`).toBe(app.straps.unchecked)
  }
  expect(hrv('de').straps.title).toBe('Welche Gurte in der Regel funktionieren')
  expect(datei('landing/index.html')).toContain('data-i18n="straps.unchecked"')
})

test('der Bildschirm zeigt den Vorbehalt und keine Empfehlung', async ({ page }) => {
  await openGuest(page)
  await page.goto('/hrv-messung', { waitUntil: 'domcontentloaded' })
  const gurte = page.getByTestId('hrv-straps')
  await expect(gurte).toContainText('Von KYDON nicht geprüft')
  await expect(gurte).toContainText('Welche Gurte in der Regel funktionieren')
  await expect(gurte).not.toContainText('Empfohlen')
})
