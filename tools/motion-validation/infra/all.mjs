#!/usr/bin/env node
// Zentraler Startbefehl der R13-Pipeline: `npm run motion:all`.
//
// Ruft die Einzelschritte der Reihe nach als npm-Befehle `motion:<schritt>` auf. Jeder Schritt
// bleibt einzeln aufrufbar (`npm run motion:<schritt>`). Gibt es einen Schritt noch nicht in
// package.json (die anderen Pakete legen ihn an), wird er übersprungen und gemeldet – der Lauf
// bricht deswegen nicht ab.
//
// Optionen:
//   --nur a,b        nur diese Schritte
//   --ab schritt     ab diesem Schritt
//   --bis schritt    bis zu diesem Schritt
//   --schritt name   genau einen Schritt (für dvc.yaml), schreibt den Stempel nach --stempel
//   --stempel DATEI  Stempeldatei (JSON) für den Einzelschritt
//   --trocken        nur zeigen, was liefe
//   --weiter         bei Fehler mit dem nächsten Schritt weitermachen (Std.: anhalten)
//
// Protokoll: $KYDON_DATEN/_ergebnisse/laeufe/<zeit>.json (Std. KYDON_DATEN=/home/user/kydon-daten).
// Ressourcen: Kindprozesse laufen mit `nice -n 10`; Arbeiterzahl kommt über KYDON_ARBEITER.

import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SCHRITTE = ['sources', 'download', 'verify', 'import', 'annotate', 'extract', 'benchmark', 'compare', 'report']

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'

export function vorhandeneSkripte() {
  return JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).scripts || {}
}

export function plane(argv, skripte = vorhandeneSkripte()) {
  const wert = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined }
  let liste = [...SCHRITTE]
  const nur = wert('nur'), ab = wert('ab'), bis = wert('bis'), einzel = wert('schritt')
  for (const s of [ab, bis, einzel, ...(nur ? nur.split(',') : [])].filter(Boolean))
    if (!SCHRITTE.includes(s)) throw new Error(`Unbekannter Schritt: ${s} (bekannt: ${SCHRITTE.join(', ')})`)
  if (einzel) liste = [einzel]
  if (nur) liste = liste.filter((s) => nur.split(',').includes(s))
  if (ab) liste = liste.slice(liste.indexOf(ab))
  if (bis) liste = liste.slice(0, liste.indexOf(bis) + 1)
  return liste.map((s) => ({ schritt: s, befehl: `motion:${s}`, vorhanden: Boolean(skripte[`motion:${s}`]) }))
}

function main() {
  const argv = process.argv.slice(2)
  const trocken = argv.includes('--trocken') || argv.includes('--dry-run')
  const weiter = argv.includes('--weiter')
  const si = argv.indexOf('--stempel')
  const stempel = si >= 0 ? argv[si + 1] : undefined
  const plan = plane(argv)
  const env = { ...process.env, KYDON_DATEN: DATEN, KYDON_ARBEITER: process.env.KYDON_ARBEITER || String(Math.max(1, cpus().length - 1)) }
  const lauf = { start: new Date().toISOString(), daten: DATEN, arbeiter: Number(env.KYDON_ARBEITER), trocken, schritte: [] }

  for (const p of plan) {
    const e = { schritt: p.schritt, befehl: `npm run ${p.befehl}` }
    if (!p.vorhanden) {
      e.status = 'übersprungen'
      e.grund = `${p.befehl} fehlt in package.json (Schritt noch nicht angelegt)`
      console.log(`○ ${p.schritt}: übersprungen – ${e.grund}`)
    } else if (trocken) {
      e.status = 'geplant'
      console.log(`· ${p.schritt}: würde laufen: ${e.befehl}`)
    } else {
      console.log(`▶ ${p.schritt}: ${e.befehl}`)
      const t = Date.now()
      const r = spawnSync('nice', ['-n', '10', 'npm', 'run', '--silent', p.befehl], { cwd: REPO, env, stdio: 'inherit' })
      e.sekunden = Math.round((Date.now() - t) / 100) / 10
      e.exitcode = r.status
      e.status = r.status === 0 ? 'ok' : 'fehler'
      console.log(`${r.status === 0 ? '✓' : '✗'} ${p.schritt} (${e.sekunden} s)`)
    }
    lauf.schritte.push(e)
    if (e.status === 'fehler' && !weiter) break
  }
  lauf.ende = new Date().toISOString()
  lauf.ok = lauf.schritte.every((s) => s.status !== 'fehler')

  if (!trocken) {
    try {
      const ordner = join(DATEN, '_ergebnisse', 'laeufe')
      mkdirSync(ordner, { recursive: true })
      writeFileSync(join(ordner, `${lauf.start.replace(/[:.]/g, '-')}.json`), JSON.stringify(lauf, null, 1))
    } catch (err) {
      console.warn(`Protokoll nicht geschrieben: ${err.message}`)
    }
  }
  if (stempel) {
    mkdirSync(dirname(resolve(stempel)), { recursive: true })
    // Stempel ohne Zeitangabe: gleicher Stand → gleicher Inhalt (für DVC)
    writeFileSync(stempel, JSON.stringify(lauf.schritte.map(({ schritt, befehl, status, grund }) => ({ schritt, befehl, status, grund })), null, 1) + '\n')
  }
  const fehlend = lauf.schritte.filter((s) => s.status === 'übersprungen').map((s) => s.schritt)
  if (fehlend.length) console.log(`Hinweis: noch nicht angelegt: ${fehlend.join(', ')}`)
  process.exit(lauf.ok ? 0 : 1)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main() } catch (err) { console.error(err.message); process.exit(2) }
}
