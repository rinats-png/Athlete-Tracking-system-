/**
 * Hinweiskatalog der Technikfeedback-Engine (R12.8) — als Daten.
 *
 * Jeder Hinweis nennt Auslöser, Mindestqualität, ob er über dem Messfehler
 * liegen muss, wie oft er sich bestätigen muss, Ruhezeit, Priorität,
 * Konfliktgruppe, Kanäle und Zeitpunkte. Doku mit Begründung jeder Zahl:
 * docs/r12/technikfeedback.md §2.
 *
 * ALLE ZAHLEN HIER SIND GESTALTUNGS- ODER ERKENNUNGSPARAMETER, keine Normen
 * über Menschen, keine Idealwerte, keine Grenzwerte für Technik. Wo eine Zahl
 * aus dem Bestand kommt (Erkennung, Bewegungsmodell), steht das dabei.
 *
 * Technikurteile entstehen nur aus einem Kriterium mit Quelle
 * (`TechniqueCriterion` im Regelkatalog der Kamera) und tragen dessen
 * Prüfstatus; ungeprüft plant sie die Engine nur im Vorschaubau
 * (`plan.ts`, CLAUDE.md Regel 11).
 *
 * Rein: keine Logik außer Nachschlagen.
 */
import type { TechniqueCriterion } from '@/data/cameraExercises'
import { MIN_MEAN_VISIBILITY } from '@/domain/motionModels/evaluate'
import type { HintId, HintSpec } from './types'

/**
 * Mindestqualität einer Wiederholung für Beobachtungen: dieselbe Grenze, unter
 * der das Bewegungsmodell einen Zyklus «nicht bewertbar» nennt (mittlere
 * Sichtbarkeit der benötigten Punkte, `MIN_MEAN_VISIBILITY` = 0,6,
 * R12.2, Erkennungsparameter, nicht vermessen). Für `FeatureValue.quality`
 * (R12.6) gilt dieselbe Grenze, bis R12.6 eine eigene begründet.
 */
export const MIN_OBSERVATION_QUALITY = MIN_MEAN_VISIBILITY

/**
 * Bestätigung über zwei aufeinanderfolgende Wiederholungen bzw. Zyklen.
 * Gestaltungsparameter: eine einzelne Wiederholung kann ein Ausreißer der
 * Erkennung sein; drei würden in üblichen Sätzen von fünf bis acht
 * Wiederholungen (die ersten zwei sind die Referenz) den Hinweis bis ans
 * Satzende schieben.
 */
export const CONFIRM_REPS = 2

/**
 * Licht: zwei Sekunden ohne Unterbrechung zu dunkel. Gestaltungsparameter:
 * ein kurzer Schatten (Arm vor dem Gesicht, Drehung) soll keinen Hinweis
 * auslösen. Die Helligkeitsgrenze selbst ist die der Aufstellhilfe
 * (`CameraCounter`, Bestand R11, nicht vermessen).
 */
export const LIGHT_HOLD_S = 2

/**
 * Ruhezeit eines Aufnahmehinweises: 20 s. Besteht das Problem weiter, kommt
 * der Hinweis höchstens alle 20 s wieder — selten genug, um nicht zu nerven,
 * oft genug, dass ein länger verdecktes Gelenk nicht unbemerkt bleibt.
 * Gestaltungsparameter.
 */
export const CAPTURE_COOLDOWN_S = 20

/**
 * Mindestabstand zweier Hinweise im Satz: 8 s. Eine Wiederholung dauert
 * meist 2–4 s, ein gesprochener Hinweis 2–3 s; so liegen mindestens zwei
 * Wiederholungen zwischen zwei Hinweisen. Gestaltungsparameter.
 */
export const MIN_GAP_S = 8

/**
 * Höchstens zwei Hinweise je Satz während des Satzes; alles Weitere steht in
 * der Zusammenfassung. Hintergrund (Motorik-Lernforschung, keine Zahl daraus):
 * häufige Rückmeldung nach jedem Versuch hilft während der Übung, kann aber
 * das Behalten verschlechtern; zusammengefasste Rückmeldung nach einer Folge
 * von Versuchen schneidet im Behaltenstest besser ab (Salmoni, Schmidt &
 * Walter 1984; Schmidt, Young, Swinnen & Shapiro 1989). Gestaltungsparameter.
 */
export const MAX_IN_SET = 2

/** So lange (s) steht ein Hinweis im Bild. Gestaltungsparameter (Lesezeit eines kurzen Satzes). */
export const HINT_DISPLAY_S = 4

/**
 * «Knapp über dem Messfehler»: die Abweichung ist größer als die
 * Unsicherheit, aber höchstens doppelt so groß. Dann sagt der Text
 * «vermutlich». Gestaltungsparameter für die Formulierung, keine Schwelle
 * für das Ob.
 */
export const UNCERTAIN_FACTOR = 2

/**
 * Vergleich mit früheren Einheiten: der Satz braucht mindestens drei
 * Wiederholungen mit belastbarer Messung (Mittelwert statt Einzelwert).
 * Gestaltungsparameter.
 */
