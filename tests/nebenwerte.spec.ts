import { expect, test, type Page } from '@playwright/test'
import { parseActivityExport } from '../src/domain/activityImport'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import type { StoredData } from '../src/lib/store/localStore'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import { openGuest } from './helpers'
import { openStore, trainerDemo } from './trainerDemo'

/**
 * Ein unmöglicher Nebenwert darf nie den ganzen Eintrag kosten: am Feld wird er
 * abgewiesen, beim Laden fällt nur er weg, und früher Herausgefallenes kommt
 * aus der Quarantäne zurück. Temperatur allein: `testtag-rettung.spec.ts`.
 */

type Lose = Record<string, any>
const AT = '2026-10-10T08:00:00.000Z'
const FRUEHER = '2099-01-01T00:00:00.000Z'
const TAG = '2026-10-10'
const Q = 'kydon.quarantine.v1'
const klon = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const stempel = { createdAt: AT, updatedAt: AT }

const tagebuch = (extra: Lose = {}): Lose => ({ id: 'd1', day: TAG, energy: 4, sessions: [], note: 'Beine schwer', ...stempel, ...extra })
const einheit = (extra: Lose): Lose => ({ id: 'e1', kind: 'endurance', durationMin: 60, rpe: 5, note: '', ...extra })
const woche = (extra: Lose): Lose => ({ id: 'w1', name: 'Pokal', eventDate: '2026-10-12', days: [{ id: 'p1', day: TAG, stage: 'peak', note: 'gut', ...stempel, ...extra }, { id: 'p2', day: '2026-10-11', weightKg: 80, ...stempel }], ...stempel })
const labor = (extra: Lose): Lose => ({ id: 'l1', day: TAG, marker: 'ferritin', value: 62, unit: 'µg/l', refLow: 30, refHigh: 400, ...stempel, ...extra })
const lauf = (extra: Lose): Lose => ({ id: 'a1', source: 'garmin', startedAt: AT, day: TAG, hour: 10, sport: 'run', distanceM: 10_000, movingS: 3000, ...extra })

/** Je Falle: Bereich, kaputter Eintrag, Stelle, etwas, das bleiben muss. */
const FALLEN: [string, Lose, string, Lose][] = [
  ['diary', tagebuch({ steps: 2_000_000 }), 'steps', { note: 'Beine schwer', energy: 4 }],
  ['diary', tagebuch({ weightKg: 825 }), 'weightKg', { note: 'Beine schwer' }],
  ['diary', tagebuch({ sleepHours: 75 }), 'sleepHours', { note: 'Beine schwer' }],
  ['diary', tagebuch({ sessions: [einheit({ carbsG: 6000 })] }), 'sessions.0.carbsG', { note: 'Beine schwer' }],
  ['diary', tagebuch({ sessions: [einheit({ fluidMl: 75_000 })] }), 'sessions.0.fluidMl', { note: 'Beine schwer' }],
  ['diary', tagebuch({ sessions: [einheit({ massBeforeKg: 705 })] }), 'sessions.0.massBeforeKg', { note: 'Beine schwer' }],
  ['diary', tagebuch({ sessions: [einheit({ massAfterKg: 698 })] }), 'sessions.0.massAfterKg', { note: 'Beine schwer' }],
  ['peakWeeks', woche({ weightKg: 815 }), 'days.0.weightKg', { name: 'Pokal' }],
  ['peakWeeks', woche({ posingMin: 12.5 }), 'days.0.posingMin', { name: 'Pokal' }],
  ['health.labs', labor({ refLow: -3 }), 'refLow', { value: 62, refHigh: 400 }],
  ['health.labs', labor({ refHigh: 4_000_000 }), 'refHigh', { value: 62, refLow: 30 }],
  ['activities', lauf({ elevM: 85_000 }), 'elevM', { distanceM: 10_000 }],
  ['activities', lauf({ calories: 720_000 }), 'calories', { distanceM: 10_000 }],
  ['activities', lauf({ cadence: 860 }), 'cadence', { distanceM: 10_000 }],
]
const mit = (s: StoredData, kind: string, entry: Lose): Lose => {
  const d = klon(s) as Lose
  const a = d.athletes[0]
  if (kind === 'health.labs') a.health = { ...a.health, labs: [entry] }
  else a[kind] = [entry]
  return d
}
const liste = (a: Lose, kind: string): Lose[] => (kind === 'health.labs' ? a.health.labs : a[kind])
const an = (x: unknown, stelle: string) => stelle.split('.').reduce<unknown>((v, k) => (v as Lose)?.[k], x)

