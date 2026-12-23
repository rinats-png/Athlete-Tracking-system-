import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { eurReadout, eurMethodMissing } from '../src/domain/combinedMetrics'
import { cohortContribution } from '../src/domain/communityCohort'
import { protocolSpecFor } from '../src/data/protocolV1'
import { formulaFor } from '../src/domain/formulaRegistry'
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

test('Vergleichsgruppe: das Jahr ist das Ortsjahr, nicht das UTC-Jahr', () => {
  const zone = process.env.TZ
  process.env.TZ = 'Pacific/Auckland'
  const result = res('standing_broad_jump', {}, { metrics: { distanceM: 2.4 }, performedAt: '2026-12-31T12:00:00.000Z', sex: 'female', ageYears: 30, protocol: { version: '1.0', method: protocolSpecFor('standing_broad_jump')!.methods[0] } })
  const got = cohortContribution(result as never, 'distanceM', true)
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
  expect(got).toMatchObject({ ok: true, record: { year: 2027 } })
})
