/**
 * Der eine Vorverarbeitungsweg der Kamera-Auswertung (R12.19a).
 *
 * Jedes Erkennungsbild — live aus der Kamera (`CameraCounter`, Prüfmodus,
 * Kalibrierung), aus dem Prüfstand (`tests/motion/zaehler.ts`) oder später aus
 * realen Datensätzen (R13) — läuft durch genau diese reine Funktion, bevor
 * Zähler, Bewegungsmodell, Biomechanik, Technikfeedback und Speicherung es
 * sehen:
 *
 * 1. **Skelettmodul** (`domain/skeleton`, R12.4): Güte je Punkt,
 *    Seitenzuordnung (plötzliche Links-rechts-Tausche zurücknehmen),
 *    Plausibilität (Sprünge, zu lange Segmente verwerfen), Verfolgung und
 *    Identität (verloren, wiederaufgenommen, möglicher Personenwechsel). Das
 *    Skelettmodul bekommt dafür nur Bildlage und Sichtbarkeit: So hängt die
 *    2D-Auswertung — der Rückfall — nicht an der Güte der Tiefe.
 * 2. **Tiefenverlässlichkeit** (`depthReliability.ts`): je Punkt und Bild, ob
 *    die geschätzte Tiefe sich wie eine Messung verhält.
 * 3. **Drei Punktfolgen** für die drei Auswertungsverfahren:
 *    - `2d` (bisher, Rückfall): x, y, Sichtbarkeit — ohne Tiefe.
 *    - `raeumlich` (experimentell): dazu die geschätzte Tiefe aller Punkte;
 *      Ansicht über den Drehwinkel, Zählwinkel räumlich.
 *    - `adaptiv` (experimentell): Tiefe nur an Punkten, deren Tiefe gerade
 *      verlässlich ist, sonst wie 2D.
 *    Verworfene Punkte (Plausibilität) gehen in allen drei mit Sichtbarkeit 0
 *    weiter; fehlt die Sichtbarkeit, gilt 0 (wie `flatPoints` in pose.ts).
 *
 * Welches Verfahren der normale Zähler nimmt, steht in `STANDARD_METHOD` —
 * entschieden aus der Messung in docs/r12/raeumlich.md §4, nicht hier.
 *
 * Rein: kein React, kein DOM, keine Uhr, keine MediaPipe-Abhängigkeit. Der
 * Zustand lebt nur im Speicher und wird nirgends gespeichert.
 */
import type { Landmark } from '@/domain/repCounter'
import { LANDMARK_COUNT, MIRROR, SIDE_GROUPS, startTracker, stepTracker, toSkeletonFrame, type RawPoint, type SideGroup, type TrackedFrame, type TrackerParams, type TrackerState } from '@/domain/skeleton'
import { startDepth, stepDepth, type DepthFrame, type DepthParams, type DepthState } from './depthReliability'

export type EvalMethod = '2d' | 'raeumlich' | 'adaptiv'
export const EVAL_METHODS: readonly EvalMethod[] = ['2d', 'raeumlich', 'adaptiv']

/**
 * Verfahren des normalen Zählers. «adaptiv» würde nur Standard, wenn es am
 * Prüfstand messbar besser zählt und die Genauigkeit nicht unter das
 * 2D-Niveau fällt (docs/r12/raeumlich.md §4: nicht erfüllt). Bis dahin
 * bleibt 2D Standard; die beiden anderen sind experimentell und im
 * Prüfmodus sichtbar und wählbar.
 */
export const STANDARD_METHOD: EvalMethod = '2d'
export const isExperimentalMethod = (m: EvalMethod): boolean => m !== STANDARD_METHOD

/** Ein Erkennungsbild, wie es aus pose.ts (`detectPose`), dem Prüfstand oder einem Datensatz kommt. */
export interface PoseInput {
  /** Bildzeit in Sekunden (streng steigend). */
  t: number
  /** Breite/Höhe des erkannten Bildes. */
  aspect: number
  /** 33 Bildpunkte (x, y in Bildanteilen; z relative Tiefe im Maßstab von x); null = keine Person. */
  image: readonly (RawPoint | null)[] | null
  /** 33 Weltpunkte (m), falls geliefert. */
  world?: readonly (RawPoint | null)[] | null
}

export interface PipelineParams {
  tracker: Partial<TrackerParams>
  depth: Partial<DepthParams>
}

export interface PipelineState {
  tracker: TrackerState
  depth: DepthState
  lastT: number | null
}

export function startPipeline(params: Partial<PipelineParams> = {}): PipelineState {
  return { tracker: startTracker(params.tracker ?? {}), depth: startDepth(params.depth ?? {}), lastT: null }
}

