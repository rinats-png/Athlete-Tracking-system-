import { expect, test, type Page } from '@playwright/test'
import { APP_LOCALES } from '../src/i18n/locales'
import { acuteChronic } from '../src/domain/diary'
import { loadSummary } from '../src/domain/load'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { exportData } from '../src/lib/store/localStore'
import type { StoredDiaryEntry } from '../src/lib/store/localStore'
import { resetState } from './helpers'
import { netz } from './ohneNetz'

/** Unabhängige Abnahme A23 (Ruhetag), T1 bis T8. Erwartungen aus dem Auftrag und von Hand gerechnet, nicht aus dem Code. */
const ORT = (i: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return d.toLocaleDateString('sv') }
type E = Partial<StoredDiaryEntry>
const at = '2026-01-01T08:00:00.000Z'
const eintrag = (day: string, x: E = {}) => ({ id: `d-${day}`, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: at, updatedAt: at, ...x }) as StoredDiaryEntry
const einheit = (durationMin: number, rpe: number | null, id = 's') => ({ id, kind: 'strength', durationMin, rpe, note: '' }) as never

async function lade(page: Page, diary: StoredDiaryEntry[], { locale = 'de', theme = 'light', role = 'solo', extra = {} as object } = {}) {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: at, sex: 'male', birthDate: '1996-01-01' })
  Object.assign(d.athletes[0], { diary, name: 'Beispiel Person' }, extra)
  if (role === 'coach') { d.role = 'coach'; d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'zweite', name: 'Zweite Person', isSelf: false } as never) }
  await page.evaluate(([x, l, th]) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string); localStorage.setItem('kydon.theme', th as string) }, [d, locale, theme] as const)
}
const tagebuch = (page: Page) => page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kydon.data.v1')!); return s.athletes[0].diary as { day: string; restDay?: boolean; sessions: unknown[] }[] })
const NAME = { de: 'Ruhetag', en: 'Rest day', fr: 'Jour de repos', es: 'Día de descanso', nl: 'Rustdag', da: 'Hviledag', sv: 'Vilodag', nb: 'Hviledag' } as Record<string, string>

for (const locale of APP_LOCALES)
  test(`T1, T8 (${locale}): ein Tipp mit der Tastatur setzt, einer nimmt zurück; Zustand als Text; 320 px, hell und dunkel`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 320, height: 700 })
    for (const theme of ['light', 'dark']) {
      await lade(page, [], { locale, theme })
      await page.goto('/tagebuch', { waitUntil: 'load' })
      const zustand = page.getByTestId('day-state')
      const offen = await zustand.innerText()
      const setzen = page.getByRole('button', { name: NAME[locale], exact: true })
      expect((await setzen.boundingBox())!.height).toBeGreaterThanOrEqual(43.5)
      await setzen.focus()
      await page.keyboard.press('Enter')
      await expect(zustand).not.toHaveText(offen)
      const ruhe = await zustand.innerText()
      expect((await tagebuch(page)).map((e) => [e.day, e.restDay])).toEqual([[ORT(0), true]])
      // Der Fokus bleibt auf der Taste, der zweite Druck nimmt zurück.
      await page.keyboard.press('Space')
      await expect(zustand).toHaveText(offen)
      expect((await tagebuch(page)).filter((e) => e.restDay)).toEqual([])
      expect(await zustand.getAttribute('role')).toBe('status')
      expect(ruhe).toContain('0')
      expect(offen + ruhe).not.toMatch(/diary\.|\{\{|!/)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    }
  })

test('T3: Woche von Hand gerechnet; Ruhetag ist 0, ein fehlender Tag oder eine Einheit ohne RPE sperrt', () => {
  // 7 Tage: 300, 0, 480, 0, 200, 0, 0 → Summe 980, Mittel 140, Streuung (durch 7) = Wurzel(sum(x²)/7 − 140²).
  const lasten = [[60, 5], null, [80, 6], null, [50, 4], null, null] as const
  const woche = (ab: number) => lasten.map((l, i) => eintrag(ORT(ab + i), l ? { sessions: [einheit(l[0], l[1])] } : { restDay: true }))
  const alles = [0, 7, 14, 21, 28].flatMap(woche)
  const s = loadSummary(alles, ORT(0))
  const sd = Math.sqrt((300 ** 2 + 480 ** 2 + 200 ** 2) / 7 - 140 ** 2)
  expect(s.load7.value).toBe(980)
  expect(s.week).toBe(980)
  expect(s.monotony.value).toBeCloseTo(140 / sd, 2)
  // Strain aus der ungerundeten Monotonie: 980 × 0,78402 = 768. Mit der angezeigten 0,78 wären es 764;
  // die frühere Erwartung hier rechnete so und war falsch (Rundung erst am Ende).
  expect(s.strain.value).toBe(Math.round((980 * 140) / sd))
  expect(s.strain.value).toBe(768)
  expect(acuteChronic(alles, ORT(0))).toBeCloseTo(1, 10)
  // Je einen Tag ändern: Ruhetag weg, oder Einheit ohne RPE.
  for (const anders of [alles.filter((e) => e.day !== ORT(3)), alles.map((e) => (e.day === ORT(3) ? eintrag(e.day, { sleepHours: 8 }) : e)), alles.map((e) => (e.day === ORT(2) ? eintrag(e.day, { sessions: [einheit(80, null)] }) : e))]) {
    const x = loadSummary(anders, ORT(0))
    expect([x.week, x.monotony.value, x.strain.value, x.weeklyChangePct.value, acuteChronic(anders, ORT(0))]).toEqual([null, null, null, null, null])
  }
})

