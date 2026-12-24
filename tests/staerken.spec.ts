import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { withReference } from './referenceFixture'
import { evaluateResult } from '../src/domain/evaluation'
import { recommendations } from '../src/domain/insights'
import { ratingContextOf } from '../src/domain/referenceSelection'
import { etikettAusVergleich, moeglichkeitTests, staerkenProfil } from '../src/domain/staerken'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'

/** docs/sprint/STAERKEN.md: vier Grundlagen, nie verrechnet; Etikett aus der Gruppe nur bei geprüfter Norm. */

const asOf = new Date('2026-05-01T12:00:00Z')
const r = (testSlug: string, day: string, score: number): StoredResult =>
  ({
    id: `${testSlug}-${day}`, testSlug, performedAt: `${day}T12:00:00.000Z`, createdAt: `${day}T12:00:00.000Z`, values: {}, metrics: {}, score,
    bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
  }) as unknown as StoredResult
const profile = (extra: Record<string, unknown> = {}) =>
  ({ sex: 'male', birthDate: '1996-01-01', disciplineId: null, testGoals: {}, ...extra }) as unknown as StoredAthlete['profile']

test('Vergleich: nur eine geprüfte Norm gibt ein Etikett', () => {
  const place = (from: number | null, to: number | null) => ({ range: { from, to }, quarters: [], band: null, center: null, percentFromCenter: null, nearCenter: false, percentOfAnchor: null })
  expect(etikettAusVergleich({ kind: 'norm', place: place(75, null) })).toBe('staerke')
  expect(etikettAusVergleich({ kind: 'norm', place: place(null, 25) })).toBe('moeglichkeit')
  expect(etikettAusVergleich({ kind: 'norm', place: place(50, 75) })).toBeNull()
  for (const kind of ['empirical', 'orientation', 'modelled'] as const) {
    expect(etikettAusVergleich({ kind, place: place(90, null) }), kind).toBeNull()
    expect(etikettAusVergleich({ kind, place: place(null, 10) }), kind).toBeNull()
  }
})

test('Ziel und Entwicklung tragen ihre Grundlage, derselbe Test darf zweimal stehen', () => {
  // Der Ausgangswert liegt unter dem Ziel: ein von Anfang an erfülltes Ziel wäre keine Stärke.
  // Viele gleiche Werte halten die eigene Streuung klein, damit der Rückgang beurteilbar bleibt.
  const plateau = ['01-20', '01-30', '02-10', '02-20', '03-01', '03-10', '03-17', '03-24', '04-01', '04-08'].map((d) => r('back_squat_1rm', `2026-${d}`, 160))
  const results = [r('back_squat_1rm', '2026-01-10', 148), ...plateau, r('back_squat_1rm', '2026-04-20', 149), r('pull_up_max_reps', '2026-04-20', 14)]
  const p = staerkenProfil({ profile: profile({ testGoals: { back_squat_1rm: 149, pull_up_max_reps: 18 } }), results }, asOf)
  expect(p.staerken.map((a) => [a.grundlage, a.grundlage !== 'anforderung' && a.testSlug])).toEqual([['ziel', 'back_squat_1rm']])
  expect(p.moeglichkeiten.map((a) => [a.grundlage, a.grundlage !== 'anforderung' && a.testSlug])).toEqual([['entwicklung', 'back_squat_1rm'], ['ziel', 'pull_up_max_reps']])
  expect(p.naechsterSchritt).toBeNull()
  // Aus einer Messung folgt kein Trainingsschwerpunkt, nur Wiederholen.
  const rec = recommendations(results, { sex: 'male', birthDate: '1996-01-01' }, asOf, 'live').filter((x) => x.kind === 'address_limiter')
  expect(rec.map((x) => [x.values.context, x.emphasis])).toEqual([['entwicklung', null]])
  // Heute ist kein Eintrag eine Norm: aus keiner Gruppe folgt ein Etikett.
  for (const a of p.lagen) expect(a.grundlage).toBe('vergleich')
  expect([...p.staerken, ...p.moeglichkeiten].filter((a) => a.grundlage === 'vergleich')).toEqual([])
})

