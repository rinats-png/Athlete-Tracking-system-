import type { Landmark } from '@/domain/repCounter'
import { toSkeletonFrame, type SkeletonFrame } from '@/domain/skeleton'

/**
 * Pose-Erkennung auf dem Gerät (MediaPipe Pose Landmarker, Modelle «lite»
 * und «full»).
 *
 * DATENSCHUTZ: das Kamerabild bleibt im Speicher des Browsers und wird Bild
 * für Bild nur an die Erkennung gegeben. Nichts wird gespeichert, nichts
 * verlässt das Gerät; heraus kommen 33 Körperpunkte je Bild, und auch die
 * werden nur gezählt, nicht aufbewahrt.
 *
 * AUSLIEFERUNG: Bibliothek, WebAssembly und Modell kommen von der eigenen
 * Herkunft (public/mediapipe, public/models). Der Code wird erst geladen,
 * wenn jemand die Kamera öffnet — nicht im Startpaket. Ein Modell wird erst
 * geladen, wenn es gebraucht wird (lite für den Zähler, full für die
 * Laufanalyse oder nach einem Leistungstest, der es messbar besser fand).
 *
 * ERGEBNIS JE BILD (R12.5, für das Skelettmodul R12.4):
 * - Bildpunkte: x, y in Bildanteilen (0..1, ausserhalb geschätzt < 0 / > 1),
 *   z relative Tiefe (gleicher Maßstab wie x, Hüftmitte ≈ 0), Sichtbarkeit
 *   und — wo das Modell sie liefert — `presence` (Punkt liegt im Bild).
 * - Weltpunkte: Meter, Ursprung Hüftmitte, Achsen wie die Kamera (nicht
 *   lotrecht!). Liefert MediaPipe sie nicht, ist `world` null.
 * - Bildzeit `t` in Sekunden (der übergebene Zeitstempel) und `aspect` =
 *   Breite/Höhe des erkannten Bildes — nie gespiegelt: gespiegelt wird nur
 *   die Anzeige. `skeletonFrame()` macht daraus den Rahmen des
 *   Skelettmoduls (`toSkeletonFrame`, docs/r12/kamera-architektur.md).
 * `detect` bleibt unverändert (x, y, Sichtbarkeit) für bestehende Nutzer.
 *
 * MODUS: `VIDEO` (Standard) verfolgt die Person über die Bilder; `IMAGE`
 * erkennt jedes Bild für sich. Nur der Prüfmodus nutzt `IMAGE` — als
 * Vergleich, ob die Erkennung im Videomodus intern glättet (R12.17).
 *
 * BESCHLEUNIGUNG: zuerst GPU (WebGL); scheitert das Anlegen, rechnet die
 * CPU (`info.delegate`, Grund in `info.gpuError`). Ausdrücklich gewählt
 * (`delegate: 'CPU'`) gibt es keinen Versuch mit GPU.
 *
 * NUTZUNGSPROTOKOLL (R12.5-Befund): tasks-vision 1.1.0 enthält einen
 * Protokollierer, der Nutzungszahlen der Erkennung (Aufgabe, Modus,
 * Laufzeiten — keine Bilder, keine Punkte) jede Minute und beim Schließen
 * an einen Google-Dienst schickt. Im Betrieb blockiert die
 * Content-Security-Policy (public/_headers, connect-src) das; lokal, in der
 * Vorschau und bei jedem Hosting ohne diese Kopfzeilen nicht. Darum wird er
 * hier nach dem Anlegen stillgelegt (`silenceUsageLog`). Die Stelle hängt an
 * inneren Namen der Bibliothek: Findet sie den Protokollierer nicht (andere
 * Fassung), steht das in `info.usageLog` ('notFound'), und der Prüffall
 * `tests/cameraModeFake.spec.ts` schlägt an.
 *
 * ANLEGEN OHNE RESTE (R12.16 Teil 2, Leck Nr. 8 in docs/r12/performance.md):
 * Das Modell wird zuerst selbst geholt und als Bytes übergeben
 * (`modelAssetBuffer`). Scheitert das Laden (kein Netz, Datei fehlt), entsteht
 * gar keine Erkennung — vorher blieb je Versuch eine halb angelegte Instanz
 * mit Zeitgeber, Skript-Element und Horchern zurück. Scheitert das Anlegen
 * danach (GPU), wird die halb angelegte Instanz vor dem CPU-Rückfall
 * geschlossen (`closeHalfMade`). Angelegt wird immer nur eine Erkennung
 * zugleich: Die Bibliothek legt dabei globale Namen an (`self.ModuleFactory`).
 * Das Ladeskript der Bibliothek hängt sie je Anlegen neu in die Seite; es wird
 * danach wieder entfernt.
 *
 * Lizenz: @mediapipe/tasks-vision Apache-2.0; Modell siehe docs/kamera-zaehler.md.
 */

