/**
 * Bewegungsdaten: Speicherung und langfristige Auswertung (R12.9).
 *
 * Was hier entsteht und was nicht:
 * - Je Kamerasatz eine verdichtete Zusammenfassung (`MotionSetSummaryV1`) aus
 *   dem Zählergebnis (`counterSummary`, `domain/repCounter.ts`): je
 *   Wiederholung Zeiten, Phasen, Umfang, Winkel, relatives Tempo, Qualität,
 *   Merkmale, Unterbrechungen; je Satz die Kennzahlen. Kein Video, kein Bild,
 *   keine Bild-für-Bild-Punkte.
 * - «Nicht gemessen» ist null, nie 0. Dauer und Tempo nur aus Wiederholungen
 *   mit belastbarer Zeit (`Rep.timed`).
 * - Grenzen für den Gerätespeicher (`compactWorkoutsMotion`): Zeilen je
 *   Wiederholung nur für die jüngsten Sätze, ältere behalten die Satzkennzahlen.
 * - Langfristig: Verlauf je Regel, Vergleich bei gleicher Last, Vergleich
 *   zweier Zeiträume — «höher/niedriger» nur über dem Messfehler
 *   (`domain/change.ts`, Regel 7), sonst «im Messfehler». Richtungsneutral:
 *   ein größerer Umfang oder ein kürzerer Satz ist weder besser noch
 *   schlechter, und KYDON sagt das auch nicht.
 *
 * Format, Größen und Grenzen: docs/r12/bewegungsdaten.md. Rein: keine
 * Abhängigkeit zu React, Netz oder Speicher; Zeitpunkte werden übergeben.
 */
import { studentT975, studentT975At } from '@/domain/studentT'
import { detectionLimit, judgeSeries, lastPerDay, ownScatter } from '@/domain/change'
import { MERGE_ROOM, keepWithin } from '@/domain/listLimit'
import { MIN_OBSERVATION_QUALITY } from '@/domain/feedback/quality'
import type { PastSet } from '@/domain/feedback/history'
import type { CameraVelocityLoss, CounterSummary, Rep } from '@/domain/repCounter'
import type { FrameView } from '@/domain/motionModels/signals'
import { CALIBRATION_ALGO, type BiomechView, type CalibrationRecordV1, type RepFeatures } from '@/domain/biomech/types'
import type { BarPathResult } from '@/domain/barPath'
import type { GaitProfile } from '@/domain/gaitProfile'
import type { StoredCalibration, StoredMotionEntry, StoredMotionRep, StoredMotionSet, StoredWorkout } from '@/lib/store/localStore'

// ---------------------------------------------------------------------------
// Fassungen und Grenzen
// ---------------------------------------------------------------------------

/**
 * Fassung von Zählung und Verdichtung. Erhöhen, wenn sich am Zähler
 * (Glättung, Schwellen, Zeitmessung in `repCounter.ts`) oder an der
 * Verdichtung hier etwas ändert, das Werte verschiebt. Sätze verschiedener
 * Fassung werden nicht miteinander verglichen.
 */
export const MOTION_ALGO_VERSION = '1.3.0'
// 1.1.0 (R12.19a): Punkte durch das Skelettmodul (`motionPipeline`) vor dem Zähler, Ansicht aus
// mehreren Segmenten, schräg gezählt mit entfallenen Zusatzwerten — andere Zahlen als 1.0.0.
// 1.2.0 (R13.22-S): Zyklus-Ruhe (`cycleStability.ts`): knappe, unruhige Zyklen (Seitenwechsel, Gelenkflackern) zählen
// nicht («nicht bewertbar: Messung unruhig») — weniger Scheinwiederholungen als 1.1.0.
// 1.3.0 (R13.22-T): Teilwiederholungsschutz (`partialRepCheck`): ein Zyklus unter der Hälfte des Medians
// der bisher gezählten Wiederholungen des Satzes zählt nicht (Grund `partialRep`). Sätze mit 1.2.0 und
// früher bleiben les- und anzeigbar, gelten aber als anderes Verfahren: `comparableKey` vergleicht sie
// nicht mit 1.3.0-Sätzen (Zahl und Umfang können sich unterscheiden).

/**
 * Hat die Fassung `algo` den Teilwiederholungsschutz (ab 1.3.0)? Für Anzeigen und Auswertungen, die
 * ältere Sätze als «ohne Schutz gezählt» kennzeichnen. Unbekannte oder unlesbare Fassungen: nein.
 */
export function hasPartialRepGuard(algo: string | null | undefined): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(algo ?? '')
  if (!m) return false
  const [maj, min] = [Number(m[1]), Number(m[2])]
  return maj > 1 || (maj === 1 && min >= 3)
}

/**
 * Posenmodelle, die `lib/pose.ts` laden kann (`PoseModel`), je mit dem Anfang
 * der SHA-256-Prüfsumme ihrer Datei (docs/kamera-zaehler.md). Ein anderes
 * Modell ist eine andere Messung; `tests/motionRecord.spec.ts` prüft die Dateien.
 * Seit R12.5 wählt der Kameramodus zwischen «lite» und «full», darum steht am
 * Satz das tatsächlich geladene Modell.
 */
export const POSE_MODEL_IDS = { lite: 'pose_landmarker_lite/59929e1d', full: 'pose_landmarker_full/4eaa5eb7' } as const
export type PoseModelName = keyof typeof POSE_MODEL_IDS

/** Voreinstellung des Live-Zählers. */
export const POSE_MODEL_LIVE = POSE_MODEL_IDS.lite

/** Kennung für die Bewegungsdaten; null, wenn das Modell unbekannt ist. */
export const poseModelId = (m: string | null | undefined): string | null => (m != null && Object.hasOwn(POSE_MODEL_IDS, m) ? POSE_MODEL_IDS[m as PoseModelName] : null)

