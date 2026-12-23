import { expect, test } from '@playwright/test'
import { testTrend } from '../src/domain/analytics'
import { effectReport } from '../src/domain/cockpit'
import { bestOfZ975 } from '../src/domain/studentT'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Nachtrag zu «Veränderungen gegen den Zufall» (docs/sprint/ENTWICKLUNG-BEHEBUNG.md):
 * S-1 (Linie im Diagramm), S-2 (Cockpit ohne Schwankung davor), S-6 (Tempoverlust der Hantel).
 */
function random(seed: number) {
  let s = seed
  const u = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
}

test('S-6 Tempoverlust gegen die schnellste: gleiches Tempo meldet auch bei vielen Wiederholungen höchstens 4 %, nicht 17 %', () => {
  // Einseitiger Dunnett-Vergleich, 97,5 %, unabhängig in Python integriert.
  for (const [n, z] of [[2, 1.96], [3, 2.2121], [5, 2.4418], [8, 2.613], [12, 2.7432]]) expect(bestOfZ975(n)).toBeCloseTo(z, 3)
  const N = 40_000
  for (const n of [2, 3, 5, 8, 12]) {
    const g = random(n * 101)
    let fixed = 0
    let wide = 0
    for (let i = 0; i < N; i++) {
      const v = Array.from({ length: n }, () => 1 + 0.03 * g())
      const best = Math.max(...v)
      const last = v[n - 1]
      const unit = Math.hypot(0.03, 0.03) * (last / best)
      const loss = 1 - last / best
      if (loss > 1.96 * unit) fixed++
      if (loss > bestOfZ975(n) * unit) wide++
    }
    if (process.env.ZAHLEN) console.log(n, 'fest', fixed / N, 'neu', wide / N)
    // Etwas über 2,5 %, weil das Band am Verhältnis zur (zu hohen) schnellsten hängt.
    expect(wide / N, `${n} Wiederholungen`).toBeLessThan(0.04)
    expect(wide / N, `${n} Wiederholungen`).toBeGreaterThan(0.02)
    // Der alte Faktor meldet mit jeder Wiederholung öfter.
    if (n >= 5) expect(fixed / N).toBeGreaterThan(0.07)
  }
})

test('S-2 Wirkung: davor immer derselbe Wert ergibt kein Urteil', () => {
  for (const after of [[7, 7.1], [9, 9], [7, 7]]) {
    const r = effectReport([7, 7, 7, 7], after)
    expect(r.verdict).toBe('no_scatter')
    expect(r.detectablePercent).toBeNull()
  }
  // Rundungsreste sind keine Schwankung.
  expect(effectReport([0.1 + 0.2, 0.3, 0.3, 0.1 + 0.2, 0.3], [0.31, 0.31]).verdict).toBe('no_scatter')
  // Mit Schwankung davor wird weiter geurteilt.
  expect(effectReport([7, 7.4, 6.8, 7.2, 7.1, 6.9], [10, 10.2]).verdict).toBe('above_noise_up')
})

test('S-1 Linie im Diagramm: dieselbe Gerade wie das Urteil, eine Messung je Tag', () => {
  const at = (day: number, hour: number) => new Date(2026, 0, 1 + day, hour).toISOString()
  const r = (day: number, hour: number, score: number) =>
    ({ id: `${day}-${hour}`, testSlug: 'standing_broad_jump', performedAt: at(day, hour), createdAt: at(day, hour), values: {}, metrics: {}, score, attempts: [], context: null, protocol: null }) as unknown as StoredResult
  // Am zweiten Tag drei Messungen, die ersten beiden weit daneben: es zählt nur die letzte.
  const trend = testTrend([r(0, 9, 200), r(10, 9, 260), r(10, 10, 260), r(10, 11, 202), r(20, 9, 204), r(50, 9, 210)], 'standing_broad_jump')
  expect(trend.points).toBe(4)
  expect(trend.line).toHaveLength(4)
  const [first, last] = [trend.line![0], trend.line!.at(-1)!]
  expect(last.value - first.value).toBeCloseTo(trend.changeOverSpan!, 9)
  expect(first.value).toBeCloseTo(200, 0)
  expect(testTrend([r(0, 9, 200), r(10, 9, 202)], 'standing_broad_jump').line).toBeNull()
})
