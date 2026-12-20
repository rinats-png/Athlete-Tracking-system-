/**
 * R13.20-K · Kern der Prüfstand-Varianten (Seitenauswahl, Punktplausibilität,
 * Grenzwerte). Wird mit esbuild gebündelt (`bruecke.mjs`) und benutzt den
 * ECHTEN App-Code aus `src/domain` — kein Nachbau der Zähllogik:
 *
 *   Bild für Bild: appLandmarks → [Punktvariante] → Seitenwahl → stepStream → stepReps
 *   Satzende:      flushStream → stepReps → settleReps → counterSummary
 *
 * Ohne Variante (`seite: 'fest'`, keine Punktvariante, kein Modellpatch)
 * läuft unverändert `stepCounter`/`finishCounter` der App — mit einer
 * Ausnahme: Der Teilwiederholungsschutz der App (R13.22-T) ist hier aus
 * (`Optionen.partialShare`, Standard `null`), weil die Varianten ihn selbst
 * als Nachentscheid (`romRel`) anwenden; ein Prüffall belegt, dass beides
 * dieselben Zählungen ergibt. Mit einer anderen
 * Seitenwahl ersetzt dieser Kern NUR die Wahl der Seite (`boundAngle` in
 * `stepCounter`); die übrige Verkettung ist dieselbe wie in `stepCounter`
 * (Prüffall: mit `boundAngle` eingesetzt bitgleich zur App).
 *
 * Grenzwertvarianten ändern ein Bewegungsmodell nur für die Dauer eines
 * Laufs (`MOTION_MODELS` im Bündel, danach zurückgesetzt). `src` bleibt
 * unverändert; ein Vorschlag für die App steht in docs/r13/r13-20-erkennung.md.
 */
import { ANGLES, anglePoints, POSE_INDEX, CAMERA_EXERCISES, type AngleId, type BodyPoint, type CameraExercise } from '../../../src/data/cameraExercises'
import {
  appLandmarks,
  bestAngle,
  boundAngle,
  counterSummary,
  estimateView,
  finishCounter,
  jointAngle,
  requiredPoints,
  settleReps,
  startCounter,
  stepCounter,
  stepReps,
  MAX_TIMED_GAP_S,
  SIDE_SWITCH_S,
  SIDE_SWITCH_VIS,
  type CounterState,
  type FrameContext,
  type Landmark,
  type Rep,
  type SideBinding,
  type SkippedCycle,
} from '../../../src/domain/repCounter'
import { DEFAULT_STREAM, flushStream, startStream, stepStream } from '../../../src/domain/smoothing'
import { MOTION_MODELS } from '../../../src/domain/motionModels/models'
import { frameSignals } from '../../../src/domain/motionModels/signals'
import type { MotionModel, MotionRequirement, RequirementId } from '../../../src/domain/motionModels/types'

export { appLandmarks, bestAngle, estimateView, jointAngle, requiredPoints, frameSignals, MOTION_MODELS, POSE_INDEX }
export { vergleicheZaehlung } from '../../../src/domain/motionValidation'
export { uncertainBand, UNCERTAIN_VISIBILITY, MIN_MEAN_VISIBILITY } from '../../../src/domain/motionModels/evaluate'

export interface Bild {
  t: number
  punkte: Landmark[] | null
}

// --- Seitenwahl ---------------------------------------------------------------------------------

/**
 * Varianten der Seitenwahl für den Zählwinkel (Punkt 2):
 * - fest        App (R12.2b): gebunden, Wechsel bei ≥ 0,2 besserer Sichtbarkeit über 0,5 s
 * - sichtbarer  je Bild die sichtbarere Seite (Stand vor R12.2b, `bestAngle`)
 * - mittel      gebunden nach mittlerer Sichtbarkeit ALLER Punkte der Regel (gleitend), Wechsel wie «fest»
 * - stabil      gebunden, geglättete Sichtbarkeit, Wechsel nur in der Ausgangsstellung und nur bei
 *               ähnlichem Winkel beider Seiten; fehlt die gebundene Seite, die andere mit Versatzausgleich
 * - gewichtet   gewichtetes Mittel beider Seiten (Gewicht Sichtbarkeit²) mit Versatzausgleich
 */
