/**
 * Unabhängige Prüfung der persönlichen Entwicklung: Wie oft meldet die App ohne
 * jede wirkliche Veränderung «besser» oder «schlechter»? Bericht:
 * docs/sprint/ENTWICKLUNG-PRUEFUNG.md. Alle Urteile kommen aus den Funktionen
 * der App, hier entstehen nur die Messreihen.
 *
 *   npx esbuild scripts/entwicklungPruefung.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/ep.mjs && RUNS=20000 node /tmp/ep.mjs
 *
 * Annahmen: gleichbleibende Leistung, Tagesstreuung 3 %, wo nichts anderes
 * steht unabhängig und normalverteilt. Echte Reihen weichen davon ab.
 */
import { changeReport, detectionLimit, judgeAgainst, judgeDifference, ownScatter } from '../src/domain/change'
import { baselineComparisons, testTrend } from '../src/domain/analytics'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { largestRegression } from '../src/domain/flags'
import { trendCounts } from '../src/domain/coach'
import { effectReport } from '../src/domain/cockpit'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { projectForm } from '../src/domain/formProjection'
import { comparableKey, motionTrend, type MotionPoint } from '../src/domain/motionRecord'
import type { StoredResult } from '../src/lib/store/localStore'

const RUNS = Number(process.env.RUNS ?? 20_000)
/** Wahre Leistung und Tagesstreuung (3 %); gross gewählt, damit der Ableseschritt keine Rolle spielt. */
const LEVEL = 100_000
const SD = 0.03 * LEVEL
const DAY = 86_400_000
const T0 = Date.UTC(2026, 0, 5, 12)
const SLUG = 'cooper_12min'

let state = 23122026
const uniform = () => {
  state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())

