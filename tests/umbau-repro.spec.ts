import { expect, test, type Page } from '@playwright/test'
import { compareToReferences } from '../src/data/references'
import { getTest } from '../src/data/testCatalog'
import { coachSummary } from '../src/domain/coach'
import { workoutFromSets, type SetLogEntry } from '../src/domain/setLog'
import { validateTestInput } from '../src/domain/inputValidation'
import { diaryKindOf } from '../src/features/plan/planText'
import { emptyData } from '../src/lib/store/schema'
import { openGuest } from './helpers'
import { mitSjftKlassen } from './referenceFixture'

/**
 * Umbau Welle 1: bestätigte Fehler der Basis d785cd0a als Regressionsfälle.
 * Jeder Fall beschreibt das SOLL und ist auf der Basis rot (Fälle mit
 * «Kontrolle» sind grün). Die Fachlogik läuft mit KYDON_NO_SERVER=1; die
 * Fälle mit `page` brauchen einen Prüfbau mit VITE_TRAINING_PLAN=preview.
 */

// --- Grenzwerte (Soll laut Zweitlesung, Punkt 2 SJFT und 4 FTP) --------------

const bandLabel = (slug: string, metric: string, value: number, age: number, sport: string | null) =>
  compareToReferences(slug, metric, value, getTest(slug)!.direction, 'male', age, sport).find((c) => c.band)?.band?.label.en

/** Die Grenzen der archivierten Klassen; im Bestand steht seit der Regel der Gruppengrössen keine Klasse mehr. */
const sjftKlasse = (value: number, age: number) => {
  expect(bandLabel('special_judo_fitness_test', 'sjft_index', value, age, 'judo')).toBeUndefined()
  const zurueck = mitSjftKlassen()
  try {
    return bandLabel('special_judo_fitness_test', 'sjft_index', value, age, 'judo')
  } finally {
    zurueck()
  }
}

// Die Kadettentabelle (Agostinho, CC BY-NC) ist nicht mehr im Produkt; die
// Grenze 15,92/15,93 gilt jetzt für die Junioren der Metaanalyse.
for (const [age, poor, veryPoor] of [[19, 15.92, 15.93], [25, 15.43, 15.44]] as const) {
  test(`SJFT m ${age} J.: ${poor} ist noch «Poor», ${veryPoor} bereits «Very poor»`, () => {
    expect(sjftKlasse(poor, age)).toBe('Poor')
    expect(sjftKlasse(veryPoor, age)).toBe('Very poor')
  })
}

test('SJFT: der Index wird vor dem Vergleich auf 0,01 gerundet', () => {
  // 15,925 steht in der Tabelle als 15,93 — keine Zahl zwischen zwei Stufen.
  expect(sjftKlasse(15.925, 19)).toBe('Very poor')
  expect(sjftKlasse(15.924, 19)).toBe('Poor')
})

for (const value of [2.625, 3.36]) {
  test(`FTP ${value} W/kg: keine Kategorie mehr (Plattformgrenzen sind keine Leistungsnorm)`, () => {
    expect(bandLabel('ftp_20min', 'ftp_watt_per_kg', value, 30, null)).toBeUndefined()
  })
}

// --- Wiederholungen ----------------------------------------------------------

const set = (patch: Partial<SetLogEntry>): SetLogEntry => ({ part: 0, exerciseId: 'x', name: 'Liegestütz', set: 1, reps: 10, weightKg: null, rir: null, rpe: null, durationS: null, distanceM: null, ...patch })
const workout = (sets: SetLogEntry[]) => {
  let n = 0
  return workoutFromSets(sets, { id: 'w', day: '2026-01-01', title: 't', diarySessionId: 'd', now: '2026-01-01T00:00:00.000Z', newId: () => `i${n++}`, legacyOf: () => undefined })
}
const storedReps = (reps: number) => workout([set({ reps })])?.exercises[0].sets[0].reps ?? null

test('Kontrolle: 100 Wiederholungen kommen ins Trainingslog', () => {
  expect(storedReps(100)).toBe(100)
})

for (const reps of [101, 300]) {
  test(`${reps} Wiederholungen (vom Satz-Log angenommen) verschwinden nicht`, () => {
    expect(storedReps(reps)).toBe(reps)
  })
}

