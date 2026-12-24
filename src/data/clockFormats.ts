import { CLOCK_PRESETS, type ClockSpec } from '@/domain/workoutClock'
import type { Method, MethodSource } from '@/domain/methodClass'
import type { ClockGuard } from '@/domain/clockGuard'

/**
 * Benannte Formate der Rundenuhr. Neutrale Zeitgeber ohne Trainingsaussage
 * stehen in {@link CLOCK_TIMERS} und sind in jedem Bau da.
 *
 * WAS HIER STEHT: Zeiten und Rundenzahlen, wie ein Versuch sie beschreibt oder
 * wie sie in der Praxis üblich sind. KEINE Empfehlung, wer was trainieren
 * soll, und keine Wirkung. Jede Zahl bleibt änderbar.
 *
 * Jedes Format trägt seine Methodenklasse, die Herkunft der Zahlen, alle
 * Quellen und den Prüfstatus (docs/training/METHODENKLASSEN.md). SICHTBAR ist
 * alles in jedem Bau. Die Klasse «experimentell» gibt es neu allein in der
 * Vorschau, ausser die Vorlage trägt `released` (`methodSelectable`); solche mit
 * `guard` starten erst nach der Sperrprüfung. Eine schon laufende Uhr läuft
 * überall weiter.
 * Eine fachliche Freigabe durch einen Menschen steht aus. Zahlen aus Quellen
 * mit nicht-kommerzieller, ND- oder ungeklärter Lizenz sind keine Vorgabe; sie
 * stehen nur als Fundstelle.
 */
export type ClockFormatGroup = 'intervals' | 'circuit' | 'combat'

export type ClockFormat = Method & {
  id: string
  group: ClockFormatGroup
  spec: ClockSpec
  /** Welcher Satz unter der Wahl steht: Versuch, Regelwerk, unser Startwert (`start`), Zeiten, die in Studien vorkommen (`seen`), oder `own`: neutrale Vorgabe, die Kampfzeit stellt der Nutzer ein. */
  basis: 'study' | 'seen' | 'rules' | 'start' | 'own'
  /** Evidenz für eine Trainingswirkung; ein Regelwerk und eine Sofortmessung belegen keine. */
  evidence: 'MODERATE' | 'LOW' | 'NONE'
  /** Startsperre: Alter, Beschwerden, Bestätigung (`domain/clockGuard.ts`). */
  guard?: ClockGuard
  /** Vom Betreiber zum Selbstwählen geöffnet, fachlich ungeprüft. Fehlt es, bleibt eine experimentelle Vorlage zu. Nur zusammen mit `guard`. */
  released?: true
}

const iv = (workS: number, restS: number, rounds: number, extra: Partial<ClockSpec> = {}): ClockSpec => ({ kind: 'intervals', workS, restS, rounds, warnS: 3, prepS: 10, ...extra })
const bout = (rounds: number, workS: number, restS: number): ClockSpec => ({ kind: 'rounds', workS, restS, rounds, warnS: 10, prepS: 10 })
/** Verbände, deren Seiten das Auslesen untersagen oder nicht prüfbar sind: für alle dieselbe neutrale Vorgabe. */
const OWN_RULES = bout(3, 180, 60)
const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`
const doi = (id: string) => `https://doi.org/${id}`
const SMITH: MethodSource = { label: 'Smith 2025', url: doi('10.3389/fphys.2024.1511961') }
const BARBA: MethodSource = { label: 'Barba-Ruíz 2024', url: doi('10.3389/fphys.2024.1358191') }
/** Neutrale Kampfuhr: der Nutzer stellt sein Regelwerk ein. */
const own = { spec: OWN_RULES, basis: 'own', klass: 'configurable', origin: 'start', sources: [], evidence: 'NONE', status: 'unreviewed' } as const
/** Eigene Zusammenstellung ohne Quelle. */
const made = { basis: 'start', klass: 'practice', origin: 'start', sources: [], evidence: 'NONE', status: 'unreviewed' } as const

