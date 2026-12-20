/**
 * Verlässlichkeit der geschätzten Tiefe je Körperpunkt und Bild (R12.19a).
 *
 * Die Pose-Erkennung schätzt zu jedem Bildpunkt eine relative Tiefe z (im
 * Maßstab der Bildbreite, Hüftmitte ≈ 0, kleiner = näher). Das ist eine
 * Modellschätzung aus EINEM Bild (skeleton/landmarks.ts, Model Card «up to
 * scale»), keine Vermessung. Bevor das Verfahren «adaptiv» sie für Ansicht
 * und Zählwinkel nimmt, prüft dieses Modul je Punkt, ob sie sich gerade wie
 * eine Messung verhält:
 *
 * - **Fehlt / verdeckt** (`missing`, `occluded`): kein z oder Sichtbarkeit
 *   unter der Erkennungsschwelle (0,5, wie Zähler und Skelettmodul).
 * - **Rauschen** (`noise`): Streuung der Bild-zu-Bild-Änderung von z
 *   (robust: 1,4826 · MAD der Differenzen / √2, in Rumpflängen) im
 *   gleitenden Fenster. Die Bewegung selbst ist darin kaum enthalten (der
 *   Median der Differenzen fällt heraus), das Zittern der Schätzung schon.
 * - **Sprung** (`jump`): Die Änderung dieses Bilds weicht um mehr als
 *   `jumpTrunk` Rumpflängen vom Median der letzten Änderungen ab — eine
 *   fehlerhafte Tiefenschätzung in einem einzelnen Bild.
 * - **Seitentausch der Tiefe** (`swap`): Bei einem Paar links/rechts kippt
 *   das Vorzeichen des Tiefenunterschieds in einem Bild um mehr als
 *   `swapTrunk` Rumpflängen; bis es zurückkippt (höchstens `swapHoldS`),
 *   gelten beide Punkte als unsicher. Dazu jede Seitenkorrektur des
 *   Skelettmoduls (`sideSwap`) für die betroffenen Gruppen.
 * - **Knochenlänge** (`bone`): Ein Knochen ändert seine Länge nicht. Die
 *   räumliche Länge (x, y und z) eines Segments weicht um mehr als `boneTol`
 *   (Anteil) vom Median der letzten `boneWindowS` Sekunden ab: Dann passt die
 *   Tiefe nicht zur Bildlage (falsche Schätzung, Perspektivverzerrung,
 *   ungewohnte Proportionen). Beide Enden gelten als unsicher.
 * - **Drehung** (`turn`): Die Schulterlinie dreht sich schneller als
 *   `maxTurnDegPerS` aus der Bildebene; währenddessen ist die Tiefe aller
 *   Punkte unsicher (Körperdrehung, Personenwechsel).
 *
 * HYSTERESE: Ein Punkt wird erst nach `onS` Sekunden ohne Befund «an» (z geht
 * an Ansicht und Zählwinkel) und erst nach `offS` Sekunden mit Befund «aus».
 * Ist er «an» und hat nur kurz einen Befund, wird sein z durch den letzten
 * unauffälligen Wert ersetzt (`held`) statt weggelassen — sonst sprängen die
 * Zählwinkel zwischen Raum und Bild.
 *
 * ALLE SCHWELLEN SIND ERKENNUNGSPARAMETER. Sie sind am Prüfstand mit dem
 * Tiefenrauschmodell auf eigenen Keimen bestimmt (docs/r12/raeumlich.md
 * §3) — nicht an realen Aufnahmen. Wie stark die Tiefe der echten Erkennung
 * rauscht, zeigt erst der Echtgeräte-Prüfmodus.
 *
 * Rein: kein React, kein DOM, keine Uhr (die Zeit kommt mit dem Bild).
 */
import { LM, LANDMARK_COUNT, SIDE_GROUPS, type SideGroup } from '@/domain/skeleton'

export type DepthReason = 'missing' | 'occluded' | 'noise' | 'jump' | 'swap' | 'bone' | 'turn'

