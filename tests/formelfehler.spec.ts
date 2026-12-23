import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { assessQuality } from '../src/domain/dataQuality'
import { entryHints } from '../src/domain/entryHints'
import { sessionFueling } from '../src/domain/fueling'
import { metricLabelKey } from '../src/domain/metricLabel'
import { resultCaveats } from '../src/domain/resultCaveats'
import { fightEnduranceScore } from '../src/domain/sportScores'
import { underCurrentRules } from '../src/domain/storedRules'
import { powerAtLactateThreshold } from '../src/lib/metrics'
import { loadSummary } from '../src/domain/load'
import { incomparableReason, sameProtocol } from '../src/domain/protocolMatch'
import { activityLoad, computeRunMetrics, predictions, records, soundsHard, soundsLikeQuality } from '../src/domain/runMetrics'
import { validateTestInput } from '../src/domain/inputValidation'
import { deriveMetrics } from '../src/lib/metrics/derive'
import type { StoredActivity, StoredResult } from '../src/lib/store/localStore'

type Values = Record<string, number>
const LANGS = ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']
const byId = (slug: string) => TEST_CATALOG.find((t) => t.slug === slug)!
const derived = (slug: string, values: Values) => deriveMetrics(byId(slug), values, { bodyWeightKg: 75, ageYears: 30, sex: 'male' } as never)
const result = (testSlug: string, values: Values, id = 'a') =>
  ({ id, testSlug, values, metrics: derived(testSlug, values), score: 1, sex: 'male', ageYears: 30, bodyWeightKg: 75, performedAt: '2026-12-01T10:00:00.000Z' }) as unknown as StoredResult
const keys = (slug: string, values: Values) => entryHints(slug, values, 75).map((h) => h.messageKey)
/** Der Hinweis steht am Formular (ohne zu sperren) und am Ergebnis. */
function warns(slug: string, values: Values, messageKey: string) {
  expect(keys(slug, values)).toContain(messageKey)
  const issue = validateTestInput(byId(slug), values, { bodyWeightKg: 75, equipment: 'x' }).find((i) => i.messageKey === messageKey)
  expect(issue?.severity).toBe('warning')
  expect(assessQuality(result(slug, values)).reasons).toContain(messageKey)
}

test('N1: eine Lücke in der Rundenfolge wird erkannt und nicht verglichen', () => {
  const fight = { roundSeconds: 180, restSeconds: 60 }
  const gap = { round1Actions: 30, round2Actions: 28, round3Actions: 24, round5Actions: 20, ...fight }
  const four = { round1Actions: 30, round2Actions: 28, round3Actions: 24, round4Actions: 20, ...fight }
  warns('combat_rounds', gap, 'quality.roundGap')
  expect(incomparableReason(result('combat_rounds', gap))).toBe('quality.roundGap')
  expect(sameProtocol(result('combat_rounds', gap, 'a'), result('combat_rounds', four, 'b'))).toBe(false)
  expect(sameProtocol(result('combat_rounds', gap, 'a'), result('combat_rounds', gap, 'b'))).toBe(false)
  expect(keys('combat_rounds', four)).toEqual([])
  expect(sameProtocol(result('combat_rounds', four, 'a'), result('combat_rounds', four, 'b'))).toBe(true)
  expect(keys('combat_rounds', { ...four, round5Actions: 18 })).toEqual([])
})

test('N2: Wingate verlangt Tief ≤ Mittel ≤ Spitze', () => {
  const bad = { peakPowerW: 500, avgPowerW: 900, minPowerW: 650 }
  warns('wingate_30s', bad, 'quality.powerOrder')
  expect(incomparableReason(result('wingate_30s', bad))).toBe('quality.powerOrder')
  expect(keys('wingate_30s', { peakPowerW: 900, avgPowerW: 650, minPowerW: 700 })).toContain('quality.powerOrder')
  expect(keys('wingate_30s', { peakPowerW: 900, avgPowerW: 950 })).toContain('quality.powerOrder')
  expect(keys('wingate_30s', { peakPowerW: 900, avgPowerW: 650, minPowerW: 400 })).toEqual([])
  expect(keys('wingate_30s', { peakPowerW: 700, avgPowerW: 700, minPowerW: 700 })).toEqual([])
})

