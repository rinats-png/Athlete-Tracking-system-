/**
 * Skelettmodul: zeitliche Stabilisierung — vom rohen Erkennungsbild zum
 * verfolgten Skelett.
 *
 * Je Bild, in dieser Reihenfolge:
 * 1. Güte je Punkt (`quality.ts`): nur messbare Punkte gehen weiter.
 * 2. Seitenzuordnung (`sides.ts`): plötzliche Links-rechts-Tausche zurücknehmen.
 * 3. Plausibilität (`plausibility.ts`): Sprünge über der Geschwindigkeitsgrenze
 *    und Segmente, die länger sind als die Person, verwerfen.
 * 4. Glättung (`filter.ts`, One-Euro je Gelenkklasse).
 * 5. Halten: Fehlt ein Punkt kurz (≤ `holdS`), bleibt sein letzter Wert
 *    stehen — als «gehalten» gekennzeichnet, nicht als gemessen.
 * 6. Proportionsprofil (`segments.ts`) im gleitenden Fenster nachführen.
 * 7. Verfolgungszustand: `tracking` → `holding` (Rumpf fehlt) → `lost`
 *    (länger als `lostAfterS`). Nach einer Lücke ≥ `identityCheckAfterS`
 *    wird neu aufgesetzt (Filter ohne Gedächtnis) und geprüft, ob es noch
 *    dieselbe Person ist (`identity.ts`): sofort über Position und Größe,
 *    nach `resumeFrames` Bildern über die Proportionen.
 *
 * Was herauskommt, ist immer gekennzeichnet: je Punkt gemessen/gehalten/
 * verworfen/fehlend, je Bild Ereignisse (Seitentausch korrigiert, Punkte
 * verworfen, verloren, wiederaufgenommen, möglicher Personenwechsel). Ein
 * nachgelagertes Modul darf gehaltene Punkte zeichnen, aber nicht als Messung
 * verwenden; nach «möglicher Personenwechsel» beginnt die Analyse neu.
 *
 * DATENSCHUTZ: Der Zustand lebt nur im Speicher. Das Modul speichert und
 * sendet nichts; die Proportionen dienen nur dem Vergleich vorher/nachher.
 *
 * Alle Zeiten in Sekunden aus den echten Bildzeitpunkten; Schwellen sind
 * Erkennungsparameter (Entwicklungsstufe 3: synthetisch geprüft).
 *
 * Rein: kein React, kein DOM, keine Uhr (die Zeit kommt mit dem Bild).
 */
import { DEFAULT_FILTER, emptyPointFilter, FILTER_CLASS_OF, filterPoint, type FilterClass, type OneEuroParams, type PointFilter } from './filter'
import { dist2, dist3, mid2, toIso2, type Vec2, type Vec3 } from './geometry'
import { compareIdentity, DEFAULT_IDENTITY, type IdentityCheck, type IdentityParams, type IdentitySnapshot } from './identity'
import { LANDMARK_COUNT, LANDMARK_NAMES, LM, type ImagePoint, type LandmarkName, type SideGroup, type SkeletonFrame, type WorldPoint } from './landmarks'
import { blameSegments, checkSegments, DEFAULT_PLAUSIBILITY, isImplausibleJump, type PlausibilityParams } from './plausibility'
import { DEFAULT_QUALITY, isUsable, type QualityParams } from './quality'
import { addProfileSamples, buildProfile, DEFAULT_PROFILE, profileFromSamples, segmentLength, segmentLengths, type ProfileParams, type ProfileSamples, type ProportionProfile } from './segments'
import { correctSides, DEFAULT_SWAP, predictPoint, sideConsistency, type SideConsistency, type SwapParams, type TrackPoint } from './sides'

/** Was mit einem Punkt in diesem Bild geschah. */
export type PointStatus = 'measured' | 'held' | 'rejected' | 'missing'

/** Verfolgter Bildpunkt: gemessen (und geglättet) oder gehalten (letzter Wert, nicht neu gemessen). */
export interface TrackedPoint extends ImagePoint {
  status: 'measured' | 'held'
}

export interface TrackedWorldPoint extends WorldPoint {
  status: 'measured' | 'held'
}

export type TrackingState = 'searching' | 'tracking' | 'holding' | 'lost'
/** initial: erste Person seit Start; pending: nach Lücke, Prüfung läuft; confirmed: nach Lücke als dieselbe beurteilt. */
export type IdentityState = 'initial' | 'pending' | 'confirmed' | 'possibleChange'

