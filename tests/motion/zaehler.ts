/**
 * Anschluss an den Kamerazähler der App (R12.3) — die EINZIGE Datei des
 * Prüfstands, die `src/domain/repCounter.ts` und den Regelkatalog benutzt.
 *
 * Seit R12.19a geht jedes Bild durch denselben produktiven Weg wie in der App
 * (`src/domain/motionSession.ts`): Vorverarbeitung mit dem Skelettmodul und
 * der Tiefenverlässlichkeit (`motionPipeline`), dann der Zähler des
 * gewählten Verfahrens. `CameraCounter.tsx` und der Prüfmodus rufen dieselben
 * Funktionen auf (`tests/motion/einWeg.spec.ts` belegt das).
 *
 * Verfahren (`verfahren`):
 * - `2d` (Standard, wie die App heute zählt): x, y, Sichtbarkeit.
 * - `raeumlich`, `adaptiv`: mit der GESCHÄTZTEN Tiefe des Tiefenrauschmodells
 *   (`zGeschaetzt`, `tiefe.ts`).
 * - `obergrenze`: räumlich mit der rauschfreien Tiefe des Generators — nur
 *   als theoretische Obergrenze auszuweisen, nie als Ergebnis.
 * `mitTiefe` (bis R12.18) ist `obergrenze`.
 *
 * Gemessen wird wie in der App: Zeitpunkt, zu dem die Zahl springt, die
 * Wiederholungen am Satzende und die NICHT gezählten Zyklen mit Urteil und
 * Grund (`counterSummary`).
 *
 * Seit R12.2 wählt `cameraRuleFor` keine Muster-Regel mehr: geprüft werden nur
 * die Regeln, die die App wählen kann — der Katalog. Der Stand vor R12.2 liegt
 * eingefroren in `docs/r12/verwechslungsmatrix-r11.json`.
 */
import { CAMERA_EXERCISES, type AngleId, type CameraExercise } from '../../src/data/cameraExercises'
import { bestAngle, cameraOnlyId, cameraRuleFor, counterSummary, countUnit, missingPoints, type Rep } from '../../src/domain/repCounter'
import { stepPipeline, startPipeline, type EvalMethod, type PipelineParams, type PoseInput, type PreparedFrame } from '../../src/domain/motionPipeline'
import { countPrepared, finishSession, mainCounter, startSession } from '../../src/domain/motionSession'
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

export type Verfahren = EvalMethod | 'obergrenze'

/** Ein Bild des Generators, wie die Erkennung es liefert (`detectPose`): mit geschätzter bzw. (Obergrenze) wahrer Tiefe. */
export function eingabe(a: Aufnahme, i: number, verfahren: Verfahren = '2d'): PoseInput {
  const b = a.bilder[i]
  const rein = verfahren === 'obergrenze'
  return { t: b.t, aspect: a.seitenverhaeltnis, image: b.punkte ? b.punkte.map((p) => ({ x: p.x, y: p.y, z: rein ? p.z : (p.zGeschaetzt ?? null), visibility: p.visibility })) : null, world: null }
}

/**
 * Die Vorverarbeitung hängt nicht an der Regel: je Aufnahme, Verfahren (und
 * abweichenden Parametern, nur Kalibrierläufe) einmal — gleiches Ergebnis, nur schneller.
 */
const vorrat = new WeakMap<Aufnahme, Map<string, PreparedFrame[]>>()
export function vorverarbeitet(a: Aufnahme, verfahren: Verfahren = '2d', pipeline?: Partial<PipelineParams>): PreparedFrame[] {
  let m = vorrat.get(a)
  if (!m) vorrat.set(a, (m = new Map()))
  // 2D, räumlich und adaptiv sehen dieselbe Eingabe (geschätzte Tiefe) — ein Lauf liefert die Punkte aller drei.
  const eingang = verfahren === 'obergrenze' ? 'obergrenze' : 'geschaetzt'
  const key = pipeline ? `${eingang}|${JSON.stringify(pipeline)}` : eingang
  let out = m.get(key)
  if (!out) {
    let s = startPipeline(pipeline ?? {})
    out = a.bilder.map((_, i) => {
      const r = stepPipeline(s, eingabe(a, i, verfahren))
      s = r.state
      return r.frame
    })
    m.set(key, out)
  }
  return out
}

/** Eine Aufnahme mit einer Regel durch den produktiven Weg schicken (Standard 2D wie in der App). */
export function zaehle(a: Aufnahme, r: Regel, mitWinkel = false, opt: { mitTiefe?: boolean; verfahren?: Verfahren; pipeline?: Partial<PipelineParams>; partialShare?: number | null } = {}): Zaehllauf {
  const verfahren: Verfahren = opt.verfahren ?? (opt.mitTiefe ? 'obergrenze' : '2d')
  const methode: EvalMethod = verfahren === 'obergrenze' ? 'raeumlich' : verfahren
  const frames = vorverarbeitet(a, verfahren, opt.pipeline)
  // Dieselben Schritte wie `stepSession` in der App: vorverarbeitetes Bild → `countPrepared`, am Ende `finishSession`.
  // `partialShare`: nur für die Vorher-Nachher-Messung des Teilwiederholungsschutzes (R13.22-T); sonst der Weg der App.
  let s = startSession(r.regel, { method: methode, ...(opt.partialShare !== undefined ? { partialShare: opt.partialShare } : {}) })
  const ereignisse: number[] = []
  const fehlend: boolean[] = []
  const winkel: (number | null)[] = []
  const seite: (0 | 1 | null)[] = []
  for (const f of frames) {
    const lm = f.points[methode]
    const vor = mainCounter(s).reps.reps.length
    s = countPrepared(s, f)
    const nach = mainCounter(s).reps.reps.length
    for (let j = vor; j < nach; j++) ereignisse.push(f.t)
    fehlend.push(lm == null || missingPoints(r.regel, lm).length > 0)
    if (mitWinkel) {
      const w = bestAngle(r.winkel, lm, f.aspect, methode !== '2d')
      winkel.push(w?.angle ?? null)
      seite.push(w?.side ?? null)
    }
  }
  const vorEnde = mainCounter(s).reps.reps.length
  const st = mainCounter(finishSession(s))
  const ende = a.bilder.length ? a.bilder[a.bilder.length - 1].t : 0
  for (let j = vorEnde; j < st.reps.reps.length; j++) ereignisse.push(ende)
  const verworfen: Verworfen[] = counterSummary(st).skipped.map((c) => ({
    t: c.endT,
    urteil: c.assessment.verdict === 'unassessable' ? 'nichtBewertbar' : 'passtNicht',
    grund: c.assessment.reason ?? '–',
  }))
  return { regel: r.id, ereignisse, wdh: st.reps.reps, nachzaehlung: st.reps.reps.length - vorEnde, fehlend, winkel, seite, verworfen }
}
