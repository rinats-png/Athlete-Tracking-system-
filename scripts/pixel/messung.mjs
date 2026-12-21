#!/usr/bin/env node
// Pixel-Messung (R13.22-P): der automatisierte Prüfablauf für das Google Pixel 10 Pro XL über Weg A
// (USB-Kabel, adb reverse, Chrome Remote Debugging) — und derselbe Ablauf als Trockenlauf ohne Gerät.
//
//   scripts/pixel/pixel-messung.sh                 # Gerät, voller Ablauf (Standard)
//   scripts/pixel/pixel-messung.sh --pruefen       # nur prüfen: adb, Gerät, Chrome, Bildschirm — nichts messen
//   scripts/pixel/pixel-messung.sh --simulation    # Trockenlauf mit Chromium und künstlicher Kamera
//   scripts/pixel/pixel-messung.sh --help
//
// Nur lokal: Prüfbau (scripts/pruefbau.sh) wird von scripts/auslieferungsServer.mjs auf 127.0.0.1 ausgeliefert;
// das Telefon erreicht ihn über `adb reverse tcp:<Port> tcp:<Port>`, der Browser wird über
// `adb forward tcp:<CDP-Port> localabstract:chrome_devtools_remote` ferngesteuert (ebenfalls localhost).
// Kein Tunnel, keine externe Bereitstellung, keine Verbindung ins Netz.
//
// Anleitung: docs/r13/pixel-pruefung.md. Prüffall: tests/pixelAblauf.spec.ts.

import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { alsCsv, alsMarkdown, alsModelleBericht, baueBericht } from './lib/bericht.mjs'
import { erzeugeAdb, findeAlleAdb, parseAkku, parseBildschirm, parseGeraete, parseVersionName } from './lib/adb.mjs'
import * as A from './lib/ablauf.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HIER, '../..')
// Wie scripts/pixel/start.sh: /home/user/kydon-daten, wo es diesen Benutzer gibt; sonst ~/kydon-daten (Lenovo).
const DATEN = process.env.KYDON_DATEN || (existsSync('/home/user') ? '/home/user/kydon-daten' : path.join(os.homedir(), 'kydon-daten'))
const warte = (ms) => new Promise((r) => setTimeout(r, ms))

const ABSCHNITTE = ['leistungstest', 'gpu_ausfall', 'dauerlauf', 'zyklen', 'kamera_wechsel', 'bewegung', 'offline', 'energie', 'export']

const HILFE = `Pixel-Messung (R13.22-P) — automatisierter Prüfablauf, Weg A (USB), lokal.

  scripts/pixel/pixel-messung.sh [Optionen]

Betriebsart
  (ohne)            Gerät: Pixel 10 Pro XL per USB, voller Ablauf
  --pruefen         nur Vorprüfung (adb, Gerät, Chrome, Bildschirm); misst nichts
  --simulation      Trockenlauf ohne Gerät: Chromium + künstliche Kamera, Bericht «Simulation, kein Gerät»
  --anzeige A       browser (Vorgabe: Chrome-Tab) oder pwa (installierte App, Standalone-Fenster; der Betreiber
                    installiert und öffnet die App, das Skript sucht das Fenster). Beide Ergebnisse getrennt ausgewiesen.

Umfang
  --abschnitte a,b  nur diese Abschnitte (Vorgabe alle): ${ABSCHNITTE.join(', ')}
  --ohne a,b        diese Abschnitte weglassen
  --dauer MIN       Dauerlauf in Minuten (Vorgabe 6, mindestens 5 für das Speicherziel)
  --zyklen N        Öffnen/Schließen (Vorgabe 20)
  --bewegung a,b|nein  Übungen vor der Kamera (Vorgabe alle: squat,push_up,biceps_curl,lunge,shoulder_press; «nein» = keine)
  --fenster S       Zeitfenster je Übung in s (Vorgabe 60)
  --offline-sekunden S  Fenster des Netz-aus-Abschnitts (Flugmodus) in s (Vorgabe 120; kurz 10)
  --kurz            alles stark verkürzt (nur zum Prüfen des Ablaufs; Ziele bleiben «nicht gemessen»)
  --ohne-fragen     keine Rückfragen im Terminal (Vorgabe: Zahl der Aufgabe, im Bericht als «nicht bestätigt»)

Ablage und Technik
  --ausgabe ORDNER  Ausgabeverzeichnis (Vorgabe ${DATEN}/_ergebnisse/pixel; je Lauf ein Unterordner <Datum>_<Zeit>)
  --port N          Port des Prüfbaus (Vorgabe 4173)
  --cdp-port N      lokaler Port für Chrome Remote Debugging (Vorgabe 9222)
  --cdp-host ADR    Adresse, unter der der weitergeleitete Port erreichbar ist (Vorgabe 127.0.0.1)
  --url URL         vorhandenen Server benutzen (kein Bau, kein eigener Server)
  --dist DIR        Bauverzeichnis (Vorgabe ~/.cache/kydon-pixel/dist)
  --no-build        vorhandenen Bau in --dist nehmen
  --seriennummer S  Gerät wählen, wenn mehrere angeschlossen sind
  --ohne-neustart   Chrome am Telefon nicht beenden und neu starten
  --ohne-wachhalten Bildschirm nicht per «Wachbleiben am Kabel» wachhalten
  -h, --help        diese Hilfe

Ausgabe je Lauf: pixel-messung.json (art «pixel-messung»), pixel-messung.csv, bericht.md,
r13-20-modelle-pixel.json (Dashboard), app-export.json/.csv (Export der App), lauf.log.`

