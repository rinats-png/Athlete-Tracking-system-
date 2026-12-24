import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import {
  beepTestSpeedKmh,
  estimateOneRepMax,
  fatigueIndexPercent,
  functionalThresholdPower,
  pacePer500m,
  peakPowerSayers,
  powerAtLactateThreshold,
  rowingWatts,
  sinclairCoefficient,
  vo2maxFromBeepTest,
  vo2maxFromCooper,
} from '../src/lib/metrics'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { getTest } from '../src/data/testCatalog'
import { bestE1rmInWorkout, blockCompare, e1rm, e1rmReliable, E1RM_RELIABLE_MAX_REPS, exerciseSummary } from '../src/domain/training'
import { REPS_RELIABLE_LIMIT } from '../src/domain/inputValidation'
import { DETECTION_FACTOR, typicalErrorPercent } from '../src/domain/change'
import { loadSummary } from '../src/domain/load'
import { rmssd } from '../src/domain/hrv'
import { bmrMifflin } from '../src/domain/nutrition'
import { riegel, vdotOf, volumeJump, type WeekRow } from '../src/domain/runMetrics'
import { libraryPlanUsable, planReviewed } from '../src/domain/library'
import { FORMULA_REGISTRY, formulaFor } from '../src/domain/formulaRegistry'
import type { MethodRule, PlanHead } from '../src/domain/libraryTypes'
import type { StoredDiaryEntry, StoredResult, StoredWorkout } from '../src/lib/store/localStore'

/**
 * R11.4 — sportwissenschaftliche Referenzprüfung (docs/r11/sportwissenschaft.md).
 *
 * Jeder Erwartungswert ist UNABHÄNGIG vom Code gerechnet: von Hand aus der
 * Gleichung der Originalarbeit (Rechenweg im Kommentar). Daneben die
 * Grenzfälle: Null, negativ, ausserhalb des Gültigkeitsbereichs, fehlende
 * Daten. Die Fälle zu den R11-Korrekturen sind als «Regression» markiert.
 */

const ctx = (over: Partial<{ bodyWeightKg: number | null; ageYears: number | null; sex: 'male' | 'female' | null }> = {}) => ({
  bodyWeightKg: 80,
  ageYears: 30,
  sex: 'male' as const,
  ...over,
})

