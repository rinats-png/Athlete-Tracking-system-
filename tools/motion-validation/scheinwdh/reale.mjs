/**
 * R13.22-S · Reale Entwicklungsdaten vorher/nachher: Mehrfach-Prüfsatz (M, F, S; nur Entwicklung und Kalibrierung)
 * und MyDeadlift (Entwicklungsgruppe). Verdichtet die Berichte von
 *   KYDON_RUHE=aus node ../mehrfach/index.mjs --variante scheinwdh/pruefsatz-variante.ts --name s-ohne-ruhe --gruppen entwicklung,kalibrierung
 *   node ../mehrfach/index.mjs --variante scheinwdh/pruefsatz-variante.ts --name s-mit-ruhe --gruppen entwicklung,kalibrierung
 *   node mydeadlift.mjs --aus md.json
 * zu einer kleinen Datei (nur Kennzahlen, keine Rohdaten) und einem Dashboard-Bericht.
 *   node reale.mjs --md md.json --aus ../../../docs/r13/r13-22-s/reale-daten.json [--berichte ordner]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DATEN } from '../varianten/daten.mjs'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d }
const lies = (n) => JSON.parse(readFileSync(path.join(DATEN, '_ergebnisse/r13-20v', n, 'bericht.json'), 'utf8'))
const faelle = (n) => JSON.parse(readFileSync(path.join(DATEN, '_ergebnisse/r13-20v', n, 'faelle.json'), 'utf8'))
const alt = lies('s-ohne-ruhe'), neu = lies('s-mit-ruhe')
const fa = faelle('s-ohne-ruhe'), fn = faelle('s-mit-ruhe')
const out = { art: 'r13-22-s-reale-daten', pruefsatz: neu.pruefsatz, negativ: {}, positiv: {}, geaendert: [], mydeadlift: null }
for (const h of Object.keys(alt.negativ)) {
  const g = (b) => ({ faelle: b.negativ[h].gesamt.faelle, personen: b.negativ[h].gesamt.personen, mitZaehlung: b.negativ[h].gesamt.mitZaehlung, fehlzaehlrate: b.negativ[h].gesamt.fehlzaehlrate, wilson: b.negativ[h].gesamt.wilson, bootstrapPerson: b.negativ[h].gesamt.bootstrapPerson, zaehlungen: b.negativ[h].gesamt.zaehlungen, abgelehnt: b.negativ[h].gesamt.abgelehnt })
  out.negativ[h] = { alt: g(alt), neu: g(neu) }
}
for (const h of Object.keys(alt.positiv)) {
  const g = (b) => { const p = b.positiv[h].gesamt; return { saetze: p.saetze, personen: p.personen, wahr: p.wahr, korrekt: p.korrekt, falschPositiv: p.falschPositiv, uebersehen: p.uebersehen, exakt: p.exakt.anteil, exaktWilson: p.exakt.wilson, trefferquote: p.trefferquote, f1: p.f1 } }
  out.positiv[h] = { alt: g(alt), neu: g(neu) }
}
const m = new Map(fn.map((x) => [x.id, x]))
for (const x of fa) {
  const y = m.get(x.id)
  if (x.erkannt !== y.erkannt || x.korrekt !== y.korrekt) out.geaendert.push({ herkunft: x.herkunft, klasse: x.klasse, kategorie: x.kategorie, regel: x.regel, wahr: x.wahr, erkanntAlt: x.erkannt, erkanntNeu: y.erkannt, korrektAlt: x.korrekt, korrektNeu: y.korrekt })
}
const md = arg('md', null)
if (md) {
  const rs = JSON.parse(readFileSync(md, 'utf8'))
  const kenn = (q, f) => { const xs = rs.filter((r) => r.quelle === q); return { videos: xs.length, exakt: xs.filter((r) => r[f] === r.soll).length, ueber: xs.reduce((s, r) => s + Math.max(0, r[f] - r.soll), 0), unter: xs.reduce((s, r) => s + Math.max(0, r.soll - r[f]), 0) } }
  out.mydeadlift = Object.fromEntries(['mediapipe', 'rtmpose'].map((q) => [q, { alt: kenn(q, 'ohne'), neu: kenn(q, 'mit') }]))
}
const aus = arg('aus', null)
if (aus) { mkdirSync(path.dirname(aus), { recursive: true }); writeFileSync(aus, JSON.stringify(out, null, 1) + '\n') }
const berichte = arg('berichte', null)
if (berichte) {
  mkdirSync(berichte, { recursive: true })
  const eint = []
  for (const [h, v] of Object.entries(out.negativ)) eint.push({ uebung: `negativ · ${h}`, metrik: 'Fehlzählrate (Fälle mit Zählung)', alt: v.alt.fehlzaehlrate, neu: v.neu.fehlzaehlrate, n: v.alt.faelle })
  for (const [h, v] of Object.entries(out.positiv)) eint.push({ uebung: `positiv · ${h}`, metrik: 'Trefferquote (nach Zeit)', alt: v.alt.trefferquote, neu: v.neu.trefferquote, n: v.alt.wahr })
  if (out.mydeadlift) for (const [q, v] of Object.entries(out.mydeadlift)) eint.push({ uebung: `MyDeadlift ${q}`, metrik: 'exakte Zahl', alt: v.alt.exakt / v.alt.videos, neu: v.neu.exakt / v.neu.videos, n: v.alt.videos })
  writeFileSync(path.join(berichte, 'r13-22-s-reale-daten-alt-neu.json'), JSON.stringify({ art: 'alt-neu', titel: 'R13.22-S: vor/nach Zyklus-Ruhe, reale Entwicklungsdaten', eintraege: eint }, null, 1))
}
console.log(JSON.stringify(out.negativ.real?.alt), '\n', JSON.stringify(out.negativ.real?.neu), '\n geändert:', out.geaendert.length, JSON.stringify(out.mydeadlift))
