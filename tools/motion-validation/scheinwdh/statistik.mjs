/**
 * R13.22-S · Kennzahlen vorher/nachher aus Lauf-Dateien (`lauf.mjs`), getrennt nach Gruppe, Person, Übung.
 *
 *   node statistik.mjs --name keim5000 --alt h0.json,h1.json --neu hb0.json,hb1.json [--aus ergebnis.json] [--berichte ordner]
 *
 * «alt» = Variante `ohne_ruhe` (Stand vor R13.22-S, aus denselben Zählungen rekonstruiert), «neu» = `app` (Produkt).
 * Zählung nach Zeit (`vergleicheZaehlung`), nicht nach Anzahl: eine gezählte Scheinbewegung bei verworfener
 * echter Wiederholung ist falsch positiv UND übersehen. «Person» = Körperbau des Generators (kein Mensch).
 * Konfidenzintervalle: Wilson (Anteile), Bootstrap über Personen (Raten je Minute).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { clusterBootstrap, median, runde, wilson } from '../varianten/statistik.mjs'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d }
const lies = (liste, v) => liste.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')).ergebnis.filter((r) => r.variante === v))
const name = arg('name', 'lauf')
const alt = lies(arg('alt'), 'ohne_ruhe')
const neu = lies(arg('neu'), 'app')
const schl = (r) => `${r.id}|${r.regel}`
const mapNeu = new Map(neu.map((r) => [schl(r), r]))
const paare = alt.filter((r) => mapNeu.has(schl(r))).map((a) => ({ a, n: mapNeu.get(schl(a)) }))

const summe = (rs, k) => rs.reduce((s, r) => s + r[k], 0)
const minuten = (rs) => rs.reduce((s, r) => s + r.dauerS / 60, 0)
const gezaehlt = (r) => r.ereignisse.length

function negativ(rs) {
  const n = rs.length
  const mitFp = rs.filter((r) => r.falschPositiv > 0).length
  const fp = summe(rs, 'falschPositiv')
  return { faelle: n, fp, fpJeMin: runde(fp / Math.max(1e-9, minuten(rs)), 2), faelleMitFp: mitFp, anteilMitFp: wilson(mitFp, n) }
}
function positiv(rs) {
  const wahr = summe(rs, 'wahr'), tp = summe(rs, 'korrekt')
  // Zufällig richtige Summe: gleich viele gezählt wie wahr, aber nicht alle richtig zugeordnet.
  const zufaellig = rs.filter((r) => gezaehlt(r) === r.wahr && r.korrekt < r.wahr).length
  return { saetze: rs.length, wahr, korrekt: tp, trefferquote: wilson(tp, wahr), falschPositiv: summe(rs, 'falschPositiv'), uebersehen: summe(rs, 'uebersehen'), zufaelligRichtigeSumme: zufaellig, exakteSumme: rs.filter((r) => gezaehlt(r) === r.wahr).length }
}

const out = { name, art: 'r13-22-s-vorher-nachher', stand: 'synthetisch (Prüfstand, nur Generator)', fallRegelLaeufe: paare.length, negativ: { gruppen: {}, gesamt: {}, jePerson: {}, jeUebung: {} }, positiv: { gruppen: {}, gesamt: {} } }
const gruppen = [...new Set(paare.map((p) => p.a.gruppe))]
for (const art of ['negativ', 'positiv']) {
  const f = art === 'negativ' ? negativ : positiv
  const teil = paare.filter((p) => p.a.art === art)
  for (const g of gruppen) {
    const ps = teil.filter((p) => p.a.gruppe === g)
    if (ps.length) out[art].gruppen[g] = { alt: f(ps.map((p) => p.a)), neu: f(ps.map((p) => p.n)) }
  }
  out[art].gesamt = { alt: f(teil.map((p) => p.a)), neu: f(teil.map((p) => p.n)) }
}
// Je Person und je Übung (nur Negativsatz: Fehlzählungen je Minute), schlechteste Person, Median je Person.
const negP = paare.filter((p) => p.a.art === 'negativ')
for (const [feld, schluessel] of [['jePerson', (r) => r.person], ['jeUebung', (r) => r.regel]]) {
  const ks = [...new Set(negP.map((p) => schluessel(p.a)))].sort()
  for (const k of ks) {
    const ps = negP.filter((p) => schluessel(p.a) === k)
    out.negativ[feld][k] = { alt: negativ(ps.map((p) => p.a)), neu: negativ(ps.map((p) => p.n)) }
  }
}
const personen = Object.entries(out.negativ.jePerson)
const rate = (v) => v.fpJeMin
out.negativ.personenUebersicht = {
  personen: personen.length,
  alt: { schlechteste: Math.max(...personen.map(([, v]) => rate(v.alt))), median: median(personen.map(([, v]) => rate(v.alt))) },
  neu: { schlechteste: Math.max(...personen.map(([, v]) => rate(v.neu))), median: median(personen.map(([, v]) => rate(v.neu))) },
  einheit: 'Scheinwiederholungen je Minute',
}
const ci = (rs) => clusterBootstrap(rs, (p) => p.a.person, (zug) => summe(zug.map((p) => p.n), 'falschPositiv') / Math.max(1e-9, minuten(zug.map((p) => p.n))))
const ciAlt = (rs) => clusterBootstrap(rs, (p) => p.a.person, (zug) => summe(zug.map((p) => p.a), 'falschPositiv') / Math.max(1e-9, minuten(zug.map((p) => p.a))))
const seiten = negP.filter((p) => p.a.gruppe === 'seitenwechsel_ruhe')
out.negativ.seitenwechselRuheBootstrapPerson = { alt: ciAlt(seiten), neu: ci(seiten), einheit: 'Scheinwiederholungen je Minute', hinweis: 'Bootstrap über Körperbauten (Personen des Generators)' }

const aus = arg('aus', null)
if (aus) writeFileSync(aus, JSON.stringify(out, null, 1) + '\n')
const z = (v) => `${v.fp} FP (${v.faelleMitFp}/${v.faelle} Fälle)`
for (const [g, v] of Object.entries(out.negativ.gruppen)) console.log('neg', g.padEnd(20), z(v.alt), '→', z(v.neu))
console.log('neg gesamt'.padEnd(24), z(out.negativ.gesamt.alt), '→', z(out.negativ.gesamt.neu))
for (const [g, v] of Object.entries(out.positiv.gruppen)) console.log('pos', g.padEnd(20), `tp ${v.alt.korrekt}/${v.alt.wahr} fp ${v.alt.falschPositiv} fn ${v.alt.uebersehen}`, '→', `tp ${v.neu.korrekt}/${v.neu.wahr} fp ${v.neu.falschPositiv} fn ${v.neu.uebersehen}`)
console.log('Person (Scheinwdh./min) alt', JSON.stringify(out.negativ.personenUebersicht.alt), 'neu', JSON.stringify(out.negativ.personenUebersicht.neu))
console.log('Bootstrap Seitenwechsel', JSON.stringify(out.negativ.seitenwechselRuheBootstrapPerson))

// Dashboard-Berichte (Feld «art»), wenn ein Ordner angegeben ist.
const berichte = arg('berichte', null)
if (berichte) {
  mkdirSync(berichte, { recursive: true })
  const eint = []
  for (const [g, v] of Object.entries(out.negativ.gruppen)) eint.push({ uebung: `negativ · ${g}`, metrik: 'Scheinwiederholungen je Minute', alt: v.alt.fpJeMin, neu: v.neu.fpJeMin, n: v.alt.faelle })
  for (const [g, v] of Object.entries(out.positiv.gruppen)) eint.push({ uebung: `positiv · ${g}`, metrik: 'Trefferquote (nach Zeit zugeordnet)', alt: v.alt.trefferquote.p, neu: v.neu.trefferquote.p, n: v.alt.wahr })
  writeFileSync(path.join(berichte, `r13-22-s-${name}-alt-neu.json`), JSON.stringify({ art: 'alt-neu', titel: `R13.22-S: vor/nach Zyklus-Ruhe, synthetisch (${name})`, eintraege: eint }, null, 1))
}