test.describe('Ausdauer: Feldtests', () => {
  test('Regression: Shuttle-Run-Stufe → Geschwindigkeit nach Léger 1988 (8 + 0,5 · Stufe)', () => {
    // Léger et al. 1988, Abstract: Start 8,5 km/h, +0,5 km/h je Minute, «speed = 8 + 0.5 stage no.».
    expect(beepTestSpeedKmh(1)).toBe(8.5)
    expect(beepTestSpeedKmh(10)).toBe(13)
    expect(beepTestSpeedKmh(9.5)).toBe(12.75)
  })

  test('Regression: Erwachsene rechnen mit Alter 18 (Léger 1988), nicht mit dem echten Alter', () => {
    // v = 13 km/h, A = 18: 31,025 + 3,238·13 − 3,248·18 + 0,1536·13·18
    //   = 31,025 + 42,094 − 58,464 + 35,9424 = 50,5974
    expect(vo2maxFromBeepTest(10, 30)).toBeCloseTo(50.5974, 3)
    expect(vo2maxFromBeepTest(10, 18)).toBeCloseTo(50.5974, 3)
    expect(vo2maxFromBeepTest(10, 55)).toBeCloseTo(50.5974, 3)
    // Vorher (8 + 0,5·(Stufe−1), echtes Alter 30) kamen hier rund 31,7 heraus.
    expect(vo2maxFromBeepTest(10, 30)!).toBeGreaterThan(45)
  })

  test('Shuttle-Run bei Jugendlichen: echtes Alter in der Gleichung', () => {
    // Stufe 8 → v = 12; A = 12: 31,025 + 38,856 − 38,976 + 0,1536·144 = 53,0234
    expect(vo2maxFromBeepTest(8, 12)).toBeCloseTo(53.0234, 3)
  })

  test('Regression: ohne Alter oder unter 8 Jahren keine Schätzung statt Annahme', () => {
    expect(vo2maxFromBeepTest(10, null)).toBeNull()
    expect(vo2maxFromBeepTest(10, undefined)).toBeNull()
    expect(vo2maxFromBeepTest(10, 7)).toBeNull()
    expect(vo2maxFromBeepTest(0, 30)).toBeNull()
    expect(vo2maxFromBeepTest(Number.NaN, 30)).toBeNull()
    const beep = getTest('beep_test_20m')!
    expect(deriveMetrics(beep, { level: 10 }, ctx({ ageYears: null })).vo2max_ml_kg_min).toBeUndefined()
    expect(deriveMetrics(beep, { level: 10 }, ctx({ ageYears: 40 })).vo2max_ml_kg_min).toBeCloseTo(50.597, 2)
  })

  test('Cooper 1968: (d − 504,9) / 44,73, ohne negative Werte', () => {
    // 2400 m: 1895,1 / 44,73 = 42,3675; 3000 m: 2495,1 / 44,73 = 55,7814
    expect(vo2maxFromCooper(2400)).toBeCloseTo(42.3675, 3)
    expect(vo2maxFromCooper(3000)).toBeCloseTo(55.7814, 3)
    // Regression: die Eingabe erlaubt 500 m — das ergab −0,11 ml/kg/min.
    expect(vo2maxFromCooper(500)).toBeNull()
    expect(vo2maxFromCooper(504.9)).toBeNull()
    expect(vo2maxFromCooper(0)).toBeNull()
    expect(vo2maxFromCooper(-100)).toBeNull()
    expect(vo2maxFromCooper(Number.POSITIVE_INFINITY)).toBeNull()
  })

  test('Concept2: Watt = 2,80 / (s/m)³, Pace je 500 m', () => {
    // 2000 m in 7:00 → 0,21 s/m → 2,8 / 0,009261 = 302,343 W; 420 s / 4 = 105 s je 500 m
    expect(rowingWatts(420, 2000)).toBeCloseTo(302.343, 2)
    expect(pacePer500m(420, 2000)).toBe(105)
    expect(rowingWatts(0, 2000)).toBeNull()
    expect(rowingWatts(420, 0)).toBeNull()
  })

  test('FTP = 0,95 × 20-min-Leistung; ungültige Eingaben ohne Wert', () => {
    expect(functionalThresholdPower(300)).toBeCloseTo(285, 6)
    expect(functionalThresholdPower(0)).toBeNull()
    expect(functionalThresholdPower(-5)).toBeNull()
    expect(functionalThresholdPower(null)).toBeNull()
  })

  test('feste 4-mmol-Schwelle (Heck et al. 1985): lineare Interpolation, ohne Extrapolation', () => {
    const stages = [
      { powerWatts: 200, lactateMmolL: 2 },
      { powerWatts: 250, lactateMmolL: 3 },
      { powerWatts: 300, lactateMmolL: 5 },
    ]
    // zwischen 250 W (3) und 300 W (5): 250 + (4−3)/(5−3)·50 = 275 W
    expect(powerAtLactateThreshold(stages)).toBeCloseTo(275, 6)
    // Schwelle nie erreicht → kein Wert, keine Verlängerung der Kurve.
    expect(powerAtLactateThreshold(stages.slice(0, 2))).toBeNull()
    expect(powerAtLactateThreshold([])).toBeNull()
  })

  test('VDOT nach Daniels & Gilbert und Riegel 1981', () => {
    // 5 km in 20 min: v = 250 m/min; VO2 = −4,6 + 45,5645 + 6,5 = 47,4645;
    // Anteil = 0,8 + 0,1894393·e^(−0,25556) + 0,2989558·e^(−3,86521) = 0,95298 → 49,806
    expect(vdotOf(5000, 20)).toBeCloseTo(49.806, 2)
    // Riegel: 1200 s · 2^1,06 = 2501,92 s
    expect(riegel(1200, 5000, 10000)).toBe(2502)
  })

  test('Umfangssprung (Nielsen 2014): über 30 % gegen den Vier-Wochen-Schnitt, ab 30 km', () => {
    const w = (km: number, i: number): WeekRow => ({ start: `2026-0${1 + Math.floor(i / 4)}-0${1 + (i % 4)}`, km, runs: 3, closed: true })
    const base = [30, 30, 30, 30].map(w)
    expect(volumeJump([...base, w(39, 4)])).toBeNull() // genau +30 % ist kein Sprung
    expect(volumeJump([...base, w(39.5, 4)])?.pct).toBe(32)
    // unter 30 km kein Hinweis, auch bei Verdopplung
    expect(volumeJump([...[10, 10, 10, 10].map(w), w(25, 4)])).toBeNull()
    // fehlende Vorgeschichte: nichts
    expect(volumeJump([w(50, 0)])).toBeNull()
  })
})

