/**
 * Zeitzonenregeln für die Kalenderdatei, ohne Bibliothek (RFC 5545, 3.6.5).
 *
 * WARUM: Ein Termin mit Uhrzeit ist eine Wanduhrzeit («Dienstag 18:00 in
 * Berlin»), kein Zeitpunkt. Steht er als `DTSTART;TZID=…:…T180000` in der
 * Datei, bleibt er 18:00 — auch wenn der Kalender in einer anderen Zone
 * geöffnet wird oder der Termin später im Kalender über eine Umstellung
 * hinweg wiederholt wird. RFC 5545 verlangt zu jeder TZID einen
 * `VTIMEZONE`-Block in derselben Datei.
 *
 * WIE: Die Regeln stehen in der Zeitzonendatenbank des Geräts und sind über
 * `Intl.DateTimeFormat` lesbar, nicht aber als Regel («letzter Sonntag im
 * März»). Deshalb werden die Umstellungen im Zeitraum der Termine gesucht
 * (Tagesschritte, dann Halbierung auf die Minute) und je Umstellung als
 * eigener `STANDARD`/`DAYLIGHT`-Teil mit festem `DTSTART` geschrieben — ohne
 * `RRULE`, für die Jahre der Termine vollständig. Das ist nach RFC 5545
 * gültig und braucht keine eigene Regelkunde.
 */

const MIN = 60_000
const DAY = 86_400_000

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    formatters.set(timeZone, f)
  }
  return f
}

/** Gültige IANA-Zone des Geräts? (Ohne `Intl` oder bei unbekanntem Namen: nein.) */
export function isValidTimeZone(timeZone: string | null | undefined): timeZone is string {
  if (!timeZone) return false
  try {
    formatter(timeZone)
    return true
  } catch {
    return false
  }
}

/** Wanduhr der Zone zu einem Zeitpunkt, als UTC-Millisekunden gelesen. */
function wallMs(instant: number, timeZone: string): number {
  const p: Record<string, number> = {}
  for (const part of formatter(timeZone).formatToParts(new Date(instant))) if (part.type !== 'literal') p[part.type] = Number(part.value)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour === 24 ? 0 : p.hour, p.minute, p.second)
}

/** Abstand der Zone zu UTC in Minuten (Berlin im Sommer: +120). */
export function offsetMinutes(instant: number, timeZone: string): number {
  return Math.round((wallMs(Math.floor(instant / 1000) * 1000, timeZone) - Math.floor(instant / 1000) * 1000) / MIN)
}

/**
 * Zeitpunkt zu einer Wanduhrzeit der Zone. Eine Uhrzeit, die es wegen der
 * Umstellung nicht gibt (Lücke im Frühjahr), rückt um die Lücke nach vorn;
 * eine doppelte (Herbst) gilt in der ersten, früheren Bedeutung.
 */
export function zonedInstant(day: string, time: string, timeZone: string): number {
  const wall = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), Number(time.slice(0, 2)), Number(time.slice(3, 5)))
  const before = offsetMinutes(wall - DAY, timeZone)
  const after = offsetMinutes(wall + DAY, timeZone)
  // Beide Deutungen prüfen (Abstand vor und nach dem Tag); die erste, die auf dieselbe Wanduhr zurückführt, gilt.
  for (const off of [before, after]) {
    const t = wall - off * MIN
    if (offsetMinutes(t, timeZone) === off) return t
  }
  return wall - before * MIN
}

/** Wanduhr der Zone als «YYYYMMDDTHHMMSS» (Form für `DTSTART;TZID=…`). */
export function zonedStamp(instant: number, timeZone: string): string {
  return new Date(wallMs(instant, timeZone)).toISOString().replace(/[-:]/g, '').slice(0, 15)
}

function utcOffset(min: number): string {
  const sign = min < 0 ? '-' : '+'
  const a = Math.abs(min)
  return `${sign}${String(Math.floor(a / 60)).padStart(2, '0')}${String(a % 60).padStart(2, '0')}`
}

interface Transition {
  at: number
  from: number
  to: number
}

/** Umstellungen der Zone zwischen zwei Zeitpunkten, auf die Minute genau. */
export function transitions(timeZone: string, startMs: number, endMs: number): Transition[] {
  const out: Transition[] = []
  let prev = startMs
  let prevOff = offsetMinutes(prev, timeZone)
  for (let t = startMs + DAY; t <= endMs + DAY; t += DAY) {
    const off = offsetMinutes(t, timeZone)
    if (off !== prevOff) {
      let lo = prev
      let hi = t
      while (hi - lo > MIN) {
        const mid = lo + Math.floor((hi - lo) / 2 / MIN) * MIN
        if (offsetMinutes(mid, timeZone) === prevOff) lo = mid
        else hi = mid
      }
      out.push({ at: hi, from: prevOff, to: off })
      prevOff = off
    }
    prev = t
  }
  return out
}

/**
 * `VTIMEZONE` für die Jahre `fromYear`–`toYear` (Zeilen ohne Faltung).
 * Erster Teil: die Zone am 1. Januar des ersten Jahres (gilt ab dort), dann
 * je Umstellung ein Teil. `DAYLIGHT` heißt: Abstand größer als der kleinste
 * Abstand im Zeitraum (so auch auf der Südhalbkugel richtig).
 */
export function vtimezone(timeZone: string, fromYear: number, toYear: number): string[] {
  const start = Date.UTC(fromYear, 0, 1) - 14 * 60 * MIN
  const end = Date.UTC(toYear + 1, 0, 1) + 14 * 60 * MIN
  const first = offsetMinutes(start, timeZone)
  const list = transitions(timeZone, start, end)
  const standard = Math.min(first, ...list.map((x) => x.to))
  const part = (kind: 'STANDARD' | 'DAYLIGHT', dtstart: string, from: number, to: number) => [`BEGIN:${kind}`, `DTSTART:${dtstart}`, `TZOFFSETFROM:${utcOffset(from)}`, `TZOFFSETTO:${utcOffset(to)}`, `END:${kind}`]
  const lines = ['BEGIN:VTIMEZONE', `TZID:${timeZone}`]
  lines.push(...part(first > standard ? 'DAYLIGHT' : 'STANDARD', zonedStamp(start, timeZone), first, first))
  // DTSTART eines Teils ist die Ortszeit VOR der Umstellung (RFC 5545, Beispiel 3.6.5).
  for (const x of list) lines.push(...part(x.to > standard ? 'DAYLIGHT' : 'STANDARD', new Date(x.at + x.from * MIN).toISOString().replace(/[-:]/g, '').slice(0, 15), x.from, x.to))
  lines.push('END:VTIMEZONE')
  return lines
}
