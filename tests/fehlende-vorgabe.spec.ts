import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'
import { getTest } from '../src/data/testCatalog'
import { changeReport, comparableResults } from '../src/domain/change'
import { assessQuality } from '../src/domain/dataQuality'
import { comparableTests, compareOnTest } from '../src/domain/groupCompare'
import { groupStats } from '../src/domain/groupStats'
import { CONDITION_FIELDS, distanceNotStated, incomparableReason, missingConditions, protocolKey } from '../src/domain/protocolMatch'
import { personalBests } from '../src/domain/historyQuery'
import { recentChanges } from '../src/domain/performanceView'
import { goalLooksReversed, goalProgress } from '../src/domain/testGoal'
import { resultCaveats, resultMark } from '../src/domain/resultCaveats'
import { answer } from '../src/domain/askKydon'
import { introScenes } from '../src/domain/introScenes'
import { journey } from '../src/domain/journey'
import { gapKey } from '../src/domain/meaning'
import { selectForResult } from '../src/domain/referenceSelection'
import { isPersonalBest, radarProfile } from '../src/lib/scoring'
import { deriveMetrics } from '../src/lib/metrics/derive'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'

/**
 * Alte Gruppenergebnisse ohne Pflichtvorgabe (Last, Bahnlänge, Radzeit): sichtbar,
 * aber kein Vergleich, kein Urteil, kein Rang. Der Bestand bleibt unverändert
 * (`docs/sprint/FORMELBEFUNDE-NEUN-BEREICHE.md`, Nachtrag).
 */

type Values = Record<string, number>
function stored(slug: string, values: Values, day: string): StoredResult {
  const at = `${day}T10:00:00.000Z`
  const metrics = deriveMetrics(getTest(slug)!, values, { bodyWeightKg: 80, ageYears: 30, sex: 'male' })
  return {
    id: `${slug}-${day}-${JSON.stringify(values).length}-${values.durationSeconds ?? 0}`, testSlug: slug, performedAt: at, values, metrics,
    score: metrics[getTest(slug)!.primaryMetric] ?? null, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, photo: null, createdAt: at,
  } as StoredResult
}
const person = (id: string, ...results: StoredResult[]) =>
  ({ id, name: id, profile: { fullName: id, birthDate: null }, results, biometrics: [], assessments: [] }) as unknown as StoredAthlete

test.describe('Pflichtvorgabe fehlt', () => {
  const blind = (seconds: number, day: string) => stored('sled_push', { durationSeconds: seconds }, day)
  const known = (seconds: number, day: string, loadKg = 100) => stored('sled_push', { durationSeconds: seconds, loadKg }, day)

  test('nur Pflichtvorgaben zählen; die Strecke beim Schlitten ist freiwillig', () => {
    expect(missingConditions(blind(20, '2026-01-10'))).toEqual(['loadKg'])
    expect(missingConditions(known(20, '2026-01-10'))).toEqual([])
    expect(missingConditions(stored('swim_100m_butterfly', { durationSeconds: 70 }, '2026-01-10'))).toEqual(['poolLengthM'])
    expect(missingConditions(stored('sprint_30m', { durationSeconds: 4.5 }, '2026-01-10'))).toEqual([])
  })

  test('zwei Ergebnisse ohne Last: kein Vergleich, keine Bestleistung, keine Einordnung, keine Achse', () => {
    const [a, b] = [blind(20, '2026-01-10'), blind(15, '2026-02-10')]
    expect(comparableResults([a, b], 'sled_push')).toEqual([b])
    expect(changeReport([a, b], b)).toMatchObject({ changePercent: null, otherProtocol: 1 })
    expect(isPersonalBest([a, b], b)).toBe(false)
    expect(isPersonalBest([a], a)).toBe(false)
    expect(selectForResult(b, { sex: 'male', birthDate: null } as never).gap).toBe('missing_condition')
    expect(assessQuality(b)).toMatchObject({ status: 'incomplete' })
    expect(assessQuality(b).reasons).toContain('quality.missingCondition')
    const axes = radarProfile([a, b], 'personal_best', new Date('2026-03-01T00:00:00Z'))
    expect(axes.filter((x) => x.score != null && x.score > 0)).toEqual([])
    expect(b.score, 'der Wert bleibt sichtbar').toBe(15)
  })

  test('mit Last bleibt alles wie bisher', () => {
    const [a, b] = [known(20, '2026-01-10'), known(15, '2026-02-10')]
    expect(comparableResults([a, b], 'sled_push')).toHaveLength(2)
    expect(isPersonalBest([a, b], b)).toBe(true)
  })

  test('Gruppe: kein Rang und kein Median aus Ergebnissen ohne Last', () => {
    const day = '2026-01-10'
    const blindTeam = [person('a', blind(20, day)), person('b', blind(15, day))]
    expect(compareOnTest('sled_push', blindTeam)).toBeNull()
    expect(comparableTests(blindTeam)).toEqual([])
    expect(groupStats(blindTeam, 'sled_push', day)).toMatchObject({ measured: 0, median: null, otherMethod: 2 })

    const mixed = [...blindTeam, person('c', known(18, day)), person('d', known(22, day))]
    expect(compareOnTest('sled_push', mixed)).toMatchObject({ covered: 2, otherMethod: 2 })
    expect(compareOnTest('sled_push', mixed)!.entries.map((e) => e.value)).toEqual([18, 22])
    expect(compareOnTest('sled_push', mixed, blindTeam[0].results[0])).toBeNull()
    expect(groupStats(mixed, 'sled_push', day)).toMatchObject({ measured: 2, median: 20, otherMethod: 2 })
  })
})

