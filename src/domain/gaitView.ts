/**
 * Aus welcher Richtung wurde gefilmt, und bewegt sich der Läufer durchs Bild?
 * (R12.10, docs/r12/laufanalyse.md)
 *
 * Jede Kennzahl der Laufanalyse hat eine Perspektive, in der sie messbar ist
 * (`gaitProfile.ts`). Diese Datei schätzt die Perspektive aus den Punkten:
 *
 *   - Hüftabstand / Rumpflänge (Median): ≤ 0,25 = Seitenansicht (Schwelle aus
 *     dem Prüfstand `lauf.py`, wie `GAIT_MAX_OBLIQUE`)
 *   - Schulterabstand / Rumpflänge: ab {@link FRONTAL_SHOULDER_RATIO} von vorn
 *     oder hinten, dazwischen schräg
 *   - vorn oder hinten: Gesicht (Nase und beide Augen sicher erkannt) in
 *     mindestens der Hälfte der Bilder = von vorn
 *   - Bewegung: quert der Läufer das Bild (feste Kamera im Freien), kommt er
 *     auf die Kamera zu bzw. entfernt sich (Größe ändert sich), oder bleibt er
 *     am Ort (Laufband oder mitgeführte Kamera — aus den Punkten allein nicht
 *     unterscheidbar, deshalb fragt die Oberfläche)
 *
 * FESTLEGUNGEN (technisch, an echten Videos noch zu prüfen, Stufe 3):
 *   - {@link FRONTAL_SHOULDER_RATIO} 0,65: in der künstlichen Figur liegt der
 *     Schulterabstand von vorn bei 0,78 Rumpflängen; 0,65 entspricht dort
 *     etwa 33° Drehung aus der Frontalebene. Die 33° gelten nur für dieses
 *     Verhältnis von 0,78; breitere Schultern erlauben mehr Drehung. Für den
 *     Fehler des Bildwinkels rechnet `gaitProfile.ts` deshalb mit Schultern
 *     bis 0,9 (`FRONTAL_PERSPECTIVE_SHARE`, eigene Setzung). Schmalere
 *     Schultern führen eher zu «schräg» — dann werden weniger Kennzahlen
 *     gezeigt, nicht falsche.
 *   - quert ab 1 Beinlänge Weg des Beckens; nähert sich ab 15 % Größenänderung.
 *
 * Der Nutzer kann die Ansicht in der Oberfläche korrigieren; die harten
 * Grenzen je Kennzahl (z. B. Hüftabstand ≤ 0,25 für Winkel) gelten trotzdem.
 *
 * Rein: kein React, kein Netz, kein Speicher.
 */
import { GAIT_MAX_OBLIQUE, MP, type GaitPoint } from './gait'
import { mainFrequency, median } from './gaitSignals'

export type CameraView = 'side' | 'front' | 'back' | 'oblique' | 'unknown'
export type RunnerMotion = 'crosses' | 'approaches' | 'stays' | 'unknown'

export const FRONTAL_SHOULDER_RATIO = 0.65
export const CROSSES_LEGS = 1
export const APPROACH_SCALE = 0.15

export interface ViewInfo {
  view: CameraView
  /** Hüftabstand / Rumpflänge, Median */
  hipRatio: number
  /** Schulterabstand / Rumpflänge, Median */
  shoulderRatio: number
  motion: RunnerMotion
  /** Weg des Beckens quer durchs Bild, Beinlängen */
  travelLegs: number
  /** Größenänderung (Rumpflänge Ende / Anfang − 1) */
  scaleChange: number
  /** Anteil Bilder mit sicher erkanntem Gesicht */
  faceShare: number
  /** Anteil Bilder, in denen die linke Körperseite rechts im Bild liegt */
  leftOnRight: number
  /** Seiten möglicherweise vertauscht (gespiegeltes Video?) — nur vorn/hinten */
  sidesUncertain: boolean
  /** gezählte Bilder mit Rumpf */
  frames: number
}

const ok = (p: GaitPoint | undefined, v = 0.5): p is GaitPoint => !!p && p.v >= v && Number.isFinite(p.x) && Number.isFinite(p.y)

