/**
 * Lädt `bruecke.ts` bzw. `bruecke-sprung.ts` (echter KYDON-Code aus src/) über esbuild als ES-Modul.
 * Das Bündel liegt im temporären Ordner, benannt nach dem Hash der Quellen,
 * und wird nur neu gebaut, wenn sich eine der Quellen ändert.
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

/** Hash über die Quellen, die das Bündel enthält (src/domain, src/data, die Brücke). */
export function quellHash(datei = 'bruecke.ts') {
  const h = createHash('sha256')
  for (const p of [...tsDateien(path.join(WURZEL, 'src/domain')), ...tsDateien(path.join(WURZEL, 'src/data')), path.join(HIER, datei)].sort()) {
    h.update(path.relative(WURZEL, p))
    h.update(readFileSync(p))
  }
  return h.digest('hex').slice(0, 16)
}

export async function ladeBruecke(datei = 'bruecke.ts') {
  const hash = quellHash(datei)
  const ziel = path.join(os.tmpdir(), `kydon-r13b-${path.basename(datei, '.ts')}-${hash}.mjs`)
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
  return { ...mod, quellHash: hash }
}
