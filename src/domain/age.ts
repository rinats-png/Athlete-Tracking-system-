/**
 * Die eine Altersrechnung. Überall, wo ein Alter zu einer Messung gehört, ist
 * der Stichtag das Messdatum — nicht der Tag, an dem gerechnet wird.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})/

/** Kalendertag aus `YYYY-MM-DD`; null, wenn es ihn nicht gibt. */
function calendarDay(text: string): [number, number, number] | null {
  const match = DAY.exec(text)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const probe = new Date(Date.UTC(year, month - 1, day))
  return probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day ? null : [year, month, day]
}

/**
 * Vollendete Jahre an einem Stichtag. Null bei fehlendem, unvollständigem oder
 * unmöglichem Geburtsdatum (auch: Stichtag vor der Geburt). Wer am 29. Februar
 * geboren ist, wird ausserhalb eines Schaltjahrs am 1. März ein Jahr älter.
 *
 * Ein reiner Tag als Stichtag (`YYYY-MM-DD`) wird als Kalendertag gelesen und
 * nie über die Zeitzone verschoben; ein Zeitstempel zählt in Ortszeit.
 */
export function ageAt(birthDate: string | null, at: string | Date): number | null {
  const born = calendarDay(birthDate ?? '')
  if (!born) return null
  let on: [number, number, number] | null
  if (typeof at === 'string' && at.length === 10) {
    on = calendarDay(at)
  } else {
    const now = new Date(at)
    on = Number.isNaN(now.getTime()) ? null : [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  }
  if (!on) return null
  let age = on[0] - born[0]
  if (on[1] < born[1] || (on[1] === born[1] && on[2] < born[2])) age -= 1
  return age >= 0 && age <= 120 ? age : null
}