export type SeitenVariante = 'fest' | 'sichtbarer' | 'mittel' | 'stabil' | 'gewichtet'

/** Parameter der Seitenwahl (Standard = vor jeder Abstimmung gesetzt; LOSO kann sie wählen). */
export interface SeitenParameter {
  /** Zeitkonstante der geglätteten Sichtbarkeit (s). */
  tauS: number
  /** Mindestvorsprung der anderen Seite (Sichtbarkeit). */
  vorsprung: number
  /** Mindestdauer des Vorsprungs (s). */
  dauerS: number
  /** Größter Winkelunterschied beider Seiten, bei dem «stabil» wechseln darf (Grad). */
  wechselGrad: number
  /** «gewichtet»: größter Unterschied, bis zu dem gemittelt wird (Grad); darüber die sichtbarere Seite. */
  mittelGrad: number
}

export const SEITEN_STANDARD: SeitenParameter = { tauS: 0.3, vorsprung: SIDE_SWITCH_VIS, dauerS: SIDE_SWITCH_S, wechselGrad: 10, mittelGrad: 30 }

interface SeitenZustand {
  bind: SideBinding | null
  /** Geglättete Sichtbarkeit je Seite. */
  vis: [number | null, number | null]
  lastT: number | null
  /** Geglätteter Unterschied Winkel links − rechts (Versatz), wenn beide messbar. */
  versatz: number | null
  wechsel: number
}

const neuerSeitenZustand = (): SeitenZustand => ({ bind: null, vis: [null, null], lastT: null, versatz: null, wechsel: 0 })

const SEITE_VON = (() => {
  const m = new Map<number, 0 | 1>()
  for (const p of Object.keys(POSE_INDEX) as BodyPoint[]) {
    const [l, r] = POSE_INDEX[p]
    if (l !== r) {
      m.set(l, 0)
      m.set(r, 1)
    }
  }
  return m
})()

/** Zählgröße auf genau einer Seite (die andere ausgeblendet) und die schlechteste Sichtbarkeit ihrer Punkte. */
function aufSeite(id: AngleId, lm: Landmark[], side: 0 | 1, aspect: number): { angle: number; vis: number } | null {
  const masked = lm.map((p, i) => (SEITE_VON.get(i) === (side === 0 ? 1 : 0) ? { ...p, visibility: 0 } : p))
  const r = bestAngle(id, masked, aspect)
  if (!r) return null
  const pts = anglePoints(ANGLES[id]).map((p) => lm[POSE_INDEX[p][side]])
  return { angle: r.angle, vis: Math.min(...pts.map((p) => p?.visibility ?? 1)) }
}

/** Mittlere Sichtbarkeit der Punkte einer Regel auf einer Seite. */
function mittlereSichtbarkeit(punkte: BodyPoint[], lm: Landmark[], side: 0 | 1): number {
  const v = punkte.filter((p) => POSE_INDEX[p][0] !== POSE_INDEX[p][1]).map((p) => lm[POSE_INDEX[p][side]]?.visibility ?? 0)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0
}

const glatt = (alt: number | null, neu: number, dt: number, tau: number) => (alt == null ? neu : alt + (neu - alt) * (1 - Math.exp(-Math.max(0, dt) / Math.max(1e-3, tau))))

/**
 * Seitenwahl je Bild. `phase` ist die Phase des Zählwerks (verzögert um die
 * Glättung); «stabil» wechselt nur in der Ausgangsstellung.
 */
