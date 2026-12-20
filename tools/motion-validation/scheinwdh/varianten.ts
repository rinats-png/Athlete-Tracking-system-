/**
 * R13.22-S · Lösungsvarianten gegen Scheinwiederholungen (Prüfstand).
 *
 * Jede Variante ersetzt NUR die Quelle des Zählwinkels (Seitenwahl / Winkelbildung) bzw.
 * filtert die Punkte vor dem Zähler; die Verkettung dahinter (Strom, Zählwerk, Messqualität)
 * ist die von `stepCounter`. Davor läuft der echte Vorverarbeitungsweg der App
 * (`motionPipeline`, Skelettmodul, Tiefe) — im Unterschied zu `varianten/kern.ts` (R13.20-K),
 * das ihn umgeht. Prüffall: `app` über `schritt` ist bitgleich zu `stepCounter`.
 *
 * Varianten (Standardparameter vor jeder Auswertung festgelegt, nichts an den Negativfällen eingestellt):
 *   app              unverändert (Bindung `boundAngle`).
 *   versatz          App-Bindung, aber beim Wechsel der Quelle (Seitenwechsel und Rückgriff auf die
 *                    andere Seite) bleibt der Zählwinkel stetig: Versatz = Winkelunterschied beider
 *                    Seiten im selben Bild (Median der letzten Bilder).
 *   versatz_ausfall  wie `versatz`, Seitenwechsel aber nur, wenn die gebundene Seite nicht messbar ist
 *                    (nicht schon bei 0,2 besserer Sichtbarkeit).
 *   sprung           App-Bindung; Zyklen, in denen ein Quellenwechsel mit Winkelsprung ≥ S° liegt, zählen nicht.
 *   punktprobe       Punkte vor dem Zähler: Sichtbarkeit einer Seite wird nur anerkannt, wenn ihre Lage zur
 *                    anderen Seite stabil ist (Seitenkonsistenz je Gelenkpaar); sonst gilt der Punkt als nicht erkannt.
 *   kombi            `versatz` + `punktprobe`.
 */
import { ANGLES, anglePoints, POSE_INDEX, type AngleId, type BodyPoint, type CameraExercise } from '../../../src/data/cameraExercises'
import {
  bestAngle,
  boundAngle,
  requiredPoints,
  finishCounter,
  MAX_TIMED_GAP_S,
  startCounter,
  SIDE_SWITCH_S,
  SIDE_SWITCH_VIS,
  stepCounter,
  stepReps,
  type CounterState,
  type FrameContext,
  type Landmark,
  type SideBinding,
} from '../../../src/domain/repCounter'
import { DEFAULT_STREAM, stepStream } from '../../../src/domain/smoothing'
import type { PreparedFrame } from '../../../src/domain/motionPipeline'

export type Variante = 'app' | 'versatz' | 'versatz_ausfall' | 'schnell' | 'gesamt' | 'gesamt_sprung' | 'sprung' | 'schnell_sprung' | 'punktprobe' | 'kombi' | 'ohne_ruhe'

export interface VParameter {
  /** Größte Alter (s) eines Seitenunterschieds, der noch zum Ausgleich gilt. */
  alterS: number
  /** Größter Betrag des Gesamtversatzes (Grad bzw. Prozentpunkte). */
  versatzMax: number
  /** Sprung (Grad) an einem Quellenwechsel, ab dem ein Zyklus nicht zählt (`sprung`). */
  sprungGrad: number
  /** `punktprobe`: Änderung der Lage zur Partnerseite (Rumpflängen) innerhalb `fensterS`, ab der der Punkt nicht gilt. */
  lageSprung: number
  fensterS: number
  /** `schnell`: Sichtbarkeitsunterschied (Mindestwert der Zählpunkte), ab dem die Bindung nach `schnellS` statt `SIDE_SWITCH_S` wechselt. */
  grossLuecke: number
  schnellS: number
  /** `gesamt`: Zeitkonstante der Seitenbewertung (s) und Mindestvorsprung der Gesamtsichtbarkeit für den schnellen Wechsel. */
  tauS: number
  gesamtLuecke: number
}

