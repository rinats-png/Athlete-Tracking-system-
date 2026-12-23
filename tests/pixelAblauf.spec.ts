import { test, expect } from '@playwright/test'
import { spawn, spawnSync, execFileSync, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
// @ts-expect-error — Prüfskripte sind bewusst reines JavaScript (wie scripts/auditPolicies.mjs).
import { AUSWERTUNG, alsCsv, alsMarkdown, alsModelleBericht, baueBericht, bewerteZiele, dauerlaufKennzahlen, steigung, tKrit } from '../scripts/pixel/lib/bericht.mjs'
// @ts-expect-error — dito.
import { parseAkku, parseBildschirm, parseGeraete, parsePssMb, parseThermalStatus, parseVersionName } from '../scripts/pixel/lib/adb.mjs'

/**
 * R13.22-P: automatisierter Pixel-Prüfablauf (scripts/pixel/pixel-messung.sh), ohne Gerät geprüft.
 *
 *  1. Auswertung rein: Steigung, Zielbewertung «erreicht / nicht erreicht / nicht gemessen», Ausgabeformate.
 *  2. adb-Ausgaben lesen.
 *  3. Trockenlauf «Simulation» gegen den Prüfbau (Chromium mit künstlicher Kamera): ganzer Ablauf, gleicher Export,
 *     gekennzeichnet «Simulation, kein Gerät»; dazu das Dashboard liest den Bericht.
 *  4. Gerätepfad mit einer adb-Attrappe: dieselbe Fernsteuerung über Chrome Remote Debugging (an einem lokal
 *     gestarteten Chromium), `adb reverse` und `adb forward` werden aufgerufen und am Ende aufgehoben. Das ist kein
 *     Beleg für das Pixel — nur dafür, dass die Skripte den Gerätepfad durchlaufen.
 *
 * Mit Prüfbau und Port, wie die anderen Fälle (KYDON_DIST / KYDON_PORT, Port 4234 im Auftrag R13.22-P):
 *   scripts/pruefbau.sh /tmp/pixel-dist && KYDON_DIST=/tmp/pixel-dist KYDON_PORT=4234 npx playwright test tests/pixelAblauf.spec.ts --project=phone
 */

const PORT = Number(process.env.KYDON_PORT ?? 4173)
const URL_APP = `http://127.0.0.1:${PORT}`
const preinstalled = '/opt/pw-browsers/chromium'

function ergebnisOrdner(basis: string): string {
  const eintraege = readdirSync(basis).sort()
  expect(eintraege.length).toBeGreaterThan(0)
  return join(basis, eintraege[eintraege.length - 1])
}

function startMessung(args: string[], env: Record<string, string> = {}) {
  return new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn(process.execPath, ['scripts/pixel/messung.mjs', ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    p.stdout!.on('data', (d) => (out += d))
    p.stderr!.on('data', (d) => (out += d))
    p.on('exit', (code) => resolve({ code, out }))
  })
}

test.describe('Auswertung (rein)', () => {
  test('Steigung: bekannte Gerade, Einlauf und Intervall', () => {
    // 0,5 MB/min nach dem Einlauf, davor ein Sprung (Modellladen), der nicht zählen darf.
    const punkte = [{ t: 5, mb: 2 }, ...Array.from({ length: 20 }, (_, i) => ({ t: 60 + i * 15, mb: 10 + (0.5 * (i * 15)) / 60 }))]
    const s = steigung(punkte, 60)
    expect(s.n).toBe(20)
    expect(s.mbJeMin).toBeCloseTo(0.5, 2)
    expect(s.ki.unten).toBeLessThanOrEqual(0.5)
    expect(s.ki.oben).toBeGreaterThanOrEqual(0.5)
    expect(s.anfangMb).toBeCloseTo(10, 1)
    expect(steigung([{ t: 70, mb: 1 }], 60).mbJeMin).toBeNull()
    expect(tKrit(10)).toBeCloseTo(2.228, 1)
    expect(tKrit(1000)).toBeCloseTo(1.962, 2)
  })

  const proben = (fps: number, heapJeMin: number, dauerS = 360, schritt = 5) =>
    Array.from({ length: Math.floor(dauerS / schritt) + 1 }, (_, i) => ({ t: i * schritt, heapMb: 20 + (heapJeMin * i * schritt) / 60 + (i % 2 ? 0.05 : -0.05), fps, ms: 1000 / fps / 2, zaehlung: 0 }))
  const lauf = (quelle: string, modell: string, p: unknown[]) => ({ quelle, geraet: { modell }, dauerlauf: p.length ? dauerlaufKennzahlen(p, 60) : null })

  test('Ziele: erreicht / nicht erreicht / nicht gemessen', () => {
    const pixel = 'Pixel 10 Pro XL'
    const gut = bewerteZiele(lauf('geraet', pixel, proben(24, 0)))
    expect(gut.map((z: { status: string }) => z.status)).toEqual(['erreicht', 'erreicht'])
    // zu langsam
    expect(bewerteZiele(lauf('geraet', pixel, proben(17, 0)))[0].status).toBe('nicht erreicht')
    // Speicher wächst belegbar (1 MB/min)
    const waechst = bewerteZiele(lauf('geraet', pixel, proben(24, 1)))[1]
    expect(waechst.status).toBe('nicht erreicht')
    expect(waechst.grund).toContain('belegt')
    // zu kurz: Speicher nicht gemessen, Bildrate hat genug Ablesungen
    const kurz = bewerteZiele(lauf('geraet', pixel, proben(24, 0, 120)))
    expect(kurz[1].status).toBe('nicht gemessen')
    expect(kurz[1].grund).toContain('zu kurz')
    // zu wenig Ablesungen der Bildrate
    expect(bewerteZiele(lauf('geraet', pixel, proben(24, 0, 60, 5)))[0].status).toBe('nicht gemessen')
    // anderes Gerät und Simulation erreichen nie ein Ziel
    expect(bewerteZiele(lauf('geraet', 'Pixel 9', proben(30, 0))).every((z: { status: string }) => z.status === 'nicht gemessen')).toBe(true)
    const sim = bewerteZiele(lauf('simulation', 'Simulation', proben(30, 0)))
    expect(sim.every((z: { status: string; grund: string }) => z.status === 'nicht gemessen' && z.grund.includes('Simulation'))).toBe(true)
    // ohne Dauerlauf
    expect(bewerteZiele({ quelle: 'geraet', geraet: { modell: pixel }, dauerlauf: null }).every((z: { status: string }) => z.status === 'nicht gemessen')).toBe(true)
    // Rauschgrenze ist festgeschrieben (Auswertung, nicht App)
    expect(AUSWERTUNG.fpsZiel).toBe(20)
  })

  test('Bericht: Format «pixel-messung», CSV, Markdown, Dashboard-Begleitdatei', () => {
    const p = proben(24, 0)
    const b = baueBericht({
      id: 'pixel-test', quelle: 'geraet', gestartet: '2026-12-20T10:00:00.000Z', beendet: '2026-12-20T10:20:00.000Z',
      geraet: { modell: 'Pixel 10 Pro XL', android: '16', chrome: '140.0.0.0', gpu: 'Mali', user_agent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10 Pro XL) Chrome/140' },
      build: { git: 'abc1234', git_unsauber: false, dist_hash: '0123456789ab', app_version: '1.0.0' },
      parameter: {},
      abschnitte: {
        leistungstest: { status: 'fertig', anmerkung: '', ergebnisse: [{ model: 'lite', delegate: 'GPU', resolution: 480, available: true, inferenceFps: 29, procMsMedian: 12, procMsP95: 18, poseShare: 0.9, loadMs: 300, error: null }, { model: 'heavy', delegate: null, resolution: null, available: false, error: 'nicht im Bau' }] },
        dauerlauf: { status: 'fertig', anmerkung: '', kennzahlen: dauerlaufKennzahlen(p, 60) },
        bewegung: { status: 'fertig', anmerkung: '', schritte: [{ id: 'squat', erkannt: 9, tatsaechlich: 10, referenzQuelle: 'Betreiber genannt' }] },
      },
      handlungen: [{ nr: 1, zeit: '2026-12-20T10:01:00.000Z', text: 'Jetzt 10 Kniebeugen' }], protokoll: [],
    })
    expect(b.art).toBe('pixel-messung')
    expect(b.kennzeichnung).toBe('Gerätemessung')
    expect(b.ziele.map((z: { id: string; status: string }) => `${z.id}:${z.status}`)).toEqual(['fps:erreicht', 'speicher:erreicht'])
    const csv = alsCsv(b).split('\r\n')
    expect(csv[0]).toBe('lauf_id,quelle,geraet,abschnitt,kennzahl,wert,einheit,n,hinweis')
    expect(csv.some((z: string) => z.startsWith('pixel-test,geraet,Pixel 10 Pro XL,leistungstest,lite-GPU-480.inferenz_fps,29,'))).toBe(true)
    expect(csv.some((z: string) => z.includes(',bewegung,squat.abweichung,-1,'))).toBe(true)
    expect(csv.some((z: string) => z.includes(',ziel,fps,erreicht,'))).toBe(true)
    const md = alsMarkdown(b)
    expect(md).toContain('**Gerätemessung.**')
    expect(md).toContain('| **erreicht** |')
    expect(md).toContain('nicht verfügbar')
    const h = alsModelleBericht(b)
    expect(h.art).toBe('verfahrensvergleich')
    expect(h.titel).toMatch(/^R13\.20-H /)
    expect(h.geraet.name).toBe('Pixel 10 Pro XL')
    expect(h.eintraege[0]).toMatchObject({ verfahren: 'mediapipe-lite-GPU', fps_erreicht: 29 })
    expect(h.eintraege.some((e: { heap_mb_je_min?: number }) => typeof e.heap_mb_je_min === 'number')).toBe(true)
    expect(h.eintraege.every((e: { verfahren: string }) => !/heavy/.test(e.verfahren))).toBe(true)
  })

  test('adb-Ausgaben lesen', () => {
    expect(parseGeraete('List of devices attached\nABC123\tdevice usb:1-1 product:x model:Pixel_10_Pro_XL device:y\nDEF\tunauthorized\n\n')).toEqual([
      { seriennummer: 'ABC123', zustand: 'device', modell: 'Pixel_10_Pro_XL' },
      { seriennummer: 'DEF', zustand: 'unauthorized', modell: null },
    ])
    expect(parseAkku('  AC powered: false\n  USB powered: true\n  Wireless powered: false\n  status: 2\n  level: 83\n  temperature: 312\n')).toEqual({ level: 83, ladend: true, tempC: 31.2, status: 2 })
    expect(parseThermalStatus('Thermal Status: 1\nCached temperatures:')).toBe(1)
    expect(parsePssMb('        TOTAL PSS:   524288            TOTAL RSS:   700000')).toBe(512)
    expect(parseVersionName('    versionCode=1 minSdk=29\n    versionName=140.0.7339.1\n')).toBe('140.0.7339.1')
    expect(parseBildschirm('  mWakefulness=Awake\n', 'isKeyguardShowing=false')).toEqual({ an: true, gesperrt: false })
    expect(parseBildschirm('  mWakefulness=Asleep\n', 'mShowingLockscreen=true')).toEqual({ an: false, gesperrt: true })
  })

  test('Vorprüfung ohne Gerät bricht ab und ändert nichts', () => {
    const r = spawnSync(process.execPath, ['scripts/pixel/messung.mjs', '--pruefen'], { encoding: 'utf8', env: { ...process.env, KYDON_ADB: '/gibt-es-nicht/adb', PATH: join(process.execPath, '..') } })
    expect(r.status).toBe(3)
    expect(r.stdout).toContain('adb nicht gefunden')
    expect(r.stdout).toContain('Vorprüfung nicht bestanden')
    const h = spawnSync(process.execPath, ['scripts/pixel/messung.mjs', '--abschnitte', 'gibtsnicht'], { encoding: 'utf8' })
    expect(h.status).toBe(2)
  })

  test('Skripte: Syntax und ausführbar', () => {
    for (const f of ['scripts/pixel/messung.mjs', 'scripts/pixel/lib/ablauf.mjs', 'scripts/pixel/lib/adb.mjs', 'scripts/pixel/lib/bericht.mjs']) execFileSync(process.execPath, ['--check', f])
    execFileSync('bash', ['-n', 'scripts/pixel/pixel-messung.sh'])
    const hilfe = execFileSync('scripts/pixel/pixel-messung.sh', ['--help'], { encoding: 'utf8' })
    expect(hilfe).toContain('--simulation')
    expect(hilfe).toContain('--pruefen')
  })
})

test.describe.serial('Trockenlauf ohne Gerät (Prüfbau, künstliche Kamera)', () => {
  test.describe.configure({ timeout: 900_000 })
  const aus = mkdtempSync(join(tmpdir(), 'pixel-sim-'))
  let dashboard: ChildProcess | undefined
  test.afterAll(() => dashboard?.kill())

  test('Simulation: ganzer Ablauf, Export, gekennzeichnet «Simulation, kein Gerät»', async () => {
    // Eine Minute statt der 30 s von --kurz: Ein langsamer Rechner braucht je Probe (mit
    // Speicherbereinigung) mehrere Sekunden und käme sonst nicht auf genügend Proben.
    const r = await startMessung(['--simulation', '--kurz', '--dauer', '1', '--url', URL_APP, '--ausgabe', aus, '--ohne-fragen'])
    expect(r.out).not.toMatch(/✘ Prüfbau|Cannot find/)
    expect(r.code, r.out.slice(-3000)).toBe(0)
    const dir = ergebnisOrdner(aus)
    expect(dir).toContain('_simulation')
    for (const f of ['pixel-messung.json', 'pixel-messung.csv', 'bericht.md', 'r13-20-modelle-pixel.json', 'app-export.json', 'app-export.csv', 'lauf.log']) expect(existsSync(join(dir, f)), f).toBe(true)
    const b = JSON.parse(readFileSync(join(dir, 'pixel-messung.json'), 'utf8'))
    expect(b.art).toBe('pixel-messung')
    expect(b.protokoll_version).toBe(1)
    expect(b.quelle).toBe('simulation')
    expect(b.kennzeichnung).toBe('Simulation, kein Gerät')
    expect(b.geraet.modell).toContain('Simulation')
    expect(b.geraet.chrome).toBeTruthy()
    expect(b.build.dist_hash).toBeTruthy()
    // Jedes Ziel bleibt «nicht gemessen»: eine Simulation erreicht nichts.
    expect(b.ziele.map((z: { status: string }) => z.status)).toEqual(['nicht gemessen', 'nicht gemessen'])
    const st = Object.fromEntries(Object.entries(b.abschnitte).map(([k, v]) => [k, (v as { status: string }).status]))
    expect(st).toMatchObject({ leistungstest: 'fertig', gpu_ausfall: 'fertig', dauerlauf: 'fertig', zyklen: 'fertig', bewegung: 'fertig', energie: 'fertig', export: 'fertig' })
    // Leistungstest: Modell × Rechenweg gemessen, «heavy» ausdrücklich nicht verfügbar.
    const lt = b.abschnitte.leistungstest.ergebnisse
    expect(lt.filter((e: { available: boolean; inferenceFps: number | null }) => e.available && (e.inferenceFps ?? 0) > 0).length).toBeGreaterThanOrEqual(4)
    expect(lt.some((e: { model: string; available: boolean }) => e.model === 'heavy' && !e.available)).toBe(true)
    // Dauerlauf: Proben mit Heap nach Speicherbereinigung, Stillstand ohne Zählung.
    const dl = b.abschnitte.dauerlauf
    expect(dl.proben.length, `Zeitpunkte der Proben in s: ${dl.proben.map((p: { t: number }) => p.t).join(', ')}`).toBeGreaterThan(8)
    expect(dl.proben.every((p: { heapMb: number | null }) => typeof p.heapMb === 'number')).toBe(true)
    expect(dl.kennzahlen.zaehlungMax).toBe(0)
    // GPU-Ausfall: Kontextverlust während der Zählung → Rückfall auf CPU bestätigt.
    expect(b.abschnitte.gpu_ausfall.ergebnis).toMatchObject({ rueckfallAufCpu: true, delegateEnde: 'CPU' })
    // Öffnen/Schließen
    expect(b.abschnitte.zyklen.zyklen).toHaveLength(3)
    expect(b.abschnitte.zyklen.zyklen.every((c: { cameraLive: boolean }) => c.cameraLive)).toBe(true)
    // Aufgaben an den Betreiber: nummeriert, mit Zeitmarke.
    expect(b.handlungen.length).toBeGreaterThanOrEqual(4)
    expect(b.handlungen.map((h: { nr: number }) => h.nr)).toEqual(b.handlungen.map((_: unknown, i: number) => i + 1))
    expect(b.handlungen.every((h: { zeit: string }) => /^\d{4}-\d\d-\d\dT/.test(h.zeit))).toBe(true)
    // Export der App ist mit eingesammelt.
    const app = JSON.parse(readFileSync(join(dir, 'app-export.json'), 'utf8'))
    expect(app.format).toBe('kydon.devicecheck')
    expect(app.protocol.format).toBe('kydon.deviceprotocol')
    expect(app.protocol.steps.open_close.cycles).toHaveLength(3)
    expect(app.runs.length).toBeGreaterThanOrEqual(3)
    // CSV und Dashboard-Begleitdatei
    expect(readFileSync(join(dir, 'pixel-messung.csv'), 'utf8').split('\r\n')[0]).toBe('lauf_id,quelle,geraet,abschnitt,kennzahl,wert,einheit,n,hinweis')
    const h = JSON.parse(readFileSync(join(dir, 'r13-20-modelle-pixel.json'), 'utf8'))
    expect(h).toMatchObject({ art: 'verfahrensvergleich', quelle: 'synthetisch' })
    expect(h.geraet.name).toContain('Simulation')
    expect(readFileSync(join(dir, 'bericht.md'), 'utf8')).toContain('Simulation, kein Gerät')
    // Nichts außer dem lokalen Prüfserver wurde angesprochen (Konto-Dienst und Schriften sind gesperrt).
    expect(r.out).not.toMatch(/supabase\.co|fonts\.g/)
  })

  test('Dashboard liest den Bericht (Ziele «nicht gemessen», Simulation gekennzeichnet)', async ({ page }) => {
    const dir = ergebnisOrdner(aus)
    const dp = 5600 + Math.floor(Math.random() * 300)
    dashboard = spawn(process.execPath, ['tools/motion-validation/dashboard/serve.mjs', '--port', String(dp)], { env: { ...process.env, KYDON_BERICHTE: `${dir}:docs/r13` }, stdio: ['ignore', 'pipe', 'pipe'] })
    await new Promise<void>((ok, nein) => {
      const t = setTimeout(() => nein(new Error('Dashboard startet nicht')), 10_000)
      dashboard!.stdout!.on('data', (d) => { if (String(d).includes('R13-Dashboard')) { clearTimeout(t); ok() } })
    })
    const fehler: string[] = []
    page.on('pageerror', (e) => fehler.push(String(e)))
    page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()) })
    await page.goto(`http://127.0.0.1:${dp}/`)
    // Reiter «Vergleich»: die Simulation zählt als anderes Gerät, nicht übertragbar — das Ziel am Pixel bleibt offen.
    await expect(page.locator('#vergleich')).toContainText('nicht übertragbar')
    await page.getByRole('tab', { name: 'Einzelberichte' }).click()
    const karte = page.locator('section', { has: page.getByRole('heading', { name: 'Pixel-Ablauf, Simulation (kein Gerät)' }) })
    await expect(karte).toBeVisible()
    await expect(karte).toContainText('Simulation, kein Gerät')
    await expect(karte).toContainText('nicht gemessen')
    expect(fehler).toEqual([])
  })
})

