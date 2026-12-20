#!/usr/bin/env node
/**
 * Einstieg `npm run motion:referenz` (R13-B): `--datensatz m` (Standard,
 * Ermüdungs-Kniebeugen, Zenodo 23979972) oder `--datensatz o` (Niedersprung,
 * Zenodo 25172972). Weitere Argumente gehen an das jeweilige Auswerteskript.
 */
const i = process.argv.indexOf('--datensatz')
const ds = i > 0 ? process.argv[i + 1] : 'm'
const mod = ds === 'o' ? await import('./o_auswerten.mjs') : ds === 'm' ? await import('./m_auswerten.mjs') : null
if (!mod) {
  console.error(`Datensatz ${ds} unbekannt (m | o)`)
  process.exit(1)
}
await mod.main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
