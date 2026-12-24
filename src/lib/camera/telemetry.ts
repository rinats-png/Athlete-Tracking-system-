import { POSE_INDEX, type BodyPoint } from '@/data/cameraExercises'
import { MIN_VISIBILITY } from '@/domain/repCounter'
import type { PoseInfo } from '@/lib/pose'
import type { TrackInfo } from './device'

/**
 * Kamera-Telemetrie (R12.17 Echtgeräte-Prüfmodus, R12.5 Aufnahmequalität).
 *
 * Misst, was die Kamera-Schleife tatsächlich tut: wie viele Kamerabilder
 * ankommen, wie viele davon erkannt werden, wie lange die Erkennung je Bild
 * braucht, wie spät ein Ergebnis nach der Aufnahme vorliegt, wie oft die
 * Person verloren geht und wie gut die Gelenke sichtbar sind, die die
 * Zählregel braucht.
 *
 * REIN: kein DOM, kein Speicher, keine Uhr — jeder Zeitpunkt wird übergeben.
 * Die Kamera-Schleife (`features/workout/CameraCounter.tsx`) speist die
 * Werte mit wenigen Aufrufen ein; der Prüfmodus liest die Zusammenfassung.
 *
 * SPEICHERBEDARF: Standardmäßig nur Zähler und eine begrenzte Reihe von
 * Verarbeitungszeiten (höchstens `keep` Werte, je 4 Byte). Körperpunkte
 * werden NICHT aufbewahrt. Nur wenn der Prüfmodus den Rohdatenmitschnitt
 * ausdrücklich einschaltet (`raw`), werden Punkte gerundet und begrenzt
 * (`maxFrames`) im Speicher gehalten — nie im Normalbetrieb.
 *
 * Kennzahlen sind Messwerte der Technik dieses Geräts, keine Aussage über
 * einen Menschen. Schwellen hier sind Verarbeitungsgrenzen (gleiche
 * Sichtbarkeitsgrenze wie der Zähler, `MIN_VISIBILITY`).
 */

export interface PointLike {
  x: number
  y: number
  z?: number
  visibility?: number
  presence?: number
}

/** Ein verarbeitetes Kamerabild. */
export interface TelemetryFrame {
  /** Zeitpunkt des Kamerabilds in ms (Aufnahmezeit, sonst Rückrufzeit). */
  t: number
  /** Dauer der Erkennung dieses Bildes in ms. */
  procMs: number
  /** Ende der Verarbeitung minus Aufnahmezeit (ms); null ohne Aufnahmezeit. */
  latencyMs?: number | null
  /** Zähler der vom Videoelement gezeigten Bilder (`presentedFrames`); null ohne Bild-Rückruf. */
  presented?: number | null
  /** Körperpunkte in Bildanteilen; null = keine Person erkannt. */
  landmarks: readonly PointLike[] | null
  /** Weltkoordinaten (Meter, Hüftmitte als Ursprung), falls die Erkennung sie liefert. */
  world?: readonly PointLike[] | null
  /** Zählt die Schleife gerade (sonst: Aufstellhilfe)? */
  counting: boolean
  /** Breite / Höhe des erkannten (ungespiegelten) Bildes. */
  aspect?: number | null
}

/** Stufen des Kamerazählers; `summary` = Satzzusammenfassung der Technik-Rückmeldung (R12.8) nach «Satz fertig». */
export type TelemetryStage = 'loading' | 'denied' | 'unsupported' | 'setup' | 'counting' | 'lost' | 'summary'

/** Eine gezählte Wiederholung, wie die Schleife sie meldet (klein, keine Punkte). */
export interface TelemetryRep {
  /** Nummer der Wiederholung (1 …). */
  n: number
  /** Zeitpunkt der Zählung (ms, gleiche Zeitbasis wie die Bilder; in der Zusammenfassung ab dem ersten Bild). */
  t: number
  romDeg?: number
  timed?: boolean
  durationS?: number | null
}

export interface TelemetryError {
  code: string
  message: string
  /** Zeitpunkt (ms, Zeitbasis der Bilder; in der Zusammenfassung ab dem ersten Bild); null ohne Zeitpunkt. */
  t: number | null
}