/** Höchstens so viele Zeilen je Wiederholung je Satz (die ersten 20 und die letzten 10). */
export const MOTION_REP_DETAIL_MAX = 30
const DETAIL_HEAD = 20
/** Höchstens so viele verdichtete Merkmale und Seitenvergleiche je Satz. */
export const MOTION_FEATURE_MAX = 40
/** Zeilen je Wiederholung behalten nur die jüngsten so vielen Sätze (über alle Trainings). */
export const MOTION_DETAILED_SETS = 20
/**
 * Höchstens so viele Zeichen Bewegungsdaten je Training. Ein Training geht als
 * eine Zeile an den Server (`athlete_series`, höchstens 256 KB je Zeile); die
 * Grenze lässt Platz für das Training selbst und für die Ausdehnung im
 * Datenbankformat.
 */
export const MOTION_WORKOUT_BUDGET_CHARS = 100_000

/** Kalibrierungen: höchstens so viele insgesamt, je Ansicht die jüngsten drei. */
export const CALIBRATION_MAX = 12
export const CALIBRATION_PER_VIEW = 3
/** Höchstens so viele Schlüssel je Tabelle einer Kalibrierung. */
export const CALIBRATION_KEYS_MAX = 60

export type MotionSetSummaryV1 = StoredMotionSet
export type MotionRepV1 = StoredMotionRep

// ---------------------------------------------------------------------------
// Kleine Rechenhelfer
// ---------------------------------------------------------------------------

const round = (v: number, d: number) => {
  const f = 10 ** d
  return Math.round(v * f) / f
}
const r1 = (v: number) => round(v, 1)
const r2 = (v: number) => round(v, 2)
const r3 = (v: number) => round(v, 3)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const fin = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

const meanOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const sdOf = (xs: number[]): number | null => {
  if (xs.length < 2) return null
  const m = meanOf(xs)
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1))
}
const medianOf = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const k = s.length >> 1
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2
}

type Stat = NonNullable<MotionSetSummaryV1['rom']>
function stat(xs: number[], r: (v: number) => number): Stat | null {
  const v = xs.filter(fin)
  if (v.length === 0) return null
  const sd = sdOf(v)
  return { mean: r(meanOf(v)), sd: sd == null ? null : r(sd), min: r(Math.min(...v)), max: r(Math.max(...v)) }
}

/** Variationskoeffizient in Prozent; null unter drei Werten oder um null. */
function cvPct(xs: number[]): number | null {
  const v = xs.filter(fin)
  if (v.length < 3) return null
  const m = meanOf(v)
  const sd = sdOf(v)
  if (sd == null || Math.abs(m) < 1e-9) return null
  return r1((sd / Math.abs(m)) * 100)
}

/** Zeichen, die ein Wert als JSON im Gerätespeicher belegt (UTF-16-Einheiten wie die Speichergrenze). */
export const motionChars = (value: unknown): number => JSON.stringify(value ?? null).length

// ---------------------------------------------------------------------------
// Zählergebnis → Zusammenfassung
// ---------------------------------------------------------------------------