export const V_STANDARD: VParameter = { alterS: 3, versatzMax: 90, sprungGrad: 12, lageSprung: 0.12, fensterS: 0.5, grossLuecke: 0.3, schnellS: 0.1, tauS: 0.1, gesamtLuecke: 0.25 }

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

interface SeiteMass {
  angle: number
  vis: number
}

/** Zählgröße auf einer Seite (die andere ausgeblendet) und schlechteste Sichtbarkeit der Zählpunkte. */
function aufSeite(id: AngleId, lm: Landmark[], side: 0 | 1, aspect: number): SeiteMass | null {
  const masked = lm.map((p, i) => (SEITE_VON.get(i) === (side === 0 ? 1 : 0) ? { ...p, visibility: 0 } : p))
  const r = bestAngle(id, masked, aspect)
  if (!r) return null
  const pts = anglePoints(ANGLES[id]).map((p) => lm[POSE_INDEX[p][side]])
  return { angle: r.angle, vis: Math.min(...pts.map((p) => p?.visibility ?? 1)) }
}

const median3 = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  return s[s.length >> 1]
}

interface WZustand {
  bind: SideBinding | null
  /** Seite, deren Winkel im letzten Bild verwendet wurde. */
  benutzt: 0 | 1 | null
  /** Gesamtversatz, der auf den Winkel der benutzten Seite addiert wird. */
  off: number
  /** Letzte gleichzeitige Unterschiede (Winkel Seite 0 − Seite 1) mit Zeit. */
  diffs: { t: number; d: number }[]
  /** Quellenwechsel mit Winkelsprung (Zeit, Sprung); nur Messung. */
  spruenge: { t: number; sprung: number }[]
  wechsel: number
  /** Ausgabe des letzten Bildes (Winkel nach Ausgleich) für die Sprungmessung. */
  letzterWert: number | null
  letzteSeite: 0 | 1 | null
  /** Geglättete mittlere Sichtbarkeit aller Regelpunkte je Seite (`gesamt`). */
  score: [number | null, number | null]
  lastT: number | null
}

const neuerWZ = (): WZustand => ({ bind: null, benutzt: null, off: 0, diffs: [], spruenge: [], wechsel: 0, letzterWert: null, letzteSeite: null, score: [null, null], lastT: null })

/**
 * Seitenwahl je Bild. Entscheidung wie `boundAngle` (App); Ausgleich nach Variante.
 */
