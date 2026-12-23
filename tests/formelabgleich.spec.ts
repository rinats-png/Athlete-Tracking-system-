import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest, readDict } from './helpers'
import { getTest } from '../src/data/testCatalog'
import { changeReport, comparableResults } from '../src/domain/change'
import { assessQuality } from '../src/domain/dataQuality'
import { durabilityPoints } from '../src/domain/durability'
import { JUMP_HEIGHT_STEP_CM } from '../src/domain/fieldPhysiology'
import { leadingMethod } from '../src/domain/groupStats'
import { kioskSupported } from '../src/domain/kiosk'
import { hyroxBreakdown } from '../src/domain/raceSim'
import { hasErrors } from '../src/domain/validation'
import { validateTestInput } from '../src/domain/inputValidation'
import { HYROX_STATIONS } from '../src/data/testCatalogRaceSim'
import { formatMeasurement } from '../src/lib/format'
import { deriveMetrics } from '../src/lib/metrics/derive'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Behobene Befunde E-1 bis E-9 aus `docs/sprint/FORMELBEFUNDE-NEUN-BEREICHE.md`.
 * Sollwerte von Hand aus der Quelle oder aus der Rechnung, nicht aus dem Code.
 */

type Values = Record<string, number>
const derive = (slug: string, values: Values, bodyWeightKg = 80) =>
  deriveMetrics(getTest(slug)!, values, { bodyWeightKg, ageYears: 30, sex: 'male' })
const hints = (slug: string, values: Values, bodyWeightKg = 80) =>
  validateTestInput(getTest(slug)!, values, { bodyWeightKg, equipment: 'Gerät' }).map((i) => `${i.severity}:${i.field}:${i.messageKey}`)

function stored(slug: string, values: Values, day: string, id = `${slug}-${day}`): StoredResult {
  const at = `${day}T10:00:00.000Z`
  const metrics = derive(slug, values)
  return {
    id, testSlug: slug, performedAt: at, values, metrics, score: metrics[getTest(slug)!.primaryMetric] ?? null,
    bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    photo: null, createdAt: at,
  } as StoredResult
}

test.describe('E-1 Kritische Schwimmgeschwindigkeit', () => {
  test('Beispiel der Quelle bleibt: 265,44 s und 124,24 s sind 1,416 m/s', () => {
    // Scott et al. 2024, doi:10.5114/jhk/170882: 1,42 m/s. (265,44 − 124,24) / 2 = 70,6 s je 100 m.
    const m = derive('swim_css_test', { time400S: 265.44, time200S: 124.24 })
    expect(m.css_pace_s_100m).toBeCloseTo(70.6, 2)
    expect(m.css_speed_m_s).toBeCloseTo(1.416, 3)
  })

  test('viel zu langsame 400 m: keine Zahl, dafür der Grund', () => {
    // 480 s und 120 s: CS 0,556 m/s bei 0,833 m/s über 400 m, D′ = 133 m.
    const values = { time400S: 480, time200S: 120 }
    expect(derive('swim_css_test', values).css_pace_s_100m).toBeUndefined()
    expect(hints('swim_css_test', values)).toEqual(['warning:time400S:quality.cssSpread'])
    expect(assessQuality(stored('swim_css_test', values, '2026-10-01')).reasons).toContain('quality.cssSpread')
  })

  test('Grenze: 420 s und 120 s (Verhältnis 0,7) rechnet noch, 421 s nicht mehr', () => {
    expect(derive('swim_css_test', { time400S: 420, time200S: 120 }).css_pace_s_100m).toBe(150)
    expect(derive('swim_css_test', { time400S: 421, time200S: 120 }).css_pace_s_100m).toBeUndefined()
  })
})

