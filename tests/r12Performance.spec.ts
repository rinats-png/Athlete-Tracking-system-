import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { buildPerfData } from './perfData'
import { barPathEntry, type BarPathResult } from '../src/domain/barPath'
import { checkChain } from '../src/domain/gaitSynthetic'
import { MERGE_ROOM } from '../src/domain/listLimit'
import { CURRENT_SCHEMA_VERSION, parseStoredData } from '../src/lib/store/schema'
import { STORAGE_KEY } from '../src/lib/store/localStore'
import { detectOrDiscard, detectorClock } from '../src/lib/videoPose'
import { flatPoints, type VideoPoseDetector } from '../src/lib/pose'
import { missingPoints } from '../src/domain/repCounter'
import { CAMERA_EXERCISE_BY_ID } from '../src/data/cameraExercises'

/**
 * R12.16 Produktqualität und dauerhafte Leistungsfähigkeit, Teil 1
 * (docs/r12/performance.md). Reine Fachlogik und Quelltext, ohne Seite:
 * läuft mit `KYDON_NO_SERVER=1`.
 */

// ---------------------------------------------------------------------------
// Startpaket: keine Bewegungsanalyse
// ---------------------------------------------------------------------------

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, 'src')

/** Statische Importe einer Datei — ohne `import type`/`export type` und ohne dynamisches `import()`. */
function staticImports(code: string): string[] {
  const out: string[] = []
  const noComments = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
  const re = /(?:^|;|\n)\s*(import|export)\s+(type\s+)?([\s\S]*?)\s*from\s*['"]([^'"]+)['"]|(?:^|;|\n)\s*import\s*['"]([^'"]+)['"]/g
  for (const m of noComments.matchAll(re)) {
    if (m[5]) {
      out.push(m[5])
      continue
    }
    if (m[2]) continue
    // `export const x = …` hat kein `from` — die Regex greift nur bei Wiederausfuhren mit `from`.
    if (m[1] === 'export' && !/^\{|^\*/.test(m[3].trim())) continue
    out.push(m[4])
  }
  return out
}

function resolveImport(from: string, spec: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec)
  else return `npm:${spec}`
  const clean = base.replace(/\?.*$/, '')
  for (const c of [clean, `${clean}.ts`, `${clean}.tsx`, join(clean, 'index.ts'), join(clean, 'index.tsx')]) {
    if (existsSync(c) && !c.endsWith('/') && /\.(tsx?|json|css)$/.test(c)) return c
  }
  return null
}

/**
 * Alle Dateien und Pakete, die `src/main.tsx` und das gleich danach geladene
 * `src/start.tsx` statisch erreichen — das ist das Startpaket.
 */
function startGraph(): Set<string> {
  const seen = new Set<string>()
  const queue = [join(SRC, 'main.tsx'), join(SRC, 'start.tsx')]
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    if (file.startsWith('npm:') || !/\.tsx?$/.test(file)) continue
    for (const spec of staticImports(readFileSync(file, 'utf8'))) {
      const target = resolveImport(file, spec)
      if (target && !seen.has(target)) queue.push(target)
    }
  }
  return new Set([...seen].map((f) => (f.startsWith('npm:') ? f : relative(ROOT, f))))
}

/**
 * Was nur die Bewegungsbildschirme brauchen. Lädt es mit dem Start, wächst das
 * Startpaket um die Rechnung (motionModels, Skelett, Lauf, Hantel, Sprung) und
 * um die Posenerkennung samt Bibliothek.
 */
const NICHT_IM_START = [
  /^src\/data\/additionReasons\.ts$/,
  /^src\/domain\/motionModels\//,
  /^src\/domain\/skeleton\//,
  /^src\/domain\/gait/,
  /^src\/domain\/barPath/,
  /^src\/domain\/jump/,
  /^src\/domain\/repCounter/,
  /^src\/lib\/pose\.ts$/,
  /^src\/lib\/videoFrames\.ts$/,
  /^src\/lib\/videoPose\.ts$/,
  /^src\/lib\/mp4Timing\.ts$/,
  /^src\/features\/motion\//,
  /^src\/features\/workout\/Camera/,
  /^npm:@mediapipe\//,
]

test.describe('R12.16 Startpaket', () => {
  test('die Bewegungsanalyse lädt nicht mit dem Start', () => {
    const graph = startGraph()
    // Gegenprobe, dass der Graph überhaupt trägt: App, Router und Fehleransicht sind drin.
    expect(graph.has('src/App.tsx')).toBe(true)
    expect(graph.has('src/routes/RouteError.tsx')).toBe(true)
    expect(graph.size).toBeGreaterThan(80)
    const verboten = [...graph].filter((f) => NICHT_IM_START.some((re) => re.test(f)))
    expect(verboten, 'statisch aus dem Start erreichbar').toEqual([])
  })

  test('die Prüfung erkennt einen statischen Import (Gegenprobe der Regex)', () => {
    expect(staticImports(`import { a } from '@/domain/gait'\nimport type { B } from '@/lib/pose'\nexport { c } from './x'\nexport type { D } from './y'\nconst l = () => import('@/lib/videoPose')\nimport '@/styles/x.css'`)).toEqual([
      '@/domain/gait',
      './x',
      '@/styles/x.css',
    ])
  })
})

