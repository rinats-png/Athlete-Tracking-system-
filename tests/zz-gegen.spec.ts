import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { CLOCK_FORMATS, NAMED_PRESETS } from '../src/data/clockFormats'
import { clockStartBlock, type GuardFacts } from '../src/domain/clockGuard'
import { methodSelectable } from '../src/domain/methodClass'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { erwachsen, openGuest, uhrBestaetigen } from './helpers'

/**
 * Uhrvorlagen 17 und 20: Hinweis und Startsperre (Betreiberentscheidung 09, Nr. 13;
 * Bedingungen A1 bis D3 und T1 bis T9 in docs/training/SICHERHEITSPRUEFUNG-17-20.md).
 */
const GUARDED = ['steady_60_60', 'sprints_30m']
/** Wörtlich die Menge, die der Betreiber geöffnet hat. */
const RELEASED = ['steady_60_60', 'sprints_30m']
const LANGS = ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']
const ACTIVE = 'kydon.workout.active.v1'
const FORMATS = [...NAMED_PRESETS, ...CLOCK_FORMATS]

const day = (off: number) => {
  const d = new Date()
  d.setDate(d.getDate() + off)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const born = (years: number, off = 0) => {
  const [y, rest] = [Number(day(off).slice(0, 4)), day(off).slice(4)]
  return `${y - years}${rest === '-02-29' ? '-03-01' : rest}`
}
function ownPlan() {
  const now = `${day(-40)}T08:00:00.000Z`
  const r = addOwnSession(createOwnBlock({ id: 'b1', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 8, startDay: day(-40), now }), { id: 's1', day: 1, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  return r.block
}
const consent = (page: Page) => page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
const reported = (page: Page, daysAgo: number, pending = false) => page.evaluate(([d, open, own]) => {
  const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
  const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
  if (open) {
    localStorage.setItem('kydon.workout.reports.v1', JSON.stringify([{ id: 'r1', athleteId: a.id, owner: null, sessionId: 's1', blockId: null, slot: d, day: d, title: 'Krafttag', pain: true, feedback: null, minutes: 10, sets: [], swaps: [], workoutId: null, ask: true }]))
    return
  }
  a.trainingBlocks = [{ ...own, completions: [{ sessionId: own.sessions[0].id, day: d, durationMin: 30, rpe: 5, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: true, planDay: d, sets: [], swaps: [] }] }]
  localStorage.setItem('kydon.data.v1', JSON.stringify(s))
}, [day(-daysAgo), pending, ownPlan()] as const)
const open = (page: Page, id: string, more = '') => page.goto(`/plan/uhr?format=${id}${more}`, { waitUntil: 'domcontentloaded' })
const block = (page: Page) => page.getByTestId('clock-guard-block')
const running = (page: Page) => page.evaluate((k) => localStorage.getItem(k), ACTIVE)

/** Laufende eigene Einheit von heute (Krafttag, daneben Radtag), Haken «Beschwerden» noch nicht gespeichert. */
const heute = async (page: Page) => {
  await openGuest(page)
  await erwachsen(page)
  await consent(page)
  const own = ownPlan()
  const s0 = { ...own.sessions[0], day: new Date().getDay() || 7 }
  await page.evaluate((b) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId).trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, { ...own, sessions: [s0, { ...s0, id: 's2', title: 'Radtag' }] })
  await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
  await expect(page.getByTestId('player-pain')).toBeVisible()
}
const haken = (page: Page) => page.evaluate((k) => {
  const w = JSON.parse(localStorage.getItem(k) ?? 'null')
  const d = (w?.parent ?? w)?.data
  return d?.finish?.pain === true || Object.values((d?.units ?? {}) as Record<string, { finish: { pain: boolean } }>).some((u) => u.finish.pain)
}, ACTIVE)

/** Hier die laufende Einheit, im zweiten Tab die bestätigte, startbereite Uhr. */
const neutraleUhr = async (page: Page) => {
  // Das Öffnen der Einheit hat sie gestartet: den Platz frei machen, damit die Uhr zuerst läuft.
  await page.goto('/plan')
  await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
}
const uhrVerwerfen = async (page: Page) => {
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-discard').click()
  await page.getByTestId('finish-discard-confirm').click()
  await expect.poll(() => running(page)).toBeNull()
}
const einheit = async (page: Page) => {
  await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
  await expect(page.getByTestId('player-pain')).toBeVisible()
}
const wechsle = (page: Page, id: string) => page.evaluate((x) => {
  const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
  if (!s.athletes.some((a: { id: string }) => a.id === 'a-zwei')) s.athletes.push({ ...structuredClone(s.athletes[0]), id: 'a-zwei', name: 'Zweite Person', isSelf: false, trainingBlocks: [] })
  s.activeAthleteId = x || s.athletes[0].id
  localStorage.setItem('kydon.data.v1', JSON.stringify(s))
}, id)


const vorher = async (page: Page) => {
  await heute(page)
  await page.getByTestId('player-pain').check()
  await expect.poll(() => haken(page)).toBe(true)
  // Zustand der bisherigen Fassung: Haken nur im Zwischenstand, keine gemerkte Meldung. Erst weg vom Player.
  await page.goto('/plan')
  await page.evaluate(() => localStorage.removeItem('kydon.workout.reports.v1'))
}
const reports = (page: Page) => page.evaluate(() => localStorage.getItem('kydon.workout.reports.v1'))

test('G1 alter Zwischenstand mit Haken: Uhr 17 direkt geöffnet', async ({ page }) => {
  await vorher(page)
  expect(await haken(page)).toBe(true)
  await open(page, 'steady_60_60')
  await expect(block(page)).toContainText('Gesperrt')
})

test('G2 alter Zwischenstand mit Haken, verworfen ueber «Einheit ersetzen» (freier Zeitgeber)', async ({ page }) => {
  await vorher(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('workout-conflict-replace').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await uhrVerwerfen(page)
  console.log('G2 nach Verwerfen: aktiv=', await running(page), 'reports=', await reports(page))
  await open(page, 'steady_60_60')
  await expect(block(page)).toContainText('Gesperrt')
})

test('G3 neuer Haken, Einheit ersetzt und Uhr verworfen', async ({ page }) => {
  await heute(page)
  await page.getByTestId('player-pain').check()
  await page.goto('/plan/uhr')
  await page.getByTestId('workout-conflict-replace').click()
  await uhrVerwerfen(page)
  await open(page, 'steady_60_60')
  await expect(block(page)).toContainText('Gesperrt')
})

test('G4 Widerruf der Einwilligung: bekannte Beschwerden sperren weiter, «Nein» hebt nichts auf', async ({ page }) => {
  await openGuest(page)
  await erwachsen(page)
  await consent(page)
  await reported(page, 3)
  await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('kydon.sensitive.consent.v1')!); localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ ...c, state: 'withdrawn' })) })
  await open(page, 'sprints_30m')
  await expect(block(page)).toContainText('Gesperrt')
  await expect(page.getByTestId('clock-start')).toBeDisabled()
})