async function seed(page: Page, results: StoredResult[]) {
  await openDemo(page)
  await page.evaluate((add) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlete = store.athletes.find((a: any) => a.id === store.activeAthleteId) ?? store.athletes[0]
    athlete.results.push(...add)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, results)
}
const saved = (page: Page, id: string) =>
  page.evaluate((key) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    return store.athletes.flatMap((a: any) => a.results).find((r: any) => r.id === key)
  }, id)

test('Bildschirm: fehlende Last wird genannt und lässt sich nachtragen', async ({ page }) => {
  await seed(page, [{ ...stored('sled_push', { durationSeconds: 18 }, '2026-01-10'), id: 'alt-schlitten' }])
  await page.goto('/ergebnis/alt-schlitten', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/Eine Vorgabe fehlt, zum Beispiel Last/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await page.getByLabel(/Last|Gewicht/).first().fill('102')
  await page.locator('form').getByRole('button', { name: /speichern/i }).click()
  await expect(page.getByText(/Eine Vorgabe fehlt, zum Beispiel Last/)).toHaveCount(0)
  expect((await saved(page, 'alt-schlitten')).values.loadKg).toBe(102)
})

test('freiwillige Strecke: ohne Angabe nur untereinander verglichen, nie mit Angabe, und es steht dabei', () => {
  const sled = (seconds: number, day: string, distanceM?: number) => stored('sled_push', { durationSeconds: seconds, loadKg: 100, ...(distanceM == null ? {} : { distanceM }) }, day)
  const [a, b, c] = [sled(20, '2026-01-10'), sled(18, '2026-02-10', 20), sled(19, '2026-03-10')]
  expect(comparableResults([a, b, c], 'sled_push')).toEqual([a, c])
  expect(comparableResults([a, b], 'sled_push')).toEqual([b])
  expect([a, b].map(distanceNotStated)).toEqual([true, false])
  expect(distanceNotStated(stored('sprint_30m', { durationSeconds: 4.5 }, '2026-01-10'))).toBe(false)
  expect(resultCaveats(a)).toEqual(['caveat.noDistance'])
  expect(resultCaveats(b)).toEqual([])

  const day = '2026-01-10'
  const team = [person('a', sled(20, day)), person('b', sled(18, day)), person('c', sled(15, day, 10))]
  expect(compareOnTest('sled_push', team)).toMatchObject({ covered: 2, otherMethod: 1 })
  expect(compareOnTest('sled_push', team)!.gaps).toContain('no_distance')
  expect(groupStats(team, 'sled_push', day)).toMatchObject({ measured: 2, median: 19, noDistance: true })
  const known = [person('a', sled(20, day, 20)), person('b', sled(18, day, 20))]
  expect(compareOnTest('sled_push', known)!.gaps).not.toContain('no_distance')
  expect(groupStats(known, 'sled_push', day).noDistance).toBe(false)
})

test('Bildschirm: «Strecke nicht angegeben» steht am Ergebnis', async ({ page }) => {
  await seed(page, [{ ...stored('sled_push', { durationSeconds: 18, loadKg: 102 }, '2026-01-10'), id: 'ohne-strecke' }])
  await page.goto('/ergebnis/ohne-strecke', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/Strecke nicht angegeben/)).toBeVisible()
})

