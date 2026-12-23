/**
 * Was kostet die Regel «bestätigt erst nach zwei Messungen in Folge»?
 * Acht Messungen ohne Veränderung, dann eine bleibende Verbesserung um 0, 0,5, 1
 * oder 2 Schwankungsbreiten. Alle Urteile aus `judgeAgainst` der App.
 *
 *   npx esbuild scripts/bestaetigungSim.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/b.mjs && RUNS=20000 node /tmp/b.mjs
 */
import { judgeAgainst, ownScatter } from '../src/domain/change'
import { studentT975 } from '../src/domain/studentT'
import type { StoredResult } from '../src/lib/store/localStore'

const RUNS = Number(process.env.RUNS ?? 20_000)
const LEVEL = 100_000
const SD = 0.03 * LEVEL
const BEFORE = 8
const AFTER = 6
let state = 77
const uniform = () => {
  state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
const measured = (score: number, k: number): StoredResult =>
  ({
    id: `r${k}`, testSlug: 'cooper_12min', performedAt: new Date(Date.UTC(2026, 0, 5) + k * 30 * 86_400_000).toISOString(), values: {}, metrics: {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: '2026-01-01T10:00:00.000Z',
  }) as StoredResult
const pc = (x: number) => `${((100 * x) / RUNS).toFixed(1).replace('.', ',')}`
const direction = (all: StoredResult[], r: StoredResult, base: StoredResult[]) => {
  const { verdict } = judgeAgainst(all, r, base)
  return verdict === 'better' ? 1 : verdict === 'worse' ? -1 : 0
}
/** a: heutige Regel. b: beide gegen die vier vor der ersten. c: jede gegen ihre eigenen vier davor.
 * d: die erste über der Grenze, dann das Mittel beider gegen dieselben vier davor (Grenze t · s · √(1/2 + 1/4)). */
for (const shift of [0, 0.5, 1, 2]) {
  const seen = { a: Array(AFTER).fill(0), b: Array(AFTER).fill(0), c: Array(AFTER).fill(0), d: Array(AFTER).fill(0) } as Record<string, number[]>
  const wrong = { a: 0, b: 0, d: 0 }
  for (let i = 0; i < RUNS; i++) {
    const s = Array.from({ length: BEFORE + AFTER }, (_, k) => measured(LEVEL + SD * (gauss() + (k >= BEFORE ? shift : 0)), k))
    const first: Record<string, number> = { a: AFTER, b: AFTER, c: AFTER, d: AFTER }
    const bad = { a: false, b: false, d: false }
    for (let k = BEFORE; k < s.length; k++) {
      const all = s.slice(0, k + 1)
      const own = direction(all, s[k], s.slice(k - 4, k))
      const j = k - BEFORE
      if (own === 1) first.a = Math.min(first.a, j)
      if (own === -1) bad.a = true
      if (j === 0) continue
      const until = s.slice(0, k)
      const prev = direction(until, s[k - 1], s.slice(k - 5, k - 1))
      const same = direction(all, s[k], s.slice(k - 5, k - 1))
      if (prev === 1 && same === 1) first.b = Math.min(first.b, j)
      if (prev === -1 && same === -1) bad.b = true
      const v = all.map((r) => r.score as number)
      const four = v.slice(k - 5, k - 1)
      // Streuung nur aus der Zeit vor der ersten Meldung: Der Sprung selbst gehört nicht hinein.
      const scatter = ownScatter(v.slice(0, k - 1))!
      const gap = (v[k] + v[k - 1]) / 2 - four.reduce((a, b) => a + b, 0) / 4
      const both = Math.abs(gap) > studentT975(scatter.df) * scatter.sd * Math.sqrt(1 / 2 + 1 / 4) ? Math.sign(gap) : 0
      if (prev === 1 && both === 1) first.d = Math.min(first.d, j)
      if (prev === -1 && both === -1) bad.d = true
      if (prev === 1 && own === 1) first.c = Math.min(first.c, j)
    }
    for (const key of ['a', 'b', 'c', 'd']) for (let j = first[key]; j < AFTER; j++) seen[key][j]++
    if (bad.a) wrong.a++
    if (bad.b) wrong.b++
    if (bad.d) wrong.d++
  }
  console.log(`\nVeränderung ${shift} Schwankungsbreiten; erkannt spätestens bei Messung 1 … ${AFTER} danach, %`)
  console.log(`  erste Meldung (heute)              ${seen.a.map(pc).join(' | ')}   falsche Richtung ${pc(wrong.a)}`)
  console.log(`  bestätigt, gleiche vier davor       ${seen.b.map(pc).join(' | ')}   falsche Richtung ${pc(wrong.b)}`)
  console.log(`  bestätigt, je eigene vier davor     ${seen.c.map(pc).join(' | ')}`)
  console.log(`  bestätigt, Mittel beider gegen vier ${seen.d.map(pc).join(' | ')}   falsche Richtung ${pc(wrong.d)}`)
}
