import type { StoredTestDay } from '@/lib/store/localStore'

/**
 * Der Testtag: mehrere Athleten, mehrere Stationen, ein Termin.
 *
 * DER GRUND, WARUM ES DAS GIBT: die App konnte bisher eine Station für alle
 * (Gruppentest) oder alle Stationen für einen (Termin). Ein Trainer, der
 * fünfzehn Leute über fünf Stationen schickt, hat beides gleichzeitig — und
 * das eigentliche Problem ist keins der Messung, sondern der Organisation:
 * wer steht wann wo, ohne dass sich zwei Gruppen an derselben Station
 * treffen.
 *
 * Der Laufplan hier ist ein Rundlauf: Gruppe i beginnt an Station i und
 * rückt je Runde um eine weiter. Damit ist jede Station in jeder Runde von
 * genau einer Gruppe belegt — das ist keine Optimierung, sondern die
 * Bedingung dafür, dass der Plan überhaupt durchführbar ist.
 */

export interface Station {
  slug: string
  /** Position im Plan, ab 1 — so steht es auf dem Stationsblatt. */
  number: number
}

export interface Slot {
  /** Runde, ab 1. */
  round: number
  /** Beginn in Minuten nach dem Start des Testtags. */
  startMinute: number
  stationSlug: string
  /** Die Athleten dieser Gruppe, in der Reihenfolge des Stationsblatts. */
  athleteIds: string[]
}

export interface RunPlan {
  stations: Station[]
  /** Die Gruppen in ihrer Nummerierung, ab 1. */
  groups: string[][]
  slots: Slot[]
  totalMinutes: number
}

export interface StationProgress {
  slug: string
  /** Wie viele Teilnehmer an dieser Station schon einen Wert haben. */
  measured: number
  /** Wie viele es sein sollten: Anwesende ohne die Ausgelassenen. */
  planned: number
  /** Ausgelassen und ohne Wert. */
  skipped: number
}

export type Skips = Pick<StoredTestDay, 'skipped'>

export type StationState = 'measured' | 'skipped' | 'open'

export type Attendance = 'present' | 'absent' | 'out'

/**
 * Gemessene sind nicht mehr ausgelassen: die Marke der Testtage dieses Datums
 * fällt weg, damit eine spätere Korrektur sie nicht wiederbelebt. Unveränderte
 * Testtage bleiben dieselben Objekte.
 */
export function clearSkipped(testDays: StoredTestDay[], athleteIds: ReadonlySet<string>, testSlug: string, plannedOn: string): StoredTestDay[] {
  return testDays.map((day) => {
    if (day.plannedOn !== plannedOn) return day
    const skipped = (day.skipped ?? []).filter((s) => !(s.testSlug === testSlug && athleteIds.has(s.athleteId)))
    return skipped.length === (day.skipped ?? []).length ? day : { ...day, skipped }
  })
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `testDayRun.ts`.
export { MAX_PARTICIPANTS, MAX_GROUP_SIZE, splitIntoGroups, runPlan, roundWindow, stationForGroup, stationState, progressOf, isComplete, attendanceOf, withAttendance, withSkipped, testDaysFor, testDayFor } from './testDayRun'
