/** R13.22-S · Tabelle je Gruppe und Variante aus Lauf-Dateien. node bericht.mjs ergebnis1.json [ergebnis2.json ...] */
import { readFileSync } from 'node:fs'
const dateien = process.argv.slice(2)
const alle = dateien.flatMap((d) => JSON.parse(readFileSync(d, 'utf8')).ergebnis)
const tab = {}
for (const r of alle) {
  const g = (tab[`${r.gruppe}`] ??= { art: r.art })
  const e = (g[r.variante] ??= { n: 0, fp: 0, fpFaelle: 0, wahr: 0, tp: 0, fn: 0, min: 0 })
  e.n++; e.fp += r.falschPositiv; e.fpFaelle += r.falschPositiv > 0 ? 1 : 0; e.wahr += r.wahr; e.tp += r.korrekt; e.fn += r.uebersehen; e.min += r.dauerS / 60
}
const vs = [...new Set(alle.map((r) => r.variante))]
for (const art of ['negativ', 'positiv']) {
  console.log(`\n== ${art}`)
  const rows = []
  for (const [g, o] of Object.entries(tab)) if (o.art === art) rows.push([g, ...vs.map((v) => { const e = o[v]; return e ? (art === 'negativ' ? `${e.fp}/${e.fpFaelle}/${e.n}` : `tp${e.tp}/${e.wahr} fp${e.fp} fn${e.fn}`) : '-' })])
  console.log(['gruppe', ...vs].join('\t'))
  for (const r of rows) console.log(r.join('\t'))
}
