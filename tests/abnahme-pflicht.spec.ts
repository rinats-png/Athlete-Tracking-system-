import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { APP_LOCALES } from '../src/i18n/locales'
import { samozinoJumpProfile } from '../src/domain/fieldPhysiology'
import { comparableResults } from '../src/domain/change'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
import { netz } from './ohneNetz'

/** Unabhängige Abnahme der Betreiberentscheidungen 20, 21, 23, 28, 29 und 33 (`docs/masterauftraege/09-…`, Abschnitte C und D). */

const TESTS = ['farmers_carry', 'sled_push', 'sled_drag', 'stair_climb', 'loaded_march']
const mess = (testSlug: string, id: string, tag: string, values: Record<string, number>) => ({
  id, testSlug, performedAt: `${tag}T10:00:00.000Z`, values, metrics: { durationSeconds: values.durationSeconds }, score: values.durationSeconds, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
  context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, photo: null, createdAt: `${tag}T10:00:00.000Z`,
})
async function lade(page: Page, results: unknown[], locale = 'de', zweite: unknown[] | null = null) {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', birthDate: '1996-01-01', sex: 'male', disciplineId: 'hyrox' })
  d.athletes[0].results = results as never
  if (zweite) { d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'zwei', name: 'Zwei', isSelf: false, results: zweite } as never); d.athletes[0].name = 'Eins'; Object.assign(d, { role: 'coach' }) }
  await page.evaluate(([s, l]) => { localStorage.setItem('kydon.data.v1', s); localStorage.setItem('kydon.locale', l); localStorage.setItem('kydon.mode', 'own') }, [JSON.stringify(d), locale])
}
const strecke = (page: Page) => page.getByLabel(/Distanz|Strecke/).first()

test('28: Was angezeigt wird, hält einen Ableseschritt je Höhe aus', () => {
  test.fail(true, 'Mangel PF-1: 35 und 33,5 cm mit 40 kg ergeben 152 W/kg; einen Ableseschritt daneben 95 W/kg oder gar nichts')
  const p = (a: number, b: number, l: number) => samozinoJumpProfile(80, 0.35, [{ addedKg: 0, jumpHeightCm: a }, { addedKg: l, jumpHeightCm: b }])?.pmaxWPerKg ?? null
  const kippt: string[] = []
  // Grosszügig: Wer einen halben Zentimeter daneben liest, darf nicht um mehr als die Hälfte danebenliegen oder den Wert verlieren.
  for (const a of [25, 35, 45]) for (const l of [20, 40, 60]) for (let b = a - 1.5; b > a / 2; b -= 0.5) {
    const mitte = p(a, b, l)
    if (mitte == null) continue
    const rand = [p(a + 0.5, b - 0.5, l), p(a - 0.5, b + 0.5, l)]
    if (rand.some((r) => r == null || Math.abs(r / mitte - 1) > 0.5)) kippt.push(`${a}/${b} +${l} kg: ${mitte.toFixed(0)} → ${rand.map((r) => r?.toFixed(0) ?? 'kein Wert').join(', ')}`)
  }
  expect(kippt).toEqual([])
})

test('21: ohne Strecke zählt eine Messung in keinem Vergleich, mit gleicher Strecke wieder', () => {
  for (const slug of TESTS) {
    const last = { durationSeconds: 60, loadKg: 40 }
    const m = (id: string, tag: string, v: object) => mess(slug, id, tag, { ...last, ...v }) as never
    const [ohne, a, b, andere] = [m('o', '2026-01-01', {}), m('a', '2026-02-01', { distanceM: 20 }), m('b', '2026-03-01', { distanceM: 20 }), m('c', '2026-04-01', { distanceM: 40 })]
    expect(comparableResults([ohne, a, b], slug).map((r) => r.id), slug).toEqual(['a', 'b'])
    expect(comparableResults([a, b, andere], slug).map((r) => r.id), slug).toEqual(['c'])
    expect(getTest(slug)!.fields.find((f) => f.key === 'distanceM')!.required, slug).toBe(true)
  }
})

test('23: vorbelegt wird nur die eigene, jüngste Strecke desselben Tests; gespeichert wird, was dasteht, auch ohne Netz', async ({ page, context }) => {
  await lade(page, [
    mess('sled_push', 'neu', '2026-05-01', { durationSeconds: 18, loadKg: 100, distanceM: 30 }),
    mess('sled_push', 'alt', '2026-01-01', { durationSeconds: 18, loadKg: 100, distanceM: 15 }),
    mess('sled_drag', 'fremd', '2026-06-01', { durationSeconds: 18, loadKg: 100, distanceM: 45 }),
  ], 'de', [mess('sled_push', 'andere', '2026-07-01', { durationSeconds: 18, loadKg: 100, distanceM: 50 })])
  await page.goto('/tests/stair_climb')
  await expect(strecke(page)).toHaveValue('')
  await page.goto('/tests/sled_push')
  await expect(strecke(page)).toHaveValue('30')
  await netz(context, false)
  // Geleert bleibt geleert, und ohne Strecke wird nicht gespeichert.
  await page.getByRole('spinbutton', { name: 'Zeit' }).fill('0')
  await page.getByRole('spinbutton', { name: 'sek' }).fill('17')
  await page.getByLabel(/Last|Gewicht/).first().fill('100')
  await strecke(page).fill('')
  const zahl = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.length)
  const speichern = page.locator('main').getByRole('button', { name: /speichern/i }).last()
  await expect(speichern).toBeDisabled()
  expect(await zahl()).toBe(3)
  await strecke(page).fill('30')
  await speichern.click()
  await expect.poll(zahl).toBe(4)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.map((r: { values: { distanceM: number } }) => r.values.distanceM).sort())).toEqual([15, 30, 30, 45])
  await netz(context, true)
})

test('29, 33: Preis- und Haftungstext in 8 Sprachen: vorhanden, eigenständig, kein alter Rest', () => {
  const texte = APP_LOCALES.map((l) => {
    const lies = (n: string) => JSON.stringify(JSON.parse(readFileSync(`src/i18n/${n}.json`, 'utf8')))
    const extra = JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf8'))
    expect(lies(l), l).toContain('"requirementGap"')
    return extra.assessments.disclaimer as string
  })
  expect(new Set(texte).size).toBe(APP_LOCALES.length)
  // Herkunft, Gültigkeitsbereich, Grenzen: im Deutschen je ein eigener Satz.
  expect(texte[APP_LOCALES.indexOf('de' as never)]).toMatch(/Quellen[\s\S]*nur für[\s\S]*Ohne passende Quelle/)
})