function lies(argv) {
  const o = { port: 4173, cdpPort: 9222, cdpHost: '127.0.0.1', dauer: null, zyklen: null, fenster: 60, abschnitte: null, ohne: [], bewegung: null, anzeige: 'browser', offlineSekunden: null }
  const nimm = (i, name) => {
    if (i + 1 >= argv.length) { console.error(`✘ ${name} braucht einen Wert`); process.exit(2) }
    return argv[i + 1]
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    switch (a) {
      case '-h': case '--help': console.log(HILFE); process.exit(0); break
      case '--pruefen': o.pruefen = true; break
      case '--simulation': o.simulation = true; break
      case '--kurz': o.kurz = true; break
      case '--ohne-fragen': o.ohneFragen = true; break
      case '--no-build': o.keinBau = true; break
      case '--ohne-neustart': o.ohneNeustart = true; break
      case '--ohne-wachhalten': o.ohneWachhalten = true; break
      case '--abschnitte': o.abschnitte = nimm(i++, a).split(','); break
      case '--ohne': o.ohne = nimm(i++, a).split(','); break
      case '--dauer': o.dauer = Number(nimm(i++, a)); break
      case '--zyklen': o.zyklen = Number(nimm(i++, a)); break
      case '--fenster': o.fenster = Number(nimm(i++, a)); break
      case '--anzeige': o.anzeige = nimm(i++, a); break
      case '--offline-sekunden': o.offlineSekunden = Number(nimm(i++, a)); break
      case '--bewegung': o.bewegung = nimm(i++, a); break
      case '--ausgabe': o.ausgabe = nimm(i++, a); break
      case '--port': o.port = Number(nimm(i++, a)); break
      case '--cdp-port': o.cdpPort = Number(nimm(i++, a)); break
      case '--cdp-host': o.cdpHost = nimm(i++, a); break
      case '--url': o.url = nimm(i++, a).replace(/\/+$/, ''); break
      case '--dist': o.dist = nimm(i++, a); break
      case '--seriennummer': o.seriennummer = nimm(i++, a); break
      default: console.error(`✘ Unbekannte Option: ${a}\n`); console.error(HILFE); process.exit(2)
    }
  }
  for (const [n, v] of [['--port', o.port], ['--cdp-port', o.cdpPort]]) if (!Number.isInteger(v) || v < 1024 || v > 65535) { console.error(`✘ ${n} muss zwischen 1024 und 65535 liegen`); process.exit(2) }
  for (const a of [...(o.abschnitte ?? []), ...o.ohne]) if (!ABSCHNITTE.includes(a)) { console.error(`✘ Unbekannter Abschnitt «${a}». Möglich: ${ABSCHNITTE.join(', ')}`); process.exit(2) }
  if (!['browser', 'pwa'].includes(o.anzeige)) { console.error(`✘ --anzeige muss browser oder pwa sein (nicht «${o.anzeige}»)`); process.exit(2) }
  if (o.offlineSekunden != null && !(o.offlineSekunden > 0)) { console.error('✘ --offline-sekunden muss größer 0 sein'); process.exit(2) }
  for (const [n, v] of [['--dauer', o.dauer], ['--zyklen', o.zyklen]]) if (v != null && !(v > 0)) { console.error(`✘ ${n} muss größer 0 sein`); process.exit(2) }
  return o
}

const say = (t) => console.log(`\n\x1b[1m▸ ${t}\x1b[0m`)
const aufgabe = (t) => console.log(`\n\x07  ┌─ AUFGABE ${'─'.repeat(50)}\n  │ ${t}\n  └${'─'.repeat(60)}\n`)
const ok = (t) => console.log(`  ✔ ${t}`)
const warn = (t) => console.log(`  ⚠ ${t}`)
const fehl = (t) => console.log(`  ✘ ${t}`)

