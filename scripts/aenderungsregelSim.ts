/**
 * Hält die Regel «besser/schlechter» (Regel 7), was sie verspricht?
 *
 * Simulation zu docs/sprint/OFFEN-AENDERUNGSREGEL.md. Zeilen mit «App» laufen
 * mit dem Code der App (`ownScatter`, `judgeDifference`, `judgeSeries`,
 * `testTrend`, `projectForm`); die Regel bis 22.12.2026 («früher») und die
 * verworfenen Varianten stehen hier als Rechnung daneben.
 *
 * Annahme: wahre Leistung 100, Tagesstreuung SIGMA (3), normalverteilt und
 * unabhängig, gleiche Abstände. Echte Reihen haben Lerneffekte und Ausreisser;
 * die Zahlen zeigen die Richtung, nicht die genaue Fehlerrate im Betrieb.
 *
 * Aufruf:
 *   npx esbuild scripts/aenderungsregelSim.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/ars.mjs && RUNS=40000 node /tmp/ars.mjs
 */
import { COMPARISON_WINDOW, DETECTION_FACTOR, detectionLimit, judgeDifference, judgeSeries, ownScatter, type ChangeJudgement } from '../src/domain/change'
import { testTrend } from '../src/domain/analytics'
import { MAX_HORIZON_DAYS, projectForm } from '../src/domain/formProjection'
import { studentT975 } from '../src/domain/studentT'
import type { StoredResult } from '../src/lib/store/localStore'

const RUNS = Number(process.env.RUNS ?? 40_000)
const SIGMA = Number(process.env.SIGMA ?? 3)
const NS = [4, 5, 6, 8, 12, 20]
/** Test ohne Protokoll- und Gerätebindung, höher ist besser. */
const SLUG = 'cooper_12min'
const DAY = 86_400_000
const T0 = Date.UTC(2026, 0, 5, 12)

// Fester Startwert: derselbe Aufruf ergibt dieselben Zahlen.
let state = 20261222
const uniform = () => {
  state = (state + 0x6d2b79f5) | 0
  let t = Math.imul(state ^ (state >>> 15), 1 | state)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const sd = (xs: number[]) => {
  const m = mean(xs)
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1))
}
const pct = (from: number, to: number) => ((to - from) / Math.abs(from)) * 100
const share = (hits: number, of = RUNS) => (100 * hits) / of
const fmt = (x: number) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',') : '–').padStart(6)

/** Wahre Werte einer Reihe von n Messungen, die beurteilte zuletzt. */
type Truth = (i: number, n: number) => number
const stable: Truth = () => 100
const jump = (d: number): Truth => (i, n) => (i === n - 1 ? 100 + d : 100)
/** Steigt um d je Messung; die letzte Messung bringt nichts Neues (Plateau). */
const plateau = (d: number): Truth => (i, n) => 100 + d * Math.min(i, n - 2)
const steady = (total: number): Truth => (i, n) => 100 + (total * i) / (n - 1)
/** Stetig +d je Messung, dazu am Ende ein Sprung. */
const plateauJump = (d: number, j: number): Truth => (i, n) => 100 + d * Math.min(i, n - 2) + (i === n - 1 ? j : 0)
/** Früher ein Sprung um d (nach der Hälfte der Reihe), zuletzt nichts Neues. */
const oldStep = (d: number): Truth => (i, n) => (i >= Math.floor(n / 2) ? 100 + d : 100)

const draw = (truth: Truth, n: number, round = false, sigma = SIGMA, base = 1) =>
  Array.from({ length: n }, (_, i) => {
    const v = (truth(i, n) + sigma * gauss()) * base
    return round ? Math.round(v) : v
  })

function line(xs: number[], ys: number[]) {
  const mx = mean(xs)
  const my = mean(ys)
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx
  const rss = ys.reduce((s, y, i) => s + (y - my - slope * (xs[i] - mx)) ** 2, 0)
  return { mx, my, sxx, slope, s: Math.sqrt(rss / (xs.length - 2)), n: xs.length }
}

// --- Regeln: +1 besser, −1 schlechter, 0 kein Unterschied --------------------

