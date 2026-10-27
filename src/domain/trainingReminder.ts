import { addDays, occurrences, type Occurrence } from '@/domain/trainingBlock'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Erinnerung am Trainingstag (Schema 47, docs/kalender-erinnerung.md).
 *
 * Reine Rechnung auf Ortszeit des Geräts: Tag «YYYY-MM-DD» und Uhrzeit
 * «HH:MM» werden übergeben, nie aus der Uhr gelesen. Ein Termin mit Uhrzeit
 * erinnert `leadMin` Minuten davor (das kann am Vorabend sein), einer ohne
 * Uhrzeit am Trainingstag um `dayAt`. Erledigte und vergangene Termine
 * erinnern nicht. Wie die Erinnerung ankommt (Push vom Server oder nur bei
 * offener App), entscheidet die Oberfläche, nicht diese Rechnung.
 */

/** Wählbarer Vorlauf in Minuten (0 = zur Uhrzeit). */
export const REMINDER_LEADS = [0, 15, 30, 60, 120] as const
/** Uhrzeit für Termine ohne Uhrzeit, wenn nichts anderes gewählt ist. */
export const DEFAULT_DAY_AT = '08:00'
/** Wie weit voraus Erinnerungen an den Server gemeldet werden (Push), höchstens so viele. */
export const REMINDER_HORIZON_DAYS = 14
export const REMINDER_MAX = 20

export interface ReminderSlot {
  sessionId: string
  planned: string
  /** Tag und Uhrzeit des Termins (Uhrzeit `null` = ganztägig). */
  date: string
  time: string | null
  /** Wann erinnert wird, Ortszeit. */
  day: string
  at: string
}

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const fromMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** Zeitpunkt der Erinnerung für einen Termin. */
export function reminderFor(o: Pick<Occurrence, 'date' | 'time'>, r: { leadMin: number; dayAt: string }): { day: string; at: string } {
  if (o.time == null) return { day: o.date, at: r.dayAt }
  let m = toMin(o.time) - r.leadMin
  let day = o.date
  while (m < 0) {
    m += 1440
    day = addDays(day, -1)
  }
  return { day, at: fromMin(m) }
}

/**
 * Kommende Erinnerungen eines aktiven Blocks mit eingeschalteter Erinnerung:
 * offene Termine ab heute, deren Erinnerung nach `nowLocal` («YYYY-MM-DDTHH:MM»)
 * liegt, bis `horizonDays` voraus, nach Zeitpunkt sortiert, höchstens `max`.
 */
export function upcomingReminders(block: StoredTrainingBlock, nowLocal: string, horizonDays = REMINDER_HORIZON_DAYS, max = REMINDER_MAX): ReminderSlot[] {
  if (block.status !== 'active' || !block.reminder) return []
  const today = nowLocal.slice(0, 10)
  const limit = addDays(today, horizonDays)
  const r = block.reminder
  return occurrences(block, today)
    .filter((o) => !o.done && o.date >= today && o.date <= limit)
    .map((o) => ({ sessionId: o.session.id, planned: o.planned, date: o.date, time: o.time, ...reminderFor(o, r) }))
    .filter((x) => `${x.day}T${x.at}` > nowLocal)
    .sort((a, b) => `${a.day}T${a.at}`.localeCompare(`${b.day}T${b.at}`))
    .slice(0, max)
}