test.describe('Kraft', () => {
  test('Epley: 1RM = Last · (1 + Wdh/30), Einser ohne Formel, ungültig = 0', () => {
    // 100 kg × 5: 100 · (1 + 5/30) = 116,667
    expect(estimateOneRepMax(100, 5)).toBeCloseTo(116.667, 3)
    expect(estimateOneRepMax(100, 1)).toBe(100)
    expect(estimateOneRepMax(100, 0)).toBe(0)
    expect(estimateOneRepMax(0, 5)).toBe(0)
    expect(estimateOneRepMax(-10, 5)).toBe(0)
  })

  test('Regression: eine Grenze für den belegten e1RM-Bereich (Reynolds 2006: höchstens 10 Wdh)', () => {
    expect(E1RM_RELIABLE_MAX_REPS).toBe(10)
    expect(E1RM_RELIABLE_MAX_REPS).toBe(REPS_RELIABLE_LIMIT)
    expect(e1rmReliable({ reps: 8, rir: 2 })).toBe(true)
    expect(e1rmReliable({ reps: 9, rir: 2 })).toBe(false)
    expect(e1rmReliable({ reps: 11, rir: null })).toBe(false)
    // Die Anzeige je Satz bleibt — nur als unsicher gekennzeichnet.
    expect(e1rm({ weightKg: 40, reps: 30, rir: 0 })).toBeCloseTo(80, 6)
  })

  const workout = (day: string, sets: [number, number, number | null][]): StoredWorkout =>
    ({
      id: `w-${day}`,
      day,
      title: '',
      exercises: [{ id: `x-${day}`, exerciseKey: 'bench_press', customName: '', sets: sets.map(([weightKg, reps, rir], i) => ({ id: `s-${day}-${i}`, weightKg, reps, rir })) }],
      durationMin: null,
      rpe: null,
      diarySessionId: null,
      note: '',
      createdAt: `${day}T18:00:00.000Z`,
      updatedAt: `${day}T18:00:00.000Z`,
    }) as StoredWorkout

  test('Regression: Hochwiederholungssätze werden kein Bestwert (keine Extrapolation)', () => {
    // 40 kg × 30 ergäbe e1RM 80 kg und läge über dem schweren Satz 60 kg × 5 (= 70 kg).
    const ws = [workout('2026-03-02', [[60, 5, 0], [40, 30, 0]])]
    expect(bestE1rmInWorkout(ws[0], 'bench_press')).toBeCloseTo(70, 6)
    expect(exerciseSummary(ws)[0].best).toBeCloseTo(70, 6)
    // Nur Hochwiederholungssätze: kein Bestwert, die Übung steht nicht in den Bestwerten.
    expect(bestE1rmInWorkout(workout('2026-03-03', [[40, 25, 0]]), 'bench_press')).toBeNull()
    expect(exerciseSummary([workout('2026-03-03', [[40, 25, 0]])])).toEqual([])
    // Blockvergleich ebenso nur aus dem belegten Bereich.
    const hi = ['2026-02-02', '2026-02-09', '2026-03-02', '2026-03-09'].map((d) => workout(d, [[40, 20, 0]]))
    expect(blockCompare(hi, 'bench_press', '2026-03-28').verdict).toBe('insufficient')
  })

  test('Regression: Sinclair nur für olympisches Gewichtheben', () => {
    const squat = deriveMetrics(getTest('back_squat_1rm')!, { loadKg: 150, reps: 1 }, ctx())
    expect(squat.one_rm_kg).toBe(150)
    expect(squat.sinclair_points).toBeUndefined()
    // Auch beim Gewichtheben zurzeit kein Wert (domain/retiredMetrics.ts).
    const snatch = deriveMetrics(getTest('snatch_1rm')!, { loadKg: 100, reps: 1 }, ctx())
    expect(snatch.sinclair_points).toBeUndefined()
    // Die Rechnung selbst bleibt: 80 kg, Männer 2021–2024
    expect(sinclairCoefficient(80, 'male')).toBeCloseTo(1.277863, 5)
    // Frauen 60 kg: 10^(0,787004341 · log10(60/153,655)²) = 1,352888
    expect(sinclairCoefficient(60, 'female')).toBeCloseTo(1.352888, 5)
    expect(sinclairCoefficient(200, 'male')).toBe(1)
    expect(sinclairCoefficient(0, 'male')).toBeNull()
  })
})