type Rule = (v: number[]) => number
const sign = (change: number, threshold: number) => (Math.abs(change) <= threshold ? 0 : Math.sign(change))

const direction = (verdict: ChangeJudgement) => (verdict === 'better' ? 1 : verdict === 'worse' ? -1 : 0)

/** Früher: Standardabweichung der prozentualen Folgedifferenzen / √2, die beurteilte Messung eingeschlossen. */
const teFrueher = (v: number[]) => Math.round((sdOfDiffs(v) / Math.SQRT2) * 100) / 100
const urteilFrueher = (change: number, te: number) => sign(change, te * DETECTION_FACTOR)

/** Früher: letzte gegen vorletzte. */
const einzelHeute: Rule = (v) => urteilFrueher(Math.round(pct(v[v.length - 2], v[v.length - 1]) * 10) / 10, teFrueher(v))

/** App: der letzte Wert gegen das Mittel von `base`, Streuung aus allen früheren. */
const app = (v: number[], base: number[]) =>
  direction(judgeDifference({ value: v[v.length - 1], base: mean(base), baseCount: base.length, scatter: ownScatter(v.slice(0, -1)), lower: false }).verdict)
/** App ab der fünften Messung: gegen das Mittel der vier davor. */
const appMittel4: Rule = (v) => app(v, v.slice(0, -1).slice(-COMPARISON_WINDOW))
/** App, Vergleich mit der letzten Messung und Trainingsreihen. */
const appVorige: Rule = (v) => direction(judgeSeries(v).verdict)
/** App: erste gegen letzte (Verlauf, Trainernachweis, Jahresrückblick, Berichte). */
const appErste: Rule = (v) => app(v, [v[0]])
/** Mittel der vier, Streuung nur aus diesen vier, t(3): die naheliegende Lesart der Entscheidung. */
const mittel4Sd4: Rule = (v) => {
  const window = v.slice(0, -1).slice(-4)
  return window.length < 4 ? 0 : sign(v[v.length - 1] - mean(window), studentT975(3) * sd(window) * Math.sqrt(1.25))
}
/** Beurteilte Messung heraus, Faktor 1,96·√2 bleibt. */
const einzelOhneZ: Rule = (v) => {
  const te = sdOfDiffs(v.slice(0, -1)) / Math.SQRT2
  return sign(pct(v[v.length - 2], v[v.length - 1]), te * DETECTION_FACTOR)
}
/** Beurteilte Messung heraus, t statt 1,96 (Freiheitsgrade: Differenzen − 1). */
const einzelOhneT: Rule = (v) => {
  const prior = v.slice(0, -1)
  return sign(pct(v[v.length - 2], v[v.length - 1]), sdOfDiffs(prior) * studentT975(prior.length - 2))
}
/** Gegen die vorige Messung, Streuung = SD der früheren Werte, t(m − 1). */
const einzelSdT: Rule = (v) => {
  const prior = v.slice(0, -1)
  return sign(v[v.length - 1] - prior[prior.length - 1], sd(prior) * Math.SQRT2 * studentT975(prior.length - 1))
}
/** Gegen das Mittel aller früheren, t(m − 1)·SD·√(1 + 1/m). */
const gegenMittel: Rule = (v) => {
  const prior = v.slice(0, -1)
  const m = prior.length
  return sign(v[m] - mean(prior), studentT975(m - 1) * sd(prior) * Math.sqrt(1 + 1 / m))
}
/** Zusätzlich muss die Änderung grösser sein als ein Zählschritt (Ablesegenauigkeit). */
const mitSchritt = (rule: Rule, step = 1): Rule => (v) => (Math.abs(v[v.length - 1] - v[v.length - 2]) > step ? rule(v) : 0)
const spanneMitSchritt = (rule: Rule, step = 1): Rule => (v) => (Math.abs(v[v.length - 1] - v[0]) > step ? rule(v) : 0)
function sdOfDiffs(v: number[]) {
  return sd(v.slice(1).map((x, i) => pct(v[i], x)))
}