/** Ergebnis je Bild. */
export interface PreparedFrame {
  t: number
  aspect: number
  /** Ausgabe des Skelettmoduls (Verfolgung, Ereignisse, geglättete Punkte für die Anzeige). */
  tracked: TrackedFrame
  /** Punkte je Verfahren für Zähler, Bewegungsmodell, Biomechanik, Kalibrierung; null = keine Person. */
  points: Record<EvalMethod, Landmark[] | null>
  depth: DepthFrame
  /** Ein späteres oder gleiches Bild als das letzte: ignoriert (nichts weitergeben). */
  stale: boolean
}

/** Seitenzuordnung des Skelettmoduls auf eine Liste je Punkt übertragen (ganzer Körper zuerst, dann Gruppen). */
function applySwaps<T>(xs: readonly T[], whole: boolean, groups: readonly SideGroup[]): T[] {
  let out = [...xs]
  if (whole) out = out.map((_, i) => xs[MIRROR[i]])
  for (const g of groups) {
    const next = [...out]
    for (const [l, r] of SIDE_GROUPS[g]) {
      next[l] = out[r]
      next[r] = out[l]
    }
    out = next
  }
  return out
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/**
 * Ein Bild vorverarbeiten. Rein: gleicher Zustand und gleiche Eingabe geben
 * dasselbe Ergebnis — das belegt `tests/motion/einWeg.spec.ts` für Prüfstand
 * und App.
 */
export function stepPipeline(s: PipelineState, input: PoseInput): { state: PipelineState; frame: PreparedFrame } {
  const { t, aspect } = input
  const stale = s.lastT != null && !(t > s.lastT)
  // Das Skelettmodul sieht nur Bildlage und Sichtbarkeit (fehlende Sichtbarkeit = 0, wie pose.ts `flatPoints`).
  const flat = input.image ? input.image.map((p) => (p ? { x: p.x, y: p.y, visibility: finite(p.visibility) ? p.visibility : 0, presence: p.presence ?? null } : null)) : null
  const sk = flat ? toSkeletonFrame({ t, aspect, landmarks: flat, worldLandmarks: input.world ?? null }) : null
  const { state: tracker, frame: tracked } = stepTracker(s.tracker, t, sk)
  if (stale) {
    const none = { '2d': null, raeumlich: null, adaptiv: null }
    return { state: s, frame: { t, aspect, tracked, points: none, depth: { adaptive: new Array(LANDMARK_COUNT).fill(null), reason: new Array(LANDMARK_COUNT).fill('missing'), noise: new Array(LANDMARK_COUNT).fill(null), share: 0 }, stale: true } }
  }
  // Tiefe dieselben Wege gehen lassen wie die Seitenkorrektur.
  let whole = false
  const groups: SideGroup[] = []
  for (const e of tracked.events) if (e.kind === 'sideSwap') {
    whole = whole || e.whole
    groups.push(...e.groups)
  }
  const rawZ: (number | null)[] = input.image ? Array.from({ length: LANDMARK_COUNT }, (_, i) => (finite(input.image?.[i]?.z) ? (input.image?.[i]?.z as number) : null)) : new Array(LANDMARK_COUNT).fill(null)
  const z = applySwaps(rawZ, whole, groups)
  const sided = tracked.sided
  const { state: depth, frame: d } = stepDepth(s.depth, t, aspect, z, sided, tracked.scale, whole ? ['torso', 'arms', 'legs'] : groups)

  let points: PreparedFrame['points'] = { '2d': null, raeumlich: null, adaptiv: null }
  if (sk && sided.some((p) => p != null)) {
    const base = sided.map((p, i): Landmark => {
      if (!p) return { x: NaN, y: NaN, visibility: 0 }
      const vis = tracked.status[i] === 'rejected' ? 0 : (p.visibility ?? 0)
      return { x: p.x, y: p.y, visibility: vis }
    })
    points = {
      '2d': base,
      raeumlich: base.map((p, i) => (z[i] != null ? { ...p, z: z[i] as number } : p)),
      adaptiv: base.map((p, i) => (d.adaptive[i] != null ? { ...p, z: d.adaptive[i] as number } : p)),
    }
  }
  return { state: { tracker, depth, lastT: t }, frame: { t, aspect, tracked, points, depth: d, stale: false } }
}

/** Eine ganze Bildfolge vorverarbeiten (Prüfstand, Datensätze, Videoanalysen): dieselbe Funktion Bild für Bild. */
export function prepareSequence(inputs: readonly PoseInput[], params: Partial<PipelineParams> = {}): PreparedFrame[] {
  let s = startPipeline(params)
  const out: PreparedFrame[] = []
  for (const x of inputs) {
    const r = stepPipeline(s, x)
    s = r.state
    out.push(r.frame)
  }
  return out
}