test('Fehlende oder zu alte Messung ist keine Schwäche', () => {
  const leer = staerkenProfil({ profile: profile({ disciplineId: 'judo' }), results: [] }, asOf)
  expect(leer.moeglichkeiten).toEqual([])
  expect(leer.offen.length).toBeGreaterThan(0)
  expect(leer.naechsterSchritt).toBe('messen')
  const alt = staerkenProfil({ profile: profile({ disciplineId: 'judo', testGoals: { back_squat_1rm: 200 } }), results: [r('back_squat_1rm', '2023-01-10', 100)] }, asOf)
  expect([...alt.staerken, ...alt.moeglichkeiten]).toEqual([])
  expect(alt.naechsterSchritt).toBe('veraltet')
  expect(alt.offen.some((a) => a.grundlage === 'anforderung' && a.grund === 'veraltet')).toBe(true)
  const zwei = staerkenProfil({ profile: profile(), results: [r('back_squat_1rm', '2026-04-01', 100), r('back_squat_1rm', '2026-04-20', 90)] }, asOf)
  expect(zwei.verlauf.map((a) => a.art)).toEqual(['ohne_urteil'])
  expect([...zwei.staerken, ...zwei.moeglichkeiten]).toEqual([])
  const ohneWert = { ...r('plank_hold', '2026-04-25', 0), score: null }
  const nv = staerkenProfil({ profile: profile({ testGoals: { plank_hold: 60 } }), results: [r('plank_hold', '2026-04-20', 90), ohneWert] }, asOf)
  expect(nv.verlauf.map((a) => a.art)).toEqual(['nicht_vergleichbar'])
  expect(nv.staerken).toEqual([])
  expect(staerkenProfil({ profile: profile(), results: [r('plank_hold', '2026-04-20', 90)] }, asOf).naechsterSchritt).toBe('wiederholen')
})

test('Übersicht und Analyse zeigen Befund und Grundlage, bei 320 px ohne Querrollen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = new Date().toISOString()
    data.athletes[0].results = [{ id: 's1', testSlug: 'plank_hold', performedAt: at, createdAt: at, values: { durationSeconds: 90 }, metrics: {}, score: 90 }]
    data.athletes[0].profile.testGoals = { plank_hold: 120 }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.setViewportSize({ width: 320, height: 693 })
  for (const path of ['/uebersicht', '/analyse']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const zeile = page.getByTestId('aussage-ziel-moeglichkeit').first()
    await expect(zeile).toContainText('Dein eigenes Ziel')
    await expect(zeile).toContainText('bis zum Ziel')
    await expect(page.locator('main')).not.toContainText(/staerken\.|Punkte (über|unter) deinen/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0)
  }
})

test('Trainerliste, Höchstalter und Abbruch', () => {
  const results = [r('back_squat_1rm', '2026-03-20', 145), r('pull_up_max_reps', '2026-04-20', 14)]
  const goals = { back_squat_1rm: 160, pull_up_max_reps: 18 }
  const athlete = { profile: profile({ testGoals: goals }), results, coachMaxAge: { defaultDays: 14, perTest: {} } }
  expect(moeglichkeitTests(athlete, asOf)).toEqual([{ testSlug: 'pull_up_max_reps', grundlage: 'ziel' }])
  // Die Empfehlungen rechnen mit demselben Höchstalter wie die Liste darüber.
  const rec = recommendations(results, { sex: 'male', birthDate: '1996-01-01', testGoals: goals }, asOf, 'off', athlete.coachMaxAge)
  expect(rec.filter((x) => x.kind === 'address_limiter').map((x) => x.suggestedTestSlugs[0])).toEqual(['pull_up_max_reps'])
  const abbruch = { ...r('back_squat_1rm', '2026-04-25', 100), protocol: { abortReason: 'Schmerz' } } as unknown as StoredResult
  const p = staerkenProfil({ profile: profile({ testGoals: { back_squat_1rm: 140 } }), results: [r('back_squat_1rm', '2026-04-01', 145), abbruch] }, asOf)
  expect([...p.staerken, ...p.moeglichkeiten]).toEqual([])
  expect(p.verlauf.map((a) => a.art)).toEqual(['nicht_vergleichbar'])
})

test('evaluation: eine abgebrochene Messung zählt nicht zum Ziel', () => {
  const basis = r('back_squat_1rm', '2026-04-25', 150)
  const goalOf = (abortReason: string) => {
    const x = { ...basis, protocol: { abortReason } } as unknown as StoredResult
    return evaluateResult([x], x, { context: ratingContextOf(profile()), goal: 140 }).goal
  }
  expect(goalOf('').available).toBe(true)
  expect(goalOf('Schmerz')).toMatchObject({ available: false, reason: 'no_value' })
})

test('neueste Messung ohne Wert: keine Empfehlung aus der älteren, nächster Schritt ist Wiederholen', () => {
  const results = [r('back_squat_1rm', '2026-04-01', 145), { ...r('back_squat_1rm', '2026-04-25', 0), score: null }]
  const goals = { back_squat_1rm: 160 }
  const rec = recommendations(results, { sex: 'male', birthDate: '1996-01-01', testGoals: goals }, asOf)
  expect(rec.filter((x) => x.kind === 'address_limiter')).toEqual([])
  const p = staerkenProfil({ profile: profile({ testGoals: goals }), results }, asOf)
  expect(p.naechsterSchritt).toBe('wiederholen')
  expect(p.moeglichkeiten).toEqual([])
})

