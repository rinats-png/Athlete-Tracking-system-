import { getTest } from '@/data/testCatalog'
import type { DueTest } from '@/domain/reminders'
import type { AppLocale } from '@/types/domain'
import { localDay } from '@/domain/diary'
import { isValidTimeZone, vtimezone, zonedInstant, zonedStamp } from '@/lib/export/timeZone'

/**
 * Fälligkeitstermine als Kalenderdatei.
 *
 * DER GRUND, WARUM ES DAS GIBT: eine Erinnerung, die nur in der App steht,
 * erreicht niemanden — die App wird viermal im Jahr geöffnet, und genau
 * dazwischen müsste die Erinnerung kommen. Ein Kalendereintrag dagegen liegt
 * dort, wo ohnehin jeden Tag jemand hinsieht, funktioniert offline, braucht
 * keinen Server und keine Erlaubnis.
 *
 * Bewusst ein ganztägiger Termin mit Voralarm statt einer Uhrzeit: wann
 * jemand testen kann, weiss die App nicht, und eine erfundene Uhrzeit wäre
 * eine Behauptung über seinen Tag.
 */

/** Wie viele Tage vor dem Termin der Voralarm ausgelöst wird. */
export const ALARM_LEAD_DAYS = 3

/**
 * Zeilen nach RFC 5545 falten: höchstens 75 Oktett je Zeile, Fortsetzung mit
 * einem führenden Leerzeichen. Ohne das Falten verwerfen manche Kalender die
 * Datei stillschweigend — und der Nutzer sähe nur, dass nichts passiert.
 */
function fold(line: string): string {
  const bytes = [...line]
  const out: string[] = []
  let current = ''
  let length = 0
  for (const char of bytes) {
    const size = new TextEncoder().encode(char).length
    if (length + size > 73) {
      out.push(current)
      current = ''
      length = 0
    }
    current += char
    length += size
  }
  out.push(current)
  return out.join('\r\n ')
}

/** Sonderzeichen nach RFC 5545 maskieren. */
function escape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

function stamp(date: Date): string {
  return `${date.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`
}

function plusOneDay(day: string): string {
  const next = new Date(`${day}T00:00:00.000Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

/**
 * Baut die Kalenderdatei zu den fälligen Tests.
 *
 * `now` ist ein Parameter, damit sich das Ergebnis prüfen lässt, ohne von
 * der Uhr des Prüfrechners abzuhängen.
 */
export function buildIcs(due: DueTest[], locale: AppLocale, now: Date = new Date()): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KYDON//Performance Diagnostics//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]

  for (const entry of due) {
    const test = getTest(entry.slug)
    if (!test) continue
    const day = entry.dueOn.replace(/-/g, '')
    const title =
      locale === 'de' ? `Nachmessung: ${test.name.de}` : `Re-test: ${test.name.en}`
    const description =
      locale === 'de'
        ? `Zuletzt gemessen am ${localDay(new Date(entry.lastPerformedAt))}. Vorgeschlagenes Intervall: ${entry.intervalDays} Tage. Bedingungen wie beim letzten Mal halten, sonst sind die beiden Messungen nicht vergleichbar.`
        : `Last measured on ${localDay(new Date(entry.lastPerformedAt))}. Suggested interval: ${entry.intervalDays} days. Keep the conditions identical, otherwise the two measurements are not comparable.`

    lines.push(
      'BEGIN:VEVENT',
      fold(`UID:${entry.slug}-${entry.dueOn}@baseline`),
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${day}`,
      `DTEND;VALUE=DATE:${plusOneDay(entry.dueOn).replace(/-/g, '')}`,
      fold(`SUMMARY:${escape(title)}`),
      fold(`DESCRIPTION:${escape(description)}`),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `TRIGGER:-P${ALARM_LEAD_DAYS}D`,
      fold(`DESCRIPTION:${escape(title)}`),
      'END:VALARM',
      'END:VEVENT',
    )
  }

  lines.push('END:VCALENDAR')
  // RFC 5545 verlangt CRLF; mit \n allein lehnen einige Kalender die Datei ab.
  return `${lines.join('\r\n')}\r\n`
}