// ---------------------------------------------------------------------------
// Vorprüfung am Gerät

function pruefeGeraet(o, adbListe) {
  // Das erste adb, das ein Gerät meldet (unter WSL2: adb.exe von Windows, nicht ein leeres Linux-adb).
  let adbInfo = adbListe[0] ?? null
  for (const a of adbListe) {
    const t = erzeugeAdb(a)
    t.lauf(['start-server'], { ohneSeriennummer: true })
    if (parseGeraete(t.lauf(['devices', '-l'], { ohneSeriennummer: true }).out).length) { adbInfo = a; break }
  }
  const L = []
  const add = (stufe, text, hilfe = '') => L.push({ stufe, text, hilfe })
  if (!adbInfo) {
    add('fehler', 'adb nicht gefunden', 'Android Platform-Tools installieren (Anleitung §2) oder KYDON_ADB=<Pfad zu adb> setzen. Unter WSL2 geht auch adb.exe von Windows.')
    return { L, adb: null }
  }
  add('ok', `adb ${adbInfo.version ?? ''} (${adbInfo.pfad}${adbInfo.windows ? ', Windows-Programm über WSL' : ''})`)
  const basis = erzeugeAdb(adbInfo)
  basis.lauf(['start-server'], { ohneSeriennummer: true })
  const geraete = parseGeraete(basis.lauf(['devices', '-l'], { ohneSeriennummer: true }).out)
  const ok_ = geraete.filter((g) => g.zustand === 'device')
  if (!geraete.length) { add('fehler', 'Kein Gerät sichtbar', 'Kabel prüfen (Datenkabel!), Telefon entsperren, USB-Debugging einschalten (Anleitung §1).'); return { L, adb: null } }
  const unauth = geraete.find((g) => g.zustand === 'unauthorized')
  if (unauth && !ok_.length) { add('fehler', 'Gerät nicht autorisiert', 'Am Telefon «USB-Debugging zulassen?» → «Immer von diesem Computer zulassen» → Zulassen.'); return { L, adb: null } }
  const off = geraete.find((g) => g.zustand === 'offline')
  if (off && !ok_.length) { add('fehler', 'Gerät offline', 'Kabel neu stecken; notfalls `adb kill-server`.'); return { L, adb: null } }
  let wahl = ok_[0]
  if (o.seriennummer) wahl = ok_.find((g) => g.seriennummer === o.seriennummer)
  else if (ok_.length > 1) { add('fehler', `Mehrere Geräte (${ok_.map((g) => g.seriennummer).join(', ')})`, 'Mit --seriennummer <Kennung> eines wählen.'); return { L, adb: null } }
  if (!wahl) { add('fehler', `Gerät ${o.seriennummer} nicht bereit`); return { L, adb: null } }
  const adb = erzeugeAdb(adbInfo, wahl.seriennummer)
  adb.seriennummer = wahl.seriennummer
  const prop = (p) => adb.shell(`getprop ${p}`).out.trim()
  const modell = prop('ro.product.model')
  add('ok', `Gerät bereit: ${modell || wahl.modell || 'unbekannt'} · Android ${prop('ro.build.version.release')} (SDK ${prop('ro.build.version.sdk')})`)
  if (!/pixel\s*10\s*pro\s*xl/i.test(modell)) add('warn', `Das Gerät ist «${modell}», nicht ein Pixel 10 Pro XL`, 'Der Ablauf läuft, aber die Entwicklungsziele werden für dieses Gerät nicht bewertet («nicht gemessen»).')
  const chrome = adb.shell('dumpsys package com.android.chrome', { timeout: 30_000 }).out
  const chromeVer = parseVersionName(chrome)
  if (!chromeVer) add('fehler', 'Chrome (com.android.chrome) nicht gefunden', 'Chrome installieren oder aktivieren.')
  else add('ok', `Chrome ${chromeVer}`)
  const power = adb.shell('dumpsys power', { timeout: 20_000 }).out
  const fenster = adb.shell('dumpsys window policy', { timeout: 20_000 }).out
  const bs = parseBildschirm(power, fenster)
  if (bs.an === false) add('warn', 'Bildschirm ist aus', 'Wird geweckt (KEYCODE_WAKEUP). Ist ein Sperrbild aktiv: bitte entsperren.')
  else add('ok', `Bildschirm ${bs.an === true ? 'an' : 'unbekannt'}`)
  if (bs.gesperrt === true) add('warn', 'Sperrbildschirm aktiv', 'Bitte Telefon entsperren (der Ablauf kann das nicht).')
  const akku = parseAkku(adb.shell('dumpsys battery').out)
  add(akku.level != null && akku.level < 30 ? 'warn' : 'ok', `Akku ${akku.level ?? '?'} % · ${akku.ladend ? 'lädt am Kabel' : 'lädt nicht'} · ${akku.tempC ?? '?'} °C`, akku.level != null && akku.level < 30 ? 'Besser über 30 % laden (Wärme und Leistung).' : '')
  const dev = adb.shell('settings get global development_settings_enabled').out.trim()
  if (dev === '0') add('warn', 'Entwickleroptionen melden «aus»')
  return { L, adb, modell, chromeVer, akku }
}