let serial = 0
const measured = (score: number, day: number, slug = SLUG, more: Partial<StoredResult> = {}): StoredResult =>
  ({
    id: `r${serial++}`, testSlug: slug, performedAt: new Date(T0 + day * DAY).toISOString(), values: {}, metrics: {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: '2026-01-01T10:00:00.000Z', ...more,
  }) as StoredResult
type Noise = (n: number) => number[]
const normal: Noise = (n) => Array.from({ length: n }, () => LEVEL + SD * gauss())
/** Aufeinanderfolgende Messungen hängen zusammen (Tagesform, Trainingsphase), gleiche Gesamtstreuung. */
const linked = (rho: number): Noise => (n) => {
  let e = gauss()
  return Array.from({ length: n }, (_, i) => LEVEL + SD * (e = i ? rho * e + Math.sqrt(1 - rho * rho) * gauss() : e))
}
/** Schwere Ränder: t-Verteilung mit 3 Freiheitsgraden. */
const heavy: Noise = (n) => Array.from({ length: n }, () => LEVEL + (SD * gauss()) / Math.sqrt((gauss() ** 2 + gauss() ** 2 + gauss() ** 2) / 3) / Math.sqrt(3))
const seriesOf = (v: number[], gap = 30) => v.map((x, i) => measured(x, i * gap))
const p = (hits: number, of = RUNS) => `${((100 * hits) / of).toFixed(1).replace('.', ',')}`
const loud = (v: string | null) => v === 'better' || v === 'worse'
const moved = (l: string) => l === 'improving' || l === 'declining'
const row = (name: string, cells: (string | number)[]) => console.log(`${name.padEnd(64)} ${cells.join(' | ')}`)

/** Anteil lauter Urteile über die letzte Messung: Mittel der vier, Ausgangswert, Trend, irgendeines der vier. */
function single(noise: Noise, n: number, runs = RUNS) {
  const c = [0, 0, 0, 0, 0]
  for (let i = 0; i < runs; i++) {
    const s = seriesOf(noise(n))
    const a = assessPerformance(s, s[n - 1])
    const by = (k: string) => loud(a.comparisons.find((x) => x.key === k)!.verdict)
    const v = [by('average'), by('previous'), by('baseline'), by('longterm')]
    v.forEach((x, k) => { if (x) c[k]++ })
    if (v.some(Boolean)) c[4]++
  }
  return c.map((x) => p(x, runs))
}
console.log('\n1. EIN URTEIL ohne Veränderung, %: Mittel | letzte | erste | Trend | mindestens eines der vier')
for (const n of [5, 6, 8, 12, 20]) row(`normalverteilt, ${n} Messungen`, single(normal, n))
for (const rho of [0.3, 0.6]) for (const n of [5, 8, 20]) row(`zusammenhängend ${rho}, ${n} Messungen`, single(linked(rho), n))
for (const n of [5, 8, 20]) row(`schwere Ränder, ${n} Messungen`, single(heavy, n))

console.log('\n2. ÜBER EINE GANZE REIHE: mindestens einmal «besser/schlechter» am Ergebnis | am Trendwort | zwei Messungen in Folge gegen dieselben vier davor | zufällige Bestleistungen je Reihe')
for (const n of [8, 12, 20, 40]) {
  const runs = Math.ceil(RUNS / 4)
  let any = 0, trend = 0, best = 0, twice = 0
  for (let i = 0; i < runs; i++) {
    const s = seriesOf(normal(n))
    let a = false, t = false, two = false, top = s[0].score as number
    for (let k = 1; k < n; k++) {
      if ((s[k].score as number) > top) { best++; top = s[k].score as number }
      if (k < 4) continue
      const seen = s.slice(0, k + 1)
      if (loud(changeReport(seen, s[k]).verdict)) a = true
      if (moved(testTrend(seen, SLUG).label)) t = true
      if (k >= 5) {
        const base = s.slice(k - 5, k - 1)
        const pair = [s[k - 1], s[k]].map((r) => judgeAgainst(seen, r, base).verdict)
        if (loud(pair[0]) && pair[0] === pair[1]) two = true
      }
    }
    if (a) any++
    if (t) trend++
    if (two) twice++
  }
  row(`${n} Messungen`, [p(any, runs), p(trend, runs), p(twice, runs), (best / runs).toFixed(2)])
}

console.log('\n3. VIELE TESTS: grösster Rückgang im Bestand (largestRegression) | mindestens eine belegte Änderung erste/letzte (Profil, Jahr, Trainer) | nur jüngste Messung je Test schlechter | mindestens ein Test in der Trainerliste besser oder schlechter')
const slugs = TEST_CATALOG.filter((x) => x.direction === 'higher_is_better' && (x.deviceBound ?? 'none') === 'none').slice(0, 10).map((x) => x.slug)
for (const [tests, n] of [[1, 8], [5, 8], [10, 8], [10, 12]]) {
  const runs = Math.ceil(RUNS / 20)
  let reg = 0, base = 0, last = 0, overall = 0
  for (let i = 0; i < runs; i++) {
    const all = slugs.slice(0, tests).flatMap((slug) => normal(n).map((x, k) => measured(x, k * 30, slug)))
    if (largestRegression(all)) reg++
    if (slugs.slice(0, tests).some((slug) => { const own = all.filter((r) => r.testSlug === slug); return changeReport(own, own.at(-1)!).verdict === 'worse' })) last++
    const counts = trendCounts({ results: all } as never)
    if (counts.improving + counts.declining > 0) overall++
    if (baselineComparisons(all).some((c) => loud(c.judged.verdict))) base++
  }
  row(`${tests} Tests, je ${n} Messungen`, [p(reg, runs), p(base, runs), p(last, runs), p(overall, runs)])
}

console.log('\n4. NACH AUSWAHL: Urteil gegen die letzte Messung, wenn diese gerade eine Bestleistung war')
for (const n of [6, 12]) {
  let of = 0, worse = 0, main = 0
  for (let i = 0; i < RUNS * 2; i++) {
    const v = normal(n)
    if (v[n - 2] < Math.max(...v.slice(0, n - 2))) continue
    of++
    const s = seriesOf(v)
    if (judgeAgainst(s, s[n - 1], [s[n - 2]]).verdict === 'worse') worse++
    if (changeReport(s, s[n - 1]).verdict === 'worse') main++
  }
  row(`${n} Messungen: «schlechter» gegen letzte | gegen Mittel`, [p(worse, of), p(main, of)])
}

console.log('\n5. MEHRERE MESSUNGEN AM TAG: Trendwort | Band der Vorhersage trifft den Wert am Stichtag (Soll 95) | Urteil am letzten Ergebnis')
for (const [days, per, within] of [[5, 1, 1], [5, 2, 1], [5, 3, 1], [5, 3, 2], [8, 3, 1]]) {
  let t = 0, hit = 0, res = 0
  // Gesamtstreuung zwischen Tagen 3, innerhalb eines Tages `within`.
  for (let i = 0; i < RUNS; i++) {
    const s: StoredResult[] = []
    for (let d = 0; d < days; d++) {
      const form = LEVEL + SD * gauss()
      for (let k = 0; k < per; k++) s.push(measured(form + (within / 3) * SD * gauss(), d * 30 + k / 48))
    }
    if (moved(testTrend(s, SLUG).label)) t++
    const last = Date.parse(s.at(-1)!.performedAt)
    const band = projectForm(s, SLUG, new Date(last + 30 * DAY).toISOString().slice(0, 10), null, new Date(last)).band!
    const next = LEVEL + SD * gauss() + (within / 3) * SD * gauss()
    if (next >= band[0] && next <= band[1]) hit++
    if (loud(changeReport(s, s.at(-1)!).verdict)) res++
  }
  row(`${days} Tage, je ${per} Messungen, innerhalb des Tages ${within} %`, [p(t), p(hit), p(res)])
}

console.log('\n6. ANDERE ZAHL VERSUCHE: bisher 1 Versuch je Messung, jetzt der beste aus k («besser» | «schlechter»)')
for (const n of [6, 12]) for (const k of [1, 3, 5]) {
  let b = 0, w = 0
  for (let i = 0; i < RUNS; i++) {
    const shot = (tries: number, day: number) => {
      const form = LEVEL + 0.02 * LEVEL * gauss()
      const v = Array.from({ length: tries }, () => form + 0.02 * LEVEL * gauss())
      return measured(Math.max(...v), day, 'countermovement_jump', { attempts: tries > 1 ? v.map((x) => ({ x })) : [], attemptSelection: tries > 1 ? 'best' : null } as Partial<StoredResult>)
    }
    const s = Array.from({ length: n }, (_, j) => shot(j === n - 1 ? k : 1, j * 30))
    const { verdict } = changeReport(s, s[n - 1])
    if (verdict === 'better') b++
    if (verdict === 'worse') w++
  }
  row(`${n} Messungen, bester aus ${k}`, [p(b), p(w)])
}

console.log('\n7. WIRKUNG EINER ENTSCHEIDUNG (effectReport), Tageswerte ohne Veränderung, 28 davor: App | mit der grösseren von zwei Streuungen wie in blockCompare')
for (const rho of [0, 0.5, 0.8, 0.95]) for (const m of [7, 28]) {
  let c = 0, alt = 0
  for (let i = 0; i < RUNS; i++) {
    const v = linked(rho)(28 + m)
    if (effectReport(v.slice(0, 28), v.slice(28)).verdict.startsWith('above')) c++
    const [x, y] = [v.slice(0, 28), v.slice(28)]
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    const plain = { sd: Math.sqrt(x.reduce((a, b) => a + (b - mean(x)) ** 2, 0) / 27), df: 27 }
    if (Math.abs(mean(y) - mean(x)) > Math.max(detectionLimit(ownScatter(x), 1)!, detectionLimit(plain, 1)!)) alt++
  }
  row(`Zusammenhang von Tag zu Tag ${rho}, ${m} Tage danach`, [p(c), p(alt)])
}

console.log('\n8. KAMERASÄTZE (motionTrend): Fehlalarm beim letzten Satz')
for (const [days, per, within] of [[8, 1, 1], [8, 3, 1], [8, 4, 1], [8, 3, 3]]) for (const pos of ['erster', 'letzter']) {
  if (per === 1 && pos === 'letzter') continue
  let c = 0
  for (let i = 0; i < RUNS / 2; i++) {
    const pts: MotionPoint[] = []
    for (let d = 0; d < days; d++) {
      const form = LEVEL + SD * gauss()
      for (let k = 0; k < (d === days - 1 && pos === 'erster' ? 1 : per); k++) {
        const at = new Date(T0 + d * 3 * DAY + k * 300_000).toISOString()
        pts.push({ motion: { at, rule: 'x', unit: 'deg', algo: 'a', n: 5, nt: 5, rom: { mean: form + (within / 3) * SD * gauss(), sd: null } }, day: at.slice(0, 10), kind: 'work' } as never)
      }
    }
    const v = motionTrend(pts, comparableKey(pts[0].motion), 'rom').direction
    if (v === 'higher' || v === 'lower') c++
  }
  row(`${days} Tage, je ${per} Sätze, innerhalb des Tages ${within} %, ${pos} Satz des Tages`, [p(c, Math.ceil(RUNS / 2))])
}

console.log('\n9. VERÖFFENTLICHTER MESSFEHLER aus n = 20 Personen, 1,96 statt t: Fehlalarm')
{
  let z = 0, t = 0
  for (let i = 0; i < RUNS * 5; i++) {
    let q = 0
    for (let k = 0; k < 19; k++) q += gauss() ** 2
    const sem = SD * Math.sqrt(q / 19)
    const [a, b] = normal(2)
    if (loud(judgeDifference({ value: b, base: a, baseCount: 1, scatter: null, lower: false, sem }).verdict)) z++
    if (Math.abs(b - a) > detectionLimit({ sd: sem, df: 19 }, 1)!) t++
  }
  row('App (1,96) | mit t bei 19 Freiheitsgraden', [p(z, RUNS * 5), p(t, RUNS * 5)])
}
/** Ein Zähltest: Ableseschritt 1. */
const COUNT = TEST_CATALOG.find((x) => x.slug === 'pull_up_max_reps')!.slug
console.log('\n10. GERUNDETE WERTE: Streuung in Ableseschritten, 5 | 8 | 20 Messungen (Mittel der vier)')
for (const s of [0.3, 0.6, 1, 2]) row(`Streuung ${s} Schritte`, [5, 8, 20].map((n) => {
  let c = 0
  for (let i = 0; i < RUNS; i++) {
    const x = Array.from({ length: n }, (_, k) => measured(Math.round(30 + s * gauss()), k * 30, COUNT))
    if (loud(changeReport(x, x[n - 1]).verdict)) c++
  }
  return p(c)
}))
