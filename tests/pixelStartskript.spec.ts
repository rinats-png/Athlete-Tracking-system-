import { test, expect } from '@playwright/test'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
// @ts-expect-error — Auswertung ist bewusst reines JavaScript (wie scripts/pixel/lib/bericht.mjs).
import { baueBericht, dauerlaufKennzahlen } from '../scripts/pixel/lib/bericht.mjs'
// @ts-expect-error — dito.
import { zusammenfassungAus } from '../scripts/pixel/lib/zusammenfassung.mjs'

/**
 * R13.22-P: gemeinsamer Startbefehl scripts/pixel/start.sh — ohne Gerät geprüft.
 *
 *  1. Struktur: ausführbar, Syntax, alle Befehle vorhanden, kein stilles sudo, kein Herunterladen per curl.
 *  2. Hilfe und falsche Aufrufe.
 *  3. Fehlerpfade mit einer adb-Attrappe: kein Gerät, nicht autorisiert, mehrere Geräte, adb fehlt.
 *     Ein Gerät mit Pixel-Kennung wird erkannt; die Seriennummer erscheint nicht in der Ausgabe.
 *  4. Trockenlauf: zeigt nur, ruft kein adb auf, baut nichts, erklärt nichts als erledigt.
 *  5. Zusammenfassung und Export (lokal, Repository ausgeschlossen).
 *
 * Kein echtes Gerät. Aufruf: npx playwright test tests/pixelStartskript.spec.ts --project=phone
 */

const SKRIPT = 'scripts/pixel/start.sh'
const BEFEHLE = ['einrichten', 'usb', 'vorschau', 'kamera', 'modelle', 'leistung', 'export', 'zusammenfassung', 'alles']
const ROOT = resolve(process.cwd())
const SERIE = 'PIXELTEST1'

/** Frische Umgebung ohne geerbte KYDON_-Schalter, Datenordner in einem leeren Temp-Verzeichnis. */
function umgebung(extra: Record<string, string> = {}) {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith('KYDON_')) env[k] = v
  return { ...env, KYDON_DATEN: mkdtempSync(join(tmpdir(), 'pixel-daten-')), KYDON_WSL: '1', ...extra }
}