function zeige(L) {
  for (const z of L) {
    ;(z.stufe === 'ok' ? ok : z.stufe === 'warn' ? warn : fehl)(z.text)
    if (z.hilfe) console.log(`      → ${z.hilfe}`)
  }
}

// ---------------------------------------------------------------------------
// Prüfbau und Server

function hashDist(dir) {
  const h = createHash('sha256')
  const geh = (d) => {
    for (const n of readdirSync(d).sort()) {
      const p = path.join(d, n)
      const s = statSync(p)
      if (s.isDirectory()) geh(p)
      else if (/\.(js|css|html|wasm|task|json)$/.test(n) && s.size < 5_000_000) h.update(path.relative(dir, p)).update(readFileSync(p))
      else h.update(path.relative(dir, p)).update(String(s.size))
    }
  }
  geh(dir)
  return h.digest('hex').slice(0, 12)
}

function gitInfo() {
  const r = (a) => spawnSync('git', a, { cwd: REPO, encoding: 'utf8' })
  const kopf = r(['rev-parse', '--short', 'HEAD'])
  if (kopf.status !== 0) return { git: null, git_unsauber: null }
  const st = r(['status', '--porcelain', '--', '.', ':!node_modules'])
  return { git: kopf.stdout.trim(), git_unsauber: st.stdout.trim().length > 0 }
}

const prozesse = []
function starte(befehl, args, opt = {}) {
  const p = spawn(befehl, args, { cwd: REPO, stdio: opt.still ? 'ignore' : 'inherit', ...opt })
  prozesse.push(p)
  return p
}

async function warteAufServer(url, ms = 60_000) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    try {
      const r = await fetch(`${url}/`)
      if (r.ok) return true
    } catch { /* noch nicht da */ }
    await warte(300)
  }
  return false
}

async function stelleServerBereit(o) {
  if (o.url) {
    if (!(await warteAufServer(o.url, 10_000))) throw new Error(`Server unter ${o.url} antwortet nicht`)
    const html = await (await fetch(`${o.url}/`)).text()
    return { basis: o.url, distHash: createHash('sha256').update(html).digest('hex').slice(0, 12), dist: null }
  }
  // Läuft auf dem Port schon ein Server, antwortete er statt des eigenen – die Messung liefe gegen einen fremden Bau.
  if (await warteAufServer(`http://127.0.0.1:${o.port}`, 1000)) {
    throw new Error(`Port ${o.port} ist schon belegt (anderer Server läuft). Erst beenden oder --port <N> nehmen; sonst misst der Ablauf gegen einen fremden Bau.`)
  }
  const dist = o.dist ?? path.join(process.env.HOME || '/tmp', '.cache', 'kydon-pixel', 'dist')
  if (!o.keinBau) {
    say('Prüfbau (scripts/pruefbau.sh)')
    const r = spawnSync(path.join(REPO, 'scripts/pruefbau.sh'), [dist], { cwd: REPO, stdio: 'inherit' })
    if (r.status !== 0) throw new Error('Prüfbau fehlgeschlagen (siehe Ausgabe oben)')
  }
  if (!existsSync(path.join(dist, 'index.html'))) throw new Error(`Kein Bau in ${dist}`)
  for (const f of ['mediapipe/vision_wasm_internal.wasm', 'models/pose_landmarker_lite.task', 'models/pose_landmarker_full.task'])
    if (!existsSync(path.join(dist, f))) throw new Error(`Im Bau fehlt ${f} — Kamerazählung ginge nicht (node_modules vorhanden? npm ci, neu bauen)`)
  const server = path.join(REPO, 'scripts/auslieferungsServer.mjs')
  starte(process.execPath, [server, '--dist', dist, '--port', String(o.port), '--host', '127.0.0.1'], { still: true })
  const basis = `http://127.0.0.1:${o.port}`
  if (!(await warteAufServer(basis))) throw new Error(`Server startet nicht (Port ${o.port} belegt?)`)
  ok(`Server: ${basis} (auslieferungsnah, Header aus public/_headers)`)
  return { basis, distHash: hashDist(dist), dist }
}