/** Früher: erste gegen letzte (Verlauf, Trainernachweis, Jahresrückblick, eigener Vergleich). */
const spanneHeute: Rule = (v) => urteilFrueher(Math.round(pct(v[0], v[v.length - 1]) * 10) / 10, teFrueher(v))
const spanneT: Rule = (v) => sign(pct(v[0], v[v.length - 1]), sdOfDiffs(v) * studentT975(v.length - 2))
/** Steigung der Geraden durch alle Messungen gegen ihren eigenen Fehler, t(n − 2). */
const steigungT: Rule = (v) => {
  const l = line(v.map((_, i) => i), v)
  return sign(l.slope, (studentT975(l.n - 2) * l.s) / Math.sqrt(l.sxx))
}
/** App: das Trendwort, die Steigung gegen ihren eigenen Fehler. In Metern (100 = 2500 m), sonst wäre der Ableseschritt von 10 m so gross wie die Änderung. */
const trendApp: Rule = (v) => {
  const { label } = testTrend(asResults(v.map((x) => x * 25)), SLUG)
  return label === 'improving' ? 1 : label === 'declining' ? -1 : 0
}

const asResults = (v: number[], stepDays = 30): StoredResult[] =>
  v.map(
    (score, i) =>
      ({
        id: `s${i}`, testSlug: SLUG, performedAt: new Date(T0 + i * stepDays * DAY).toISOString(), score, values: {}, metrics: {},
        assessmentId: null, attempts: [], attemptSelection: null,
        protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
      }) as unknown as StoredResult,
  )

function table(title: string, rules: [string, Rule, number?][], truth: Truth, want: (s: number) => boolean, opts: { round?: boolean; sigma?: number; base?: number } = {}) {
  console.log(`\n${title}`)
  console.log(''.padEnd(44) + NS.map((n) => String(n).padStart(6)).join(' '))
  for (const [name, rule, from = 4] of rules) {
    const cells = NS.map((n) => {
      if (n < from) return NaN
      let hits = 0
      for (let r = 0; r < RUNS; r++) if (want(rule(draw(truth, n, opts.round, opts.sigma, opts.base)))) hits++
      return share(hits)
    })
    console.log(name.padEnd(44) + cells.map(fmt).join(' '))
  }
}

const EINZEL: [string, Rule, number?][] = [
  ['App: Mittel der vier davor', appMittel4, 5],
  ['App: gegen die vorige', appVorige, 5],
  ['E0 früher', einzelHeute],
  ['E1 beurteilte heraus, 1,96', einzelOhneZ],
  ['E2 beurteilte heraus, t', einzelOhneT],
  ['E3 gegen vorige, SD der früheren, t', einzelSdT],
  ['E4 gegen Mittel aller früheren, t', gegenMittel],
  ['E5 Mittel der vier, Streuung der vier, t', mittel4Sd4, 5],
]
const EINZEL_SCHRITT: [string, Rule, number?][] = EINZEL.map(([name, rule, from]) => [`${name}, + Zählschritt`, mitSchritt(rule), from])
const SPANNE: [string, Rule, number?][] = [
  ['App: erste gegen letzte', appErste, 5],
  ['App: Trendwort (Steigung)', trendApp, 5],
  ['S0 früher: erste gegen letzte', spanneHeute],
  ['S1 erste gegen letzte, t', spanneT],
  ['S2 früher, Urteil erst ab 8 Messungen', spanneHeute, 8],
  ['S3 Steigung aller Messungen, t', steigungT],
]
const any = (s: number) => s !== 0
const up = (s: number) => s > 0