export const HISTORY_MIN_REPS = 3

const STAGE_SYNTH = 3 as const

const capture = (o: Pick<HintSpec, 'id' | 'trigger' | 'confirm' | 'priority' | 'group' | 'why' | 'textKey' | 'source'>): HintSpec => ({
  version: '1.0.0',
  kind: 'capture',
  minQuality: 0,
  beyondError: false,
  cooldownS: CAPTURE_COOLDOWN_S,
  channels: ['visual', 'tone', 'speech'],
  moments: ['inSet', 'rest', 'afterSet'],
  stage: STAGE_SYNTH,
  ...o,
})

const observation = (o: Pick<HintSpec, 'id' | 'trigger' | 'priority' | 'group' | 'why' | 'textKey' | 'source'> & Partial<HintSpec>): HintSpec => ({
  version: '1.0.0',
  kind: 'observation',
  minQuality: MIN_OBSERVATION_QUALITY,
  beyondError: true,
  confirm: { reps: CONFIRM_REPS },
  // Eine Beobachtung gegen den Satzbeginn ändert sich im selben Satz nicht mehr: höchstens einmal.
  cooldownS: Infinity,
  channels: ['visual', 'tone', 'speech'],
  moments: ['inSet', 'rest', 'afterSet'],
  stage: STAGE_SYNTH,
  ...o,
})

export const HINT_CATALOG: readonly HintSpec[] = [
  capture({
    id: 'capture.light',
    source: 'quality',
    trigger: 'Mittlere Bildhelligkeit unter der Grenze der Aufstellhilfe, ohne Unterbrechung.',
    confirm: { seconds: LIGHT_HOLD_S },
    priority: 90,
    group: 'capture.light',
    why: 'Licht ist oft die Ursache verdeckter Punkte und sinkender Bildrate; daher vor Sichtbarkeit und Bildzahl.',
    textKey: 'feedback.hint.light',
  }),
  capture({
    id: 'capture.viewSide',
    source: 'cycle',
    trigger: 'Zyklen «nicht bewertbar» wegen Ansicht (Bewegungsmodell: ≥ 60 % der Bilder frontal), Regel verlangt seitlich.',
    confirm: { reps: CONFIRM_REPS },
    priority: 85,
    group: 'capture.view',
    why: 'Die Ansicht entscheidet das Bewegungsmodell (`VIEW_CONFLICT_SHARE`, R12.2); hier nur die Bestätigung über zwei Zyklen.',
    textKey: 'feedback.hint.viewSide',
  }),
  capture({
    id: 'capture.viewFront',
    source: 'cycle',
    trigger: 'Zyklen «nicht bewertbar» wegen Ansicht, Regel verlangt von vorn.',
    confirm: { reps: CONFIRM_REPS },
    priority: 85,
    group: 'capture.view',
    why: 'Wie seitlich; beide in einer Konfliktgruppe (nie «seitlich» und «frontal» nacheinander).',
    textKey: 'feedback.hint.viewFront',
  }),
  capture({
    id: 'capture.visibility',
    source: 'cycle',
    trigger: 'Zyklen «nicht bewertbar» (verdeckt, Erkennung unsicher) oder gezählte Wiederholungen ohne belastbare Zeit (Lücke in der Erkennung).',
    confirm: { reps: CONFIRM_REPS },
    priority: 80,
    group: 'capture.visibility',
    why: 'Gründe und Grenzen aus dem Bestand (`MIN_MEAN_VISIBILITY` 0,6, `MAX_TIMED_GAP_S`); genannt werden die Punkte der fehlenden Merkmale bzw. des Zählwinkels.',
    textKey: 'feedback.hint.visibility',
  }),
  capture({
    id: 'capture.fewFrames',
    source: 'cycle',
    trigger: 'Zyklen «nicht bewertbar», weil zu wenige Bilder mit Körperpunkten (`MIN_CYCLE_FRAMES`).',
    confirm: { reps: CONFIRM_REPS },
    priority: 70,
    group: 'capture.frames',
    why: 'Bei wenig Licht senken Telefone die Bildrate (R11.9); der Text nennt Licht als möglichen Weg, keine Bewegungsänderung.',
    textKey: 'feedback.hint.fewFrames',
  }),
  observation({
    id: 'obs.tempoSlower',
    source: 'rep',
    trigger: 'Tempo (Grad/s im konzentrischen Weg) der letzten Wiederholungen unter dem Tempo des Satzbeginns (schnellere der ersten zwei), Verlust über dem Fehlerband von `cameraVelocityLoss`.',
    priority: 40,
    group: 'obs.tempo',
    why: 'Das Fehlerband ist das des Bestands (künstliche Prüfung mit gemessenen Bildabständen und Rauschen, R11.9); nur Wiederholungen mit belastbarer Zeit.',
    textKey: 'feedback.hint.tempoSlower',
  }),
  observation({
    id: 'obs.romReduced',
    source: 'rep',
    trigger: 'Bewegungsumfang des Zählwinkels kleiner als am Satzbeginn (Mittel der ersten zwei Wiederholungen), |Δ| über der Unsicherheit beider Seiten; auch aus `RepFeatures` (R12.6) mit Familie «rom».',
    priority: 38,
    group: 'obs.rom',
    why: 'Unsicherheit je Wiederholung: doppeltes Rauschen des Rohwinkels (Umkehrpunkt und Ausgangsstellung), mindestens 1 Einheit (Rundung); Referenz zusätzlich mindestens halbe Spannweite der ersten zwei. Untergrenze: Fehler der Posenerkennung selbst kommen hinzu.',
    textKey: 'feedback.hint.romReduced',
  }),
  observation({
    id: 'obs.sideDiff',
    source: 'repFeatures',
    trigger: 'Merkmal (R12.6) links und rechts in derselben Wiederholung, |R − L| über uL + uR, beide Seiten mit Mindestqualität; oder Beobachtung (R12.6/7) der Familie «sideDiff».',
    priority: 35,
    group: 'obs.side',
    why: 'Unsicherheit beider Seiten aus dem Vertrag (`FeatureValue.u`); aus der Zählung allein (eine sichtbare Seite) gibt es keinen Seitenvergleich.',
    textKey: 'feedback.hint.sideDiff',
  }),
  observation({
    id: 'obs.romIncreased',
    source: 'rep',
    trigger: 'Wie «reduziert», in die andere Richtung.',
    priority: 30,
    group: 'obs.rom',
    // Nicht handlungsrelevant im Satz: nur in Pause und Zusammenfassung.
    channels: ['visual'],
    moments: ['rest', 'afterSet'],
    why: 'Gleiche Rechnung wie «reduziert»; dieselbe Konfliktgruppe, damit nie «kleiner» und «größer» nacheinander kommen.',
    textKey: 'feedback.hint.romIncreased',
  }),
  ...(['romLowerThanBefore', 'romHigherThanBefore', 'tempoLowerThanBefore', 'tempoHigherThanBefore'] as const).map((k) =>
    observation({
      id: `obs.${k}`,
      source: 'history',
      trigger: 'Mittel des Satzes gegen den letzten Satz derselben Regel aus früheren Einheiten; Urteil über `judgeChange` (domain/change.ts) mit dem eigenen Messfehler der Reihe.',
      priority: 20,
      group: k.startsWith('rom') ? 'obs.romBefore' : 'obs.tempoBefore',
      confirm: { reps: HISTORY_MIN_REPS },
      channels: ['visual'],
      moments: ['rest', 'afterSet'],
      why: 'Eine Schwelle für «größer als der Messfehler» gibt es nur einmal (Regel 7, `DETECTION_FACTOR`); unter vier Einheiten kein Urteil.',
      textKey: `feedback.hint.${k}`,
    }),
  ),
]

