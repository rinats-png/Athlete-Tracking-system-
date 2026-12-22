/**
 * Simulation zu Gruppe B1 (nr 4, 9, 14, 38, 41, 153). Rechnet mit den ECHTEN Funktionen
 * ownScatter/detectionLimit aus src/domain/change.ts (Kopie des Repos in sim/proto).
 * Bau und Lauf: siehe b1_lauf.sh. Alle Eingangsgrössen sind Annahmen, keine Messdaten.
 */
import { detectionLimit, ownScatter } from '@/domain/change'

// --- Zufall mit festem Startwert (mulberry32), Normalverteilung nach Box-Muller
let seed = 20261222
const u = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const z = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
/** Schwere Enden: t mit 4 Freiheitsgraden, auf Streuung 1 gebracht. */
const heavy = () => { let q = 0; for (let i = 0; i < 4; i++) q += z() ** 2; return (z() / Math.sqrt(q / 4)) / Math.SQRT2 }
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length
const median = (x: number[]) => { const s = [...x].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const r1 = (v: number) => Math.round(v * 10) / 10
const pct = (k: number, n: number) => ((100 * k) / n).toFixed(1).padStart(5)
const N = Number(process.argv[2] ?? 20000)

// ---------------------------------------------------------------- nr 9
type V = -1 | 0 | 1
const heute = (h: number[], x: number, floor = 3): V => {
  const m = median(h); const own = detectionLimit(ownScatter(h.map((v) => (v / m) * 100)), h.length) ?? 0
  const lim = r1(Math.max(floor, own)), d = r1(((x - m) / m) * 100)
  return d > lim ? 1 : d < -lim ? -1 : 0
}
const zwei = (s: number[], ref: (x: number[]) => number, floorPct: number, step = 1): V => {
  const base = s.slice(0, -2), rec = s.slice(-2), m = ref(base)
  const lim = Math.max(detectionLimit(ownScatter(base), base.length, step) ?? Infinity, (floorPct / 100) * m)
  return rec.every((v) => v - m > lim) ? 1 : rec.every((v) => v - m < -lim) ? -1 : 0
}
const STATIONEN = [260, 180, 200, 270, 270, 110, 240, 330] // s, wie im Prüffall raceSim.spec.ts
const RULES9: [string, (s: number[]) => V][] = [
  ['heute (1 Wert, Median, mind. 3 %)', (s) => heute(s.slice(0, -1), s.at(-1)!)],
  ['heute ohne 3 %', (s) => heute(s.slice(0, -1), s.at(-1)!, 0)],
  ['zwei Werte, Mittel, 1 s', (s) => zwei(s, mean, 0)],
  ['zwei Werte, Median, 1 s', (s) => zwei(s, median, 0)],
  ['zwei Werte, Median, 1 s und mind. 3 %', (s) => zwei(s, median, 3)],
  ['zwei Werte, Mittel, 1 s und mind. 3 %', (s) => zwei(s, mean, 3)],
]
function nr9(label: string, cv: number, n: number, o: { shared?: number; heavy?: boolean; trend?: number; slow?: number } = {}) {
  const any = RULES9.map(() => 0), beide = RULES9.map(() => 0), hit = RULES9.map(() => 0)
  for (let k = 0; k < N; k++) {
    const day = Array.from({ length: n }, () => (o.shared ?? 0) * z())
    const own = Math.sqrt(1 - (o.shared ?? 0) ** 2)
    const st = STATIONEN.map((m, i) => day.map((d, j) => Math.round(m * (1 + (o.trend ?? 0) * j) * (i === 0 && o.slow && j >= n - 2 ? 1 + o.slow : 1) * (1 + cv * (d + own * (o.heavy ? heavy() : z()))))))
    RULES9.forEach(([, f], r) => { const v = st.map(f); if (v.includes(1)) any[r]++; if (v.some((x) => x !== 0)) beide[r]++; if (v[0] === 1) hit[r]++ })
  }
  RULES9.forEach(([name], r) => console.log(`${label.padEnd(30)} n=${String(n).padEnd(2)} CV ${(cv * 100).toFixed(1).padStart(4)} %  langsamer ${pct(any[r], N)}  langs./schneller ${pct(beide[r], N)}${o.slow ? `  Treffer Station 1 ${pct(hit[r], N)}` : ''}  ${name}`))
}
console.log('=== nr 9: mind. eine von 8 Stationen gemeldet, % der Auswertungen, ohne wirkliche Veränderung')
for (const n of [6, 8, 12]) for (const cv of [0.005, 0.01, 0.02, 0.03, 0.05, 0.1]) nr9('unabhängig, normal', cv, n)
nr9('gemeinsame Tagesform r=0,5', 0.03, 6, { shared: Math.SQRT1_2 })
nr9('schwere Enden (t4)', 0.03, 6, { heavy: true })
nr9('stetig 1 % langsamer je Sim.', 0.03, 6, { trend: 0.01 })
console.log('--- echte Verlangsamung Station 1 in beiden jüngsten Simulationen')
for (const slow of [0.1, 0.2]) nr9(`Station 1 +${slow * 100} %`, 0.03, 6, { slow })
console.log('--- mindestens ein Hinweis «langsamer» über 7 aufeinanderfolgende Auswertungen (Simulation 6 bis 12), CV 3 %')
{ const c = RULES9.map(() => 0)
  for (let k = 0; k < N; k++) { const st = STATIONEN.map((m) => Array.from({ length: 12 }, () => Math.round(m * (1 + 0.03 * z())))); RULES9.forEach(([, f], r) => { for (let e = 6; e <= 12; e++) if (st.some((s) => f(s.slice(0, e)) === 1)) { c[r]++; break } }) }
  RULES9.forEach(([name], r) => console.log(`${pct(c[r], N)} %  ${name}`)) }

// ---------------------------------------------------------------- nr 41
type Q = { name: string; fresh: number; fat: number; sF: number; sE: number; q: number; mal?: number; time?: boolean }
const QUELLEN: Q[] = [
  { name: 'Zirkel 20/15 Wdh., SD 1/1', fresh: 20, fat: 15, sF: 1, sE: 1, q: 1 },
  { name: 'Zirkel 40/30 Wdh., SD 2/2', fresh: 40, fat: 30, sF: 2, sE: 2, q: 1 },
  { name: 'SJFT A 6, C 10, SD 0,4/0,6', fresh: 6, fat: 10, sF: 0.4, sE: 0.6, q: 1, mal: 0.5 },
  { name: 'Rad 900/700 W, CV 4 %', fresh: 900, fat: 700, sF: 36, sE: 28, q: 1 },
  { name: 'Rad 900/700 W, CV 1 %', fresh: 900, fat: 700, sF: 9, sE: 7, q: 1 },
  { name: 'HYROX-Läufe 285/300 s, CV 2 %', fresh: 285, fat: 300, sF: 4, sE: 4.2, q: 0.5, time: true },
  { name: 'HYROX-Läufe 285/300 s, CV 0,7 %', fresh: 285, fat: 300, sF: 1.4, sE: 1.5, q: 0.5, time: true },
  { name: 'Runden 60/48 Aktionen, SD 3/3', fresh: 60, fat: 48, sF: 3, sE: 3, q: 1 },
]
const ret = (s: Q, f: number, e: number) => r1((s.time ? f / e : (e / f) * (s.mal ?? 1)) * 100)
/** Grösste Änderung des Erhalts, wenn EIN Eingabewert um einen Ableseschritt anders wäre. */
const schritt = (s: Q, f: number, e: number) => Math.max(...[[s.q, 0], [-s.q, 0], [0, s.q], [0, -s.q]].map(([a, b]) => Math.abs(ret(s, f + a, e + b) - ret(s, f, e))))
const RULES41: [string, (r: number[], st: number) => V][] = [
  ['heute: Median, mind. 3 Punkte', (r) => urteil(r, median, 3, 0)],
  ['ohne 3, mind. Zählschritt, Mittel', (r, st) => urteil(r, mean, 0, st)],
  ['ohne 3, mind. Zählschritt, Median', (r, st) => urteil(r, median, 0, st)],
  ['mind. 3 Punkte UND Zählschritt, Median', (r, st) => urteil(r, median, 3, st)],
  ['mind. 3 Punkte UND Zählschritt, Mittel', (r, st) => urteil(r, mean, 3, st)],
]
function urteil(r: number[], ref: (x: number[]) => number, floor: number, st: number): V {
  const b = r.slice(0, -2), m = ref(b), lim = Math.max(floor, st, detectionLimit(ownScatter(b), b.length) ?? 0)
  const d = r.slice(-2).map((v) => v - m)
  return d.every((x) => x > lim * (1 + 1e-9)) ? 1 : d.every((x) => x < -lim * (1 + 1e-9)) ? -1 : 0
}
console.log('\n=== nr 41: % der Auswertungen mit Urteil. «falsch» = ohne Veränderung; «−5/−10 Punkte» = Anteil erkannter echter Rückgänge')
for (const s of QUELLEN) for (const n of [6, 10]) {
  const res = [0, -5, -10].map((delta) => {
    const w = RULES41.map(() => 0), b = RULES41.map(() => 0)
    for (let k = 0; k < N; k++) {
      const r: number[] = []; let st = 0
      for (let j = 0; j < n; j++) {
        const base = s.time ? s.fresh / s.fat : (s.fat / s.fresh) * (s.mal ?? 1), target = j >= n - 2 ? base + delta / 100 : base
        const fatMean = s.time ? s.fresh / target : (target * s.fresh) / (s.mal ?? 1)
        const f = Math.max(s.q, Math.round((s.fresh + s.sF * z()) / s.q) * s.q), e = Math.max(s.q, Math.round((fatMean + s.sE * z()) / s.q) * s.q)
        r.push(ret(s, f, e)); if (j === n - 1) st = schritt(s, f, e)
      }
      RULES41.forEach(([, f], i) => { const v = f(r, st); if (v === -1) w[i]++; if (v === 1) b[i]++ })
    }
    return { w, b }
  })
  RULES41.forEach(([name], i) => console.log(`${s.name.padEnd(32)} n=${String(n).padEnd(2)} falsch Rückgang ${pct(res[0].w[i], N)} Anstieg ${pct(res[0].b[i], N)}  −5: ${pct(res[1].w[i], N)}  −10: ${pct(res[2].w[i], N)}  ${name}`))
}

// ---------------------------------------------------------------- nr 14 und nr 4
console.log('\n=== nr 14/4: Blockvergleich, % der Übungen. e1RM aus ganzen Wdh. und angegebenen RIR (Epley)')
type B = 'up' | 'down' | 'gleich' | 'ohne'
const alt = (p: number[], c: number[]): B => { const d = mean(c) / mean(p) - 1; return Math.abs(d) < 0.01 ? 'gleich' : d > 0 ? 'up' : 'down' }
const neu = (p: number[], c: number[], step: number | null): B => { if (p.length < 4) return 'ohne'; const lim = detectionLimit(ownScatter(p), p.length, step, c.length); if (lim == null) return 'ohne'; const d = mean(c) - mean(p); return Math.abs(d) <= lim * (1 + 1e-9) ? 'gleich' : d > 0 ? 'up' : 'down' }
/** Ein Trainingstag: wahres 1RM 120 kg × Tagesform; Last fest 100 kg; Wdh. gewählt 5; RIR = wahre Reserve + Schätzfehler, ganzzahlig, 0 bis 5. */
const LAST = 100
function block(n: number, level: number, form: number, rirSd: number, rho: number) {
  let a = z(); const out: number[] = []
  for (let i = 0; i < n; i++) { a = i ? rho * a + Math.sqrt(1 - rho * rho) * z() : a; const max = 122 * level * (1 + form * a), moeglich = (max / LAST - 1) * 30; const rir = Math.min(5, Math.max(0, Math.round(moeglich - 5 + rirSd * z()))); out.push(LAST * (1 + (5 + rir) / 30)) }
  return out
}
for (const [form, rirSd, rho] of [[0.02, 0.5, 0], [0.03, 1, 0], [0.03, 1, 0.4]] as const)
  for (const days of [4, 8, 12]) for (const echt of [0, 0.025, 0.05]) {
    const c: Record<string, Record<B, number>> = {}
    for (const k of ['heute 1 %', 'neu mit Schritt', 'neu ohne Schritt']) c[k] = { up: 0, down: 0, gleich: 0, ohne: 0 }
    for (let k = 0; k < N; k++) {
      const p = block(days, 1, form, rirSd, rho), q = block(days, 1 + echt, form, rirSd, rho)
      c['heute 1 %'][alt(p, q)]++; c['neu mit Schritt'][neu(p, q, mean(p) / 30)]++; c['neu ohne Schritt'][neu(p, q, null)]++
    }
    for (const [name, x] of Object.entries(c)) console.log(`Tagesform ${form * 100} %, RIR-Fehler ${rirSd}, Folge ${rho}  ${String(days).padEnd(2)} Tage/Block  echt +${(echt * 100).toFixed(1)} %  höher ${pct(x.up, N)} tiefer ${pct(x.down, N)} kein Unterschied ${pct(x.gleich, N)} ohne Urteil ${pct(x.ohne, N)}  ${name}`)
  }

// ---------------------------------------------------------------- nr 38
console.log('\n=== nr 38: Verfügbarkeit (Skala 0–100, Mitte 65), % der Auswertungen mit Hinweis (jüngster ≥15 unter Median, davor auch darunter)')
const avail = (s: number[]) => { const b = median(s.slice(0, -1)); return Math.round(b - s.at(-1)!) >= 15 && s.at(-2)! < b }
for (const sd of [5, 10, 15]) for (const n of [3, 5, 8]) {
  const out = [0, 15, 25].map((drop) => { let h = 0; for (let k = 0; k < N; k++) { const s = Array.from({ length: n }, (_, j) => Math.min(100, Math.max(0, Math.round(65 - (j >= n - 2 ? drop : 0) + sd * z())))); if (avail(s)) h++ } return pct(h, N) })
  console.log(`Streuung ${String(sd).padStart(2)}  ${n} Einschätzungen: ohne Veränderung ${out[0]}  echter Abfall 15 an den letzten zwei Terminen ${out[1]}  echter Abfall 25 ${out[2]}`)
}
