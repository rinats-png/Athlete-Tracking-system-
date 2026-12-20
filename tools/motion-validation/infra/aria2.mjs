#!/usr/bin/env node
// Download-Hülle um aria2c für die R13-Datenbeschaffung (R13-Nachtrag Nr. 7).
//
// Eigenschaften:
//   - fortsetzbar (--continue), Teil-Downloads bleiben liegen und werden fortgesetzt
//   - Prüfsumme je Datei (md5 / sha-1 / sha-256 …) mit --check-integrity
//   - keine Doppel-Downloads: liegt die Datei schon mit passender Prüfsumme da, wird sie übersprungen
//   - begrenzte Parallelität (Dateien gleichzeitig, Verbindungen je Server)
//   - Wiederholungen mit Wartezeit
//   - Platzprüfung vor dem Start (erwartete Größe + Reserve)
//   - Fehlerprotokoll als JSON-Zeilen (<ziel>/_download-fehler.jsonl) und aria2-Log
//
// Rückfall: Fehlt aria2c, meldet die Hülle das mit Exitcode 3; der Aufrufer (R13-D) nutzt dann
// seinen eigenen Range-Downloader.
//
// Nutzung als Modul:
//   import { ladeHerunter } from '../infra/aria2.mjs'
//   const bericht = await ladeHerunter([
//     { url, ziel: '/home/user/kydon-daten/zenodo/18399031', datei: 'a.zip',
//       pruefsumme: 'md5=394dda…', groesse: 10300 },
//   ], { parallel: 2 })
//
// Nutzung von der Kommandozeile:
//   node aria2.mjs --liste auftraege.json [--parallel 2] [--versuche 5] [--trocken]
//   node aria2.mjs --url URL --ziel DIR [--datei NAME] [--pruefsumme md5=…] [--groesse BYTES]
//
// Es werden keine Zugangsdaten verarbeitet; Seiten mit Anmeldung sind nicht Sache dieser Hülle.

import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, statfsSync, statSync, writeFileSync, appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Auszug aus «EXIT STATUS» der aria2c-Handbuchseite
const ARIA2_CODES = { 1: 'unbekannter Fehler', 2: 'Zeitüberschreitung', 3: 'Ressource nicht gefunden', 6: 'Netzwerkfehler', 9: 'zu wenig Speicherplatz', 13: 'Datei existiert schon', 19: 'Namensauflösung fehlgeschlagen', 22: 'HTTP-Antwort fehlerhaft', 24: 'HTTP-Anmeldung verlangt', 28: 'ungültige Option', 32: 'Prüfsumme passt nicht' }

const HASH_NAMEN = { md5: 'md5', 'sha-1': 'sha1', sha1: 'sha1', 'sha-256': 'sha256', sha256: 'sha256', 'sha-512': 'sha512', sha512: 'sha512' }

/** Prüft, ob aria2c vorhanden ist; liefert die Version oder null. */
export function aria2Version() {
  const r = spawnSync('aria2c', ['--version'], { encoding: 'utf8' })
  if (r.error || r.status !== 0) return null
  const m = /aria2 version (\S+)/.exec(r.stdout)
  return m ? m[1] : 'unbekannt'
}

/** 'md5=abc' → { algo: 'md5', aria2: 'md5', node: 'md5', wert: 'abc' } */
export function zerlegePruefsumme(text) {
  if (!text) return null
  const i = text.indexOf('=')
  if (i < 1) throw new Error(`Prüfsumme ohne Verfahren: ${text} (erwartet z. B. md5=…, sha-256=…)`)
  const algo = text.slice(0, i).toLowerCase()
  const node = HASH_NAMEN[algo]
  if (!node) throw new Error(`Unbekanntes Prüfsummenverfahren: ${algo}`)
  const aria2 = node === 'sha1' ? 'sha-1' : node.startsWith('sha') ? `sha-${node.slice(3)}` : node
  return { algo, aria2, node, wert: text.slice(i + 1).toLowerCase() }
}

/** Prüfsumme einer Datei, gestreamt. */
export function dateiPruefsumme(pfad, nodeAlgo) {
  return new Promise((res, rej) => {
    const h = createHash(nodeAlgo)
    createReadStream(pfad).on('data', (d) => h.update(d)).on('error', rej).on('end', () => res(h.digest('hex')))
  })
}

