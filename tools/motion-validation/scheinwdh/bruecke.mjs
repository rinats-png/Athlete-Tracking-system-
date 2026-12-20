/**
 * R13.22-S · Lädt `kern.ts` (echter App-Code aus src/ + Prüfstand tests/motion)
 * über esbuild als ES-Modul. Bündel im temporären Ordner, benannt nach dem
 * Hash der Quellen (Muster wie varianten/bruecke.mjs).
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

export function quellHash(optionen = {}) {
  const h = createHash('sha256')
  const quellen = [...tsDateien(path.join(WURZEL, 'src/domain')), ...tsDateien(path.join(WURZEL, 'src/data')), ...tsDateien(path.join(WURZEL, 'tests/motion')), ...tsDateien(HIER)]
  if (optionen.ohneDomain) quellen.length = 0
  for (const p of quellen.sort()) {
    h.update(path.relative(WURZEL, p))
    h.update(readFileSync(p))
  }
  return h.digest('hex').slice(0, 16)
}

export async function ladeKern(datei = 'kern.ts') {
  const hash = quellHash()
  const ziel = path.join(os.tmpdir(), `kydon-r1322s-${path.basename(datei, '.ts')}-${hash}.mjs`)
  if (!existsSync(ziel)) {
    const { build } = await import('esbuild')
    await build({ entryPoints: [path.join(HIER, datei)], bundle: true, platform: 'node', format: 'esm', target: 'node20', outfile: ziel, tsconfig: path.join(WURZEL, 'tsconfig.app.json'), logLevel: 'error' })
  }
  const mod = await import(pathToFileURL(ziel).href)
  return { ...mod, quellHash: hash }
}
