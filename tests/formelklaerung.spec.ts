import { readFileSync } from 'node:fs'
import { openGuest } from './helpers'
import { askedVariantFields, variantKeyOf } from '../src/domain/testVariantEntry'
import { expect, test } from '@playwright/test'
import { getTest } from '../src/data/testCatalog'
import { eurReadout, eurMethodMissing } from '../src/domain/combinedMetrics'
import { cohortContribution } from '../src/domain/communityCohort'
import { protocolSpecFor } from '../src/data/protocolTexts'
import { formulaFor } from '../src/domain/formulaRegistry'
import { incomparableReason, sameProtocol } from '../src/domain/protocolMatch'
import { taperProjection, type DailySeries } from '../src/domain/runMetrics'
import type { StoredResult } from '../src/lib/store/localStore'

/** Fachliche Klärung offener Formelschlüssel (docs/forschung/formeln/klaerung-acht-schluessel.md). */

const res = (testSlug: string, values: Record<string, number>, over: Record<string, unknown> = {}) =>
  ({ id: String(Math.random()), testSlug, values, metrics: values, score: 1, performedAt: '2026-12-01T10:00:00.000Z', protocol: { version: '1.0' }, ...over }) as unknown as StoredResult

test('Taper: der Renntag selbst trägt noch keine Last in die Form', () => {
  const series = { days: ['2026-12-01'], load: [70], fitness: [70], fatigue: [70], form: [0] } as unknown as DailySeries
  // Rennen übermorgen: nur der Vortag (55 % Last) geht ein.
  const got = taperProjection(series, '2026-12-03')!.formOnRaceDay
  expect(got).toBeCloseTo(70 + (38.5 - 70) / 42 - (70 + (38.5 - 70) / 7), 9)
  expect(taperProjection(series, '2026-12-02')!.formOnRaceDay).toBeCloseTo(0, 9)
})

test('CMJ/SJ: ohne angegebenes Messverfahren kein Verhältnis', () => {
  const paar = (a?: string, b?: string) => [
    res('countermovement_jump', { jumpHeightCm: 44 }, { protocol: { version: '1.0', method: a } }),
    res('squat_jump', { jumpHeightCm: 40 }, { protocol: { version: '1.0', method: b } }),
  ]
  for (const [a, b] of [[undefined, undefined], ['force_plate', undefined]] as const) {
    expect(eurReadout(paar(a, b))).toBeNull()
    expect(eurMethodMissing(paar(a, b))).toBe(true)
  }
  expect(eurReadout(paar('force_plate', 'force_plate'))!.ratio).toBeCloseTo(1.1, 9)
  expect(eurMethodMissing(paar('force_plate', 'force_plate'))).toBe(false)
  expect(eurReadout(paar('force_plate', 'contact_mat'))).toBeNull()
})

test('Texte: Startwert, Messfehler, Blockvergleich und Laufbereiche', () => {
  const note = (k: string) => formulaFor(k)!.note!
  expect(note('run_form_banister')).toContain('ohne Quelle')
  expect(note('run_form_banister')).toContain('Tag 84')
  expect(note('typical_error_percent')).not.toContain('Anstieg kaum')
  expect(note('typical_error_percent')).toContain('kein Verfahren belegt')
  expect(formulaFor('e1rm_block_compare')!.formula).toContain('Dreissigstel')
  expect(note('cs_intensity_domains')).not.toContain('nicht publiziert')
  expect(note('cs_intensity_domains')).toContain('keine Quelle gefunden')
  expect(note('run_taper_projection')).toContain('bis zum Vortag')
  for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']) {
    const texts = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).formulaText
    for (const k of ['run_form_banister', 'typical_error_percent', 'cs_intensity_domains', 'run_taper_projection']) expect(texts[k].note, `${lang} ${k}`).toBeTruthy()
    if (lang !== 'de') expect(texts.cs_intensity_domains.note, lang).not.toBe(note('cs_intensity_domains'))
  }
})

test('10RM: die Summe wird nur bei gleichem, benanntem Übungspaar verglichen', () => {
  const zehn = (values: Record<string, number>) => res('strength_10rm', { squat10RmKg: 100, press10RmKg: 60, total10RmKg: 160, ...values })
  expect(getTest('strength_10rm')!.fields.find((f) => f.key === 'squatExercise')?.choices).toEqual([1, 2, 3, 4])
  const benannt = { squatExercise: 1, pressExercise: 1 }
  expect(incomparableReason(zehn(benannt))).toBeNull()
  expect(sameProtocol(zehn(benannt), zehn(benannt))).toBe(true)
  expect(sameProtocol(zehn(benannt), zehn({ squatExercise: 2, pressExercise: 1 }))).toBe(false)
  // Alte Messungen und «andere»: unbekannt, also auch untereinander kein Vergleich.
  for (const values of [{ pressExercise: 1 }, {}, { squatExercise: 4, pressExercise: 1 }, { squatExercise: 1, pressExercise: 2 }] as Record<string, number>[]) {
    expect(incomparableReason(zehn(values))).toBe('quality.exerciseUnknown')
    expect(sameProtocol(zehn(values), zehn(values))).toBe(false)
  }
})

test('Vergleichsgruppe: das Jahr ist das Ortsjahr, nicht das UTC-Jahr', () => {
  const zone = process.env.TZ
  process.env.TZ = 'Pacific/Auckland'
  const result = res('standing_broad_jump', {}, { metrics: { distanceM: 2.4 }, performedAt: '2026-12-31T12:00:00.000Z', sex: 'female', ageYears: 30, protocol: { version: '1.0', method: protocolSpecFor('standing_broad_jump')!.methods[0] } })
  const got = cohortContribution(result as never, 'distanceM', true)
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
  expect(got).toMatchObject({ ok: true, record: { year: 2027 } })
})