for (const [kind, kaputt, stelle, bleibt] of FALLEN) {
  test(`Lesen: ${kind} ${stelle} ausserhalb der Grenzen kostet nur diese Angabe`, () => {
    const leer = { ...emptyData(), athletes: [emptyAthlete()] } as StoredData
    const { data, report } = parseStoredData(mit(leer, kind, kaputt))
    expect(report.rejected).toEqual([])
    const [eintrag, ...rest] = liste(data!.athletes[0] as Lose, kind)
    expect(rest).toEqual([])
    expect(eintrag).toMatchObject({ id: kaputt.id, ...bleibt })
    expect(an(eintrag, stelle)).toBeNull()
    if (kind === 'peakWeeks') expect(eintrag.days[1].weightKg, 'der andere Tag').toBe(80)
    expect(report.repaired.map((r) => [r.kind, r.removed])).toEqual([[kind, [stelle]]])
    expect(an(report.repaired[0].raw, stelle), 'Rohwert bleibt vermerkt').toBe(an(kaputt, stelle))
  })
}

test('Lesen: ist auch ein Pflichtwert falsch, wird nichts halb übernommen', () => {
  const leer = { ...emptyData(), athletes: [emptyAthlete()] } as StoredData
  for (const [kind, entry] of [['health.labs', labor({ refLow: -3, value: -1 })], ['diary', tagebuch({ steps: 2_000_000, sessions: [einheit({ durationMin: 9000 })] })]] as const) {
    const { data, report } = parseStoredData(mit(leer, kind, entry))
    expect(liste(data!.athletes[0] as Lose, kind), kind).toEqual([])
    expect(report.repaired, kind).toEqual([])
    expect(report.rejected.length, kind).toBeGreaterThan(0)
  }
})

test('Einlesen: unmögliche Höhenmeter, Kalorien und Kadenz fallen weg, der Lauf bleibt', () => {
  const r = parseActivityExport(
    ['Aktivitätstyp;Datum;Titel;Distanz;Kalorien;Zeit;Ø Herzfrequenz;Max. Herzfrequenz;Gesamtanstieg;Ø Schrittfrequenz (Laufen)', 'Laufen;2026-09-27 08:02:11;Dauerlauf;10,50;720000;00:48:12;148;171;85000;860'].join('\n'),
    'Europe/Berlin',
  )!
  expect(r.activities).toHaveLength(1)
  expect(r.activities[0]).toMatchObject({ distanceM: 10_500, avgHr: 148, elevM: null, calories: null, cadence: null })
})

// --- Zurückholen --------------------------------------------------------------
const lies = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const neuLaden = async (page: Page) => {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
}
const abgewiesen = (person: string, kind: string, raw: Lose, stelle: string): Lose => ({ kind, id: `${person}/${raw.id}`, raw, reason: `${stelle}: Too big`, savedAt: FRUEHER, schemaVersion: 52 })
async function mitQuarantaene(page: Page, store: StoredData, held: Lose[]) {
  await openStore(page, store)
  await page.locator('h1').first().waitFor()
  await page.evaluate(([k, h]) => localStorage.setItem(k as string, JSON.stringify(h)), [Q, held] as const)
  await neuLaden(page)
}
function leererBestand(consent: 'gilt' | 'widerrufen' | 'neu erteilt') {
  const s = klon(trainerDemo())
  const a = s.athletes.at(-1)!
  Object.assign(a, { diary: [], peakWeeks: [], activities: [] })
  a.health = { ...grantConsent(a.health, 'lab', consent === 'neu erteilt' ? '2099-02-01T00:00:00.000Z' : AT), labs: [] }
  if (consent === 'widerrufen') a.health = withdrawConsent(a.health, 'lab', '2026-11-01T00:00:00.000Z')
  return { s, id: a.id }
}

