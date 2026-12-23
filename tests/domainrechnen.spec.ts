import { expect, test, type Page } from '@playwright/test'
import { parseCsv, parseNumber, previewImport, suggestRoles } from '../src/lib/csvImport'
import { intakeForEnergyAvailability, meanIntake } from '../src/domain/nutrition'
import type { StoredMeal } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Drei Rechnungen, die ein Bildschirm selbst gemacht hat und die von `src/domain` abwichen
 * (S-7, S-9, S-10 in docs/sprint/RECHNEN-AUSSERHALB-DOMAIN.md).
 */

const werte = (csv: string) => {
  const table = parseCsv(csv)!
  const p = previewImport(table, suggestRoles(table.headers))
  return [...p.rows, ...p.outside].map((r) => r.value)
}

test.describe('S-9: Dezimalzeichen im CSV-Import', () => {
  test('ein Wert mit beiden Zeichen verrät sich selbst', () => {
    expect(parseNumber('1,234.5')).toBe(1234.5)
    expect(parseNumber('1.234,5')).toBe(1234.5)
    expect(parseNumber('1,234,567')).toBe(1234567)
    expect(parseNumber('1.234.567')).toBe(1234567)
  })

  test('sonst entscheiden die übrigen Werte der Datei', () => {
    expect(werte('Datum;run_5k;back_squat_1rm\n2026-01-05;1,234;104.5')).toEqual([1234, 104.5])
    expect(werte('Datum;run_5k;back_squat_1rm\n2026-01-05;1.234;104,5')).toEqual([1234, 104.5])
  })

  test('verrät die Datei nichts, entscheidet das Trennzeichen: Komma getrennt heisst englisch', () => {
    expect(werte('Datum,run_5k\n2026-01-05,"1,234"')).toEqual([1234])
    // Semikolon steht dort, wo das Komma schon Dezimalzeichen ist: wie bisher 1,234.
    expect(werte('Datum;grip_strength\n2026-01-05;1,234')).toEqual([1.234])
    expect(werte('Datum;grip_strength\n2026-01-05;1.234')).toEqual([1.234])
  })

  test('Schweizer Schreibweise: Apostroph trennt Tausender, nur in Dreiergruppen', () => {
    for (const x of ["1'234.5", '1’234.5', "1'234,5"]) expect(parseNumber(x), x).toBe(1234.5)
    expect(parseNumber("1'234")).toBe(1234)
    expect(parseNumber("-1'234'567.25")).toBe(-1234567.25)
    // Nach dem Apostroph ist das andere Zeichen immer das Dezimalzeichen.
    expect(parseNumber("1'234.567")).toBe(1234.567)
    expect(parseNumber('−3,5')).toBe(-3.5)
    for (const x of ["5'30", "12'34.5", "1'2345", "'123", "1234'567", "1'234.5.6"]) expect(parseNumber(x), x).toBeNull()
    expect(werte("Datum;run_5k;back_squat_1rm\n2025-03-01;1'234.5;104.5")).toEqual([1234.5, 104.5])
  })

  test('was keine Zahl ist, wird weiterhin nicht zu einer', () => {
    for (const x of ['', 'k. A.', '..', ',', '10:30', '48 kg', '05.01.2026', '12.34,5', '1,234.567,8']) expect(parseNumber(x), x).toBeNull()
    // «k. A.» ist auch kein Hinweis auf das Dezimalzeichen.
    expect(werte('Datum;run_5k;back_squat_1rm\n2026-01-05;1.234;k. A.')).toEqual([1.234])
  })
})

/** Ein laufender Lauf mit fester Strecke und Zeit, angehalten: so misst die App ihn beim Beenden. */
async function laufBeenden(page: Page, distanceM: number, seconds: number) {
  await openGuest(page)
  await page.evaluate(({ distanceM, seconds }) => {
    const now = Date.now()
    localStorage.setItem('kydon.workout.active.v1', JSON.stringify({
      v: 1, kind: 'run', title: 'Freier Lauf', path: '/plan/lauf', startedAt: now - seconds * 1000, pausedMs: 0, pausedAt: now, restEnd: null, lastActiveAt: now,
      data: { intervals: null, back: null, target: null, run: { last: null, distanceM, t: seconds, splits: [], segStartM: 0, segStartT: 0, phase: 'free', rep: 0, rejected: 0 } },
    }))
  }, { distanceM, seconds })
  await page.goto('/plan/lauf', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('run-finish').click()
  await page.getByTestId('finish-rpe-6').click()
  await page.getByTestId('finish-save').click()
  await expect(page.getByTestId('workout-summary')).toBeVisible()
}

test.describe('S-7: Tempo in der Zusammenfassung', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('aus den gemessenen Sekunden, nicht aus gerundeten Minuten; gleich wie in der gespeicherten Aktivität', async ({ page }) => {
    await laufBeenden(page, 1000, 270)
    await expect(page.getByTestId('summary-pace')).toContainText('4:30 /km')
    await expect(page.getByTestId('summary-duration')).toContainText('4:30')
    const a = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0])
    const lauf = a.activities.find((x: { id: string }) => x.id.startsWith('kydon-run-'))
    expect(lauf).toMatchObject({ distanceM: 1000, movingS: 270 })
  })
})