const BY_ID = new Map<string, HintSpec>(HINT_CATALOG.map((h) => [h.id, h]))

/** Priorität der Technikurteile: unter den Beobachtungen — Messwerte gehen vor Urteilen. */
export const TECHNIQUE_PRIORITY = 25

/**
 * Hinweis zu einem Technikkriterium (Quelle im Regelkatalog). Sein
 * Prüfstatus wird mitgeführt; die Planung lässt ungeprüfte nur im
 * Vorschaubau durch.
 */
export function techniqueSpec(c: TechniqueCriterion): HintSpec {
  return {
    id: `tech.${c.id}`,
    version: c.version,
    kind: 'technique',
    source: 'criterion',
    trigger: `Merkmal «${c.feature}» in Wiederholungen in Folge nicht erreicht; Kriterium ${c.id} (Quelle ${c.sourceId}).`,
    minQuality: MIN_OBSERVATION_QUALITY,
    // Ein Ja/Nein-Merkmal ohne Abstand zur Grenze: der Text sagt immer «Schätzung».
    beyondError: false,
    confirm: { reps: CONFIRM_REPS },
    cooldownS: Infinity,
    priority: TECHNIQUE_PRIORITY,
    group: `tech.${c.feature}`,
    channels: ['visual', 'speech'],
    moments: ['inSet', 'rest', 'afterSet'],
    stage: STAGE_SYNTH,
    review: c.review,
    why: 'Urteil nur mit Quelle und Prüfstatus (Regel 11); die Grenze stammt aus der Quelle, nicht aus KYDON.',
    textKey: 'feedback.hint.technique',
  }
}

/** Der Katalogeintrag zu einer Kennung; Technikurteile über ihre Kriterien. */
export function specFor(id: HintId, criteria: readonly TechniqueCriterion[] = []): HintSpec | null {
  const s = BY_ID.get(id)
  if (s) return s
  if (id.startsWith('tech.')) {
    const c = criteria.find((x) => `tech.${x.id}` === id)
    return c ? techniqueSpec(c) : null
  }
  return null
}
