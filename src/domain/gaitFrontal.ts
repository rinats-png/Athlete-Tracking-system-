/**
 * Laufanalyse aus einem Video von vorn oder hinten (R12.10,
 * docs/r12/laufanalyse.md).
 *
 * Von vorn oder hinten sieht die Kamera die Frontalebene: Bewegung nach
 * vorn ist Tiefe und nicht messbar (keine Winkel der Seitenebene, kein
 * Fußaufsatzwinkel, keine Kontaktzeit), dafür beide Beine gleich gut und die
 * Seitenbewegung des Beckens. Gemessen wird:
 *
 *   - Aufsätze je Fuß: der Knöchel kommt im Bild auf seine Bodenhöhe
 *     (unteres Perzentil der eigenen Höhe über ±1 Doppelschritt; so wandert
 *     die Bodenhöhe mit, wenn der Läufer näher kommt). Das ist ein
 *     Schwellenereignis: es liegt in jedem Schritt etwa gleich, deshalb taugt
 *     es für Abstände (Schrittfrequenz, Schrittzeiten), nicht für Kontaktzeit.
 *   - Schrittfrequenz wie in der Seitenansicht (`cadenceFromContacts`)
 *   - Schrittzeit je Seite und Seitenunterschied (`stepTiming`)
 *   - Beckenschiefstand: Neigung der Linie Hüfte links → rechts gegen die
 *     Bildwaagerechte; Spanne der über alle Doppelschritte gemeinsam
 *     angepassten Schwingung (`pooledPeriodicRange`; eine schief gehaltene
 *     Kamera fällt als Versatz heraus). Je Doppelschritt allein ist die Spanne
 *     vom Punktrauschen stark nach oben verzerrt (künstliche Prüfung, 30 B/s:
 *     6° Spanne bei ruhigem Becken).
 *
 * BILDWINKEL: Der Beckenwinkel ist ein Bildwinkel. Steht die Kamera um β aus
 * der Frontalebene gedreht, erscheint er um 1/cos β zu groß (bei 30° um 15 %);
 * die Auswertung rechnet das als Zuschlag ins Band (`gaitProfile.ts`).
 *
 * Rein: kein React, kein Netz, kein Speicher.
 */
import { cadenceFromContacts, MP, type GaitPoint, type Side } from './gait'
import { pooledPeriodicRange, stepTiming, type StepTiming } from './gaitKinematics'
import { fillGaps, hampel, localPolynomial, mainFrequency, median, medianStep, percentile } from './gaitSignals'

export interface FrontalContact {
  side: Side
  tContact: number
}

export interface FrontalAnalysis {
  ok: true
  frameRate: number
  effectiveFrameRate: number
  duration: number
  stepTime: number
  legLengthPx: number
  /** Hüftabstand im Bild (Median), px — Auflösung des Beckenwinkels */
  hipWidthPx: number
  /** Rauschen der Knöchelhöhe (aus zweiten Differenzen), Anteil der Beinlänge */
  noiseRel: number
  cadence: { value: number; contacts: number }
  contacts: FrontalContact[]
  timing: StepTiming
  /** Spanne des mittleren Beckenschiefstands über die Doppelschritte, Grad, und Zahl der Doppelschritte */
  pelvicRange: { value: number; n: number }
}

export type FrontalFailure = { ok: false; reason: 'too_few_frames' | 'no_motion' | 'too_few_contacts' }

const SIDES: Side[] = ['L', 'R']

