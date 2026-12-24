import { expect, test, type Page } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { getTest, TEST_CATALOG } from '../src/data/testCatalog'
import { VARIANT_CODES } from '../src/data/testVariants'
import { answer } from '../src/domain/askKydon'
import { changeReport, comparableResults } from '../src/domain/change'
import { compareOnTest } from '../src/domain/groupCompare'
import { groupStats } from '../src/domain/groupStats'
import { personalBests } from '../src/domain/historyQuery'
import { sameProtocol } from '../src/domain/protocolMatch'
import { referencedChoices, selectReferences, type SubjectContext } from '../src/domain/referenceSelection'
import { statedVariants, variantExport, variantValues } from '../src/domain/testVariantEntry'
import { gripScore } from '../src/domain/sportScores'
import { hasErrors, valueIssues } from '../src/domain/validation'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { isPersonalBest } from '../src/lib/scoring'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import de from '../src/i18n/de.json' with { type: 'json' }
import extra from '../src/i18n/de.extra.json' with { type: 'json' }
import { mitStufe } from './referenceFixture'
import { openGuest } from './helpers'

/** Messvarianten: Haltung, Haltezeit, Schlagart, Körperseite, Griff. Fiktive Werte. */

const result = (id: string, testSlug: string, date: string, score: number, values: Record<string, number>): StoredResult =>
  ({
    id, testSlug, performedAt: `${date}T09:00:00.000Z`, values, metrics: {}, score,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', equipment: 'Gerät A', timeOfDay: null },
    bodyWeightKg: 75, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    createdAt: `${date}T09:00:00.000Z`,
  }) as unknown as StoredResult
const person = (id: string, results: StoredResult[]) => ({ ...emptyData().athletes[0], id, name: id, results }) as StoredAthlete

/** Test, Kennzahl, erste und zweite Variante. */
const WECHSEL: [string, string, Record<string, number>, Record<string, number>][] = [
  ['grip_strength', 'gripKg', { posture: 2 }, { posture: 1 }],
  ['squat_jump', 'jumpHeightCm', { holdSeconds: 2 }, { holdSeconds: 3 }],
  ['vertical_jump_reach', 'jumpHeightCm', { takeOff: 1 }, { takeOff: 2 }],
  ['peak_punch_force', 'peakForceN', { punchType: 1, bodySide: 1 }, { punchType: 2, bodySide: 1 }],
  ['powerkube_punch_power', 'punchPowerWkg', { punchType: 3, bodySide: 1 }, { punchType: 3, bodySide: 2 }],
  ['pull_up_max_reps', 'reps', { pullGrip: 1 }, { pullGrip: 2 }],
  ['weighted_pull_up_1rm', 'addedLoadKg', { pullGrip: 1 }, { pullGrip: 3 }],
  ['modified_push_up_test', 'reps', { pushUpForm: 1 }, { pushUpForm: 3 }],
  ['plank_hold', 'durationSeconds', { stopRule: 1 }, { stopRule: 2 }],
  ['plank_hold', 'durationSeconds', { stopRule: 2 }, { stopRule: 4 }],
  ['plank_hold', 'durationSeconds', { stopRule: 3 }, { stopRule: 4 }],
  ['strength_10rm', 'total10RmKg', { pressExercise: 1 }, { pressExercise: 3 }],
  ['strength_10rm', 'total10RmKg', { pressExercise: 3 }, { pressExercise: 4 }],
  ['multiple_jump_test', 'meanJumpHeightCm', { jumpForm: 2 }, { jumpForm: 3 }],
  ['wingate_30s', 'avgPowerW', { brakeLoad: 75 }, { brakeLoad: 90 }],
  ['swim_50m', 'durationSeconds', { raceTime: 1, poolLengthM: 25 }, { raceTime: 2, poolLengthM: 25 }],
  ['swim_100m', 'durationSeconds', { raceTime: 1, poolLengthM: 25 }, { raceTime: 1, poolLengthM: 50 }],
  ['swim_400m', 'durationSeconds', { raceTime: 2, poolLengthM: 25 }, { raceTime: 2, poolLengthM: 50 }],
  ['swim_100m_backstroke', 'durationSeconds', { raceTime: 1 }, { raceTime: 2 }],
  ['swim_100m_breaststroke', 'durationSeconds', { raceTime: 1 }, { raceTime: 2 }],
  ['swim_100m_butterfly', 'durationSeconds', { raceTime: 1 }, { raceTime: 2 }],
  ['back_squat_1rm', 'loadKg', { liftEvent: 1, liftGear: 1 }, { liftEvent: 3 }],
  ['bench_press_1rm', 'loadKg', { liftEvent: 1, liftGear: 1 }, { liftEvent: 2, liftGear: 1 }],
  ['deadlift_1rm', 'loadKg', { liftEvent: 1, liftGear: 1 }, { liftEvent: 1, liftGear: 2 }],
  ['fran', 'durationSeconds', { workoutLoad: 1 }, { workoutLoad: 2 }],
  ['grace', 'durationSeconds', { workoutLoad: 1 }, { workoutLoad: 2 }],
  ['bronco_shuttle_1200m', 'durationSeconds', { broncoForm: 1 }, { broncoForm: 2 }],
  ['shuttle_5x5m', 'durationSeconds', { lineRule: 1 }, { lineRule: 2 }],
  ['shuttle_5x5m', 'durationSeconds', { lineRule: 1 }, { lineRule: 3 }],
  ['inverted_row_max_reps', 'reps', { rowForm: 1 }, { rowForm: 2 }],
  ['strength_10rm', 'total10RmKg', { squatExercise: 1 }, { squatExercise: 2 }],
  ['farmers_carry', 'durationSeconds', { carryForm: 1 }, { carryForm: 2 }],
  ['multiple_jump_test', 'meanJumpHeightCm', { jumpForm: 1 }, { jumpForm: 2 }],
  ['fv_profile_ergometer', 'pmaxW', { fvForm: 1 }, { fvForm: 2 }],
  ['lactate_step_test', 'thresholdSpeed', { lactateForm: 1 }, { lactateForm: 2 }],
  ['flying_sprint_20m', 'durationSeconds', { flyingRunUp: 1 }, { flyingRunUp: 2 }],
  ['run_1_5_mile', 'durationSeconds', { runDistance: 1 }, { runDistance: 2 }],
  ['shuttle_5_10_5', 'durationSeconds', { startForm: 1 }, { startForm: 2 }],
]