test('N3: unmögliche mittlere Sprunghöhe gibt einen Hinweis', () => {
  warns('repeated_jump_15s', { jumpCount: 5, totalHeightCm: 2000 }, 'quality.jumpMean')
  expect(keys('repeated_jump_15s', { jumpCount: 20, totalHeightCm: 700 })).toEqual([])
  // Nur ein Hinweis: der Vergleich bleibt.
  expect(incomparableReason(result('repeated_jump_15s', { jumpCount: 5, totalHeightCm: 2000 }))).toBeNull()
})

test('N4: mehr Höhenmeter als Strecke ist unmöglich: Hinweis, keine Steigung, kein Vergleich', () => {
  for (const [slug, field] of [['uphill_run_test', 'elevationGainM'], ['downhill_run_test', 'elevationLossM']]) {
    const bad = { durationSeconds: 600, distanceM: 200, [field]: 1500 }
    warns(slug, bad, 'quality.climbOverDistance')
    expect(incomparableReason(result(slug, bad))).toBe('quality.climbOverDistance')
    expect(derived(slug, bad).grade_percent).toBeUndefined()
    expect(derived(slug, bad).vertical_speed_m_per_h).toBeUndefined()
    const good = { durationSeconds: 600, distanceM: 2000, [field]: 200 }
    expect(keys(slug, good)).toEqual([])
    expect(derived(slug, good).grade_percent).toBe(10)
  }
})

test('N5: Drop Jump ohne Flugzeit und Sprunghöhe sagt, was fehlt', () => {
  const bare = { contactTimeMs: 200, dropHeightCm: 30 }
  expect(keys('drop_jump_rsi', bare)).toEqual(['quality.rsiNoHeight'])
  expect(assessQuality({ ...result('drop_jump_rsi', bare), score: null }).reasons).toContain('quality.rsiNoHeight')
  expect(keys('drop_jump_rsi', { ...bare, flightTimeMs: 500 })).toEqual([])
  expect(keys('drop_jump_rsi', { ...bare, reboundHeightCm: 30 })).toEqual([])
  expect(readFileSync('src/features/report/ReportScreen.tsx', 'utf8')).toMatch(/WHY_NO_VALUE = .*quality\.rsiNoHeight/)
})

test('N6: mehr Wiederholungen in den ersten 30 s als insgesamt', () => {
  for (const slug of ['punch_test_60s', 'kick_test_60s']) {
    warns(slug, { reps: 30, repsFirst30: 40 }, 'quality.repsFirst30')
    expect(keys(slug, { reps: 30, repsFirst30: 30 })).toEqual([])
  }
})

test('N7: Kohlenhydrate je Stunde werden ungerundet gegen die Spanne gestellt', () => {
  const session = (carbsG: number) => sessionFueling({ id: 's', durationMin: 120, carbsG } as never, '2026-12-01')
  expect(session(59).belowBand).toBe(true)
  expect(session(60).belowBand).toBe(false)
})

test('N8: Strain rechnet mit der ungerundeten Monotonie', () => {
  const diary = [60, 480, 300, 0, 420, 90, 600].map((au, i) => ({ day: `2026-01-0${i + 1}`, sessions: au ? [{ id: `s${i}`, durationMin: au, rpe: 1 }] : [], restDay: !au })) as never
  const s = loadSummary(diary, '2026-01-07')
  expect(s.strain.value).toBe(2520)
  expect(s.monotony.value).toBe(1.29)
})

test('N9: verneinte Namen gelten nicht als harte Einheit', () => {
  const easy = [
    'Locker ohne Tempovorgabe', 'Dauerlauf ohne Intervalle', 'Kein Tempo', 'Ohne Tempo und Intervalle', 'Easy run without intervals', 'No tempo, just jogging',
    'Footing sans seuil', 'Sortie sans fractionné', 'Rodaje sin tempo', 'Rustig zonder drempel', 'Tur uden tempo', 'Tur uten intervaller', 'Runda utan tröskel',
  ]
  for (const name of easy) expect([soundsHard(name), soundsLikeQuality(name)], name).toEqual([false, false])
  for (const name of ['Tempolauf', 'Intervalle ohne Pause', 'Ohne Uhr: 6x400', 'Schwelle, kein Tempo', 'No watch tempo run']) expect(soundsHard(name), name).toBe(true)
})