/** Freier Platz in Bytes für den Ordner (oder den nächsten vorhandenen Elternordner). */
export function freierPlatz(ordner) {
  let p = resolve(ordner)
  while (!existsSync(p)) p = dirname(p)
  const s = statfsSync(p)
  return s.bavail * s.bsize
}

function protokolliere(ziel, eintrag) {
  try {
    mkdirSync(ziel, { recursive: true })
    appendFileSync(join(ziel, '_download-fehler.jsonl'), JSON.stringify({ zeit: new Date().toISOString(), ...eintrag }) + '\n')
  } catch {
    /* Protokoll darf den Lauf nicht abbrechen */
  }
}

/**
 * Lädt eine Liste von Aufträgen. Jeder Auftrag: { url, ziel, datei?, pruefsumme?, groesse? }.
 * Optionen: parallel (Dateien gleichzeitig, Std. 2), verbindungen (je Server, Std. 2),
 * versuche (Std. 5), warten (s, Std. 10), reserveBytes (Std. 2 GiB), trocken (nur prüfen).
 * Ergebnis: { ok, uebersprungen: [], geladen: [], fehler: [], geplantBytes }
 */
export async function ladeHerunter(auftraege, optionen = {}) {
  const o = { parallel: 2, verbindungen: 2, versuche: 5, warten: 10, reserveBytes: 2 * 1024 ** 3, trocken: false }
  for (const [k, v] of Object.entries(optionen)) if (v !== undefined) o[k] = v
  const bericht = { ok: true, uebersprungen: [], geladen: [], fehler: [], geplantBytes: 0, aria2: aria2Version() }
  if (!bericht.aria2) {
    bericht.ok = false
    bericht.fehler.push({ grund: 'aria2c fehlt', hinweis: 'apt-get install -y aria2 oder Rückfall: eigener Range-Downloader' })
    return bericht
  }

  // 1. Vorhandene Dateien prüfen (keine Doppel-Downloads)
  const offen = []
  for (const a of auftraege) {
    if (!a.url || !a.ziel) throw new Error(`Auftrag ohne url/ziel: ${JSON.stringify(a)}`)
    const datei = a.datei || decodeURIComponent(basename(new URL(a.url).pathname)) || 'download'
    const pfad = join(a.ziel, datei)
    const ps = zerlegePruefsumme(a.pruefsumme)
    const teil = existsSync(pfad + '.aria2')
    if (existsSync(pfad) && !teil) {
      if (ps) {
        const ist = await dateiPruefsumme(pfad, ps.node)
        if (ist === ps.wert) {
          bericht.uebersprungen.push({ pfad, grund: 'vorhanden, Prüfsumme passt' })
          continue
        }
        protokolliere(a.ziel, { url: a.url, pfad, fehler: 'vorhandene Datei mit falscher Prüfsumme', erwartet: ps.wert, ist })
        bericht.fehler.push({ pfad, grund: 'vorhandene Datei mit falscher Prüfsumme – nicht überschrieben, bitte prüfen' })
        bericht.ok = false
        continue
      }
      if (a.groesse && statSync(pfad).size === a.groesse) {
        bericht.uebersprungen.push({ pfad, grund: 'vorhanden, Größe passt (keine Prüfsumme bekannt)' })
        continue
      }
    }
    offen.push({ ...a, datei, pfad, ps })
  }

  // 2. Platzprüfung je Zielordner
  const jeOrdner = new Map()
  for (const a of offen) jeOrdner.set(a.ziel, (jeOrdner.get(a.ziel) || 0) + (a.groesse || 0))
  for (const [ordner, bytes] of jeOrdner) {
    bericht.geplantBytes += bytes
    const frei = freierPlatz(ordner)
    if (bytes + o.reserveBytes > frei) {
      const e = { ordner, grund: 'zu wenig Speicherplatz', benoetigt: bytes + o.reserveBytes, frei }
      protokolliere(ordner, e)
      bericht.fehler.push(e)
      bericht.ok = false
    }
  }
  if (!bericht.ok || o.trocken || offen.length === 0) {
    if (o.trocken) bericht.geplant = offen.map(({ url, pfad, groesse }) => ({ url, pfad, groesse }))
    return bericht
  }

  // 3. aria2-Eingabedatei: je Auftrag eigene Optionen (Ordner, Name, Prüfsumme)
  const arbeit = mkdtempSync(join(tmpdir(), 'kydon-aria2-'))
  const eingabe = join(arbeit, 'eingabe.txt')
  const zeilen = []
  for (const a of offen) {
    mkdirSync(a.ziel, { recursive: true })
    zeilen.push(a.url, `  dir=${a.ziel}`, `  out=${a.datei}`)
    if (a.ps) zeilen.push(`  checksum=${a.ps.aria2}=${a.ps.wert}`)
  }
  writeFileSync(eingabe, zeilen.join('\n') + '\n')
  const logPfad = join(offen[0].ziel, '_aria2.log')
  const args = [
    `--input-file=${eingabe}`,
    `--max-concurrent-downloads=${o.parallel}`,
    `--max-connection-per-server=${o.verbindungen}`,
    `--split=${o.verbindungen}`,
    '--min-split-size=20M',
    '--continue=true',
    '--check-integrity=true',
    '--auto-file-renaming=false',
    '--allow-overwrite=false',
    '--file-allocation=none',
    `--max-tries=${o.versuche}`,
    `--retry-wait=${o.warten}`,
    '--timeout=60',
    '--connect-timeout=30',
    '--summary-interval=30',
    '--console-log-level=warn',
    '--download-result=full',
    `--log=${logPfad}`,
    '--log-level=notice',
    '--user-agent=kydon-motion-validation/1.0',
  ]
  const ca = process.env.KYDON_CA_BUNDLE
  if (ca && existsSync(ca)) args.push(`--ca-certificate=${ca}`)

  const code = await new Promise((res) => {
    const p = spawn('nice', ['-n', '10', 'aria2c', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
    p.on('close', res)
    p.on('error', () => res(-1))
  })
  rmSync(arbeit, { recursive: true, force: true })

  // 4. Ergebnis je Datei nachprüfen (unabhängig von aria2s Exitcode)
  for (const a of offen) {
    const fertig = existsSync(a.pfad) && !existsSync(a.pfad + '.aria2')
    let pruefOk = fertig
    if (fertig && a.ps) pruefOk = (await dateiPruefsumme(a.pfad, a.ps.node)) === a.ps.wert
    if (fertig && pruefOk) bericht.geladen.push({ pfad: a.pfad, bytes: statSync(a.pfad).size, pruefsumme: a.ps ? 'passt' : 'keine angegeben' })
    else {
      const e = { url: a.url, pfad: a.pfad, grund: fertig ? 'Prüfsumme passt nicht' : `nicht fertig (aria2 Exitcode ${code}: ${ARIA2_CODES[code] || 'siehe Log'})`, log: logPfad }
      protokolliere(a.ziel, e)
      bericht.fehler.push(e)
      bericht.ok = false
    }
  }
  return bericht
}

function liesArgs(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (!k.startsWith('--')) continue
    const n = k.slice(2)
    if (n === 'trocken' || n === 'hilfe') a[n] = true
    else a[n] = argv[++i]
  }
  return a
}

async function main() {
  const a = liesArgs(process.argv.slice(2))
  if (a.hilfe || (!a.liste && !a.url)) {
    console.log('node aria2.mjs --liste auftraege.json | --url URL --ziel DIR [--datei NAME] [--pruefsumme md5=…] [--groesse N]\n' +
      '  [--parallel 2] [--verbindungen 2] [--versuche 5] [--warten 10] [--reserve-gb 2] [--trocken]')
    process.exit(a.hilfe ? 0 : 2)
  }
  const { readFileSync } = await import('node:fs')
  const auftraege = a.liste
    ? JSON.parse(readFileSync(a.liste, 'utf8'))
    : [{ url: a.url, ziel: a.ziel, datei: a.datei, pruefsumme: a.pruefsumme, groesse: a.groesse ? Number(a.groesse) : undefined }]
  const bericht = await ladeHerunter(auftraege, {
    parallel: a.parallel ? Number(a.parallel) : undefined,
    verbindungen: a.verbindungen ? Number(a.verbindungen) : undefined,
    versuche: a.versuche ? Number(a.versuche) : undefined,
    warten: a.warten ? Number(a.warten) : undefined,
    reserveBytes: a['reserve-gb'] ? Number(a['reserve-gb']) * 1024 ** 3 : undefined,
    trocken: !!a.trocken,
  })
  console.log(JSON.stringify(bericht, null, 1))
  process.exit(bericht.aria2 ? (bericht.ok ? 0 : 1) : 3)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