export interface MotionExtras {
  id: string
  /** Satzende, ISO. */
  at: string
  /** Posenmodell (`POSE_MODEL_LIVE`); null, wenn unbekannt. */
  model: string | null
  /** Tempoverlust gegen den Messfehler, wie der Zähler ihn gezeigt hat. */
  loss: CameraVelocityLoss | null
  /** Korrektur von Hand (−/+), die der Mensch am Zähler gemacht hat. */
  adjust: number
  /** Aufstellhilfe erfüllt. */
  setup: boolean
  /** Merkmale je Wiederholung (R12.6), falls berechnet. */
  features?: RepFeatures[] | null
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6

function repRow(rep: Rep, t0: number): MotionRepV1 {
  const timed = rep.timed
  const a = rep.assessment
  const ang: Record<string, [number, number]> = {}
  for (const [id, mm] of Object.entries(rep.angles)) if (mm && fin(mm.min) && fin(mm.max)) ang[id] = [r1(mm.min), r1(mm.max)]
  const ft: Record<string, 0 | 1 | null> = {}
  for (const [id, v] of Object.entries(rep.features)) if (v !== undefined) ft[id] = v == null ? null : v ? 1 : 0
  return {
    i: clamp(rep.index, 0, 999),
    t: r2(clamp(rep.startT - t0, 0, 36000)),
    d: timed && fin(rep.endT - rep.startT) ? r2(clamp(rep.endT - rep.startT, 0, 600)) : null,
    p1: timed && fin(rep.phase1S) ? r2(clamp(rep.phase1S, 0, 600)) : null,
    p2: timed && fin(rep.upS) ? r2(clamp(rep.upS, 0, 600)) : null,
    rom: r1(clamp(rep.romDeg, -1000, 1000)),
    top: r1(clamp(rep.topDeg, -1000, 1000)),
    bot: r1(clamp(rep.bottomDeg, -1000, 1000)),
    ...(Object.keys(ang).length > 0 ? { ang } : {}),
    v: timed && fin(rep.speed) ? r1(clamp(rep.speed, -100000, 100000)) : null,
    q: a ? { f: clamp(Math.round(a.quality.frames), 0, 100000), vis: fin(a.quality.visibility) ? r2(clamp(a.quality.visibility, 0, 1)) : null, view: a.quality.view, vs: r2(clamp(a.quality.viewShare, 0, 1)), ...(a.perspective ? { ps: a.perspective } : {}) } : null,
    ful: a && fin(a.fulfilment) ? r2(clamp(a.fulfilment, 0, 1)) : null,
    ...(Object.keys(ft).length > 0 ? { ft } : {}),
    ...(timed ? {} : { gap: true as const }),
  }
}

/** Zeilen je Wiederholung: alle bis zur Grenze, sonst die ersten 20 und die letzten 10. */
function detailRows(reps: Rep[], t0: number): MotionRepV1[] {
  const pick = reps.length <= MOTION_REP_DETAIL_MAX ? reps : [...reps.slice(0, DETAIL_HEAD), ...reps.slice(reps.length - (MOTION_REP_DETAIL_MAX - DETAIL_HEAD))]
  return pick.map((r) => repRow(r, t0))
}

/**
 * Merkmale (R12.6) je Satz verdichten: je Merkmal und Seite Anzahl, Mittel,
 * Streuung, mittlere (Median-)Unsicherheit und mittlere Qualität.
 */
export function condenseFeatures(list: RepFeatures[] | null | undefined): MotionSetSummaryV1['feat'] {
  const groups = new Map<string, { id: string; unit: string; side?: 'L' | 'R'; v: number[]; u: number[]; q: number[] }>()
  for (const rf of list ?? []) {
    for (const f of rf.features) {
      if (!fin(f.value) || !fin(f.u) || !fin(f.quality)) continue
      const key = `${f.id}|${f.side ?? ''}`
      const g = groups.get(key) ?? { id: f.id.slice(0, 60), unit: f.unit, ...(f.side ? { side: f.side } : {}), v: [], u: [], q: [] }
      g.v.push(f.value)
      g.u.push(Math.abs(f.u))
      g.q.push(clamp(f.quality, 0, 1))
      groups.set(key, g)
    }
  }
  return [...groups.values()]
    .sort((a, b) => (a.id === b.id ? (a.side ?? '').localeCompare(b.side ?? '') : a.id.localeCompare(b.id)))
    .slice(0, MOTION_FEATURE_MAX)
    .map((g) => {
      const sd = sdOf(g.v)
      return { id: g.id, unit: g.unit, ...(g.side ? { side: g.side } : {}), n: Math.min(1000, g.v.length), m: r3(meanOf(g.v)), sd: sd == null ? null : r3(sd), u: r3(medianOf(g.u)), q: r2(meanOf(g.q)) }
    })
}

/**
 * Links gegen rechts je Merkmal, das beide Seiten hat. «beyond» nur, wenn der
 * Unterschied das 95-%-Band der Differenz (Welch) und den Messfehler übersteigt
 * (Vertrag `Observation.beyondError`). Kein Urteil, keine Bewertung.
 */
export function sideDifferences(feat: MotionSetSummaryV1['feat']): MotionSetSummaryV1['lr'] {
  const out: MotionSetSummaryV1['lr'] = []
  const byId = new Map<string, { L?: (typeof feat)[number]; R?: (typeof feat)[number] }>()
  for (const f of feat) if (f.side) byId.set(f.id, { ...byId.get(f.id), [f.side]: f })
  const unc = (f: (typeof feat)[number]) => Math.max(f.u, f.sd != null && f.n >= 2 ? (studentT975(f.n - 1) * f.sd) / Math.sqrt(f.n) : 0)
  for (const [id, { L, R }] of byId) {
    if (!L || !R || L.unit !== R.unit) continue
    const d = R.m - L.m
    // Band der Differenz (Welch), nie unter dem Messfehler beider Seiten. Ohne Streuung die Summe.
    let u = unc(L) + unc(R)
    if (L.sd != null && R.sd != null && L.n >= 2 && R.n >= 2) {
      const [a, b] = [L.sd ** 2 / L.n, R.sd ** 2 / R.n]
      const df = a + b > 0 ? (a + b) ** 2 / (a ** 2 / (L.n - 1) + b ** 2 / (R.n - 1)) : L.n + R.n - 2
      u = Math.max(studentT975At(df) * Math.sqrt(a + b), L.u + R.u)
    }
    out.push({ id, unit: L.unit, l: L.m, r: R.m, d: r3(d), u: r3(u), beyond: Math.abs(d) > u })
  }
  return out.slice(0, MOTION_FEATURE_MAX)
}

/**
 * Zusammenfassung eines Kamerasatzes aus dem Zählergebnis. `extras` bringt,
 * was der Zähler nicht selbst weiß (Kennung, Zeitpunkt, Modell, Korrektur von
 * Hand, Aufstellhilfe, Tempoverlust mit Band, Merkmale).
 */
export function fromCounterSummary(summary: CounterSummary, extras: MotionExtras): MotionSetSummaryV1 {
  const reps = summary.reps
  const t0 = reps.length > 0 ? reps[0].startT : 0
  const timed = reps.filter((r) => r.timed)
  const durations = timed.map((r) => r.endT - r.startT).filter((d) => fin(d) && d >= 0)
  const speeds = timed.map((r) => ({ i: r.index, v: r.speed })).filter((x) => fin(x.v))
  const roms = reps.map((r) => r.romDeg).filter(fin)
  const directed = reps.find((r) => fin(r.eccentricS) && fin(r.concentricS))
  const order: MotionSetSummaryV1['order'] = directed ? (same(directed.eccentricS as number, directed.phase1S) ? 'ecc-con' : 'con-ecc') : null

  // Umfang: erste gegen zweite Hälfte, 95-%-Band aus der Streuung im Satz
  // (wie `compareSections` der Laufanalyse), mindestens drei je Hälfte.
  let romCh: MotionSetSummaryV1['romCh'] = null
  const k = Math.floor(roms.length / 2)
  if (k >= 3) {
    const first = roms.slice(0, k)
    const last = roms.slice(roms.length - k)
    const [a, b] = [(sdOf(first) ?? 0) ** 2 / k, (sdOf(last) ?? 0) ** 2 / k]
    const se = Math.sqrt(a + b)
    // Welch: bei drei je Hälfte ist die Streuung selbst unsicher, 1,96 wäre zu eng.
    const df = se > 0 ? ((a + b) ** 2 * (k - 1)) / (a ** 2 + b ** 2) : 2 * (k - 1)
    const d = meanOf(last) - meanOf(first)
    const band = studentT975At(df) * se
    romCh = { d: r1(d), band: r1(band), beyond: Math.abs(d) > band, k: Math.min(500, k) }
  }

  const assessed = reps.map((r) => r.assessment).filter((a): a is NonNullable<Rep['assessment']> => !!a)
  let qual: MotionSetSummaryV1['qual'] = null
  if (assessed.length > 0) {
    const vis = assessed.map((a) => a.quality.visibility).filter(fin)
    const views = new Map<FrameView, number>()
    for (const a of assessed) views.set(a.quality.view, (views.get(a.quality.view) ?? 0) + 1)
    const view = [...views.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    qual = {
      vis: vis.length ? r2(clamp(meanOf(vis), 0, 1)) : null,
      view,
      vs: r2(clamp(meanOf(assessed.map((a) => a.quality.viewShare)), 0, 1)),
      frames: Math.round(medianOf(assessed.map((a) => a.quality.frames))),
    }
  }

  const feat = condenseFeatures(extras.features)
  const fastest = speeds.length >= 2 ? speeds.reduce((m, x) => (x.v > m.v ? x : m)) : null
  const slowest = speeds.length >= 2 ? speeds.reduce((m, x) => (x.v < m.v ? x : m)) : null
  const loss = extras.loss
  const count = (o: Partial<Record<string, number>>) => {
    const out: Record<string, number> = {}
    for (const [key, n] of Object.entries(o)) if (fin(n) && n > 0) out[key.slice(0, 40)] = Math.min(1000, Math.round(n))
    return out
  }

  return {
    v: 1,
    id: extras.id.slice(0, 60),
    at: extras.at,
    rule: summary.ruleId.slice(0, 60),
    unit: summary.unit,
    algo: MOTION_ALGO_VERSION,
    model: extras.model ? extras.model.slice(0, 60) : null,
    stage: summary.model ? summary.model.stage : null,
    suit: summary.model ? summary.model.suitability : null,
    fps: fin(summary.quality.fps) ? r1(clamp(summary.quality.fps, 0, 1000)) : null,
    noise: fin(summary.quality.noiseDeg) ? r2(clamp(summary.quality.noiseDeg, 0, 1000)) : null,
    counted: Math.min(1000, reps.length),
    adjust: clamp(Math.round(extras.adjust), -1000, 1000),
    setup: extras.setup,
    order,
    n: Math.min(1000, reps.length),
    nt: Math.min(1000, timed.length),
    dur: stat(durations, r2),
    vel: stat(speeds.map((x) => x.v), r1),
    fast: fastest ? clamp(fastest.i, 0, 999) : null,
    slow: slowest ? clamp(slowest.i, 0, 999) : null,
    loss: loss && fin(loss.percent) ? { pct: r1(loss.percent), band: fin(loss.bandPct) ? r1(Math.max(0, loss.bandPct)) : null, noise: loss.withinNoise } : null,
    rom: stat(roms, r1),
    romCh,
    cv: { dur: cvPct(durations), rom: cvPct(roms) },
    qual,
    skip: { rej: count(summary.rejected), una: count(summary.unassessable) },
    lr: sideDifferences(feat),
    feat,
    reps: detailRows(reps, t0),
  }
}

/** Ein Satz ohne Bewegungsdaten (für die Plan-Erledigung: dort stehen sie nicht doppelt). */
export function withoutMotion<T extends { motion?: unknown }>(set: T): Omit<T, 'motion'> {
  if (!('motion' in set)) return set
  const { motion: _motion, ...rest } = set
  return rest
}

// ---------------------------------------------------------------------------
// Grenzen im Gerätespeicher
// ---------------------------------------------------------------------------

/** Satzkennzahlen behalten, Zeilen je Wiederholung entfernen. */
export const compactMotion = (m: MotionSetSummaryV1): MotionSetSummaryV1 => (m.reps.length === 0 ? m : { ...m, reps: [], cmp: true })

/**
 * Bewegungsdaten im Bestand begrenzen:
 * 1. Zeilen je Wiederholung behalten nur die jüngsten {@link MOTION_DETAILED_SETS}
 *    Sätze (nach Satzende); ältere behalten die Satzkennzahlen.
 * 2. Je Training höchstens {@link MOTION_WORKOUT_BUDGET_CHARS} Zeichen (Schutz
 *    der Abgleichszeile, höchstens 256 KB): erst fallen dort alle Zeilen je
 *    Wiederholung, dann die Zusammenfassungen der letzten Sätze. Das greift
 *    gemessen erst ab etwa 150 Kamerasätzen in EINEM Training (ohne Merkmale,
 *    wie der Zähler heute liefert) bzw. etwa 15 mit allen 40 Merkmalen.
 *
 * `updatedAt` bleibt: das Verdichten ist eine Speicherfrage des Geräts, keine
 * Änderung des Trainings (kein erneutes Hochladen). Unveränderte Trainings
 * behalten ihr Objekt, ohne Änderung kommt dieselbe Liste zurück.
 */
export function compactWorkoutsMotion(workouts: StoredWorkout[], opt: { keepDetailed?: number; budget?: number } = {}): StoredWorkout[] {
  const keepDetailed = opt.keepDetailed ?? MOTION_DETAILED_SETS
  const budget = opt.budget ?? MOTION_WORKOUT_BUDGET_CHARS
  const detailed: { w: number; e: number; s: number; at: string; day: string }[] = []
  workouts.forEach((w, wi) =>
    w.exercises.forEach((ex, ei) =>
      ex.sets.forEach((set, si) => {
        if (set.motion && set.motion.reps.length > 0) detailed.push({ w: wi, e: ei, s: si, at: set.motion.at, day: w.day })
      }),
    ),
  )
  detailed.sort((a, b) => (a.at === b.at ? (a.day < b.day ? 1 : a.day > b.day ? -1 : 0) : a.at < b.at ? 1 : -1))
  const drop = new Set(detailed.slice(keepDetailed).map((d) => `${d.w}:${d.e}:${d.s}`))

  let changed = false
  const out = workouts.map((w, wi) => {
    let touched = false
    let exercises = w.exercises.map((ex, ei) => {
      let hit = false
      const sets = ex.sets.map((set, si) => {
        if (!set.motion || !drop.has(`${wi}:${ei}:${si}`)) return set
        hit = true
        return { ...set, motion: compactMotion(set.motion) }
      })
      if (!hit) return ex
      touched = true
      return { ...ex, sets }
    })
    const size = () => exercises.reduce((sum, ex) => sum + ex.sets.reduce((s, set) => s + (set.motion ? motionChars(set.motion) : 0), 0), 0)
    if (size() > budget) {
      touched = true
      exercises = exercises.map((ex) => (ex.sets.some((s) => s.motion && s.motion.reps.length > 0) ? { ...ex, sets: ex.sets.map((s) => (s.motion ? { ...s, motion: compactMotion(s.motion) } : s)) } : ex))
      let used = 0
      exercises = exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => {
          if (!s.motion) return s
          used += motionChars(s.motion)
          return used <= budget ? s : withoutMotion(s)
        }),
      }))
    }
    if (!touched) return w
    changed = true
    return { ...w, exercises }
  })
  return changed ? out : workouts
}