test.describe('Athletik und Diagnostik', () => {
  test('Sayers 1999: 60,7·h + 45,3·m − 2055, nur innerhalb 15–90 cm', () => {
    // 40 cm, 80 kg: 2428 + 3624 − 2055 = 3997 W
    expect(peakPowerSayers(40, 80)).toBeCloseTo(3997, 6)
    expect(peakPowerSayers(14.9, 80)).toBeNull()
    expect(peakPowerSayers(91, 80)).toBeNull()
    expect(peakPowerSayers(40, 0)).toBeNull()
    expect(peakPowerSayers(null, 80)).toBeNull()
    // 15 cm, 30 kg: 910,5 + 1359 − 2055 = 214,5 W — positiv, also geliefert
    expect(peakPowerSayers(15, 30)).toBeCloseTo(214.5, 6)
  })

  test('Ermüdungsindex: (bester − schlechtester) / bester · 100, unplausible Paare ohne Wert', () => {
    expect(fatigueIndexPercent(10, 8)).toBeCloseTo(20, 6)
    expect(fatigueIndexPercent(0, 0)).toBeNull()
    expect(fatigueIndexPercent(8, 10)).toBeNull()
    expect(fatigueIndexPercent(10, -1)).toBeNull()
  })
})

test.describe('Übergreifende Steuerung', () => {
  const result = (score: number, day: string): StoredResult =>
    ({ id: `r-${day}`, testSlug: 'cooper_12min', performedAt: `${day}T10:00:00.000Z`, score, values: {}, metrics: {} }) as unknown as StoredResult

  test('Schwankung einer Messung aus den Folgedifferenzen, erst ab vier Messungen', () => {
    // Werte 100, 102, 98, 101, 99 → Differenzen 2, −4, 3, −2; Σd² = 33
    // √(33 / (2 · 4)) = 2,031, Mittel 100 → 2,03 %
    const rs = [100, 102, 98, 101, 99].map((v, i) => result(v, `2026-01-0${i + 1}`))
    expect(typicalErrorPercent(rs, 'cooper_12min')).toBeCloseTo(2.03, 2)
    expect(typicalErrorPercent(rs.slice(0, 3), 'cooper_12min')).toBeNull()
    expect(DETECTION_FACTOR).toBeCloseTo(2.7719, 4)
  })

  test('Monotonie und Strain nach Foster 1998', () => {
    // Tageslasten 300, 0, 450, 300, 0, 600, 300 → Mittel 278,571; SD (durch n) 203,289 → 1,370
    const loads = [300, 0, 450, 300, 0, 600, 300]
    const diary = loads.map((l, i) => ({ day: `2026-03-0${i + 1}`, sessions: l > 0 ? [{ durationMin: l / 5, rpe: 5 }] : [] })) as unknown as StoredDiaryEntry[]
    const s = loadSummary(diary, '2026-03-07')
    expect(s.load7.value).toBe(1950)
    expect(s.monotony.value).toBeCloseTo(1.37, 2)
    expect(s.strain.value).toBeGreaterThanOrEqual(2671)
    expect(s.strain.value).toBeLessThanOrEqual(2672)
    // Unter fünf Einträgen keine Monotonie.
    expect(loadSummary(diary.slice(0, 4), '2026-03-07').monotony.value).toBeNull()
  })

  test('RMSSD (Task Force 1996): nur benachbarte gültige Intervalle', () => {
    // 800, 810, 790, 800: Differenzen 10, −20, 10 → √(600/3) = 14,1421
    expect(rmssd([800, 810, 790, 800])).toBeCloseTo(14.1421, 3)
    expect(rmssd([800])).toBeNull()
    expect(rmssd([800, 810, 790], [true, false, true])).toBeNull()
  })

  test('Mifflin-St Jeor 1990', () => {
    // Mann 80 kg, 180 cm, 30 J.: 800 + 1125 − 150 + 5 = 1780; Frau 60/165/25: 600 + 1031,25 − 125 − 161 = 1345,25
    expect(bmrMifflin({ weightKg: 80, heightCm: 180, ageYears: 30, sex: 'male' })).toBe(1780)
    expect(bmrMifflin({ weightKg: 60, heightCm: 165, ageYears: 25, sex: 'female' })).toBeCloseTo(1345.25, 6)
    expect(bmrMifflin({ weightKg: 60, heightCm: 165, ageYears: 25, sex: 'other' })).toBeNull()
    expect(bmrMifflin({ weightKg: null, heightCm: 165, ageYears: 25, sex: 'male' })).toBeNull()
  })
})

