#!/usr/bin/env node
/**
 * motion:import — Manifest eines geladenen Datensatzes bilden (R13.4).
 *
 *   npm run motion:import -- --datensatz mydeadlift [--wurzel <ordner>]
 *   npm run motion:import -- --pruefe <datei>      Formaterkennung einer Datei
 *
 * Schreibt <KYDON_DATEN>/_manifeste/<datensatz>.json (außerhalb des Repos).
 * Das Manifest trägt Gruppen (Entwicklung/Test), Labels und Referenzen; die
 * Erkennung bekommt davon nichts (lib/auswahl.mjs).
 */
import path from 'node:path'
import { argumente, DATEN, MANIFESTE, schreibeJson } from '../lib/gemeinsam.mjs'
import { erkenneFormat, videoMeta } from './formate.mjs'

const ADAPTER = {
  mydeadlift: { modul: './mydeadlift.mjs', wurzel: path.join(DATEN, 'B-mydeadlift', 'raw') },
  multiview: { modul: './multiview.mjs', wurzel: path.join(DATEN, 'A-multiview-fitness') },
}

const arg = argumente()
if (arg.pruefe) {
  const f = erkenneFormat(arg.pruefe)
  console.log(JSON.stringify({ ...f, ...(f.art === 'video' ? { meta: videoMeta(arg.pruefe) } : {}) }, null, 2))
  process.exit(0)
}
arg.datensatz ??= process.env.KYDON_DATENSATZ ?? 'mydeadlift'
const a = ADAPTER[arg.datensatz]
if (!a) {
  console.error(`Unbekannter Datensatz «${arg.datensatz}». Bekannt: ${Object.keys(ADAPTER).join(', ')}`)
  process.exit(1)
}
const wurzel = path.resolve(arg.wurzel ?? a.wurzel)
const m = await (await import(a.modul)).manifest(wurzel)
m.wurzel = wurzel
const ziel = path.join(MANIFESTE, `${arg.datensatz}.json`)
schreibeJson(ziel, m, true)
const n = (g) => m.eintraege.filter((e) => e.gruppe === g).length
console.log(`${ziel}: ${m.eintraege.length} Videos — Entwicklung ${n('entwicklung')}${n('kalibrierung') ? `, Kalibrierung ${n('kalibrierung')}` : ''}${m.ausschluss ? `, ausgeschlossen ${m.ausschluss.videos} (${m.ausschluss.gruppen} Widerspruchsgruppen)` : ''}, Test ${n('test')} (gesperrt), unbekannt ${n('unbekannt')} (gesperrt)${m.csv !== undefined ? `; CSV ${m.csv ?? 'fehlt'} mit ${m.csvVideos} Videos` : ''}; Probleme ${m.probleme.length}`)
for (const p of m.probleme.slice(0, 10)) console.log(`  ${p.rel}: ${p.fehler}`)