export function analyzeFrontal(tIn: ArrayLike<number>, frames: GaitPoint[][], minVisibility = 0.3): FrontalAnalysis | FrontalFailure {
  const N = Math.min(tIn.length, frames.length)
  if (N < 24) return { ok: false, reason: 'too_few_frames' }
  const t = Float64Array.from({ length: N }, (_, i) => tIn[i])
  const track = (j: number, c: 'x' | 'y') =>
    Float64Array.from({ length: N }, (_, i) => {
      const p = frames[i][j]
      return p && p.v >= minVisibility ? (c === 'y' ? -p.y : p.x) : NaN
    })
  const ankleY = { L: track(MP.ankle.L, 'y'), R: track(MP.ankle.R, 'y') }
  // Schrittzeit vorläufig aus der Gegenbewegung der Knöchel (von Tiefe unberührt)
  const diff = Float64Array.from({ length: N }, (_, i) => ankleY.L[i] - ankleY.R[i])
  const fStride = mainFrequency(t, diff)
  if (!Number.isFinite(fStride) || fStride <= 0) return { ok: false, reason: 'no_motion' }
  const T = 1 / (2 * fStride)
  const legs: number[] = []
  const hipW: number[] = []
  for (let i = 0; i < N; i++) {
    const f = frames[i]
    for (const s of SIDES) {
      const h = f[MP.hip[s]]
      const k = f[MP.knee[s]]
      const a = f[MP.ankle[s]]
      if (h && k && a && Math.min(h.v, k.v, a.v) >= minVisibility) legs.push(Math.hypot(k.x - h.x, k.y - h.y) + Math.hypot(a.x - k.x, a.y - k.y))
    }
    const hl = f[MP.hip.L]
    const hr = f[MP.hip.R]
    if (hl && hr && Math.min(hl.v, hr.v) >= minVisibility) hipW.push(Math.hypot(hl.x - hr.x, hl.y - hr.y))
  }
  const legLength = median(legs)
  const d2: number[] = []
  for (let i = 2; i < N; i++) d2.push(Math.abs(ankleY.L[i] - 2 * ankleY.L[i - 1] + ankleY.L[i - 2]))
  const noise = median(d2) / 2

  const contacts: FrontalContact[] = []
  const coarse: { t: number; side: Side }[] = []
  for (const s of SIDES) {
    const y = fillGaps(t, hampel(t, ankleY[s], 0.25 * T), 0.25 * T)
    const sm = localPolynomial(t, y, 0.06 * T)
    // Bodenhöhe: 10. Perzentil über ±1 Doppelschritt
    const ground = new Float64Array(N).fill(NaN)
    let lo = 0
    let hi = 0
    for (let i = 0; i < N; i++) {
      while (lo < N && t[lo] < t[i] - 2 * T) lo++
      while (hi < N && t[hi] <= t[i] + 2 * T) hi++
      const w: number[] = []
      for (let k = lo; k < hi; k++) if (Number.isFinite(sm[k])) w.push(sm[k])
      if (w.length >= 5) ground[i] = percentile(w, 10)
    }
    const h = Float64Array.from({ length: N }, (_, i) => sm[i] - ground[i])
    const amp = percentile(Array.from(h).filter(Number.isFinite), 90)
    const thr = Math.max(3 * noise, 0.25 * amp)
    // Läufe am Boden, mindestens 0,2 Schrittzeiten lang; Aufsatz = Schwellendurchgang zwischen den Bildern
    let i = 1
    while (i < N) {
      if (Number.isFinite(h[i]) && h[i] <= thr && Number.isFinite(h[i - 1]) && h[i - 1] > thr) {
        let j = i
        while (j + 1 < N && (!Number.isFinite(h[j + 1]) || h[j + 1] <= thr)) j++
        if (t[j] - t[i] >= 0.2 * T) {
          const w = (h[i - 1] - thr) / (h[i - 1] - h[i])
          const tc = t[i - 1] + w * (t[i] - t[i - 1])
          const prev = contacts.filter((c) => c.side === s).pop()
          if (!prev || tc - prev.tContact > T) {
            contacts.push({ side: s, tContact: tc })
            coarse.push({ t: tc, side: s })
          }
        }
        i = j + 1
      } else i++
    }
  }
  contacts.sort((a, b) => a.tContact - b.tContact)
  if (contacts.filter((c) => c.side === 'L').length < 3 || contacts.filter((c) => c.side === 'R').length < 3) return { ok: false, reason: 'too_few_contacts' }
  const cadence = cadenceFromContacts(coarse, 2 * T)

  // Beckenschiefstand: positiv = linke Hüfte höher; Konstante (Kamera) fällt in der Spanne heraus
  const hl = { x: track(MP.hip.L, 'x'), y: track(MP.hip.L, 'y') }
  const hr = { x: track(MP.hip.R, 'x'), y: track(MP.hip.R, 'y') }
  const obl = Float64Array.from({ length: N }, (_, i) => (Math.atan2(hl.y[i] - hr.y[i], Math.abs(hl.x[i] - hr.x[i])) * 180) / Math.PI)
  const oblC = fillGaps(t, hampel(t, obl, 0.25 * T), 0.25 * T)
  const left = contacts.filter((c) => c.side === 'L')
  const cycles: [number, number][] = []
  for (let k = 0; k + 1 < left.length; k++) {
    const c0 = left[k].tContact
    const c1 = left[k + 1].tContact
    if (c1 - c0 > 1.5 * T && c1 - c0 < 2.5 * T) cycles.push([c0, c1])
  }
  return {
    ok: true,
    frameRate: 1 / medianStep(t),
    effectiveFrameRate: t[N - 1] > t[0] ? (N - 1) / (t[N - 1] - t[0]) : 1 / medianStep(t),
    duration: t[N - 1] - t[0],
    stepTime: T,
    legLengthPx: legLength,
    hipWidthPx: median(hipW),
    noiseRel: noise / legLength,
    cadence,
    contacts,
    timing: stepTiming(contacts.map((c) => ({ ...c, tToeOff: NaN, groundAngle: NaN, visibility: 1 })), T),
    pelvicRange: { value: cycles.length >= 3 ? pooledPeriodicRange(t, oblC, cycles, 2) : NaN, n: cycles.length },
  }
}
