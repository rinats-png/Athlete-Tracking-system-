/**
 * Wie unsicher ist ein Rang je Gruppengrösse? Zahlen zu docs/forschung/GRUPPENSTATISTIK.md.
 *
 *   node scripts/gruppenunsicherheit.mjs
 *
 * Teil 1 rechnet das Wilson-Intervall, Teil 2 simuliert mit festem Startwert:
 * wie oft landet jemand im falschen Viertel, allein weil die Gruppe endlich ist
 * oder der Messwert schwankt. Ändert nichts an der App.
 */
const Z = 1.96
export function wilson(p, n) {
  const s = 1 + Z ** 2 / n
  const m = (p + Z ** 2 / (2 * n)) / s
  const h = (Z * Math.sqrt((p * (1 - p)) / n + Z ** 2 / (4 * n * n))) / s
  return [m - h, m + h]
}
let a = 20261223
const zufall = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const normal = () => Math.sqrt(-2 * Math.log(1 - zufall())) * Math.cos(2 * Math.PI * zufall())
/** Normalverteilung, auf 1e-7 (Abramowitz und Stegun 26.2.17). */
const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const p = 0.3989422804014327 * Math.exp((-z * z) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z >= 0 ? 1 - p : p }
const umkehr = (p) => { let [lo, hi] = [-8, 8]; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (phi(m) < p) lo = m; else hi = m } return (lo + hi) / 2 }
const quantil = (s, p) => { const h = (s.length - 1) * p; const i = Math.floor(h); return s[i] + (h - i) * ((s[i + 1] ?? s[i]) - s[i]) }
const viertel = (p) => Math.min(3, Math.floor(p * 4))
const r = (x) => (x * 100).toFixed(1)

console.log('1. 95-%-Bereich des Rangs (Wilson)')
for (const n of [30, 50, 120, 200, 400, 1000, 10000]) console.log(String(n).padStart(6), [0.05, 0.1, 0.25, 0.5, 0.75].map((p) => `P${p * 100}: ${wilson(p, n).map(r).join('–')}`).join('  '))

const GRUPPEN = 4000, PERSONEN = 50
console.log('\n2. Falsches Viertel in % (nur Gruppengrösse / dazu Messfehler bei ICC 0,95 / 0,90 / 0,80)')
for (const n of [30, 50, 120, 200, 400, 1000]) {
  const falsch = [0, 0, 0, 0]
  for (let g = 0; g < GRUPPEN; g++) {
    const s = Float64Array.from({ length: n }, normal).sort()
    const q = [0.25, 0.5, 0.75].map((p) => quantil(s, p))
    for (let k = 0; k < PERSONEN; k++) {
      const x = normal()
      const wahr = viertel(phi(x))
      ;[1, 0.95, 0.9, 0.8].forEach((icc, i) => {
        // Gruppe und Person sind gleich fehlerhaft gemessen: beobachtet = wahr·√ICC + Fehler·√(1−ICC).
        const beobachtet = icc === 1 ? x : x * Math.sqrt(icc) + normal() * Math.sqrt(1 - icc)
        if (q.filter((v) => beobachtet >= v).length !== wahr) falsch[i]++
      })
    }
  }
  console.log(String(n).padStart(6), falsch.map((f) => r(f / (GRUPPEN * PERSONEN))).join(' / '))
}

console.log('\n3. Fehler der geraden Linie zwischen den Marken (Normalverteilung, grösster Betrag in Perzentilpunkten)')
for (const marken of [[10, 25, 50, 75, 90], [5, 10, 25, 50, 75, 90, 95], [10, 20, 30, 40, 50, 60, 70, 80, 90]]) {
  let max = 0
  for (let i = 1; i < marken.length; i++) {
    const [p0, p1] = [marken[i - 1], marken[i]]; const [x0, x1] = [p0, p1].map((p) => umkehr(p / 100))
    for (let t = 0; t <= 1; t += 0.01) max = Math.max(max, Math.abs(p0 + t * (p1 - p0) - phi(x0 + t * (x1 - x0)) * 100))
  }
  console.log(`   ${marken.join('/')}: ${max.toFixed(1)}`)
}

console.log('\n4. Rang aus Mittel und Streuung, wenn die Werte schief verteilt sind (logarithmisch normal), wahrer Rang -> errechneter')
for (const s of [0.1, 0.2, 0.3, 0.5]) {
  const m = Math.exp(s * s / 2), sd = m * Math.sqrt(Math.exp(s * s) - 1)
  console.log(`   Variationskoeffizient ${r(sd / m)} %:`, [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95].map((p) => `P${Math.round(p * 100)}->${(phi((Math.exp(s * umkehr(p)) - m) / sd) * 100).toFixed(1)}`).join('  '))
}
