/**
 * Brücke zum App-Zähler für R13.21-C (Konfidenz-Ablation). Unverändert die
 * Kette der Benchmark-Seite (`inference/seite/appAdapter.ts`, Teil «zählen»):
 * Regel wie die App sie wählt (`cameraRuleFor` bzw. Katalog-Id), je Bild
 * `appLandmarks` → `stepCounter`, am Satzende `finishCounter` → `counterSummary`.
 * Biomechanik-Merkmale, Aufstellhilfe und Qualität bleiben weg: sie zählen
 * nicht mit (`stepCounter` sieht nur Punkte, Zeit und Seitenverhältnis).
 *
 * `@kydon/…` zeigt beim Bündeln auf `src/` (esbuild, `mehrfach/variante.mjs`).
 */
import { CAMERA_EXERCISE_BY_ID } from '@kydon/data/cameraExercises'
import * as rc from '@kydon/domain/repCounter'
import type { CameraExercise } from '@kydon/data/cameraExercises'

export interface Bild {
  /** Zeit in Sekunden (wie der Zähler sie bekommt: ms / 1000). */
  t: number
  /** 33 Punkte (x, y, Sichtbarkeit) oder null ohne Person. */
  punkte: { x: number; y: number; visibility?: number }[] | null
  aspect: number
}

export interface Zyklus {
  startT: number
  turnT: number
  endT: number
  urteil: string
  grund: string | null
  sichtbarkeit: number | null
  werte: Record<string, number | null>
}

export interface Lauf {
  regel: string
  anzahl: number
  ereignisse: number[]
  wdh: Zyklus[]
  verworfen: Zyklus[]
  unassessable: Record<string, number>
  rejected: Record<string, number>
}

export function regelFuer(id: string): CameraExercise {
  const r = rc.cameraRuleFor(id) ?? CAMERA_EXERCISE_BY_ID.get(id) ?? null
  if (!r) throw new Error(`Keine Regel für «${id}»`)
  return r
}

type Bewertung = { verdict: string; reason?: string | null; quality?: { visibility: number | null } | null; requirements?: { id: string; value: number | null }[] } | null

const zyklus = (c: { startT: number; turnT: number; endT: number; assessment: Bewertung }): Zyklus => ({
  startT: c.startT,
  turnT: c.turnT,
  endT: c.endT,
  urteil: c.assessment?.verdict ?? 'ohneModell',
  grund: c.assessment?.reason ?? null,
  sichtbarkeit: c.assessment?.quality?.visibility ?? null,
  werte: Object.fromEntries((c.assessment?.requirements ?? []).map((q) => [q.id, q.value])),
})

export function zaehle(bilder: readonly Bild[], regelId: string): Lauf {
  const regel = regelFuer(regelId)
  let st = rc.startCounter(regel)
  const ereignisse: number[] = []
  let letzte = 0
  for (const b of bilder) {
    const lm = rc.appLandmarks(b.punkte as rc.Landmark[] | null)
    const vor = st.reps.reps.length
    st = rc.stepCounter(st, b.t, lm, b.aspect)
    for (let j = vor; j < st.reps.reps.length; j++) ereignisse.push(b.t)
    letzte = b.t
  }
  const vorEnde = st.reps.reps.length
  const fertig = rc.finishCounter(st)
  for (let j = vorEnde; j < fertig.reps.reps.length; j++) ereignisse.push(letzte)
  const s = rc.counterSummary(fertig)
  return {
    regel: s.ruleId,
    anzahl: s.reps.length,
    ereignisse,
    wdh: s.reps.map((r) => zyklus(r as never)),
    verworfen: s.skipped.map((c) => zyklus(c as never)),
    unassessable: { ...s.unassessable } as Record<string, number>,
    rejected: { ...s.rejected } as Record<string, number>,
  }
}