export type TrackerEvent =
  | { kind: 'sideSwap'; whole: boolean; groups: SideGroup[] }
  | { kind: 'rejected'; reason: 'speed' | 'segment' | 'worldSegment'; points: LandmarkName[] }
  | { kind: 'lost'; lastSeenT: number }
  | { kind: 'resumed'; gapS: number }
  | { kind: 'identity'; check: IdentityCheck }
  | { kind: 'sidesMirrored' }
  | { kind: 'aspectChanged' }
  | { kind: 'staleFrame' }

export interface TrackedFrame extends SkeletonFrame {
  /** Geglättet (One-Euro) und gehalten: für Anzeige und Live-Rückmeldung. */
  image: readonly (TrackedPoint | null)[]
  world: readonly (TrackedWorldPoint | null)[] | null
  /**
   * Für Messwerte: dieselben Punkte seitenkorrigiert und geprüft, aber
   * UNGEGLÄTTET und nicht gehalten (verworfen/fehlend = null). Ein
   * nachgelagertes Modul glättet zweiseitig selbst (`domain/smoothing.ts`).
   */
  measured: readonly (ImagePoint | null)[]
  measuredWorld: readonly (WorldPoint | null)[] | null
  /**
   * Die Rohpunkte dieses Bilds nach der Seitenzuordnung, ungeglättet, ungeprüft und auch dort
   * vorhanden, wo der Punkt nicht messbar war (geschätzt, verdeckt, außerhalb des Bilds). Für
   * Nutzer, die selbst über die Sichtbarkeit entscheiden (Zähler, R12.19a `motionPipeline`);
   * verworfene Punkte kennzeichnet `status`.
   */
  sided: readonly (ImagePoint | null)[]
  /** Je Punkt: was in diesem Bild geschah. */
  status: readonly PointStatus[]
  tracking: TrackingState
  identity: IdentityState
  /** Gegenprobe der Seitenzuordnung in diesem Bild (beruht auf geschätzter Tiefe). */
  sides: SideConsistency
  /** Rumpflänge im Bild (Bildhöhe = 1), Maßstab aller Grenzen; null, solange unbekannt. */
  scale: number | null
  events: readonly TrackerEvent[]
}

export interface TrackerParams {
  quality: QualityParams
  filter: Record<FilterClass, OneEuroParams>
  /** Glätten (sonst nur prüfen und halten). */
  smooth: boolean
  plausibility: PlausibilityParams
  rejectImplausible: boolean
  swap: SwapParams
  correctSides: boolean
  profile: ProfileParams
  /** Fenster des Proportionsprofils (s); folgt so langsamen Abstandsänderungen zur Kamera. */
  profileWindowS: number
  /** So lange wird ein fehlender Punkt gehalten (s). */
  holdS: number
  /** Ohne Rumpf länger als das: verloren (s). */
  lostAfterS: number
  /** Ab dieser Lücke ohne Rumpf: neu aufsetzen und Identität prüfen (s). */
  identityCheckAfterS: number
  /** Bilder nach dem Wiederfinden für den Proportionsvergleich. */
  resumeFrames: number
  identity: IdentityParams
  /** So viele Bilder in Folge «gespiegelt», bevor es gemeldet wird. */
  mirrorFrames: number
  /** Rumpflänge im Bild, solange keine gemessen ist (Bildhöhen; nur Maßstab der Grenzen). */
  fallbackScale: number
}

/**
 * Vorgaben (Erkennungsparameter). `holdS` liegt bei dem, was die zweiseitige
 * Glättung des Zählers überbrückt (`MAX_TIMED_GAP_S` = 0,24 s).
 */
export const DEFAULT_TRACKER: TrackerParams = {
  quality: DEFAULT_QUALITY,
  filter: DEFAULT_FILTER,
  smooth: true,
  plausibility: DEFAULT_PLAUSIBILITY,
  rejectImplausible: true,
  swap: DEFAULT_SWAP,
  correctSides: true,
  profile: DEFAULT_PROFILE,
  profileWindowS: 6,
  holdS: 0.25,
  lostAfterS: 0.5,
  identityCheckAfterS: 0.25,
  resumeFrames: 8,
  identity: DEFAULT_IDENTITY,
  mirrorFrames: 15,
  fallbackScale: 0.25,
}