// ---------------------------------------------------------------------------
// Langfristige Auswertung
// ---------------------------------------------------------------------------

/** Ein gespeicherter Kamerasatz mit dem, was am Training steht. */
export interface MotionPoint {
  motion: MotionSetSummaryV1
  workoutId: string
  day: string
  exerciseKey: string
  name: string
  /** Last; null = nicht erfasst (im Trainingslog als 0 gespeichert). */
  weightKg: number | null
  reps: number | null
  kind: 'warmup' | 'drop' | undefined
}

/**
 * Alle Kamerasätze aus dem Trainingslog, ältester zuerst. Doppelte
 * Zusammenfassungen (gleiche Kennung, etwa aus einer Satzkopie) zählen einmal.
 */
export function motionHistory(workouts: StoredWorkout[]): MotionPoint[] {
  const seen = new Set<string>()
  const out: MotionPoint[] = []
  for (const w of workouts) {
    for (const ex of w.exercises) {
      for (const s of ex.sets) {
        if (!s.motion || seen.has(s.motion.id)) continue
        seen.add(s.motion.id)
        out.push({ motion: s.motion, workoutId: w.id, day: w.day, exerciseKey: ex.exerciseKey, name: ex.customName, weightKg: s.weightKg != null && s.weightKg > 0 ? s.weightKg : null, reps: s.reps, kind: s.kind })
      }
    }
  }
  return out.sort((a, b) => (a.motion.at < b.motion.at ? -1 : a.motion.at > b.motion.at ? 1 : 0))
}

