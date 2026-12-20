#!/usr/bin/env node
/**
 * Einstieg `npm run motion:referenz` (R13-B, R13-B2): `--datensatz m` (Standard,
 * Ermüdungs-Kniebeugen, Zenodo 23979972), `--datensatz o` (Niedersprung,
 * Zenodo 25172972), `--datensatz n` (ARKit gegen Vicon, Zenodo 6527283) oder
 * `--datensatz p` (FreeMoCap gegen Qualisys, Zenodo 23041223). Weitere
 * Argumente gehen an das jeweilige Auswerteskript.
 */
const i = process.argv.indexOf('--datensatz')
const ds = i > 0 ? process.argv[i + 1] : 'm'
const MODULE = { m: './m_auswerten.mjs', o: './o_auswerten.mjs', n: './n_auswerten.mjs', p: './p_auswerten.mjs' }
const mod = MODULE[ds] ? await import(MODULE[ds]) : null
if (!mod) {
  console.error(`Datensatz ${ds} unbekannt (m | o | n | p)`)
  process.exit(1)
}
await mod.main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
