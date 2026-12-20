/**
 * Prüffälle Modellvergleich R13.20-H (node --test). Ohne Datensatz und ohne Gewichte:
 * Katalog und Rechte, Ablaufplan (Rechensperre), Sichtbarkeitsvarianten, Lenovo-Skripte im Trockenlauf,
 * dazu die Python-Prüffälle (test_modelle.py) mit der venv, falls vorhanden.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { plan, PY_MODELLE, SCHRITTE } from './modelle.mjs'
import { SCHWELLE, variante } from './zaehlen.mjs'
import { ABBILDUNG, adapter, appBild, nachMp33, pruefeKatalog, voll, ZUORDNUNG } from './schnittstelle.mjs'
import { argumente as geraetArgumente, konfig as geraetKonfig, pruefeErgebnis } from './geraet.mjs'

const hier = path.dirname(fileURLToPath(import.meta.url))
const wurzel = path.resolve(hier, '../../..')
const katalog = JSON.parse(readFileSync(path.join(hier, 'katalog.json'), 'utf8'))

test('Katalog: jedes Modell mit Rechtefeldern; ausgeführt nur, was erlaubt und geprüft ist', () => {
  const ids = new Set()
  for (const m of katalog.modelle) {
    assert.ok(!ids.has(m.id), `doppelt: ${m.id}`)
    ids.add(m.id)
    for (const f of ['lizenzCode', 'lizenzGewichte', 'trainingsdaten', 'kommerziell', 'browser', 'offline', 'status'])
      assert.ok(m[f] != null && m[f] !== '', `${m.id}: ${f} fehlt`)
    assert.ok(['ja', 'nein', 'ungeklärt'].includes(m.kommerziell), `${m.id}: kommerziell=${m.kommerziell}`)
    assert.ok(['ausgefuehrt', 'nur_dokumentiert'].includes(m.status))
    if (m.status === 'nur_dokumentiert') assert.ok(m.grund, `${m.id}: Grund fehlt`)
    // Modelle ohne kommerzielle Nutzbarkeit werden nie ausgeführt (AGPL, NC usw.)
    if (m.kommerziell === 'nein') assert.equal(m.status, 'nur_dokumentiert', `${m.id} darf nicht laufen`)
    // Was ausgeführt wird und geladen werden muss, hat eine Prüfsumme
    if (m.status === 'ausgefuehrt')
      for (const d of m.dateien) if (!d.siehe) assert.match(d.sha256 ?? '', /^[0-9a-f]{64}$/, `${m.id}: SHA-256 fehlt`)
    // Nur lite und full sind Teil der App
    assert.equal(m.imProdukt, ['mediapipe-lite', 'mediapipe-full'].includes(m.id), `${m.id}: imProdukt`)
  }
  for (const m of PY_MODELLE) assert.equal(katalog.modelle.find((x) => x.id === m)?.status, 'ausgefuehrt')
})

test('Katalog: lite/full stimmen mit public/models überein; heavy liegt nie in public/', () => {
  for (const v of ['lite', 'full']) {
    const datei = path.join(wurzel, 'public/models', `pose_landmarker_${v}.task`)
    const soll = katalog.modelle.find((m) => m.id === `mediapipe-${v}`).dateien[0]
    assert.equal(createHash('sha256').update(readFileSync(datei)).digest('hex'), soll.sha256)
  }
  assert.ok(!existsSync(path.join(wurzel, 'public/models/pose_landmarker_heavy.task')), 'heavy gehört nicht in public/')
})

test('Ablauf: jede Posenerkennung hinter der gemeinsamen Rechensperre, Auswertung ohne', () => {
  const b = plan({}, { py: 'py', gruppen: ['a,b', 'c'] })
  const erkennung = b.filter((x) => x.some((s) => s.endsWith('erkennen.py') || s.endsWith('laufzeit.mjs')))
  assert.equal(erkennung.length, (PY_MODELLE.length + 3) * 2)
  for (const x of erkennung) {
    assert.equal(x[0], 'flock')
    assert.match(x[1], /_rechenlauf\.lock$/)
  }
  const rest = b.filter((x) => !erkennung.includes(x))
  assert.deepEqual(rest.map((x) => path.basename(x.find((s) => /\.(py|mjs)$/.test(s)))), ['hybride.py', 'fluss.py', 'zaehlen.mjs', 'bericht.py'])
  assert.ok(b.every((x) => !x.includes('--endtest')), 'nie die Testgruppe')
  assert.throws(() => plan({ schritt: 'loeschen' }, { py: 'py', gruppen: [null] }))
  assert.deepEqual(SCHRITTE, ['erkennen', 'mediapipe', 'hybride', 'fluss', 'zaehlen', 'bericht'])
  const heavy = plan({ schritt: 'mediapipe', mp: 'heavy' }, { py: 'py', gruppen: [null] })[0]
  assert.ok(heavy.includes('heavy') && heavy.some((s) => s.includes('r13-20h/punkte/mediapipe-heavy')))
})

test('Sichtbarkeit: Fremdmodelle roh/schwelle, MediaPipe unverändert', () => {
  const bild = { ms: 0, ausgelassen: false, raw: [[0.1, 0.2, 0, 0.29, 0.9], [0.3, 0.4, 0, 0.31, 0.2]], welt: [[1, 2, 3, 0.5]], aspect: 0.5, luma: { mean: 1 }, procMs: 3 }
  const [s] = variante([bild], 'schwelle')
  assert.equal(SCHWELLE, 0.3)
  assert.deepEqual(s.raw.map((p) => p[3]), [0, 1])
  assert.equal(s.welt, null)
  const [r] = variante([bild], 'roh')
  assert.deepEqual(r.raw.map((p) => [p[3], p[4]]), [[0.29, 0.29], [0.31, 0.31]])
  const [m] = variante([bild], 'mp')
  assert.deepEqual(m.raw, bild.raw)
  assert.deepEqual(m.welt, bild.welt)
  assert.equal(variante([{ ...bild, raw: null }], 'schwelle')[0].raw, null)
})

test('Schnittstelle: jedes ausgeführte Modell hat genau einen Adapter, kein Adapter für nur dokumentierte', () => {
  assert.deepEqual(pruefeKatalog(katalog), [])
  assert.throws(() => adapter('yolo-pose-ultralytics'), /Kein Adapter/)
  const kaputt = { modelle: [{ id: 'movenet-lightning', status: 'nur_dokumentiert', schema: 'coco17' }] }
  assert.ok(pruefeKatalog(kaputt).some((f) => f.includes('nur dokumentiertes')))
})

test('Schnittstelle: Zuordnung JS = altpose/punktzuordnung.py (Punkt für Punkt)', (t) => {
  const kp = Array.from({ length: 26 }, (_, i) => [10 + i * 7.5, 300 - i * 3.25])
  const sc = Array.from({ length: 26 }, (_, i) => ((i * 37) % 100) / 80) // teils > 1 → wird begrenzt
  const py = spawnSync('python3', ['-I', '-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(hier, '..', 'altpose'))}); from punktzuordnung import nach_mp33; d = json.load(sys.stdin); print(json.dumps([nach_mp33(d['kp'], d['sc'], 640, 480, s) for s in ('coco17', 'halpe26')]))`], { input: JSON.stringify({ kp, sc }), encoding: 'utf8' })
  if (py.status !== 0) return t.skip(`python3 nicht verfügbar: ${py.stderr}`)
  const [coco, halpe] = JSON.parse(py.stdout)
  const nah = (a, b) => a.every((p, i) => p.every((v, j) => Math.abs(v - b[i][j]) < 1e-12))
  assert.ok(nah(nachMp33(kp, sc, 640, 480, 'coco17'), coco))
  assert.ok(nah(nachMp33(kp, sc, 640, 480, 'halpe26'), halpe))
})

test('Schnittstelle: MoveNet-Ausschnitt und MediaPipe-Durchreichung', () => {
  // MoveNet: (y, x) im Ausschnitt → Bildanteile; ganzes Bild 640×480 gepolstert auf 640×640
  const roh = Array.from({ length: 17 }, () => [0.5, 0.5, 0.9])
  const b = appBild('movenet-thunder', roh, { ms: 0, breite: 640, hoehe: 480 })
  assert.deepEqual(voll(640, 480), [0, -80, 640])
  assert.deepEqual(b.raw[25], [0.5, 0.5, 0, 1, 1]) // Knie, Variante «schwelle»
  assert.deepEqual(b.raw[1], [0, 0, 0, 0, 0]) // Auge innen: kein Gegenstück
  const r2 = appBild('movenet-thunder', roh, { ms: 0, breite: 640, hoehe: 480, ausschnitt: [100, 50, 200], art: 'roh' })
  assert.deepEqual(r2.raw[11], [200 / 640, 150 / 480, 0, 0.9, 0.9])
  // MediaPipe: Tasks-Objekte → Felder, Sichtbarkeit unverändert
  const mp = Array.from({ length: 33 }, (_, i) => ({ x: i / 33, y: 0.5, z: 0.1, visibility: 0.42, presence: 0.9 }))
  const m = appBild('mediapipe-lite', mp, { ms: 5, breite: 640, hoehe: 480 })
  assert.deepEqual(m.raw[3], [3 / 33, 0.5, 0.1, 0.42, 0.9])
})

test('Produktadapter src/lib/poseAdapter.ts: gleiche Zuordnung und Abbildung wie der Prüfstand', () => {
  const ts = readFileSync(path.join(wurzel, 'src/lib/poseAdapter.ts'), 'utf8')
  const block = /MP33_ZUORDNUNG[^{]*=\s*{([^}]*)}/.exec(ts)[1]
  const produkt = Object.fromEntries([...block.matchAll(/(\d+):\s*'([a-z_]+)'/g)].map((m) => [m[1], m[2]]))
  assert.deepEqual(produkt, Object.fromEntries(Object.entries(ZUORDNUNG).map(([k, [n]]) => [k, n])))
  assert.match(ts, /KONFIDENZ_GRENZE = 0\.3\b/)
  assert.equal(ABBILDUNG.skaliert(0.3), 0.5)
  // nicht verdrahtet: kein Produktmodul importiert den Adapter
  const g = spawnSync('grep', ['-rl', 'poseAdapter', path.join(wurzel, 'src')], { encoding: 'utf8' })
  assert.equal(g.stdout.trim(), '')
})

test('Gerätemessung: Optionen, Annahme nur von Messwerten, Seite außerhalb des App-Baus', () => {
  assert.equal(geraetArgumente([]).port, 4173)
  assert.equal(geraetArgumente(['--port', '4180', '--selbsttest']).selbsttest, true)
  assert.throws(() => geraetArgumente(['--port', '80']))
  assert.throws(() => pruefeErgebnis(JSON.stringify({ format: 'anders', eintraege: [] })))
  assert.throws(() => pruefeErgebnis('x'.repeat(2_000_001)))
  const { datei } = pruefeErgebnis(JSON.stringify({ format: 'kydon.modelle.geraet.v1', eintraege: [] }))
  assert.match(datei, /^geraet-[0-9TZ-]+-[0-9a-f]{8}\.json$/)
  const k = geraetKonfig(4173, '/tmp/x')
  assert.equal(k.configFile, false)
  assert.equal(k.server.host, '127.0.0.1')
  assert.ok(k.root.endsWith(path.join('modelle', 'geraet')))
  // Die App importiert nichts aus tools/ (die Prüfseite kann nie in den Produktionsbau geraten)
  const g = spawnSync('grep', ['-rlE', "from ['\"][./]*tools/", path.join(wurzel, 'src')], { encoding: 'utf8' })
  assert.equal(g.stdout.trim(), '')
})

test('Lenovo-Skripte: Syntax und Trockenlauf ohne Abruf', () => {
  const daten = mkdtempSync(path.join(tmpdir(), 'kydon-modelle-'))
  try {
    for (const s of ['modelle-setup-wsl2.sh', 'modelle-lauf.sh']) {
      const r = spawnSync('bash', ['-n', path.join(wurzel, 'scripts/r13', s)])
      assert.equal(r.status, 0, `${s}: ${r.stderr}`)
    }
    const env = { ...process.env, KYDON_DATEN: daten, PATH: process.env.PATH }
    const a = spawnSync('bash', [path.join(wurzel, 'scripts/r13/modelle-setup-wsl2.sh'), '--dry-run', '--gpu', 'nein', '--mit-gross'], { env, encoding: 'utf8' })
    assert.equal(a.status, 0, a.stderr + a.stdout)
    assert.match(a.stdout, /\(trocken\) curl -fL https:\/\/storage\.googleapis\.com\/mediapipe-models\/.*heavy/)
    assert.match(a.stdout, /64437af838a65d18e5ba7a0d39b465540069bc8aae8308de3e318aad31fcbc7b/)
    assert.match(a.stdout, /rtmpose-l.*beim Abruf festschreiben/)
    assert.doesNotMatch(a.stdout, /vitpose|ultralytics|sapiens/i)
    assert.ok(!existsSync(path.join(daten, '_modelle')), 'Trockenlauf darf nichts anlegen')
    const b = spawnSync('bash', [path.join(wurzel, 'scripts/r13/modelle-lauf.sh'), '--dry-run', '--stichprobe', '2'], { env, encoding: 'utf8' })
    assert.equal(b.status, 0, b.stderr + b.stdout)
    assert.match(b.stdout, /\(trocken\) flock .*_rechenlauf\.lock nice -n 15 .*erkennen\.py/)
    assert.match(b.stdout, /\(trocken\) .*bericht\.py/)
  } finally {
    rmSync(daten, { recursive: true, force: true })
  }
})

test('Python-Prüffälle (Stichprobe, Hybride, Statistik, Zuschnitt)', (t) => {
  const venv = path.join(process.env.KYDON_DATEN ?? '/home/user/kydon-daten', '_venv-modelle/bin/python')
  const py = process.env.KYDON_PY ?? (existsSync(venv) ? venv : 'python3')
  const np = spawnSync(py, ['-I', '-c', 'import numpy'])
  if (np.status !== 0) return t.skip('numpy fehlt')
  const r = spawnSync(py, ['-I', path.join(hier, 'test_modelle.py')], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
})