test('Tragetest nach fester Vorschrift: Last und Strecke stehen in der Variante, nichts fehlt', () => {
  const carry = (values: Record<string, number>, day = '2026-01-10') => stored('farmers_carry', { durationSeconds: 28, ...values }, day)
  const [fixed, later] = [carry({ carryForm: 1 }), carry({ carryForm: 1 }, '2026-02-10')]
  expect(missingConditions(fixed)).toEqual([])
  expect(distanceNotStated(fixed)).toBe(false)
  expect(resultCaveats(fixed)).toEqual([])
  expect(comparableResults([fixed, later], 'farmers_carry')).toEqual([fixed, later])
  for (const values of [{}, { carryForm: 2 }] as Record<string, number>[]) {
    expect(missingConditions(carry(values))).toEqual(['loadKg'])
    expect(distanceNotStated(carry(values))).toBe(true)
  }
})

test('jüngstes Ergebnis ohne Last: die mit Last bleiben in Kurve, Bestwert und Antwort', () => {
  const sled = (seconds: number, day: string, loadKg?: number) => stored('sled_push', { durationSeconds: seconds, ...(loadKg == null ? {} : { loadKg }) }, day)
  const [a, b, c] = [sled(20, '2026-01-10', 100), sled(18, '2026-02-10', 100), sled(9, '2026-03-10')]
  expect(comparableResults([a, b, c], 'sled_push')).toEqual([a, b])
  expect(personalBests([a, b, c]).find((p) => p.result.testSlug === 'sled_push')).toMatchObject({ result: b, attempts: 2 })
  // Gibt es nur solche, bleibt der Wert sichtbar, aber es entsteht keine Bestleistung.
  expect(comparableResults([c], 'sled_push')).toEqual([c])
  expect(personalBests([c])).toEqual([])
})

test('Koppeltest mit unmöglicher Gesamtzeit: weder Bestleistung noch Bezug', () => {
  const brick = (durationSeconds: number, day: string) => stored('brick_bike_run', { durationSeconds, bikeMinutes: 40, runDistanceM: 5000 }, day)
  const [wrong, next, valid] = [brick(1500, '2026-01-10'), brick(2100, '2026-02-10'), brick(3900, '2026-03-10')]
  expect(incomparableReason(wrong)).toBe('quality.brickTotal')
  expect(incomparableReason(valid)).toBeNull()
  expect(isPersonalBest([wrong], wrong)).toBe(false)
  expect(personalBests([wrong, next])).toEqual([])
  expect(changeReport([wrong, next], next)).toMatchObject({ previous: null, changePercent: null })
  expect(changeReport([wrong, valid], valid)).toMatchObject({ previous: null, changePercent: null })
  expect(comparableResults([valid, wrong], 'brick_bike_run')).toEqual([valid])
})

test('Bildschirm: ein Ergebnis ohne Last heisst nicht Ausgangswert', async ({ page }) => {
  await seed(page, [{ ...stored('sled_push', { durationSeconds: 18 }, '2026-01-10'), id: 'ohne-last' }])
  await page.goto('/ergebnis/ohne-last', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('development-not-comparable')).toContainText('Eine Vorgabe fehlt')
  await expect(page.getByText(/Ausgangswert/)).toHaveCount(0)
})