test.describe('Regel 11: Trainingsregeln nur mit Quelle und Prüfung ohne Vorschau', () => {
  const rule = (id: string, reviewed: boolean, refs: number): MethodRule =>
    ({ rule_id: id, review_status: reviewed ? 'REVIEWED' : 'DRAFT_UNREVIEWED', evidence_refs: Array.from({ length: refs }, () => ({ doi: '10.1000/x', cite: 'x', fulltext_checked: true })), ...(reviewed ? { reviewed_role: 'Sportwissenschaft', reviewed_on: '2026-12-01' } : {}) }) as unknown as MethodRule
  const plan = (ids: string[]): PlanHead => ({ plan_id: 'P', method_rule_ids: ids }) as unknown as PlanHead

  test('Regression: ein Plan ohne Regeln gilt nicht als geprüft', () => {
    expect(planReviewed(plan([]), [])).toBe(false)
  })

  test('geprüft heisst: jede Regel geprüft UND mit Studienquelle', () => {
    const rules = [rule('A', true, 1), rule('B', true, 0), rule('C', false, 2)]
    expect(planReviewed(plan(['A']), rules)).toBe(true)
    expect(planReviewed(plan(['A', 'B']), rules)).toBe(false)
    expect(planReviewed(plan(['A', 'C']), rules)).toBe(false)
    expect(planReviewed(plan(['A', 'X']), rules)).toBe(false)
  })

  test('MR-1: ohne Rolle oder ohne gültigen Tag gilt die Regel als ungeprüft', () => {
    for (const part of [{ reviewed_role: undefined }, { reviewed_role: null }, { reviewed_role: '  ' }, { reviewed_on: undefined }, { reviewed_on: '' }, { reviewed_on: '2026-02-30' }, { reviewed_on: 'gestern' }]) {
      const rules = [{ ...rule('A', true, 1), ...part }]
      expect(planReviewed(plan(['A']), rules), JSON.stringify(part)).toBe(false)
      expect(libraryPlanUsable(plan(['A']), rules, 'live'), JSON.stringify(part)).toBe(false)
    }
  })

  test('Regression: ohne Vorschauschalter nur geprüfte Bibliothekspläne', () => {
    const rules = [rule('A', true, 1), rule('C', false, 2)]
    expect(libraryPlanUsable(plan(['C']), rules, 'preview')).toBe(true)
    expect(libraryPlanUsable(plan(['C']), rules, 'live')).toBe(false)
    expect(libraryPlanUsable(plan(['A']), rules, 'live')).toBe(true)
    expect(libraryPlanUsable(plan(['A']), rules, 'off')).toBe(false)
  })

  test('jede Stelle, die Bibliothekspläne zur Auswahl anbietet, nutzt dieselbe Sperre', () => {
    // Bibliothek, Freies Training und Suche: über jeden dieser Wege liesse
    // sich sonst eine Einheit aus einem ungeprüften Plan starten (R11.13).
    for (const file of ['src/features/library/ProgramLibraryScreen.tsx', 'src/features/library/ProgramDetailScreen.tsx', 'src/features/plan/FreeTraining.tsx', 'src/features/search/SearchScreen.tsx']) {
      const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
      expect(src, file).toContain('libraryPlanUsable(')
      expect(src, `${file}: keine ungefilterte Liste`).not.toMatch(/index\.plans\.map\(/)
    }
  })
})

test('Formelregister: die korrigierten Einträge nennen ihre Quelle', () => {
  expect(formulaFor('vo2max_ml_kg_min')?.reference).toMatch(/Léger/)
  expect(formulaFor('one_rm_kg')?.reference).toMatch(/Reynolds/)
  expect(formulaFor('sinclair_points')?.source).toBe('published')
  expect(formulaFor('e1rm_block_compare')?.source).toBe('provisional')
  for (const f of FORMULA_REGISTRY) expect(f.formula.length, f.metricKey).toBeGreaterThan(10)
})