test('RT-3: Wer die Anzeige nachrechnet, erfährt, warum Strain nicht Wochenlast × gezeigte Monotonie ist', async ({ page }) => {
  test.fail(true, 'Mangel RT-3 (gering): «Strain = Wochenlast × Monotonie» steht da, 980 × 0,78 ergibt aber 764 und nicht 768; dass ungerundet gerechnet wird, steht nirgends')
  const lasten = [[60, 5], null, [80, 6], null, [50, 4], null, null] as const
  await lade(page, [0, 7, 14, 21, 28].flatMap((ab) => lasten.map((l, i) => eintrag(ORT(ab + i), l ? { sessions: [einheit(l[0], l[1], `s${ab + i}`)] } : { restDay: true }))))
  await page.goto('/belastung', { waitUntil: 'load' })
  for (const d of await page.locator('main details').all()) await d.evaluate((e) => { (e as HTMLDetailsElement).open = true })
  await expect(page.locator('main')).toContainText('0,78')
  await expect(page.locator('main')).toContainText('768')
  await expect(page.locator('main')).toContainText(/ungerundet/i, { timeout: 3000 })
})

test('T3: eine Woche nur mit Einheiten ohne RPE heisst auf /belastung nicht «0 AU»', async ({ page }) => {
  await lade(page, [0, 1, 2, 3, 4, 5, 6].map((i) => eintrag(ORT(i), { sessions: [einheit(60, null, `s${i}`)] })))
  await page.goto('/belastung', { waitUntil: 'load' })
  await expect(page.locator('main')).toContainText('AU')
  const s = await page.locator('main').innerText()
  expect(s).not.toMatch(/(^|\n)0\s*AU/)
})

test('T2: Ruhetag, nichts dokumentiert und Einheit ohne RPE bleiben im Tagebuch, in der Woche und beim Trainer verschieden', async ({ page }) => {
  const d = [eintrag(ORT(1), { restDay: true }), eintrag(ORT(2), { sleepHours: 7 }), eintrag(ORT(3), { sessions: [einheit(60, null)] }), eintrag(ORT(4), { sessions: [einheit(60, 5)] })]
  await lade(page, d)
  await page.goto('/tagebuch', { waitUntil: 'load' })
  const lies = async () => (await page.getByTestId('day-state').count()) ? page.getByTestId('day-state').innerText() : 'Einheit in der Liste'
  const vortag = page.getByRole('button', { name: 'Vortag' })
  const gelesen: string[] = []
  for (let i = 0; i < 4; i++) { await vortag.click(); await page.waitForTimeout(150); gelesen.push(await lies()) }
  expect(gelesen).toEqual(['Ruhetag – zählt als 0.', 'Noch nichts zum Training dokumentiert – zählt nicht als 0.', 'Einheit in der Liste', 'Einheit in der Liste'])
  await lade(page, d, { role: 'coach' })
  await page.goto('/trainer/wochenbericht', { waitUntil: 'load' })
  await expect(page.getByTestId('weekly-report')).toContainText('Training 2, Ruhetag 1, nichts dokumentiert 4')
})