test('G5 ohne Einwilligung: Haken der Einheit sperrt', async ({ page }) => {
  await heute(page)
  await page.evaluate(() => localStorage.removeItem('kydon.sensitive.consent.v1'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('player-pain').check()
  await open(page, 'sprints_30m')
  await expect(block(page)).toContainText('Gesperrt')
})

test('G6 zwanzig spaetere Meldungen verdraengen den Haken nicht', async ({ page }) => {
  await heute(page)
  await page.getByTestId('player-pain').check()
  await expect.poll(() => reports(page)).not.toBeNull()
  await page.goto('/plan')
  await page.evaluate((k) => {
    localStorage.removeItem(k)
    const r = JSON.parse(localStorage.getItem('kydon.workout.reports.v1')!)
    const more = Array.from({ length: 20 }, (_, i) => ({ ...r[0], id: 'x' + i, slot: 'x' + i, pain: false, feedback: 3 }))
    localStorage.setItem('kydon.workout.reports.v1', JSON.stringify([...r, ...more]))
  }, ACTIVE)
  await open(page, 'steady_60_60')
  await expect(block(page)).toContainText('Gesperrt')
})

test('G7 schon erledigte Einheit erneut geoeffnet: Haken + «Fertig»', async ({ page }) => {
  await heute(page)
  const fertig = async () => {
    await page.getByTestId('player-rpe-5').click()
    await page.getByTestId('player-minutes').fill('30')
    await page.getByTestId('player-done').click()
    await page.waitForURL(/fertig/)
  }
  await fertig()
  await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
  await expect(page.getByTestId('player-pain')).toBeVisible()
  await page.getByTestId('player-pain').check()
  await open(page, 'steady_60_60')
  await expect(block(page)).toContainText('Gesperrt')
  await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
  await expect(page.getByTestId('player-pain')).toBeChecked()
  await fertig()
  console.log('G7 reports=', await reports(page), 'pain=', await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].trainingBlocks[0].completions.map((c: { pain: boolean }) => c.pain))))
  await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
  await open(page, 'steady_60_60')
  await expect(block(page)).toContainText('Gesperrt')
})
