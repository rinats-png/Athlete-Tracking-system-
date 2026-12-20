/**
 * Variante «KYDON» für den Mehrfach-Prüfsatz (R13.20-V): der Kamerazähler
 * der App, unverändert, über dieselbe öffentliche Schnittstelle wie
 * `CameraCounter.tsx` (Regel aus dem Katalog, Bild für Bild `stepCounter`
 * mit `appLandmarks`, am Satzende `finishCounter`).
 *
 * `@kydon/…` zeigt beim Bündeln auf `src/` eines wählbaren Repository-Stands
 * (`variante.mjs`, Schalter `--kydon-wurzel`). So läuft dieselbe Brücke gegen
 * den aktuellen Stand und gegen ältere Stände (z. B. vor R12.19). Darum nur
 * Funktionen, die es in beiden gibt; `counterSummary` ist optional.
 *
 * Schnittstelle jeder Variante (siehe docs/r13/r13-20-mehrfach.md §6):
 *   zaehle(bilder, { regel, seitenverhaeltnis }) → { ereignisse, wdh, abgelehnt, verworfen }
 */
import { CAMERA_EXERCISES } from '@kydon/data/cameraExercises'
import * as rc from '@kydon/domain/repCounter'

export const name = 'kydon'

interface Punkt {
  x: number
  y: number
  visibility?: number
}

export function regelIds(): string[] {
  return CAMERA_EXERCISES.map((r) => r.id)
}

export function zaehle(bilder: readonly { t: number; punkte: Punkt[] | null }[], o: { regel: string; seitenverhaeltnis: number }) {
  const regel = CAMERA_EXERCISES.find((r) => r.id === o.regel)
  if (!regel) throw new Error(`Regel ${o.regel} nicht im Katalog dieses Stands`)
  let st = rc.startCounter(regel)
  const ereignisse: number[] = []
  for (const b of bilder) {
    const lm = rc.appLandmarks(b.punkte as rc.Landmark[] | null)
    const vor = st.reps.reps.length
    st = rc.stepCounter(st, b.t, lm, o.seitenverhaeltnis)
    for (let j = vor; j < st.reps.reps.length; j++) ereignisse.push(b.t)
  }
  const vorEnde = st.reps.reps.length
  st = rc.finishCounter(st)
  const ende = bilder.length ? bilder[bilder.length - 1].t : 0
  for (let j = vorEnde; j < st.reps.reps.length; j++) ereignisse.push(ende)
  // counterSummary gibt es erst seit R12.2; ältere Stände liefern keine verworfenen Zyklen.
  const zus = (rc as unknown as { counterSummary?: (s: unknown) => { skipped: { endT: number; assessment: { verdict: string; reason?: string | null } }[] } }).counterSummary
  const verworfen = zus ? zus(st).skipped.map((c) => ({ t: c.endT, urteil: c.assessment.verdict === 'unassessable' ? 'nichtBewertbar' : 'passtNicht', grund: String(c.assessment.reason ?? '–') })) : []
  // Bewusst abgelehnt: nichts gezählt und mindestens ein Zyklus als «nicht bewertbar» verworfen (z. B. Ansicht).
  const nb = verworfen.filter((v) => v.urteil === 'nichtBewertbar')
  const abgelehnt = ereignisse.length === 0 && nb.length > 0 ? nb[0].grund : null
  return {
    ereignisse,
    wdh: st.reps.reps.map((r) => ({ startT: r.startT, turnT: r.turnT ?? null, endT: r.endT })),
    abgelehnt,
    verworfen,
  }
}