const LAUF = (tag: string) => ({ id: 'lauf', source: 'gpx', day: tag, hour: 8, startedAt: new Date(`${tag}T08:00:00`).toISOString(), sport: 'run', name: 'Lauf', distanceM: 5000, movingS: 1800 })
const TRAINING = (tag: string) => ({ id: 'w', day: tag, title: 'Kraft', exercises: [], createdAt: at, updatedAt: at })
for (const [art, extra] of [['importierter Lauf', { activities: [LAUF(ORT(1))] }], ['erfasstes Training', { workouts: [TRAINING(ORT(1))] }]] as const)
  test(`T4: ${art} hebt den Ruhetag am Bildschirm auf und lässt die Last unbekannt`, async ({ page }) => {
    await lade(page, [eintrag(ORT(1), { restDay: true })], { extra })
    await page.goto('/tagebuch', { waitUntil: 'load' })
    // Der Bestand hat den Eintrag behalten (Schema hat nichts verworfen).
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0][k].length, Object.keys(extra)[0])).toBe(1)
    await page.getByRole('button', { name: 'Vortag' }).click()
    await expect(page.getByTestId('day-state')).toContainText('Ruhetag aufgehoben')
    await page.getByRole('button', { name: 'Ruhetag zurücknehmen' }).click()
    await expect(page.getByTestId('day-state')).toHaveText('Training ohne Einheit im Tagebuch erfasst – Belastung unbekannt.')
    await expect(page.getByRole('button', { name: 'Ruhetag', exact: true })).toHaveCount(0)
  })

test('T4: eine nachgetragene Einheit hebt den Ruhetag sichtbar auf, die Erklärung bleibt', async ({ page }) => {
  await lade(page, [eintrag(ORT(0), { restDay: true })])
  await page.goto('/tagebuch', { waitUntil: 'load' })
  await expect(page.getByTestId('day-state')).toHaveText('Ruhetag – zählt als 0.')
  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await page.getByRole('radio', { name: /: 5$/ }).last().click()
  await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  await expect(page.getByTestId('day-state')).toContainText('Ruhetag aufgehoben')
  expect((await tagebuch(page))[0]).toMatchObject({ restDay: true })
})

test('T2: die Ausgabe des Bestands trägt den Ruhetag und nur ihn', async () => {
  const d = emptyData()
  d.athletes[0].diary = [eintrag(ORT(1), { restDay: true }), eintrag(ORT(2), { sleepHours: 7 })]
  const aus = parseStoredData(JSON.parse(exportData(d, 'pruefung')).data).data!.athletes[0].diary
  expect(aus.map((e) => e.restDay ?? null)).toEqual([true, null])
})

for (const zone of ['America/Los_Angeles', 'Asia/Tokyo', 'Europe/Berlin'])
  test.describe(zone, () => {
    test.use({ timezoneId: zone })
    test(`T7: der Ruhetag gilt für den Kalendertag vor Ort, 23:59 und 00:01, auch bei Zeitumstellung (${zone})`, async ({ page }) => {
      // Europa stellt am 25.10.2026 um, die USA am 1.11.2026.
      for (const tag of ['2026-10-25', '2026-11-01', '2026-12-31']) for (const [uhr, soll] of [['23:59', tag], ['00:01', tag]]) {
        const ms = await page.evaluate((x) => new Date(x).getTime(), `${tag}T${uhr}:00`)
        await page.clock.setFixedTime(ms)
        await lade(page, [])
        await page.goto('/tagebuch', { waitUntil: 'load' })
        await page.getByRole('button', { name: 'Ruhetag', exact: true }).click()
        await expect(page.getByTestId('day-state')).toHaveText('Ruhetag – zählt als 0.')
        expect((await tagebuch(page)).map((e) => e.day), `${tag} ${uhr}`).toEqual([soll])
      }
    })
  })

test('T1: ohne Netz setzen, neu laden, noch da', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await lade(page, [])
  await page.goto('/tagebuch', { waitUntil: 'load' })
  await page.reload()
  await expect(page.getByTestId('day-state')).toBeVisible()
  await netz(context, false)
  await page.getByRole('button', { name: 'Ruhetag', exact: true }).click()
  await page.reload()
  await expect(page.getByTestId('day-state')).toHaveText('Ruhetag – zählt als 0.')
  await netz(context, true)
})

test('T5: ein alter Bestand erhält beim Öffnen kein Kennzeichen und bleibt Tag für Tag gleich', async ({ page }) => {
  const alt = [eintrag(ORT(1), { sleepHours: 7 }), eintrag(ORT(2), { note: 'frei' }), eintrag(ORT(3), { sessions: [einheit(60, 5)] })]
  await lade(page, alt)
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kydon.data.v1')!); s.version = 53; localStorage.setItem('kydon.data.v1', JSON.stringify(s)) })
  for (const pfad of ['/', '/tagebuch', '/belastung', '/woche']) await page.goto(pfad, { waitUntil: 'load' })
  const nachher = await tagebuch(page)
  expect(nachher.map((e) => e.day).sort()).toEqual(alt.map((e) => e.day).sort())
  expect(nachher.filter((e) => e.restDay != null)).toEqual([])
})