export interface TelemetryOptions {
  /** Gelenke, die die Zählregel braucht (für Sichtbarkeit und Trackingverlust). */
  points?: readonly BodyPoint[]
  /** Höchstzahl gemerkter Einzelwerte (Verarbeitungszeit, Abstand, Verzögerung). */
  keep?: number
  /** Rohdatenmitschnitt (nur Prüfmodus, ausdrücklich eingeschaltet). */
  raw?: { maxFrames: number } | null
}

export interface Spread {
  median: number
  p95: number
  max: number
  mean: number
  n: number
}

export interface JointVisibility {
  /** Anteil der Bilder mit Person, in denen der Punkt auf mindestens einer Seite sichtbar war. */
  visibleShare: number
  /** Mittlere Sichtbarkeit (besser sichtbare Seite) über diese Bilder. */
  meanVisibility: number
}

export interface TelemetrySummary {
  /** Verarbeitete Kamerabilder. */
  frames: number
  /** Zeit vom ersten bis zum letzten verarbeiteten Bild (s). */
  durationS: number | null
  /** Erkennungen je Sekunde (gemessen). */
  inferenceFps: number | null
  /** Kamerabilder je Sekunde am Videoelement (gemessen aus `presentedFrames`); null ohne Bild-Rückruf. */
  cameraFps: number | null
  /** Kamerabilder, die ohne Erkennung vorbeigingen (Gerät zu langsam oder Takt gedrosselt). */
  droppedFrames: number | null
  droppedShare: number | null
  procMs: Spread | null
  latencyMs: Spread | null
  intervalMs: Spread | null
  /** Anteil der Bilder mit erkannter Person. */
  poseShare: number | null
  /** Anteil der Bilder, in denen alle nötigen Gelenke sichtbar waren. */
  trackedShare: number | null
  /** Wechsel von «alle nötigen Gelenke sichtbar» zu «nicht» beim Zählen. */
  trackingLosses: number
  /** Davon länger als die Glättung überbrückt (> `longLossS`). */
  longTrackingLosses: number
  /** Summe der Zeit ohne nötige Gelenke beim Zählen (s), auch wenn sie schon beim Start fehlten. */
  lostS: number
  joints: Partial<Record<BodyPoint, JointVisibility>>
  /** Mittlere Sichtbarkeit über die nötigen Gelenke (besser sichtbare Seite). */
  meanVisibility: number | null
  /** Zeit in der Aufstellhilfe bzw. beim Zählen (s). */
  setupS: number | null
  countingS: number | null
  setupPassed: boolean
  startedAnyway: boolean
  lastStage: TelemetryStage | null
  reps: TelemetryRep[]
  /** Korrekturen mit −1/+1 (Summe) und Anzahl der Tipps. */
  adjust: number
  adjustTaps: number
  /** Zahl beim «Satz fertig» ohne Korrektur (null: nicht fertig gemeldet). */
  autoReps: number | null
  /**
   * R12.19a: Auswertung des Satzes — Hauptverfahren, Zahl je parallel
   * gezähltem Verfahren (2D, räumlich, adaptiv; gleiche Bilder, gleiche
   * Vorverarbeitung), Ansichtswechsel und häufigste Perspektivstufe.
   * Null, solange nicht fertig gemeldet (und in älteren Mitschnitten).
   */
  evaluation?: SetEvaluation | null
  errors: TelemetryError[]
  detectErrors: number
  /** Kamerabilder, die die adaptive Leistung bewusst ausließ (Teil von `droppedFrames`). */
  skippedFrames: number
  /** Aufnahmequalität (R12.5), Stichproben während der Aufstellhilfe und des Zählens. */
  quality: QualitySummary
}

/**
 * Gerundeter Mitschnitt: je Bild Zeit (ms ab erstem Bild) und Punkte als
 * ganze Zahlen — die Rohwerte des Skelettrahmens (R12.4), damit das
 * Skelettmodul gegen Echtgerät-Rauschen kalibriert werden kann.
 *
 * Version 2 (R12.5): je Bildpunkt fünf Werte x, y, z, Sichtbarkeit, Anwesenheit
 * (Anwesenheit `null`, wenn das Modell sie nicht liefert); je Weltpunkt vier
 * Werte x, y, z in Millimetern und Sichtbarkeit × scale; dazu `aspect` des
 * erkannten Bildes je Bild.
 */