test.describe('Gerätepfad mit adb-Attrappe (kein Gerät)', () => {
  test.describe.configure({ timeout: 900_000 })
  test('adb reverse/forward, Chrome Remote Debugging, Bericht «Gerätemessung» mit anderem Gerät → Ziele nicht gemessen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pixel-adb-'))
    const log = join(dir, 'adb.log')
    const adb = join(dir, 'adb')
    writeFileSync(
      adb,
      `#!/bin/bash
echo "$@" >> "${log}"
if [ "$1" = "-s" ]; then shift 2; fi
case "$1" in
  version) echo "Android Debug Bridge version 1.0.41";;
  devices) echo "List of devices attached"; echo "ATTRAPPE1	device product:x model:Attrappe device:y";;
  shell)
    case "$2" in
      "getprop ro.product.model") echo "Attrappe (kein Pixel)";;
      "getprop ro.build.version.release") echo 16;;
      "getprop ro.build.version.sdk") echo 36;;
      "dumpsys package com.android.chrome") echo "    versionName=140.0.1.2";;
      "dumpsys power") echo "  mWakefulness=Awake";;
      "dumpsys window policy") echo "  isKeyguardShowing=false";;
      "dumpsys battery") printf "  AC powered: false\\n  USB powered: true\\n  status: 2\\n  level: 77\\n  temperature: 301\\n";;
      "settings get global stay_on_while_plugged_in") echo 0;;
      "dumpsys thermalservice") echo "Thermal Status: 0";;
      "dumpsys meminfo com.android.chrome") echo "        TOTAL PSS:   512000            TOTAL RSS:   700000";;
    esac;;
esac
exit 0
`,
    )
    chmodSync(adb, 0o755)
    const cdp = 9300 + Math.floor(Math.random() * 300)
    const exe = existsSync(preinstalled) ? preinstalled : chromium.executablePath()
    const profil = mkdtempSync(join(tmpdir(), 'pixel-chrome-'))
    const browser = spawn(exe, ['--headless=new', `--remote-debugging-port=${cdp}`, '--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--user-data-dir=${profil}`, 'about:blank'], { stdio: 'ignore' })
    try {
      for (let i = 0; i < 40; i++) {
        try { if ((await fetch(`http://127.0.0.1:${cdp}/json/version`)).ok) break } catch { /* noch nicht */ }
        await new Promise((r) => setTimeout(r, 500))
      }
      const aus = join(dir, 'aus')
      mkdirSync(aus)
      // localhost:<Port> im Browser = Prüfserver; am Telefon leitet das `adb reverse` — hier läuft der Browser am selben Rechner.
      const r = await startMessung(['--kurz', '--url', `http://localhost:${PORT}`, '--port', String(PORT), '--cdp-port', String(cdp), '--ausgabe', aus, '--ohne-fragen', '--abschnitte', 'dauerlauf,energie,export', '--ohne-neustart'], { KYDON_ADB: adb })
      expect(r.code, r.out.slice(-3000)).toBe(0)
      const ordner = ergebnisOrdner(aus)
      expect(ordner).not.toContain('simulation')
      const b = JSON.parse(readFileSync(join(ordner, 'pixel-messung.json'), 'utf8'))
      expect(b.quelle).toBe('geraet')
      expect(b.kennzeichnung).toBe('Gerätemessung')
      expect(b.geraet).toMatchObject({ modell: 'Attrappe (kein Pixel)', android: '16', chrome_paket: '140.0.1.2' })
      expect(b.geraet.kennung).toMatch(/^[0-9a-f]{10}$/)
      expect(JSON.stringify(b)).not.toContain('ATTRAPPE1') // keine Seriennummer im Bericht
      expect(b.abschnitte.dauerlauf.status).toBe('fertig')
      expect(b.abschnitte.energie).toMatchObject({ status: 'fertig', akkuStartPct: 77, tempStartC: 30.1, thermalStatus: 0 })
      expect(b.abschnitte.energie.pssMaxMb).toBe(500)
      // anderes Gerät → Ziele «nicht gemessen» mit Begründung
      expect(b.ziele.map((z: { status: string }) => z.status)).toEqual(['nicht gemessen', 'nicht gemessen'])
      expect(b.ziele[0].grund).toContain('anderes Gerät')
      const aufrufe = readFileSync(log, 'utf8')
      expect(aufrufe).toContain(`reverse tcp:${PORT} tcp:${PORT}`)
      expect(aufrufe).toContain(`forward tcp:${cdp} localabstract:chrome_devtools_remote`)
      expect(aufrufe).toContain(`reverse --remove tcp:${PORT}`)
      expect(aufrufe).toContain(`forward --remove tcp:${cdp}`)
      expect(aufrufe).toContain('stay_on_while_plugged_in 7')
      expect(aufrufe).toMatch(/stay_on_while_plugged_in 0\s*$/m)
    } finally {
      browser.kill()
    }
  })
})