/**
 * Vergleichbar ist nur Gleiches: gleiche Regel, gleiche Einheit, gleiche
 * Fassung der Zählung, gleiches Posenmodell — und gleiche Ansicht
 * (`comparableView`; «unklar» oder fehlend: «-»). Winkel und Wege im Bild
 * hängen von der Ansicht ab; ohne sie hieß ein schräg gefilmter Satz in der
 * Reihe seitlicher Sätze «niedriger» (R12.18). Der Feedback-Verlauf
 * (`toPastSets`) vergleicht ebenso nur gleiche Ansicht.
 */
export const comparableKey = (m: MotionSetSummaryV1): string => `${m.rule}|${m.unit}|${m.algo}|${m.model ?? '-'}|${comparableView(m.qual?.view) ?? '-'}`

export type MotionMetric = 'rom' | 'duration' | 'velocity' | 'cvDuration' | 'cvRom'

/** Wert eines Satzes für eine Kennzahl und sein 95-%-Band (Mittel über die Wiederholungen); null = nicht gemessen. */
export function metricOf(m: MotionSetSummaryV1, metric: MotionMetric): { value: number; band: number | null; n: number } | null {
  const fromStat = (s: Stat | null, n: number) => (s && fin(s.mean) ? { value: s.mean, band: s.sd != null && n >= 2 ? (studentT975(n - 1) * s.sd) / Math.sqrt(n) : null, n } : null)
  switch (metric) {
    case 'rom':
      return fromStat(m.rom, m.n)
    case 'duration':
      return fromStat(m.dur, m.nt)
    case 'velocity':
      return fromStat(m.vel, m.nt)
    case 'cvDuration':
      return fin(m.cv.dur) ? { value: m.cv.dur, band: null, n: m.nt } : null
    case 'cvRom':
      return fin(m.cv.rom) ? { value: m.cv.rom, band: null, n: m.n } : null
  }
}

/** Richtungsneutral: «höher»/«niedriger» nur über dem Messfehler. */
export type MotionDirection = 'higher' | 'lower' | 'within_noise' | 'unknown_error'

export interface MotionChange {
  /** Veränderung in Prozent; null ohne Vergleichswert. */
  changePct: number | null
  /** Typische Abweichung eines Satzes in Prozent, aus den früheren Sätzen; null unter vier. */
  typicalErrorPct: number | null
  /** Ab dieser Veränderung (%) gilt sie als über dem Messfehler. */
  detectablePct: number | null
  direction: MotionDirection
}

const directionOf = (verdict: 'better' | 'worse' | 'within_noise' | 'unknown_error'): MotionDirection => (verdict === 'better' ? 'higher' : verdict === 'worse' ? 'lower' : verdict)

const pct = (from: number, to: number): number | null => (Math.abs(from) < 1e-9 ? null : ((to - from) / Math.abs(from)) * 100)

export interface MotionSeriesFilter {
  /** Nur Sätze mit dieser Last (kg); 0 oder null an einem Satz heißt «nicht erfasst» und fällt heraus. */
  weightKg?: number
  /** Abweichung der Last, die noch als gleich gilt (kg, Vorgabe 0). */
  toleranceKg?: number
  /** Zeitraum (Tage `YYYY-MM-DD`, beide eingeschlossen). */
  from?: string
  to?: string
  /** Aufwärmsätze mitnehmen (Vorgabe: nein). */
  warmup?: boolean
}