test('aus der Quarantäne: je Bereich kommt der Eintrag einmal zurück, die Meldung nennt Angabe und Wert', async ({ page }) => {
  const { s, id } = leererBestand('gilt')
  await mitQuarantaene(page, s, [
    abgewiesen(id, 'diary', tagebuch({ steps: 2_000_000 }), 'steps'),
    abgewiesen(id, 'peakWeeks', woche({ weightKg: 815 }), 'days.0.weightKg'),
    abgewiesen(id, 'health.labs', labor({ refHigh: 4_000_000 }), 'refHigh'),
    abgewiesen(id, 'activities', lauf({ elevM: 85_000 }), 'elevM'),
  ])
  const meldung = page.getByTestId('repaired-notice')
  await expect(meldung).toContainText('Schritte 2000000')
  await expect(meldung).toContainText('Gewicht 815')
  await expect(meldung).toContainText('Referenz bis 4000000')
  await expect(meldung).toContainText('Höhenmeter 85000')
  await neuLaden(page)
  const a = (await lies(page)).athletes.find((x) => x.id === id)! as Lose
  expect(a.diary).toMatchObject([{ id: 'd1', steps: null, energy: 4 }])
  expect(a.peakWeeks).toMatchObject([{ id: 'w1', days: [{ weightKg: null }, { weightKg: 80 }] }])
  expect(a.health.labs).toMatchObject([{ id: 'l1', value: 62, refHigh: null }])
  expect(a.activities).toMatchObject([{ id: 'a1', elevM: null, distanceM: 10_000 }])
})

test('aus der Quarantäne: ein neu angelegter Tag gilt, und nichts kommt doppelt', async ({ page }) => {
  const { s, id } = leererBestand('gilt')
  s.athletes.at(-1)!.diary = [tagebuch({ id: 'neu', note: 'neu geschrieben' })] as never
  await mitQuarantaene(page, s, [abgewiesen(id, 'diary', tagebuch({ steps: 2_000_000 }), 'steps')])
  const a = (await lies(page)).athletes.find((x) => x.id === id)!
  expect(a.diary.map((d) => [d.id, d.note])).toEqual([['neu', 'neu geschrieben']])
})

for (const consent of ['widerrufen', 'neu erteilt'] as const) {
  test(`aus der Quarantäne: Laborwerte bleiben weg, wenn die Einwilligung ${consent} ist`, async ({ page }) => {
    const { s, id } = leererBestand(consent)
    await mitQuarantaene(page, s, [abgewiesen(id, 'health.labs', labor({ refHigh: 4_000_000 }), 'refHigh')])
    const a = (await lies(page)).athletes.find((x) => x.id === id)!
    expect(a.health.labs).toEqual([])
    await expect(page.getByTestId('repaired-notice')).toHaveCount(0)
  })
}

// --- Je Erfassungsweg ----------------------------------------------------------
const testtag = (ids: string[]): Lose => ({
  id: 'tag-1', title: 'Hallentag', plannedOn: new Date().toLocaleDateString('sv'), batterySlug: null, testSlugs: ['grip_strength'], athleteIds: ids, absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0, conditions: { surface: 'Halle', temperatureC: 21, equipment: '' }, createdAt: AT, completedAt: null,
})
/** Alle Temperaturen im Bestand auf 215 setzen, wie es das alte Feld getan hat; Kennungen mit Halle zurück. */
const verderben = (page: Page) =>
  page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    for (const t of d.testDays) t.conditions.temperatureC = 215
    const out: string[] = []
    for (const a of d.athletes) for (const r of a.results) if (r.context?.temperatureC != null) { r.context.temperatureC = 215; out.push(r.id) }
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    return out
  })

for (const weg of ['Gruppe', 'Kiosk', 'Test'] as const) {
  test(`Weg ${weg}: mit 215 °C bleiben Testtag und alle Ergebnisse des Tages`, async ({ page }) => {
    const s = klon(trainerDemo())
    for (const a of s.athletes) a.results = []
    const zwei = s.athletes.slice(-2)
    s.testDays = [testtag(zwei.map((a) => a.id))] as never
    await openStore(page, s)
    if (weg === 'Gruppe') {
      await page.goto('/trainer/gruppentest?test=grip_strength&testtag=tag-1')
      for (const [i, a] of zwei.entries()) await page.getByLabel(a.name).first().fill(String(40 + i))
      await page.getByRole('button', { name: /speichern/i }).first().click()
    } else if (weg === 'Kiosk') {
      for (const [i, a] of zwei.entries()) {
        await page.goto('/trainer/kiosk?test=grip_strength&testtag=tag-1')
        await page.getByTestId(`kiosk-athlete-${a.id}`).click()
        await page.getByTestId('kiosk-input-1').fill(String(40 + i))
        await page.getByTestId('kiosk-save').click()
        await expect.poll(async () => (await lies(page)).athletes.flatMap((a) => a.results).length).toBe(i + 1)
      }
    } else {
      for (const hoehe of ['40', '41']) {
        await page.goto('/tests/countermovement_jump')
        await page.getByLabel(/Sprunghöhe/).first().fill(hoehe)
        await page.getByRole('button', { name: /Bedingungen/ }).click()
        await page.getByLabel('Temperatur (°C)').fill('21')
        await page.getByRole('button', { name: /speichern/i }).first().click()
        await expect(page.getByTestId('result-context')).toBeVisible()
      }
    }
    await expect.poll(async () => (await lies(page)).athletes.flatMap((a) => a.results).length).toBe(2)
    const vorher = (await lies(page)).athletes.flatMap((a) => a.results).map((r) => [r.id, r.values]).sort()
    const ids = await verderben(page)
    expect(ids).toHaveLength(2)
    await neuLaden(page)
    await neuLaden(page)
    const da = await lies(page)
    expect(da.testDays.map((d) => [d.id, d.conditions.temperatureC, d.conditions.surface])).toEqual([['tag-1', null, 'Halle']])
    const results = da.athletes.flatMap((a) => a.results)
    expect(results.map((r) => [r.id, r.values]).sort()).toEqual(vorher)
    expect(results.map((r) => r.context.temperatureC)).toEqual([null, null])
  })
}