test.describe('E-2 Seitensymmetrie', () => {
  for (const [slug, l, r] of [
    ['pistol_squat_test', 'repsLeft', 'repsRight'],
    ['single_leg_hamstring_bridge', 'repsLeft', 'repsRight'],
    ['copenhagen_adductor_hold', 'leftSeconds', 'rightSeconds'],
  ]) {
    test(`${slug}: null gegen null ist kein gemessener Gleichstand`, () => {
      const keys = getTest(slug)!.fields.filter((f) => f.required).map((f) => f.key)
      const [left, right] = keys.length === 2 ? keys : [l, r]
      expect(derive(slug, { [left]: 0, [right]: 0 })).not.toHaveProperty('asymmetryPercent')
      expect(derive(slug, { [left]: 0, [right]: 1 }).asymmetryPercent).toBe(100)
      expect(derive(slug, { [left]: 8, [right]: 10 }).asymmetryPercent).toBe(20)
      expect(derive(slug, { [left]: 7, [right]: 7 }).asymmetryPercent).toBe(0)
    })
  }
})

test.describe('E-3 Kraft-Geschwindigkeits-Profil', () => {
  const jump = (over: Values) => ({ pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 40, sjHeight1Cm: 22, ...over })

  test('Beispiel von Hand: 0 und 40 kg ergeben F0 40,6 N/kg, v0 2,54 m/s, Pmax 25,7 W/kg', () => {
    const m = derive('fv_profile_jump', jump({}))
    expect(m.f0_n_per_kg).toBeCloseTo(40.59, 1)
    expect(m.v0_m_s).toBeCloseTo(2.536, 2)
    expect(m.pmax_w_per_kg_fv).toBeCloseTo(25.74, 1)
    expect(hints('fv_profile_jump', jump({}))).toEqual([])
  })

  test('höher mit mehr Last: kein Profil, auch mit drei Sprüngen', () => {
    const values = jump({ load1Kg: 20, sjHeight1Cm: 28, load2Kg: 40, sjHeight2Cm: 30 })
    expect(derive('fv_profile_jump', values).pmax_w_per_kg_fv).toBeUndefined()
    expect(hints('fv_profile_jump', values)).toEqual(['warning:sjHeight2Cm:quality.fvOrder'])
  })

  test('die Reihenfolge der Lasten ist gleich; je Last zählt der beste Sprung', () => {
    const base = derive('fv_profile_jump', jump({ load1Kg: 20, sjHeight1Cm: 28, load2Kg: 40, sjHeight2Cm: 22 }))
    expect(derive('fv_profile_jump', jump({ load1Kg: 40, sjHeight1Cm: 22, load2Kg: 20, sjHeight2Cm: 28 })).pmax_w_per_kg_fv).toBeCloseTo(base.pmax_w_per_kg_fv, 9)
    expect(derive('fv_profile_jump', jump({ load2Kg: 40, sjHeight2Cm: 18 })).pmax_w_per_kg_fv).toBeCloseTo(derive('fv_profile_jump', jump({})).pmax_w_per_kg_fv, 9)
  })

  test('5 kg Zusatzlast: beide Hinweise und kein Wert statt eines stillen Werts', () => {
    const values = jump({ load1Kg: 5, sjHeight1Cm: 33.5 })
    expect(hints('fv_profile_jump', values)).toEqual(['warning:sjHeight1Cm:quality.fvUnstable', 'warning:load1Kg:quality.fvNarrow'])
    const quality = assessQuality(stored('fv_profile_jump', values, '2026-10-01'))
    expect(quality.reasons).toContain('quality.fvNarrow')
    expect(quality.reasons).toContain('quality.fvUnstable')
    expect(hints('fv_profile_jump', jump({ load1Kg: 20, sjHeight1Cm: 28 })), '25 % wie in der Anleitung').toEqual([])
  })
})

test('E-4 Grappling-Zirkel: eine Runde hat drei Elemente, angefangen sind höchstens zwei', () => {
  const values = (partialReps: number) => ({ rounds: 5, partialReps, hrEnd: 180, hrAfter1min: 140 })
  expect(hasErrors(validateTestInput(getTest('grappling_circuit_5min')!, values(3)))).toBe(true)
  expect(hasErrors(validateTestInput(getTest('grappling_circuit_5min')!, values(2)))).toBe(false)
  expect(derive('grappling_circuit_5min', values(2)).total_reps).toBe(17)
})

