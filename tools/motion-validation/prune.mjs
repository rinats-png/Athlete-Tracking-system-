#!/usr/bin/env node
// npm run motion:prune -- --quelle A [--trocken]
// Entfernt geladene Archive, deren Inhalt nachweislich vollständig in einem
// bereits entpackten Archiv desselben Datensatzes enthalten ist (gleiche
// Menge von SHA-256 je Eintrag, gleiche Dateinamen). Grundlage sind die
// Eintragslisten aus download/zip_hashes.py in <datensatz>/analyse/.
// Im Manifest bleibt der Eintrag mit «entfernt» und Begründung stehen; die
// Original-Prüfsumme bleibt dokumentiert, ein erneuter Download ist möglich.

import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { args, DATEN_DIR, leseJson, MANIFEST_REPO_DIR, schreibeJson, zeit } from './lib/common.mjs'

const A = args()
const kennung = readdirSync(DATEN_DIR).find((d) => d === A.quelle || d.startsWith(`${A.quelle}-`))
if (!kennung) throw new Error(`Kein Datensatz für ${A.quelle}`)
const dir = join(DATEN_DIR, kennung)
const mPfad = join(dir, 'manifest.json')
const m = leseJson(mPfad)
if (!m) {
  console.log(`${kennung}: kein Manifest – nichts zu tun`)
  process.exit(0)
}
const liste = (zip) => {
  const p = join(dir, 'analyse', `${zip.replace(/\.zip$/i, '')}.hashes.json`)
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null
}
const signatur = (l) => l.map((e) => `${basename(e.pfad)}|${e.sha256}`).sort().join('\n')

const entpackt = Object.keys(m.entpackt ?? {})
for (const e of m.dateien.filter((x) => /\.zip$/i.test(x.pfad) && !entpackt.includes(x.pfad) && !x.entfernt)) {
  const l = liste(e.pfad)
  if (!l) { console.log(`${e.pfad}: keine Eintragsliste – übersprungen`); continue }
  const gleich = entpackt.find((ref) => liste(ref) && signatur(liste(ref)) === signatur(l))
  if (!gleich) { console.log(`${e.pfad}: Inhalt weicht ab – bleibt`); continue }
  console.log(`${e.pfad}: identisch mit ${gleich} (${l.length} Einträge) → ${A.trocken ? 'würde entfernt' : 'entfernt'}`)
  if (A.trocken) continue
  rmSync(join(dir, 'raw', e.pfad), { force: true })
  e.entfernt = { am: zeit(), grund: `Inhalt identisch mit ${gleich}: gleiche Dateinamen und SHA-256 aller ${l.length} Einträge` }
}
// --entpackte-archive: Archive löschen, deren Inhalt vollständig entpackt und je
// Datei mit SHA-256 in manifest.entpackt belegt ist (Platz für andere Agenten).
if (A['entpackte-archive']) {
  for (const e of m.dateien.filter((x) => m.entpackt?.[x.pfad] && !x.entfernt)) {
    const info = m.entpackt[e.pfad]
    if (!info.liste?.length || info.liste.some((d) => !d.sha256 && d.status !== 'vorhanden')) { console.log(`${e.pfad}: Entpackliste unvollständig – bleibt`); continue }
    console.log(`${e.pfad}: vollständig entpackt (${info.liste.length} Dateien) → ${A.trocken ? 'würde entfernt' : 'entfernt'}`)
    if (A.trocken) continue
    rmSync(join(dir, 'raw', e.pfad), { force: true })
    e.entfernt = { am: zeit(), grund: `vollständig entpackt nach ${info.ziel}; Original-Prüfsumme bleibt dokumentiert, erneuter Download möglich` }
  }
}
if (!A.trocken) schreibeJson(mPfad, m)

// Repo-Manifest (ohne Rohdaten) nachführen, damit «entfernt» auch dort steht.
const repoPfad = join(MANIFEST_REPO_DIR, `${kennung}.json`)
const repo = !A.trocken && leseJson(repoPfad)
if (repo?.dateien) {
  const nachPfad = new Map(m.dateien.map((e) => [e.pfad, e]))
  for (const r of repo.dateien) {
    const e = nachPfad.get(r.pfad) ?? m.dateien.find((x) => x.sha256 === r.sha256)
    if (e?.entfernt) r.entfernt = e.entfernt
  }
  schreibeJson(repoPfad, repo)
}