// --- Am Feld -------------------------------------------------------------------
const erster = async (page: Page) => (await lies(page)).athletes[0] as Lose

test('Tagebuch: unmögliche Schritte und Verpflegung werden am Feld abgewiesen, nicht gespeichert', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].diaryFields = ['steps']
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
  })
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const schritte = page.getByLabel('Schritte', { exact: true })
  await schritte.fill('2000000')
  await schritte.blur()
  await expect(schritte).toHaveAttribute('aria-invalid', 'true')
  expect((await erster(page)).diary.every((d: Lose) => d.steps !== 2_000_000)).toBe(true)

  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await page.getByRole('radio', { name: 'Anstrengung (RPE 1–10): 7' }).click()
  const verpflegung = page.getByTestId('session-fueling')
  await verpflegung.getByRole('button').first().click()
  const kh = verpflegung.getByLabel('Kohlenhydrate in der Einheit')
  await kh.fill('6000')
  await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  await expect(kh, 'Eingabe bleibt stehen').toHaveValue('6000')
  expect((await erster(page)).diary.flatMap((d: Lose) => d.sessions)).toEqual([])

  // Zugeklappt sieht man die Meldung nicht: Speichern klappt wieder auf.
  await verpflegung.getByRole('button').first().click()
  await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  await expect(kh).toBeVisible()
  await kh.fill('60')
  await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  await expect.poll(async () => (await erster(page)).diary.flatMap((d: Lose) => d.sessions.map((x: Lose) => x.carbsG))).toEqual([60])
})

test('Wettkampfwoche: unmögliches Gewicht und halbe Posing-Minuten werden am Feld abgewiesen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate((w) => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].profile = { ...d.athletes[0].profile, birthDate: '1996-01-15', sex: 'male' }
    d.athletes[0].peakWeeks = [w]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { id: 'w1', name: 'Pokal', eventDate: '2099-01-01', days: [], note: '', ...stempel })
  await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Tag eintragen' }).click()
  const form = page.getByTestId('peak-day-form')
  const gewicht = form.getByLabel('Gewicht morgens (kg)')
  const posing = form.getByLabel('Posing (Minuten)')
  await gewicht.fill('815')
  await posing.fill('12,5')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(gewicht).toHaveValue('815')
  expect((await erster(page)).peakWeeks[0].days).toEqual([])
  await gewicht.fill('81,5')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(posing, 'nicht still gerundet').toHaveValue('12,5')
  expect((await erster(page)).peakWeeks[0].days).toEqual([])
  await posing.fill('12')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect.poll(async () => (await erster(page)).peakWeeks[0].days.map((d: Lose) => [d.weightKg, d.posingMin])).toEqual([[81.5, 12]])
})

test('Labor: unmögliche Referenzgrenze wird am Feld abgewiesen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].profile = { ...d.athletes[0].profile, birthDate: '1996-01-15', sex: 'male' }
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await page.getByRole('button', { name: 'Befund eintragen' }).click()
  const form = page.getByTestId('lab-form')
  await form.getByLabel('Wert', { exact: true }).fill('62,5')
  const bis = form.getByLabel('Referenz bis')
  await bis.fill('4000000')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect(bis).toHaveValue('4000000')
  expect((await erster(page)).health.labs).toEqual([])
  await bis.fill('400')
  await form.getByRole('button', { name: 'Speichern' }).click()
  await expect.poll(async () => (await erster(page)).health.labs.map((l: Lose) => [l.value, l.refHigh])).toEqual([[62.5, 400]])
})