function waehleSeite(v: SeitenVariante, p: SeitenParameter, rule: CameraExercise, lm: Landmark[] | null, aspect: number, z: SeitenZustand, t: number, phase: string): { best: { angle: number; side: 0 | 1 } | null; z: SeitenZustand } {
  const spec = ANGLES[rule.count]
  const eigeneWahl = spec.kind === 'spread' || (spec.kind === 'height' && spec.pick === 'higher')
  if (v === 'fest' || eigeneWahl) {
    const r = boundAngle(rule.count, lm, aspect, z.bind, t)
    const wechsel = z.bind && r.bind && r.bind.side !== z.bind.side ? 1 : 0
    return { best: r.best, z: { ...z, bind: r.bind, wechsel: z.wechsel + wechsel } }
  }
  if (!lm) return { best: null, z: { ...z, lastT: t } }
  if (v === 'sichtbarer') {
    const b = bestAngle(rule.count, lm, aspect)
    const wechsel = z.bind && b && b.side !== z.bind.side ? 1 : 0
    return { best: b, z: { ...z, bind: b ? { side: b.side, since: null } : z.bind, wechsel: z.wechsel + wechsel } }
  }
  const r = [aufSeite(rule.count, lm, 0, aspect), aufSeite(rule.count, lm, 1, aspect)] as const
  const dt = z.lastT == null ? 0 : t - z.lastT
  // Sichtbarkeit je Seite: «mittel» über alle Punkte der Regel, sonst die der Zählpunkte.
  const roh: [number, number] = v === 'mittel' ? [mittlereSichtbarkeit(requiredPoints(rule), lm, 0), mittlereSichtbarkeit(requiredPoints(rule), lm, 1)] : [r[0]?.vis ?? 0, r[1]?.vis ?? 0]
  const vis: [number, number] = [glatt(z.vis[0], roh[0], dt, p.tauS), glatt(z.vis[1], roh[1], dt, p.tauS)]
  let versatz = z.versatz
  if (r[0] && r[1]) versatz = glatt(versatz, r[0].angle - r[1].angle, dt, 1)
  let zz: SeitenZustand = { ...z, vis, lastT: t, versatz }

  if (v === 'gewichtet') {
    let best: { angle: number; side: 0 | 1 } | null = null
    const side: 0 | 1 = vis[0] >= vis[1] ? 0 : 1
    if (r[0] && r[1]) {
      const w0 = r[0].vis ** 2
      const w1 = r[1].vis ** 2
      // Beide ähnlich: gewichtetes Mittel; weit auseinander (eine Seite falsch): die sichtbarere.
      best = Math.abs(r[0].angle - r[1].angle) <= p.mittelGrad && w0 + w1 > 0 ? { angle: (w0 * r[0].angle + w1 * r[1].angle) / (w0 + w1), side } : { angle: (r[side] as { angle: number }).angle, side }
    } else if (r[0] || r[1]) {
      // Nur eine Seite messbar: auf das Mittel beider Seiten verschoben (halber Versatz), damit kein Sprung entsteht.
      const s: 0 | 1 = r[0] ? 0 : 1
      const a = (r[s] as { angle: number }).angle
      const halb = versatz == null || Math.abs(versatz) > p.mittelGrad ? 0 : versatz / 2
      best = { angle: s === 0 ? a - halb : a + halb, side: s }
    }
    const wechsel = z.bind && best && best.side !== z.bind.side ? 1 : 0
    return { best, z: { ...zz, bind: best ? { side: best.side, since: null } : z.bind, wechsel: z.wechsel + wechsel } }
  }

  // «mittel» und «stabil»: gebunden.
  if (!zz.bind) {
    const side: 0 | 1 | null = r[0] && (!r[1] || vis[0] >= vis[1]) ? 0 : r[1] ? 1 : null
    if (side == null) return { best: null, z: zz }
    return { best: { angle: (r[side] as { angle: number }).angle, side }, z: { ...zz, bind: { side, since: null } } }
  }
  const mine = r[zz.bind.side]
  const anderSeite: 0 | 1 = zz.bind.side === 0 ? 1 : 0
  const other = r[anderSeite]
  const besser = other != null && (mine == null || vis[anderSeite] >= vis[zz.bind.side] + p.vorsprung)
  const darf = v === 'mittel' || (phase === 'top' && (mine == null || other == null || Math.abs(mine.angle - other.angle) <= p.wechselGrad))
  if (besser) {
    const since = zz.bind.since ?? t
    if (t - since >= p.dauerS && darf) {
      zz = { ...zz, bind: { side: anderSeite, since: null }, wechsel: zz.wechsel + 1 }
      return { best: { angle: (other as { angle: number }).angle, side: anderSeite }, z: zz }
    }
    zz = { ...zz, bind: { side: zz.bind.side, since } }
  } else zz = { ...zz, bind: { side: zz.bind.side, since: null } }
  if (mine) return { best: { angle: mine.angle, side: zz.bind!.side }, z: zz }
  if (!other) return { best: null, z: zz }
  // Gebundene Seite fehlt in diesem Bild: «mittel» wie die App (andere Seite), «stabil» mit Versatzausgleich.
  if (v === 'mittel' || zz.versatz == null) return { best: { angle: other.angle, side: anderSeite }, z: zz }
  const korr = zz.bind!.side === 0 ? other.angle + zz.versatz : other.angle - zz.versatz
  return { best: { angle: korr, side: anderSeite }, z: zz }
}

