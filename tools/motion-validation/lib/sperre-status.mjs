#!/usr/bin/env node
// npm run motion:sperre — Status der Testsperre: Aufteilung (nur Zählwerte),
// Kette des Freigabeprotokolls und Stand des Parameterabschlusses.
// Öffnet keine Datensatzdatei und liest keine Ergebnisse.
import { existsSync } from 'node:fs'
import { AUFTEILUNG_PFAD, PARAMETERABSCHLUSS_PFAD, datenDirStandard, ladeAufteilung, protokollPfadStandard, pruefeParameterabschluss, pruefeProtokoll } from './testsperre.mjs'
const a = ladeAufteilung(AUFTEILUNG_PFAD)
const ds = Object.entries(a.datensaetze)
console.log(`Aufteilung: ${AUFTEILUNG_PFAD}`)
console.log(`  Datensätze: ${ds.length}, davon Standard gesperrt: ${ds.filter(([, d]) => d.standard === 'unbekannt').length}, mit Testregeln: ${ds.filter(([, d]) => d.regeln.some((r) => r.gruppe === 'test')).length}`)
const protokoll = pruefeProtokoll(protokollPfadStandard(datenDirStandard()))
console.log(`Protokoll: ${protokollPfadStandard(datenDirStandard())} – ${protokoll.zeilen} Einträge, Kette ${protokoll.ok ? 'intakt' : 'GEBROCHEN'}`)
for (const f of protokoll.fehler.slice(0, 5)) console.log(`  Zeile ${f.zeile}: ${f.grund}`)
const pa = existsSync(PARAMETERABSCHLUSS_PFAD) ? pruefeParameterabschluss() : { ok: false, grund: 'nicht vorhanden' }
console.log(`Parameterabschluss: ${pa.ok ? 'geprüft' : 'NICHT verfügbar'} – ${pa.grund}`)
console.log(`Testfreigabe (--endtest): ${pa.ok ? 'möglich' : 'gesperrt, bis der Parameterabschluss vorliegt'}`)