test('Leeres Gewicht wird nicht als 0 kg gespeichert', () => {
  expect(workout([set({ weightKg: null })])!.exercises[0].sets[0].weightKg).not.toBe(0)
})

// --- Trainingsart ------------------------------------------------------------

for (const intent of ['AEROBIC_BASE', 'THRESHOLD', 'LONG_ENDURANCE']) {
  test(`${intent} ist im Tagebuch Ausdauer, nicht Kraft`, () => {
    expect(diaryKindOf(intent)).toBe('endurance')
  })
}

// --- Eingabegrenze Laufzeit --------------------------------------------------

test('10 km in 108 min lässt sich erfassen (Grenze heute 6000 s)', () => {
  const issues = validateTestInput(getTest('run_10k')!, { durationSeconds: 108 * 60 }, {})
  expect(issues.filter((i) => i.severity === 'error')).toEqual([])
})

// --- Team --------------------------------------------------------------------

/** Trainerbestand nach dem Einstieg: Eigenprofil (nur Vorname) und eine betreute Person. */
function teamStore() {
  const store = emptyData()
  store.role = 'coach'
  const self = store.athletes[0]
  self.profile.firstName = 'Trainerin'
  self.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  const kim = structuredClone(self)
  kim.id = 'athlete-2'
  kim.isSelf = false
  kim.profile.firstName = 'Kim'
  store.athletes.push(kim)
  return store
}

test('Eigenprofil der Trainerin zählt nicht als betreute Person', () => {
  expect(coachSummary(teamStore().athletes).athletes).toBe(1)
})

async function openTeam(page: Page) {
  await openGuest(page)
  await page.evaluate((store) => localStorage.setItem('kydon.data.v1', JSON.stringify(store)), teamStore())
}

test('Testtag zeigt den Vornamen (Kontrolle)', async ({ page }) => {
  await openTeam(page)
  await page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Testtag anlegen' }).click()
  await expect(page.getByRole('checkbox', { name: 'Kim' })).toBeVisible()
})

test('Teamtest zeigt dieselbe Person nicht als «ohne Namen»', async ({ page }) => {
  await openTeam(page)
  await page.goto('/trainer/gruppentest?test=grip_strength', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('textbox', { name: /Kim/ }).or(page.getByRole('spinbutton', { name: /Kim/ }))).toBeVisible()
})

// --- Freie Einheit: stille Ersetzungen im echten Ablauf ----------------------

async function freeSession(page: Page) {
  await openGuest(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-stage')).toBeVisible()
  await page.getByTestId('setlog-stage-close').click()
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0])
async function finish(page: Page) {
  await page.getByTestId('setlog-rest-skip').click()
  await page.getByTestId('free-rpe-5').click()
  await page.getByTestId('free-save').click()
}

test('Ablauf: 101 Wiederholungen stehen nach dem Speichern im Trainingslog', async ({ page }) => {
  await freeSession(page)
  await page.getByTestId('setlog-focus-reps').fill('101')
  await page.getByTestId('setlog-done-set').click()
  await finish(page)
  await expect.poll(async () => (await stored(page)).workouts[0]?.exercises[0]?.sets[0]?.reps ?? null).toBe(101)
})

test('Ablauf: 301 Wiederholungen werden nicht still zu 300', async ({ page }) => {
  await freeSession(page)
  const reps = page.getByTestId('setlog-focus-reps')
  await reps.fill('301')
  // Soll: Eingabe bleibt stehen (und wird als ungültig markiert), kein stiller Ersatz.
  await expect(reps).toHaveValue('301')
})

test('Ablauf: 0 Minuten werden nicht still als 1 Minute gespeichert', async ({ page }) => {
  await freeSession(page)
  await page.getByTestId('setlog-focus-reps').fill('5')
  await page.getByTestId('setlog-done-set').click()
  await page.getByTestId('setlog-rest-skip').click()
  await page.getByTestId('free-minutes').fill('0')
  await page.getByTestId('free-rpe-5').click()
  // Soll: Speichern ist gesperrt, oder die Null wird nicht umgedeutet.
  const save = page.getByTestId('free-save')
  if (await save.isDisabled()) return
  await save.click()
  await expect.poll(async () => (await stored(page)).diary.length).toBe(1)
  expect((await stored(page)).diary[0].sessions[0].durationMin).not.toBe(1)
})