// ---------------------------------------------------------------------------
// Speichergrenze mit Bewegungsdaten (Schema 48)
// ---------------------------------------------------------------------------

/** Chromium: Zeichen je Origin (gemessen in R11.7, docs/r11/performance.md Abschnitt 5). */
const QUOTE = 5_242_843
/** Grösster R11-Bestand, der passt (R11.7). */
const R11_GRENZE = 2656

/**
 * Ungünstigster Hantelweg-Eintrag, wie `barPathEntry` ihn schreibt: 100
 * Wiederholungen (Obergrenze im Schema), m/s gezeigt, Tempoverlust, Übung mit
 * langer Kennung. Mehr lässt der Bildschirm nicht zu.
 */
function worstBarPathEntry(i: number) {
  const reps = Array.from({ length: 100 }, (_, k) => ({ velocityOk: true, relativePct: 100 - k * 0.6173, meanVelocity: 0.987654 - k * 0.00617 }))
  const result = { fps: 59.94, reps, velocityLoss: { percent: 61.234, bandPct: 12.345, withinNoise: false } } as unknown as BarPathResult
  const now = new Date(Date.UTC(2026, 11, 20, 12, 0, 0) - i * 3_600_000).toISOString()
  return barPathEntry(result, { id: crypto.randomUUID(), now, exerciseId: `ex_${'x'.repeat(57)}`, plateCm: 45, withAbsolute: true })
}

test.describe('R12.16 Speichergrenze mit Bewegungsdaten', () => {
  test('200 Hantelweg-Einträge im ungünstigsten Fall: gültig und unter einem Zehntel der Quote', () => {
    const { data } = buildPerfData({ workouts: R11_GRENZE })
    const ohne = JSON.stringify({ ...data, version: CURRENT_SCHEMA_VERSION }).length + STORAGE_KEY.length
    const entries = Array.from({ length: 200 }, (_, i) => worstBarPathEntry(i))
    const mit = { ...data, version: CURRENT_SCHEMA_VERSION, athletes: data.athletes.map((a, i) => (i === 0 ? { ...a, motionEntries: entries } : a)) }
    const parsed = parseStoredData(JSON.parse(JSON.stringify(mit)))
    expect(parsed.data?.athletes[0].motionEntries).toHaveLength(200)
    const zeichen = JSON.stringify(mit).length + STORAGE_KEY.length - ohne
    const jeEintrag = zeichen / 200
    const jeEinheit = ohne / R11_GRENZE
    // Gemessen (R12.16): rund 1 380 Zeichen je Eintrag, zusammen rund 5,3 % der Quote,
    // so viel wie rund 140 Trainingseinheiten. Die Schranke fängt den Rückfall —
    // etwa Punktfolgen oder Bilder im Eintrag —, nicht ein paar Zeichen.
    expect(jeEintrag).toBeLessThan(2000)
    expect(zeichen).toBeLessThan(QUOTE / 10)
    test.info().annotations.push({
      type: 'Messung',
      description: `je Eintrag ${Math.round(jeEintrag)} Zeichen, 200 Einträge ${zeichen} Zeichen = ${((100 * zeichen) / QUOTE).toFixed(1)} % der Quote ≈ ${Math.round(zeichen / jeEinheit)} Einheiten`,
    })
  })

  // Die App behält je Athlet 200 Einträge; die Prüfung des Bestands lässt das MERGE_ROOM-Fache
  // zu, damit beim Zusammenführen zweier voller Geräte nichts wegfällt (Bestand 51).
  test('mehr Einträge als der Zusammenführungsraum kommen nicht durch die Prüfung des Bestands', () => {
    const grenze = 200 * MERGE_ROOM
    const { data } = buildPerfData({ workouts: 5 })
    const entries = Array.from({ length: grenze + 1 }, (_, i) => worstBarPathEntry(i))
    const mit = { ...data, version: CURRENT_SCHEMA_VERSION, athletes: data.athletes.map((a, i) => (i === 0 ? { ...a, motionEntries: entries } : a)) }
    const parsed = parseStoredData(JSON.parse(JSON.stringify(mit)))
    // Der Bestand bleibt erhalten; bis zur Grenze bleibt alles, der Rest geht in die Quarantäne (Bericht).
    expect(parsed.data).not.toBeNull()
    expect(parsed.data?.athletes[0].motionEntries).toHaveLength(grenze)
    expect(parsed.report.quarantine.map((q) => q.kind)).toEqual(['motionEntries'])
    expect(parsed.data?.athletes[0].workouts).toHaveLength(5)
  })
})

// ---------------------------------------------------------------------------
// Lauf-Fehlerband: gibt den Hauptfaden zurück
// ---------------------------------------------------------------------------

