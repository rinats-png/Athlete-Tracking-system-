/**
 * Wochenleiste auf «Heute» (Redesign nach 63461/63462, docs/redesign.md):
 * Montag bis Sonntag der laufenden Woche, je Tag geplant/erledigt, dazu
 * «x / y Einheiten».
 *
 * Grundlage sind ausschließlich vorhandene Daten: die Termine des aktiven
 * Blocks (geplant, erledigt) und die im Trainingslog erfassten Einheiten
 * (erledigt). Ohne Block zählt nur das Log; dann gibt es keinen Nenner und
 * `planned` ist `null` — keine erfundene Wochenvorgabe.
 *
 * Rein: kein React, kein Speicher, keine Uhr (Tag wird übergeben).
 */

export interface StripDay {
  /** ISO-Tag `YYYY-MM-DD`. */
  date: string
  /** 0 = Montag … 6 = Sonntag. */
  weekday: number
  planned: number
  done: number
  isToday: boolean
}

export interface WeekStrip {
  days: StripDay[]
  /** Erledigte Einheiten der Woche (Plan oder Log). */
  done: number
  /** Geplante Einheiten der Woche; `null`, wenn es keinen Plan gibt. */
  planned: number | null
}

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function mondayOf(iso: string): string {
  const wd = (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7
  return shift(iso, -wd)
}

export function weekStrip(today: string, plan: { date: string; done: boolean }[] | null, loggedDays: string[]): WeekStrip {
  const monday = mondayOf(today)
  const days: StripDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = shift(monday, i)
    return { date, weekday: i, planned: 0, done: 0, isToday: date === today }
  })
  const byDate = new Map(days.map((d) => [d.date, d]))
  for (const o of plan ?? []) {
    const d = byDate.get(o.date)
    if (!d) continue
    d.planned += 1
    if (o.done) d.done += 1
  }
  // Einheiten aus dem Log zählen dort, wo der Plan für diesen Tag nichts
  // als erledigt kennt (freies Training, ältere Einträge).
  const logged = new Map<string, number>()
  for (const day of loggedDays) if (byDate.has(day)) logged.set(day, (logged.get(day) ?? 0) + 1)
  for (const [day, n] of logged) {
    const d = byDate.get(day)!
    if (d.done < n) d.done = n
  }
  const done = days.reduce((a, d) => a + d.done, 0)
  const planned = plan == null ? null : days.reduce((a, d) => a + d.planned, 0)
  return { days, done, planned }
}

/** Erfasste Trainingsminuten der laufenden Woche (Trainingslog); `null`, wenn keine Dauer erfasst ist. */
export function weekMinutes(today: string, workouts: { day: string; durationMin: number | null }[]): number | null {
  const monday = mondayOf(today)
  const sunday = shift(monday, 6)
  const inWeek = workouts.filter((w) => w.day >= monday && w.day <= sunday && w.durationMin != null)
  return inWeek.length ? inWeek.reduce((a, w) => a + (w.durationMin ?? 0), 0) : null
}