/** Pflichtangaben, ohne die ein Ergebnis als unbekannt gilt und gar nicht verglichen wird. */
const PFLICHT: Record<string, Record<string, number>> = {
  swim_100m_backstroke: { poolLengthM: 25 },
  swim_100m_breaststroke: { poolLengthM: 25 },
  swim_100m_butterfly: { poolLengthM: 25 },
  farmers_carry: { loadKg: 60 },
  strength_10rm: { squatExercise: 1, pressExercise: 1 },
}

test.describe('Fachlogik', () => {
  test('jede Variante hat Namen, ist freiwillig und erlaubt nur bekannte Werte', () => {
    const felder = TEST_CATALOG.flatMap((t) => t.fields.filter((f) => f.type === 'choice').map((f) => ({ t, f })))
    expect(new Set(felder.map(({ t }) => t.slug))).toEqual(new Set(WECHSEL.map(([slug]) => slug)))
    for (const { t, f } of felder) {
      expect(f.required, `${t.slug}.${f.key}`).toBe(false)
      expect(f.choices!.length).toBeGreaterThan(1)
      for (const c of f.choices!) {
        expect(Object.keys(VARIANT_CODES[f.key as keyof typeof VARIANT_CODES]).map(Number)).toContain(c)
        expect(hasErrors(valueIssues(t, f.key, c))).toBe(false)
      }
      expect(hasErrors(valueIssues(t, f.key, 9))).toBe(true)
      // Feldname und Auswahlwerte dürfen im Nachladeteil stehen: jeder Bildschirm mit Feldern lädt ihn.
      expect([...Object.keys(de.fields), ...Object.keys(extra.fields)]).toContain(f.key)
    }
    // Neuere Varianten stehen im nachgeladenen Zusatzwörterbuch; doppelt steht keine da.
    const namen = (d: unknown, key: string) => Object.keys((d as Record<string, object | undefined>)[key] ?? {})
    for (const [key, codes] of Object.entries(VARIANT_CODES))
      expect([...namen(de.variants, key), ...namen(extra.variants, key)].sort(), key).toEqual(Object.keys(codes).sort())
    // Was nur im Zusatzwörterbuch steht, legt einen ganzen Ablauf fest: Er steht unter der Auswahl.
    for (const key of ['stopRule', 'pressExercise', 'jumpForm', 'lineRule']) expect(namen(extra.variantSteps, key), key).toEqual(namen(extra.variants, key))
  })

  for (const [slug, metric, a, b] of WECHSEL) {
    test(`${slug} ${JSON.stringify(a)}/${JSON.stringify(b)}: andere Variante ist weder Veränderung noch Bestwert, dieselbe schon`, () => {
      const old = result('a', slug, '2026-01-01', 40, { [metric]: 40, ...PFLICHT[slug], ...a })
      const next = result('b', slug, '2026-02-01', 50, { [metric]: 50, ...PFLICHT[slug], ...b })
      const again = result('c', slug, '2026-03-01', 45, { [metric]: 45, ...PFLICHT[slug], ...a })
      expect(sameProtocol(old, next)).toBe(false)
      expect(sameProtocol(old, again)).toBe(true)
      expect(changeReport([old, next], next)).toMatchObject({ verdict: 'first', otherProtocol: 1, previous: null })
      expect(isPersonalBest([old, next], next)).toBe(false)
      expect(comparableResults([old, next, again], slug).map((r) => r.id)).toEqual(['a', 'c'])
      expect(personalBests([old, next]).filter((p) => p.result.testSlug === slug).every((p) => p.attempts === 1)).toBe(true)
      // Die Variante ist eine Angabe, keine Kennzahl.
      const metrics = deriveMetrics(getTest(slug)!, next.values, { bodyWeightKg: 75, ageYears: 25, sex: 'male' })
      for (const key of Object.keys(b)) expect(metrics).not.toHaveProperty(key)
    })
  }

  test('ohne Angabe bleibt unbekannt: untereinander vergleichbar, nie mit einer Angabe', () => {
    const alt = (id: string, date: string) => result(id, 'grip_strength', date, 40, { gripKg: 40 })
    const neu = result('n', 'grip_strength', '2026-03-01', 44, { gripKg: 44, posture: 2 })
    expect(sameProtocol(alt('a', '2026-01-01'), alt('b', '2026-02-01'))).toBe(true)
    expect(sameProtocol(alt('a', '2026-01-01'), neu)).toBe(false)
    expect(statedVariants(alt('a', '2026-01-01'))).toEqual([])
    expect(statedVariants(neu)).toEqual([{ key: 'posture', value: 2 }])
    expect(variantExport(neu)).toBe('posture=standing')
    expect(variantExport(alt('a', '2026-01-01'))).toBe('')
    expect(variantValues('grip_strength', { posture: null, gripKg: 5 })).toEqual({})
  })

  test('Drag Factor: freiwillige Angabe, trennt keine Messungen', () => {
    const feld = getTest('row_2000m')!.fields.find((f) => f.key === 'dragFactor')!
    expect(feld.required).toBe(false)
    const ohne = result('a', 'row_2000m', '2026-01-01', 450, { durationSeconds: 450 })
    const mit = result('b', 'row_2000m', '2026-02-01', 445, { durationSeconds: 445, dragFactor: 120 })
    expect(sameProtocol(ohne, mit)).toBe(true)
    expect(hasErrors(valueIssues(getTest('row_2000m')!, 'dragFactor', 20))).toBe(true)
    expect(hasErrors(valueIssues(getTest('row_2000m')!, 'dragFactor', 120))).toBe(false)
  })

  test('Bestand: Variante übersteht Laden ohne Schemaänderung, ältere Messung bleibt unverändert', () => {
    const data = emptyData()
    data.athletes[0].results = [result('n', 'grip_strength', '2026-03-01', 44, { gripKg: 44, posture: 1 }), result('a', 'grip_strength', '2026-01-01', 40, { gripKg: 40 })]
    const back = parseStoredData(JSON.parse(JSON.stringify(data)))
    expect(back.data!.athletes[0].results.map((r) => r.values)).toEqual([{ gripKg: 44, posture: 1 }, { gripKg: 40 }])
  })

  test('Gruppe: kein gemeinsamer Median und kein gemeinsamer Rang', () => {
    const team = [1, 1, 2].map((posture, i) => person(`p${i}`, [result(`r${i}`, 'grip_strength', '2026-03-01', 40 + i * 10, { gripKg: 40 + i * 10, posture })]))
    expect(groupStats(team, 'grip_strength', '2026-03-01')).toMatchObject({ measured: 2, otherMethod: 1, median: 45 })
    expect(compareOnTest('grip_strength', team)!.gaps).toContain('method')
    expect(compareOnTest('grip_strength', team.slice(0, 2))!.gaps).not.toContain('method')
    // Der stehend Gemessene (60) steht nicht vor den sitzend Gemessenen.
    const rang = compareOnTest('grip_strength', team)!
    expect(rang).toMatchObject({ covered: 2, otherMethod: 1, selected: 3 })
    expect(rang.entries.map((e) => [e.value, e.rank, e.shareOfBest])).toEqual([[50, 1, 100], [40, 2, 80]])
    // Am Ergebnis zählt dessen Variante, auch wenn die jüngste Messung einer anderen Person anders war.
    const auch = person('p3', [result('s', 'grip_strength', '2026-02-01', 55, { gripKg: 55, posture: 2 }), result('t', 'grip_strength', '2026-03-05', 45, { gripKg: 45, posture: 1 })])
    const stehend = compareOnTest('grip_strength', [...team, auch], team[2].results[0])!
    expect(stehend.entries.map((e) => e.value)).toEqual([60, 55])
    expect(stehend.otherMethod).toBe(2)
  })

  test('Griffwert der Sportart nimmt nur Messungen in der Haltung der jüngsten', () => {
    const grip = (id: string, date: string, posture: number, relative: number) => ({ ...result(id, 'grip_strength', date, 40, { gripKg: 40, posture }), metrics: { grip_relative: relative } }) as StoredResult
    const hang = { ...result('h', 'grip_hang_time', '2026-03-01', 60, { durationSeconds: 60 }), metrics: { durationSeconds: 60 } } as StoredResult
    const sitzend = grip('b', '2026-03-01', 1, 0.6)
    expect(gripScore([grip('a', '2026-01-01', 2, 0.9), sitzend, hang])!.value).toBe(gripScore([sitzend, hang])!.value)
  })

  test('Vorschlag: nur Varianten mit Stufe, deren Vergleichsgruppe zur Person passt', () => {
    // Der Bestand hat für die Griffkraft nur Orientierung.
    expect(referencedChoices('grip_strength', 'posture')).toEqual([])
    const zurueck = mitStufe('grip-dodds-male-15')
    try {
    const s = (ageYears: number | null): SubjectContext => ({ sex: 'male', ageYears, disciplineIds: [] })
    expect(referencedChoices('grip_strength', 'posture', s(15))).toEqual([1])
    expect(referencedChoices('grip_strength', 'posture', s(null))).toEqual([1])
    for (const alter of [12, 16, 19]) expect(referencedChoices('grip_strength', 'posture', s(alter))).toEqual([])
    } finally {
      zurueck()
    }
  })

  test('Frage nach den Messverfahren nennt den Wechsel der Variante', () => {
    const results = [result('a', 'squat_jump', '2026-01-01', 30, { holdSeconds: 2 }), result('b', 'squat_jump', '2026-02-01', 31, { holdSeconds: 3 })]
    const facts = answer('methods', { athlete: { ...emptyData().athletes[0], results } } as unknown as Parameters<typeof answer>[1]).facts
    expect(facts).toEqual([{ key: 'methodsDiffer', params: { slug: 'squat_jump', n: 2 } }])
  })

  test('Referenzauswahl: nur die Variante der Quelle; fehlend und abweichend haben je ihren Grund', () => {
    const eintrag = { ...REFERENCES.find((e) => e.testSlug === 'grip_strength' && e.values != null && e.sex === 'male')!, orientationOnly: false, testSlug: 'peak_punch_force', metricKey: 'peakForceN', id: 'pruef-variante', requires: { values: { punchType: 2 } }, ageMin: 0, ageMax: 120 }
    const s: SubjectContext = { sex: 'male', ageYears: 25, disciplineIds: [] }
    REFERENCES.push(eintrag)
    try {
      const wert = eintrag.values![2]
      expect(selectReferences('peak_punch_force', { peakForceN: wert, punchType: 2 }, s).primary?.ruleId).toBe('pruef-variante')
      expect(selectReferences('peak_punch_force', { peakForceN: wert, punchType: 1 }, s)).toMatchObject({ primary: null, all: [], gap: 'other_variant' })
      expect(selectReferences('peak_punch_force', { peakForceN: wert }, s)).toMatchObject({ primary: null, all: [], gap: 'no_variant' })
      expect(referencedChoices('peak_punch_force', 'punchType')).toEqual([2])
    } finally {
      REFERENCES.pop()
    }
    expect(referencedChoices('peak_punch_force', 'punchType')).toEqual([])
  })
})

