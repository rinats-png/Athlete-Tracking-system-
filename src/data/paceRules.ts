import type { EvidenceStrength, EvidenceType, ReviewState, TrainingSource } from '@/domain/trainingTypes'

/**
 * Ableitung einer Zielpace aus einem gemessenen Test (docs/training-starten.md,
 * F1) — dasselbe Prüf-Gate wie das Regelregister (CLAUDE.md Regel 11):
 * Quelle, Evidenzangabe, Grenzen, Prüfstatus. Ungeprüft erscheint sie nur im
 * Vorschaubau (`VITE_TRAINING_PLAN=preview`).
 *
 * Belegt ist hier nur EINE Rechnung: Riegels Zeitvorhersage über eine andere
 * Strecke (Formelregister `run_race_riegel`). Sie sagt das Wettkampftempo
 * über die Zielstrecke voraus, kein Trainingstempo. Eine Regel «Intervalle
 * bei x % der kritischen Geschwindigkeit» o. ä. ist nicht hinterlegt und wird
 * nicht erfunden; ohne Test bleiben Plan und freie Eingabe.
 */
export interface PaceRule {
  id: string
  version: string
  title: string
  /** Riegels Ermüdungsexponent. */
  exponent: number
  /** Gültige Zielstrecken in Metern (Bereich der Quelldaten). */
  minM: number
  maxM: number
  /** Ein Test zählt so viele Tage. */
  maxAgeDays: number
  evidence: { strength: EvidenceStrength; evidenceTypes: EvidenceType[]; sourceIds: string[]; limitations: string[] }
  review: ReviewState
}

export const PACE_SOURCES: Record<string, TrainingSource> = {
  riegel_1981: {
    id: 'riegel_1981',
    citation: 'Riegel PS (1981). Athletic Records and Human Endurance. American Scientist 69(3): 285–290.',
    url: null,
    fullTextChecked: false,
  },
}

export const PACE_RULES: PaceRule[] = [
  {
    id: 'riegel_race_pace',
    version: '1.0.0',
    title: 'Wettkampftempo nach Riegel',
    exponent: 1.06,
    minM: 1500,
    maxM: 42195,
    maxAgeDays: 365,
    evidence: {
      strength: 'LOW',
      evidenceTypes: ['observational'],
      sourceIds: ['riegel_1981'],
      limitations: [
        'Aus Weltrekorden abgeleitet; für einzelne Menschen eine grobe Vorhersage, die mit der Streckenlänge ungenauer wird.',
        'Vorhersage des Wettkampftempos über die Zielstrecke, keine Trainingsvorgabe; kürzere Abschnitte als 1500 m bekommen keinen Wert.',
        'Gilt nur für Laufzeittests auf ebener, vermessener Strecke (Cooper, 1,5 Meilen, 5 km).',
      ],
    },
    review: { state: 'unreviewed' },
  },
]

/** Laufzeittests, die als Grundlage zählen: Strecke fest (Zeit gemessen) oder Zeit fest (Strecke gemessen). */
export const PACE_TESTS: Record<string, { distanceM: number | null; seconds: number | null }> = {
  cooper_12min: { distanceM: null, seconds: 720 },
  run_1_5_mile: { distanceM: 2414, seconds: null },
  run_5k: { distanceM: 5000, seconds: null },
}
