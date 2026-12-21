// Prüffälle des Pixel-Messpakets (R13.22-P, Erweiterung) mit Stubs: keine Abhängigkeiten, kein Gerät, kein Browser.
//
//   node --test scripts/pixel/pruefung/messpaket.test.mjs
//
// Geprüft wird: die Auswertung (rein), die Netzwächter-Logik gegen einen Fake-Kontext, die Anzeige-Suche
// (Browser-Tab gegenüber installierter App), der Gerätepfad über eine adb-Attrappe, die ein Pixel 10 Pro XL meldet,
// und die Startbefehle (Trockenlauf). Eine echte Messung ist das nicht: nichts davon belegt ein Gerät.

import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as B from '../lib/bericht.mjs'
import * as A from '../lib/adb.mjs'
import { findeInstallierteSeite, installiereNetzwaechter } from '../lib/ablauf.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const PIXEL = path.resolve(HIER, '..')
const MESSUNG = path.join(PIXEL, 'messung.mjs')
const START = path.join(PIXEL, 'start.sh')

const tmp = mkdtempSync(path.join(tmpdir(), 'kydon-messpaket-'))
after(() => rmSync(tmp, { recursive: true, force: true }))

// Dauerlaufproben: 5-s-Takt, Bildrate 24 B/s, Heap wächst 0,12 MB/min (unter der Rauschgrenze).
function proben(n = 80, fps = () => 24) {
  return Array.from({ length: n }, (_, i) => ({ t: i * 5, heapMb: 50 + 0.01 * i, fps: fps(i * 5), ms: 30, zaehlung: 0 }))
}

// ---------------------------------------------------------------------------
// adb-Parser

test('Flugmodus, WLAN, Strom: Rohausgaben werden richtig gelesen, Fehlendes bleibt null', () => {
  assert.equal(A.parseFlugmodus('1\n'), true)
  assert.equal(A.parseFlugmodus('0\n'), false)
  assert.equal(A.parseFlugmodus('null\n'), null)
  assert.equal(A.parseWlan('Wi-Fi is enabled\n'), true)
  assert.equal(A.parseWlan('Wi-Fi is disabled'), false)
  assert.equal(A.parseWlan(''), null)
  assert.deepEqual(A.parseStrom('-512000\n4012000\n'), { stromMa: -512, spannungV: 4.012 })
  assert.deepEqual(A.parseStrom(''), { stromMa: null, spannungV: null })
})

test('Batteriestatistik: Benutzername aus userId, Verbrauch der App und Summe', () => {
  assert.equal(A.uidName('    userId=10123\n'), 'u0a123')
  assert.equal(A.uidName('userId=1010123'), 'u10a123')
  assert.equal(A.uidName('kein Eintrag'), null)
  const text = 'Estimated power use (mAh):\n  Uid u0a123: 12.5 ( cpu=3.1 )\n  Computed drain: 40.1, actual drain: 39.8\n'
  assert.deepEqual(A.parseBatterystats(text, 'u0a123'), { mahApp: 12.5, mahGesamt: 40.1 })
  assert.deepEqual(A.parseBatterystats(text, null), { mahApp: null, mahGesamt: 40.1 })
})

// ---------------------------------------------------------------------------
// Auswertung (rein)

test('Netz aus: ohne Flugmodus übersprungen, ohne Netzwächter nicht bestätigt, zu wenig Proben fehlgeschlagen, sonst fertig', () => {
  assert.equal(B.bewerteOffline({ flugmodusAn: false }).status, 'übersprungen')
  assert.equal(B.bewerteOffline({ flugmodusAn: true, netzWaechter: false, fpsProben: [24, 24, 24, 24, 24, 24, 24] }).status, 'nicht bestätigt')
  assert.equal(B.bewerteOffline({ flugmodusAn: true, netzWaechter: true, fpsProben: [24, 24, 24] }).status, 'fehlgeschlagen')
  const gut = B.bewerteOffline({ flugmodusAn: true, flugmodusAus: true, netzWaechter: true, fpsProben: Array(10).fill(22), versucheImFenster: 4, blockiertImFenster: 4 })
  assert.equal(gut.status, 'fertig')
  assert.match(gut.grund, /4, davon 4 vom Netzwächter abgewiesen/)
  const offen = B.bewerteOffline({ flugmodusAn: true, flugmodusAus: false, netzWaechter: true, fpsProben: Array(10).fill(22) })
  assert.match(offen.grund, /nach dem Lauf nicht bestätigt/)
})

