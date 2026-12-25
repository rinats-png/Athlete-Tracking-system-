import { expect, test } from '@playwright/test'
import { MIN_FOR_SPREAD, groupStats } from '../src/domain/groupStats'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Der Gruppentest.
 *
 * Entscheidend ist nicht die Auswertung, sondern die Erfassung: ein Trainer,
 * der für fünfzehn Athleten die App umschalten muss, benutzt sie in der Halle
 * nicht. Diese Fälle halten fest, dass eine Station in EINEM Schreibvorgang
 * bei allen ankommt — und dass die Auswertung den Median nimmt, nicht das
 * Mittel.
 */

function athlete(id: string, name: string, values: number[]): StoredAthlete {
  return {
    id,
    name,
    isSelf: false,
    profile: {} as StoredAthlete['profile'],
    biometrics: [],
    assessments: [],
    results: values.map((score, i) => ({
      id: `${id}-${i}`,
      testSlug: 'grip_strength',
      performedAt: '2026-03-01T12:00:00.000Z',
      score,
    })) as StoredAthlete['results'],
    archived: false,
    observations: [],
    diary: [],
    tage: {},
    diaryFields: [],
    workouts: [],
    trainingBlocks: [],
    planTemplates: [],
    customExercises: [],
    decisions: [],
    cockpit: { sleepDropPct: 15, energyDropPct: 15, stressRisePct: 25, weightChangePctWeek: 1, adherenceBelow: 4, minCompletenessPct: 70 },
    meals: [],
    nutrition: { pal: 1.55 },
    health: { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null },
    activities: [],
    shareCheckins: false,
    peakWeeks: [],
    notes: '',
    consent: { grantedAt: null, grantedBy: '', forMinor: false, withdrawnAt: null },
    focuses: [],
    audit: [],
    deletions: [],
    insightState: [],
    motionEntries: [],
    coachMaxAge: { defaultDays: null, perTest: {} },
    calibrations: [],
    referenceReps: [],
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

test.describe('Gruppenauswertung', () => {
  test('ein Ausreisser verschiebt den Median nicht', () => {
    const normal = [40, 42, 44, 46, 48].map((v, i) => athlete(`a${i}`, `A${i}`, [v]))
    const mitVertipper = [40, 42, 44, 46, 4800].map((v, i) => athlete(`a${i}`, `A${i}`, [v]))
    expect(groupStats(normal, 'grip_strength', '2026-03-01').median).toBe(44)
    expect(
      groupStats(mitVertipper, 'grip_strength', '2026-03-01').median,
      'ein Mittel läge hier bei fast 1000',
    ).toBe(44)
  })

  test('bester und schwächster Wert richten sich nach der Richtung des Tests', () => {
    const stats = groupStats(
      [40, 48].map((v, i) => athlete(`a${i}`, `A${i}`, [v])),
      'grip_strength',
      '2026-03-01',
    )
    expect(stats.best, 'bei Griffkraft ist mehr besser').toBe(48)
    expect(stats.worst).toBe(40)
  })

  test('unter vier Werten wird keine Streuung ausgewiesen', () => {
    const wenige = [40, 44, 48].map((v, i) => athlete(`a${i}`, `A${i}`, [v]))
    const stats = groupStats(wenige, 'grip_strength', '2026-03-01')
    expect(stats.q1, `unter ${MIN_FOR_SPREAD} Werten ist eine Spanne keine Aussage`).toBeNull()
    expect(stats.q3).toBeNull()
    expect(stats.median, 'der Median steht trotzdem').toBe(44)
  })

  test('wer an dem Tag nicht gemessen wurde, zählt nicht mit', () => {
    const gruppe = [athlete('a1', 'A', [40]), athlete('a2', 'B', []), athlete('a3', 'C', [48])]
    const stats = groupStats(gruppe, 'grip_strength', '2026-03-01')
    expect(stats.measured).toBe(2)
    expect(stats.total, 'die Gruppengrösse bleibt sichtbar').toBe(3)
  })

  test('ein anderer Tag ist eine andere Runde', () => {
    const gruppe = [athlete('a1', 'A', [40])]
    expect(groupStats(gruppe, 'grip_strength', '2026-04-01').measured).toBe(0)
  })
})

test.describe('Gruppentest im Bildschirm', () => {
  test('eine Station schreibt in einem Zug bei allen Athleten', async ({ page }) => {
    await openGuest(page)
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const vorlage = store.athletes[0]
      store.role = 'coach'
      store.athletes = ['Mara', 'Jonas', 'Ines'].map((name, i) => ({
        ...vorlage,
        id: `athlete-${i + 1}`,
        name,
        results: [],
        audit: [],
        insightState: [],
      }))
      store.activeAthleteId = 'athlete-1'
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.goto('/trainer/gruppentest', { waitUntil: 'domcontentloaded' })

    await page.getByLabel('Test', { exact: false }).first().selectOption('grip_strength')
    await page.getByLabel('Mara', { exact: true }).fill('40')
    await page.getByLabel('Jonas').fill('44')
    // Ines bleibt leer — sie war nicht da.
    await page.getByRole('button', { name: /Werte speichern/ }).click()

    await expect(page.getByText('2 Ergebnisse gespeichert.')).toBeVisible()
    await expect(page.getByText('2 von 3')).toBeVisible()

    const zahlen = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.map(
        (a: { results: unknown[] }) => a.results.length,
      ),
    )
    expect(zahlen, 'nacheinander geschrieben würden sich die Werte überschreiben').toEqual([1, 1, 0])
  })
})

test('errechneter Leitwert: der Gruppentest nimmt die Rohwerte und prüft sie', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.role = 'coach'
    data.athletes[0].name = 'Probe Eins'
    data.athletes[0].consent = { dataStorage: true, sharing: false, status: 'granted', grantedAt: '2026-10-01T00:00:00.000Z', guardian: null }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/trainer/gruppentest?test=bosco_jump_60s', { waitUntil: 'domcontentloaded' })
  const count = page.getByLabel('Anzahl Sprünge')
  const flight = page.getByLabel('Summe der Flugzeiten')
  const save = page.getByRole('button', { name: /Werte? speichern/ })
  await count.fill('40')
  await expect(save).toBeDisabled()
  await flight.fill('49')
  await expect(save).toBeDisabled() // 49 s auf 40 Sprünge: Ablesefehler
  await flight.fill('28')
  await save.click()
  const result = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0])
  expect(result.values).toMatchObject({ jumpCount: 40, totalFlightTimeS: 28 })
  expect(result.score).toBeGreaterThan(5)
  expect(result.score).toBeLessThan(80)
})