export type PoseModel = 'lite' | 'full'
export type PoseDelegate = 'GPU' | 'CPU'

export interface PoseInfo {
  model: PoseModel
  /** Tatsächlich rechnende Beschleunigung. */
  delegate: PoseDelegate
  /** Zeit zum Anlegen der Erkennung (Laden von Modell und WebAssembly eingeschlossen), ms. */
  loadMs: number
  /** Warum die GPU nicht ging (null: nicht versucht oder ging). */
  gpuError: string | null
  /** Nutzungsprotokoll der Bibliothek stillgelegt ('off') oder nicht gefunden. */
  usageLog?: 'off' | 'notFound'
}

export interface PosePoint {
  x: number
  y: number
  visibility: number
}

/** Bildpunkt mit relativer Tiefe und (falls vorhanden) Anwesenheit im Bild. */
export interface PosePoint3 extends PosePoint {
  z: number
  presence?: number
}

/** Weltpunkt in Metern (Ursprung Hüftmitte, Achsen der Kamera). */
export interface WorldPoint {
  x: number
  y: number
  z: number
  visibility: number
  presence?: number
}

export interface PoseResult {
  image: PosePoint3[]
  world: WorldPoint[] | null
  /** Bildzeit in Sekunden (übergebener Zeitstempel / 1000). */
  t: number
  /** Breite / Höhe des erkannten Bildes. */
  aspect: number
}

/** Rahmen für das Skelettmodul (src/domain/skeleton); null ohne Person. */
export const skeletonFrame = (r: PoseResult | null): SkeletonFrame | null => (r ? toSkeletonFrame({ t: r.t, aspect: r.aspect, landmarks: r.image, worldLandmarks: r.world }) : null)

const sourceAspect = (s: Source): number => {
  const w = 'videoWidth' in s ? s.videoWidth : s.width
  const h = 'videoHeight' in s ? s.videoHeight : s.height
  return w > 0 && h > 0 ? w / h : 0
}

type Source = HTMLVideoElement | HTMLCanvasElement | ImageBitmap

export interface PoseDetector {
  detect(video: HTMLVideoElement, timeMs: number): Landmark[] | null
  /** Bild- und Weltpunkte der ersten Person; null ohne Person. */
  detectPose(source: Source, timeMs: number): PoseResult | null
  info: PoseInfo
  close(): void
}

export interface VideoPoseDetector {
  model: PoseModel
  detect(source: Source, timeMs: number): PosePoint[] | null
  detectPose(source: Source, timeMs: number): PoseResult | null
  info: PoseInfo
  close(): void
}

type RawPoint = { x: number; y: number; z?: number; visibility?: number; presence?: number }
type RawResult = { landmarks?: RawPoint[][]; worldLandmarks?: RawPoint[][] }
type Landmarker = {
  detectForVideo(source: Source, timeMs: number): RawResult
  detect(source: Source): RawResult
  close(): void
}

/**
 * Legt den Nutzungsprotokollierer einer Erkennung still: Er hält seine
 * Einträge in einem Feld, schickt sie per Zeitgeber und beim Schließen und
 * schickt nichts mehr, sobald er einen Fehler kennt. Genau das wird gesetzt.
 */
