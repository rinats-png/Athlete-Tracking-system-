import { CLOCK_PRESETS, type ClockSpec } from '@/domain/workoutClock'

/**
 * Benannte Formate der Rundenuhr. Neutrale Zeitgeber ohne Trainingsaussage
 * stehen in {@link CLOCK_TIMERS} und sind in jedem Bau da.
 *
 * WAS HIER STEHT: Zeiten und Rundenzahlen, wie ein Versuch sie beschreibt oder
 * wie sie in der Praxis üblich sind. KEINE Empfehlung, wer was trainieren
 * soll, und keine Wirkung. Jede Zahl bleibt änderbar.
 *
 * SICHTBAR nur hinter dem Vorschauschalter (`statusVisible`), solange `status`
 * «unreviewed» ist (CLAUDE.md, Regel 11), und dort immer mit Herkunft und
 * Prüfstatus. Eine schon laufende Uhr läuft in jedem Bau weiter.
 * Zwei unabhängige Prüfgänge am 22.12.2026, Ergebnis je Quelle in
 * docs/training/QUELLENPRUEFUNG-METHODEN.md. Eine fachliche Freigabe durch
 * einen Menschen steht aus. Zahlen aus Quellen mit nicht-kommerzieller, ND- oder
 * ungeklärter Lizenz sind keine Vorgabe; sie stehen nur als Fundstelle in der Doku. `source: null` heißt: keine Quelle beschreibt
 * dieses Format, dann steht genau das da.
 */
export type ClockFormatGroup = 'intervals' | 'circuit' | 'combat'

export interface ClockFormat {
  id: string
  group: ClockFormatGroup
  spec: ClockSpec
  /** Woher die Zahlen stammen: Versuch, Regelwerk des Verbands, unser Startwert (`start`), Zeiten, die in Studien vorkommen, ohne dass der Rest des Formats dorther stammt (`seen`) — oder `own`: neutrale Vorgabe, die Kampfzeit stellt der Nutzer ein. */
  basis: 'study' | 'seen' | 'rules' | 'start' | 'own'
  source: { label: string; url: string } | null
  /** Evidenz für eine Trainingswirkung; ein Regelwerk belegt keine. */
  evidence: 'MODERATE' | 'LOW' | 'NONE'
  status: 'unreviewed'
}