interface PointTrack {
  /** Letzte zwei angenommene (korrigierte, ungeglättete) Lagen, isotrop. */
  last: TrackPoint | null
  before: TrackPoint | null
  filter: PointFilter
  out: TrackedPoint | null
  worldFilter: PointFilter
  worldOut: TrackedWorldPoint | null
  worldT: number | null
  /** Letzte angenommene (ungeglättete) Weltlage. */
  worldLast: Vec3 | null
}

const emptyTrack = (): PointTrack => ({ last: null, before: null, filter: emptyPointFilter(), out: null, worldFilter: emptyPointFilter(), worldOut: null, worldT: null, worldLast: null })
const emptyTracks = (): PointTrack[] => Array.from({ length: LANDMARK_COUNT }, emptyTrack)

export interface TrackerState {
  params: TrackerParams
  tracking: TrackingState
  identity: IdentityState
  lastT: number | null
  aspect: number | null
  /** Letzter Zeitpunkt mit erkanntem Rumpf. */
  coreSeenT: number | null
  points: readonly PointTrack[]
  samples2d: ProfileSamples
  samplesWorld: ProfileSamples
  profile2d: ProportionProfile | null
  profileWorld: ProportionProfile | null
  /** Hüftmitte und Rumpflänge beim letzten erkannten Rumpf (isotrop). */
  lastHip: Vec2 | null
  lastScale: number | null
  /** Stand vor einer Lücke (für den Identitätsvergleich). */
  snapshot: IdentitySnapshot | null
  /** Nach dem Wiederfinden gesammelte Bilder. */
  pending: { frames: SkeletonFrame[]; before: IdentitySnapshot } | null
  mirrorRun: number
  mirrorReported: boolean
  lastOutput: TrackedFrame | null
}

export function startTracker(params: Partial<TrackerParams> = {}): TrackerState {
  return {
    params: { ...DEFAULT_TRACKER, ...params },
    tracking: 'searching',
    identity: 'initial',
    lastT: null,
    aspect: null,
    coreSeenT: null,
    points: emptyTracks(),
    samples2d: {},
    samplesWorld: {},
    profile2d: null,
    profileWorld: null,
    lastHip: null,
    lastScale: null,
    snapshot: null,
    pending: null,
    mirrorRun: 0,
    mirrorReported: false,
    lastOutput: null,
  }
}

/** Hüftmitte und Rumpflänge (isotrop) aus messbaren Punkten; null, wenn nicht alle vier messbar sind. */
function trunkOf(frame: SkeletonFrame, q: QualityParams): { hip: Vec2; trunk: number } | null {
  const pts = [LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip].map((i) => frame.image[i])
  if (!pts.every((p) => isUsable(p, q))) return null
  const [sl, sr, hl, hr] = pts.map((p) => toIso2(p!, frame.aspect))
  const hip = mid2(hl, hr)
  const trunk = dist2(mid2(sl, sr), hip)
  return trunk > 0 ? { hip, trunk } : null
}

/** Rumpf erkannt: mindestens eine Schulter und eine Hüfte messbar. */
function corePresent(frame: SkeletonFrame | null, q: QualityParams): boolean {
  if (!frame) return false
  const u = (i: number) => isUsable(frame.image[i], q)
  return (u(LM.leftShoulder) || u(LM.rightShoulder)) && (u(LM.leftHip) || u(LM.rightHip))
}

function snapshotOf(s: TrackerState): IdentitySnapshot {
  return { t: s.coreSeenT ?? s.lastT ?? 0, hip: s.lastHip, scale: s.profile2d?.reference ?? s.lastScale, profile2d: s.profile2d, profileWorld: s.profileWorld }
}

function masked(frame: SkeletonFrame, drop: ReadonlySet<number>, dropWorld: ReadonlySet<number>): SkeletonFrame {
  if (drop.size === 0 && dropWorld.size === 0) return frame
  return {
    ...frame,
    image: frame.image.map((p, i) => (drop.has(i) ? null : p)),
    world: frame.world ? frame.world.map((p, i) => (drop.has(i) || dropWorld.has(i) ? null : p)) : null,
  }
}

const names = (idx: Iterable<number>): LandmarkName[] => [...idx].sort((a, b) => a - b).map((i) => LANDMARK_NAMES[i])

/**
 * Ein Bild verarbeiten. `frame` null = keine Person erkannt (oder Bild
 * ausgefallen); `t` ist dann trotzdem der Zeitpunkt des Kamerabilds.
 * Gleiche oder frühere Zeit als zuletzt: Bild wird ignoriert («staleFrame»).
 */