test('N10: Zusatzlast ohne Sprunghöhe oder umgekehrt nennt den Grund', () => {
  const base = { pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 20, sjHeight1Cm: 28 }
  for (const [values, field] of [[{ ...base, load2Kg: 40 }, 'sjHeight2Cm'], [{ ...base, sjHeight2Cm: 20 }, 'load2Kg']] as const) {
    warns('fv_profile_jump', values, 'quality.fvPair')
    expect(entryHints('fv_profile_jump', values, 75).find((h) => h.messageKey === 'quality.fvPair')?.field).toBe(field)
  }
  expect(keys('fv_profile_jump', { ...base, load2Kg: 40, sjHeight2Cm: 20 })).not.toContain('quality.fvPair')
})

test('die neuen Begründungen stehen in allen acht Sprachen', () => {
  for (const lang of LANGS) {
    const quality = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).quality ?? {}
    for (const key of ['roundGap', 'powerOrder', 'jumpMean', 'climbOverDistance', 'rsiNoHeight', 'repsFirst30', 'fvPair']) expect(quality[key], `${lang} ${key}`).toBeTruthy()
  }
})

test('N11: ein alter Zirkel mit 30 Restwiederholungen nennt keine Gesamtzahl und wird nicht verglichen', () => {
  const values = { rounds: 10, partialReps: 30 }
  expect(derived('grappling_circuit_5min', values).total_reps).toBeUndefined()
  const stored = { ...result('grappling_circuit_5min', values), metrics: { rounds: 10, partialReps: 30, total_reps: 60 }, score: 10 }
  const seen = underCurrentRules(stored)
  expect(seen.metrics.total_reps).toBeUndefined()
  // Gespeichertes bleibt erhalten.
  expect(seen.formerly?.metrics.total_reps).toBe(60)
  expect(stored.metrics.total_reps).toBe(60)
  expect(incomparableReason(stored)).toBe('quality.partialReps')
  expect(assessQuality(seen).reasons).toContain('quality.partialReps')
  expect(incomparableReason(result('grappling_circuit_5min', { rounds: 10, partialReps: 2 }))).toBeNull()
  expect(derived('grappling_circuit_5min', { rounds: 10, partialReps: 2 }).total_reps).toBe(32)
})

test('Schlüssel 06: SJFT und SWFT werden nicht gegeneinander ausgespielt', () => {
  const res = (testSlug: string, metrics: Values, day: string) => ({ ...result(testSlug, {}, testSlug), metrics, performedAt: `2026-${day}T10:00:00.000Z`, deriveVersion: '2026.12.3' }) as StoredResult
  const punch = res('punch_test_60s', { fatigue_index_percent: 5 }, '11-01')
  const judo = res('special_judo_fitness_test', { sjft_index: 12 }, '11-02')
  const ohne = fightEnduranceScore([punch, judo])!
  // Der ältere Ringer-Index hebt den Wert nicht.
  expect(fightEnduranceScore([punch, judo, res('special_wrestling_fitness_test', { swft_index: 8 }, '10-01')])!.value).toBe(ohne.value)
  const neuer = fightEnduranceScore([punch, judo, res('special_wrestling_fitness_test', { swft_index: 8 }, '12-01')])!
  expect(neuer.basis[0]).toBe('special_wrestling_fitness_test')
})

test('Schlüssel 33: ohne Anstieg über 4 mmol/l gibt es keine Schwelle', () => {
  const at = (stages: [number, number][]) => powerAtLactateThreshold(stages.map(([powerWatts, lactateMmolL]) => ({ powerWatts, lactateMmolL })))
  expect(at([[200, 5], [250, 4]])).toBeNull()
  expect(at([[200, 4], [250, 3]])).toBeNull()
  expect(at([[200, 2], [250, 4]])).toBe(250)
  expect(at([[200, 4], [250, 6]])).toBe(200)
})

