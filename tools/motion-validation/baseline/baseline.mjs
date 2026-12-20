#!/usr/bin/env node
/**
 * R13.0 Ausgangsbasis: schreibt docs/r13/benchmark-baseline.json.
 *
 *   npm run motion:baseline [-- --ziel <datei>]
 *
 * Festgehalten wird alles, was ein Ergebnis reproduzierbar macht: Commit,
 * Modelldateien mit SHA-256, tasks-vision, Algorithmusversionen (Konstanten,
 * sonst Hash der Quelldateien), Konfiguration und Parameter, Hash der
 * synthetischen Prüfstandsdateien, Laufzeitumgebung und Verweis auf die
 * synthetische Matrix. Keine Daten, keine Videos.
 */
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { argumente, dateienUnter, quellHash, schreibeJson, sha256Datei, WURZEL } from '../lib/gemeinsam.mjs'
import { auswertungsDateien, erkennungsDateien, tasksVisionVersion } from '../inference/laufzeit.mjs'

const arg = argumente()
const ziel = path.resolve(arg.ziel ?? path.join(WURZEL, 'docs/r13/benchmark-baseline.json'))
const git = (...a) => execFileSync('git', a, { cwd: WURZEL, encoding: 'utf8' }).trim()
const lies = (rel) => readFileSync(path.join(WURZEL, rel), 'utf8')

/** `export const NAME = '…'` aus einer Quelldatei lesen. */
function konstante(rel, name) {
  const m = new RegExp(`export const ${name}\\s*=\\s*['"]([^'"]+)['"]`).exec(lies(rel))
  return m ? m[1] : null
}
/** Objekt-Literal einer Konstanten als Text (zur Dokumentation der Parameter). */
function literal(rel, name) {
  const s = lies(rel)
  const i = s.indexOf(`export const ${name}`)
  if (i < 0) return null
  const z = s.slice(i).split('\n')[0]
  return z.replace(/^export const /, '').slice(0, 300)
}

const modelle = []
for (const f of dateienUnter(path.join(WURZEL, 'public/models'), (p) => p.endsWith('.task'))) {
  modelle.push({ datei: f, variante: /pose_landmarker_(\w+)\.task/.exec(f)?.[1] ?? null, sha256: await sha256Datei(path.join(WURZEL, f)), bytes: readFileSync(path.join(WURZEL, f)).length })
}
const wasm = []
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  const p = path.join(WURZEL, 'node_modules/@mediapipe/tasks-vision/wasm', f)
  if (existsSync(p)) wasm.push({ datei: `@mediapipe/tasks-vision/wasm/${f}`, sha256: await sha256Datei(p) })
}

const versionen = {
  MOTION_ALGO_VERSION: konstante('src/domain/motionRecord.ts', 'MOTION_ALGO_VERSION'),
  JUMP_ANALYSIS_VERSION: konstante('src/domain/jump.ts', 'JUMP_ANALYSIS_VERSION'),
  GAIT_ANALYSIS_VERSION: konstante('src/domain/gait.ts', 'GAIT_ANALYSIS_VERSION'),
  BAR_PATH_ANALYSIS_VERSION: konstante('src/domain/barPath.ts', 'BAR_PATH_ANALYSIS_VERSION'),
  CALIBRATION_ALGO: konstante('src/domain/biomech/calibration.ts', 'CALIBRATION_ALGO'),
}
// Ohne Versionskonstante: Hash der Quelldateien.
const quellen = {
  repCounter: ['src/domain/repCounter.ts'],
  motionModels: dateienUnter(path.join(WURZEL, 'src/domain/motionModels'), (p) => p.endsWith('.ts')),
  skeleton: dateienUnter(path.join(WURZEL, 'src/domain/skeleton'), (p) => p.endsWith('.ts')),
  biomech: dateienUnter(path.join(WURZEL, 'src/domain/biomech'), (p) => p.endsWith('.ts')),
  regelkatalog: ['src/data/cameraExercises.ts'],
  pose: ['src/lib/pose.ts'],
  videoLeser: ['src/lib/videoPose.ts', 'src/lib/videoFrames.ts'],
  kamera: dateienUnter(path.join(WURZEL, 'src/lib/camera'), (p) => p.endsWith('.ts')),
  kamerazaehler: ['src/features/workout/CameraCounter.tsx'],
  jump: ['src/domain/jump.ts'],
  gait: ['src/domain/gait.ts'],
  barPath: ['src/domain/barPath.ts'],
}
const quellHashes = Object.fromEntries(Object.entries(quellen).map(([k, d]) => [k, { dateien: d.length, sha256: quellHash(d) }]))