export const CLOCK_FORMATS: readonly ClockFormat[] = [
  { id: 'steady_60_60', group: 'intervals', spec: iv(60, 60, 10), basis: 'study', klass: 'experimental', origin: 'study', sources: [{ label: 'Mao 2022', url: pubmed(36160857) }], evidence: 'NONE', status: 'unreviewed', guard: 'steady' },
  { id: 'max_60_60', group: 'intervals', spec: iv(60, 60, 10), ...made },
  { id: 'four_by_four', group: 'intervals', spec: iv(240, 180, 4, { warnS: 10 }), basis: 'seen', klass: 'studied', origin: 'study', sources: [{ label: 'Helgerud 2007', url: pubmed(17414804) }], evidence: 'LOW', status: 'unreviewed' },
  // Hazell 2010 ist die Trainingsstudie (4 bis 6 Sprints), Hazell 2014 misst genau 4 × 30 s, aber nur sofort.
  { id: 'sit_30_240', group: 'intervals', spec: iv(30, 240, 4), basis: 'seen', klass: 'studied', origin: 'study', sources: [{ label: 'Hazell 2010', url: pubmed(20424855) }, { label: 'Hazell 2014', url: pubmed(25350032) }], evidence: 'NONE', status: 'unreviewed' },
  // Nur das Verhältnis; Runden und Blöcke wählt der Nutzer. Rønnestad 2020 ist ein reiner Verweis, seine Zahlen übernehmen wir nicht.
  { id: 'blocks_30_15', group: 'intervals', spec: iv(30, 15, 10, { blocks: 1, blockRestS: 180 }), basis: 'seen', klass: 'studied', origin: 'partly', sources: [{ label: 'Rønnestad 2020', url: doi('10.1111/sms.13627') }], evidence: 'NONE', status: 'unreviewed' },
  { id: 'sprints_30m', group: 'intervals', spec: iv(30, 20, 6, { openWork: true, metres: 30, warnS: 0 }), basis: 'study', klass: 'experimental', origin: 'partly', sources: [{ label: 'Thurlow 2023', url: pubmed(37222864) }], evidence: 'NONE', status: 'unreviewed', guard: 'sprint' },
  { id: 'for_time', group: 'circuit', spec: { kind: 'forTime', workS: 1200, restS: 0, rounds: 3, warnS: 10, prepS: 10 }, basis: 'start', klass: 'configurable', origin: 'start', sources: [{ ...SMITH, background: true }, { ...BARBA, background: true }], evidence: 'NONE', status: 'unreviewed' },
  // Eigene Variante: der gelesene Versuch zu Lauf und Stationen (Brandt 2025) belegt weder eine Dosis noch eine Trainingswirkung.
  { id: 'run_station', group: 'circuit', spec: { kind: 'forTime', workS: 1800, restS: 0, rounds: 3, warnS: 10, prepS: 10, legs: true, metres: 400 }, ...made, sources: [{ label: 'Brandt 2025', url: doi('10.3389/fphys.2025.1519240'), background: true }] },
  { id: 'ladder', group: 'circuit', spec: { kind: 'ladder', workS: 1200, restS: 0, rounds: 1, warnS: 10, prepS: 10, steps: [2, 4, 6, 8, 6, 4, 2] }, ...made },
  // Kampfzeiten nur aus Regelwerken, deren Fundstelle das Lesen nicht untersagt (docs/training/).
  { id: 'boxing_olympic', group: 'combat', spec: bout(3, 180, 60), basis: 'rules', klass: 'practice', origin: 'rules', sources: [{ label: 'World Boxing, 2024', url: 'https://boksing.no/media/vzifckvx/world-boxing-competition-rules-feb-2024-v3-9-clean.pdf' }], evidence: 'NONE', status: 'unreviewed' },
  { id: 'wrestling', group: 'combat', ...own },
  { id: 'judo', group: 'combat', ...own },
  { id: 'bjj', group: 'combat', ...own },
  { id: 'taekwondo', group: 'combat', ...own },
  { id: 'karate', group: 'combat', ...own },
  { id: 'muay_thai', group: 'combat', ...own },
  { id: 'kickboxing', group: 'combat', spec: bout(3, 120, 60), basis: 'rules', klass: 'practice', origin: 'rules', sources: [{ label: 'WAKO 2022', url: 'https://www.wako.sport/_files/ugd/6445bf_4945eef1b6a649b7bf055956396dace0.pdf' }], evidence: 'NONE', status: 'unreviewed' },
  { id: 'box_bursts', group: 'combat', spec: iv(5, 15, 10, { warnS: 0 }), ...made, sources: [{ label: 'Kamandulis 2018', url: doi('10.1519/JSC.0000000000002056'), background: true }] },
  { id: 'kick_bursts', group: 'combat', spec: iv(6, 10, 10, { blocks: 3, blockRestS: 180, warnS: 0 }), basis: 'study', klass: 'experimental', origin: 'study', sources: [{ label: 'Ouergui 2020', url: pubmed(32585907) }], evidence: 'LOW', status: 'unreviewed' },
]

