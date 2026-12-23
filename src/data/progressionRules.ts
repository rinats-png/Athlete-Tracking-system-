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
export interface LoadRule {
  id: string
  version: string
  title: string
  evidence: { strength: EvidenceStrength; evidenceTypes: EvidenceType[]; sourceIds: string[]; limitations: string[] }
  review: ReviewState
}

export interface ProgressionRule extends LoadRule {
  /** Wiederholungen über dem Ziel im letzten Arbeitssatz … */
  repsOverTarget: number
  /** … in so vielen aufeinanderfolgenden Einheiten. */
  consecutiveSessions: number
}

/** Erst Wiederholungen bis zum oberen Ende der Spanne, dann Last. */
export interface DoubleProgressionRule extends LoadRule {
  /** So viele Wiederholungen müssen in jedem Satz noch möglich gewesen sein (RIR). */
  minReserve: number
}

export const PROGRESSION_SOURCES: Record<string, TrainingSource> = {
  nsca_essentials_2016: {
    id: 'nsca_essentials_2016',
    citation: 'Haff GG, Triplett NT (Hrsg.) (2016). Essentials of Strength Training and Conditioning, 4. Aufl. NSCA, Human Kinetics. Kapitel «Program Design for Resistance Training»: 2-für-2-Regel.',
    url: null,
    fullTextChecked: false,
  },
  larsen_2021: {
    id: 'larsen_2021',
    citation: 'Larsen S, Kristiansen E, van den Tillaar R (2021). Effects of subjective and objective autoregulation methods for intensity and volume on enhancing maximal strength during resistance-training interventions: a systematic review. PeerJ 9:e10663. CC BY 4.0.',
    url: 'https://doi.org/10.7717/peerj.10663',
    fullTextChecked: false,
  },
  plotkin_2022: {
    id: 'plotkin_2022',
    citation: 'Plotkin D u. a. (2022). Progressive overload without progressing load? The effects of load or repetition progression on muscular adaptations. PeerJ 10:e14142. CC BY 4.0. Gelesen: Abstract.',
    url: 'https://doi.org/10.7717/peerj.14142',
    fullTextChecked: false,
  },
  chaabene_2025: {
    id: 'chaabene_2025',
    citation: 'Chaabene H, Ramirez-Campillo R, Moran J u. a. (2025). The Era of Resistance Training as a Primary Form of Physical Activity for Physical Fitness and Health in Youth Has Come. Sports Medicine. CC BY 4.0. Gelesen: Stellen zu Technik, Aufsicht, Verletzung.',
    url: 'https://doi.org/10.1007/s40279-025-02240-3',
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

/**
 * Doppelte Progression (docs/training/QUELLENPRUEFUNG-METHODEN-2.md, Nr. 2).
 * Eine EIGENE Praxisregel: die Quellen tragen nur die beiden Teile, nicht die
 * Regel. Kein Betrag, kein automatisches Erhöhen.
 */
export const DOUBLE_PROGRESSION: DoubleProgressionRule = {
  id: 'double_progression',
  version: '1.0.0',
  title: 'Doppelte Progression mit Reserve',
  minReserve: 2,
  evidence: {
    strength: 'LOW',
    evidenceTypes: ['expert'],
    sourceIds: ['larsen_2021', 'plotkin_2022'],
    limitations: [
      'Die doppelte Progression selbst hat keine der Quellen geprüft; die Bedingung «jeder Satz am oberen Ende, zwei in Reserve» ist eine eigene Festlegung.',
      'Larsen: Übersicht ohne Meta-Analyse, meist Krafttrainierte. Plotkin: eine Einzelstudie über 8 Wochen mit Krafttrainierten.',
      'Die Reserve (RIR) ist geschätzt; Untrainierte schätzen sie ungenauer.',
      'Die App kann die Technik nicht beurteilen; das bleibt beim Athleten.',
    ],
  },
  review: { state: 'unreviewed' },
}

/**
 * Nachwuchs, Technik vor Last (ebenda, Nr. 14). Unter 18 gibt es keinen
 * Steigerungshinweis aus Zahlen, stattdessen diesen Satz. Er nennt kein
 * Mindestalter und gibt nichts frei.
 */
export const YOUTH_TECHNIQUE_FIRST: LoadRule = {
  id: 'youth_technique_first',
  version: '1.0.0',
  title: 'Nachwuchs: Technik vor Last',
  evidence: {
    strength: 'LOW',
    evidenceTypes: ['expert', 'consensus'],
    sourceIds: ['chaabene_2025'],
    limitations: [
      'Expertenkonsens und eine nicht systematische Übersicht, keine Leitlinie.',
      'Die Quelle nennt Technik, qualifizierte Aufsicht und altersgerechtes Programm als Voraussetzung; Übungen oder Stufen sind daraus nicht abgeleitet.',
    ],
  },
  review: { state: 'unreviewed' },
}
