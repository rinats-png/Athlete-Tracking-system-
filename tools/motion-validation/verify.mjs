#!/usr/bin/env node
// npm run motion:verify [-- --quelle B] [--schnell]
// Prüft die lokalen Dateien gegen manifest.json: vorhanden, Größe, SHA-256
// (und, wo die Quelle MD5 liefert, zusätzlich MD5). --schnell prüft nur Größe.
// Zusätzlich: entpackte Dateien gegen die beim Entpacken notierten SHA-256.

import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { args, DATEN_DIR, groesse, hashDatei, leseJson } from './lib/common.mjs'

const A = args()

async function pruefe(kennung) {
  const dir = join(DATEN_DIR, kennung)
  const m = leseJson(join(dir, 'manifest.json'))
  if (!m) return { kennung, status: 'kein Manifest' }
  let ok = 0
  const fehler = []
  for (const e of m.dateien) {
    const p = join(dir, 'raw', e.pfad)
    if (!existsSync(p)) {
      if (e.entfernt) { ok++; continue }
      fehler.push(`fehlt: ${e.pfad}`)
      continue
    }
    if (groesse(p) !== e.groesse) {
      fehler.push(`Größe: ${e.pfad}`)
      continue
    }
    if (!A.schnell) {
      const sha = await hashDatei(p, 'sha256')
      if (sha !== e.sha256) { fehler.push(`SHA-256: ${e.pfad}`); continue }
      if (e.pruefsumme?.algo === 'md5' && (await hashDatei(p, 'md5')) !== e.pruefsumme.wert) { fehler.push(`MD5: ${e.pfad}`); continue }
      if (e.pruefsumme?.algo === 'sha256' && sha !== e.pruefsumme.wert.toLowerCase()) { fehler.push(`Quell-SHA-256: ${e.pfad}`); continue }
    }
    ok++
  }
  let entpacktOk = 0
  for (const [, info] of Object.entries(m.entpackt ?? {})) {
    for (const d of info.liste ?? []) {
      const p = join(DATEN_DIR, info.ziel, d.pfad)
      if (!existsSync(p) || groesse(p) !== d.groesse) { fehler.push(`entpackt fehlt/Größe: ${info.ziel}/${d.pfad}`); continue }
      if (!A.schnell && d.sha256 && (await hashDatei(p)) !== d.sha256) { fehler.push(`entpackt SHA-256: ${d.pfad}`); continue }
      entpacktOk++
    }
  }
  return { kennung, dateien: m.dateien.length, ok, entpacktOk, fehler: fehler.length, beispiel: fehler.slice(0, 3).join('; ') }
}

const kennungen = A.quelle
  ? String(A.quelle).split(',').map((k) => readdirSync(DATEN_DIR).find((d) => d === k || d.startsWith(`${k}-`)) ?? k)
  : readdirSync(DATEN_DIR).filter((d) => !d.startsWith('_') && existsSync(join(DATEN_DIR, d, 'manifest.json')))
const erg = []
for (const k of kennungen) erg.push(await pruefe(k))
console.table(erg)
if (erg.some((e) => e.fehler)) process.exitCode = 1