export interface DepthParams {
  /** Unter dieser Sichtbarkeit ist auch die Tiefe nicht verwertbar (wie `MIN_VISIBILITY`). */
  minVisibility: number
  /** Fenster für die Rauschschätzung (Bilder). */
  noiseFrames: number
  /** Höchstes Rauschen der Bild-zu-Bild-Änderung, Rumpflängen. */
  maxNoiseTrunk: number
  /** Größte Abweichung einer einzelnen Änderung vom Median der Änderungen, Rumpflängen. */
  jumpTrunk: number
  /** Kippen des Tiefenunterschieds eines Paars in einem Bild, ab dem ein Tausch vermutet wird, Rumpflängen. */
  swapTrunk: number
  /** So lange (s) gilt ein vermuteter Tausch höchstens; danach ist es die neue Lage. */
  swapHoldS: number
  /** Zulässige relative Abweichung der räumlichen Knochenlänge vom gleitenden Median. */
  boneTol: number
  boneWindowS: number
  /** Schnellste Drehung der Schulterlinie aus der Bildebene, die noch als ruhig gilt (Grad/s). */
  maxTurnDegPerS: number
  onS: number
  offS: number
}

/**
 * Vorgaben. Geprüft am Prüfstand (docs/r12/raeumlich.md §3.1, Keime 700–702,
 * nicht die Keime der Matrix, Tiefenmodell «mittel»): Die Rauschgrenze
 * bindet dort nicht (0,03–0,12 gleiches Ergebnis); die Drehgrenze verschiebt
 * nur, wie viel Tiefe durchkommt — mehr Tiefe gibt schräg mehr eigene und
 * mehr fremde Zählungen zugleich. Keine Schwelle gewinnt nur, deshalb
 * unverändert; an echter Tiefe neu zu messen.
 */
export const DEFAULT_DEPTH: DepthParams = {
  minVisibility: 0.5,
  noiseFrames: 15,
  maxNoiseTrunk: 0.06,
  jumpTrunk: 0.25,
  swapTrunk: 0.2,
  swapHoldS: 1,
  boneTol: 0.25,
  boneWindowS: 2,
  maxTurnDegPerS: 120,
  onS: 0.5,
  offS: 0.5,
}

/** Knochen für die Längenprüfung: Oberarm, Unterarm, Oberschenkel, Unterschenkel je Seite. */
const BONES: readonly (readonly [number, number])[] = [
  [LM.leftShoulder, LM.leftElbow],
  [LM.leftElbow, LM.leftWrist],
  [LM.rightShoulder, LM.rightElbow],
  [LM.rightElbow, LM.rightWrist],
  [LM.leftHip, LM.leftKnee],
  [LM.leftKnee, LM.leftAnkle],
  [LM.rightHip, LM.rightKnee],
  [LM.rightKnee, LM.rightAnkle],
]

/** Paare für die Tauschprüfung (Rumpf, Arme, Beine). */
const PAIRS: readonly (readonly [number, number, SideGroup])[] = (['torso', 'arms', 'legs'] as const).flatMap((g) => SIDE_GROUPS[g].map(([l, r]) => [l, r, g] as const))

interface PointDepth {
  /** Letzte z-Werte (Bildhöhen) und Zeiten, nur aus Bildern mit z. */
  z: number[]
  t: number[]
  on: boolean
  /** Seit wann ohne bzw. mit Befund (s). */
  okSince: number | null
  badSince: number | null
  /** Letzter unauffälliger Wert (Bildhöhen). */
  good: number | null
}

export interface DepthState {
  params: DepthParams
  points: PointDepth[]
  bones: { t: number[]; len: number[] }[]
  pairs: { diff: number | null; swappedSince: number | null }[]
  /** Gruppen, die das Skelettmodul gerade getauscht hat, bis zu diesem Zeitpunkt unsicher. */
  sideSwapUntil: Partial<Record<SideGroup, number>>
  turn: { t: number; deg: number } | null
  turnUntil: number | null
}