// --- Punktplausibilität (gelenkweise) -----------------------------------------------------------

/**
 * Gelenkweise Auswahl mit anatomischer Plausibilität (Punkt 2, letzte
 * Variante). Die Sichtbarkeit der Erkennung ist ein unsicherer Ersatz für
 * «Punkt stimmt»; hier entscheidet zusätzlich die Anatomie:
 * - Segmentlängen (Oberschenkel, Unterschenkel, Rumpf, Ober-/Unterarm) je
 *   Seite gegen ihren gleitenden Median aus sicheren Bildern;
 * - Sprung des Punkts gegen das letzte angenommene Bild (in Rumpflängen je
 *   1/30 s);
 * - Kniewinkel nicht spitzer als `minKnieGrad`.
 * Ein unsicherer Punkt (Sichtbarkeit zwischen `unten` und 0,5), der alle
 * Prüfungen besteht, gilt als erkannt (Sichtbarkeit 0,5); ein sicherer
 * Punkt, der grob verletzt, gilt als nicht erkannt (0). Sonst unverändert.
 */
export interface PunktParameter {
  unten: number
  sicher: number
  laengeTol: number
  laengeGrob: number
  sprung: number
  minKnieGrad: number
  /** Mindestzahl sicherer Bilder, bevor Segmentlängen gelten. */
  minProben: number
}

export const PUNKT_STANDARD: PunktParameter = { unten: 0.2, sicher: 0.8, laengeTol: 0.3, laengeGrob: 0.6, sprung: 0.25, minKnieGrad: 25, minProben: 8 }

const SEGMENTE: [BodyPoint, BodyPoint][] = [
  ['shoulder', 'hip'],
  ['hip', 'knee'],
  ['knee', 'ankle'],
  ['shoulder', 'elbow'],
  ['elbow', 'wrist'],
]
const GELENKE: BodyPoint[] = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']

interface PunktZustand {
  laengen: Record<string, number[]>
  letzte: Record<string, { x: number; y: number; t: number } | null>
  angehoben: number
  abgesenkt: number
  bilder: number
}