test.describe('R12.16 Lauf-Fehlerband in Häppchen', () => {
  test('mit Kinematik wird je Durchlauf dreimal zurückgegeben, das Ergebnis bleibt gleich', async () => {
    const calls: number[] = []
    const mit = await checkChain(120, 3, 4, 120, (k) => {
      calls.push(k)
    }, {}, true)
    const ohne = await checkChain(120, 3, 4, 120, undefined, {}, true)
    expect(mit).toEqual(ohne)
    // Je Durchlauf: nach der Messkette, vor der Kinematik, vor der Wahrheit —
    // gemeldet wird immer die Zahl des laufenden Durchlaufs (Fortschritt steigt nie zurück).
    const erkannt = calls.filter((k, i) => calls.indexOf(k) === i)
    expect(erkannt).toEqual([1, 2, 3, 4])
    for (let i = 1; i < calls.length; i++) expect(calls[i]).toBeGreaterThanOrEqual(calls[i - 1])
    expect(calls.length).toBeGreaterThan(4)
    expect(calls.length).toBeLessThanOrEqual(12)
  })
})

// ---------------------------------------------------------------------------
// Posenerkennung: zweite Auswertung in derselben Sitzung
// ---------------------------------------------------------------------------

/** Wie die Erkennung im Videomodus: Zeitstempel müssen über ihre ganze Lebenszeit steigen, sonst bleibt der Graph kaputt. */
function strengerDetektor() {
  let last = -Infinity
  let kaputt = false
  let geschlossen = 0
  const d: VideoPoseDetector = {
    model: 'full',
    info: { model: 'full', delegate: 'CPU', loadMs: 0, gpuError: null },
    detectPose() {
      return null
    },
    detect(_src, t) {
      if (kaputt) throw new Error('Graph has errors')
      if (!(t > last)) {
        kaputt = true
        throw new Error(`Packet timestamp mismatch: ${t} <= ${last}`)
      }
      last = t
      return null
    },
    close() {
      geschlossen++
    },
  }
  return { d, geschlossen: () => geschlossen }
}

test.describe('R12.16 Posenerkennung über mehrere Videos', () => {
  const video = {} as HTMLVideoElement
  const lesen = (d: VideoPoseDetector, ms: number[]) => {
    const clock = detectorClock(d)
    for (const t of ms) detectOrDiscard(d, video, clock(t))
  }

  test('jede Lesung beginnt hinter der letzten — das zweite und dritte Video scheitern nicht', () => {
    const { d } = strengerDetektor()
    const bilder = Array.from({ length: 50 }, (_, i) => i * (1000 / 60))
    lesen(d, bilder)
    lesen(d, bilder)
    lesen(d, bilder.slice(0, 10))
  })

  test('die erste Lesung rechnet wie bisher ab 0, die Abstände bleiben die echten', () => {
    const { d } = strengerDetektor()
    const t1 = detectorClock(d)
    expect([0, 16.5, 33].map(t1)).toEqual([0, 16.5, 33])
    const t2 = detectorClock(d)
    const zweite = [0, 16.5, 33].map(t2)
    expect(zweite[0]).toBeGreaterThan(33)
    expect(zweite[1] - zweite[0]).toBeCloseTo(16.5, 9)
    expect(zweite[2] - zweite[1]).toBeCloseTo(16.5, 9)
  })

  test('scheitert die Erkennung, wird der Detektor verworfen (der nächste Abruf lädt neu)', () => {
    const { d, geschlossen } = strengerDetektor()
    detectOrDiscard(d, video, 10)
    expect(() => detectOrDiscard(d, video, 5)).toThrow(/mismatch/)
    expect(geschlossen()).toBe(1)
  })
})

test.describe('R12.16 Teil 2: Punkte der Erkennung für den Zähler', () => {
  // Befund aus R12.18: Der Kameradetektor gab die Sichtbarkeit ungeprüft weiter. Fehlt sie,
  // nimmt der Zähler den Punkt als sicher (`visibility ?? 1`). Jetzt gilt 0 wie in `toResult`.
  test('fehlende Sichtbarkeit gilt als 0, nicht als sicher; die Tiefe geht nicht mit', () => {
    const pts = flatPoints([{ x: 0.5, y: 0.4, z: -0.2, visibility: 0.9 }, { x: 0.3, y: 0.6, z: 0.1 }])
    expect(pts).toEqual([{ x: 0.5, y: 0.4, visibility: 0.9 }, { x: 0.3, y: 0.6, visibility: 0 }])
    expect(flatPoints(undefined)).toBeNull()

    // Folge für den Zähler: 33 Punkte ohne Sichtbarkeitsangabe sind «nicht im Bild», nicht «alles da».
    const squat = CAMERA_EXERCISE_BY_ID.get('back_squat')!
    const roh = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }))
    expect(missingPoints(squat, roh)).toEqual([])
    expect(missingPoints(squat, flatPoints(roh))).not.toEqual([])
  })
})
