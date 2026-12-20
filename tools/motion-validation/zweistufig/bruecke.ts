/**
 * Brücke für R13.22-N: der unveränderte App-Zähler (`stepCounter`/`finishCounter`,
 * wie `mehrfach/kydon-variante.ts`) und je gezähltem Zyklus die Stufe-1-Merkmale
 * aus `merkmale.ts`. Verworfene Zyklen werden mitgeliefert (mit Grund), damit die
 * Ursachenmatrix zeigt, welche Regel eine Bewegung durchgelassen hat.
 *
 * Nur Beobachtung: der Zähler wird nicht verändert; `stufe1.mjs` entscheidet
 * danach aus dem Zwischenspeicher, welche Zählungen bestehen bleiben.
 */
import { CAMERA_EXERCISES } from '@kydon/data/cameraExercises'
import * as rc from '@kydon/domain/repCounter'
import { fensterMerkmale, type Bild, type Merkmale } from './merkmale'

export { MERKMAL_VERSION, fensterMerkmale } from './merkmale'

export interface ZyklusAusgabe {
  startT: number
  turnT: number
  endT: number
  rom: number
  bottom: number
  top: number
  seite: number | null
  /** Anteil der Bilder im Zyklus, in denen die gebundene Seite 0 bzw. 1 war. */
  urteil: 'gezaehlt' | 'verworfen'
  grund: string | null
  sichtbarkeit: number | null
  ansicht: string | null
  ansichtAnteil: number | null
  /** Pflichtmerkmale: [Kennung, Wert, erfüllt]. */
  merkmale: [string, number | null, boolean | null][]
  m: Merkmale | null
}

export function regelInfo(id: string) {
  const r = CAMERA_EXERCISES.find((x) => x.id === id)
  return r ? { id: r.id, zaehlt: r.count, richtung: r.direction, ansicht: r.view, minGrad: r.minAmplitudeDeg } : null
}

export function analysiere(bilder: readonly Bild[], o: { regel: string; seitenverhaeltnis: number }): { gezaehlt: ZyklusAusgabe[]; verworfen: ZyklusAusgabe[]; seiten: number[]; ereignisse: number[] } {
  const regel = CAMERA_EXERCISES.find((r) => r.id === o.regel)
  if (!regel) throw new Error(`Regel ${o.regel} nicht im Katalog`)
  let st = rc.startCounter(regel)
  const ereignisse: number[] = []
  const seiten: number[] = []
  for (const b of bilder) {
    const lm = rc.appLandmarks(b.punkte as rc.Landmark[] | null)
    const vor = st.reps.reps.length
    st = rc.stepCounter(st, b.t, lm, o.seitenverhaeltnis)
    for (let j = vor; j < st.reps.reps.length; j++) ereignisse.push(b.t)
    seiten.push(st.side ? st.side.side : -1)
  }
  const vorEnde = st.reps.reps.length
  st = rc.finishCounter(st)
  const ende = bilder.length ? bilder[bilder.length - 1].t : 0
  for (let j = vorEnde; j < st.reps.reps.length; j++) ereignisse.push(ende)
  const zyk = (c: { startT: number; turnT: number; endT: number; romDeg: number; bottomDeg?: number; topDeg?: number; assessment: rc.Rep['assessment'] }, urteil: 'gezaehlt' | 'verworfen'): ZyklusAusgabe => {
    const a = c.assessment
    // gebundene Seite im Zyklus (Mehrheit der Bilder)
    let n0 = 0
    let n1 = 0
    bilder.forEach((b, i) => {
      if (b.t >= c.startT && b.t <= c.endT) (seiten[i] === 0 ? n0++ : seiten[i] === 1 ? n1++ : 0)
    })
    return {
      startT: c.startT,
      turnT: c.turnT,
      endT: c.endT,
      rom: Math.round(c.romDeg * 10) / 10,
      bottom: Math.round((c.bottomDeg ?? 0) * 10) / 10,
      top: Math.round((c.topDeg ?? 0) * 10) / 10,
      seite: n0 + n1 === 0 ? null : n0 >= n1 ? 0 : 1,
      urteil,
      grund: a ? (a.reason ? String(a.reason) : null) : null,
      sichtbarkeit: a?.quality.visibility != null ? Math.round(a.quality.visibility * 100) / 100 : null,
      ansicht: a?.quality.view ?? null,
      ansichtAnteil: a ? Math.round(a.quality.viewShare * 100) / 100 : null,
      merkmale: a ? a.requirements.map((q) => [q.id, q.value, q.met] as [string, number | null, boolean | null]) : [],
      m: fensterMerkmale(bilder, o.seitenverhaeltnis, c.startT, c.endT),
    }
  }
  const zus = rc.counterSummary(st)
  return { gezaehlt: st.reps.reps.map((r) => zyk(r, 'gezaehlt')), verworfen: zus.skipped.map((c) => zyk(c, 'verworfen')), seiten, ereignisse }
}