test('T1–T4: die Namen sagen, was gerechnet wird', () => {
  const de = JSON.parse(readFileSync('src/i18n/de.json', 'utf8')).metrics
  expect(de.efficiency_w_per_bpm).toMatch(/Soll/)
  expect(de.rsaDecrementPercent).toMatch(/beste/)
  expect(de.grip_relative).toMatch(/rechts/)
  for (const slug of ['eccentric_adductor_strength', 'isometric_adduction_single_leg']) expect(metricLabelKey(slug, 'peakForceN')).toBe('metrics.peakForceWeakerN')
  expect(metricLabelKey('grip_strength', 'peakForceN')).toBe('metrics.peakForceN')
  for (const lang of LANGS) expect(JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).metrics?.peakForceWeakerN, lang).toBeTruthy()
})

test('T7: HYROX ohne Wechselzeit sagt am Ergebnis, dass sie fehlt', () => {
  expect(resultCaveats(result('hyrox_simulation', { run1Seconds: 300 }))).toContain('caveat.noTransitions')
  expect(resultCaveats(result('hyrox_simulation', { run1Seconds: 300, roxzoneSeconds: 100 }))).not.toContain('caveat.noTransitions')
  for (const lang of LANGS) expect(JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).caveat?.noTransitions, lang).toBeTruthy()
})

test('am Bildschirm: die Begründung steht übersetzt da, nicht als Schlüssel', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = '2026-12-01T11:00:00.000Z'
    s.athletes[0].results = [{ id: 'r1', testSlug: 'drop_jump_rsi', performedAt: at, values: { contactTimeMs: 200, dropHeightCm: 30 }, metrics: {}, score: null, ageYears: 30, sex: 'male', attempts: [], createdAt: at }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('history-without-value')).toContainText('Flugzeit oder Sprunghöhe fehlt')
})

const lauf = (movingS: number | null, elapsedS: number | null, over: Partial<StoredActivity> = {}) =>
  ({ id: 'l1', source: 'strava', startedAt: '2026-12-01T09:00:00.000Z', day: '2026-12-01', hour: 9, sport: 'run', name: 'Stadtlauf', distanceM: 10000, movingS, elapsedS, avgHr: 160, maxHr: 180, elevM: 0, gear: null, calories: null, cadence: null, ...over }) as StoredActivity

test('N12: Prognosen aus einem Rennen rechnen mit der Gesamtzeit', () => {
  const pred = predictions([lauf(46 * 60, 50 * 60)], '2026-12-01', 1.07732)!
  expect(pred.list.find((p) => p.key === '10k')!.riegelTime).toBe(3000)
  expect(pred.list.find((p) => p.key === '5k')!.riegelTime).toBeCloseTo(3000 / 2 ** 1.07732, 0)
  expect(pred.vdot.vdot).toBeCloseTo(predictions([lauf(null, 3000)], '2026-12-01')!.vdot.vdot, 9)
  expect(pred.baseTime).toEqual({ totalS: 3000, movingS: 2760 })
  // Ohne Gesamtzeit die Bewegungszeit, und das ist erkennbar.
  expect(predictions([lauf(2760, null)], '2026-12-01')!.baseTime).toEqual({ totalS: null, movingS: 2760 })
  expect(records([lauf(2760, 3000)], '2026-12-01').best10k).toMatchObject({ s: 3000, movingS: 2760, movingOnly: false })
  expect(records([lauf(2760, null)], '2026-12-01').best10k).toMatchObject({ s: 2760, movingS: null, movingOnly: true })
  expect(records([lauf(3000, 3000)], '2026-12-01').best10k).toMatchObject({ s: 3000, movingS: null, movingOnly: false })
})

test('N13: ein angenommener Ruhepuls macht die Belastung geschätzt', () => {
  const params = { restHr: 50, thresholdHr: 170 }
  expect(activityLoad(lauf(3600, 3600, { avgHr: 140 }), { ...params, restHrAssumed: true }).estimated).toBe(true)
  expect(activityLoad(lauf(3600, 3600, { avgHr: 140 }), params).estimated).toBe(false)
  const acts = [lauf(2760, 3000), lauf(1800, 1800, { id: 'l2', avgHr: null, distanceM: 5000 })]
  expect(computeRunMetrics(acts)!).toMatchObject({ estimatedLoadCount: 2, noHrCount: 1 })
  expect(computeRunMetrics(acts, { restHr: 60 })!).toMatchObject({ estimatedLoadCount: 1, noHrCount: 1 })
})

