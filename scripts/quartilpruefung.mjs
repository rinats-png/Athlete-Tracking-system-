/**
 * Einordnung aller Vergleichsgruppen ab 120 Personen: Darf das Viertel in Worten stehen?
 * Urteil und Fundstelle je Quelle stammen aus dem Lesen der Originale
 * (docs/forschung/QUARTILPRUEFUNG.md), nicht aus den Feldern der App.
 *
 *   node scripts/quartilpruefung.mjs            schreibt docs/forschung/quartilpruefung.json
 *   node scripts/quartilpruefung.mjs --pruefen  vergleicht nur
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { personsOf } from '../src/domain/groupSize.ts'
import { REFERENCES } from '../src/data/references.ts'

const Z = 1.959963984540054
/** Wilson-Bereich in Perzentilpunkten: So weit kann der wahre Rang einer Viertelgrenze abweichen. */
const wilson = (p, n) => {
  const d = 1 + (Z * Z) / n
  const mitte = (p + (Z * Z) / 2 / n) / d
  const halb = (Z / d) * Math.sqrt((p * (1 - p)) / n + (Z * Z) / 4 / n / n)
  return [100 * (mitte - halb), 100 * (mitte + halb)]
}

const QUELLEN = [
  { praefix: 'opl-', art: 'direkt', urteil: 'viertel_in_worten', auflage: 'nur «innerhalb des Wettkampffelds»', fundstelle: 'Rohdatei, Stand 2026-12-19, selbst nachgerechnet' },
  { praefix: 'griff-genofit-', art: 'direkt', urteil: 'viertel_in_worten', auflage: 'als empirischer Vergleich mit Freiwilligen in Irland', fundstelle: 'Tab. 2 (P25, P50, P75)' },
  { praefix: 'klimmzug-aandstad-male', art: 'direkt', urteil: 'nur_median', auflage: 'Viertel erst, wenn P25 = 3 und P75 = 10 aus Tab. 1 im Bestand stehen', fundstelle: 'Tab. 1, Zeile Pull-ups, Fussnote a' },
  { praefix: 'klimmzug-aandstad-female', art: 'nur_p90_p95', urteil: 'nicht_zulaessig', auflage: 'Median 5 (2–10) in Tab. 1 gilt für waagrechte Klimmzüge', fundstelle: 'Tab. 1, Fussnote b' },
  { praefix: 'laktat4-schwesig-', art: 'direkt', urteil: 'nur_median', auflage: 'Viertel erst, wenn die App Stufendauer, Stufenhöhe und Steigung abfragt', fundstelle: 'Tab. 2, Spalte Total' },
  { praefix: 'wingate-nikolaidis-', art: 'direkt', urteil: 'nur_median', auflage: 'Viertel erst, wenn Bremsart abgefragt und Startart geklärt ist', fundstelle: 'Tab. 3, Mean power (W)' },
  { praefix: 'grip-dodds-', art: 'geglaettet', urteil: 'modellierte_referenz', auflage: '', fundstelle: 'Statistical analyses und Tab. 2, Fussnote (GAMLSS, BCCG)' },
  { praefix: 'grip-intl-', art: 'simuliert', urteil: 'modellierte_referenz', auflage: 'P25 und P75 fehlen in der Quelle', fundstelle: 'Methods (Monte Carlo, GAMLSS) und Tab. 2' },
  { praefix: 'vo2max-hunt3-', art: 'mittel_sd', urteil: 'nicht_zulaessig', auflage: 'nur Abstand zum Mittelwert', fundstelle: 'Tab. 2' },
  { praefix: 'cmj-koivunen-', art: 'mittel_sd', urteil: 'nicht_zulaessig', auflage: 'nur Abstand zum Mittelwert', fundstelle: 'Tab. 2' },
  { praefix: 'fv-ergometer-', art: 'mittel_sd', urteil: 'nicht_zulaessig', auflage: 'nur Abstand zum Mittelwert', fundstelle: 'Tab. 1, Pmax (W)' },
  { praefix: 'klimmzugband-nnyfs-', art: 'mittel_se', urteil: 'nicht_zulaessig', auflage: 'nur Abstand zum Mittelwert', fundstelle: 'Datentabelle zu Fig. 3 (db139_table.pdf)' },
  { praefix: 'shuttle55-quebec-', art: 'mittel_sd', urteil: 'nicht_zulaessig', auflage: 'nur Abstand zum Mittelwert; Kurven in Fig. 2 und 3 sind geglättet (LMS)', fundstelle: 'Methods (Statistik), Fig. 2 und 3; Werte je Alter in der Zusatzdatei nicht nachgelesen' },
]

const opl = JSON.parse(readFileSync(new URL('../docs/forschung/referenzdb/werte/openpowerlifting.json', import.meta.url), 'utf-8')).gruppen
const rund = (x) => Math.round(x * 100) / 100

/** 95-%-Bereich der drei Viertelgrenzen in der Einheit des Tests. */
function grenzbereiche(e, n) {
  const stellen = e.percentileAnchors
  const wert = (p) => {
    const i = stellen.findIndex((s) => s >= p)
    if (i <= 0) return stellen[0] === p ? e.values[0] : null
    const anteil = (p - stellen[i - 1]) / (stellen[i] - stellen[i - 1])
    return e.values[i - 1] + anteil * (e.values[i] - e.values[i - 1])
  }
  return [0.25, 0.5, 0.75].map((p) => wilson(p, n).map((r) => { const w = wert(r); return w == null ? null : rund(w) }))
}

const gruppen = REFERENCES.filter((e) => personsOf(e) >= 120).map((e) => {
  const q = QUELLEN.filter(({ praefix }) => e.id?.startsWith(praefix))
  if (q.length !== 1) throw new Error(`${e.id}: ${q.length} Zuordnungen`)
  const { praefix, ...rest } = q[0]
  const n = personsOf(e)
  let grenzen = null
  if (praefix === 'opl-') {
    const g = opl.filter((x) => x.test === e.testSlug && x.n === n && x.zurueck_grund === null && x.alter_von === e.ageMin && x.p50 === e.values[e.percentileAnchors.indexOf(50)] && x.geschlecht === (e.sex === 'male' ? 'm' : 'w'))
    if (!g.length || !g.every((x) => JSON.stringify(x.ki95) === JSON.stringify(g[0].ki95))) throw new Error(`${e.id}: Bereich nicht eindeutig (${g.length})`)
    grenzen = ['p25', 'p50', 'p75'].map((p) => g[0].ki95[p])
  } else if (rest.art === 'direkt' && e.percentileAnchors.includes(25)) grenzen = grenzbereiche(e, n)
  return { id: e.id, test: e.testSlug, geschlecht: e.sex, alter: [e.ageMin, e.ageMax], personen: n, ...rest, ...(grenzen && { grenzen_95: grenzen }) }
}).sort((a, b) => (a.id < b.id ? -1 : 1))

const text = `[\n${gruppen.map((g) => `  ${JSON.stringify(g)}`).join(',\n')}\n]\n`
const ziel = new URL('../docs/forschung/quartilpruefung.json', import.meta.url)
if (process.argv.includes('--pruefen')) {
  if (readFileSync(ziel, 'utf-8') !== text) throw new Error('quartilpruefung.json entspricht nicht dem Bestand')
} else writeFileSync(ziel, text)
const zaehl = {}
for (const g of gruppen) zaehl[g.urteil] = (zaehl[g.urteil] ?? 0) + 1
console.log(gruppen.length, zaehl)