export function startDepth(params: Partial<DepthParams> = {}): DepthState {
  return {
    params: { ...DEFAULT_DEPTH, ...params },
    points: Array.from({ length: LANDMARK_COUNT }, () => ({ z: [], t: [], on: false, okSince: null, badSince: null, good: null })),
    bones: BONES.map(() => ({ t: [], len: [] })),
    pairs: PAIRS.map(() => ({ diff: null, swappedSince: null })),
    sideSwapUntil: {},
    turn: null,
    turnUntil: null,
  }
}

/** Was je Bild herauskommt. */
export interface DepthFrame {
  /** z je Punkt für das Verfahren «adaptiv» (Maßstab der Bildbreite wie die Eingabe); null = hier nicht verwenden. */
  adaptive: (number | null)[]
  /** Befund je Punkt in diesem Bild (null = unauffällig). */
  reason: (DepthReason | null)[]
  /** Geschätztes Rauschen je Punkt (Rumpflängen); null = noch nicht schätzbar. */
  noise: (number | null)[]
  /** Anteil der Punkte, deren z an das adaptive Verfahren geht. */
  share: number
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Robuste Streuung der Bild-zu-Bild-Änderung und Abweichung der letzten Änderung vom Median. */
function diffStats(z: readonly number[]): { noise: number; lastDev: number } | null {
  if (z.length < 5) return null
  const d: number[] = []
  for (let i = 1; i < z.length; i++) d.push(z[i] - z[i - 1])
  const m = median(d)
  const mad = median(d.map((x) => Math.abs(x - m)))
  return { noise: (1.4826 * mad) / Math.SQRT2, lastDev: Math.abs(d[d.length - 1] - m) }
}

const push = (xs: number[], v: number, keep: number) => {
  xs.push(v)
  if (xs.length > keep) xs.splice(0, xs.length - keep)
}

/**
 * Ein Bild prüfen.
 * - `z`: geschätzte Tiefe je Punkt (Maßstab der Bildbreite) NACH der Seitenzuordnung, null ohne.
 * - `xy`: Bildlage und Sichtbarkeit je Punkt (seitenkorrigiert), für Knochenlänge und Sichtbarkeit.
 * - `scale`: Rumpflänge im Bild (Bildhöhen), Maßstab aller Grenzen; null = unbekannt (dann kein z).
 * - `swapped`: Gruppen, die das Skelettmodul in diesem Bild getauscht hat.
 */
export function stepDepth(
  s: DepthState,
  t: number,
  aspect: number,
  z: readonly (number | null)[],
  xy: readonly ({ x: number; y: number; visibility?: number | null } | null)[],
  scale: number | null,
  swapped: readonly SideGroup[],
): { state: DepthState; frame: DepthFrame } {
  const P = s.params
  const reason: (DepthReason | null)[] = new Array(LANDMARK_COUNT).fill(null)
  const noise: (number | null)[] = new Array(LANDMARK_COUNT).fill(null)
  const adaptive: (number | null)[] = new Array(LANDMARK_COUNT).fill(null)
  const T = scale != null && scale > 1e-6 ? scale : null
  const zi = z.map((v) => (v == null || !Number.isFinite(v) ? null : v * aspect))

  // Seitenkorrekturen des Skelettmoduls: die Gruppe ist eine Weile unsicher.
  const sideSwapUntil = { ...s.sideSwapUntil }
  for (const g of swapped) sideSwapUntil[g] = t + P.swapHoldS / 2

  // Tausch der Tiefe je Paar.
  const pairs = s.pairs.map((pr, k) => {
    const [l, r] = PAIRS[k]
    const a = zi[l]
    const b = zi[r]
    if (a == null || b == null || T == null) return { diff: null, swappedSince: pr.swappedSince != null && t - pr.swappedSince <= P.swapHoldS ? pr.swappedSince : null }
    const diff = a - b
    let since = pr.swappedSince
    if (pr.diff != null && Math.sign(diff) !== Math.sign(pr.diff) && Math.abs(diff - pr.diff) > P.swapTrunk * T) since = since == null ? t : null
    if (since != null && t - since > P.swapHoldS) since = null
    return { diff, swappedSince: since }
  })

  // Drehung der Schulterlinie aus der Bildebene.
  let turn = s.turn
  let turnUntil = s.turnUntil
  const ls = xy[LM.leftShoulder]
  const rs = xy[LM.rightShoulder]
  const zl = zi[LM.leftShoulder]
  const zr = zi[LM.rightShoulder]
  if (ls && rs && zl != null && zr != null) {
    const deg = (Math.atan2(zl - zr, (ls.x - rs.x) * aspect) * 180) / Math.PI
    if (turn && t > turn.t) {
      let dd = Math.abs(deg - turn.deg)
      if (dd > 180) dd = 360 - dd
      if (dd / (t - turn.t) > P.maxTurnDegPerS) turnUntil = t + P.offS
    }
    turn = { t, deg }
  }
  const turning = turnUntil != null && t <= turnUntil

  // Knochenlängen (räumlich).
  const boneBad = new Set<number>()
  const bones = s.bones.map((bn, k) => {
    const [i, j] = BONES[k]
    const p = xy[i]
    const q = xy[j]
    const a = zi[i]
    const b = zi[j]
    if (!p || !q || a == null || b == null || T == null) return bn
    const len = Math.hypot((p.x - q.x) * aspect, p.y - q.y, a - b) / T
    const keepT = [...bn.t]
    const keepL = [...bn.len]
    while (keepT.length && t - keepT[0] > P.boneWindowS) {
      keepT.shift()
      keepL.shift()
    }
    if (keepL.length >= 8) {
      const m = median(keepL)
      if (m > 1e-6 && Math.abs(len / m - 1) > P.boneTol) {
        boneBad.add(i)
        boneBad.add(j)
      }
    }
    keepT.push(t)
    keepL.push(len)
    return { t: keepT, len: keepL }
  })

  const swapBad = new Set<number>()
  pairs.forEach((pr, k) => {
    const [l, r, g] = PAIRS[k]
    if (pr.swappedSince != null || (sideSwapUntil[g] != null && t <= (sideSwapUntil[g] as number))) {
      swapBad.add(l)
      swapBad.add(r)
    }
  })
  for (const g of ['arms', 'legs', 'torso'] as const) {
    if (sideSwapUntil[g] != null && t > (sideSwapUntil[g] as number)) delete sideSwapUntil[g]
  }

  const points = s.points.map((pt, i) => {
    const v = zi[i]
    const p = xy[i]
    let why: DepthReason | null = null
    let next: PointDepth = pt
    if (v == null || !p || T == null) why = 'missing'
    else if ((p.visibility ?? 1) < P.minVisibility) why = 'occluded'
    if (v != null) {
      const zs = [...pt.z]
      const ts = [...pt.t]
      push(zs, v, P.noiseFrames)
      push(ts, t, P.noiseFrames)
      next = { ...next, z: zs, t: ts }
      const st = T != null ? diffStats(zs) : null
      if (st && T != null) {
        noise[i] = st.noise / T
        if (!why && st.lastDev > P.jumpTrunk * T) why = 'jump'
        else if (!why && st.noise / T > P.maxNoiseTrunk) why = 'noise'
      } else if (!why) why = 'noise'
    }
    if (!why && swapBad.has(i)) why = 'swap'
    if (!why && boneBad.has(i)) why = 'bone'
    if (!why && turning) why = 'turn'
    reason[i] = why
    // Hysterese.
    let { on, okSince, badSince, good } = next
    if (why == null) {
      okSince ??= t
      badSince = null
      good = v
      if (!on && t - okSince >= P.onS) on = true
    } else {
      badSince ??= t
      okSince = null
      if (on && t - badSince >= P.offS) on = false
    }
    next = { ...next, on, okSince, badSince, good }
    if (on) {
      const use = why == null ? v : good
      adaptive[i] = use == null ? null : use / aspect
    }
    return next
  })

  const share = adaptive.filter((v) => v != null).length / LANDMARK_COUNT
  return { state: { ...s, points, bones, pairs, sideSwapUntil, turn, turnUntil }, frame: { adaptive, reason, noise, share } }
}