export interface RawCapture {
  format: 'kydon.pose.raw'
  version: 2
  /** Punkte je Bild (MediaPipe Pose: 33). */
  points: number
  /** Werte je Bildpunkt bzw. Weltpunkt in den flachen Feldern. */
  imageStride: 5
  worldStride: 4
  /** Bildanteile × scale, gerundet; Welt x, y, z in Millimetern. */
  scale: number
  frames: { t: number; aspect: number | null; image: (number | null)[] | null; world: (number | null)[] | null; counting: boolean }[]
  truncated: boolean
}

/** Wie die Schleife rechnet (Kamera, Modell, Takt) — für die Einordnung eines Durchgangs. */
export interface PipelineMeta {
  track: TrackInfo | null
  pose: PoseInfo | null
  /** Takt: je Kamerabild (`requestVideoFrameCallback`) oder je Bildwiederholung. */
  loop: 'videoFrameCallback' | 'animationFrame' | null
  /** Zeitbasis: Aufnahmezeit der Kamera, Rückrufzeit oder Bildwiederholung. */
  timeBase: 'capture' | 'callback' | 'animation' | null
  worker: boolean
  throttled: boolean
}

/**
 * Ein vom Teilwiederholungsschutz verworfener Zyklus (R13.22-T) mit Wert und
 * Schwelle, damit er im Prüfmodus nachvollziehbar bleibt. Einheit von Umfang
 * und Schwelle: die der Zählgröße der Regel (Grad oder Prozent).
 */
export interface PartialRepRecord {
  /** Ende des Zyklus (s, Zeitbasis des Zählers). */
  t: number
  romDeg: number
  /** Bezug: Median der Umfänge der bis dahin gezählten Wiederholungen des Satzes. */
  refDeg: number
  minDeg: number
  /** Zahl der gezählten Wiederholungen, aus denen der Bezug stammt. */
  refReps: number
}

export interface SetEvaluation {
  method: string
  methods: Partial<Record<string, number>>
  viewChanges: number
  stage: string | null
  /** R13.22-T: verworfene Teilwiederholungen des Hauptverfahrens; fehlt in älteren Mitschnitten. */
  partialReps?: PartialRepRecord[]
}

export interface CameraTelemetry {
  setPipeline(p: Partial<PipelineMeta>): void
  pipeline(): PipelineMeta
  frame(f: TelemetryFrame): void
  stage(s: TelemetryStage, t: number | null): void
  rep(r: TelemetryRep): void
  adjust(delta: number): void
  finish(autoReps: number, evaluation?: SetEvaluation): void
  setupPassed(): void
  startAnyway(): void
  error(code: string, message: string, t?: number | null): void
  detectError(message: string, t: number): void
  /** Ein Bild bewusst nicht erkannt (adaptive Leistung). */
  skip(): void
  /** Stichprobe der Aufnahmequalität: mittlere Helligkeit (0..255) und Hinweise. */
  quality(sample: QualitySample): void
  /** Werte der letzten `windowMs` (Anzeige während der Aufnahme). */
  live(windowMs?: number): LiveStats
  summary(): TelemetrySummary
  raw(): RawCapture | null
}

export interface QualitySample {
  brightness: number
  warnings: readonly string[]
}

export interface QualitySummary {
  samples: number
  /** Median der mittleren Helligkeit (0..255). */
  brightnessMedian: number | null
  /** Anteil der Stichproben je Hinweis (0..1). */
  warnings: Record<string, number>
}

export interface LiveStats {
  inferenceFps: number | null
  cameraFps: number | null
  procMsMedian: number | null
  latencyMsMedian: number | null
  droppedShare: number | null
  poseShare: number | null
}

/** Quantil mit linearer Interpolation (Typ 7). Leere Reihe → null. */
export function quantile(values: readonly number[], q: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const pos = (sorted.length - 1) * Math.min(1, Math.max(0, q))
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

export function spread(values: readonly number[]): Spread | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const at = (q: number) => {
    const pos = (sorted.length - 1) * q
    const lo = Math.floor(pos)
    const hi = Math.ceil(pos)
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
  }
  return { median: at(0.5), p95: at(0.95), max: sorted[sorted.length - 1], mean: sorted.reduce((s, v) => s + v, 0) / sorted.length, n: sorted.length }
}

