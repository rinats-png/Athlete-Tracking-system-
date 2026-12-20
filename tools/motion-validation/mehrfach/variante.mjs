/**
 * Varianten laden (R13.20-V). Eine Variante ist ein ES-Modul mit
 *
 *   export const name: string
 *   export function zaehle(bilder, { regel, seitenverhaeltnis }) →
 *     { ereignisse: number[], wdh?: { startT, turnT, endT }[], abgelehnt?: string | null, verworfen?: … }
 *
 * `.mjs`/`.js` wird direkt geladen, `.ts` mit esbuild gebündelt. Importe
 * `@kydon/<pfad>` zeigen dabei auf `<kydonWurzel>/src/<pfad>` — Standard ist
 * dieses Repository, mit `--kydon-wurzel` ein anderer Stand (z. B. ein
 * `git worktree` vor R12.19). Bündel liegen im temporären Ordner, benannt
 * nach dem Hash der Quellen, und werden nur bei Änderungen neu gebaut.
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HIER = path.dirname(fileURLToPath(import.meta.url))
export const WURZEL = path.resolve(HIER, '../../..')

function tsDateien(ordner) {
  if (!existsSync(ordner)) return []
  const out = []
  for (const n of readdirSync(ordner)) {
    const p = path.join(ordner, n)
    if (statSync(p).isDirectory()) out.push(...tsDateien(p))
    else if (/\.tsx?$/.test(p)) out.push(p)
  }
  return out
}

/** Hash über Einstieg, src/domain und src/data des Stands sowie tests/motion (Generator). */
export function quellHash(einstieg, kydonWurzel = WURZEL, mitTests = false) {
  const h = createHash('sha256')
  const dateien = [...tsDateien(path.join(kydonWurzel, 'src/domain')), ...tsDateien(path.join(kydonWurzel, 'src/data')), ...(mitTests ? tsDateien(path.join(WURZEL, 'tests/motion')) : []), einstieg].sort()
  for (const p of dateien) {
    h.update(p.startsWith(kydonWurzel) ? path.relative(kydonWurzel, p) : path.relative(WURZEL, p))
    h.update(readFileSync(p))
  }
  return h.digest('hex').slice(0, 16)
}

const kydonPlugin = (kydonWurzel) => ({
  name: 'kydon-wurzel',
  setup(build) {
    build.onResolve({ filter: /^@kydon\// }, (a) => {
      const basis = path.join(kydonWurzel, 'src', a.path.slice('@kydon/'.length))
      for (const k of [basis, `${basis}.ts`, `${basis}.tsx`, path.join(basis, 'index.ts')]) if (existsSync(k) && statSync(k).isFile()) return { path: k }
      return { errors: [{ text: `${a.path} nicht in ${kydonWurzel}/src gefunden` }] }
    })
  },
})

/** Eine TypeScript-Datei bündeln und laden. */
export async function ladeTs(einstieg, { kydonWurzel = WURZEL, mitTests = false } = {}) {
  const hash = quellHash(einstieg, kydonWurzel, mitTests)
  const ziel = path.join(os.tmpdir(), `kydon-r1320v-${path.basename(einstieg).replace(/\.tsx?$/, '')}-${hash}.mjs`)
  if (!existsSync(ziel)) {
    const { build } = await import('esbuild')
    await build({
      entryPoints: [einstieg],
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node20',
      outfile: ziel,
      tsconfig: existsSync(path.join(kydonWurzel, 'tsconfig.app.json')) ? path.join(kydonWurzel, 'tsconfig.app.json') : path.join(WURZEL, 'tsconfig.app.json'),
      plugins: [kydonPlugin(kydonWurzel)],
      logLevel: 'error',
    })
  }
  const mod = await import(pathToFileURL(ziel).href)
  return { mod, hash }
}

/**
 * Eine Variante laden. `angabe`: «kydon» (Brücke `kydon-variante.ts`), ein
 * Pfad zu `.ts`/`.mjs`/`.js`, oder ein schon geladenes Modul.
 */
export async function ladeVariante(angabe = 'kydon', { kydonWurzel = WURZEL } = {}) {
  if (angabe && typeof angabe === 'object') {
    if (typeof angabe.zaehle !== 'function') throw new Error('Variante ohne zaehle()')
    return { name: angabe.name ?? 'modul', zaehle: angabe.zaehle, herkunft: 'Modul', hash: null, kydonWurzel: null }
  }
  const datei = angabe === 'kydon' ? path.join(HIER, 'kydon-variante.ts') : path.resolve(angabe)
  if (!existsSync(datei)) throw new Error(`Variante ${angabe} nicht gefunden`)
  let mod
  let hash
  if (/\.tsx?$/.test(datei)) ({ mod, hash } = await ladeTs(datei, { kydonWurzel }))
  else {
    mod = await import(pathToFileURL(datei).href)
    hash = createHash('sha256').update(readFileSync(datei)).digest('hex').slice(0, 16)
  }
  if (typeof mod.zaehle !== 'function') throw new Error(`${datei}: exportiert keine Funktion zaehle()`)
  return { name: mod.name ?? path.basename(datei), zaehle: mod.zaehle, herkunft: path.relative(WURZEL, datei), hash, kydonWurzel: path.resolve(kydonWurzel) }
}
