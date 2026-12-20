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
 * ihren Messwerten am Satzende und — seit R12.2 — die NICHT gezählten
 * Zyklen mit Urteil und Grund (`counterSummary`).
 *
 * Wie in der App bekommt der Zähler nur x, y und Sichtbarkeit
 * (`appLandmarks`): Die App gibt die Tiefe nicht weiter
 * (bewegungsmodelle.md §9 Nr. 6). Bis R12.18 bekam der Prüfstand die
 * rauschfreie Tiefe des Generators und ordnete schräge Aufnahmen darum
 * anders ein als die App. `mitTiefe` zählt wie mit weitergegebener Tiefe —
 * nur zur Bewertung jenes Vorschlags, und mit der Tiefe des Generators
 * (ohne Rauschen) eine obere Schranke.
 *
 * Seit R12.2 wählt `cameraRuleFor` keine Muster-Regel mehr (kein Rückfall
 * auf `patternRule`): geprüft werden nur die Regeln, die die App wählen kann
 * — der Katalog. Der Stand vor R12.2 (mit den vier Muster-Regeln) liegt
 * eingefroren in `docs/r12/verwechslungsmatrix-r11.json`.
 */
import { CAMERA_EXERCISES, type AngleId, type CameraExercise } from '../../src/data/cameraExercises'
import { appLandmarks, bestAngle, cameraOnlyId, cameraRuleFor, counterSummary, countUnit, finishCounter, missingPoints, startCounter, stepCounter, type Landmark, type Rep } from '../../src/domain/repCounter'
import type { Aufnahme } from './aufnahme'
import type { Bibliotheksbezug } from './uebungen'

export interface Regel {
  /** Kennung der Regel (Katalog-Id). */
  id: string
  /** Zählgröße der Regel (nur zur Auswertung von Winkel und Tempo). */
  winkel: AngleId
  /** Einheit der Zählgröße: Grad (Gelenkwinkel) oder Prozent (Höhe, Abstand; kein 3D-Gegenstück im Generator). */
  einheit: 'grad' | 'prozent'
  regel: CameraExercise
}

const alsRegel = (r: CameraExercise): Regel => ({ id: r.id, winkel: r.count, einheit: countUnit(r) === 'deg' ? 'grad' : 'prozent', regel: r })

/** Alle Regeln, mit denen die App zählen kann: der Katalog. */
export function alleRegeln(): Regel[] {
  return CAMERA_EXERCISES.map(alsRegel)
}

/** Die Regel, die die App für eine Bibliotheksübung wählt (wie im Satz-Log); null = nicht zählbar. */
export function regelFuer(b: Bibliotheksbezug): Regel | null {
  const r = b.kamera ? cameraRuleFor(cameraOnlyId(b.kamera)) : cameraRuleFor(b.id, b.muster)
  return r ? alsRegel(r) : null
}

/** Ein nicht gezählter Zyklus: Urteil des Bewegungsmodells und Grund. */
export interface Verworfen {
  /** Zeitpunkt, zu dem der Zyklus abgeschlossen war (Zeitbasis des Zählers). */
  t: number
  urteil: 'passtNicht' | 'nichtBewertbar'
  grund: string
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
  /** Nicht gezählte Zyklen mit Urteil und Grund (leer ohne Bewegungsmodell). */
  verworfen: Verworfen[]
}

/** Eine Aufnahme mit einer Regel durch den Zähler schicken (ohne Tiefe wie in der App; `mitTiefe` s. oben). */
export function zaehle(a: Aufnahme, r: Regel, mitWinkel = false, opt: { mitTiefe?: boolean } = {}): Zaehllauf {
  let st = startCounter(r.regel)
  const ereignisse: number[] = []
  const fehlend: boolean[] = []
  const winkel: (number | null)[] = []
  const seite: (0 | 1 | null)[] = []
  for (const b of a.bilder) {
    const lm = opt.mitTiefe ? (b.punkte as Landmark[] | null) : appLandmarks(b.punkte as Landmark[] | null)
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
  const verworfen: Verworfen[] = counterSummary(st).skipped.map((c) => ({
    t: c.endT,
    urteil: c.assessment.verdict === 'unassessable' ? 'nichtBewertbar' : 'passtNicht',
    grund: c.assessment.reason ?? '–',
  }))
  return { regel: r.id, ereignisse, wdh: st.reps.reps, nachzaehlung: st.reps.reps.length - vorEnde, fehlend, winkel, seite, verworfen }
}