console.log(`Läufe je Zelle ${RUNS}, Tagesstreuung ${SIGMA} %, Spalten = Zahl aller Messungen (die beurteilte eingeschlossen), Angaben in %`)
table('1 Einzelvergleich, keine Veränderung: Urteil trotzdem (Soll 5)', EINZEL, stable, any)
table('2 Einzelvergleich, echter Sprung +10 %: «besser»', EINZEL, jump(10), up)
table('3 Einzelvergleich, echter Sprung +20 %: «besser»', EINZEL, jump(20), up)
table('4 Einzelvergleich nach stetigem Anstieg (+2 % je Messung), letzte Messung ohne Fortschritt: «besser»', EINZEL, plateau(2), up)
table('4b Einzelvergleich nach stetigem Anstieg (+2 % je Messung), dann echter Sprung +10 %: «besser»', EINZEL, plateauJump(2, 10), up)
table('4c Einzelvergleich, früherer Sprung +10 % nach der halben Reihe, letzte Messung ohne Fortschritt: «besser»', EINZEL, oldStep(10), up)
const COUNT = { round: true, sigma: 6, base: 0.1 }
table('5 Einzelvergleich Zähltest: 10 Wdh., Streuung 0,6 Wdh., ganze Zahlen, keine Veränderung', [...EINZEL, ...EINZEL_SCHRITT], stable, any, COUNT)
table('5b Dasselbe mit dem Ableseschritt der App', [['App: Mittel der vier davor', (v) => {
  const window = v.slice(0, -1).slice(-COMPARISON_WINDOW)
  return direction(judgeDifference({ value: v[v.length - 1], base: mean(window), baseCount: window.length, scatter: ownScatter(v.slice(0, -1)), lower: false, step: 1 }).verdict)
}, 5]], stable, any, COUNT)
table('6 Spanne, keine Veränderung: Urteil trotzdem (Soll 5)', SPANNE, stable, any)
table('7 Spanne, stetiger Anstieg um insgesamt 10 %: «besser»', SPANNE, steady(10), up)
table('8 Spanne, stetiger Anstieg um insgesamt 20 %: «besser»', SPANNE, steady(20), up)

table('8b Spanne Zähltest wie 5, keine Veränderung', [...SPANNE.slice(2, 4), ...SPANNE.slice(2, 4).map(([name, rule]): [string, Rule] => [`${name}, + Zählschritt`, spanneMitSchritt(rule)])], stable, any, COUNT)

// --- Schätzung des typischen Fehlers -----------------------------------------
console.log('\n9 Früherer typischer Fehler geteilt durch die wahre Tagesstreuung (Mittel; quadratisches Mittel)')
for (const [name, truth] of [['keine Veränderung', stable], ['stetig +10 %', steady(10)], ['Sprung +10 % am Ende', jump(10)]] as [string, Truth][]) {
  const cells = NS.map((n) => {
    let a = 0
    let b = 0
    for (let r = 0; r < RUNS; r++) {
      const te = teFrueher(draw(truth, n))
      a += te / SIGMA
      b += (te / SIGMA) ** 2
    }
    return `${(a / RUNS).toFixed(2)};${Math.sqrt(b / RUNS).toFixed(2)}`
  })
  console.log(name.padEnd(24) + cells.join('  '))
}

// --- Rundung vor dem Urteil ----------------------------------------------------
console.log('\n10 Urteil kippt, weil die Änderung vor dem Vergleich auf 0,1 % gerundet wird (frühere Regel, Einzelvergleich)')
for (const sigma of [0.5, 1, 3]) {
  const cells = NS.map((n) => {
    let hits = 0
    for (let r = 0; r < RUNS; r++) {
      const v = draw(stable, n, false, sigma)
      const te = teFrueher(v)
      const raw = pct(v[n - 2], v[n - 1])
      if (urteilFrueher(raw, te) !== urteilFrueher(Math.round(raw * 10) / 10, te)) hits++
    }
    return share(hits)
  })
  console.log(`Streuung ${sigma} %`.padEnd(44) + cells.map((c) => c.toFixed(2).padStart(6)).join(' '))
}

