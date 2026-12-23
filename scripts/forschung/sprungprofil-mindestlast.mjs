// Ab welchem Anteil der Körpermasse verzerrt die schwerste Zusatzlast Pmax nicht mehr nennenswert?
// Aufbau wie sprungprofil-ablese.mjs (Zweig cloud/b-lueckenquellen): Tagesfehler der Sprunghöhe 1,7 / 1,2 / 0,9 cm
// bei 0 / bis 20 / über 20 kg (Lindberg 2021), Ablesung auf 0,5 cm, ohne jede Sperre nach dem Ergebnis; ohne
// fallende Gerade zählt Pmax als unendlich. Aufruf: node scripts/forschung/sprungprofil-mindestlast.mjs
import { ladeModule } from '../passendeMessung.mjs'
const [f] = await ladeModule(['domain/fieldPhysiology'])
let s = 4711
const u = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const g = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
const te = (l) => (l === 0 ? 1.7 : l <= 20 ? 1.2 : 0.9)
const G = 9.80665
const hoehe = (F0, v0, m, L, hp) => { let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const h = (lo + hi) / 2; const v = Math.sqrt((G * h) / 2); if (((m + L) / m) * G * (h / hp + 1) > F0 * (1 - v / v0)) hi = h; else lo = h } return lo * 100 }
const N = 8000
const q = (a, p) => a[Math.floor(p * (a.length - 1))]
const faelle = []
for (const [F0, v0] of [[36, 3], [28, 4.5], [46, 2.4]]) for (const [m, hp] of [[60, 0.3], [80, 0.35], [100, 0.4]]) faelle.push({ F0, v0, m, hp })
console.log('neun Fälle (drei Profile × 60/80/100 kg), je', N, 'Durchgänge; Verzerrung = Median gegen wahr')
for (const punkte of [2, 3]) {
  console.log(`\n${punkte} Punkte (0${punkte === 3 ? ' / halbe / ' : ' / '}schwerste Zusatzlast)`)
  for (const anteil of [0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
    const bias = [], ohne = [], weit = []
    for (const { F0, v0, m, hp } of faelle) {
      const L = Math.round((anteil * m) / 2.5) * 2.5
      const lasten = punkte === 2 ? [0, L] : [0, Math.round(L / 2 / 2.5) * 2.5, L]
      const h = lasten.map((l) => hoehe(F0, v0, m, l, hp))
      const werte = []
      let kein = 0
      for (let i = 0; i < N; i++) {
        const pts = lasten.map((l, k) => ({ addedKg: l, jumpHeightCm: Math.round((h[k] + te(l) * g()) * 2) / 2 }))
        const r = f.jumpProfileLine(m, hp, pts)
        if (r) werte.push(r.pmaxWPerKg)
        else { kein++; werte.push(Infinity) }
      }
      werte.sort((a, b) => a - b)
      const wahr = (F0 * v0) / 4
      bias.push(100 * (q(werte, 0.5) / wahr - 1))
      ohne.push((100 * kein) / N)
      weit.push((100 * werte.filter((x) => Math.abs(x / wahr - 1) > 0.1).length) / N)
    }
    console.log(`Anteil ${anteil.toFixed(2)}: Verzerrung ${Math.min(...bias).toFixed(1)} bis ${Math.max(...bias).toFixed(1)} %, ohne Gerade bis ${Math.max(...ohne).toFixed(1)} %, mehr als 10 % daneben ${Math.min(...weit).toFixed(0)}–${Math.max(...weit).toFixed(0)} %`)
  }
}
process.exit(0)