const pruefstand = dateienUnter(path.join(WURZEL, 'tests/motion'), () => true)
let chromium = null
try {
  const { chromium: c } = await import('playwright')
  const b = await c.launch({ executablePath: existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined })
  chromium = b.version()
  await b.close()
} catch (e) {
  chromium = `nicht ermittelt: ${String(e).slice(0, 100)}`
}
let ffmpeg = null
try {
  ffmpeg = execFileSync('ffmpeg', ['-version'], { encoding: 'utf8' }).split('\n')[0]
} catch {
  ffmpeg = null
}

const matrix = 'docs/r12/verwechslungsmatrix.json'
const basis = {
  format: 'kydon.benchmark.baseline.v1',
  hinweis: 'Ausgangsbasis R13.0: reproduzierbarer Stand vor realen Daten. Erzeugt von tools/motion-validation/baseline/baseline.mjs. Keine Messergebnisse realer Aufnahmen.',
  erstellt: new Date().toISOString(),
  commit: { sha: git('rev-parse', 'HEAD'), kurz: git('rev-parse', '--short', 'HEAD'), zweig: git('rev-parse', '--abbrev-ref', 'HEAD'), sauber: git('status', '--porcelain', '--', 'src', 'public/models', 'tests/motion') === '' },
  modelle,
  tasksVision: { version: tasksVisionVersion(), wasm },
  algorithmen: { versionen, quellHashes },
  konfiguration: {
    kamera: {
      quelle: 'src/lib/camera/settings.ts effectiveConfig',
      standard: 'Modell lite, Beschleunigung auto (GPU, bei Fehler CPU), 640 × 480, Videomodus, eine Person',
      aufloesungen: literal('src/lib/camera/settings.ts', 'RESOLUTION'),
      ratenbegrenzer: literal('src/lib/camera/adaptive.ts', 'RATE_DEFAULTS'),
      gpuZuCpu: literal('src/lib/camera/adaptive.ts', 'GPU_ERRORS_TO_CPU'),
    },
    zaehler: {
      MIN_VISIBILITY: literal('src/domain/repCounter.ts', 'MIN_VISIBILITY'),
      MIN_AMPLITUDE_DEG: literal('src/domain/repCounter.ts', 'MIN_AMPLITUDE_DEG'),
      VIEW_FRONT_MIN: literal('src/domain/repCounter.ts', 'VIEW_FRONT_MIN'),
      VIEW_SIDE_MAX: literal('src/domain/repCounter.ts', 'VIEW_SIDE_MAX'),
      SIDE_SWITCH_VIS: literal('src/domain/repCounter.ts', 'SIDE_SWITCH_VIS'),
      SIDE_SWITCH_S: literal('src/domain/repCounter.ts', 'SIDE_SWITCH_S'),
      qualitaet: literal('src/lib/camera/quality.ts', 'QUALITY_LIMITS'),
    },
    videoanalyse: { VIDEO_MAX_SECONDS: literal('src/lib/videoPose.ts', 'VIDEO_MAX_SECONDS') },
    benchmark: dateienUnter(path.join(WURZEL, 'tools/motion-validation/inference/konfig'), (p) => p.endsWith('.json')).map((d) => JSON.parse(lies(d))),
    codeHashBenchmark: { erkennung: quellHash(erkennungsDateien()), auswertung: quellHash(auswertungsDateien()) },
  },
  testdaten: {
    synthetischerPruefstand: { dateien: pruefstand.length, sha256: quellHash(pruefstand) },
    hinweis: 'Die synthetischen Daten bleiben unabhängige Regressionstests (tests/motion/).',
  },
  umgebung: { node: process.version, chromium, ffmpeg, plattform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model ?? null, kerne: os.cpus().length, speicherGb: Math.round(os.totalmem() / 2 ** 30), gpu: 'keine (Chromium kopflos: WebGL über Software)' },
  synthetischeMatrix: existsSync(path.join(WURZEL, matrix)) ? { datei: matrix, sha256: await sha256Datei(path.join(WURZEL, matrix)) } : null,
}
schreibeJson(ziel, basis, true)
console.log(`${path.relative(WURZEL, ziel)} geschrieben (Commit ${basis.commit.kurz}, ${modelle.length} Modelle, tasks-vision ${basis.tasksVision.version})`)
