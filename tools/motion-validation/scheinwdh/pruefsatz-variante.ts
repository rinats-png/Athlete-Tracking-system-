/**
 * R13.22-S · Variante für den Mehrfach-Prüfsatz (R13.20-V) und die Brücken der Entwicklungsdaten:
 * der Kamerazähler der App wie in `mehrfach/kydon-variante.ts`, aber mit Wahl, ob die Zyklus-Ruhe
 * (`src/domain/cycleStability.ts`) gilt.
 *
 *   KYDON_RUHE=aus  → Stand vor R13.22-S: die als «unruhig» verworfenen Zyklen zählen wieder
 *                     (Ereignis am Ende des Zyklus); alles andere ist derselbe Code.
 *   sonst           → Produktstand.
 *
 * So stehen «vorher» und «nachher» auf demselben Quellstand und derselben Zuordnung (kein zweiter Zähler).
 */
import { CAMERA_EXERCISES } from '@kydon/data/cameraExercises'
import * as rc from '@kydon/domain/repCounter'

/** Wird bei jedem Zählen gelesen (nicht beim Laden), damit ein Prozess beide Stände nacheinander zählen kann. */
const ohneRuhe = (): boolean => typeof process !== 'undefined' && process.env?.KYDON_RUHE === 'aus'
export const name = 'ruhe-waehlbar'

export function regelIds(): string[] {
  return CAMERA_EXERCISES.map((r) => r.id)
}

export function zaehle(bilder: readonly { t: number; punkte: rc.Landmark[] | null }[], o: { regel: string; seitenverhaeltnis: number }) {
  const regel = CAMERA_EXERCISES.find((r) => r.id === o.regel)
  if (!regel) throw new Error(`Regel ${o.regel} nicht im Katalog dieses Stands`)
  let st = rc.startCounter(regel)
  const zeiten: number[] = []
  for (const b of bilder) {
    const vor = st.reps.reps.length
    st = rc.stepCounter(st, b.t, rc.appLandmarks(b.punkte), o.seitenverhaeltnis)
    for (let j = vor; j < st.reps.reps.length; j++) zeiten.push(b.t)
  }
  const vorEnde = st.reps.reps.length
  st = rc.finishCounter(st)
  const ende = bilder.length ? bilder[bilder.length - 1].t : 0
  for (let j = vorEnde; j < st.reps.reps.length; j++) zeiten.push(ende)
  type W = { startT: number; turnT: number | null; endT: number; t: number }
  let wdh: W[] = st.reps.reps.map((r, i) => ({ startT: r.startT, turnT: r.turnT ?? null, endT: r.endT, t: zeiten[i] }))
  let verworfen = rc.counterSummary(st).skipped
  if (ohneRuhe()) {
    const unruhig = verworfen.filter((c) => c.assessment.reason === 'unstable')
    verworfen = verworfen.filter((c) => c.assessment.reason !== 'unstable')
    wdh = [...wdh, ...unruhig.map((c) => ({ startT: c.startT, turnT: c.turnT ?? null, endT: c.endT, t: c.endT }))].sort((a, b) => a.t - b.t)
  }
  const nb = verworfen.filter((c) => c.assessment.verdict === 'unassessable')
  return {
    ereignisse: wdh.map((w) => w.t),
    wdh: wdh.map(({ startT, turnT, endT }) => ({ startT, turnT, endT })),
    abgelehnt: wdh.length === 0 && nb.length > 0 ? String(nb[0].assessment.reason ?? '–') : null,
    verworfen: verworfen.map((c) => ({ t: c.endT, urteil: c.assessment.verdict === 'unassessable' ? 'nichtBewertbar' : 'passtNicht', grund: String(c.assessment.reason ?? '–') })),
  }
}