function waehle(v: Variante, p: VParameter, rule: CameraExercise, lm: Landmark[] | null, aspect: number, z: WZustand, t: number): { best: { angle: number; side: 0 | 1 } | null; z: WZustand } {
  const spec = ANGLES[rule.count]
  const eigeneWahl = spec.kind === 'spread' || (spec.kind === 'height' && spec.pick === 'higher')
  if (!lm || eigeneWahl) {
    const r = boundAngle(rule.count, lm, aspect, z.bind, t)
    return { best: r.best, z: { ...z, bind: r.bind } }
  }
  const r = [aufSeite(rule.count, lm, 0, aspect), aufSeite(rule.count, lm, 1, aspect)] as const
  // Gleichzeitige Unterschiede merken.
  let diffs = z.diffs
  if (r[0] && r[1]) diffs = [...diffs.filter((x) => t - x.t <= p.alterS).slice(-5), { t, d: r[0].angle - r[1].angle }]
  const diffJetzt = (): number | null => {
    const frisch = diffs.filter((x) => t - x.t <= p.alterS)
    return frisch.length ? median3(frisch.slice(-3).map((x) => x.d)) : null
  }
  // Gesamtbewertung je Seite: mittlere Sichtbarkeit aller Punkte der Regel auf dieser Seite, kurz geglättet.
  let score = z.score
  if (v === 'gesamt' || v === 'gesamt_sprung') {
    const dt = z.lastT == null ? 0 : Math.max(0, t - z.lastT)
    const a = 1 - Math.exp(-dt / Math.max(1e-3, p.tauS))
    const roh = ([0, 1] as const).map((sd) => {
      const ps = requiredPoints(rule).filter((n) => POSE_INDEX[n][0] !== POSE_INDEX[n][1]).map((n) => lm[POSE_INDEX[n][sd]]?.visibility ?? 0)
      return ps.length ? ps.reduce((x, y) => x + y, 0) / ps.length : 0
    })
    score = [score[0] == null ? roh[0] : score[0] + (roh[0] - score[0]) * (z.lastT == null ? 1 : a), score[1] == null ? roh[1] : score[1] + (roh[1] - score[1]) * (z.lastT == null ? 1 : a)]
  }
  let bind = z.bind
  let gewaehlt: 0 | 1 | null
  if (!bind) {
    const side: 0 | 1 | null = r[0] && (!r[1] || r[0].vis >= r[1].vis) ? 0 : r[1] ? 1 : null
    if (side == null) return { best: null, z: { ...z, diffs } }
    bind = { side, since: null }
    gewaehlt = side
  } else {
    const mine = r[bind.side]
    const andere: 0 | 1 = bind.side === 0 ? 1 : 0
    const other = r[andere]
    if ((v === 'gesamt' || v === 'gesamt_sprung') && other != null && score[0] != null && score[1] != null && score[andere] - score[bind.side] >= p.gesamtLuecke) {
      // Eine Seite ist über alle Punkte der Regel klar besser sichtbar: sofort wechseln (kein Flackern der Zählpunkte abwarten).
      const nb: SideBinding = { side: andere, since: null }
      const m = other
      let off = z.off
      const sp = z.spruenge
      if (z.benutzt != null && z.benutzt !== andere && z.letzterWert != null) sp.push({ t, sprung: m.angle + off - z.letzterWert })
      const ausgabe = m.angle + off
      return { best: { angle: ausgabe, side: andere }, z: { ...z, bind: nb, benutzt: andere, diffs, spruenge: sp, wechsel: z.wechsel + (z.benutzt != null && z.benutzt !== andere ? 1 : 0), letzterWert: ausgabe, letzteSeite: andere, score, lastT: t } }
    }
    const klar = v === 'versatz_ausfall' ? other != null && mine == null : other != null && (mine == null || other.vis >= mine.vis + SIDE_SWITCH_VIS)
    if (klar) {
      const since = bind.since ?? t
      const luecke = other != null && mine != null ? other.vis - mine.vis : 1
      const wartS = (v === 'schnell' || v === 'schnell_sprung') && luecke >= p.grossLuecke ? p.schnellS : SIDE_SWITCH_S
      if (t - since >= wartS) {
        bind = { side: andere, since: null }
        gewaehlt = andere
      } else {
        bind = { side: bind.side, since }
        gewaehlt = mine ? bind.side : other ? andere : null
      }
    } else {
      bind = { side: bind.side, since: null }
      gewaehlt = mine ? bind.side : other ? andere : null
    }
  }
  if (gewaehlt == null) return { best: null, z: { ...z, bind, diffs, score, lastT: t } }
  const m = r[gewaehlt] as SeiteMass
  let off = z.off
  const spruenge = z.spruenge
  let wechsel = z.wechsel
  if (z.benutzt != null && z.benutzt !== gewaehlt) {
    wechsel++
    // Quelle gewechselt: Winkel soll stetig bleiben.
    if (v === 'versatz' || v === 'versatz_ausfall' || v === 'kombi') {
      const d = diffJetzt()
      if (d != null) {
        // d = Winkel(Seite 0) − Winkel(Seite 1); von Seite s nach o: neuer Wert + off' = alter Wert + off ⇒ off' = off + (a_s − a_o).
        const ds = z.benutzt === 0 ? d : -d
        off = Math.max(-p.versatzMax, Math.min(p.versatzMax, off + ds))
      }
    }
    if (z.letzterWert != null) {
      const neu = m.angle + off
      spruenge.push({ t, sprung: neu - z.letzterWert })
    }
  }
  const ausgabe = m.angle + off
  return { best: { angle: ausgabe, side: gewaehlt }, z: { ...z, bind, benutzt: gewaehlt, off, diffs, spruenge, wechsel, letzterWert: ausgabe, letzteSeite: gewaehlt, score, lastT: t } }
}

