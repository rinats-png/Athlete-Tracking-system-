import type { EvidenceStrength, EvidenceType, ReviewState, TrainingSource } from '@/domain/trainingTypes'

/**
 * Regeln zur Laststeigerung im Krafttraining — dasselbe Prüf-Gate wie das
 * Regelregister der Training Engine (`trainingRules.ts`, CLAUDE.md Regel 11):
 * Quelle, Evidenzangabe, Grenzen, Prüfstatus. Ungeprüft erscheint eine Regel
 * nur im Vorschaubau (`VITE_TRAINING_PLAN=preview`).
 *
 * Eine Progressionsregel DOSIERT NICHT. Sie sagt, wann die Bedingung der
 * Quelle erfüllt ist, und fordert nicht zum Steigern auf. Ob und um wie viel,
 * entscheidet der Mensch — die Steigerungsbeträge der Quelle sind nicht
 * übernommen, solange niemand den Volltext gegengelesen hat.
 */
export interface ProgressionRule {
  id: string
  version: string
  title: string
  /** Wiederholungen über dem Ziel im letzten Arbeitssatz … */
  repsOverTarget: number
  /** … in so vielen aufeinanderfolgenden Einheiten. */
  consecutiveSessions: number
  evidence: { strength: EvidenceStrength; evidenceTypes: EvidenceType[]; sourceIds: string[]; limitations: string[] }
  review: ReviewState
}

export const PROGRESSION_SOURCES: Record<string, TrainingSource> = {
  nsca_essentials_2016: {
    id: 'nsca_essentials_2016',
    citation: 'Haff GG, Triplett NT (Hrsg.) (2016). Essentials of Strength Training and Conditioning, 4. Aufl. NSCA, Human Kinetics. Kapitel «Program Design for Resistance Training»: 2-für-2-Regel.',
    url: null,
    fullTextChecked: false,
  },
}

export const PROGRESSION_RULES: ProgressionRule[] = [
  {
    id: 'two_for_two',
    version: '1.0.1',
    title: '2-für-2-Regel',
    repsOverTarget: 2,
    consecutiveSessions: 2,
    evidence: {
      strength: 'LOW',
      evidenceTypes: ['expert'],
      sourceIds: ['nsca_essentials_2016'],
      limitations: [
        'Lehrbuchempfehlung der NSCA, keine Interventionsstudie zu genau dieser Regel.',
        'Gilt für Übungen mit Wiederholungsziel und Last; nicht für Halte-, Sprung- oder Ausdauerübungen.',
        'Die Steigerungsbeträge der Quelle sind bewusst nicht übernommen (Volltext nicht geprüft).',
        'Zwei freie Studien (10.1371/journal.pone.0354725, 10.7717/peerj.21376) haben die Regel bei krafterfahrenen jungen Erwachsenen angewandt; ihre Wirkung haben sie nicht geprüft. Der Hinweis ist keine Empfehlung zu mehr Last.',
      ],
    },
    review: { state: 'unreviewed' },
  },
]