const iv = (workS: number, restS: number, rounds: number, extra: Partial<ClockSpec> = {}): ClockSpec => ({ kind: 'intervals', workS, restS, rounds, warnS: 3, prepS: 10, ...extra })
const bout = (rounds: number, workS: number, restS: number): ClockSpec => ({ kind: 'rounds', workS, restS, rounds, warnS: 10, prepS: 10 })
/** Verbände, deren Seiten das Auslesen untersagen oder nicht prüfbar sind: für alle dieselbe neutrale Vorgabe. */
const OWN_RULES = bout(3, 180, 60)
const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`

export const CLOCK_FORMATS: readonly ClockFormat[] = [
  { id: 'steady_60_60', group: 'intervals', spec: iv(60, 60, 10), basis: 'study', source: { label: 'Mao 2022', url: pubmed(36160857) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'max_60_60', group: 'intervals', spec: iv(60, 60, 10), basis: 'start', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'four_by_four', group: 'intervals', spec: iv(240, 180, 4, { warnS: 10 }), basis: 'seen', source: { label: 'Helgerud 2007', url: 'https://pubmed.ncbi.nlm.nih.gov/17414804/' }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'sit_30_240', group: 'intervals', spec: iv(30, 240, 4), basis: 'seen', source: { label: 'Hazell 2014', url: 'https://pubmed.ncbi.nlm.nih.gov/25350032/' }, evidence: 'LOW', status: 'unreviewed' },
  // Nur das Verhältnis; Runden und Blöcke wählt der Nutzer. Fundstelle des Versuchs steht in der Doku, seine Zahlen übernehmen wir nicht.
  { id: 'blocks_30_15', group: 'intervals', spec: iv(30, 15, 10, { blocks: 1, blockRestS: 180 }), basis: 'seen', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'sprints_30m', group: 'intervals', spec: iv(30, 20, 6, { openWork: true, metres: 30, warnS: 0 }), basis: 'study', source: { label: 'Thurlow 2023', url: pubmed(37222864) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'for_time', group: 'circuit', spec: { kind: 'forTime', workS: 1200, restS: 0, rounds: 3, warnS: 10, prepS: 10 }, basis: 'start', source: null, evidence: 'NONE', status: 'unreviewed' },
  // Eigene Variante: der gelesene Versuch zu Lauf und Stationen (Brandt 2025) belegt weder eine Dosis noch eine Trainingswirkung.
  { id: 'run_station', group: 'circuit', spec: { kind: 'forTime', workS: 1800, restS: 0, rounds: 3, warnS: 10, prepS: 10, legs: true, metres: 400 }, basis: 'start', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'ladder', group: 'circuit', spec: { kind: 'ladder', workS: 1200, restS: 0, rounds: 1, warnS: 10, prepS: 10, steps: [2, 4, 6, 8, 6, 4, 2] }, basis: 'start', source: null, evidence: 'NONE', status: 'unreviewed' },
  // Kampfzeiten nur aus Regelwerken, deren Fundstelle das Lesen nicht untersagt (docs/training/).
  { id: 'boxing_olympic', group: 'combat', spec: bout(3, 180, 60), basis: 'rules', source: { label: 'World Boxing, 2024', url: 'https://boksing.no/media/vzifckvx/world-boxing-competition-rules-feb-2024-v3-9-clean.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'wrestling', group: 'combat', spec: OWN_RULES, basis: 'own', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'judo', group: 'combat', spec: OWN_RULES, basis: 'own', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'bjj', group: 'combat', spec: OWN_RULES, basis: 'own', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'taekwondo', group: 'combat', spec: OWN_RULES, basis: 'own', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'karate', group: 'combat', spec: OWN_RULES, basis: 'own', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'muay_thai', group: 'combat', spec: OWN_RULES, basis: 'own', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'kickboxing', group: 'combat', spec: bout(3, 120, 60), basis: 'rules', source: { label: 'WAKO 2022', url: 'https://www.wako.sport/_files/ugd/6445bf_4945eef1b6a649b7bf055956396dace0.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'box_bursts', group: 'combat', spec: iv(5, 15, 10, { warnS: 0 }), basis: 'start', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'kick_bursts', group: 'combat', spec: iv(6, 10, 10, { blocks: 3, blockRestS: 180, warnS: 0 }), basis: 'study', source: { label: 'Ouergui 2020', url: pubmed(32585907) }, evidence: 'LOW', status: 'unreviewed' },
]

/** Zeitgeber mit Startwerten, keine Vorgabe: in jedem Bau sichtbar. */
export const CLOCK_TIMERS: Record<string, ClockSpec> = {
  rounds: OWN_RULES,
  emom: CLOCK_PRESETS.emom,
  amrap: CLOCK_PRESETS.amrap,
  intervals: CLOCK_PRESETS.intervals,
}

/** Die früheren Voreinstellungen mit fester Rundenzahl: Trainingsvorgaben ohne Quelle, darum hinter demselben Schalter. */
export const NAMED_PRESETS: readonly ClockFormat[] = (['boxing', 'mma', 'grappling', 'tabata'] as const).map((id) => ({
  id, group: id === 'tabata' ? 'intervals' : 'combat', spec: CLOCK_PRESETS[id], basis: 'start', source: null, evidence: 'NONE', status: 'unreviewed',
}))

export const clockFormat = (id: string | null | undefined): ClockFormat | null => [...NAMED_PRESETS, ...CLOCK_FORMATS].find((f) => f.id === id) ?? null
