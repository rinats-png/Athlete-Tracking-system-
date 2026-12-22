import type { ClockSpec } from '@/domain/workoutClock'

/**
 * Weitere Formate der Rundenuhr, neben den sieben Voreinstellungen in
 * `domain/workoutClock.ts`.
 *
 * WAS HIER STEHT: Zeiten und Rundenzahlen, wie ein Versuch sie beschreibt oder
 * wie sie in der Praxis üblich sind. KEINE Empfehlung, wer was trainieren
 * soll, und keine Wirkung. Jede Zahl bleibt änderbar.
 *
 * QUELLE UND GRENZE erscheinen nur hinter dem Vorschauschalter
 * (`planMode`), solange `status` «unreviewed» ist (CLAUDE.md, Regel 11).
 * Zwei unabhängige Prüfgänge am 22.12.2026, Ergebnis je Quelle in
 * docs/training/QUELLENPRUEFUNG-METHODEN.md. Eine fachliche Freigabe durch
 * einen Menschen steht aus. `source: null` heißt: keine Quelle beschreibt
 * dieses Format, dann steht genau das da.
 */
export type ClockFormatGroup = 'intervals' | 'circuit' | 'combat'

export interface ClockFormat {
  id: string
  group: ClockFormatGroup
  spec: ClockSpec
  /** Woher die Zahlen stammen: Versuch, Regelwerk des Verbands oder nur Praxis. */
  basis: 'study' | 'rules' | 'practice'
  source: { label: string; url: string } | null
  /** Evidenz für eine Trainingswirkung; ein Regelwerk belegt keine. */
  evidence: 'MODERATE' | 'LOW' | 'NONE'
  status: 'unreviewed'
}

const iv = (workS: number, restS: number, rounds: number, extra: Partial<ClockSpec> = {}): ClockSpec => ({ kind: 'intervals', workS, restS, rounds, warnS: 3, prepS: 10, ...extra })
const bout = (rounds: number, workS: number, restS: number): ClockSpec => ({ kind: 'rounds', workS, restS, rounds, warnS: 10, prepS: 10 })
const pubmed = (id: number) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`

export const CLOCK_FORMATS: readonly ClockFormat[] = [
  { id: 'steady_60_60', group: 'intervals', spec: iv(60, 60, 10), basis: 'study', source: { label: 'Mao 2022', url: pubmed(36160857) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'max_60_60', group: 'intervals', spec: iv(60, 60, 10), basis: 'practice', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'four_by_four', group: 'intervals', spec: iv(240, 180, 4, { warnS: 10 }), basis: 'study', source: { label: 'Helgerud 2001', url: pubmed(11689745) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'sit_30_240', group: 'intervals', spec: iv(30, 240, 4), basis: 'study', source: { label: 'Hazell 2014', url: pubmed(25350032) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'blocks_30_15', group: 'intervals', spec: iv(30, 15, 13, { blocks: 3, blockRestS: 180 }), basis: 'study', source: { label: 'Rønnestad 2020', url: pubmed(31977120) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'sprints_30m', group: 'intervals', spec: iv(30, 20, 6, { openWork: true, metres: 30, warnS: 0 }), basis: 'study', source: { label: 'Thurlow 2023', url: pubmed(37222864) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'for_time', group: 'circuit', spec: { kind: 'forTime', workS: 1200, restS: 0, rounds: 3, warnS: 10, prepS: 10 }, basis: 'practice', source: null, evidence: 'NONE', status: 'unreviewed' },
  { id: 'ladder', group: 'circuit', spec: { kind: 'ladder', workS: 1200, restS: 0, rounds: 1, warnS: 10, prepS: 10, steps: [2, 4, 6, 8, 6, 4, 2] }, basis: 'practice', source: null, evidence: 'NONE', status: 'unreviewed' },
  // Kampfzeiten Erwachsene aus den Regelwerken (gelesen am 22.12.2026). Eine Runde: Pause nur, wenn mehr Runden eingestellt werden.
  { id: 'boxing_olympic', group: 'combat', spec: bout(3, 180, 60), basis: 'rules', source: { label: 'World Boxing, 2024', url: 'https://boksing.no/media/vzifckvx/world-boxing-competition-rules-feb-2024-v3-9-clean.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'wrestling', group: 'combat', spec: bout(2, 180, 30), basis: 'rules', source: { label: 'UWW 2026', url: 'https://cdn.uww.org/2026-01/wrestling_rules.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'judo', group: 'combat', spec: bout(1, 240, 60), basis: 'rules', source: { label: 'IJF 2026', url: 'https://78884ca60822a34fb0e6-082b8fd5551e97bc65e327988b444396.ssl.cf3.rackcdn.com/up/2026/08/IJF_Sport_and_Organisation_Rul-1787430903.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'bjj', group: 'combat', spec: bout(1, 300, 60), basis: 'rules', source: { label: 'IBJJF 2026, 5:00', url: 'https://ibjjf.com/rails/active_storage/blobs/redirect/eyJfcmFpbHMiOnsibWVzc2FnZSI6IkJBaHBBck9KIiwiZXhwIjpudWxsLCJwdXIiOiJibG9iX2lkIn19--2b954bd877c6e0203a2c850ec7e15a5e3923d38c/2026NOV_IBJJF_Rules_EN%20(2).pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'taekwondo', group: 'combat', spec: bout(3, 120, 60), basis: 'rules', source: { label: 'World Taekwondo 2026', url: 'https://www.taekwondobond.nl/wp-content/uploads/WT-Competition-Rules-Interpretation-Kyorugi-in-force-as-of-January-1-2026.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'karate', group: 'combat', spec: bout(1, 180, 60), basis: 'rules', source: { label: 'WKF 2026', url: 'https://karateliitto.fi/app/uploads/2026/02/WKF-2026-Kumite-Competition-Rules.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'muay_thai', group: 'combat', spec: bout(3, 180, 60), basis: 'rules', source: { label: 'IFMA 2026', url: 'https://muaythai.sport/wp-content/uploads/2026/05/IFMA-Rules-and-Regulations-v3.057_110526.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'kickboxing', group: 'combat', spec: bout(3, 120, 60), basis: 'rules', source: { label: 'WAKO 2022', url: 'https://www.wako.sport/_files/ugd/6445bf_4945eef1b6a649b7bf055956396dace0.pdf' }, evidence: 'NONE', status: 'unreviewed' },
  { id: 'box_bursts', group: 'combat', spec: iv(3, 10, 14, { blocks: 3, blockRestS: 60, warnS: 0 }), basis: 'study', source: { label: 'Kamandulis 2018', url: pubmed(28800004) }, evidence: 'LOW', status: 'unreviewed' },
  { id: 'kick_bursts', group: 'combat', spec: iv(6, 10, 10, { blocks: 3, blockRestS: 180, warnS: 0 }), basis: 'study', source: { label: 'Ouergui 2020', url: pubmed(32585907) }, evidence: 'LOW', status: 'unreviewed' },
]

export const clockFormat = (id: string | null | undefined): ClockFormat | null => CLOCK_FORMATS.find((f) => f.id === id) ?? null