test('E-5 Die 1RM-Warnung trifft nur Tests, die ein 1RM rechnen', () => {
  expect(hints('pull_up_max_reps', { reps: 25 })).toEqual([])
  expect(hints('uchi_komi_fitness_test', { reps: 60, firstHalfReps: 30, reps1: 30 }).filter((h) => h.includes('repsUnreliable'))).toEqual([])
  // Ein alter Satz mit 12 Wiederholungen beim Korrigieren: hier stimmt der Hinweis.
  const old = { loadKg: 100, reps: 12 }
  expect(validateTestInput(getTest('bench_press_1rm')!, old, { bodyWeightKg: 80, stored: old }).map((i) => i.messageKey)).toContain('validation.repsUnreliable')
})

test.describe('E-6 Koppeltest', () => {
  test('Gesamtzeit 45:00, Rad 20 min, 5 km: 5:00 min je km', () => {
    const values = { durationSeconds: 2700, bikeMinutes: 20, runDistanceM: 5000 }
    expect(derive('brick_bike_run', values).avg_pace_s_per_km).toBeCloseTo(300, 9)
    expect(hints('brick_bike_run', values)).toEqual([])
  })

  for (const [name, bikeMinutes] of [['nur die Laufzeit eingetragen', 20], ['Radzeit länger als die Gesamtzeit', 40]] as const) {
    test(`${name}: kein Lauftempo, Hinweis am Feld, Speichern bleibt möglich`, () => {
      const values = { durationSeconds: 1500, bikeMinutes, runDistanceM: 5000 }
      expect(derive('brick_bike_run', values).avg_pace_s_per_km).toBeUndefined()
      expect(hints('brick_bike_run', values)).toEqual(['warning:durationSeconds:quality.brickTotal'])
      expect(assessQuality(stored('brick_bike_run', values, '2026-10-01')).status).toBe('questionable')
    })
  }

  test('ein früher gespeichertes Tempo von 1:00 min je km zählt nicht als Ermüdungsresistenz', () => {
    const fresh = stored('run_5k', { durationSeconds: 1500 }, '2026-10-01')
    const old = stored('brick_bike_run', { durationSeconds: 1500, bikeMinutes: 20, runDistanceM: 5000 }, '2026-10-05')
    old.metrics = { ...old.metrics, avg_pace_s_per_km: 60 }
    expect(durabilityPoints([fresh, old])).toEqual([])
  })
})

test.describe('E-7 Index und Puls', () => {
  test('SWFT 21 Würfe, 180 und 150: 15,7, nicht 16', () => {
    const m = derive('special_wrestling_fitness_test', { throwsA: 8, throwsB: 7, throwsC: 6, hrEnd: 180, hrAfter1min: 150 })
    expect(m.swft_index).toBeCloseTo(330 / 21, 1)
    expect(formatMeasurement(330 / 21, 'Index', 'de').value).toBe('15,7')
  })

  test('Puls nach der Pause höher als am Ende: Hinweis; gleich hoch: keiner', () => {
    const swft = (hrEnd: number, hrAfter1min: number) => ({ throwsA: 8, throwsB: 7, throwsC: 6, hrEnd, hrAfter1min })
    expect(hints('special_wrestling_fitness_test', swft(150, 180))).toEqual(['warning:hrAfter1min:quality.hrRise'])
    expect(hints('special_wrestling_fitness_test', swft(180, 180))).toEqual([])
    expect(assessQuality(stored('special_wrestling_fitness_test', swft(150, 180), '2026-10-01')).status).toBe('questionable')
    // Beim Zirkel steht der Puls nur daneben: das Ergebnis selbst ist nicht fraglich.
    expect(assessQuality(stored('grappling_circuit_5min', { rounds: 5, hrEnd: 150, hrAfter1min: 180 }, '2026-10-01')).status).toBe('valid')
  })
})