const neuerPunktZustand = (): PunktZustand => ({ laengen: {}, letzte: {}, angehoben: 0, abgesenkt: 0, bilder: 0 })

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function plausibel(lm: Landmark[] | null, aspect: number, p: PunktParameter, z: PunktZustand, t: number): Landmark[] | null {
  if (!lm) return lm
  const out = lm.map((q) => ({ ...q }))
  const d = (a: Landmark, b: Landmark) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  z.bilder++
  // Rumpflänge als Maßstab (sichere Punkte, beide Seiten gemittelt).
  const rumpf = (() => {
    const v: number[] = []
    for (const s of [0, 1] as const) {
      const a = lm[POSE_INDEX.shoulder[s]]
      const b = lm[POSE_INDEX.hip[s]]
      if (a && b && (a.visibility ?? 1) >= p.sicher && (b.visibility ?? 1) >= p.sicher) v.push(d(a, b))
    }
    return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null
  })()
  for (const s of [0, 1] as const) {
    // 1) Segmentlängen aus sicheren Bildern lernen (gleitend, 60 Proben).
    for (const [a, b] of SEGMENTE) {
      const pa = lm[POSE_INDEX[a][s]]
      const pb = lm[POSE_INDEX[b][s]]
      if (pa && pb && (pa.visibility ?? 1) >= p.sicher && (pb.visibility ?? 1) >= p.sicher) {
        const k = `${s}:${a}-${b}`
        const arr = (z.laengen[k] ??= [])
        arr.push(d(pa, pb))
        if (arr.length > 60) arr.shift()
      }
    }
    const soll = (a: BodyPoint, b: BodyPoint) => {
      const arr = z.laengen[`${s}:${a}-${b}`] ?? z.laengen[`${s}:${b}-${a}`]
      return arr && arr.length >= p.minProben ? median(arr) : null
    }
    // 2) Je Gelenk prüfen.
    for (const g of GELENKE) {
      const i = POSE_INDEX[g][s]
      const q = out[i]
      if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) continue
      const v = q.visibility ?? 1
      const nachbarn = SEGMENTE.filter(([a, b]) => a === g || b === g).map(([a, b]) => (a === g ? b : a))
      let verletzt = 0
      let geprueft = 0
      let grob = false
      for (const n of nachbarn) {
        const pn = lm[POSE_INDEX[n][s]]
        if (!pn || (pn.visibility ?? 1) < 0.5) continue
        const l = soll(g, n)
        if (l == null) continue
        geprueft++
        const rel = Math.abs(d(q, pn) - l) / l
        if (rel > p.laengeTol) verletzt++
        if (rel > p.laengeGrob) grob = true
      }
      const k = `${s}:${g}`
      const last = z.letzte[k] ?? null
      let sprungZuGross = false
      if (last && rumpf) {
        const dtN = Math.max(1, (t - last.t) * 30)
        sprungZuGross = Math.hypot((q.x - last.x) * aspect, q.y - last.y) / rumpf / dtN > p.sprung
      }
      let knieSpitz = false
      if (g === 'knee') {
        const h = lm[POSE_INDEX.hip[s]]
        const a = lm[POSE_INDEX.ankle[s]]
        if (h && a) knieSpitz = jointAngle(h, q, a, aspect) < p.minKnieGrad
      }
      if (v >= 0.5) {
        if (grob || (knieSpitz && v < p.sicher)) {
          out[i] = { ...q, visibility: 0 }
          z.abgesenkt++
        }
      } else if (v >= p.unten && geprueft > 0 && verletzt === 0 && !sprungZuGross && !knieSpitz) {
        out[i] = { ...q, visibility: 0.5 }
        z.angehoben++
      }
      if ((out[i].visibility ?? 1) >= 0.5) z.letzte[k] = { x: q.x, y: q.y, t }
    }
  }
  return out
}

// --- Bewegungsmodell auf Zeit ändern ------------------------------------------------------------

/**
 * Eine Anforderung eines Modells ändern: Grenze `wert`, oder `hinweis: true`
 * (gemessen, entscheidet nicht). Mit `neu` wird ein zusätzliches Merkmal
 * NUR ALS HINWEIS angehängt (gemessen für Nachentscheide, entscheidet nie).
 */
export interface ModellPatch {
  regel: string
  anforderung: RequirementId | string
  wert?: number
  hinweis?: boolean
  neu?: Pick<MotionRequirement, 'signal' | 'take' | 'op' | 'value'>
}