export function silenceUsageLog(task: object): 'off' | 'notFound' {
  let found = false
  for (const v of Object.values(task)) {
    const m = v && typeof v === 'object' ? (v as { m?: unknown }).m : null
    const log = m as { i?: unknown; h?: ReturnType<typeof setInterval>; error?: unknown; flush?: unknown; close?: unknown } | null
    if (log && typeof log === 'object' && Array.isArray(log.i) && typeof log.flush === 'function' && typeof log.close === 'function') {
      if (log.h !== undefined) clearInterval(log.h)
      log.h = undefined
      log.i = []
      log.error = new Error('Nutzungsprotokoll abgeschaltet (KYDON)')
      found = true
    }
  }
  return found ? 'off' : 'notFound'
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300)

/** Weltpunkte gibt es nur, wenn sie zur ersten Person gehören (gleiche Länge). */
/**
 * Punkte für Zähler und Laufanalyse (x, y, Sichtbarkeit) aus der ersten
 * Person. Fehlt die Sichtbarkeit, gilt 0 wie in `toResult` — der Zähler
 * nähme `undefined` sonst als sicheren Punkt (R12.18). Die Tiefe `z` geht
 * bewusst nicht mit (Produktentscheidung offen).
 */
export function flatPoints(first: readonly RawPoint[] | undefined): PosePoint[] | null {
  return first ? first.map((q) => ({ x: q.x, y: q.y, visibility: q.visibility ?? 0 })) : null
}

function toResult(r: RawResult, timeMs: number, source: Source): PoseResult | null {
  const first = r.landmarks?.[0]
  if (!first) return null
  const w = r.worldLandmarks?.[0]
  return {
    t: timeMs / 1000,
    aspect: sourceAspect(source),
    image: first.map((p) => (p.presence != null ? { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0, presence: p.presence } : { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0 })),
    world: w && w.length === first.length ? w.map((p) => (p.presence != null ? { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0, presence: p.presence } : { x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 0 })) : null,
  }
}

/** Pfad der Modelldatei (public/models, nicht im Vorab-Zwischenspeicher). */
const modelUrl = (model: PoseModel) => `/models/pose_landmarker_${model}.task`

/**
 * Holt das Modell, bevor irgendetwas von MediaPipe angelegt wird. Derselbe
 * Weg wie vorher in der Bibliothek (fetch, also Service Worker und dessen
 * Zwischenspeicher «pose»). Ohne Modell: klarer Fehler, keine Instanz.
 */
async function fetchModel(model: PoseModel): Promise<Uint8Array> {
  try {
    const res = await fetch(modelUrl(model))
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return new Uint8Array(await res.arrayBuffer())
  } catch (e) {
    throw new Error(`Modell «${model}» nicht geladen: ${errorText(e)}`)
  }
}

let creating: Promise<unknown> = Promise.resolve()

/** Immer nur ein Anlegen zugleich (globale Namen der Bibliothek, siehe oben). */
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const run = creating.then(task, task)
  creating = run.catch(() => undefined)
  return run
}

/** Halb angelegte Instanz abbauen: erst das Protokoll stilllegen (close() schickt sonst), dann schließen. */
function closeHalfMade(task: object) {
  silenceUsageLog(task)
  try {
    ;(task as { close?: () => void }).close?.()
  } catch {
    // Schon kaputt angelegt — der Zeitgeber ist oben bereits gelöscht.
  }
}

/** Ladeskripte der Bibliothek (je Anlegen eins) wieder aus der Seite nehmen. */
function removeLoaderScripts() {
  if (typeof document === 'undefined') return
  for (const el of document.querySelectorAll('script[src*="/mediapipe/vision_wasm"]')) el.remove()
}

type TaskClass = {
  prototype: object
  createFromOptions(fileset: never, options: never): Promise<unknown>
}

/**
 * Legt eine Erkennung an und merkt sich die Instanz, sobald die Bibliothek
 * ihr den Graphen setzt (`setGraph`, öffentlicher Name der Basisklasse). Wirft
 * das Anlegen danach (typisch: GPU-Dienst fehlt), wird diese halbe Instanz
 * geschlossen. Der Haken liegt nur während dieses einen Anlegens auf der
 * Klasse; Anlegen läuft nie parallel (`oneAtATime`).
 */