function start(args: string[], extra: Record<string, string> = {}) {
  const r = spawnSync('bash', [SKRIPT, ...args], { cwd: ROOT, encoding: 'utf8', env: umgebung(extra), timeout: 120_000 })
  return { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

/** adb-Attrappe: meldet die angegebenen Gerätezeilen; protokolliert jeden Aufruf. */
function attrappe(geraete: string[], modell = 'Pixel_10_Pro_XL') {
  const dir = mkdtempSync(join(tmpdir(), 'pixel-adb-'))
  const log = join(dir, 'aufrufe.log')
  const adb = join(dir, 'adb')
  writeFileSync(
    adb,
    `#!/bin/bash
echo "$@" >> "${log}"
if [ "$1" = "-s" ]; then shift 2; fi
case "$1" in
  version) echo "Android Debug Bridge version 1.0.41";;
  devices)
    echo "List of devices attached"
    ${geraete.map((z) => `echo "${z}"`).join('\n    ')}
    ;;
  shell) case "$*" in *"getprop ro.product.model"*) echo "${modell}";; esac;;
esac
exit 0
`,
  )
  chmodSync(adb, 0o755)
  return { adb, log: () => (existsSync(log) ? readFileSync(log, 'utf8') : '') }
}

test.describe('Struktur', () => {
  test('Datei ausführbar, Syntax gültig, Befehle und Sicherheitsregeln vorhanden', () => {
    expect(existsSync(join(ROOT, SKRIPT))).toBe(true)
    expect(statSync(join(ROOT, SKRIPT)).mode & 0o111).not.toBe(0)
    const r = spawnSync('bash', ['-n', SKRIPT], { cwd: ROOT, encoding: 'utf8' })
    expect(r.status, r.stderr).toBe(0)
    const quelle = readFileSync(join(ROOT, SKRIPT), 'utf8')
    expect(quelle).toContain('set -euo pipefail')
    for (const b of BEFEHLE) expect(quelle, b).toMatch(new RegExp(`^\\s*${b}\\)`, 'm'))
    // sudo nur für die Installation von adb, und die steht hinter einer Bestätigung
    const sudoZeilen = quelle.split('\n').map((z, i) => [z, i] as const).filter(([z]) => /^\s*sudo\s/.test(z))
    expect(sudoZeilen).toHaveLength(1)
    const sudoPos = sudoZeilen[0][1]
    expect(quelle.split('\n').slice(0, sudoPos).join('\n')).toMatch(/adb_installieren\(\) \{[\s\S]*\[\[ -t 0 \]\][\s\S]*read -r/)
    // nichts wird per curl | sh oder wget geholt
    expect(quelle).not.toMatch(/curl[^\n]*\|\s*(ba)?sh/)
    expect(quelle).not.toMatch(/\bwget\b/)
    // Modellgewichte werden hier nie geladen
    expect(quelle).not.toMatch(/models\/.*\.task.*(curl|wget)/)
  })
})

test.describe('Hilfe und falsche Aufrufe', () => {
  test('hilfe, -h und ohne Befehl zeigen alle Befehle und Optionen', () => {
    for (const args of [['hilfe'], ['--help'], []]) {
      const r = start(args)
      expect(r.code, args.join(' ')).toBe(0)
      for (const b of BEFEHLE) expect(r.out).toContain(b)
      expect(r.out).toContain('--trocken')
      expect(r.out).toContain('--ja')
      expect(r.out).toContain('KYDON_DATEN')
      expect(r.out).toContain('docs/r13/pixel-lenovo-anleitung.md')
    }
  })

  test('unbekannter Befehl und unbekannte Option: Exit 2 mit Hinweis', () => {
    const a = start(['gibtsnicht'])
    expect(a.code).toBe(2)
    expect(a.out).toContain('Unbekannter Befehl')
    const b = start(['usb', '--gibtsnicht'])
    expect(b.code).toBe(2)
    expect(b.out).toContain('Unbekannte Option')
  })

  test('Option ohne Wert und ungültiger Port: Exit 2', () => {
    expect(start(['usb', '--port']).code).toBe(2)
    const p = start(['usb', '--port', '80'])
    expect(p.code).toBe(2)
    expect(p.out).toContain('--port muss')
  })
})

test.describe('Fehlerpfade ohne Gerät', () => {
  test('kein Gerät: usb meldet Exit 3 mit WSL2-Hinweisen (usbipd-win)', () => {
    const a = attrappe([])
    const r = start(['usb'], { KYDON_ADB: a.adb })
    expect(r.code).toBe(3)
    expect(r.out).toContain('Kein Gerät sichtbar')
    expect(r.out).toContain('usbipd-win')
    expect(r.out).toContain('usbipd attach --wsl --busid')
    expect(r.out).toContain('adb.exe')
  })

  test('kein Gerät ohne WSL: Hinweise ohne usbipd', () => {
    const a = attrappe([])
    const r = start(['usb'], { KYDON_ADB: a.adb, KYDON_WSL: '0' })
    expect(r.code).toBe(3)
    expect(r.out).not.toContain('usbipd')
  })

  test('nicht autorisiert: Exit 3 mit Anweisung am Telefon', () => {
    const a = attrappe([`${SERIE}\tunauthorized usb:1-1`])
    const r = start(['usb'], { KYDON_ADB: a.adb })
    expect(r.code).toBe(3)
    expect(r.out).toContain('nicht autorisiert')
    expect(r.out).toContain('Immer von diesem Computer zulassen')
  })

  test('mehrere Geräte ohne Wahl: Exit 3; mit unbekannter Kennung: Exit 3', () => {
    const a = attrappe([`${SERIE} device product:x model:Pixel_10_Pro_XL`, 'ZWEITES device product:y model:Anderes'])
    const mehr = start(['usb'], { KYDON_ADB: a.adb })
    expect(mehr.code).toBe(3)
    expect(mehr.out).toContain('Mehrere Geräte')
    const falsch = start(['usb', '--seriennummer', 'GIBTSNICHT'], { KYDON_ADB: a.adb })
    expect(falsch.code).toBe(3)
    expect(falsch.out).toContain('nicht bereit oder nicht angeschlossen')
  })

  test('adb fehlt oder KYDON_ADB zeigt ins Leere: Exit 4 mit Anweisung', () => {
    const r = start(['usb'], { KYDON_ADB: '/gibt/es/nicht/adb' })
    expect(r.code).toBe(4)
    expect(r.out).toContain('nicht ausführbar')
  })

  test('leistung und kamera brechen vor jeder Messung ab, wenn kein Gerät da ist', () => {
    const a = attrappe([])
    for (const befehl of ['leistung', 'kamera']) {
      const r = start([befehl], { KYDON_ADB: a.adb })
      expect(r.code, befehl).toBe(3)
      expect(r.out, befehl).toContain('Kein Gerät sichtbar')
      expect(r.out, befehl).not.toContain('pixel-messung')
    }
    // Nichts wurde am Telefon verändert: kein reverse, kein shell-Aufruf
    const aufrufe = a.log()
    expect(aufrufe).not.toContain('reverse')
    expect(aufrufe).not.toContain('am start')
  })

  test('kamera ohne laufenden Vorschau-Server: Exit 1 mit Hinweis auf vorschau', () => {
    const a = attrappe([`${SERIE} device product:x model:Pixel_10_Pro_XL`])
    const r = start(['kamera', '--port', '4999'], { KYDON_ADB: a.adb })
    expect(r.code).toBe(1)
    expect(r.out).toContain('Vorschau-Server läuft nicht')
    expect(r.out).toContain('start.sh vorschau')
    expect(a.log()).not.toContain('reverse tcp')
  })
})

test.describe('Gerät vorhanden (Attrappe)', () => {
  test('ein Gerät mit Pixel-Kennung: usb besteht, Seriennummer erscheint nicht in der Ausgabe', () => {
    const a = attrappe([`${SERIE} device product:x model:Pixel_10_Pro_XL device:y`])
    const r = start(['usb'], { KYDON_ADB: a.adb })
    expect(r.code, r.out).toBe(0)
    expect(r.out).toContain('Pixel_10_Pro_XL')
    expect(r.out).toContain('USB-Verbindung in Ordnung')
    expect(r.out).not.toContain(SERIE)
    expect(r.out).not.toContain('nicht ein Pixel 10 Pro XL')
  })

  test('ein anderes Gerät: usb besteht, der Hinweis sagt, dass die Ziele nicht gemessen werden', () => {
    const a = attrappe([`${SERIE} device product:x model:Anderes device:y`], 'Anderes_Telefon')
    const r = start(['usb'], { KYDON_ADB: a.adb })
    expect(r.code).toBe(0)
    expect(r.out).toContain('nicht ein Pixel 10 Pro XL')
    expect(r.out).toContain('nicht gemessen')
  })
})

test.describe('Trockenlauf', () => {
  test('alles --trocken: ruft kein adb auf, baut nichts, meldet nichts als erledigt', () => {
    const a = attrappe([`${SERIE} device product:x model:Pixel_10_Pro_XL device:y`])
    const dist = join(mkdtempSync(join(tmpdir(), 'pixel-dist-')), 'dist')
    const r = start(['alles', '--trocken'], { KYDON_ADB: a.adb, KYDON_DIST_ORT: dist })
    expect(r.code, r.out).toBe(0)
    expect(r.out).toContain('(Trockenlauf)')
    expect(a.log()).toBe('')
    expect(existsSync(dist)).toBe(false)
    expect(r.out).not.toContain('✔ Einrichtung vollständig')
    expect(r.out).not.toContain('✔ Bau fertig')
    expect(r.out).not.toContain('✔ Export:')
    // die Reihenfolge der Schritte ist sichtbar
    const reihe = ['Einrichtung', 'Vorschau-Bau', 'Modellvergleich', 'USB-Verbindung', 'Leistungsbenchmark', 'Ergebnisexport', 'Automatische Zusammenfassung']
    let pos = -1
    for (const s of reihe) {
      const p = r.out.indexOf(s)
      expect(p, s).toBeGreaterThan(pos)
      pos = p
    }
  })

  test('leistung --trocken nennt den Messaufruf mit den zwei Abschnitten und misst nicht', () => {
    const a = attrappe([`${SERIE} device product:x model:Pixel_10_Pro_XL device:y`])
    const r = start(['leistung', '--trocken', '--dauer', '6'], { KYDON_ADB: a.adb })
    expect(r.code).toBe(0)
    expect(r.out).toContain('pixel-messung.sh --abschnitte leistungstest,dauerlauf --port 4173 --dauer 6')
    expect(a.log()).toBe('')
  })

  test('modelle: Vorgabe ist Offline-Prüfung und Plan; der volle Lauf nur mit --voll', () => {
    const plan = start(['modelle', '--trocken'])
    expect(plan.code).toBe(0)
    expect(plan.out).toContain('npm run motion:modelle:pruefen')
    expect(plan.out).toContain('npm run motion:modelle -- --trocken')
    expect(plan.out).not.toMatch(/npm run motion:modelle --alle|npm run motion:modelle$/m)
    const voll = start(['modelle', '--voll', '--trocken'])
    expect(voll.out).toContain('npm run motion:modelle')
    expect(voll.out).toContain('Rechensperre')
  })

  test('vorschau --trocken: Bau und Server werden nur angekündigt', () => {
    const dist = join(mkdtempSync(join(tmpdir(), 'pixel-dist-')), 'dist')
    const r = start(['vorschau', '--trocken'], { KYDON_DIST_ORT: dist })
    expect(r.code).toBe(0)
    expect(r.out).toContain('scripts/pruefbau.sh')
    expect(r.out).toContain('auslieferungsServer.mjs')
    expect(existsSync(dist)).toBe(false)
  })

  test('KYDON_TROCKEN=1 wirkt wie --trocken', () => {
    const a = attrappe([])
    const r = start(['usb'], { KYDON_ADB: a.adb, KYDON_TROCKEN: '1' })
    expect(r.code).toBe(0)
    expect(r.out).toContain('(Trockenlauf)')
    expect(a.log()).toBe('')
  })
})

test.describe('Port-Schutz der Messung', () => {
  test('belegter Port: die Messung startet nicht und misst nicht gegen einen fremden Server', async () => {
    const { createServer } = await import('node:http')
    const fremd = createServer((_, antwort) => { antwort.writeHead(200); antwort.end('<html>fremd</html>') })
    await new Promise<void>((ok) => fremd.listen(0, '127.0.0.1', () => ok()))
    const port = (fremd.address() as { port: number }).port
    try {
      // asynchron: der Testserver läuft in diesem Prozess und muss die Anfrage der Messung beantworten können
      const r = await new Promise<{ code: number | null; out: string }>((ok) => {
        const kind = spawn(process.execPath, ['scripts/pixel/messung.mjs', '--simulation', '--kurz', '--port', String(port), '--ausgabe', mkdtempSync(join(tmpdir(), 'pixel-port-'))], { cwd: ROOT, env: umgebung() })
        let out = ''
        kind.stdout.on('data', (d) => (out += d))
        kind.stderr.on('data', (d) => (out += d))
        const zeit = setTimeout(() => kind.kill(), 90_000)
        kind.on('exit', (code) => { clearTimeout(zeit); ok({ code, out }) })
      })
      expect(r.code).toBe(1)
      expect(r.out).toContain('schon belegt')
    } finally {
      fremd.close()
    }
  })
})

test.describe('Zusammenfassung und Export (lokal)', () => {
  test('zusammenfassungAus: Simulation bleibt «nicht gemessen», offene Punkte und Aufgaben stehen da', () => {
    const p = Array.from({ length: 30 }, (_, i) => ({ t: i * 10, heapMb: 20 + i * 0.01, fps: 24, ms: 20, zaehlung: 0 }))
    const b = baueBericht({
      id: 'pixel-test-sim', quelle: 'simulation', gestartet: '2026-12-21T10:00:00.000Z', beendet: '2026-12-21T10:20:00.000Z',
      geraet: { modell: 'Simulation (Chromium ohne Gerät)', chrome: '158', gpu: 'SwiftShader' },
      build: { git: 'abc1234', git_unsauber: false, dist_hash: '0123456789ab', app_version: '0.1.0' },
      parameter: {}, zustand: 'vollstaendig',
      abschnitte: {
        dauerlauf: { status: 'fertig', kennzahlen: dauerlaufKennzahlen(p, 60) },
        bewegung: { status: 'fertig', schritte: [{ id: 'squat', name: 'Kniebeugen', erkannt: 9, tatsaechlich: 10, referenzQuelle: 'Vorgabe, nicht bestätigt' }] },
        zyklen: { status: 'fehlgeschlagen', anmerkung: 'Kamera blieb aus' },
      },
      handlungen: [{ nr: 1, zeit: '2026-12-21T10:01:00.000Z', text: 'Jetzt 10 Kniebeugen' }], protokoll: [],
    })
    const md: string = zusammenfassungAus(b)
    expect(md).toContain('# Zusammenfassung')
    expect(md).toContain('Simulation, kein Gerät: keine Aussage über das Pixel')
    expect(md).toContain('nicht gemessen')
    expect(md).toContain('Abschnitte fehlgeschlagen: zyklen')
    expect(md).toContain('1 Übung(en) ohne bestätigte Wiederholungszahl')
    expect(md).toContain('Anzahl: 1')
    expect(md).toContain('| Kniebeugen | 10 | 9 | -1 |')
  })

  test('zusammenfassung.mjs schreibt die Datei in den Ergebnisordner und fehlt die Messung, Exit 3', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pixel-zus-'))
    const leer = spawnSync(process.execPath, ['scripts/pixel/lib/zusammenfassung.mjs', dir], { cwd: ROOT, encoding: 'utf8' })
    expect(leer.status).toBe(3)
    const b = baueBericht({ id: 'x', quelle: 'geraet', gestartet: 't', beendet: 't', geraet: { modell: 'Pixel 10 Pro XL' }, build: {}, parameter: {}, abschnitte: {}, handlungen: [], protokoll: [], zustand: 'vollstaendig' })
    writeFileSync(join(dir, 'pixel-messung.json'), JSON.stringify(b))
    const r = spawnSync(process.execPath, ['scripts/pixel/lib/zusammenfassung.mjs', dir], { cwd: ROOT, encoding: 'utf8' })
    expect(r.status).toBe(0)
    expect(existsSync(join(dir, 'zusammenfassung.md'))).toBe(true)
    // Ein Gerät ohne Dauerlauf: beide Ziele bleiben «nicht gemessen», und das steht unter den offenen Punkten.
    const md = readFileSync(join(dir, 'zusammenfassung.md'), 'utf8')
    expect(md).toContain('Dauerlauf nicht durchgeführt')
    expect(md).not.toContain('Simulation, kein Gerät: keine Aussage')
  })

  test('export: Ziel im Repository wird abgelehnt (Exit 2), außerhalb kopiert mit Prüfsummen', () => {
    const ergebnisse = mkdtempSync(join(tmpdir(), 'pixel-erg-'))
    const lauf = join(ergebnisse, '_ergebnisse', 'pixel', '2026-12-21_101010')
    spawnSync('mkdir', ['-p', lauf])
    writeFileSync(join(lauf, 'pixel-messung.json'), '{}')
    writeFileSync(join(lauf, 'bericht.md'), '# x')
    const imRepo = start(['export', '--ordner', lauf], { KYDON_EXPORT: join(ROOT, 'exportiert-test') })
    expect(imRepo.code).toBe(2)
    expect(imRepo.out).toContain('Export ins Repository ist nicht erlaubt')
    expect(existsSync(join(ROOT, 'exportiert-test'))).toBe(false)

    const ziel = mkdtempSync(join(tmpdir(), 'pixel-export-'))
    const r = start(['export', '--ordner', lauf], { KYDON_EXPORT: ziel })
    expect(r.code, r.out).toBe(0)
    expect(existsSync(join(ziel, '2026-12-21_101010', 'pixel-messung.json'))).toBe(true)
    expect(readFileSync(join(ziel, '2026-12-21_101010', 'SHA256SUMS'), 'utf8')).toContain('bericht.md')
  })
})