const stored = (page: Page): Promise<StoredAthlete[]> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes)

test('Erfassen: Auswahl ohne Vorgabe, gespeichert und am Ergebnis lesbar; Korrektur trägt nach', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/squat_jump', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('variant-holdSeconds')).toHaveValue('')
  await page.getByTestId('variant-holdSeconds').selectOption('3')
  await page.locator('#ergebnis-erfassen').getByLabel(/Sprunghöhe/).first().fill('30')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect(page.getByTestId('result-variant').first()).toHaveText('Haltezeit: 3 s')
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await expect(page.getByTestId('variant-holdSeconds')).toHaveValue('3')
  await page.getByTestId('variant-holdSeconds').selectOption('2')
  await page.getByTestId('variant-holdSeconds').locator('xpath=ancestor::form').getByRole('button').first().click()
  await expect(page.getByTestId('result-variant').first()).toHaveText('Haltezeit: 2 s')
  expect((await stored(page))[0].results[0].values).toMatchObject({ jumpHeightCm: 30, holdSeconds: 2 })
})

test('Gruppentest und Kiosk: eine Variante für die Station landet an jedem Ergebnis', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const base = store.athletes[0]
    store.role = 'coach'
    store.athletes = ['Mara', 'Jonas'].map((name, i) => ({ ...base, id: `athlete-${i + 1}`, name, results: [], audit: [], insightState: [] }))
    store.activeAthleteId = 'athlete-1'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.goto('/trainer/gruppentest', { waitUntil: 'domcontentloaded' })
  // Für einen ganzen Kader passt kein Vorschlag, der nur für ein Alter gilt.
  await page.getByLabel('Test', { exact: false }).first().selectOption('grip_strength')
  await expect(page.getByTestId('variant-posture')).toBeVisible()
  await expect(page.getByTestId('variant-suggestion-posture')).toHaveCount(0)
  await page.getByLabel('Test', { exact: false }).first().selectOption('pull_up_max_reps')
  await page.getByTestId('variant-pullGrip').selectOption('1')
  await page.getByLabel('Mara', { exact: true }).fill('10')
  await page.getByRole('button', { name: /Werte? speichern/ }).click()
  await expect(page.getByText(/^1 Ergebnis\S* gespeichert/)).toBeVisible()
  await page.goto('/trainer/kiosk?test=squat_jump', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('variant-holdSeconds').selectOption('2')
  await page.getByTestId('kiosk-next-open').click()
  await expect(page.getByTestId('kiosk-variant')).toHaveText('Ausführung · 2 s')
  await page.getByTestId('kiosk-input-1').fill('31')
  await page.getByTestId('kiosk-save').click()
  await expect(page.getByTestId('kiosk-flash')).toBeVisible()
  const values = (await stored(page)).flatMap((a) => a.results.map((r) => r.values))
  expect(values).toHaveLength(2)
  expect(values).toContainEqual({ reps: 10, pullGrip: 1 })
  expect(values).toContainEqual({ jumpHeightCm: 31, holdSeconds: 2 })
})