export function stepTracker(state: TrackerState, t: number, frame: SkeletonFrame | null): { state: TrackerState; frame: TrackedFrame } {
  const P = state.params
  const q = P.quality
  if (!Number.isFinite(t) || (state.lastT != null && t <= state.lastT)) {
    const last = state.lastOutput
    const out: TrackedFrame = last
      ? { ...last, events: [{ kind: 'staleFrame' }] }
      : { t, aspect: frame?.aspect ?? 1, image: new Array(LANDMARK_COUNT).fill(null), world: null, measured: new Array(LANDMARK_COUNT).fill(null), measuredWorld: null, sided: new Array(LANDMARK_COUNT).fill(null), depthEstimated: true, status: new Array(LANDMARK_COUNT).fill('missing'), tracking: state.tracking, identity: state.identity, sides: 'unknown', scale: null, events: [{ kind: 'staleFrame' }] }
    return { state, frame: out }
  }

  const events: TrackerEvent[] = []
  let s: TrackerState = { ...state, lastT: t }

  // Seitenverhältnis gewechselt (Telefon gedreht): Bildgeometrie neu, Bildprofil neu.
  if (frame && s.aspect != null && Math.abs(frame.aspect - s.aspect) / s.aspect > 0.01) {
    s = { ...s, points: emptyTracks(), samples2d: {}, profile2d: null, lastHip: null, lastScale: null }
    events.push({ kind: 'aspectChanged' })
  }
  if (frame) s = { ...s, aspect: frame.aspect }
  const aspect = frame?.aspect ?? s.aspect ?? 1

  const core = corePresent(frame, q)
  const gap = s.coreSeenT == null ? 0 : t - s.coreSeenT

  // --- Lücke und Wiederfinden ------------------------------------------------------------
  if (!core) {
    if (s.tracking === 'tracking' && !s.snapshot) s = { ...s, snapshot: snapshotOf(s) }
    const tracking: TrackingState = s.coreSeenT == null ? 'searching' : gap > P.lostAfterS ? 'lost' : 'holding'
    if (tracking === 'lost' && s.tracking !== 'lost') events.push({ kind: 'lost', lastSeenT: s.coreSeenT as number })
    s = { ...s, tracking }
  } else if (s.coreSeenT != null && gap >= P.identityCheckAfterS) {
    const before = s.snapshot ?? snapshotOf(s)
    const now = trunkOf(frame as SkeletonFrame, q)
    const quick = compareIdentity(before, { t, hip: now?.hip ?? null, scale: now?.trunk ?? null, profile2d: null, profileWorld: null }, P.identity)
    events.push({ kind: 'resumed', gapS: gap })
    if (quick.verdict === 'possibleChange') {
      events.push({ kind: 'identity', check: quick })
      s = { ...s, identity: 'possibleChange', pending: null, samples2d: {}, samplesWorld: {}, profile2d: null, profileWorld: null }
    } else {
      s = { ...s, identity: 'pending', pending: { frames: [], before } }
    }
    // Neu aufsetzen: keine Glättung und keine Bahn über die Lücke hinweg.
    s = { ...s, points: emptyTracks(), snapshot: null }
  }

  // --- Maßstab --------------------------------------------------------------------------
  const nowTrunk = frame ? trunkOf(frame, q) : null
  const scale = s.profile2d?.reference ?? nowTrunk?.trunk ?? s.lastScale ?? P.fallbackScale

  // --- Seitenzuordnung --------------------------------------------------------------------
  let f = frame
  if (f && P.correctSides) {
    const prediction = s.points.map((pt) => predictPoint(pt.last, pt.before, t, P.holdS))
    const c = correctSides(f, prediction, scale, { params: P.swap, quality: q, lengths: s.profile2d?.lengths })
    if (c.whole || c.groups.length) events.push({ kind: 'sideSwap', whole: c.whole, groups: c.groups })
    f = c.frame
  }

  // --- Plausibilität ----------------------------------------------------------------------
  const rejected = new Set<number>()
  const rejectedWorld = new Set<number>()
  if (f && P.rejectImplausible) {
    const fr = f
    const displacement: (number | null)[] = s.points.map((pt, i) => {
      const p = fr.image[i]
      if (!pt.last || t - pt.last.t > P.holdS || !isUsable(p, q)) return null
      return dist2(toIso2(p, aspect), pt.last.p) / scale
    })
    const speed: number[] = []
    s.points.forEach((pt, i) => {
      const p = fr.image[i]
      if (!pt.last || t - pt.last.t > P.holdS || !isUsable(p, q)) return
      if (isImplausibleJump(pt.last.p, pt.last.t, toIso2(p, aspect), t, scale, P.plausibility)) speed.push(i)
    })
    speed.forEach((i) => rejected.add(i))
    if (speed.length) events.push({ kind: 'rejected', reason: 'speed', points: names(speed) })
    if (s.profile2d?.reference != null) {
      const seg = blameSegments(checkSegments(masked(fr, rejected, rejectedWorld), s.profile2d, P.plausibility, q), displacement).filter((i) => !rejected.has(i))
      seg.forEach((i) => rejected.add(i))
      if (seg.length) events.push({ kind: 'rejected', reason: 'segment', points: names(seg) })
    }
    if (s.profileWorld?.reference != null && fr.world) {
      // Schuldfrage in der Welt nach der WELT-Bewegung (ein Tiefenfehler bewegt den Bildpunkt kaum)
      const ref = s.profileWorld.reference
      const displacementWorld: (number | null)[] = s.points.map((pt, i) => {
        const w = fr.world?.[i]
        if (!w || !pt.worldLast || pt.worldT == null || t - pt.worldT > P.holdS) return displacement[i]
        return dist3({ x: w.x, y: w.y, z: w.z }, pt.worldLast) / ref
      })
      const segW = blameSegments(checkSegments(masked(fr, rejected, rejectedWorld), s.profileWorld, P.plausibility, q), displacementWorld).filter((i) => !rejected.has(i))
      segW.forEach((i) => rejectedWorld.add(i))
      if (segW.length) events.push({ kind: 'rejected', reason: 'worldSegment', points: names(segW) })
    }
  }

  // --- Glätten, halten -------------------------------------------------------------------
  const worldScale = s.profileWorld?.reference ?? (f ? segmentLength(f, 'trunk', 'world', q) : null) ?? 1
  const status: PointStatus[] = []
  const image: (TrackedPoint | null)[] = []
  const world: (TrackedWorldPoint | null)[] = []
  const measured: (ImagePoint | null)[] = []
  const measuredWorld: (WorldPoint | null)[] = []
  const points: PointTrack[] = s.points.map((pt, i) => {
    const p = f?.image[i] ?? null
    const ok = isUsable(p, q)
    const cls = P.filter[FILTER_CLASS_OF[i]]
    let next: PointTrack = pt
    if (ok && !rejected.has(i)) {
      const iso = toIso2(p, aspect)
      const fresh = !pt.last || t - pt.last.t > P.holdS
      const z = p.z == null ? null : p.z * aspect
      const filtered = P.smooth ? filterPoint(fresh ? emptyPointFilter() : pt.filter, t, { x: iso.x, y: iso.y, z }, cls, scale) : { filter: pt.filter, value: { x: iso.x, y: iso.y, z } }
      const out: TrackedPoint = { x: filtered.value.x / aspect, y: filtered.value.y, z: filtered.value.z == null ? null : filtered.value.z / aspect, visibility: p.visibility, presence: p.presence, status: 'measured' }
      next = { ...next, last: { p: iso, z, t }, before: fresh ? null : pt.last, filter: filtered.filter, out }
      status.push('measured')
      image.push(out)
      measured.push(p)
    } else {
      measured.push(null)
      const holding = pt.out != null && pt.last != null && t - pt.last.t <= P.holdS
      status.push(ok ? 'rejected' : holding ? 'held' : 'missing')
      image.push(holding ? { ...(pt.out as TrackedPoint), status: 'held' } : null)
      if (!holding) next = { ...next, out: null }
    }
    // Weltpunkt: nur zusammen mit einem angenommenen Bildpunkt.
    const w = f?.world?.[i] ?? null
    if (w && ok && !rejected.has(i) && !rejectedWorld.has(i)) {
      const fresh = next.worldT == null || t - next.worldT > P.holdS
      const filtered = P.smooth ? filterPoint(fresh ? emptyPointFilter() : next.worldFilter, t, { x: w.x, y: w.y, z: w.z }, cls, worldScale) : { filter: next.worldFilter, value: { x: w.x, y: w.y, z: w.z } }
      const wo: TrackedWorldPoint = { x: filtered.value.x, y: filtered.value.y, z: filtered.value.z ?? w.z, visibility: w.visibility, presence: w.presence, status: 'measured' }
      next = { ...next, worldFilter: filtered.filter, worldOut: wo, worldT: t, worldLast: { x: w.x, y: w.y, z: w.z } }
      world.push(wo)
      measuredWorld.push(w)
    } else {
      measuredWorld.push(null)
      const holding = next.worldOut != null && next.worldT != null && t - next.worldT <= P.holdS
      world.push(holding ? { ...(next.worldOut as TrackedWorldPoint), status: 'held' } : null)
      if (!holding) next = { ...next, worldOut: null }
    }
    return next
  })
  s = { ...s, points }

  // --- Profil, Zustand, Identität -----------------------------------------------------------
  let sides: SideConsistency = 'unknown'
  if (f && core) {
    const clean = masked(f, rejected, rejectedWorld)
    const samples2d = addProfileSamples(s.samples2d, t, segmentLengths(clean, 'image2d', q), P.profileWindowS)
    const samplesWorld = clean.world ? addProfileSamples(s.samplesWorld, t, segmentLengths(clean, 'world', q), P.profileWindowS) : s.samplesWorld
    s = {
      ...s,
      tracking: 'tracking',
      coreSeenT: t,
      samples2d,
      samplesWorld,
      profile2d: profileFromSamples(samples2d, 'image2d', P.profile),
      profileWorld: clean.world ? profileFromSamples(samplesWorld, 'world', P.profile) : s.profileWorld,
      lastHip: nowTrunk?.hip ?? s.lastHip,
      lastScale: nowTrunk?.trunk ?? s.lastScale,
    }
    if (s.pending) {
      const frames = [...s.pending.frames, clean]
      if (frames.length >= P.resumeFrames) {
        const minSamples = Math.max(2, Math.ceil(P.resumeFrames / 2))
        const prof = { ...P.profile, minSamples }
        const after: IdentitySnapshot = {
          t,
          hip: s.lastHip,
          scale: s.lastScale,
          profile2d: buildProfile(frames, 'image2d', prof, q),
          profileWorld: frames.some((x) => x.world) ? buildProfile(frames, 'world', prof, q) : null,
        }
        const check = compareIdentity(s.pending.before, after, P.identity)
        events.push({ kind: 'identity', check })
        if (check.verdict === 'possibleChange') {
          // Neue Person: Profil nur aus den Bildern seit dem Wiederfinden.
          let b2: ProfileSamples = {}
          let bw: ProfileSamples = {}
          for (const x of frames) {
            b2 = addProfileSamples(b2, x.t, segmentLengths(x, 'image2d', q), P.profileWindowS)
            if (x.world) bw = addProfileSamples(bw, x.t, segmentLengths(x, 'world', q), P.profileWindowS)
          }
          s = { ...s, identity: 'possibleChange', samples2d: b2, samplesWorld: bw, profile2d: profileFromSamples(b2, 'image2d', P.profile), profileWorld: profileFromSamples(bw, 'world', P.profile) }
        } else {
          s = { ...s, identity: 'confirmed' }
        }
        s = { ...s, pending: null }
      } else {
        s = { ...s, pending: { ...s.pending, frames } }
      }
    }
    sides = sideConsistency(f, q)
    if (sides === 'mirrored') {
      const run = s.mirrorRun + 1
      if (run >= P.mirrorFrames && !s.mirrorReported) {
        events.push({ kind: 'sidesMirrored' })
        s = { ...s, mirrorRun: run, mirrorReported: true }
      } else s = { ...s, mirrorRun: run }
    } else if (sides === 'consistent') s = { ...s, mirrorRun: 0, mirrorReported: false }
  }

  const out: TrackedFrame = {
    t,
    aspect,
    image,
    world: world.some((w) => w != null) ? world : null,
    measured,
    measuredWorld: measuredWorld.some((w) => w != null) ? measuredWorld : null,
    sided: f ? f.image : new Array(LANDMARK_COUNT).fill(null),
    depthEstimated: true,
    status,
    tracking: s.tracking,
    identity: s.identity,
    sides,
    scale: s.profile2d?.reference ?? nowTrunk?.trunk ?? s.lastScale ?? null,
    events,
  }
  s = { ...s, lastOutput: out }
  return { state: s, frame: out }
}