// --- Formvorhersage --------------------------------------------------------------
// «alt»: Band bis 22.12.2026, projected · (1 ± 1,96 · TE).
console.log('\n11 Formvorhersage: Abdeckung des Bandes für die Messung am Stichtag (Soll 95) und «erreicht/verfehlt», obwohl der wahre Wert genau das Ziel ist')
const FORM_RUNS = Math.min(RUNS, 20_000)
for (const n of [4, 5, 6, 8, 10, 12]) {
  const row: string[] = []
  for (const h of [0.25, 0.5, 1, 2]) {
    let app = 0
    let old = 0
    let appGoal = 0
    let oldGoal = 0
    let width = 0
    let oldWidth = 0
    const span = (n - 1) * 30
    const ahead = Math.round(span * h)
    if (ahead > MAX_HORIZON_DAYS) continue // dort rechnet die App nicht hoch
    const truthAt = 100 + 0.1 * (span + ahead) / 3
    const target = new Date(T0 + (span + ahead) * DAY).toISOString().slice(0, 10)
    for (let r = 0; r < FORM_RUNS; r++) {
      const v = Array.from({ length: n }, (_, i) => 100 + 0.1 * (i * 30) / 3 + SIGMA * gauss())
      const p = projectForm(asResults(v), SLUG, target, truthAt, new Date(T0 + span * DAY))
      if (!p.band || p.projected == null) throw new Error('kein Band')
      const future = truthAt + SIGMA * gauss()
      if (future >= p.band[0] && future <= p.band[1]) app++
      if (p.goalOutlook !== 'unclear') appGoal++
      width += p.band[1] - p.band[0]
      const te = teFrueher(v)
      const lo = p.projected * (1 - (1.96 * te) / 100)
      const hi = p.projected * (1 + (1.96 * te) / 100)
      if (future >= lo && future <= hi) old++
      if (lo >= truthAt || hi < truthAt) oldGoal++
      oldWidth += hi - lo
    }
    const s = (x: number) => share(x, FORM_RUNS)
    row.push(`${h}×: alt ${fmt(s(old))} App ${fmt(s(app))} | Ziel falsch alt ${fmt(s(oldGoal))} App ${fmt(s(appGoal))} | Breite alt ${fmt(oldWidth / FORM_RUNS)} App ${fmt(width / FORM_RUNS)}`)
  }
  console.log(`n=${n}`.padEnd(6) + row.join('\n      '))
}

// --- Leistungsrückgang (insightEngine) -------------------------------------------
console.log('\n12 Hinweis «Leistungsrückgang» ohne Veränderung, beide jüngsten Messungen unter dem Bezug (Spalten: Messungen davor)')
for (const [name, upper, lowerIsBetter, now] of [
  ['früher: oberer mittlerer, höher ist besser', true, false, false],
  ['früher: oberer mittlerer, niedriger ist besser', true, true, false],
  ['Median, Schwelle früher', false, false, false],
  ['App: Median, Schwelle aus change.ts', false, false, true],
] as [string, boolean, boolean, boolean][]) {
  const cells = [4, 5, 6, 8, 10].map((m) => {
    let hits = 0
    for (let r = 0; r < RUNS; r++) {
      const v = draw(stable, m + 2)
      const base = v.slice(0, m)
      const s = [...base].sort((a, b) => a - b)
      const mid = Math.floor(m / 2)
      const ref = upper || m % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
      const limit = now ? ((detectionLimit(ownScatter(base), m) as number) / ref) * 100 : teFrueher(base) * DETECTION_FACTOR
      if (v.slice(m).every((x) => (lowerIsBetter ? pct(ref, x) : -pct(ref, x)) > limit)) hits++
    }
    return share(hits)
  })
  console.log(name.padEnd(44) + cells.map((c) => c.toFixed(2).replace('.', ',').padStart(6)).join(' '))
}

// --- Frühere Urteile ---------------------------------------------------------------
console.log('\n13 Urteil über dieselbe (sechste) Messung kippt, wenn danach zwei weitere dazukommen (frühere Regel; heute stammt die Schwelle nur aus der Zeit davor, das Urteil bleibt)')
for (const [name, truth] of [['keine Veränderung', stable], ['Sprung +10 % bei der sechsten, danach gehalten', oldStep(10)], ['Sprung +20 % bei der sechsten, danach gehalten', oldStep(20)]] as [string, Truth][]) {
  let flips = 0
  for (let r = 0; r < RUNS; r++) {
    // `oldStep` springt nach der halben Reihe: elf Messungen, Sprung bei Index 5; gebraucht werden die ersten acht.
    const v = draw((i) => truth(i, 11), 8)
    const change = Math.round(pct(v[4], v[5]) * 10) / 10
    if (urteilFrueher(change, teFrueher(v.slice(0, 6))) !== urteilFrueher(change, teFrueher(v))) flips++
  }
  console.log(name.padEnd(52) + fmt(share(flips)))
}