/** Zeitgeber mit Startwerten, keine Vorgabe. */
export const CLOCK_TIMERS: Record<string, ClockSpec> = {
  rounds: OWN_RULES,
  emom: CLOCK_PRESETS.emom,
  amrap: CLOCK_PRESETS.amrap,
  intervals: CLOCK_PRESETS.intervals,
}

const timer = { klass: 'configurable', origin: 'start', status: 'unreviewed' } as const
export const CLOCK_TIMER_METHODS: Record<keyof typeof CLOCK_TIMERS & string, Method> = {
  rounds: { ...timer, sources: [] },
  emom: { ...timer, sources: [{ ...SMITH, background: true }] },
  amrap: { ...timer, sources: [{ ...BARBA, background: true }] },
  intervals: { ...timer, sources: [] },
}

/** Die früheren Voreinstellungen mit fester Rundenzahl, jetzt eingeordnet wie jedes Format. */
export const NAMED_PRESETS: readonly ClockFormat[] = [
  { id: 'boxing', group: 'combat', spec: CLOCK_PRESETS.boxing, ...made },
  { id: 'mma', group: 'combat', spec: CLOCK_PRESETS.mma, ...made },
  { id: 'grappling', group: 'combat', spec: CLOCK_PRESETS.grappling, ...made },
  // 1996: Trainingsstudie mit 7 bis 8 Runden; 1997: Messung mit 6 bis 7.
  { id: 'tabata', group: 'intervals', spec: CLOCK_PRESETS.tabata, basis: 'seen', klass: 'studied', origin: 'study', sources: [{ label: 'Tabata 1996', url: pubmed(8897392) }, { label: 'Tabata 1997', url: doi('10.1097/00005768-199703000-00015') }], evidence: 'LOW', status: 'unreviewed' },
]

export const clockFormat = (id: string | null | undefined): ClockFormat | null => [...NAMED_PRESETS, ...CLOCK_FORMATS].find((f) => f.id === id) ?? null
/** Einordnung zu jeder Wahl der Uhr, Format oder neutraler Zeitgeber. */
export const clockMethod = (id: string | null | undefined): Method | null => clockFormat(id) ?? (id && Object.hasOwn(CLOCK_TIMER_METHODS, id) ? CLOCK_TIMER_METHODS[id] : null)
/** Formate mit Warnhinweis neben der Beschreibung (`workout.clock.caution`). Ein Hinweis, keine Sperre: Starten bleibt möglich. */
export const CLOCK_CAUTIONS: ReadonlySet<string> = new Set(['max_60_60'])