test('Sprungprofil: Wert mit Vorbehalt, aber ohne Veränderung, Bestleistung, Ziel, Rang und Urteil', () => {
  const profile = (sjHeight1Cm: number, day: string) => stored('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 40, sjHeight1Cm }, day)
  const series = [25, 25.5, 24.5, 25, 34].map((cm, i) => profile(cm, `2026-0${i + 1}-10`))
  const last = series[4]
  expect(last.score).toBeGreaterThan(200)
  expect(assessQuality(last)).toMatchObject({ status: 'questionable' })
  expect(changeReport(series, last)).toMatchObject({ verdict: 'first', changePercent: null, previous: null })
  expect(isPersonalBest(series, last)).toBe(false)
  expect(personalBests(series)).toEqual([])
  expect(goalProgress(series, 'fv_profile_jump', 40)).toBeNull()
  expect(recentChanges(series)).toEqual([])
  expect(compareOnTest('fv_profile_jump', [person('a', series[0]), person('b', last)])).toBeNull()
  expect(groupStats([person('a', last)], 'fv_profile_jump', '2026-05-10').measured).toBe(0)
})

test('Ziel: nur unvergleichbare Messungen erreichen kein Ziel und gelten nicht als Bezug', () => {
  const brick = stored('brick_bike_run', { durationSeconds: 1500, bikeMinutes: 40, runDistanceM: 5000 }, '2026-01-10')
  const sled = (seconds: number, day: string, loadKg?: number) => stored('sled_push', { durationSeconds: seconds, ...(loadKg == null ? {} : { loadKg }) }, day)
  const blind = sled(12, '2026-02-10')
  expect(goalProgress([brick], 'brick_bike_run', 2400)).toBeNull()
  expect(goalProgress([blind], 'sled_push', 15)).toBeNull()
  expect(goalLooksReversed([blind], 'sled_push', 15)).toBe(false)
  const known = sled(20, '2026-01-10', 100)
  expect(goalProgress([known, blind], 'sled_push', 15)).toMatchObject({ current: 20, reached: false })
  expect(goalLooksReversed([known, blind], 'sled_push', 15)).toBe(false)
})

test('Tragetest nach fester Vorschrift: Last und Strecke dürfen fehlen oder dastehen', () => {
  const carry = (values: Values) => stored('farmers_carry', { durationSeconds: 40, carryForm: 1, ...values }, '2026-01-10')
  const same = [carry({}), carry({ loadKg: 36 }), carry({ loadKg: 18, distanceM: 91 })]
  expect(new Set(same.map(protocolKey)).size).toBe(1)
  expect(groupStats(same.map((r, i) => person(String(i), r)), 'farmers_carry', '2026-01-10')).toMatchObject({ measured: 3, otherMethod: 0 })
  expect(compareOnTest('farmers_carry', same.map((r, i) => person(String(i), r)))).toMatchObject({ covered: 3 })
  // Andere Zahlen als die Vorschrift bleiben eine andere Messung.
  expect(protocolKey(carry({ loadKg: 60 }))).not.toBe(protocolKey(carry({})))
})

test('Bildschirm: Sprungprofil zeigt keine Bestleistung und erreicht kein Ziel', async ({ page }) => {
  const profile = (sjHeight1Cm: number, day: string, id: string) => ({ ...stored('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 40, sjHeight1Cm }, day), id })
  await seed(page, [profile(25, '2026-01-10', 'fv-alt'), profile(34, '2026-02-10', 'fv-neu')])
  await page.goto('/ergebnis/fv-neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('development-not-comparable')).toContainText('vergleicht ihn aber nicht')
  await expect(page.getByText(/Bestleistung|704/)).toHaveCount(0)
})

test('Bildschirm: der Vorbehalt steht auf jeder Seite, die den Wert zeigt', async ({ page }) => {
  test.setTimeout(90_000)
  const profile = (sjHeight1Cm: number, day: string) => ({ ...stored('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 40, sjHeight1Cm }, day), assessmentId: day === '2026-05-02' ? 't1' : null })
  await openGuest(page)
  await page.evaluate((list) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlete = store.athletes[0]
    Object.assign(athlete.profile, { sex: 'male', birthDate: '1996-01-01', disciplineId: 'football', testGoals: { fv_profile_jump: 40 } })
    athlete.results = list
    athlete.assessments = [{ id: 't1', title: 'Mai', performedOn: '2026-05-02', status: 'completed', plannedTestSlugs: ['fv_profile_jump'], createdAt: '2026-05-01T09:00:00.000Z', completedAt: '2026-05-02T09:00:00.000Z' }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, [profile(34, '2026-05-02'), profile(25, '2026-05-01')])
  const paths = ['/', '/uebersicht', '/performance', '/verlauf', '/verlauf/werte', '/diagnostik/t1', '/diagnostik/t1/abschluss', '/tests/fv_profile_jump/details', '/analyse', '/bericht']
  for (const path of paths) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const main = page.locator('main')
    await expect(main).toBeVisible()
    await page.waitForLoadState('networkidle')
    const text = await main.innerText()
    // Leistung und Analyse zeigen den Wert gar nicht erst.
    const shown = !['/performance', '/analyse'].includes(path)
    expect.soft(/226,8/.test(text), `${path}: Wert sichtbar`).toBe(shown)
    expect.soft(text.includes('Mit Vorbehalt, kein Vergleich'), `${path}: Vorbehalt`).toBe(shown)
    expect.soft(text, path).not.toContain('704')
  }
})

const profil = (id: string, sjHeight1Cm: number, day: string) => ({ ...stored('fv_profile_jump', { pushOffCm: 35, sjHeight0Cm: 35, load1Kg: 40, sjHeight1Cm }, day), id })
const schlitten = (id: string, values: Record<string, number>, day: string) => ({ ...stored('sled_push', { durationSeconds: 18, ...values }, day), id })

test('Fragen an KYDON: nicht vergleichbar heisst weder «braucht eine zweite» noch «andere Bedingungen»', () => {
  const ask = (q: 'development' | 'whyUnchanged' | 'methods', results: StoredResult[], testSlug: string) =>
    answer(q, { athlete: { profile: {}, results, workouts: [] } as never, reminders: {} as never, testSlug }).facts.map((f) => [f.key, f.params.n])
  const spruenge = [profil('p1', 25, '2026-01-10'), profil('p2', 24, '2026-02-10'), profil('p3', 34, '2026-03-10')]
  expect(ask('development', spruenge, 'fv_profile_jump')).toEqual([['count', 3], ['latest', undefined], ['notComparable', 3]])
  expect(ask('development', spruenge.slice(0, 1), 'fv_profile_jump')).toEqual([['count', 1], ['latest', undefined], ['notComparable', 1]])
  expect(ask('whyUnchanged', spruenge, 'fv_profile_jump')).toEqual([['notComparable', 3]])
  expect(ask('methods', spruenge, 'fv_profile_jump')).toEqual([['notComparable', 3]])
  // Gemischt: ohne Last, mit 100 kg und mit 120 kg. Jede Messung steht genau einmal da, mit ihrem Grund.
  const last = CONDITION_FIELDS.sled_push!.find((k) => /load|kg/i.test(k))!
  const gemischt = [schlitten('s1', {}, '2026-01-10'), schlitten('s2', { [last]: 120 }, '2026-02-10'), schlitten('s3', { [last]: 100 }, '2026-03-10')]
  expect(ask('development', gemischt, 'sled_push')).toEqual([['count', 3], ['single', undefined], ['otherProtocol', 1], ['notComparable', 1]])
  expect(ask('whyUnchanged', gemischt, 'sled_push')).toEqual([['otherProtocol', 1], ['notComparable', 1]])
})

test('Kein Text verspricht einen Vergleich mit dir selbst, den es nicht gibt', () => {
  const p = profil('p1', 34, '2026-03-10')
  for (const gap of ['no_reference', 'comparison_locked', null] as const) expect(gapKey('fv_profile_jump', gap, p)).toBe('rating.gap.not_comparable')
  const ohneLast = schlitten('s1', {}, '2026-01-10')
  expect(gapKey('sled_push', 'no_reference', ohneLast)).toBe('rating.gap.not_comparable')
  expect(resultMark(ohneLast)).toBe('protocol.incompleteShort')
  expect(resultMark(p)).toBe('protocol.notComparableShort')
  expect(journey([p], [])[0]).toMatchObject({ kind: 'start', mark: 'protocol.notComparableShort' })
  expect(introScenes([p], { sex: 'male', birthDate: '1996-01-01', disciplineIds: [] }, 'de', () => 'WERT').flatMap((s) => s.callouts).filter((c) => c.value != null)).toEqual([])
})

test('Bildschirm: Verlauf, Ergebnis, Testdetail und Fragen nennen denselben Grund', async ({ page }) => {
  test.setTimeout(60_000)
  await openGuest(page)
  await page.evaluate((list) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '1996-01-01', testGoals: { fv_profile_jump: 40 } })
    store.athletes[0].results = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, [profil('p3', 34, '2026-05-03'), profil('p2', 24, '2026-05-02'), profil('p1', 25, '2026-05-01')])
  const main = page.locator('main')
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('history-incomparable').first()).toContainText('vergleicht ihn aber nicht')
  await expect(page.getByTestId('history-protocol')).toHaveCount(0)
  await expect(page.getByTestId('history-verdict')).toHaveText('Mit Vorbehalt, kein Vergleich')
  await page.goto('/ergebnis/p3', { waitUntil: 'domcontentloaded' })
  await expect(main).toContainText('vergleicht KYDON mit nichts')
  await expect(main).not.toContainText(/vergleichbar mit dir selbst|im Vergleich zu dir selbst/)
  await page.goto('/tests/fv_profile_jump/details', { waitUntil: 'domcontentloaded' })
  await expect(main).toContainText('Die App erfindet keine.')
  await expect(main).not.toContainText('mit dir selbst vergleichbar')
  await page.goto('/fragen', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('ask-q-development').click()
  await expect(page.getByTestId('ask-answer')).toContainText('Nicht vergleichbar, auch nicht untereinander: 3')
  await expect(main).not.toContainText(/braucht es eine zweite|Unter anderen Bedingungen/)
})
