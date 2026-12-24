/**
 * Die eine Altersrechnung. Überall, wo ein Alter zu einer Messung gehört, ist
 * der Stichtag das Messdatum — nicht der Tag, an dem gerechnet wird.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})/
/** Zeitstempel mit Zeitzonenangabe (`…Z`, `…+02:00`). */
const ZONED = /T.*(Z|[+-]\d{2}:?\d{2})$/

/**
 * Messzeitpunkte speichert die App als 12 Uhr Ortszeit des gewählten Tags. Mit
 * diesem Zuschlag ergibt der UTC-Tag wieder den gewählten Tag, für jede
 * Aufnahmezone von UTC−10 bis UTC+13:45 — gleich, wo später gelesen wird.
 */
const NOON_SHIFT_MS = 1.75 * 3_600_000

/** Kalendertag aus `YYYY-MM-DD`; null, wenn es ihn nicht gibt. */
export function calendarDay(text: string): [number, number, number] | null {
  const match = DAY.exec(text)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const probe = new Date(Date.UTC(year, month - 1, day))
  return probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day ? null : [year, month, day]
}

/** Kalendertag einer Messung aus ihrem Zeitstempel, unabhängig von der Zeitzone des Lesenden. */
function measurementDay(timestamp: string): string {
  const at = new Date(timestamp).getTime()
  return Number.isNaN(at) ? '' : new Date(at + NOON_SHIFT_MS).toISOString().slice(0, 10)
}

/**
 * Vollendete Jahre an einem Stichtag. Null bei fehlendem, unvollständigem oder
 * unmöglichem Geburtsdatum (auch: Stichtag vor der Geburt). Wer am 29. Februar
 * geboren ist, wird ausserhalb eines Schaltjahrs am 1. März ein Jahr älter.
 *
 * Ein reiner Tag als Stichtag (`YYYY-MM-DD`) wird als Kalendertag gelesen und
 * nie über die Zeitzone verschoben. Ein Zeitstempel mit Zonenangabe ist ein
 * Messzeitpunkt (siehe `measurementDay`); ein `Date` ist «jetzt» in Ortszeit.
 */
export function ageAt(birthDate: string | null, at: string | Date): number | null {
  const born = calendarDay(birthDate ?? '')
  if (!born) return null
  let on: [number, number, number] | null
  if (typeof at === 'string') {
    on = calendarDay(ZONED.test(at) ? measurementDay(at) : at)
  } else {
    on = Number.isNaN(at.getTime()) ? null : [at.getFullYear(), at.getMonth() + 1, at.getDate()]
  }
  if (!on) return null
  let age = on[0] - born[0]
  if (on[1] < born[1] || (on[1] === born[1] && on[2] < born[2])) age -= 1
  return age >= 0 && age <= 120 ? age : null
}
