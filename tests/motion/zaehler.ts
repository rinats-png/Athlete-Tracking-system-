/**
 * Anschluss an den Kamerazähler der App (R12.3) — die EINZIGE Datei des
 * Prüfstands, die `src/domain/repCounter.ts` und den Regelkatalog benutzt,
 * und zwar nur über die öffentliche Schnittstelle, die auch
 * `CameraCounter.tsx` nutzt: Regel wählen (`cameraRuleFor`), Bild für Bild
 * `stepCounter`, am Satzende `finishCounter`. Ändert sich die Schnittstelle
 * (Paket R12.2), wird nur diese Datei angepasst.
 *
 * Gemessen wird wie in der App: Zeitpunkt, zu dem die Zahl springt (dann
 * spricht und zeigt die App die neue Zahl), plus die Wiederholungen mit
 * ihren Messwerten am Satzende.
 */
import { CAMERA_EXERCISES, type AngleId, type CameraExercise } from '../../src/data/cameraExercises'
import { bestAngle, cameraOnlyId, cameraRuleFor, finishCounter, missingPoints, patternRule, startCounter, stepCounter, type Landmark, type Rep, type RepPattern } from '../../src/domain/repCounter'
import type { Aufnahme } from './aufnahme'
import type { Bibliotheksbezug } from './uebungen'

export interface Regel {
  /** Kennung der Regel (Katalog-Id oder `pattern_<muster>`). */
  id: string
  /** Zählender Winkel der Regel (nur zur Auswertung von Winkel und Tempo). */
  winkel: AngleId
  regel: CameraExercise
}

const MUSTER: RepPattern[] = ['squat', 'hinge', 'push', 'pull']

/** Alle Regeln, mit denen die App zählen kann: Katalog plus die vier Muster-Rückfälle. */
export function alleRegeln(): Regel[] {
  const katalog = CAMERA_EXERCISES.map((r) => ({ id: r.id, winkel: r.count, regel: r }))
  const muster = MUSTER.map((m) => {
    const r = patternRule(m)
    return { id: r.id, winkel: r.count, regel: r }
  })
  return [...katalog, ...muster]
}

/** Die Regel, die die App für eine Bibliotheksübung wählt (wie im Satz-Log); null = nicht zählbar. */
export function regelFuer(b: Bibliotheksbezug): Regel | null {
  const r = b.kamera ? cameraRuleFor(cameraOnlyId(b.kamera)) : cameraRuleFor(b.id, b.muster)
  return r ? { id: r.id, winkel: r.count, regel: r } : null
}

export interface Zaehllauf {
  regel: string
  /** Zeitpunkte (s), zu denen die angezeigte Zahl gestiegen ist. */
  ereignisse: number[]
  /** Wiederholungen mit Messwerten nach Satzende. */
  wdh: Rep[]
  /** Zeitpunkte nach Satzende, die erst `finishCounter` gezählt hat (letzte Wdh). */
  nachzaehlung: number
  /** Bilder, in denen ein Punkt der Regel fehlte (nicht erkannt), je Zeitpunkt. */
  fehlend: boolean[]
  /** Geschätzter Zählwinkel je Bild (besser sichtbare Seite), null = nicht messbar. */
  winkel: (number | null)[]
  /** Seite, von der der Winkel stammt (0 = links), je Bild; null = nicht messbar. */
  seite: (0 | 1 | null)[]
}

/** Eine Aufnahme mit einer Regel durch den Zähler schicken. */
export function zaehle(a: Aufnahme, r: Regel, mitWinkel = false): Zaehllauf {
  let st = startCounter(r.regel)
  const ereignisse: number[] = []
  const fehlend: boolean[] = []
  const winkel: (number | null)[] = []
  const seite: (0 | 1 | null)[] = []
  for (const b of a.bilder) {
    const lm = b.punkte as Landmark[] | null
    const vor = st.reps.reps.length
    st = stepCounter(st, b.t, lm, a.seitenverhaeltnis)
    const nach = st.reps.reps.length
    for (let j = vor; j < nach; j++) ereignisse.push(b.t)
    fehlend.push(lm == null || missingPoints(r.regel, lm).length > 0)
    if (mitWinkel) {
      const w = bestAngle(r.winkel, lm, a.seitenverhaeltnis)
      winkel.push(w?.angle ?? null)
      seite.push(w?.side ?? null)
    }
  }
  const vorEnde = st.reps.reps.length
  st = finishCounter(st)
  const ende = a.bilder.length ? a.bilder[a.bilder.length - 1].t : 0
  for (let j = vorEnde; j < st.reps.reps.length; j++) ereignisse.push(ende)
  return { regel: r.id, ereignisse, wdh: st.reps.reps, nachzaehlung: st.reps.reps.length - vorEnde, fehlend, winkel, seite }
}
