/**
 * Eigene Referenzdatenbank: Rechenprobe mit KÜNSTLICHEN Daten.
 *
 * Gehört zu docs/forschung/EIGENE-REFERENZDATENBANK.md. Nicht eingebunden: kein
 * Teil der App, liest keine Nutzerdaten, schreibt nichts, kein Netz. Die Werte
 * stammen aus einem Zufallsgenerator mit festem Startwert (Mittel 100, SD 15).
 *
 *   node scripts/forschung/eigeneReferenzSim.mjs
 *
 * Drei Fragen: Wie genau ist ein Perzentil bei n Personen? Was ändert es, wenn
 * dieselbe Person mehrfach zählt? Was ändert es, wenn eher Gute mitmachen?
 */
const LAEUFE = 4000
const STUETZEN = [5, 10, 25, 50, 75, 90, 95]
/** Zahlen zum Rechnen, keine Festlegung: Mindestgrösse und Prüfer entscheidet das Konzept (§7). */
const GROESSEN = [30, 50, 100, 120, 200, 400, 1000]

let stand = 20261222
const zufall = () => {
  stand = (stand + 0x6d2b79f5) | 0
  let t = Math.imul(stand ^ (stand >>> 15), 1 | stand)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const normal = () => Math.sqrt(-2 * Math.log(1 - zufall())) * Math.cos(2 * Math.PI * zufall())
const mittel = (a) => a.reduce((s, x) => s + x, 0) / a.length

/** Normalverteilung, kumulativ (Abramowitz & Stegun 7.1.26). */
const phi = (z) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const p = 0.3989422804014327 * Math.exp((-z * z) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z >= 0 ? 1 - p : p
}
/** Wahrer Rang (in Prozent der Grundgesamtheit) eines Werts. */
const wahrerRang = (wert) => 100 * phi((wert - 100) / 15)

/** Perzentil nach Rang, linear zwischen den Nachbarn (Hyndman & Fan, Typ 6). */
export function perzentil(werte, p) {
  const a = [...werte].sort((x, y) => x - y)
  const r = (p / 100) * (a.length + 1)
  if (r < 1 || r > a.length) return null
  const i = Math.floor(r)
  return i === a.length ? a[i - 1] : a[i - 1] + (r - i) * (a[i] - a[i - 1])
}

/** Ein Wert je Person: die ERSTE gültige Messung. Der Bestwert würde Vielmesser bevorzugen. */
export function einWertJePerson(messungen) {
  const erste = new Map()
  for (const m of messungen) if (!erste.has(m.person) || m.folge < erste.get(m.person).folge) erste.set(m.person, m)
  return [...erste.values()].map((m) => m.wert)
}

/** Spanne des wahren Rangs, in der das geschätzte Perzentil in 90 % der Läufe liegt. */
function genauigkeit(n, p) {
  const raenge = []
  for (let i = 0; i < LAEUFE; i++) {
    const w = perzentil(Array.from({ length: n }, () => 100 + 15 * normal()), p)
    if (w != null) raenge.push(wahrerRang(w))
  }
  raenge.sort((a, b) => a - b)
  return [raenge[Math.floor(raenge.length * 0.05)], raenge[Math.floor(raenge.length * 0.95)]]
}

const f = (x) => x.toFixed(1)

console.log('1. Genauigkeit: wo ein geschätztes Perzentil wirklich liegt (90 % der Läufe)')
console.log('     n   ' + [5, 50, 95].map((p) => `P${p}`.padEnd(14)).join(''))
for (const n of GROESSEN) console.log(String(n).padStart(6) + '   ' + [5, 50, 95].map((p) => genauigkeit(n, p).map(f).join('–').padEnd(14)).join(''))

console.log('\n2. Mehrfachmessungen: 20 000 Personen, jede fünfte misst zehnmal und ist im Mittel 10 besser')
const messungen = []
for (let person = 0; person < 20000; person++) {
  const viel = person % 5 === 0
  const niveau = 100 + (viel ? 10 : 0) + 15 * normal()
  for (let folge = 0; folge < (viel ? 10 : 1); folge++) messungen.push({ person, folge, wert: niveau + 3 * normal() })
}
const alle = messungen.map((m) => m.wert)
const eins = einWertJePerson(messungen)
for (const p of [25, 50, 75]) console.log(`   P${p}: jede Messung zählt ${f(perzentil(alle, p))}, eine je Person ${f(perzentil(eins, p))}`)

console.log('\n3. Selbstauswahl: wer besser ist, macht eher mit (Teilnahme steigt von 5 auf 35 % über den Leistungsbereich)')
const freiwillig = []
while (freiwillig.length < 20000) {
  const w = 100 + 15 * normal()
  if (zufall() < 0.05 + 0.3 * phi((w - 100) / 15)) freiwillig.push(w)
}
for (const p of STUETZEN) console.log(`   angezeigtes P${p} ist in Wahrheit P${f(wahrerRang(perzentil(freiwillig, p)))}`)
const durchschnitt = (100 * freiwillig.filter((w) => w < 100).length) / freiwillig.length
console.log(`   wer genau durchschnittlich ist, bekäme Rang ${f(durchschnitt)} statt 50`)
console.log('   Mehr Teilnehmende ändern daran nichts: die Verzerrung bleibt bei jedem n gleich.')

// Selbstprüfung: scheitert, wenn eine der Rechnungen nicht mehr stimmt.
const pruefe = (ok, was) => { if (!ok) { console.error(`FEHLER: ${was}`); process.exitCode = 1 } }
pruefe(perzentil([1, 2, 3], 50) === 2, 'Median von 1, 2, 3')
pruefe(perzentil(Array.from({ length: 10 }, (_, i) => i), 5) === null, 'P5 aus zehn Werten darf es nicht geben')
pruefe(einWertJePerson([{ person: 1, folge: 1, wert: 9 }, { person: 1, folge: 0, wert: 4 }]).join() === '4', 'erste Messung zählt, nicht die beste')
pruefe(Math.abs(mittel(eins) - 102) < 0.5, 'Mittel der künstlichen Personen')