export function gaitView(frames: GaitPoint[][]): ViewInfo {
  const hip: number[] = []
  const sh: number[] = []
  const trunkLen: number[] = []
  const pelvisX: number[] = []
  const legs: number[] = []
  let face = 0
  let lr = 0
  let lrN = 0
  let n = 0
  for (const f of frames) {
    const hl = f[MP.hip.L]
    const hr = f[MP.hip.R]
    const sl = f[MP.shoulder.L]
    const sr = f[MP.shoulder.R]
    if (!ok(hl) || !ok(hr) || !ok(sl) || !ok(sr)) {
      trunkLen.push(NaN)
      pelvisX.push(NaN)
      continue
    }
    n++
    const tr = Math.hypot(0.5 * (sl.x + sr.x - hl.x - hr.x), 0.5 * (sl.y + sr.y - hl.y - hr.y))
    trunkLen.push(tr)
    pelvisX.push(0.5 * (hl.x + hr.x))
    if (tr > 0) {
      hip.push(Math.hypot(hl.x - hr.x, hl.y - hr.y) / tr)
      sh.push(Math.hypot(sl.x - sr.x, sl.y - sr.y) / tr)
    }
    for (const s of ['L', 'R'] as const) {
      const k = f[MP.knee[s]]
      const a = f[MP.ankle[s]]
      const h = f[MP.hip[s]]
      if (ok(h, 0.3) && ok(k, 0.3) && ok(a, 0.3)) legs.push(Math.hypot(k.x - h.x, k.y - h.y) + Math.hypot(a.x - k.x, a.y - k.y))
    }
    // Gesicht: Nase und beide Augen (MediaPipe 2 und 5) sicher
    if (ok(f[MP.nose]) && ok(f[2]) && ok(f[5])) face++
    const dx = sl.x + hl.x - sr.x - hr.x
    if (Math.abs(dx) > 1e-6) {
      lrN++
      if (dx > 0) lr++
    }
  }
  const hipRatio = median(hip)
  const shoulderRatio = median(sh)
  const faceShare = n ? face / n : 0
  const leftOnRight = lrN ? lr / lrN : 0.5
  let view: CameraView = 'unknown'
  if (Number.isFinite(hipRatio) && Number.isFinite(shoulderRatio)) {
    if (hipRatio <= GAIT_MAX_OBLIQUE) view = 'side'
    else if (shoulderRatio >= FRONTAL_SHOULDER_RATIO) view = faceShare >= 0.5 ? 'front' : 'back'
    else view = 'oblique'
  }
  // Bewegung: Anfang und Ende (je 10 % der Bilder mit Rumpf)
  const idx = pelvisX.map((x, i) => (Number.isFinite(x) ? i : -1)).filter((i) => i >= 0)
  const k = Math.max(1, Math.floor(idx.length / 10))
  const first = idx.slice(0, k)
  const last = idx.slice(-k)
  const leg = median(legs)
  const travelLegs = idx.length >= 2 && leg > 0 ? Math.abs(median(last.map((i) => pelvisX[i])) - median(first.map((i) => pelvisX[i]))) / leg : NaN
  const s0 = median(first.map((i) => trunkLen[i]))
  const s1 = median(last.map((i) => trunkLen[i]))
  const scaleChange = s0 > 0 ? s1 / s0 - 1 : NaN
  let motion: RunnerMotion = 'unknown'
  if (Number.isFinite(travelLegs) && Number.isFinite(scaleChange)) {
    if (Math.abs(scaleChange) >= APPROACH_SCALE) motion = 'approaches'
    else if (travelLegs >= CROSSES_LEGS) motion = 'crosses'
    else motion = 'stays'
  }
  // Von vorn liegt die linke Körperseite rechts im Bild, von hinten links.
  // Widerspricht das dem Gesicht, ist das Video vielleicht gespiegelt.
  const sidesUncertain = (view === 'front' && leftOnRight < 0.5) || (view === 'back' && leftOnRight > 0.5)
  return { view, hipRatio, shoulderRatio, motion, travelLegs, scaleChange, faceShare, leftOnRight, sidesUncertain, frames: n }
}

/**
 * Frequenz der Beinbewegung (Doppelschritte je Sekunde in Medienzeit): die
 * Höhe des linken minus des rechten Knöchels schwingt einmal je
 * Doppelschritt, in jeder Perspektive. Gesucht ab 0,05 Hz, damit eine
 * Zeitlupe (Bewegung zu langsam für Laufen) auffällt (`slowMotionSuspect`).
 */
export function legFrequencyHz(t: ArrayLike<number>, frames: GaitPoint[][], minVisibility = 0.3): number {
  const n = Math.min(t.length, frames.length)
  const y = Float64Array.from({ length: n }, (_, i) => {
    const l = frames[i][MP.ankle.L]
    const r = frames[i][MP.ankle.R]
    return l && r && l.v >= minVisibility && r.v >= minVisibility ? r.y - l.y : NaN
  })
  const tt = Float64Array.from({ length: n }, (_, i) => t[i])
  return mainFrequency(tt, y, 0.05, 6)
}