test('Erste Angabe nach Messungen ohne Angabe: vor dem Speichern steht, dass eine neue Reihe beginnt', async ({ page }) => {
  await openGuest(page)
  const alt = result('alt', 'grip_strength', '2026-01-01', 40, { gripKg: 40, zukunft: 7 })
  await page.evaluate((r) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.athletes[0].results = [r]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, { ...alt, photo: null } as unknown as Record<string, string>)
  await page.goto('/tests/grip_strength', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('variant-first-stated')).toHaveCount(0)
  await page.getByTestId('variant-posture').selectOption('2')
  await expect(page.getByTestId('variant-first-stated')).toContainText('Wert korrigieren')
  await expect(page.getByTestId('variant-changed')).toHaveCount(0)

  // Beim Korrigieren bleibt erhalten, was diese App-Fassung nicht kennt.
  await page.goto('/ergebnis/alt', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await expect(page.getByTestId('variant-posture')).toBeVisible()
  await expect(page.getByTestId('variant-suggestion-posture')).toHaveCount(0)
  await page.getByTestId('variant-posture').selectOption('2')
  await page.getByTestId('variant-posture').locator('xpath=ancestor::form').getByRole('button').first().click()
  await expect(page.getByTestId('result-variant').first()).toHaveText('Körperhaltung: Stehend')
  expect((await stored(page))[0].results[0].values).toEqual({ gripKg: 40, zukunft: 7, posture: 2 })
})