test('Drosselung ist ein Indiz: Abfall mit erhöhtem Temperaturstatus wird so benannt, ohne Abfall nicht', () => {
  const fallend = proben(80, (t) => (t < 220 ? 25 : 15))
  fallend[fallend.length - 1].thermal = 3
  fallend.forEach((p) => { if (p.t > 300) p.thermal = 3 })
  const d = B.drosselungAus(fallend, 60)
  assert.ok(d.verhaeltnis < 0.8, `Verhältnis ${d.verhaeltnis}`)
  assert.equal(d.anzeichen, 'Abfall bei erhöhtem Temperaturstatus (Drosselung wahrscheinlich)')
  assert.match(d.grund, /Indiz, kein Nachweis/)
  assert.equal(B.drosselungAus(proben(80, () => 24), 60).anzeichen, 'kein Abfall erkennbar')
  assert.equal(B.drosselungAus(proben(6), 60).anzeichen, 'nicht bewertbar')
})

test('Stabilität zählt Lücken in der Bildrate nach dem Einlauf und die App-Fehlermeldungen', () => {
  const p = proben(40)
  for (const i of [20, 21, 22]) p[i].fps = null // eine Lücke der Länge 3
  p[30].fps = null // eine Lücke der Länge 1
  p[2].fps = null // vor dem Einlauf: zählt nicht
  const s = B.stabilitaetAus(p, 60, ['fallback', 'fallback', 'load'])
  assert.equal(s.luecken, 2)
  assert.equal(s.laengsteLueckeProben, 3)
  assert.equal(s.lueckenProben, 4)
  assert.equal(s.fehler, 3)
  assert.deepEqual(s.fehlerCodes, ['fallback', 'load'])
})

test('Energie: am Kabel nicht verwertbar; ohne lesbaren Strom ausdrücklich «nicht lesbar»', () => {
  const mit = proben(20).map((p) => ({ ...p, stromMa: -600, spannungV: 4 }))
  const kabel = B.energieAus(mit, { mahApp: 5, mahGesamt: 20 }, true)
  assert.equal(kabel.verwertbar, false)
  assert.match(kabel.grund, /am Kabel/)
  assert.equal(kabel.stromMedianMa, -600)
  assert.equal(kabel.leistungMedianMw, 2400)
  const ohne = B.energieAus(mit, null, false)
  assert.equal(ohne.verwertbar, true)
  assert.equal(B.energieAus(proben(20), null, false).grund, 'Strom nicht lesbar (/sys/class/power_supply nicht freigegeben)')
})

test('Hardwarebeschleunigung wird aus der Laufzeit gelesen; Rückfall auf die CPU wird benannt', () => {
  assert.equal(B.beschleunigungAus({ delegate: 'GPU' }).tatsaechlich, 'GPU')
  const rueck = B.beschleunigungAus({ delegate: 'CPU', rueckfaelle: 1, gpuError: 'WebGL verloren' })
  assert.equal(rueck.tatsaechlich, 'CPU')
  assert.match(rueck.grund, /Rückfall von GPU auf CPU/)
  assert.equal(B.beschleunigungAus(null).tatsaechlich, null)
})

