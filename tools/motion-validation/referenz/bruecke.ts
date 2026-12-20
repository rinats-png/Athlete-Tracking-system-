/**
 * Brücke zum echten KYDON-Code für den Referenzvergleich (R13-B).
 *
 * Wird mit esbuild gebündelt (`bruecke.mjs` lädt sie) und benutzt
 * ausschließlich die öffentliche Schnittstelle, die auch der Kamerazähler
 * der App (`CameraCounter.tsx`) nutzt: Regel aus dem Katalog, Bild für Bild
 * `stepCounter` mit `appLandmarks` (x, y, Sichtbarkeit – ohne Tiefe wie in
 * der App), am Satzende `finishCounter`, danach `counterSummary` und
 * `cameraVelocityLoss`. Die Vergleiche rechnen die Funktionen aus
 * `src/domain/motionValidation.ts`. Kein Nachbau der Zähllogik.
 */
import { CAMERA_EXERCISES } from '../../../src/data/cameraExercises'
import { appLandmarks, bestAngle, cameraVelocityLoss, counterSummary, estimateView, finishCounter, startCounter, stepCounter, velocityLossPercent, type Landmark, type Rep } from '../../../src/domain/repCounter'
import { motionModelFor } from '../../../src/domain/motionModels/models'

export { abweichung, leseBewegungsprobe, quoten, summiereZaehlung, vergleicheZaehlung, vergleichePhasen, werteProbeAus } from '../../../src/domain/motionValidation'
export { jointAngle, velocityLossPercent } from '../../../src/domain/repCounter'

export interface Bild {
  t: number
  punkte: Landmark[] | null
}

export interface Lauf {
  regel: string
  /** Zeitpunkte (s), zu denen die angezeigte Zahl gestiegen ist (wie im Prüfstand `tests/motion/zaehler.ts`). */
  ereignisse: number[]
  wdh: Rep[]
  /** Nicht gezählte Zyklen mit Urteil und Grund. */
  verworfen: { t: number; startT: number; urteil: 'passtNicht' | 'nichtBewertbar'; grund: string }[]
  /** Alle bewerteten Zyklen (gezählt und verworfen) mit den gemessenen Pflichtmerkmalen des Bewegungsmodells. */
  zyklen: { t: number; turnT: number; gezaehlt: boolean; werte: Record<string, number | null> }[]
  /** Unverglätteter Zählwinkel je Bild (besser sichtbare Seite) und Seite; null = nicht messbar. */
  winkel: (number | null)[]
  seite: (0 | 1 | null)[]
  /** Ansicht laut App (`estimateView`) je Bild. */
  ansicht: string[]
  tempoverlust: { percent: number; bandPct: number | null; withinNoise: boolean } | null
  tempoverlustRoh: number | null
  qualitaet: { fps: number | null; noiseDeg: number | null }
  modell: { stage: number; suitability: string } | null
}

export const regelIds = (): string[] => CAMERA_EXERCISES.map((r) => r.id)

export function modellStufe(id: string): number | null {
  return motionModelFor(id)?.stage ?? null
}

const merkmale = (a: { requirements: { id: string; value: number | null }[] } | null): Record<string, number | null> =>
  Object.fromEntries((a?.requirements ?? []).map((q) => [q.id, q.value]))

/** Eine Bildfolge mit einer Katalogregel zählen, so wie die App es tut. */
export function zaehleBilder(bilder: readonly Bild[], regelId: string, seitenverhaeltnis: number, mitDetails = true): Lauf {
  const regel = CAMERA_EXERCISES.find((r) => r.id === regelId)
  if (!regel) throw new Error(`Regel ${regelId} nicht im Katalog`)
  let st = startCounter(regel)
  const ereignisse: number[] = []
  const winkel: (number | null)[] = []
  const seite: (0 | 1 | null)[] = []
  const ansicht: string[] = []
  for (const b of bilder) {
    const lm = appLandmarks(b.punkte)
    const vor = st.reps.reps.length
    st = stepCounter(st, b.t, lm, seitenverhaeltnis)
    for (let j = vor; j < st.reps.reps.length; j++) ereignisse.push(b.t)
    if (mitDetails) {
      const w = bestAngle(regel.count, lm, seitenverhaeltnis)
      winkel.push(w?.angle ?? null)
      seite.push(w?.side ?? null)
      ansicht.push(estimateView(lm, seitenverhaeltnis))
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
    verworfen: s.skipped.map((c) => ({ t: c.endT, startT: c.startT, urteil: c.assessment.verdict === 'unassessable' ? 'nichtBewertbar' : 'passtNicht', grund: String(c.assessment.reason ?? '–') })),
    zyklen: [
      ...st.reps.reps.map((r) => ({ t: r.endT, turnT: r.turnT, gezaehlt: true, werte: merkmale(r.assessment) })),
      ...s.skipped.map((c) => ({ t: c.endT, turnT: c.turnT, gezaehlt: false, werte: merkmale(c.assessment) })),
    ].sort((a, b) => a.t - b.t),
    winkel,
    seite,
    ansicht,
    tempoverlust: mitDetails ? cameraVelocityLoss(st) : null,
    tempoverlustRoh: velocityLossPercent(st.reps.reps.filter((r) => r.timed)),
    qualitaet: s.quality,
    modell: s.model ? { stage: s.model.stage, suitability: s.model.suitability } : null,
  }
}
