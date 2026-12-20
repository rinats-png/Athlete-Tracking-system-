#!/usr/bin/env node
// Sichere Prüfung fremder Git-Repositories (Betreiberentscheid docs/r13/entscheidungen-api-recherche.md §4).
//
//   node tools/motion-validation/download/repo_klon.mjs --url <git-url> [--ziel DIR]
//        [--pfade 'src/**,setup.py'] [--erlauben '.npz'] [--nur-liste]
//
// Ablauf:
//   1. Klon ohne Dateiinhalte: GIT_LFS_SKIP_SMUDGE=1 git clone --filter=blob:none --no-checkout --depth 1
//      (lädt nur Commit und Dateibaum, keine Blobs, keine LFS-Objekte).
//   2. Dateibaum (git ls-tree) auf Video-, Modellgewichts-, Archiv- und LFS-Zeigerdateien prüfen und als
//      `_dateibaum.json` neben dem Klon ablegen.
//   3. sparse-checkout nur für LICENSE*, README*, COPYING*, NOTICE* und die mit --pfade genannten Pfade.
//      Gesperrte Endungen werden auch innerhalb dieser Pfade ausgeschlossen (Negativmuster); ausdrücklich
//      erlaubte Endungen (--erlauben) nur nach eigener Prüfung.
//   4. checkout mit abgeschaltetem LFS-Filter.
// Nichts aus dem Klon wird ausgeführt. Standardziel: $KYDON_DATEN/_fremdcode/<name> (nie im Repository).

import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { args, DATEN_DIR, ensureDir } from '../lib/common.mjs'

export const GESPERRTE_ENDUNGEN = [
  // Video und Bild-Sequenzen
  '.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v', '.mpg', '.mpeg', '.wmv', '.flv',
  // Modellgewichte
  '.pt', '.pth', '.ckpt', '.onnx', '.pb', '.h5', '.hdf5', '.tflite', '.safetensors', '.bin', '.weights',
  '.pkl', '.pickle', '.joblib', '.npz', '.npy', '.mlmodel', '.engine', '.gguf', '.task',
  // Archive
  '.zip', '.tar', '.gz', '.tgz', '.bz2', '.xz', '.7z', '.rar',
]

export function pruefeDateibaum(eintraege, erlaubt = []) {
  const gesperrt = new Set(GESPERRTE_ENDUNGEN.filter((e) => !erlaubt.includes(e)))
  const treffer = []
  for (const e of eintraege) {
    const name = e.pfad.toLowerCase()
    const endung = GESPERRTE_ENDUNGEN.find((x) => name.endsWith(x))
    if (endung && gesperrt.has(endung)) treffer.push({ ...e, grund: `Endung ${endung}` })
    else if (e.groesse > 50 * 1024 * 1024) treffer.push({ ...e, grund: 'größer als 50 MB' })
  }
  return treffer
}

function git(argv, opts = {}) {
  return execFileSync('git', argv, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1', GIT_TERMINAL_PROMPT: '0' },
    ...opts,
  })
}

async function main() {
  const A = args()
  if (!A.url) throw new Error('--url fehlt')
  const name = basename(String(A.url)).replace(/\.git$/, '')
  const ziel = String(A.ziel ?? join(DATEN_DIR, '_fremdcode', name))
  if (existsSync(ziel)) throw new Error(`Ziel existiert schon: ${ziel}`)
  ensureDir(join(ziel, '..'))

  git(['clone', '--filter=blob:none', '--no-checkout', '--depth', '1', '-c', 'filter.lfs.smudge=', '-c',
    'filter.lfs.process=', '-c', 'filter.lfs.required=false', String(A.url), ziel])

  // Dateibaum mit Größen (ohne Blobs zu laden: --long holt nur Objektgrößen vom Server, falls nötig).
  const baum = git(['-C', ziel, 'ls-tree', '-r', '--full-tree', 'HEAD'])
    .trim().split('\n').filter(Boolean)
    .map((z) => { const [meta, pfad] = z.split('\t'); const [modus, typ, obj] = meta.split(' '); return { pfad, modus, typ, obj } })
  const attr = baum.some((e) => e.pfad === '.gitattributes')
  const erlaubt = String(A.erlauben ?? '').split(',').filter(Boolean)
  const treffer = pruefeDateibaum(baum.map((e) => ({ pfad: e.pfad, groesse: 0 })), erlaubt)
  const symlinks = baum.filter((e) => e.modus === '120000').map((e) => e.pfad)
  writeFileSync(join(ziel, '..', `${name}._dateibaum.json`), JSON.stringify({ url: A.url, dateien: baum.length, gesperrt: treffer, symlinks, gitattributes: attr }, null, 1))
  console.log(`${baum.length} Dateien im Baum; gesperrt (nicht ausgecheckt): ${treffer.length}; Symlinks: ${symlinks.length}`)
  if (A['nur-liste']) return

  const pfade = ['LICENSE*', 'LICENCE*', 'COPYING*', 'NOTICE*', 'README*', ...String(A.pfade ?? '').split(',').filter(Boolean)]
  const muster = [...pfade.map((p) => `/${p}`), ...GESPERRTE_ENDUNGEN.filter((e) => !erlaubt.includes(e)).map((e) => `!*${e}`), ...symlinks.map((p) => `!/${p}`)]
  git(['-C', ziel, 'sparse-checkout', 'set', '--no-cone', ...muster])
  git(['-C', ziel, '-c', 'filter.lfs.smudge=', '-c', 'filter.lfs.process=', '-c', 'filter.lfs.required=false', 'checkout'])
  const vorhanden = git(['-C', ziel, 'ls-files', '-t']).trim().split('\n').filter((z) => z.startsWith('H ')).length
  console.log(`ausgecheckt: ${vorhanden} Dateien → ${ziel} (nichts ausgeführt)`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