async function createTracked(Task: TaskClass, fileset: unknown, options: unknown): Promise<Landmarker> {
  const proto = Task.prototype as { setGraph?: (...args: unknown[]) => unknown }
  const inherited = proto.setGraph
  const seen: { task: object | null } = { task: null }
  if (typeof inherited === 'function') {
    proto.setGraph = function (this: object, ...args: unknown[]) {
      seen.task = this
      return inherited.apply(this, args)
    }
  }
  try {
    return (await Task.createFromOptions(fileset as never, options as never)) as Landmarker
  } catch (e) {
    if (seen.task) closeHalfMade(seen.task)
    throw e
  } finally {
    if (typeof inherited === 'function') delete proto.setGraph
    removeLoaderScripts()
  }
}

/**
 * Prüfstand im Browser (R12.19c, `tests/referenceRepsUi.spec.ts`): Steht vor
 * dem Laden `globalThis.__KYDON_POSE_REPLAY__` (Funktion Zeit in ms →
 * Bildpunkte oder null), ersetzt sie NUR das Modell. Alles danach — Umrechnung
 * hier, Zähler, Kalibrierung, Rückmeldung, Ablage — ist der Weg der App. So
 * lässt sich der ganze Ablauf mit einer bekannten künstlichen Bewegung prüfen,
 * ohne Person vor der Kamera. Ohne die Variable (immer in der App) ändert sich
 * nichts; die Variable setzt nur ein Prüffall vor dem Start der Seite.
 */
type PoseReplay = (timeMs: number) => RawPoint[] | null
const replaySource = (): PoseReplay | null => {
  const f = (globalThis as { __KYDON_POSE_REPLAY__?: unknown }).__KYDON_POSE_REPLAY__
  return typeof f === 'function' ? (f as PoseReplay) : null
}

async function createLandmarker(model: PoseModel, want: PoseDelegate | 'auto', mode: 'VIDEO' | 'IMAGE' = 'VIDEO'): Promise<{ landmarker: Landmarker; info: PoseInfo }> {
  const started = performance.now()
  const replay = replaySource()
  if (replay) {
    const run = (timeMs: number): RawResult => {
      const lm = replay(timeMs)
      return lm ? { landmarks: [lm], worldLandmarks: [] } : { landmarks: [] }
    }
    const landmarker: Landmarker = { detectForVideo: (_s, timeMs) => run(timeMs), detect: () => run(performance.now()), close: () => {} }
    return { landmarker, info: { model, delegate: 'CPU', loadMs: Math.round(performance.now() - started), gpuError: null } }
  }
  // Zuerst das Modell: scheitert es, ist noch nichts angelegt (Leck Nr. 8).
  const modelAssetBuffer = await fetchModel(model)
  return oneAtATime(async () => {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
    const fileset = await FilesetResolver.forVisionTasks('/mediapipe')
    const options = (delegate: PoseDelegate) => ({
      baseOptions: { modelAssetBuffer, delegate },
      runningMode: mode,
      numPoses: 1,
    })
    let delegate: PoseDelegate = want === 'CPU' ? 'CPU' : 'GPU'
    let gpuError: string | null = null
    let landmarker: Landmarker
    try {
      landmarker = await createTracked(PoseLandmarker, fileset, options(delegate))
    } catch (e) {
      // GPU ist schneller; wo WebGL fehlt oder versagt, rechnet die CPU.
      if (want !== 'auto') throw e
      gpuError = errorText(e)
      delegate = 'CPU'
      landmarker = await createTracked(PoseLandmarker, fileset, options('CPU'))
    }
    const usageLog = silenceUsageLog(landmarker)
    return { landmarker, info: { model, delegate, loadMs: Math.round(performance.now() - started), gpuError, usageLog } }
  })
}