/**
 * Trainingstermine als Kalenderdatei (Plankalender). Die UID hängt am
 * geplanten Termin, damit ein erneuter Import einen verschobenen Termin
 * ersetzt statt verdoppelt.
 *
 * UHRZEIT (ab Schema 47): Ein Termin ohne Uhrzeit bleibt ganztägig
 * (`DTSTART;VALUE=DATE`) — die App erfindet keine. Hat er eine, steht er als
 * Wanduhrzeit in der Zeitzone des Geräts in der Datei
 * (`DTSTART;TZID=Europe/Berlin:20261009T183000`), mit dem zugehörigen
 * `VTIMEZONE`-Block (RFC 5545, 3.6.5; erzeugt aus der Zeitzonendatenbank des
 * Geräts, `timeZone.ts`). So bleibt 18:00 auch 18:00, wenn der Kalender in
 * einer anderen Zone geöffnet oder der Termin über eine Zeitumstellung
 * hinweg verschoben wird. Ist die Zeitzone unbekannt (kein `Intl`), steht der
 * Termin wie zuvor als Zeitpunkt in UTC (`DTSTART:…Z`), umgerechnet aus der
 * Ortszeit des Geräts. `X-WR-TIMEZONE` nennt die Zone zusätzlich (für
 * Kalender, die nur diese Angabe lesen). Dauer: geplante Minuten, sonst 60;
 * das Ende wird über den Zeitpunkt gerechnet, stimmt also auch über eine
 * Umstellung hinweg.
 *
 * ERINNERUNG: `alarm.minutesBefore` vor einem Termin mit Uhrzeit,
 * `alarm.dayAt` («HH:MM») am Tag eines ganztägigen Termins (VALARM).
 *
 * ERNEUTER IMPORT («Kalender aktualisieren», ohne Server): Die UID ist fest
 * je Termin (aus Block-, Einheiten- und Plantermin abgeleitet, nie zufällig),
 * `SEQUENCE` steigt mit jeder inhaltlichen Änderung, `LAST-MODIFIED` nennt
 * deren Zeitpunkt (`icsSync.ts`). So ersetzt ein Kalender, der UIDs achtet,
 * den bestehenden Termin, statt ihn zu verdoppeln. Gestrichene Einheiten
 * gehen als `STATUS:CANCELLED` (ohne Alarm) mit, damit sie dort verschwinden
 * bzw. als abgesagt erscheinen.
 */
export interface PlanIcsEvent {
  uid: string
  /** Tag «YYYY-MM-DD» (Ortszeit). */
  date: string
  title: string
  description: string
  /** Wanduhrzeit «HH:MM» in der Zeitzone des Geräts; fehlt = ganztägig. */
  time?: string | null
  durationMin?: number | null
  alarm?: { minutesBefore: number; dayAt: string } | null
  /** Änderungszähler (RFC 5545, 3.8.7.4); fehlt = 0. */
  sequence?: number
  /** Zeitpunkt der letzten inhaltlichen Änderung (ISO); fehlt = ohne LAST-MODIFIED. */
  lastModified?: string | null
  /** Gestrichen: als abgesagt mitliefern. */
  cancelled?: boolean
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export function buildPlanIcs(events: PlanIcsEvent[], now: Date = new Date(), timeZone?: string): string {
  const lines: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KYDON//Training Plan//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  const zone = isValidTimeZone(timeZone) ? timeZone : null
  if (timeZone) lines.push(fold(`X-WR-TIMEZONE:${timeZone}`))
  const timed = events.filter((e) => e.time != null && TIME.test(e.time))
  if (zone && timed.length > 0) {
    const years = timed.map((e) => Number(e.date.slice(0, 4)))
    lines.push(...vtimezone(zone, Math.min(...years), Math.max(...years)).map(fold))
  }
  for (const e of events) {
    const hasTime = e.time != null && TIME.test(e.time)
    lines.push('BEGIN:VEVENT', fold(`UID:${e.uid}@kydon-plan`), `DTSTAMP:${stamp(now)}`, `SEQUENCE:${Math.max(0, Math.floor(e.sequence ?? 0))}`)
    if (e.lastModified && Number.isFinite(Date.parse(e.lastModified))) lines.push(`LAST-MODIFIED:${stamp(new Date(e.lastModified))}`)
    lines.push(e.cancelled ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED')
    if (hasTime) {
      const minutes = Math.max(1, e.durationMin ?? 60)
      if (zone) {
        const start = zonedInstant(e.date, e.time!, zone)
        const end = start + minutes * 60_000
        lines.push(fold(`DTSTART;TZID=${zone}:${zonedStamp(start, zone)}`), fold(`DTEND;TZID=${zone}:${zonedStamp(end, zone)}`))
      } else {
        // Ohne bekannte Zone: Zeitpunkt in UTC aus der Ortszeit des Geräts.
        const start = new Date(`${e.date}T${e.time}:00`)
        lines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + minutes * 60_000))}`)
      }
    } else {
      lines.push(`DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${plusOneDay(e.date).replace(/-/g, '')}`)
    }
    lines.push(fold(`SUMMARY:${escape(e.title)}`), fold(`DESCRIPTION:${escape(e.description)}`), hasTime ? 'TRANSP:OPAQUE' : 'TRANSP:TRANSPARENT')
    if (e.alarm && !e.cancelled) {
      const trigger = hasTime ? (e.alarm.minutesBefore > 0 ? `-PT${e.alarm.minutesBefore}M` : 'PT0S') : `PT${Number(e.alarm.dayAt.slice(0, 2))}H${Number(e.alarm.dayAt.slice(3, 5))}M`
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER;RELATED=START:${trigger}`, fold(`DESCRIPTION:${escape(e.title)}`), 'END:VALARM')
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}