test('Drop Jump: ohne Flugzeit oder Sprunghöhe wird nichts gespeichert', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.role = 'coach'
    data.athletes[0].name = 'Probe Eins'
    data.athletes[0].consent = { dataStorage: true, sharing: false, status: 'granted', grantedAt: '2026-10-01T00:00:00.000Z', guardian: null }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/trainer/gruppentest?test=drop_jump_rsi', { waitUntil: 'domcontentloaded' })
  const save = page.getByRole('button', { name: /Werte? speichern/ })
  await page.getByLabel('Bodenkontaktzeit').fill('200')
  await page.getByLabel('Fallhöhe (Box)').fill('30')
  await expect(save).toBeDisabled()
  await page.getByLabel('Sprunghöhe', { exact: true }).fill('32')
  await save.click()
  const result = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0])
  expect(result.score).toBeGreaterThan(0)
})

test('angefangene Zeile: eine Zeile mit der Zahl offener Felder statt einer Meldung je Feld', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.role = 'coach'
    data.athletes[0].name = 'Probe Eins'
    data.athletes[0].consent = { dataStorage: true, sharing: false, status: 'granted', grantedAt: '2026-10-01T00:00:00.000Z', guardian: null }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/trainer/gruppentest?test=hyrox_simulation', { waitUntil: 'domcontentloaded' })
  await page.locator('main ul li input').first().pressSequentially('4', { delay: 50 })
  await expect(page.getByTestId(/^group-open-/).first()).toHaveText('Offene Pflichtfelder: 15')
  await expect(page.locator('main ul li').first().getByRole('alert')).toHaveCount(0)
  await expect(page.locator('main ul li').first().getByText('Pflichtfeld', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Werte? speichern/ })).toBeDisabled()
})