// --- Punktprobe (Seitenkonsistenz) -----------------------------------------------------------------

interface PZustand {
  /** Je Gelenkpaar (links, rechts): letzte Lage der Differenz (x, y) mit Zeit. */
  hist: Map<string, { t: number; dx: number; dy: number }[]>
  verworfen: number
}

const PAARE: [number, number][] = [[23, 24], [25, 26], [27, 28], [11, 12]]

/**
 * Punktprobe: Der Unterschied links − rechts eines Gelenkpaares ändert sich bei einer wahren Bewegung
 * glatt; springt er innerhalb von `fensterS` um mehr als `lageSprung` Rumpflängen und liegt die Sichtbarkeit
 * einer Seite unter der der anderen, gilt der Punkt mit der kleineren Sichtbarkeit als nicht erkannt.
 */
function punktprobe(lm: Landmark[] | null, aspect: number, p: VParameter, z: PZustand, t: number): Landmark[] | null {
  if (!lm) return lm
  const out = lm.map((q) => ({ ...q }))
  const mid = (i: number, j: number) => ({ x: (lm[i].x + lm[j].x) / 2, y: (lm[i].y + lm[j].y) / 2 })
  const s = mid(11, 12)
  const h = mid(23, 24)
  const rumpf = Math.hypot((s.x - h.x) * aspect, s.y - h.y)
  if (!(rumpf > 0.02)) return out
  for (const [l, r] of PAARE) {
    const a = lm[l]
    const b = lm[r]
    if (!a || !b || (a.visibility ?? 0) < 0.5 || (b.visibility ?? 0) < 0.5) continue
    const dx = ((a.x - b.x) * aspect) / rumpf
    const dy = (a.y - b.y) / rumpf
    const k = `${l}`
    const hist = (z.hist.get(k) ?? []).filter((x) => t - x.t <= p.fensterS)
    // Referenz: Median der letzten Werte im Fenster.
    if (hist.length >= 3) {
      const mx = median3(hist.map((x) => x.dx))
      const my = median3(hist.map((x) => x.dy))
      if (Math.hypot(dx - mx, dy - my) > p.lageSprung) {
        const schlecht = (a.visibility ?? 0) <= (b.visibility ?? 0) ? l : r
        out[schlecht] = { ...out[schlecht], visibility: 0 }
        z.verworfen++
        // Der verworfene Wert geht nicht in die Referenz.
        z.hist.set(k, hist)
        continue
      }
    }
    z.hist.set(k, [...hist, { t, dx, dy }])
  }
  return out
}

// --- Zählen ---------------------------------------------------------------------------------------

export interface VLauf {
  ereignisse: number[]
  wdh: CounterState['reps']['reps']
  verworfen: CounterState['reps']['skipped']
  wechsel: number
  spruenge: { t: number; sprung: number }[]
  punkteVerworfen: number
  /** Geglätteter Zählwinkel je Bild (nur mit `aufzeichnen`). */
  serie: { t: number; v: number | null }[] | null
}

