/**
 * Teamziele (K13): ein freiwilliges Wochenziel in abgeschlossenen Einheiten.
 * Gezählt wird nur die Anzahl — keine Werte, keine Belastung, keine Orte.
 * Rein: kein Speicher, keine Oberfläche, kein Netz.
 */
import { ownProfileOf } from './accountAreas'

type Person = Parameters<typeof ownProfileOf>[0][number]
interface Unit { day: string; diarySessionId?: string | null }
interface Block { status: string; phase: string; startDay: string; completions: Unit[] }

const plusDays = (day: string, n: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

/**
 * Abgeschlossene Einheiten der Woche ab `monday`: Einträge im Trainingslog und
 * erledigte Planeinheiten; dieselbe Einheit (gleicher Tagebucheintrag) zählt einmal.
 */
export function unitsInWeek(workouts: Unit[], blocks: Block[], monday: string): number {
  const end = plusDays(monday, 7)
  const inWeek = (u: Unit) => u.day >= monday && u.day < end
  const logged = workouts.filter(inWeek)
  const known = new Set(logged.map((w) => w.diarySessionId).filter(Boolean))
  const planned = blocks.flatMap((b) => b.completions).filter((c) => inWeek(c) && !(c.diarySessionId && known.has(c.diarySessionId)))
  return Math.min(50, logged.length + planned.length)
}

/**
 * Wessen Einheiten zählen: die des Kontoinhabers, nie die des gerade gewählten
 * Profils. Das ist das Eigenprofil (`ownProfileOf`); ausserhalb der
 * Trainerrolle auch ein benanntes Eigenprofil oder das einzige. Ist er nicht
 * sicher zu bestimmen: `null`, dann wird nichts gemeldet.
 */
export function accountHolder<T extends Person>(athletes: T[], role: string): T | null {
  const own = ownProfileOf(athletes)
  if (own || role === 'coach') return own
  return athletes.find((a) => a.isSelf && !a.archived) ?? (athletes.length === 1 ? athletes[0] : null)
}

/** Erholungswoche laut Plan: der aktive Block ist ein Übergangsblock. */
export const planRecovery = (blocks: Block[]): boolean => blocks.some((b) => b.status === 'active' && b.phase === 'TRANSITION')