test.describe('E-8 HYROX mit und ohne Wechselzeiten', () => {
  const sim = (day: string, roxzoneSeconds?: number) => {
    const values: Values = {}
    for (let n = 1; n <= 8; n += 1) values[`run${n}Seconds`] = 300
    for (const s of HYROX_STATIONS) values[`${s}Seconds`] = 240
    if (roxzoneSeconds != null) values.roxzoneSeconds = roxzoneSeconds
    return stored('hyrox_simulation', values, day)
  }

  test('gleiche Läufe und Stationen: keine Veränderung der Gesamtzeit', () => {
    const [without, withRox] = [sim('2026-10-01'), sim('2026-10-20', 360)]
    expect([without.score, withRox.score]).toEqual([4320, 4680])
    expect(comparableResults([without, withRox], 'hyrox_simulation')).toEqual([withRox])
    expect(changeReport([without, withRox], withRox)).toMatchObject({ verdict: 'first', changePercent: null, otherProtocol: 1 })
    expect(comparableResults([sim('2026-10-01', 300), withRox], 'hyrox_simulation')).toHaveLength(2)
    expect(comparableResults([without, sim('2026-10-20', 0)], 'hyrox_simulation'), '0:00 ist keine Wechselzeit').toHaveLength(2)
  })

  test('Gruppe: kein gemeinsamer Median', () => {
    expect(leadingMethod([sim('2026-10-01'), sim('2026-10-02'), sim('2026-10-03', 360)])).toHaveLength(2)
  })

  test('Läufe und Stationen behalten ihre Reihe', () => {
    const sims = [sim('2026-10-01'), sim('2026-10-08', 360), sim('2026-10-15')]
    const b = hyroxBreakdown(sims)!
    expect(b.priorSims).toBe(2)
    expect(b.stations[0].ownMedian).toBe(240)
    expect(hyroxBreakdown(sims.slice(0, 2))!.roxzone, 'die erfasste Wechselzeit bleibt am Ergebnis').toBe(360)
    expect(durabilityPoints(sims)).toHaveLength(3)
  })
})

test('E-9 Herzfrequenzerholung: 180 auf 140 ist 40; steigt der Puls, steht der Grund da', () => {
  expect(derive('hr_recovery_60s', { hrEndBpm: 180, hrAfter60Bpm: 140 }).hrDropBpm).toBe(40)
  const values = { hrEndBpm: 140, hrAfter60Bpm: 180 }
  expect(hints('hr_recovery_60s', values)).toEqual(['warning:hrAfter60Bpm:quality.hrRise'])
  expect(assessQuality(stored('hr_recovery_60s', values, '2026-10-01')).reasons).toEqual(['quality.noScore', 'quality.hrRise'])
})

test('Der Kiosk bietet keinen der betroffenen Tests an', () => {
  const slugs = ['swim_css_test', 'pistol_squat_test', 'single_leg_hamstring_bridge', 'copenhagen_adductor_hold', 'fv_profile_jump', 'grappling_circuit_5min', 'brick_bike_run', 'special_wrestling_fitness_test', 'special_judo_fitness_test', 'hyrox_simulation', 'hr_recovery_60s', 'farmers_carry', 'multiple_jump_test']
  expect(slugs.filter(kioskSupported)).toEqual([])
})

// --- Am Bildschirm ----------------------------------------------------------

async function form(page: Page, slug: string) {
  await page.goto(`/tests/${slug}`, { waitUntil: 'domcontentloaded' })
  const panel = page.locator('#ergebnis-erfassen')
  await expect(panel).toBeVisible()
  return panel
}