const DAY = 86_400_000
/** Mahlzeiten je Tag: Versatz in Tagen zu heute und Energie. */
async function mitMahlzeiten(page: Page, tage: [number, number][]) {
  await openGuest(page)
  await page.evaluate(({ tage, DAY }) => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
    const p = (n: number) => String(n).padStart(2, '0')
    const tag = (o: number) => { const d = new Date(Date.now() + o * DAY); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
    const at = new Date().toISOString()
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = store.athletes[0]
    a.profile.birthDate = '1996-01-15'
    a.meals = tage.map(([o, kcal], i) => ({ id: `m${i}`, day: tag(o), slot: 'breakfast', note: '', createdAt: at, updatedAt: at, items: [{ id: `i${i}`, foodKey: null, name: 'Prüfkost', source: 'custom', grams: kcal || 500, barcode: null, per100: { kcal: kcal ? 100 : 0, protein: 0, fat: 0, carbs: 0, fiber: 0 } }] }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, { tage, DAY })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Körpergewicht', { exact: true }).fill('80')
  await page.getByLabel('Körperfett', { exact: true }).fill('25')
  await page.getByRole('button', { name: 'Gewicht speichern' }).click()
  await expect(page.getByText('80 kg · 25,0 %')).toBeVisible()
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  const panel = page.getByTestId('energy-panel')
  await panel.getByLabel('Geschätzter Trainingsumsatz je Tag').fill('500')
  return panel
}

test.describe('S-10: Zufuhr für die Energieverfügbarkeit', () => {
  test('Tage mit 0 kcal und der laufende Tag zählen nicht', async ({ page }) => {
    // Fünf Tage zu 2500, ein Tag nur Wasser, heute bisher 400: (2500 − 500) ÷ 60 = 33.
    const panel = await mitMahlzeiten(page, [[-1, 2500], [-2, 2500], [-3, 0], [-4, 2500], [-5, 2500], [-6, 2500], [0, 400]])
    await expect(panel.locator('.readout').first()).toHaveText(/^33\s*kcal\/kg FFM$/)
    await expect(panel).toContainText('Ø Zufuhr aus 5 Tagen mit Mahlzeiten')
  })

  test('zu wenige Tage: keine Zahl, sondern «zu wenig Einträge»', async ({ page }) => {
    const panel = await mitMahlzeiten(page, [[-1, 2500], [-2, 2500], [-3, 2500], [0, 2500]])
    await expect(panel.locator('.readout').first()).toHaveText(/^—/)
    await expect(panel).toContainText('Zu wenig Einträge')
  })
})

test.describe('S-10: die Rechnung', () => {
  const meal = (day: string, kcal: number) => ({ id: day, day, slot: 'lunch', note: '', createdAt: '', updatedAt: '', items: [{ id: day, foodKey: null, name: 'x', source: 'custom', grams: 100, barcode: null, per100: { kcal, protein: 0, fat: 0, carbs: 0, fiber: 0 } }] }) as StoredMeal

  test('sieben abgeschlossene Tage; ab vier belegten eine Zahl', () => {
    const vier = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-08'].map((d) => meal(d, 800))
    expect(intakeForEnergyAvailability(vier, '2026-03-09')).toEqual({ mean: 800, days: 4, enough: true })
    // Einen Tag später fällt der älteste heraus, der laufende Tag springt nicht ein.
    expect(intakeForEnergyAvailability([...vier, meal('2026-03-10', 800)], '2026-03-10')).toEqual({ mean: null, days: 3, enough: false })
    expect(intakeForEnergyAvailability([], '2026-03-09')).toEqual({ mean: null, days: 0, enough: false })
  })

  test('mehrere Mahlzeiten eines Tages sind ein Tag, 0 kcal keiner', () => {
    expect(meanIntake([meal('2026-03-02', 500), { ...meal('2026-03-02', 300), id: 'b' }, meal('2026-03-03', 0)], '2026-03-03', 7)).toEqual({ mean: 800, days: 1 })
  })
})