/** Längste Lücke, die die Glättung des Zählers überbrückt (wie `MAX_TIMED_GAP_S`, 0,24 s). */
export const LONG_LOSS_S = 0.24

const ALL_POINTS: BodyPoint[] = ['nose', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']

/** Bessere Seite eines Punkts: Sichtbarkeit 0..1 (fehlt der Wert, gilt 1 wie im Zähler). */
function pointVisibility(lm: readonly PointLike[], p: BodyPoint): number {
  const [l, r] = POSE_INDEX[p]
  const v = (i: number) => {
    const q = lm[i]
    return q && Number.isFinite(q.x) && Number.isFinite(q.y) ? (q.visibility ?? 1) : 0
  }
  return Math.max(v(l), v(r))
}

/** Begrenzte Reihe: behält die letzten `cap` Werte. */
function bounded(cap: number) {
  const values: number[] = []
  return {
    push(v: number) {
      values.push(v)
      if (values.length > cap) values.splice(0, values.length - cap)
    },
    values,
  }
}

export function createTelemetry(opts: TelemetryOptions = {}): CameraTelemetry {
  const points = opts.points && opts.points.length > 0 ? [...opts.points] : ALL_POINTS
  const cap = Math.max(100, opts.keep ?? 20_000)
  const proc = bounded(cap)
  const latency = bounded(cap)
  const interval = bounded(cap)
  // Kurzes Fenster für die Live-Anzeige: [t, procMs, latency|NaN, presented|NaN, pose 0/1].
  const recent: [number, number, number, number, number][] = []
  const joints: Record<string, { seen: number; sum: number }> = {}
  for (const p of points) joints[p] = { seen: 0, sum: 0 }
  let frames = 0
  let firstT: number | null = null
  let lastT: number | null = null
  let firstPresented: number | null = null
  let lastPresented: number | null = null
  let presentedFrames = 0
  let poseFrames = 0
  let trackedFrames = 0
  let visSum = 0
  let visN = 0
  let losses = 0
  let longLosses = 0
  let lostS = 0
  let lostSince: number | null = null
  /** Ging der offenen Lücke ein sichtbares Bild voraus? Sonst zählt sie nur als Zeit, nicht als Verlust. */
  let lossCounted = false
  let tracked: boolean | null = null
  let setupStart: number | null = null
  let countStart: number | null = null
  let setupS = 0
  let countingS = 0
  let lastStage: TelemetryStage | null = null
  let everSetup = false
  let everCounting = false
  let setupPassed = false
  let startedAnyway = false
  const reps: TelemetryRep[] = []
  let adjust = 0
  let adjustTaps = 0
  let autoReps: number | null = null
  let evaluation: SetEvaluation | null = null
  const errors: TelemetryError[] = []
  let detectErrors = 0
  let skipped = 0
  const brightness = new Float32Array(Math.min(cap, 4000))
  let qualityN = 0
  const warnCount: Record<string, number> = {}
  const rawCfg = opts.raw && opts.raw.maxFrames > 0 ? opts.raw : null
  const RAW_SCALE = 10_000
  const rawFrames: RawCapture['frames'] = []
  let rawTruncated = false
  let meta: PipelineMeta = { track: null, pose: null, loop: null, timeBase: null, worker: false, throttled: false }

  const closeLoss = (t: number) => {
    if (lostSince == null) return
    const d = Math.max(0, (t - lostSince) / 1000)
    lostS += d
    if (lossCounted && d > LONG_LOSS_S) longLosses++
    lostSince = null
  }
  const closeStageClock = (t: number | null) => {
    if (t == null) return
    if (setupStart != null) setupS += Math.max(0, t - setupStart) / 1000
    if (countStart != null) countingS += Math.max(0, t - countStart) / 1000
    setupStart = null
    countStart = null
  }

  return {
    setPipeline(p) {
      meta = { ...meta, ...p }
    },
    pipeline() {
      return { ...meta }
    },
    frame(f) {
      frames++
      if (firstT == null) firstT = f.t
      if (lastT != null && f.t > lastT) interval.push(f.t - lastT)
      lastT = f.t
      proc.push(f.procMs)
      if (f.latencyMs != null && Number.isFinite(f.latencyMs) && f.latencyMs >= 0) latency.push(f.latencyMs)
      if (f.presented != null && Number.isFinite(f.presented)) {
        if (firstPresented == null) firstPresented = f.presented
        if (lastPresented != null && f.presented > lastPresented) presentedFrames += f.presented - lastPresented
        lastPresented = f.presented
      }
      const lm = f.landmarks
      let isTracked = false
      if (lm && lm.length > 0) {
        poseFrames++
        isTracked = true
        for (const p of points) {
          const v = pointVisibility(lm, p)
          joints[p].sum += v
          if (v >= MIN_VISIBILITY) joints[p].seen++
          else isTracked = false
          visSum += v
          visN++
        }
      }
      if (isTracked) trackedFrames++
      if (f.counting) {
        if (tracked === true && !isTracked) {
          losses++
          lostSince = f.t
          lossCounted = true
        } else if (tracked === false && isTracked) closeLoss(f.t)
        else if (tracked == null && !isTracked) {
          lostSince = f.t
          lossCounted = false
        }
        tracked = isTracked
      }
      recent.push([f.t, f.procMs, f.latencyMs ?? NaN, f.presented ?? NaN, lm ? 1 : 0])
      while (recent.length > 0 && f.t - recent[0][0] > 5000) recent.shift()
      if (rawCfg) {
        if (rawFrames.length < rawCfg.maxFrames) {
          const q = (v: number | undefined, s: number) => (v == null || !Number.isFinite(v) ? 0 : Math.round(v * s))
          rawFrames.push({
            t: Math.round(f.t - (firstT ?? f.t)),
            aspect: f.aspect != null && Number.isFinite(f.aspect) ? Math.round(f.aspect * 10_000) / 10_000 : null,
            image: lm ? lm.flatMap((p) => [q(p.x, RAW_SCALE), q(p.y, RAW_SCALE), q(p.z, RAW_SCALE), q(p.visibility ?? 1, RAW_SCALE), p.presence == null ? null : q(p.presence, RAW_SCALE)]) : null,
            world: f.world ? f.world.flatMap((p) => [q(p.x, 1000), q(p.y, 1000), q(p.z, 1000), q(p.visibility ?? 1, RAW_SCALE)]) : null,
            counting: f.counting,
          })
        } else rawTruncated = true
      }
    },
    stage(s, t) {
      if (s === lastStage) return
      closeStageClock(t)
      if (s === 'setup') {
        setupStart = t
        everSetup = true
      }
      if (s === 'counting') {
        countStart = t
        everCounting = true
        tracked = null
      }
      if (s !== 'counting' && t != null) closeLoss(t)
      lastStage = s
    },
    rep(r) {
      reps.push({ ...r })
    },
    adjust(delta) {
      adjust += delta
      adjustTaps++
    },
    finish(n, ev) {
      autoReps = n
      evaluation = ev ? { ...ev, methods: { ...ev.methods } } : null
      if (lastT != null) {
        closeLoss(lastT)
        closeStageClock(lastT)
      }
    },
    setupPassed() {
      setupPassed = true
    },
    startAnyway() {
      startedAnyway = true
    },
    error(code, message, t = null) {
      // Gleiche Meldung nicht hundertfach (Schleife): höchstens 20 Einträge.
      if (errors.length < 20) errors.push({ code, message: message.slice(0, 300), t })
    },
    skip() {
      skipped++
    },
    quality(q) {
      if (qualityN < brightness.length) brightness[qualityN] = q.brightness
      qualityN++
      for (const w of q.warnings) warnCount[w] = (warnCount[w] ?? 0) + 1
    },
    detectError(message, t) {
      detectErrors++
      if (detectErrors <= 3 && errors.length < 20) errors.push({ code: 'detect', message: message.slice(0, 300), t })
    },
    live(windowMs = 2000) {
      if (recent.length < 2) return { inferenceFps: null, cameraFps: null, procMsMedian: null, latencyMsMedian: null, droppedShare: null, poseShare: null }
      const end = recent[recent.length - 1][0]
      const win = recent.filter((r) => end - r[0] <= windowMs)
      const span = (win[win.length - 1][0] - win[0][0]) / 1000
      const pres = win.map((r) => r[3]).filter((v) => Number.isFinite(v))
      const camFrames = pres.length >= 2 ? pres[pres.length - 1] - pres[0] : null
      const lat = win.map((r) => r[2]).filter((v) => Number.isFinite(v))
      return {
        inferenceFps: span > 0 ? (win.length - 1) / span : null,
        cameraFps: span > 0 && camFrames != null ? camFrames / span : null,
        procMsMedian: quantile(win.map((r) => r[1]), 0.5),
        latencyMsMedian: quantile(lat, 0.5),
        droppedShare: camFrames != null && camFrames > 0 ? Math.max(0, camFrames - (win.length - 1)) / camFrames : null,
        poseShare: win.reduce((s, r) => s + r[4], 0) / win.length,
      }
    },
    summary() {
      const durationS = firstT != null && lastT != null && lastT > firstT ? (lastT - firstT) / 1000 : null
      const camFrames = firstPresented != null && lastPresented != null ? presentedFrames : null
      const dropped = camFrames != null ? Math.max(0, camFrames - Math.max(0, frames - 1)) : null
      const jointOut: Partial<Record<BodyPoint, JointVisibility>> = {}
      for (const p of points) jointOut[p] = { visibleShare: poseFrames > 0 ? joints[p].seen / poseFrames : 0, meanVisibility: poseFrames > 0 ? joints[p].sum / poseFrames : 0 }
      // Laufender Verlust bis zum letzten Bild mitrechnen (ohne den Zustand zu ändern).
      const openLoss = lostSince != null && lastT != null ? Math.max(0, (lastT - lostSince) / 1000) : 0
      const openSetup = setupStart != null && lastT != null ? Math.max(0, (lastT - setupStart) / 1000) : 0
      const openCount = countStart != null && lastT != null ? Math.max(0, (lastT - countStart) / 1000) : 0
      return {
        frames,
        durationS,
        inferenceFps: durationS ? (frames - 1) / durationS : null,
        cameraFps: durationS && camFrames != null ? camFrames / durationS : null,
        droppedFrames: dropped,
        droppedShare: dropped != null && camFrames ? dropped / camFrames : null,
        procMs: spread(proc.values),
        latencyMs: spread(latency.values),
        intervalMs: spread(interval.values),
        poseShare: frames > 0 ? poseFrames / frames : null,
        trackedShare: frames > 0 ? trackedFrames / frames : null,
        trackingLosses: losses,
        longTrackingLosses: longLosses + (lossCounted && openLoss > LONG_LOSS_S ? 1 : 0),
        lostS: lostS + openLoss,
        joints: jointOut,
        meanVisibility: visN > 0 ? visSum / visN : null,
        setupS: everSetup ? setupS + openSetup : null,
        countingS: everCounting ? countingS + openCount : null,
        setupPassed,
        startedAnyway,
        lastStage,
        // Zeiten ab dem ersten Bild (wie im Rohmitschnitt), nicht die Uhr der Seite.
        reps: reps.map((r) => ({ ...r, t: firstT != null ? Math.round(r.t - firstT) : r.t })),
        adjust,
        adjustTaps,
        autoReps,
        evaluation,
        errors: errors.map((e) => ({ ...e, t: e.t != null && firstT != null ? Math.round(e.t - firstT) : null })),
        detectErrors,
        skippedFrames: skipped,
        quality: {
          samples: qualityN,
          brightnessMedian: qualityN > 0 ? quantile(Array.from(brightness.subarray(0, Math.min(qualityN, brightness.length))), 0.5) : null,
          warnings: Object.fromEntries(Object.entries(warnCount).map(([k, v]) => [k, qualityN > 0 ? v / qualityN : 0])),
        },
      }
    },
    raw() {
      if (!rawCfg) return null
      return { format: 'kydon.pose.raw', version: 2, points: 33, imageStride: 5, worldStride: 4, scale: RAW_SCALE, frames: rawFrames.map((f) => ({ ...f })), truncated: rawTruncated }
    },
  }
}
