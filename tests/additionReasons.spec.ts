import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from './helpers'
import { ADDITION_REASONS } from '../src/data/additionReasons'
import { additionReason } from '../src/data/documentCoverage'
import { DISCIPLINES, disciplineById } from '../src/data/sportProfiles'
import { pruefeUebersetzt, texte } from './streichungen'

/**
 * Begründungen ergänzter Tests: in jeder Sprache übersetzt, an beiden Stellen
 * (Sportseite, neuer Termin). Vorher standen sie überall deutsch.
 */
const SPRACHEN = ['en', 'es', 'fr', 'nl', 'sv', 'da', 'nb'] as const
const DEMO = 'judo'
const saetze = disciplineById(DEMO)!.tests.flatMap((t) => additionReason(DEMO, t.slug) ?? [])
const tabelle = (l: string): Record<string, string> => JSON.parse(readFileSync(`src/i18n/content/${l}.json`, 'utf8'))
/** Der angezeigte Satz: Englisch steht im Code, sonst in der Inhaltstabelle. */
const satz = (en: string, l: string) => (l === 'en' ? en : tabelle(l)[en])

test('jeder Schlüssel wird gebraucht und jede Ergänzung hat einen Satz', () => {
  const benutzt = new Set(DISCIPLINES.flatMap((d) => d.tests.flatMap((t) => t.reason ?? [])))
  expect([...benutzt].sort()).toEqual(Object.keys(ADDITION_REASONS).sort())
})

test('alle Begründungen sind in allen Sprachen übersetzt, keine ist der deutsche Satz', () => {
  pruefeUebersetzt(texte(ADDITION_REASONS), Object.values(ADDITION_REASONS).map((r) => r.de))
  for (const l of SPRACHEN) {
    for (const r of Object.values(ADDITION_REASONS)) {
      expect.soft(satz(r.en, l), `${l}: ${r.de}`).toBeTruthy()
      expect.soft(satz(r.en, l), l).not.toBe(r.de)
      // Zahlen bleiben gleich: 400 m, 3–5 km, Protokoll 1.0
      const zahlen = (s: string) => (s.match(/\d+/g) ?? []).sort().join(' ')
      expect.soft(zahlen(satz(r.en, l)), `${l}: ${r.de}`).toBe(zahlen(r.de))
    }
  }
})

test('die Sätze liegen nicht im Startpaket', () => {
  // `sportProfiles.ts` lädt mit dem Start; dort steht nur der Schlüssel.
  const quelle = ['sportProfiles', 'sportProfilesAdditions', 'sportProfilesMasterV2'].map((f) => readFileSync(`src/data/${f}.ts`, 'utf8')).join('\n')
  for (const r of Object.values(ADDITION_REASONS)) expect(quelle).not.toContain(r.de)
  expect(quelle).not.toMatch(/import \{[^}]*\} from '\.\/additionReasons'/)
})

for (const [ort, route] of [['Sportseite', `/sport/${DEMO}`], ['neuer Termin', '/diagnostik/neu']] as const) {
  test(`${ort}: Begründungen in der gewählten Sprache, kein deutscher Satz`, async ({ page }) => {
    expect(saetze.length).toBeGreaterThan(5)
    await openDemo(page)
    for (const l of SPRACHEN) {
      await page.evaluate((x) => localStorage.setItem('kydon.locale', x), l)
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('h1').first()).toBeVisible()
      for (const r of saetze) {
        await expect(page.getByText(satz(r.en, l), { exact: true }).first(), `${l}: ${r.de}`).toBeAttached()
        expect(await page.getByText(r.de, { exact: true }).count(), `${l}: ${r.de}`).toBe(0)
      }
    }
  })
}