function select(points: MotionPoint[], key: string, metric: MotionMetric, f: MotionSeriesFilter = {}) {
  const tol = f.toleranceKg ?? 0
  return points
    .filter((p) => comparableKey(p.motion) === key)
    .filter((p) => f.warmup || p.kind !== 'warmup')
    .filter((p) => f.weightKg == null || (p.weightKg != null && Math.abs(p.weightKg - f.weightKg) <= tol + 1e-9))
    .filter((p) => (f.from == null || p.day >= f.from) && (f.to == null || p.day <= f.to))
    .map((p) => ({ point: p, m: metricOf(p.motion, metric) }))
    .filter((x): x is { point: MotionPoint; m: NonNullable<ReturnType<typeof metricOf>> } => x.m != null)
}

export interface MotionTrend extends MotionChange {
  key: string
  metric: MotionMetric
  /** Vergleichbare Sätze mit Wert. */
  n: number
  latest: { at: string; day: string; value: number; band: number | null; reps: number } | null
  previous: { at: string; day: string; value: number } | null
  values: { at: string; day: string; value: number }[]
}

/**
 * Verlauf einer Kennzahl je Regel (über vergleichbare Sätze): jüngster Satz
 * gegen den letzten eines früheren Tages, eingeordnet gegen die Streuung von
 * Tag zu Tag (`judgeSeries`). Je Tag zählt der letzte Satz: Sätze eines Tages
 * liegen näher beieinander, als Tage es tun. Unter fünf Tagen «Messfehler unbekannt». Mit Filter: gleiche Last, Zeitraum.
 */
export function motionTrend(points: MotionPoint[], key: string, metric: MotionMetric, filter: MotionSeriesFilter = {}): MotionTrend {
  const xs = select(points, key, metric, filter)
  const values = xs.map((x) => ({ at: x.point.motion.at, day: x.point.day, value: x.m.value }))
  const last = xs.at(-1)
  const daily = lastPerDay(values, (v) => v.day)
  const prev = daily.at(-2)
  const judged = judgeSeries(daily.map((v) => v.value))
  return {
    key,
    metric,
    n: xs.length,
    latest: last ? { at: last.point.motion.at, day: last.point.day, value: last.m.value, band: last.m.band == null ? null : r2(last.m.band), reps: last.m.n } : null,
    previous: prev ?? null,
    values,
    changePct: judged.changePercent,
    typicalErrorPct: judged.typicalErrorPercent,
    detectablePct: judged.detectablePercent,
    direction: directionOf(judged.verdict),
  }
}

/** Vergleich bei gleicher Last: der Verlauf nur über Sätze mit dieser Last. */
export const compareAtLoad = (points: MotionPoint[], key: string, metric: MotionMetric, weightKg: number, toleranceKg = 0): MotionTrend =>
  motionTrend(points, key, metric, { weightKg, toleranceKg })

export interface PhaseSide {
  from: string
  to: string
  n: number
  mean: number | null
}

export interface PhaseComparison extends MotionChange {
  key: string
  metric: MotionMetric
  a: PhaseSide
  b: PhaseSide
}

/**
 * Zwei Zeiträume vergleichen (z. B. vier Wochen gegen die vier davor, zwei
 * Trainingsblöcke): Mittel gegen Mittel. Die Streuung kommt aus den Sätzen
 * vor dem späteren Zeitraum, die Schwelle mit √(1/nA + 1/nB) aus
 * `detectionLimit` — mit nA = nB = 1 ist es genau der Einzelvergleich.
 */
export function comparePhases(points: MotionPoint[], key: string, metric: MotionMetric, a: { from: string; to: string }, b: { from: string; to: string }, filter: Omit<MotionSeriesFilter, 'from' | 'to'> = {}): PhaseComparison {
  const daily = (f: MotionSeriesFilter) => lastPerDay(select(points, key, metric, f), (x) => x.point.day)
  const all = daily(filter)
  const inA = daily({ ...filter, ...a })
  const inB = daily({ ...filter, ...b })
  const meanA = inA.length ? meanOf(inA.map((x) => x.m.value)) : null
  const meanB = inB.length ? meanOf(inB.map((x) => x.m.value)) : null
  const later = a.from > b.from ? a : b
  const scatter = ownScatter(all.filter((x) => x.point.day < later.from).map((x) => x.m.value))
  const change = meanA != null && meanB != null ? pct(meanA, meanB) : null
  const limit = change == null ? null : detectionLimit(scatter, inA.length, null, inB.length)
  const detectable = limit == null ? null : (limit / Math.abs(meanA!)) * 100
  return {
    key,
    metric,
    a: { ...a, n: inA.length, mean: meanA == null ? null : r2(meanA) },
    b: { ...b, n: inB.length, mean: meanB == null ? null : r2(meanB) },
    changePct: change == null ? null : r1(change),
    typicalErrorPct: scatter && meanA ? r2((scatter.sd / Math.abs(meanA)) * 100) : null,
    detectablePct: detectable == null ? null : r1(detectable),
    direction: change == null || detectable == null ? 'unknown_error' : Math.abs(change) <= detectable ? 'within_noise' : change > 0 ? 'higher' : 'lower',
  }
}

export interface MotionRuleOverview {
  key: string
  rule: string
  unit: 'deg' | 'percent'
  /** Übung des jüngsten Satzes (Kennung im Trainingslog, eigener Name). */
  exerciseKey: string
  name: string
  /** Vergleichbare Sätze insgesamt. */
  n: number
  latestAt: string
  rom: MotionTrend
  duration: MotionTrend
  cvDuration: MotionTrend
}

/**
 * Überblick je Regel für die Ansicht: Umfang, Tempo (Dauer je Wiederholung)
 * und Gleichmäßigkeit (Variationskoeffizient der Dauer), jeweils jüngster Satz
 * mit Band und n, Veränderung nur gegen den Messfehler. Verglichen wird nur
 * innerhalb derselben Fassung, desselben Modells und derselben Ansicht (der
 * jüngsten).
 */