/**
 * Messpunkt für den Prüfmodus (R12.16 Teil 2, «Akku und Wärme»): Dauer jeder
 * Erkennung in ms, für Kamera- und Videoerkennung gleich. Kostet nichts,
 * solange niemand horcht; heraus geht nur die Dauer, kein Bild, kein Punkt.
 */
export type PoseTimingListener = (ms: number) => void
const timingListeners = new Set<PoseTimingListener>()

export function observePoseTiming(fn: PoseTimingListener): () => void {
  timingListeners.add(fn)
  return () => {
    timingListeners.delete(fn)
  }
}

function timed(run: () => RawResult): RawResult {
  if (timingListeners.size === 0) return run()
  const t0 = performance.now()
  const r = run()
  const ms = performance.now() - t0
  for (const fn of timingListeners) fn(ms)
  return r
}

export interface PoseLoadOptions {
  model?: PoseModel
  /** 'auto' = GPU, bei Fehler CPU (Standard). */
  delegate?: PoseDelegate | 'auto'
  /** 'VIDEO' (Standard) oder 'IMAGE' (jedes Bild für sich; nur Prüfmodus). */
  mode?: 'VIDEO' | 'IMAGE'
}

const loadingLive = new Map<string, Promise<PoseDetector>>()

/** Erkennung für die Live-Kamera (Zähler). Ohne Angabe: «lite», GPU mit CPU-Rückfall — wie bisher. */
export function loadPoseDetector(opts: PoseLoadOptions = {}): Promise<PoseDetector> {
  const model = opts.model ?? 'lite'
  const delegate = opts.delegate ?? 'auto'
  const mode = opts.mode ?? 'VIDEO'
  const key = mode === 'VIDEO' ? `${model}:${delegate}` : `${model}:${delegate}:${mode}`
  const existing = loadingLive.get(key)
  if (existing) return existing
  const p = (async () => {
    const { landmarker, info } = await createLandmarker(model, delegate, mode)
    const run = (source: Source, timeMs: number) => timed(() => (mode === 'IMAGE' ? landmarker.detect(source) : landmarker.detectForVideo(source, timeMs)))
    return {
      info,
      detect(video, timeMs) {
        return flatPoints(run(video, timeMs).landmarks?.[0])
      },
      detectPose(source, timeMs) {
        return toResult(run(source, timeMs), timeMs, source)
      },
      close() {
        landmarker.close()
        loadingLive.delete(key)
      },
    } satisfies PoseDetector
  })()
  loadingLive.set(key, p)
  p.catch(() => {
    loadingLive.delete(key)
  })
  return p
}

/**
 * Laufanalyse (docs/laufanalyse-app.md): dieselbe Erkennung mit Modellwahl,
 * für die Auswertung einer Videodatei Bild für Bild (runningMode VIDEO, die
 * Zeitstempel sind die echten Bildzeitpunkte des Videos). Heraus kommen die
 * 33 Punkte in Bildanteilen (0..1) mit Sichtbarkeit.
 *
 * Modell «full» (pose_landmarker_full.task, rund 9 MB, Apache 2.0) liegt wie
 * «lite» in public/models, nicht im Vorab-Zwischenspeicher und nicht im
 * Startpaket: geladen erst, wenn jemand die Laufanalyse öffnet.
 */
const loadingModel: Partial<Record<PoseModel, Promise<VideoPoseDetector>>> = {}

export function loadVideoPoseDetector(model: PoseModel): Promise<VideoPoseDetector> {
  const existing = loadingModel[model]
  if (existing) return existing
  const p = (async () => {
    const { landmarker, info } = await createLandmarker(model, 'auto')
    return {
      model,
      info,
      detect(source, timeMs) {
        return flatPoints(timed(() => landmarker.detectForVideo(source, timeMs)).landmarks?.[0])
      },
      detectPose(source, timeMs) {
        return toResult(timed(() => landmarker.detectForVideo(source, timeMs)), timeMs, source)
      },
      close() {
        landmarker.close()
        delete loadingModel[model]
      },
    } satisfies VideoPoseDetector
  })()
  loadingModel[model] = p
  p.catch(() => {
    delete loadingModel[model]
  })
  return p
}