test('Bericht: Gerät mit Werten erreicht Ziele; Simulation erreicht nie ein Ziel, auch mit denselben Werten', () => {
  const pr = proben()
  const kz = B.dauerlaufKennzahlen(pr, 60)
  const zusatz = {
    latenz: { median: 40, p95: 55 },
    verarbeitungMedian: 12,
    verarbeitungMax: 30,
    temperatur: { min: 31, max: 36 },
    drosselung: B.drosselungAus(pr, 60),
    stabilitaet: B.stabilitaetAus(pr, 60, []),
    energie: B.energieAus(pr, { mahApp: 5, mahGesamt: 20 }, true),
    beschleunigung: B.beschleunigungAus({ delegate: 'GPU' }),
  }
  const basis = {
    id: 'pixel-test', gestartet: '2026-12-21T10:00:00.000Z', beendet: '2026-12-21T10:20:00.000Z', build: {}, parameter: {}, handlungen: [], protokoll: [],
    abschnitte: { dauerlauf: { status: 'fertig', kennzahlen: kz, proben: pr, zusatz } },
    anzeige: 'installierte PWA',
    netz: { aktiv: true, versuche: 3, blockiert: 3, lokal: 10, hosts: ['api.example.test'] },
  }
  const geraet = B.baueBericht({ ...basis, quelle: 'geraet', geraet: { modell: 'Pixel 10 Pro XL' } })
  assert.equal(geraet.kennzeichnung, 'Gerätemessung')
  assert.deepEqual(geraet.ziele.map((z) => z.status), ['erreicht', 'erreicht'])
  const md = B.alsMarkdown(geraet)
  assert.match(md, /- Anzeige: installierte PWA/)
  assert.match(md, /## Netzprotokoll der Seite/)
  assert.match(md, /api\.example\.test/)
  assert.match(md, /## Energie, Temperatur und Stabilität/)
  assert.match(md, /Am Kabel|am Kabel/)
  assert.match(md, /## Hardwarebeschleunigung \(Laufzeit\)/)
  assert.match(md, /## Nicht von außen messbar/)
  assert.ok(geraet.messwerte.some((m) => m.kennzahl === 'versuche_nach_aussen' && m.wert === 3))
  assert.ok(geraet.messwerte.some((m) => m.kennzahl === 'anzeige' && m.wert === 'installierte PWA'))
  assert.ok(geraet.messwerte.some((m) => m.abschnitt === 'beschleunigung' && m.wert === 'GPU'))

  const mitOffline = B.baueBericht({ ...basis, quelle: 'geraet', geraet: { modell: 'Pixel 10 Pro XL' }, abschnitte: { ...basis.abschnitte, offline: { status: 'fertig', bewertung: { status: 'fertig', grund: 'Median 22 B/s über 10 Ablesungen' }, ergebnis: { fpsMedian: 22, proben: 10, versucheImFenster: 4, blockiertImFenster: 4, hosts: ['api.example.test'] } } } })
  assert.ok(mitOffline.messwerte.some((m) => m.abschnitt === 'offline' && m.kennzahl === 'fps_median' && m.wert === 22))
  assert.match(B.alsMarkdown(mitOffline), /## Netz aus \(Offline-Lauf\)[\s\S]*Median 22 B\/s/)

  const sim = B.baueBericht({ ...basis, quelle: 'simulation', geraet: { modell: 'Simulation (Chromium ohne Gerät)' } })
  assert.equal(sim.kennzeichnung, 'Simulation, kein Gerät')
  assert.deepEqual(sim.ziele.map((z) => z.status), ['nicht gemessen', 'nicht gemessen'])
  assert.ok(!B.alsMarkdown(sim).includes('**erreicht**'))
})

// ---------------------------------------------------------------------------
// Netzwächter und Anzeige-Suche (Fake-Kontext)

function fakeRoute(url) {
  return { request: () => ({ url: () => url }), continue: () => 'weitergegeben', abort: () => 'abgewiesen' }
}

test('Netzwächter: lokale Anfragen durchlassen, Anfragen nach außen abweisen und nur den Hostnamen zählen', async () => {
  const kontext = { handler: null, async route(_muster, h) { this.handler = h } }
  const netz = await installiereNetzwaechter(kontext)
  assert.equal(netz.aktiv, true)
  assert.equal(kontext.handler(fakeRoute('http://localhost:4173/app.js')), 'weitergegeben')
  assert.equal(kontext.handler(fakeRoute('http://127.0.0.1:4173/models/pose.task')), 'weitergegeben')
  assert.equal(kontext.handler(fakeRoute('data:text/plain,hallo')), 'weitergegeben')
  assert.equal(kontext.handler(fakeRoute('https://api.example.test/sync?token=GEHEIM&x=1')), 'abgewiesen')
  assert.equal(kontext.handler(fakeRoute('https://api.example.test/anderer/pfad')), 'abgewiesen')
  assert.equal(netz.versuche, 2)
  assert.equal(netz.blockiert, 2)
  assert.equal(netz.lokal, 3)
  assert.deepEqual(netz.hosts, ['api.example.test'])
  assert.ok(!JSON.stringify(netz).includes('GEHEIM'), 'Anfrageinhalte und Pfade dürfen nicht im Protokoll stehen')
})

test('Netzwächter: nicht setzbar → aktiv false, nichts wird behauptet', async () => {
  const netz = await installiereNetzwaechter({ async route() { throw new Error('nicht erlaubt') } })
  assert.equal(netz.aktiv, false)
  assert.equal(netz.versuche, 0)
})

test('Installierte App: die Seite im Standalone-Fenster wird gefunden, Browser-Seiten nicht', async () => {
  const browser = { evaluate: async () => false }
  const app = { evaluate: async () => true }
  const kontext = { pages: () => [browser, app] }
  assert.equal(await findeInstallierteSeite(kontext, 2000), app)
  assert.equal(await findeInstallierteSeite({ pages: () => [browser] }, 50), null)
})

// ---------------------------------------------------------------------------
// Gerätepfad mit adb-Attrappe (Pixel 10 Pro XL) und Startbefehle

const ATTRAPPE = `#!${process.execPath}
// adb-Attrappe für die Prüffälle: meldet ein Gerät (STUB_LEER=1: keines), Modell aus STUB_MODELL.
const args = process.argv.slice(2)
const leer = process.env.STUB_LEER === '1'
const modell = process.env.STUB_MODELL ?? 'Pixel 10 Pro XL'
const out = (s) => process.stdout.write(s)
if (args[0] === 'version') out('Android Debug Bridge version 1.0.41\\n')
else if (args[0] === 'devices') out('List of devices attached\\n' + (leer ? '' : 'STUBSERIENNUMMER\\tdevice usb:1-1 product:x model:' + modell.replace(/ /g, '_') + ' device:y\\n') + '\\n')
else if (args[0] === '-s' && args[2] === 'shell') {
  const cmd = args.slice(3).join(' ')
  const props = { 'getprop ro.product.model': modell, 'getprop ro.build.version.release': '16', 'getprop ro.build.version.sdk': '36', 'getprop ro.product.manufacturer': 'Google' }
  if (cmd in props) out(props[cmd] + '\\n')
  else if (cmd.startsWith('dumpsys package com.android.chrome')) out('    versionName=141.0.7390.0\\n')
  else if (cmd === 'dumpsys power') out('  mWakefulness=Awake\\n')
  else if (cmd === 'dumpsys battery') out('  AC powered: false\\n  USB powered: true\\n  level: 80\\n  temperature: 310\\n')
  else if (cmd.startsWith('settings get')) out('1\\n')
}
process.exit(0)
`

const attrappe = path.join(tmp, 'adb')
writeFileSync(attrappe, ATTRAPPE)
chmodSync(attrappe, 0o755)

function messung(args, env = {}) {
  return spawnSync(process.execPath, [MESSUNG, ...args], {
    encoding: 'utf8',
    timeout: 60_000,
    env: { ...process.env, KYDON_ADB: attrappe, KYDON_DATEN: tmp, ...env },
  })
}

test('Vorprüfung mit Attrappe: Pixel 10 Pro XL erkannt, Seriennummer nicht ausgegeben, Exit 0, misst nichts', () => {
  const r = messung(['--pruefen'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /Gerät bereit: Pixel 10 Pro XL/)
  assert.match(r.stdout, /Vorprüfung bestanden/)
  assert.ok(!r.stdout.includes('STUBSERIENNUMMER'), 'Seriennummer darf nicht ausgegeben werden')
  assert.ok(!r.stdout.includes('nicht ein Pixel'))
})

test('Vorprüfung mit anderem Modell: Ablauf läuft weiter, Hinweis auf das falsche Gerät', () => {
  const r = messung(['--pruefen'], { STUB_MODELL: 'Pixel 8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /nicht ein Pixel 10 Pro XL/)
})

test('Ohne Gerät: Exit 3 und nichts wird verändert', () => {
  const r = messung(['--pruefen'], { STUB_LEER: '1' })
  assert.equal(r.status, 3, r.stdout + r.stderr)
  assert.match(r.stdout, /Kein Gerät sichtbar/)
})

test('Ungültige Optionen: --anzeige nur browser oder pwa, pwa nicht in der Simulation', () => {
  assert.equal(messung(['--anzeige', 'sonst']).status, 2)
  const sim = messung(['--simulation', '--anzeige', 'pwa'])
  assert.equal(sim.status, 2)
  assert.match(sim.stderr, /nur am Gerät/)
  assert.equal(messung(['--offline-sekunden', '0']).status, 2)
})

test('start.sh leistung --trocken: --mit-offline und --anzeige landen im Messaufruf, Standardaufruf unverändert', () => {
  const r = spawnSync('bash', [START, 'leistung', '--trocken', '--mit-offline', '--anzeige', 'pwa'], { encoding: 'utf8', env: { ...process.env, KYDON_ADB: attrappe } })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /--abschnitte leistungstest,dauerlauf,offline --port 4173 --anzeige pwa/)
  const std = spawnSync('bash', [START, 'leistung', '--trocken', '--dauer', '6'], { encoding: 'utf8', env: { ...process.env, KYDON_ADB: attrappe } })
  assert.match(std.stdout, /--abschnitte leistungstest,dauerlauf --port 4173 --dauer 6/)
  const falsch = spawnSync('bash', [START, 'leistung', '--trocken', '--anzeige', 'sonst'], { encoding: 'utf8' })
  assert.equal(falsch.status, 2)
})