test('T5/T6: Zählweise ohne Vorauswahl; ohne Angabe nie mit einer Angabe verglichen', () => {
  const tragen = (values: Record<string, number>) => res('farmers_carry', { durationSeconds: 40, loadKg: 40, distanceM: 40, ...values })
  expect(sameProtocol(tragen({ loadBasis: 1 }), tragen({ loadBasis: 1 }))).toBe(true)
  expect(sameProtocol(tragen({ loadBasis: 1 }), tragen({ loadBasis: 2 }))).toBe(false)
  expect(sameProtocol(tragen({}), tragen({ loadBasis: 1 }))).toBe(false)
  // Feste Vorschrift (2 × 18 kg): die Zählweise steht schon fest und wird nicht gefragt.
  const gefragt = (slug: string, values: Record<string, number>) => askedVariantFields(slug, values).map((f) => f.key)
  expect(gefragt('farmers_carry', {})).toContain('loadBasis')
  expect(gefragt('farmers_carry', { carryForm: 1 })).not.toContain('loadBasis')
  // Zugzahl: nur gefragt, wo gezählt wurde; die Zeit bleibt vergleichbar.
  expect(gefragt('swim_100m_backstroke', { strokeCount: 40 })).toContain('strokeUnit')
  expect(gefragt('swim_100m_backstroke', {})).not.toContain('strokeUnit')
  const ruecken = (values: Record<string, number>) => res('swim_100m_backstroke', { durationSeconds: 80, poolLengthM: 25, strokeCount: 40, ...values })
  expect(sameProtocol(ruecken({}), ruecken({ strokeUnit: 2 }))).toBe(true)
})

test('T5 am Bildschirm: die Auswahl steht leer da, in der gewählten Sprache', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/farmers_carry', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('variant-loadBasis')).toHaveValue('')
  await expect(page.getByTestId('variant-fields')).toContainText('Zählweise des Gewichts')
  await page.goto('/tests/swim_100m_backstroke', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('variant-strokeUnit')).toHaveCount(0)
  await page.locator('#ergebnis-erfassen input').nth(1).waitFor()
  await page.getByLabel('Zugzahl').fill('40')
  await expect(page.getByTestId('variant-strokeUnit')).toHaveValue('')
})

test('Keine Rohschlüssel auf Ergebnis und Verlauf bei alten Messungen ohne die neuen Angaben', async ({ page }) => {
  await openGuest(page)
  const alt = (id: string, testSlug: string, values: Record<string, number>, metrics: Record<string, number>) => ({
    id,
    testSlug,
    values,
    metrics,
    score: Object.values(metrics)[0],
    performedAt: '2026-01-05T10:00:00.000Z',
    createdAt: '2026-01-05T10:00:00.000Z',
    note: '',
    photo: null,
  })
  const results = [
    alt('kraft', 'strength_10rm', { squat10RmKg: 100, press10RmKg: 60 }, { total10RmKg: 160 }),
    alt('tragen', 'farmers_carry', { durationSeconds: 40, loadKg: 40, distanceM: 40 }, { durationSeconds: 40 }),
    alt('ruecken', 'swim_100m_backstroke', { durationSeconds: 80, poolLengthM: 25, strokeCount: 40 }, { durationSeconds: 80, strokes_per_100m: 40 }),
  ]
  await page.evaluate((list) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].results = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, results)
  const bereiche = [...new Set(['de', 'de.extra'].flatMap((f) => Object.keys(JSON.parse(readFileSync(`src/i18n/${f}.json`, 'utf8')))))]
  const roh = new RegExp(`(?<![\\w./-])(${bereiche.join('|')})\\.[a-zA-Z][\\w.]*`, 'g')
  for (const r of results) {
    for (const path of [`/ergebnis/${r.id}`, `/verlauf/test/${r.testSlug}`, '/verlauf', '/verlauf/werte']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.locator('h1').first().waitFor()
      await page.waitForTimeout(400)
      expect((await page.locator('body').innerText()).match(roh) ?? [], `${r.testSlug} ${path}`).toEqual([])
    }
  }
})

test('Tragetest nach fester Vorschrift: eine zusätzliche Angabe zur Zählweise trennt nichts; «Je Hand» in allen Sprachen', () => {
  const tragen = (values: Record<string, number>) => res('farmers_carry', { durationSeconds: 40, carryForm: 1, ...values })
  expect(sameProtocol(tragen({ loadBasis: 1 }), tragen({}))).toBe(true)
  expect(sameProtocol(tragen({ loadBasis: 1 }), tragen({ loadBasis: 2 }))).toBe(true)
  expect(variantKeyOf(tragen({ loadBasis: 1 }))).toBe(variantKeyOf(tragen({})))
  const einzahl = { de: 'Je Hand', en: 'Per hand', da: 'Pr. hånd', es: 'Por mano', fr: 'Par main', nb: 'Per hånd', nl: 'Per hand', sv: 'Per hand' }
  for (const [lang, text] of Object.entries(einzahl)) expect(JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).variants.loadBasis['1'], lang).toBe(text)
  expect(formulaFor('run_taper_projection')!.note).toContain('KYDON-Regel: Gerechnet wird bis zum Vortag')
})