export function motionOverview(workouts: StoredWorkout[]): MotionRuleOverview[] {
  const points = motionHistory(workouts)
  const latestByRule = new Map<string, MotionPoint>()
  for (const p of points) latestByRule.set(p.motion.rule, p)
  return [...latestByRule.values()]
    .sort((a, b) => (a.motion.at < b.motion.at ? 1 : -1))
    .map((p) => {
      const key = comparableKey(p.motion)
      return {
        key,
        rule: p.motion.rule,
        unit: p.motion.unit,
        exerciseKey: p.exerciseKey,
        name: p.name,
        n: points.filter((q) => comparableKey(q.motion) === key).length,
        latestAt: p.motion.at,
        rom: motionTrend(points, key, 'rom'),
        duration: motionTrend(points, key, 'duration'),
        cvDuration: motionTrend(points, key, 'cvDuration'),
      }
    })
}

// ---------------------------------------------------------------------------
// Frühere Sätze für das Feedback nach dem Satz (R12.8)
// ---------------------------------------------------------------------------

/** Höchstens so viele frühere Sätze gehen in den Vergleich (neueste zuerst). */
export const PAST_SETS_MAX = 12

export interface PastSetOptions {
  /** Nur Sätze vor diesem Zeitpunkt (ISO); Vorgabe: alle. */
  before?: string
  /** Höchstzahl; Vorgabe {@link PAST_SETS_MAX}. */
  limit?: number
  /**
   * Nur Sätze derselben Messung: Zählfassung und Posenmodell. Vorgabe: die
   * des Live-Zählers ({@link MOTION_ALGO_VERSION}, {@link POSE_MODEL_LIVE}),
   * denn der laufende Satz ist immer mit ihnen gemessen.
   */
  algo?: string
  model?: string | null
}

/**
 * Ansicht eines Satzes für den Vergleich mit früheren Sätzen: seitlich, von
 * vorn oder schräg (R12.2b); «unklar» oder fehlend ergibt keine Ansicht.
 */
export const comparableView = (v: FrameView | null | undefined): BiomechView | undefined => (v === 'side' || v === 'front' || v === 'oblique' ? v : undefined)

/**
 * Gespeicherte Kamerasätze → `PastSet[]` für `compareWithHistory`
 * (`domain/feedback/history.ts`): gleiche Regel, neueste zuerst, begrenzt.
 *
 * Je Wiederholung so wie der laufende Satz gerechnet wird
 * (`currentSetMeans`): nur Wiederholungen mit Mindestqualität
 * (`MIN_OBSERVATION_QUALITY` auf der gespeicherten, auf 0,01 gerundeten
 * Sichtbarkeit); Dauer = erste + zweite Phase und Tempo nur mit belastbarer
 * Zeit, sonst null. Sätze ohne Zeilen je Wiederholung (verdichtet, `cmp`)
 * tragen keine Wiederholungen und fallen heraus — erfunden wird nichts.
 * Doppelte Kennungen zählen einmal.
 */
export function toPastSets(sets: readonly MotionSetSummaryV1[], ruleId: string, opt: PastSetOptions = {}): PastSet[] {
  const algo = opt.algo ?? MOTION_ALGO_VERSION
  const model = opt.model === undefined ? POSE_MODEL_LIVE : opt.model
  const limit = Math.max(0, opt.limit ?? PAST_SETS_MAX)
  const seen = new Set<string>()
  const out: PastSet[] = []
  for (const m of sets) {
    if (m.rule !== ruleId || m.algo !== algo || m.model !== model || seen.has(m.id)) continue
    if (opt.before != null && !(m.at < opt.before)) continue
    seen.add(m.id)
    const reps = m.reps
      .filter((r) => r.q != null && r.q.vis != null && r.q.vis >= MIN_OBSERVATION_QUALITY)
      .map((r) => ({ durationS: r.p1 != null && r.p2 != null ? r2(r.p1 + r.p2) : null, rom: fin(r.rom) ? r.rom : null, speed: r.v }))
    if (reps.length === 0) continue
    const view = comparableView(m.qual?.view)
    out.push({ date: m.at, ruleId: m.rule, unit: m.unit, ...(view ? { view } : {}), reps })
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, limit)
}

/** Dasselbe aus dem Trainingslog; Aufwärmsätze zählen nicht (wie im Verlauf). */
export const pastSetsFromWorkouts = (workouts: StoredWorkout[], ruleId: string, opt: PastSetOptions = {}): PastSet[] =>
  toPastSets(
    motionHistory(workouts)
      .filter((p) => p.kind !== 'warmup')
      .map((p) => p.motion),
    ruleId,
    opt,
  )

/** So viele Aufnahmen je Athlet zeigt und führt die App. */
export const MOTION_ENTRIES_MAX = 200

/** Neue Aufnahme: gleiche Kennung ersetzt, jüngste zuerst, höchstens {@link MOTION_ENTRIES_MAX} — Zusammengeführtes fällt nicht heraus ({@link keepWithin}). */
export function keepMotionEntries(list: readonly StoredMotionEntry[], next: StoredMotionEntry): StoredMotionEntry[] {
  const all = [next, ...list.filter((m) => m.id !== next.id)].sort((x, y) => (x.measuredAt < y.measuredAt ? 1 : -1))
  return keepWithin(all, list.length, MOTION_ENTRIES_MAX)
}

// ---------------------------------------------------------------------------
// Kalibrierung (R12.7)
// ---------------------------------------------------------------------------

/**
 * Neue Kalibrierung aufnehmen: gleiche Kennung ersetzt, je Ansicht bleiben die
 * jüngsten {@link CALIBRATION_PER_VIEW}, insgesamt höchstens
 * {@link CALIBRATION_MAX}; jüngste zuerst. Hat der Abgleich mehr
 * zusammengeführt, fällt davon keine heraus.
 */
