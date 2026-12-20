#!/usr/bin/env node
/**
 * motion:all — Gesamtlauf mit einem Befehl:
 *   [motion:sources → motion:download → motion:verify]  (R13-D, falls vorhanden)
 *   → motion:import → motion:extract → motion:benchmark → motion:report
 *
 *   npm run motion:all -- --datensatz mydeadlift [Optionen von laufzeit.mjs]
 *
 * Jeder Schritt ist wiederaufnehmbar (Zwischenspeicher, Prüfsummen); ein
 * zweiter Lauf rechnet nur, was sich geändert hat. Die Testgruppe bleibt
 * ohne --endtest gesperrt.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { WURZEL } from './lib/gemeinsam.mjs'

const args = process.argv.slice(2)
const skripte = JSON.parse(readFileSync(path.join(WURZEL, 'package.json'), 'utf8')).scripts
const schritte = ['motion:sources', 'motion:download', 'motion:verify', 'motion:import', 'motion:extract', 'motion:benchmark', 'motion:report']
for (const s of schritte) {
  if (!skripte[s]) {
    console.log(`— ${s}: nicht vorhanden, übersprungen`)
    continue
  }
  console.log(`▶ ${s}`)
  const r = spawnSync('npm', ['run', '--silent', s, '--', ...args], { cwd: WURZEL, stdio: 'inherit' })
  if (r.status !== 0) {
    console.error(`✖ ${s} endete mit ${r.status}`)
    process.exit(r.status ?? 1)
  }
}
