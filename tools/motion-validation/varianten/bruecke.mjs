/**
 * Lädt `kern.ts` bzw. `synthetik.ts` (echter KYDON-Code aus src/, Prüfstand
 * tests/motion) über esbuild als ES-Modul. Das Bündel liegt im temporären
 * Ordner, benannt nach dem Hash der Quellen, und wird nur neu gebaut, wenn
 * sich eine Quelle ändert (Muster wie referenz/bruecke.mjs).
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HIER = path.dirname(fileURLToPath(import.meta.url))
export const WURZEL = path.resolve(HIER, '../../..')

function tsDateien(ordner) {
  const out = []
  for (const n of readdirSync(ordner)) {
    const p = path.join(ordner, n)
    if (statSync(p).isDirectory()) out.push(...tsDateien(p))
    else if (p.endsWith('.ts')) out.push(p)
  }
  return out
}

/** Hash über die Quellen des Bündels (src/domain, src/data, tests/motion, varianten/*.ts). */
export function quellHash(datei = 'kern.ts') {
  const h = createHash('sha256')
  const quellen = [...tsDateien(path.join(WURZEL, 'src/domain')), ...tsDateien(path.join(WURZEL, 'src/data')), ...tsDateien(HIER)]
  if (datei !== 'kern.ts') quellen.push(...tsDateien(path.join(WURZEL, 'tests/motion')))
  for (const p of quellen.sort()) {
    h.update(path.relative(WURZEL, p))
    h.update(readFileSync(p))
  }
  return h.digest('hex').slice(0, 16)
}

/** Hash nur über den App-Code (src/domain, src/data): «welcher App-Stand». */
export function appHash() {
  const h = createHash('sha256')
  for (const p of [...tsDateien(path.join(WURZEL, 'src/domain')), ...tsDateien(path.join(WURZEL, 'src/data'))].sort()) {
    h.update(path.relative(WURZEL, p))
    h.update(readFileSync(p))
  }
  return h.digest('hex').slice(0, 16)
}

export async function ladeKern(datei = 'kern.ts') {
  const hash = quellHash(datei)
  const ziel = path.join(os.tmpdir(), `kydon-r1320k-${path.basename(datei, '.ts')}-${hash}.mjs`)
  if (!existsSync(ziel)) {
    const { build } = await import('esbuild')
    await build({
      entryPoints: [path.join(HIER, datei)],
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node20',
      outfile: ziel,
      tsconfig: path.join(WURZEL, 'tsconfig.app.json'),
      logLevel: 'error',
    })
  }
  const mod = await import(pathToFileURL(ziel).href)
  // Inhaltshash des Bündels: ändert sich nur, wenn sich gebündelter Code ändert (nicht bei
  // Änderungen an src/domain-Dateien, die der Zähler nicht einbindet). Schlüssel der Zwischenspeicher.
  const inhalt = createHash('sha256').update(readFileSync(ziel)).digest('hex').slice(0, 16)
  return { ...mod, quellHash: inhalt, dateiHash: hash }
}