export function keepCalibrations(list: StoredCalibration[], next: CalibrationRecordV1): StoredCalibration[] {
  const all = [next as StoredCalibration, ...list.filter((c) => c.id !== next.id)].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
  const merged = (view: string) => list.filter((c) => c.view === view).length > CALIBRATION_PER_VIEW
  const perView = new Map<string, number>()
  const out: StoredCalibration[] = []
  for (const c of all) {
    const n = perView.get(c.view) ?? 0
    if (n >= CALIBRATION_PER_VIEW && !merged(c.view)) continue
    perView.set(c.view, n + 1)
    out.push(c)
  }
  // Ohne Zusammengeführtes sind es je Ansicht höchstens drei, also nie mehr als CALIBRATION_MAX.
  return out.slice(0, CALIBRATION_MAX * MERGE_ROOM)
}

/**
 * Jüngste Kalibrierung für eine Ansicht; null ohne. Nur Datensätze der
 * aktuellen Fassung ({@link CALIBRATION_ALGO}, R12.19f): ältere sind mit einem
 * anderen Rechenweg entstanden und gelten als veraltet — sie bleiben im
 * Bestand (nichts wird gelöscht), werden aber nicht mehr angewandt.
 */
export function latestCalibration(list: readonly StoredCalibration[], view: BiomechView, algo: string = CALIBRATION_ALGO): StoredCalibration | null {
  let best: StoredCalibration | null = null
  for (const c of list) if (c.view === view && c.algo === algo && (!best || c.createdAt > best.createdAt)) best = c
  return best
}

// ---------------------------------------------------------------------------
// Erweiterte Zusammenfassungen von Lauf- und Hantelanalyse (Schema 49)
// ---------------------------------------------------------------------------

type BarPathEntryT = Extract<StoredMotionEntry, { kind: 'bar_path' }>
type GaitEntryT = Extract<StoredMotionEntry, { kind: 'gait' }>

/**
 * Hantelanalyse: je Wiederholung eine Zeile mit Grund, wenn die
 * Geschwindigkeit fehlt; Phasen, Geschwindigkeitsminimum (Lage, Einbruch),
 * seitliche Abweichung in % des Wegs; Last und Entwicklungsstufe. m/s nur mit
 * `withAbsolute`. Die Felder von Schema 48 bleiben, wie `barPathEntry` sie setzt.
 */
export function withBarPathDetail(entry: BarPathEntryT, result: BarPathResult, ctx: { loadKg: number | null; stage: number; withAbsolute: boolean }): BarPathEntryT {
  const num = (v: number | null | undefined, lo: number, hi: number, r: (x: number) => number) => (fin(v) ? r(clamp(v, lo, hi)) : null)
  const repDetail = result.reps.slice(0, 100).map((rep) => {
    const ok = rep.velocityOk !== false && rep.omit == null
    return {
      i: clamp(rep.index, 0, 999),
      omit: rep.omit ?? null,
      rel: ok ? num(rep.relativePct, 0, 1000, r1) : null,
      mv: ok && ctx.withAbsolute ? num(rep.meanVelocity, 0, 20, r2) : null,
      ecc: num(rep.eccentricS, 0, 60, r2),
      pause: num(rep.bottomPauseS, 0, 60, r2),
      con: num(rep.concentricS, 0, 60, r2),
      dur: num(rep.repDurationS, 0, 120, r2),
      dip: ok && rep.velocityDip && fin(rep.velocityDip.relPos) && fin(rep.velocityDip.dropPct) ? { pos: r2(clamp(rep.velocityDip.relPos, 0, 1)), drop: r1(clamp(rep.velocityDip.dropPct, 0, 100)) } : null,
      lat: num(rep.lateralRelPct, 0, 1000, r1),
    }
  })
  const loadKg = ctx.loadKg != null && fin(ctx.loadKg) && ctx.loadKg > 0 && ctx.loadKg <= 1000 ? r1(ctx.loadKg) : null
  return { ...entry, barPath: { ...entry.barPath, repDetail, loadKg, stage: clamp(Math.round(ctx.stage), 0, 6) } }
}

/**
 * Laufanalyse: Perspektive, Umgebung, wirksame Bildrate, je Kennzahl Wert mit
 * Band und n oder Grund, Seitenunterschied der Schrittzeit, Hälften. Keine
 * Winkelkurven. Die Felder von Schema 48 bleiben, wie `gaitEntry` sie setzt.
 */
export function withGaitProfile(entry: GaitEntryT, profile: GaitProfile, setting: 'treadmill' | 'outdoor' | null): GaitEntryT {
  const val = (v: number) => (Math.abs(v) >= 100 ? r1(v) : r2(v))
  const metrics = Object.entries(profile.metrics)
    .slice(0, 30)
    .map(([id, m]) =>
      m.shown && fin(m.value) && fin(m.band)
        ? { id: id.slice(0, 30), unit: m.unit, value: val(m.value), band: val(Math.max(0, m.band)), n: Math.min(100000, Math.max(0, Math.round(m.n))), ...(m.belowFloor ? { floor: true as const } : {}), reason: null }
        : { id: id.slice(0, 30), unit: m.unit, value: null, band: null, n: null, reason: m.shown ? 'no_band' : m.reason.slice(0, 30) },
    )
  const s = profile.sides
  const sides = s && fin(s.afterMs.L) && fin(s.afterMs.R) && fin(s.asymPct) && fin(s.bandPct) ? { lMs: r1(s.afterMs.L), rMs: r1(s.afterMs.R), asymPct: r1(s.asymPct), bandPct: r1(Math.max(0, s.bandPct)), beyond: s.beyondError } : null
  const sections = profile.sections
    .filter((x) => fin(x.first.mean) && fin(x.second.mean) && fin(x.diff) && fin(x.threshold))
    .slice(0, 10)
    .map((x) => ({ metric: x.metric, unit: x.unit, first: { mean: val(x.first.mean), n: x.first.n }, second: { mean: val(x.second.mean), n: x.second.n }, diff: val(x.diff), threshold: val(Math.max(0, x.threshold)), beyond: x.beyondError }))
  return { ...entry, gait: { ...entry.gait, pro: { view: profile.view, setting, fps: fin(profile.fps) ? r1(clamp(profile.fps, 0, 2000)) : 0, metrics, sides, sections } } }
}
