import { ageAt } from './age'
import { isKnownAdult } from './minor'

/**
 * Startsperre einzelner Uhrvorlagen (Betreiberentscheidung 09, Nr. 13; Bedingungen in
 * docs/training/SICHERHEITSPRUEFUNG-17-20.md). Alle Werte sind vorsichtige KYDON-Regeln,
 * keine Studienwerte. Sie gelten nur für den Start; eine laufende Uhr fragt hier nicht.
 *
 * `sprint` verlangt zusätzlich, dass Sprints schon trainiert werden.
 */
export type ClockGuard = 'steady' | 'sprint'
export type ClockBlock = 'birthDate' | 'minor' | 'pain' | 'ask' | 'confirm'

export interface GuardFacts {
  birthDate: string | null | undefined
  today: string
  /** Beschwerden in den letzten 14 Tagen gemeldet, auch noch nicht gespeicherte. */
  painRecent: boolean
  /** false ohne Einwilligung: dann ist nichts bekannt, nicht «keine Beschwerden». */
  painKnown: boolean
  /** Antwort auf die Rückfrage; `null`, solange sie fehlt. Wird nie gespeichert. */
  saidPain: boolean | null
  confirmed: boolean
}

/** Was dem Start im Weg steht, das Wichtigste zuerst; `null`: er darf laufen. */
export function clockStartBlock(guard: ClockGuard | null | undefined, f: GuardFacts): ClockBlock | null {
  if (!guard) return null
  if (ageAt(f.birthDate ?? null, f.today) == null) return 'birthDate'
  if (!isKnownAdult(f.birthDate, f.today)) return 'minor'
  if (f.painRecent || f.saidPain) return 'pain'
  if (!f.painKnown && f.saidPain == null) return 'ask'
  return f.confirmed ? null : 'confirm'
}