// --- Mittel oder Median (Ausreisser unter den vier Vergleichswerten) -----------------
const median = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b)
  const h = o.length >> 1
  return o.length % 2 ? o[h] : (o[h - 1] + o[h]) / 2
}
const mad = (xs: number[]) => median(xs.map((x) => Math.abs(x - median(xs))))
const four = (outlier = 0) => [0, 1, 2, 3].map((i) => 100 + (i === 1 ? outlier : 0) + SIGMA * gauss())
/** Faktor, mit dem eine Regel ohne Veränderung in genau 5 % der Fälle anschlägt. */
const calibrate = (f: (p: number[], x: number) => number) => {
  const xs = Array.from({ length: 10 * RUNS }, () => f(four(), 100 + SIGMA * gauss())).sort((a, b) => a - b)
  return xs[Math.floor(0.95 * xs.length)]
}
const WINDOW: [string, (p: number[]) => number, (p: number[]) => number][] = [
  ['Mittel, Standardabweichung', mean, sd],
  ['Median, Standardabweichung', median, sd],
  ['Median, MAD (robust)', median, mad],
]
const OUTLIERS = [0, 15, 50]
console.log('\n14 Mittel oder Median der vier, je auf 5 % Fehlalarm geeicht; ein Ausreisser unter den vier')
console.log(''.padEnd(44) + ['Faktor', ...[0, 10, 20].flatMap((d) => OUTLIERS.map((o) => `+${d}|${o}`))].map((c) => c.padStart(6)).join(' ') + '   (echte Änderung | Ausreisser, in %): «besser»')
for (const [name, centre, spread] of WINDOW) {
  const c = calibrate((p, x) => Math.abs(x - centre(p)) / spread(p))
  const cells = [0, 10, 20].flatMap((d) =>
    OUTLIERS.map((o) => {
      let hits = 0
      for (let r = 0; r < RUNS; r++) {
        const p = four(o)
        if (100 + d + SIGMA * gauss() - centre(p) > c * spread(p)) hits++
      }
      return share(hits)
    }),
  )
  console.log(name.padEnd(44) + [c.toFixed(2).replace('.', ',').padStart(6), ...cells.map(fmt)].join(' '))
}
console.log('Mittlerer Abstand vom wahren Wert und Erkennung nach Dixon (Q > 0,829)')
for (const o of OUTLIERS) {
  let [a, b, seen] = [0, 0, 0]
  for (let r = 0; r < RUNS; r++) {
    const p = four(o).sort((x, y) => x - y)
    a += Math.abs(mean(p) - 100)
    b += Math.abs(median(p) - 100)
    if (Math.max(p[1] - p[0], p[3] - p[2]) / (p[3] - p[0]) > 0.829) seen++
  }
  console.log(`Ausreisser +${o} %`.padEnd(44) + `Mittel ${(a / RUNS).toFixed(2)}  Median ${(b / RUNS).toFixed(2)}  erkannt ${fmt(share(seen))}`)
}

// --- Vorläufige Tendenz bei drei und vier Messungen (App) ------------------------------
console.log('\n15 Vorläufige Tendenz der App: «eher besser» / «eher schlechter»')
for (const n of [3, 4]) {
  for (const total of [0, 10, 20]) {
    let [better, worse] = [0, 0]
    for (let r = 0; r < Math.min(RUNS, 20_000); r++) {
      const { tendency } = testTrend(asResults(draw(steady(total), n)), SLUG)
      if (tendency === 'better') better++
      else if (tendency === 'worse') worse++
    }
    const s = (x: number) => fmt(share(x, Math.min(RUNS, 20_000)))
    console.log(`n=${n}, Anstieg +${total} %`.padEnd(44) + `${s(better)} / ${s(worse)}`)
  }
}