function mitPatches<T>(patches: readonly ModellPatch[] | null | undefined, f: () => T): T {
  if (!patches || patches.length === 0) return f()
  const alt = new Map<string, MotionModel>()
  try {
    for (const p of patches) {
      const m = MOTION_MODELS[p.regel]
      if (!m) throw new Error(`Kein Bewegungsmodell ${p.regel}`)
      if (!alt.has(p.regel)) alt.set(p.regel, m)
      const cur = MOTION_MODELS[p.regel]
      if (p.neu) {
        const zusatz = { ...p.neu, id: p.anforderung as RequirementId, basis: 'parameter', why: 'R13.20-K Messgröße', advisory: true } as MotionRequirement
        MOTION_MODELS[p.regel] = { ...cur, requires: [...cur.requires, zusatz] }
        continue
      }
      if (!cur.requires.some((r) => r.id === p.anforderung)) throw new Error(`${p.regel}: keine Anforderung ${p.anforderung}`)
      MOTION_MODELS[p.regel] = {
        ...cur,
        requires: cur.requires.map((r) => (r.id === p.anforderung ? { ...r, ...(p.wert != null ? { value: p.wert } : {}), ...(p.hinweis ? { advisory: true } : {}) } : r)),
      }
    }
    return f()
  } finally {
    for (const [k, m] of alt) MOTION_MODELS[k] = m
  }
}

// --- Zählen -------------------------------------------------------------------------------------

export interface Optionen {
  seite?: SeitenVariante
  seitenParameter?: Partial<SeitenParameter>
  punkte?: 'roh' | 'plausibel'
  punktParameter?: Partial<PunktParameter>
  modell?: ModellPatch[] | null
  /** Signale je Bild mitschreiben (für Nachentscheide und Fehleranalyse). */
  signale?: boolean
  /** Winkel je Bild mitschreiben. */
  winkel?: boolean
  /**
   * Teilwiederholungsschutz der App (R13.22-T, `PARTIAL_REP_MIN_SHARE`). Der Kern zählt standardmäßig OHNE
   * (`null`): Er ist die Basis der Nachentscheide, die den Schutz selbst als Variante (`romRel`) anwenden
   * (`verfahren.mjs`) — mit dem App-Schutz in der Basis würde er doppelt wirken. Ein Wert ≥ 0 zählt wie die App.
   */
  partialShare?: number | null
}

export interface SignalBild {
  t: number
  seite: 0 | 1 | null
  werte: Record<string, number>
  ansicht: string
}

export interface Lauf {
  regel: string
  ereignisse: number[]
  wdh: Rep[]
  verworfen: SkippedCycle[]
  /** Zählwinkel je Bild (ungeglättet, gewählte Seite) und Seite. */
  winkel: (number | null)[]
  seite: (0 | 1 | null)[]
  seitenwechsel: number
  punkte: { angehoben: number; abgesenkt: number; bilder: number } | null
  signale: SignalBild[] | null
  quality: { fps: number | null; noiseDeg: number | null }
}

export const regelVon = (id: string): CameraExercise => {
  const r = CAMERA_EXERCISES.find((x) => x.id === id)
  if (!r) throw new Error(`Regel ${id} nicht im Katalog`)
  return r
}

export const regelIds = (): string[] => CAMERA_EXERCISES.map((r) => r.id)

/**
 * Eine Bildfolge mit einer Katalogregel zählen — wie die App, mit den
 * gewählten Varianten. Ereignisse: Zeitpunkte, zu denen die Zahl stieg.
 */