// ---------------------------------------------------------------------------
// Hauptablauf

async function main() {
  const o = lies(process.argv.slice(2))
  const simulation = !!o.simulation
  const kurz = !!o.kurz
  if (simulation && o.anzeige === 'pwa') { console.error('✘ --anzeige pwa ist nur am Gerät möglich (die Simulation hat keine installierte App)'); process.exit(2) }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '_') // 20261220_143012
  const datum = `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}`
  const id = `pixel-${stamp}${simulation ? '-sim' : ''}`

  // Parameter
  const gewaehlt = (o.abschnitte ?? ABSCHNITTE).filter((a) => !o.ohne.includes(a))
  const p = {
    dauerS: Math.round((o.dauer ?? (kurz ? 0.5 : 6)) * 60),
    probeS: kurz ? 2 : 5,
    einlaufS: kurz ? 5 : 60,
    zyklen: o.zyklen ?? (kurz ? 3 : 20),
    fensterS: o.fenster,
    bewegungen: o.bewegung === 'nein' ? [] : (o.bewegung ?? A.BEWEGUNGEN.map((b) => b.id).join(',')).split(',').filter(Boolean),
  }
  if (!simulation && !kurz && p.dauerS < 300) console.log('  ⚠ Dauerlauf unter 5 Minuten: das Speicherziel bleibt «nicht gemessen».')
  if (simulation && !o.bewegung && !o.abschnitte) p.bewegungen = ['squat'] // eine Übung genügt, um den Weg zu prüfen
  for (const b of p.bewegungen) if (!A.BEWEGUNGEN.some((x) => x.id === b)) { console.error(`✘ Unbekannte Übung «${b}»`); process.exit(2) }

  console.log(`\nKYDON Pixel-Messung · ${simulation ? 'SIMULATION (kein Gerät)' : o.pruefen ? 'Vorprüfung' : 'Gerät Pixel 10 Pro XL'} · ${id}`)

  // Gerät
  let adb = null
  let vorpruefung = null
  if (!simulation) {
    say('Gerätprüfung')
    vorpruefung = pruefeGeraet(o, findeAlleAdb())
    zeige(vorpruefung.L)
    adb = vorpruefung.adb
    if (!adb || vorpruefung.L.some((z) => z.stufe === 'fehler')) { console.log('\n✘ Vorprüfung nicht bestanden – siehe oben. Nichts wurde geändert.'); process.exit(3) }
    if (o.pruefen) { console.log('\n✔ Vorprüfung bestanden. Messung starten: scripts/pixel/pixel-messung.sh'); process.exit(0) }
  } else if (o.pruefen) {
    console.log('  (Simulation: keine Gerätprüfung)')
    process.exit(0)
  }

  // Ausgabe
  const ausBasis = o.ausgabe ?? path.join(DATEN, '_ergebnisse', 'pixel')
  const ausDir = path.join(ausBasis, `${datum}_${stamp.slice(9)}${simulation ? '_simulation' : ''}`)
  mkdirSync(ausDir, { recursive: true })
  ok(`Ausgabe: ${ausDir}`)

  // Server
  const srv = await stelleServerBereit(o)

  // Wachhalten, Weiterleitung, Chrome
  const wiederherstellen = []
  let browser, context, page, cdp
  const ende = async () => {
    for (const f of wiederherstellen.reverse()) { try { await f() } catch { /* best effort */ } }
    try { await browser?.close() } catch { /* ok */ }
    for (const pr of prozesse) { try { pr.kill() } catch { /* ok */ } }
  }
  const { chromium } = await import('@playwright/test')
  const gestartet = new Date().toISOString()
  // Netz-aus-Protokoll: Anfragen der Seite nach außen (nur Hostnamen), gefüllt vom Netzwächter.
  const netz = { aktiv: false, versuche: 0, blockiert: 0, lokal: 0, hosts: [] }
  const offlineS = o.offlineSekunden ?? (kurz ? 10 : 120)
  const lauf = { id, quelle: simulation ? 'simulation' : 'geraet', gestartet, beendet: null, geraet: null, build: null, netz, anzeige: o.anzeige === 'pwa' ? 'installierte PWA' : 'Browser-Tab', parameter: { ...p, abschnitte: gewaehlt, kurz, simulation, anzeige: o.anzeige, offlineS }, abschnitte: {}, handlungen: [], protokoll: [] }
  for (const a of ABSCHNITTE) lauf.abschnitte[a] = { status: 'übersprungen', anmerkung: gewaehlt.includes(a) ? 'nicht gelaufen' : 'nicht gewählt' }
  let ctx = null
  let fertigGeschrieben = false

  const schreibe = async (zustand) => {
    if (fertigGeschrieben) return
    fertigGeschrieben = true
    lauf.beendet = new Date().toISOString()
    lauf.zustand = zustand
    lauf.handlungen = ctx?.handlungen ?? []
    lauf.protokoll = ctx?.protokoll ?? []
    const appExp = lauf.abschnitte.export
    const dateien = appExp?.dateien ?? {}
    const bericht = baueBericht({ ...lauf, abschnitte: JSON.parse(JSON.stringify(lauf.abschnitte, (k, v) => (k === 'dateien' || k === 'appExport' ? undefined : v))) })
    bericht.build = { ...lauf.build, app_version: appExp?.appExport?.appVersion ?? lauf.build?.app_version ?? null }
    bericht.dateien = { app_export_json: dateien.json?.name ?? null, app_export_csv: dateien.csv?.name ?? null }
    writeFileSync(path.join(ausDir, 'pixel-messung.json'), JSON.stringify(bericht, null, 1))
    writeFileSync(path.join(ausDir, 'pixel-messung.csv'), alsCsv(bericht))
    writeFileSync(path.join(ausDir, 'bericht.md'), alsMarkdown(bericht))
    writeFileSync(path.join(ausDir, 'r13-20-modelle-pixel.json'), JSON.stringify(alsModelleBericht(bericht), null, 1))
    if (dateien.json) writeFileSync(path.join(ausDir, 'app-export.json'), dateien.json.text)
    else if (appExp?.appExport) writeFileSync(path.join(ausDir, 'app-export.json'), JSON.stringify(appExp.appExport, null, 1))
    if (dateien.csv) writeFileSync(path.join(ausDir, 'app-export.csv'), dateien.csv.text)
    writeFileSync(path.join(ausDir, 'lauf.log'), bericht.protokoll.map((z) => `${z.zeit} [${z.stufe}] ${z.text}`).join('\n') + '\n')
    return bericht
  }

  process.on('SIGINT', async () => {
    console.log('\n⚠ Abbruch (Strg+C) – schreibe, was bis hierher gemessen ist …')
    try { await schreibe('abgebrochen') } catch { /* ok */ }
    await ende()
    console.log(`  Teilergebnis: ${ausDir}`)
    process.exit(130)
  })

  try {
    if (simulation) {
      say('Browser (Chromium, künstliche Kamera)')
      const vorinstalliert = '/opt/pw-browsers/chromium'
      browser = await chromium.launch({
        ...(existsSync(vorinstalliert) ? { executablePath: vorinstalliert } : {}),
        args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-precise-memory-info'],
      })
      context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, locale: 'de-DE', permissions: ['camera'] })
    } else {
      say('Telefon verbinden')
      // Bildschirm wachhalten (am Kabel), alten Wert merken und am Ende zurücksetzen
      if (!o.ohneWachhalten) {
        const alt = adb.shell('settings get global stay_on_while_plugged_in').out.trim()
        adb.shell('settings put global stay_on_while_plugged_in 7')
        wiederherstellen.push(() => adb.shell(`settings put global stay_on_while_plugged_in ${/^\d+$/.test(alt) ? alt : 0}`))
        ok(`Bildschirm bleibt am Kabel an (vorher: ${alt || 'unbekannt'}, wird am Ende zurückgesetzt)`)
      }
      adb.shell('input keyevent KEYCODE_WAKEUP')
      const rev = adb.lauf(['reverse', `tcp:${o.port}`, `tcp:${o.port}`])
      if (rev.code !== 0) throw new Error(`adb reverse fehlgeschlagen: ${rev.err.trim() || rev.out.trim()}`)
      wiederherstellen.push(() => adb.lauf(['reverse', '--remove', `tcp:${o.port}`]))
      ok(`adb reverse tcp:${o.port} → Prüfbau (nur über das Kabel)`)
      // Im PWA-Lauf wird Chrome nicht angefasst: die installierte App läuft unabhängig davon, der Betreiber öffnet sie.
      if (o.anzeige !== 'pwa') {
        if (!o.ohneNeustart) { adb.shell('am force-stop com.android.chrome'); await warte(1500) }
        adb.shell(`am start -a android.intent.action.VIEW -d http://localhost:${o.port}/ com.android.chrome`)
      }
      const fw = adb.lauf(['forward', `tcp:${o.cdpPort}`, 'localabstract:chrome_devtools_remote'])
      if (fw.code !== 0) throw new Error(`adb forward fehlgeschlagen: ${fw.err.trim()}`)
      wiederherstellen.push(() => adb.lauf(['forward', '--remove', `tcp:${o.cdpPort}`]))
      const hosts = [o.cdpHost]
      let cdpUrl = null
      for (let versuch = 0; versuch < 20 && !cdpUrl; versuch++) {
        for (const h of hosts) {
          try {
            const r = await fetch(`http://${h}:${o.cdpPort}/json/version`, { signal: AbortSignal.timeout(2000) })
            if (r.ok) { cdpUrl = `http://${h}:${o.cdpPort}`; break }
          } catch { /* noch nicht */ }
        }
        if (!cdpUrl) await warte(1000)
      }
      if (!cdpUrl) throw new Error(`Chrome Remote Debugging nicht erreichbar unter ${o.cdpHost}:${o.cdpPort}. Unter WSL2 mit adb.exe: .wslconfig «networkingMode=mirrored» (Anleitung §2.3) oder --cdp-host <Windows-Adresse>.`)
      ok(`Chrome Remote Debugging: ${cdpUrl}`)
      browser = await chromium.connectOverCDP(cdpUrl)
      context = browser.contexts()[0]
      if (!context) throw new Error('Chrome meldet keinen Browserkontext')
      try { await context.grantPermissions(['camera'], { origin: srv.basis.replace('127.0.0.1', 'localhost') }) } catch { warn('Kamera-Erlaubnis nicht per Fernsteuerung setzbar – am Telefon einmal «Zulassen» tippen (wird angesagt).') }
    }
    await context.addInitScript(A.INIT_SKRIPT)
    // Netzwächter: jede Anfrage der Seite nach außen wird abgewiesen und mit Hostnamen gezählt (Netz-aus-Protokoll).
    // Die Seite selbst läuft lokal über adb reverse bzw. den Auslieferungsserver und braucht kein Netz.
    await A.installiereNetzwaechter(context, netz)
    if (netz.aktiv) ok('Netzwächter aktiv: Anfragen der Seite nach außen werden abgewiesen und gezählt')
    else warn('Netzwächter nicht setzbar: Netzfreiheit wird in diesem Lauf nicht belegt')
    if (o.anzeige === 'pwa') {
      aufgabe('Installierte App öffnen: in Chrome ⋮ → «App installieren», danach die App vom Startbildschirm öffnen und in ihr bleiben. Das Skript sucht das Standalone-Fenster (bis 120 s).')
      page = await A.findeInstallierteSeite(context, 120_000)
      if (!page) throw new Error('Installierte App nicht gefunden (kein Standalone-Fenster per Fernsteuerung erreichbar). Ohne --anzeige pwa läuft der Browser-Tab-Lauf.')
      ok('Installierte App gefunden (Standalone-Fenster)')
    } else {
      try { page = await context.newPage() } catch { page = context.pages()[0] }
    }
    if (!page) throw new Error('Keine Seite im Browser')
    cdp = await context.newCDPSession(page)
    await cdp.send('Runtime.enable').catch(() => {})
    const basis = simulation ? srv.basis : `http://localhost:${o.port}`

    const frageTerminal = (text, ms) =>
      new Promise((resolve) => {
        const rl = createInterface({ input: process.stdin, output: process.stdout })
        const t = setTimeout(() => { rl.close(); resolve(null) }, ms)
        rl.question(`  ? ${text}`, (a) => { clearTimeout(t); rl.close(); resolve(a) })
      })
    ctx = A.baueKontext({
      page, cdp, basis, simulation, adb, kurz, ohneFragen: !!o.ohneFragen || !process.stdin.isTTY,
      frage: frageTerminal, dauerS: p.dauerS, probeS: p.probeS, einlaufS: p.einlaufS, zyklen: p.zyklen, fensterS: p.fensterS, bewegungen: p.bewegungen,
      netz, offlineS,
    })
    say('App vorbereiten')
    await A.vorbereiten(ctx)
    lauf.geraet = await A.geraetKennung(ctx)
    // Die tatsächliche Anzeige aus der Laufzeit, nicht die Vorgabe. Passt sie nicht, gilt der Lauf als fehlerhaft.
    lauf.anzeige = lauf.geraet.anzeige
    if (o.anzeige === 'pwa' && lauf.anzeige !== 'installierte PWA') throw new Error('Gewählt war die installierte App, gemessen wird aber ein Browser-Tab. Lauf abgebrochen.')
    if (o.anzeige !== 'pwa' && lauf.anzeige === 'installierte PWA') warn('Die Seite läuft als installierte App, der Lauf ist aber als Browser-Tab vorgesehen (--anzeige browser).')
    if (adb) {
      lauf.geraet.kennung = createHash('sha256').update(adb.seriennummer ?? '').digest('hex').slice(0, 10) // nicht die Seriennummer selbst
      if (vorpruefung?.chromeVer) lauf.geraet.chrome_paket = vorpruefung.chromeVer
    }
    lauf.build = { ...gitInfo(), dist_hash: srv.distHash, app_version: null }
    ok(`Gerät: ${lauf.geraet.modell} · Chrome ${lauf.geraet.chrome} · GPU ${lauf.geraet.gpu ?? '?'}`)

    // Abschnitte
    const lauf_ = async (name, titel, fn) => {
      if (!gewaehlt.includes(name)) return
      say(titel)
      try { lauf.abschnitte[name] = await fn() } catch (e) { lauf.abschnitte[name] = { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 300) }; ctx.log('fehler', `${name}: ${e.message}`) }
    }
    await lauf_('leistungstest', 'Leistungstest (Bildrate je Modell, GPU/CPU)', () => A.abschnittLeistungstest(ctx))
    await lauf_('gpu_ausfall', 'GPU-Ausfall nachbilden (Kontextverlust während der Zählung)', () => A.abschnittGpuAusfall(ctx))
    await lauf_('dauerlauf', `Dauerlauf ${Math.round(p.dauerS / 6) / 10} min (Bildrate, Speicher)`, () => A.abschnittDauerlauf(ctx))
    await lauf_('zyklen', `Kamera ${p.zyklen}× öffnen und schließen`, () => A.abschnittZyklen(ctx))
    await lauf_('kamera_wechsel', 'Front- und Rückkamera', () => A.abschnittKameraWechsel(ctx))
    if (gewaehlt.includes('bewegung') && !p.bewegungen.length) lauf.abschnitte.bewegung = { status: 'übersprungen', anmerkung: '--bewegung nein' }
    else await lauf_('bewegung', 'Bewegung vor der Kamera (Aufgaben an den Betreiber)', () => A.abschnittBewegung(ctx))
    await lauf_('offline', `Netz aus (Flugmodus, ${Math.round(offlineS)} s): Messung ohne Netz`, () => A.abschnittOffline(ctx))
    await lauf_('energie', 'Akku, CPU-Druck, Temperatur (von außen)', () => A.abschnittEnergie(ctx, lauf.abschnitte.dauerlauf))
    await lauf_('export', 'Export der App einsammeln', () => A.abschnittAppExport(ctx))

    const bericht = await schreibe('vollstaendig')
    await ende()
    ausgabeEnde(bericht, ausDir)
    const fehlerAbschnitte = Object.entries(lauf.abschnitte).filter(([, a]) => a.status === 'fehlgeschlagen').map(([n]) => n)
    process.exit(fehlerAbschnitte.length ? 1 : 0)
  } catch (e) {
    console.error(`\n✘ ${e.message}`)
    try { await schreibe('fehler: ' + String(e.message).slice(0, 200)) } catch { /* ok */ }
    await ende()
    console.error(`  Was bis hierher gemessen ist, liegt in ${ausDir}`)
    process.exit(1)
  }
}

