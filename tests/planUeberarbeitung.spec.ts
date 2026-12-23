import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { daysSinceHeavy, intervalsInWeek, maxRpeInWeek, percent1Rm, planItems, repsInWeek, setsInWeek } from '../src/domain/planLoad'
import { withheldReason } from '../src/domain/withheldPlans'
import type { PlanWeek } from '../src/domain/libraryTypes'

// PLN-2: Was die zwei zurückgehaltenen Pläne versprechen, steht auch in ihren Einheiten. Gerechnet, nicht gelesen.

const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`../src/data/library/plans/${id}.json`, import.meta.url), 'utf8')) as PlanWeek[]
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const LIFTS = ['EX_STR_BAR_001_KNIEBEUGE', 'EX_STR_BAR_005_BANKDRUCKEN', 'EX_STR_BAR_003_KREUZHEBEN']

test('Powerlifting: je Wettkampfübung letzte Last ab 85 % 1RM 7–10 Tage vorher (K6)', () => {
  const weeks = weeksOf('PLN_PL_PEAK_8W')
  const wettkampf = 7 * 7 + 5
  expect(LIFTS.map((id) => daysSinceHeavy(weeks, id, 85, wettkampf))).toEqual([7, 7, 9])
})

test('Powerlifting: in Woche 7 Wiederholungen 41–60 % unter dem Mittel der Wochen 4–6 (K6)', () => {
  const weeks = weeksOf('PLN_PL_PEAK_8W')
  const cut = 1 - repsInWeek(weeks, 7, LIFTS) / mean([4, 5, 6].map((w) => repsInWeek(weeks, w, LIFTS)))
  expect(cut).toBeGreaterThanOrEqual(0.41)
  expect(cut).toBeLessThanOrEqual(0.6)
  expect(maxRpeInWeek(weeks, 7), 'Taperregel: RPE höchstens 6').toBeLessThanOrEqual(6)
  expect(JSON.stringify(weeks)).not.toMatch(/schwere Einheit Woche 6/)
})

test('HYROX: Wochen 4 und 8 rund 40 % weniger Sätze und Intervalle, nichts über RPE 6', () => {
  const weeks = weeksOf('PLN_HYROX_PERF_12W')
  const normal = mean([1, 2, 3, 5, 6, 7, 9, 10, 11].map((w) => setsInWeek(weeks, w)))
  for (const [woche, davor] of [[4, 3], [8, 7]]) {
    expect(setsInWeek(weeks, woche) / normal, `W${woche} Sätze`).toBeGreaterThanOrEqual(0.55)
    expect(setsInWeek(weeks, woche) / normal, `W${woche} Sätze`).toBeLessThanOrEqual(0.65)
    for (const unit of ['m', 'min'] as const) expect(intervalsInWeek(weeks, woche, unit) / intervalsInWeek(weeks, davor, unit), `W${woche} ${unit}`).toBeLessThanOrEqual(0.6)
    expect(maxRpeInWeek(weeks, woche), `W${woche} RPE`).toBeLessThanOrEqual(6)
  }
})

test('HYROX: Woche 12 Erhaltung mit Priming 48 h vor dem Test; kein «polarisiert» an Schwellenarbeit', () => {
  const weeks = weeksOf('PLN_HYROX_PERF_12W')
  expect(setsInWeek(weeks, 12) / setsInWeek(weeks, 11)).toBeLessThanOrEqual(0.7)
  expect(maxRpeInWeek(weeks, 12)).toBeLessThanOrEqual(6)
  const donnerstag = planItems(weeks).filter((x) => x.day === 11 * 7 + 3).flatMap((x) => (x.item.kind === 'exercise' ? [x.item] : []))
  const priming = donnerstag.find((e) => e.exercise_id === LIFTS[0])
  expect(priming).toMatchObject({ sets: 2, rpe: 5 })
  expect(percent1Rm(priming!.intensity)).toBe(60)
  expect(JSON.stringify(weeks)).not.toMatch(/TS22|polarisiert/)
})

test('beide Pläne bleiben bis zur Fachprüfung zurückgehalten', () => {
  expect(['PLN_PL_PEAK_8W', 'PLN_HYROX_PERF_12W'].map(withheldReason)).toEqual(['peaking', 'hyroxDeload'])
})

// Gegenprüfung Wissenschaft 3 (5cef2ff5): Text und Kennzeichen sagen nicht mehr, als Einheit und Regel hergeben.
const seedIndex = () => JSON.parse(readFileSync(new URL('../src/data/library/programIndex.json', import.meta.url), 'utf8'))
const planHead = (id: string) => seedIndex().plans.find((p: { plan_id: string }) => p.plan_id === id)

test('Kennzeichen am Plan ist nie stärker als an der Regel', () => {
  const rank: Record<string, number> = { DIRECT: 3, RELATED: 2, GENERAL: 1 }
  const rules: { method_id: string; evidence_default: string }[] = seedIndex().methodRules
  for (const id of ['PLN_PL_PEAK_8W', 'PLN_HYROX_PERF_12W']) {
    for (const [method, label] of Object.entries(planHead(id).evidence as Record<string, string>)) {
      const rule = rules.find((r) => r.method_id === method)!
      expect(rank[label], `${id} ${method}`).toBeLessThanOrEqual(rank[rule.evidence_default])
    }
  }
})

test('Powerlifting: Blocktext nennt die erreichte Last, Woche 7 spricht nicht von Singles bei 2er-Sätzen', () => {
  const weeks = weeksOf('PLN_PL_PEAK_8W')
  const top = Math.max(...weeks.slice(0, 3).flatMap((w) => w.sessions.flatMap((s) => s.items.flatMap((i) => (i.kind === 'exercise' ? [percent1Rm(i.intensity) ?? 0] : [])))))
  expect(planHead('PLN_PL_PEAK_8W').blocks[0].focus).toContain(`→${String(top).replace('.', ',')} %`)
  for (const s of weeks[6].sessions) for (const i of s.items) if (i.kind === 'exercise' && i.reps !== '1') expect(i.notes, s.day).not.toContain('Singles')
})

test('HYROX: in den Entlastungswochen heisst keine Einheit «Schwelle»', () => {
  const weeks = weeksOf('PLN_HYROX_PERF_12W')
  for (const w of [4, 8, 12]) expect(weeks[w - 1].sessions.map((s) => s.name).filter((n) => /Schwelle/.test(n)), `W${w}`).toEqual([])
})