export function zaehle(bilder: readonly Bild[], regelId: string, aspect: number, opt: Optionen = {}): Lauf {
  const rule = regelVon(regelId)
  const sv = opt.seite ?? 'fest'
  const sp: SeitenParameter = { ...SEITEN_STANDARD, ...(opt.seitenParameter ?? {}) }
  const pp: PunktParameter = { ...PUNKT_STANDARD, ...(opt.punktParameter ?? {}) }
  return mitPatches(opt.modell, () => {
    let st: CounterState = startCounter(rule, { partialShare: opt.partialShare ?? null })
    let sz = neuerSeitenZustand()
    const pz = opt.punkte === 'plausibel' ? neuerPunktZustand() : null
    const ereignisse: number[] = []
    const winkel: (number | null)[] = []
    const seite: (0 | 1 | null)[] = []
    const signale: SignalBild[] | null = opt.signale ? [] : null
    for (const b of bilder) {
      let lm = appLandmarks(b.punkte)
      if (pz) lm = plausibel(lm, aspect, pp, pz, b.t)
      const vor = st.reps.reps.length
      let best: { angle: number; side: 0 | 1 } | null
      if (sv === 'fest' && !opt.signale && !opt.winkel) {
        // Genau der App-Weg.
        st = stepCounter(st, b.t, lm, aspect)
        best = null
      } else {
        const w = waehleSeite(sv, sp, rule, lm, aspect, sz, b.t, st.reps.phase)
        sz = w.z
        best = w.best
        st = schritt(st, b.t, lm, aspect, best, sz.bind)
      }
      for (let j = vor; j < st.reps.reps.length; j++) ereignisse.push(b.t)
      if (opt.winkel) {
        winkel.push(best?.angle ?? null)
        seite.push(best?.side ?? null)
      }
      if (signale) {
        const s = frameSignals(lm, best?.side ?? 0, aspect)
        signale.push({ t: b.t, seite: best?.side ?? null, werte: s.values as Record<string, number>, ansicht: s.view })
      }
    }
    const vorEnde = st.reps.reps.length
    st = finishCounter(st)
    const ende = bilder.length ? bilder[bilder.length - 1].t : 0
    for (let j = vorEnde; j < st.reps.reps.length; j++) ereignisse.push(ende)
    const s = counterSummary(st)
    return {
      regel: regelId,
      ereignisse,
      wdh: st.reps.reps,
      verworfen: s.skipped,
      winkel,
      seite,
      seitenwechsel: sz.wechsel,
      punkte: pz ? { angehoben: pz.angehoben, abgesenkt: pz.abgesenkt, bilder: pz.bilder } : null,
      signale,
      quality: s.quality,
    }
  })
}

/**
 * Ein Bild wie `stepCounter`, aber mit vorgegebener Seitenwahl. Die
 * Verkettung (Strom, Zählwerk, Messqualität) ist die von `stepCounter`.
 */
function schritt(state: CounterState, t: number, landmarks: Landmark[] | null, aspect: number, best: { angle: number; side: 0 | 1 } | null, bind: SideBinding | null): CounterState {
  const ctx: FrameContext = { landmarks, side: best?.side ?? 0, aspect, raw: best?.angle ?? null }
  const { state: stream, out } = stepStream(state.stream, t, best?.angle ?? null, ctx, DEFAULT_STREAM)
  let reps = state.reps
  let quality = state.quality
  if (best) {
    const dt = quality.lastT == null ? null : t - quality.lastT
    const keep = (xs: number[], v: number) => (xs.length >= 150 ? [...xs.slice(xs.length - 149), v] : [...xs, v])
    quality = { ...quality, lastT: t, dts: dt != null && dt > 0 && dt <= MAX_TIMED_GAP_S ? keep(quality.dts, dt) : quality.dts }
  }
  for (const o of out) {
    reps = stepReps(reps, o.t, o.value, state.rule, o.payload)
    if (o.value != null && o.payload.raw != null) {
      const keep = (xs: number[], v: number) => (xs.length >= 150 ? [...xs.slice(xs.length - 149), v] : [...xs, v])
      quality = { ...quality, resid: keep(quality.resid, o.payload.raw - o.value) }
    }
  }
  return { ...state, stream, reps, quality, side: bind }
}

/** Nur für den Gleichheitsprüffall: `schritt` mit der App-Seitenwahl (`boundAngle`). */
export function zaehleMitAppSeite(bilder: readonly Bild[], regelId: string, aspect: number, partialShare: number | null = null): Rep[] {
  const rule = regelVon(regelId)
  let st = startCounter(rule, { partialShare })
  for (const b of bilder) {
    const lm = appLandmarks(b.punkte)
    const r = boundAngle(rule.count, lm, aspect, st.side ?? null, b.t)
    st = schritt(st, b.t, lm, aspect, r.best, r.bind)
  }
  return finishCounter(st).reps.reps
}

export { settleReps, startStream, flushStream }