test('eine Norm allein gibt keinen Trainingsschwerpunkt', () => {
  // Heute ist kein Eintrag eine Norm: der Fall legt für die Dauer des Aufrufs eine an.
  const norm = { testSlug: 'sprint_30m', metricKey: 'durationSeconds', method: 'percentiles', values: [5.2, 5, 4.8, 4.6, 4.4, 4.2, 4], percentileAnchors: [5, 10, 25, 50, 75, 90, 95], disciplineIds: undefined, normative: true }
  withReference(norm as never, () => {
    const results = [{ ...r('sprint_30m', '2026-04-20', 4.9), values: { durationSeconds: 4.9 } } as StoredResult]
    const p = staerkenProfil({ profile: profile(), results }, asOf)
    expect(p.moeglichkeiten.map((a) => a.grundlage)).toEqual(['vergleich'])
    const rec = recommendations(results, { sex: 'male', birthDate: '1996-01-01' }, asOf, 'preview').filter((x) => x.kind === 'address_limiter')
    expect(rec.map((x) => [x.values.context, x.emphasis])).toEqual([['vergleich', null]])
  })
})

test('neben einem Rückgang steht das offene Ziel als eigene Empfehlung, nur sie trägt den Schwerpunkt', () => {
  const results = [150, 151, 149, 150, 151].map((v, i) => r('back_squat_1rm', `2026-03-${10 + i}`, v)).concat(r('back_squat_1rm', '2026-04-20', 120))
  const rec = recommendations(results, { sex: 'male', birthDate: '1996-01-01', testGoals: { back_squat_1rm: 180 } } as never, asOf, 'preview').filter((x) => x.kind === 'address_limiter')
  // Der Kartentext folgt aus `context` und `grundlage`: erst der Rückgang ohne Schwerpunkt, dann das genannte Ziel mit ihm.
  expect(rec.map((x) => [x.values.context, x.values.grundlage, x.emphasis != null])).toEqual([['entwicklung', 'entwicklung', false], ['ziel', 'ziel', true]])
})

test('eine anhaltende Veränderung steht im Verlauf und zählt nicht als Stärke oder Möglichkeit', () => {
  const results = [150, 151, 149, 150, 120, 121].map((v, i) => r('back_squat_1rm', `2026-0${i < 4 ? 3 : 4}-${String(10 + i).padStart(2, '0')}`, v))
  const p = staerkenProfil({ profile: { sex: 'male', birthDate: '1996-01-01' } as never, results }, asOf)
  expect(p.verlauf.map((a) => a.art)).toEqual(['gehalten'])
  expect([...p.staerken, ...p.moeglichkeiten].filter((a) => a.grundlage === 'entwicklung')).toEqual([])
})

test('Vorschau: der Schwerpunkt steht auf /analyse an der Karte, die das Ziel nennt', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Schwerpunkt nur im Vorschaubau (VITE_TRAINING_PLAN=preview, VITE_PLAN_ADVICE=preview)')
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const messung = (testSlug: string, id: string, tage: number, score: number, values = {}) => {
      const at = new Date(Date.now() - tage * 86_400_000).toISOString()
      return { id, testSlug, performedAt: at, createdAt: at, values, metrics: {}, score }
    }
    // Je eine Messung für die übrigen Achsen, sonst füllen die Datenlücken die Liste.
    data.athletes[0].results = [
      ...[2700, 2710, 2690, 2705, 2695, 2200].map((m, i) => messung('cooper_12min', `c${i}`, (6 - i) * 14, m, { distanceM: m })),
      ...['back_squat_1rm', 'pull_up_max_reps', 'countermovement_jump', 'illinois_agility'].flatMap((slug) => [messung(slug, slug, 3, 20), messung(slug, `${slug}-alt`, 30, 20)]),
    ]
    Object.assign(data.athletes[0].profile, { sex: 'male', birthDate: '1996-01-01' })
    data.athletes[0].profile.testGoals = { cooper_12min: 3000 }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/analyse')
  const karten = page.locator('[data-testid="recommendation"][data-kind="address_limiter"]').filter({ hasText: 'Cooper' })
  await expect(karten).toHaveCount(2)
  await expect(karten.nth(0)).toContainText('schlechter als in früheren')
  await expect(karten.nth(0)).not.toContainText('Schwellenbereich')
  await expect(karten.nth(1)).toContainText('Dein eigenes Ziel')
  await expect(karten.nth(1)).toContainText('Schwellenbereich')
})

test('ein gehaltener Verlauf rät nicht dazu, erst eine Veränderung abzuwarten', () => {
  const results = [150, 151, 149, 150, 120, 121].map((v, i) => r('back_squat_1rm', `2026-0${i < 4 ? 3 : 4}-${String(10 + i).padStart(2, '0')}`, v)).concat(r('pull_up_max_reps', '2026-04-20', 10))
  const p = staerkenProfil({ profile: { sex: 'male', birthDate: '1996-01-01' } as never, results }, asOf)
  expect(p.verlauf.map((a) => a.art)).toContain('gehalten')
  expect(p.naechsterSchritt).toBe('ziel')
})