test('Hinweistexte: jeder Schlüssel sagt in allen Sprachen das Richtige', () => {
  // cssSpread und brickTotal waren beim Einbau vertauscht; die Sprachprüfung merkt das nicht.
  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
    const { quality } = readDict(lang)
    expect(quality.cssSpread, lang).toContain('400 m')
    expect(quality.brickTotal, lang).not.toContain('400 m')
    for (const key of ['fvOrder', 'fvNarrow', 'hrRise']) expect(quality[key]?.length, `${lang} ${key}`).toBeGreaterThan(20)
  }
})

test('Bildschirm: Hinweise am Feld, ohne das Speichern zu sperren', async ({ page }) => {
  await openGuest(page)

  const brick = await form(page, 'brick_bike_run')
  await brick.getByLabel('Gesamtzeit (Rad und Lauf)').fill('25')
  await brick.getByLabel('Radzeit').fill('20')
  await brick.getByLabel('Laufdistanz').fill('5000')
  await expect(brick.getByText('Nach Abzug der Radzeit bleibt keine mögliche Laufzeit')).toBeVisible()
  await expect(brick.getByRole('alert')).toHaveCount(0)
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await page.waitForURL(/\/ergebnis\//)
  await expect(page.getByRole('main')).not.toContainText('1:00 min/km')

  const carry = await form(page, 'pull_up_max_reps')
  await carry.getByLabel(/Wiederholungen/).first().fill('25')
  await expect(carry.getByText(/1RM-Schätzung/)).toHaveCount(0)

  const hr = await form(page, 'hr_recovery_60s')
  await hr.getByLabel('Puls am Ende').fill('140')
  await hr.getByLabel('Puls nach 60 s').fill('180')
  await expect(hr.getByText('Sind die beiden Werte vertauscht?')).toBeVisible()
})

test('Bildschirm: Gruppentest zeigt dieselben Hinweise', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.goto('/trainer/gruppentest?test=hr_recovery_60s', { waitUntil: 'domcontentloaded' })
  const row = page.locator('[data-testid^="group-row-"]').first()
  await row.getByLabel('Puls am Ende').fill('140')
  await row.getByLabel('Puls nach 60 s').fill('180')
  await expect(row.getByText('Sind die beiden Werte vertauscht?')).toBeVisible()
  await page.goto('/trainer/gruppentest?test=swim_css_test', { waitUntil: 'domcontentloaded' })
  const swim = page.locator('[data-testid^="group-row-"]').first()
  await swim.getByLabel(/400/).first().fill('8')
  await swim.getByLabel(/200/).first().fill('2')
  await expect(swim.getByText(/im Verhältnis zu den 200 m sehr langsam/)).toBeVisible()
})

test('Sprungprofil: kleiner Höhenunterschied ist nie belastbar, innerhalb des Ableseschritts gibt es keinen Wert', () => {
  const values = (load1Kg: number, sjHeight1Cm: number) => ({ pushOffCm: 35, sjHeight0Cm: 35, load1Kg, sjHeight1Cm })
  const at = (v: Record<string, number>) => deriveMetrics(getTest('fv_profile_jump')!, v, { bodyWeightKg: 80, ageYears: 30, sex: 'male' }).pmax_w_per_kg_fv
  expect(getTest('fv_profile_jump')!.fields.find((f) => f.key === 'sjHeight0Cm')!.step).toBe(JUMP_HEIGHT_STEP_CM)
  expect(at(values(20, 34.5))).toBeUndefined()
  // Seit Betreiberentscheidung 28: auch zwei Ableseschritte (1 cm) ergeben keinen Wert.
  expect(at(values(40, 34))).toBeUndefined()
  expect(at(values(40, 33.5))).toBeUndefined()
  expect(at(values(40, 28))).toBeCloseTo(36.1, 0)
  for (const v of [values(40, 28), values(40, 25)]) {
    const quality = assessQuality({ testSlug: 'fv_profile_jump', values: v, metrics: {}, score: at(v), bodyWeightKg: 80, ageYears: 30, sex: 'male', performedAt: '2026-01-10T10:00:00.000Z' } as never)
    expect(quality.status).toBe('questionable')
    expect(quality.reasons).toContain('quality.fvUncertain')
  }
})