/** Ein Bild wie `stepCounter`, aber mit vorgegebener Seitenwahl. */
function schritt(state: CounterState, t: number, lm: Landmark[] | null, aspect: number, best: { angle: number; side: 0 | 1 } | null, bind: SideBinding | null, rec?: { t: number; v: number | null }[]): CounterState {
  const ctx: FrameContext = { landmarks: lm, side: best?.side ?? 0, aspect, raw: best?.angle ?? null }
  const { state: stream, out } = stepStream(state.stream, t, best?.angle ?? null, ctx, DEFAULT_STREAM)
  let reps = state.reps
  let quality = state.quality
  const keep = (xs: number[], v: number) => (xs.length >= 150 ? [...xs.slice(xs.length - 149), v] : [...xs, v])
  if (best) {
    const dt = quality.lastT == null ? null : t - quality.lastT
    quality = { ...quality, lastT: t, dts: dt != null && dt > 0 && dt <= MAX_TIMED_GAP_S ? keep(quality.dts, dt) : quality.dts }
  }
  for (const o of out) {
    rec?.push({ t: o.t, v: o.value })
    reps = stepReps(reps, o.t, o.value, state.rule, o.payload)
    if (o.value != null && o.payload.raw != null) quality = { ...quality, resid: keep(quality.resid, o.payload.raw - o.value) }
  }
  return { ...state, stream, reps, quality, side: bind }
}

/**
 * Vorverarbeitete Bilder (2D, wie die App) mit der Variante zählen. `app` läuft über `stepCounter`
 * (der echte App-Weg); alle anderen über `schritt`.
 */
export function zaehleVariante(frames: readonly PreparedFrame[], rule: CameraExercise, v: Variante, par: Partial<VParameter> = {}, aufzeichnen = false): VLauf {
  const serie: { t: number; v: number | null }[] | null = aufzeichnen ? [] : null
  const p: VParameter = { ...V_STANDARD, ...par }
  let st = startCounter(rule)
  let wz = neuerWZ()
  const pz: PZustand = { hist: new Map(), verworfen: 0 }
  const ereignisse: number[] = []
  for (const f of frames) {
    if (f.stale) continue
    let lm = f.points['2d']
    const vor = st.reps.reps.length
    if (v === 'app' && !aufzeichnen) st = stepCounter(st, f.t, lm, f.aspect)
    else {
      if (v === 'punktprobe' || v === 'kombi') lm = punktprobe(lm, f.aspect, p, pz, f.t)
      const w = waehle(v, p, rule, lm, f.aspect, wz, f.t)
      wz = w.z
      st = schritt(st, f.t, lm, f.aspect, w.best, wz.bind, serie ?? undefined)
    }
    for (let j = vor; j < st.reps.reps.length; j++) ereignisse.push(f.t)
  }
  const vorEnde = st.reps.reps.length
  st = finishCounter(st)
  const ende = frames.length ? frames[frames.length - 1].t : 0
  for (let j = vorEnde; j < st.reps.reps.length; j++) ereignisse.push(ende)
  let wdh = st.reps.reps
  let evt = ereignisse
  if (v === 'sprung' || v === 'schnell_sprung' || v === 'gesamt_sprung') {
    // Zyklen mit einem Quellenwechsel samt Sprung ≥ S zählen nicht.
    const schlecht = (r: (typeof wdh)[number]) => wz.spruenge.some((s) => Math.abs(s.sprung) >= p.sprungGrad && s.t >= r.startT - 0.2 && s.t <= r.endT + 0.2)
    const behalten = wdh.map((r) => !schlecht(r))
    wdh = wdh.filter((_, i) => behalten[i])
    evt = ereignisse.filter((_, i) => behalten[i])
  }
  let verworfen = st.reps.skipped
  if (v === 'ohne_ruhe') {
    // Stand vor R13.22-S: die als «unruhig» verworfenen Zyklen zählen wieder (Ereignis am Ende des Zyklus).
    const unruhig = verworfen.filter((c) => c.assessment.reason === 'unstable')
    verworfen = verworfen.filter((c) => c.assessment.reason !== 'unstable')
    const alle = [...wdh.map((r) => ({ t: r.endT, r })), ...unruhig.map((c) => ({ t: c.endT, r: { startT: c.startT, turnT: c.turnT, endT: c.endT, romDeg: c.romDeg } as (typeof wdh)[number] }))].sort((a, b) => a.t - b.t)
    wdh = alle.map((x) => x.r)
    evt = alle.map((x) => x.t)
  }
  return { ereignisse: evt, wdh, verworfen, wechsel: wz.wechsel, spruenge: wz.spruenge, punkteVerworfen: pz.verworfen, serie }
}