test('am Bildschirm: Zeitbasis der Prognose und angenommener Ruhepuls stehen dabei', async ({ page }) => {
  await openGuest(page)
  // 35 Tage in Folge: erst dann zeigt die Ansicht Form und Belastungshinweis.
  const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
  const laeufe = Array.from({ length: 35 }, (_, n) => lauf(n ? 1800 : 46 * 60, n ? 1800 : 50 * 60, { id: `l${n}`, distanceM: n ? 5000 : 10000, day: tag(n), startedAt: `${tag(n)}T06:00:00.000Z` }))
  await page.evaluate((a) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].activities = a
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, laeufe)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('pred-time')).toContainText('Gesamtzeit 50:00')
  await expect(page.getByTestId('pred-time')).toContainText('46:00')
  await expect(page.getByTestId('runs-records')).toContainText('bewegt 46:00')
  await expect(page.getByTestId('form-estimated-rest')).toBeVisible()
})

test('N4 Altwerte: unmögliche Höhenmeter zeigen keine Steigung mehr; Gespeichertes bleibt', () => {
  const alt = (testSlug: string, values: Record<string, number>, metrics: Record<string, number>) => ({ testSlug, values, metrics, score: values.durationSeconds, bodyWeightKg: 75, ageYears: 30 })
  const up = underCurrentRules(alt('uphill_run_test', { durationSeconds: 300, distanceM: 200, elevationGainM: 1500 }, { durationSeconds: 300, vertical_speed_m_per_h: 18000, grade_percent: 750 }) as never) as unknown as { metrics: Record<string, number>; formerly?: { metrics: Record<string, number> } }
  expect(up.metrics).toEqual({ durationSeconds: 300 })
  expect(up.formerly?.metrics.grade_percent).toBe(750)
  const down = underCurrentRules(alt('downhill_run_test', { durationSeconds: 300, distanceM: 200, elevationLossM: 1500 }, { durationSeconds: 300, grade_percent: 750 }) as never) as unknown as { metrics: Record<string, number> }
  expect(down.metrics).toEqual({ durationSeconds: 300 })
})

test('N7: die angezeigte Zufuhr widerspricht «unter der Spanne» nicht', () => {
  const f = sessionFueling({ id: 's', durationMin: 120, carbsG: 59.9 } as never, '2026-12-01')
  expect([f.belowBand, f.carbsPerHour, f.perHourShown]).toEqual([true, 30, 29.9])
})

test('N9: weitere Verneinungen; eine folgende Angabe nach dem Komma bleibt hart', () => {
  for (const name of ['Lauf ohne jedes Tempo', 'Pas de seuil', 'Nicht Tempo, locker']) expect([soundsHard(name), soundsLikeQuality(name)], name).toEqual([false, false])
  for (const name of ['Ohne Tempo, Schwelle 20 min', 'Kein Tempo, Intervalle 6x400', 'Nicht nur Tempo']) expect(soundsHard(name), name).toBe(true)
})

test('33: ein Plateau auf der Schwelle mit folgendem Anstieg ergibt eine Schwelle', () => {
  const stufen = (...l: number[]) => l.map((lactateMmolL, i) => ({ powerWatts: 150 + i * 50, lactateMmolL }))
  expect(powerAtLactateThreshold(stufen(4, 4, 5))).toBe(200)
  expect(powerAtLactateThreshold(stufen(3, 4, 4, 5))).toBe(200)
  expect(powerAtLactateThreshold(stufen(4, 4, 4))).toBeNull()
  expect(powerAtLactateThreshold(stufen(5, 4, 4, 5))).toBeNull()
})

test('T2 am Bildschirm: die Vorschau nennt die Kraft der schwächeren Seite', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/eccentric_adductor_strength', { waitUntil: 'domcontentloaded' })
  const felder = page.locator('#ergebnis-erfassen input[inputmode="decimal"], #ergebnis-erfassen input[inputmode="numeric"], #ergebnis-erfassen input[type="number"]')
  await expect(felder.first()).toBeVisible()
  await felder.nth(0).fill('300')
  await felder.nth(1).fill('280')
  await expect(page.locator('#ergebnis-erfassen')).toContainText('schwächeren Seite')
})
