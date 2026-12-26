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
  /** Riegels Ermüdungsexponent ohne Gruppenangabe (Näherung); je Gruppe `RIEGEL_EXPONENTS`. */
  exponent: number
  /** Gültige Zielstrecken in Metern (Bereich der Quelldaten). */
  minM: number
  maxM: number
  /** Ein Test zählt so viele Tage. */
  maxAgeDays: number
  evidence: { strength: EvidenceStrength; evidenceTypes: EvidenceType[]; sourceIds: string[]; limitations: string[] }
  review: ReviewState
}

/*
 * QUELLENPRÜFUNG ONLINE (28.10.2026, docs/quellenpruefung.md):
 * Angabe bestätigt über PubMed (PMID 7235349; Am Sci 69(3):285–290, ohne
 * DOI) und JSTOR (stable/27850427). Der Volltext war aus dieser Umgebung
 * nicht erreichbar.
 * EXPONENT JE GRUPPE (Entscheidung des Auftraggebers, 28.10.2026): Riegels
 * Tabelle 1 nennt je Gruppe eigene Exponenten — Lauf Männer 1,07732, Frauen
 * 1,08283, Männer über 40 1,05352 (wiedergegeben bei Drake 2022, bioRxiv
 * 10.1101/2022.08.31.506028; Volltext von 1981 nicht gelesen). Diese Werte
 * gelten jetzt (`RIEGEL_EXPONENTS`, Wahl in `domain/riegel.ts`). Für Frauen
 * über 40 nennt die Tabelle keine eigene Gruppe: es gilt der Wert der Frauen.
 * Ohne Angabe des Geschlechts (oder «divers») bleibt 1,06, die gebräuchliche
 * Näherung (u. a. Riegel in Runner's World 1977), die im Bereich der Tabelle
 * liegt. Der Prüfstatus bleibt «ungeprüft». Bestätigt (Sekundärquellen): Gültigkeit für
 * etwa 3,5–230 min Belastungsdauer — 1500 m bis Marathon passt dazu, ein
 * Marathon über knapp 4 h liegt am Rand.
 */
export const PACE_SOURCES: Record<string, TrainingSource> = {
  riegel_1981: {
    id: 'riegel_1981',
    citation: 'Riegel PS (1981). Athletic Records and Human Endurance. American Scientist 69(3): 285–290.',
    url: 'https://www.jstor.org/stable/27850427',
    fullTextChecked: false,
  },
}

/** Riegels Ermüdungsexponenten für den Lauf je Gruppe (Tabelle 1, 1981); `unknown` = gebräuchliche Näherung. */
export const RIEGEL_EXPONENTS = {
  men: 1.07732,
  women: 1.08283,
  men_over_40: 1.05352,
  unknown: 1.06,
} as const

export type RiegelGroup = keyof typeof RIEGEL_EXPONENTS

export const PACE_RULES: PaceRule[] = [
  {
    id: 'riegel_race_pace',
    version: '1.1.0',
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
        'Exponent je Gruppe aus Riegels Tabelle (1981): Männer 1,077, Frauen 1,083, Männer über 40 1,054; Frauen über 40 ohne eigene Gruppe (Wert der Frauen); ohne Angabe des Geschlechts 1,06 (gebräuchliche Näherung). Gültig für etwa 3,5–230 min Belastungsdauer.',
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