function ausgabeEnde(b, dir) {
  say('Ergebnis')
  for (const z of b.ziele) console.log(`  ${z.status === 'erreicht' ? '✔' : z.status === 'nicht erreicht' ? '✘' : '–'} ${z.text}: ${z.status}${z.wert != null ? ` (${z.wert} ${z.einheit})` : ''}${z.grund ? ` — ${z.grund}` : ''}`)
  console.log('')
  for (const [n, a] of Object.entries(b.abschnitte)) console.log(`  ${a.status === 'fertig' ? '✔' : a.status === 'fehlgeschlagen' ? '✘' : '·'} ${n}: ${a.status}${a.anmerkung ? ` – ${a.anmerkung}` : ''}`)
  console.log(`\n  Dateien: ${dir}\n    pixel-messung.json  pixel-messung.csv  bericht.md  r13-20-modelle-pixel.json  app-export.json/.csv`)
  console.log('  Dashboard: KYDON_BERICHTE=' + dir + ' node tools/motion-validation/dashboard/serve.mjs')
  console.log(b.quelle === 'geraet' ? '  Bitte den Ordner zurückgeben (Anleitung §7).' : '  Simulation: kein Gerät gemessen, keine Aussage über das Pixel.')
}

main().catch((e) => { console.error(`✘ ${e.stack ?? e}`); process.exit(1) })
