import type { StoredQuarantineEntry as Held } from './quarantine'
import { consentFor } from '@/domain/health'
import { arrange, idOf, listOf, withList, type Entry, type ListArea } from '@/domain/syncRecords'
import { CURRENT_SCHEMA_VERSION, isSideValue, parseStoredData, REPAIRED, type LoadReport, type ValidatedData } from './schema'

/** Abgewiesene Rohdaten auf dem Gerät (`quarantine.ts`). */
export const QUARANTINE_KEY = 'kydon.quarantine.v1'

/** Mehr als das hält die Quarantäne nicht — sie darf den Bestand nicht verdrängen. */
export const QUARANTINE_MAX_CHARS = 1_500_000

/** Scheiterte dieser Eintrag an einem Nebenwert? Die Begründung beginnt mit der Stelle (`schema.ts`). */
const failedOnSideValue = (e: Held): boolean => isSideValue(e.kind, e.reason.split(':')[0])

const sameList = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Einträge, die allein an einem unmöglichen Nebenwert gescheitert waren
 * (21,5 °C stand als 215 im Bestand): festhalten und zurückholen.
 *
 * Was `parseStoredData` eben ausgebessert hat (`report.repaired`), kommt mit
 * Rohwert in die Quarantäne und wird gleich gespeichert. Was schon früher
 * herausgefallen ist, kommt ohne diese Angabe zurück; geraten wird nichts.
 * NICHT zurück kommt, was es schon gibt (auch neu angelegt), was ausdrücklich
 * gelöscht wurde, was zu Personen gehört, die es hier nicht mehr gibt oder
 * erst seit dem Zurücksetzen, und Laborwerte nach einem Widerruf.
 *
 * Synchron und beim Laden: Der Eintrag muss im Bestand stehen, bevor jemand
 * schreibt. Als erledigt gilt er erst, wenn der Bestand gespeichert ist;
 * scheitert das, versucht es der nächste Start wieder.
 */
export function reviveFromQuarantine(data: ValidatedData, report: LoadReport, save: (data: ValidatedData) => boolean, now = new Date()): ValidatedData {
  let held: Held[] = []
  try {
    const text = localStorage.getItem(QUARANTINE_KEY)
    if (report.repaired.length === 0 && !text) return data
    const parsed: unknown = JSON.parse(text ?? '[]')
    if (Array.isArray(parsed)) held = parsed as Held[]
  } catch {
    if (report.repaired.length === 0) return data
  }

  const at = now.toISOString()
  const done = { settledAt: at, repaired: true, seenAt: undefined }
  const keyOf = (e: { kind: string; id: string; raw: unknown }) => `${e.kind}|${e.id}|${JSON.stringify(e.raw)}`
  const fresh = new Map(report.repaired.map((r) => [keyOf(r), r]))
  let next = data
  let changed = fresh.size > 0
  held = held.map((e) => {
    if (!e || typeof e.reason !== 'string' || typeof e.id !== 'string') return e
    const again = fresh.get(keyOf(e))
    if (again) {
      fresh.delete(keyOf(e))
      return { ...e, ...done, removed: again.removed }
    }
    if (e.settledAt || !failedOnSideValue(e)) return e
    changed = true
    const revived = revive(next, e)
    if (!revived) return { ...e, settledAt: at }
    next = revived.data
    return { ...e, ...done, removed: revived.removed }
  })
  for (const r of fresh.values()) held.push({ ...r, ...done, savedAt: at, schemaVersion: CURRENT_SCHEMA_VERSION })

  const known = new Set(report.repaired.map(keyOf))
  for (const e of held) {
    if (e?.repaired && !e.seenAt && !known.has(keyOf(e))) report.repaired.push({ kind: e.kind, id: e.id, reason: REPAIRED, raw: e.raw, removed: e.removed })
  }
  if (changed && ((next === data && report.repaired.length === 0) || save(next))) {
    try {
      const text = JSON.stringify(held)
      if (text.length <= QUARANTINE_MAX_CHARS) localStorage.setItem(QUARANTINE_KEY, text)
    } catch {
      /* Beim nächsten Start noch einmal: der Eintrag steht dann schon im Bestand. */
    }
  }
  return next
}

/** Schon wieder da? Dieselbe Kennung, oder derselbe Eintrag neu angelegt. */
const SAME: Partial<Record<string, (a: Entry, b: Entry) => boolean>> = {
  results: (a, b) => a.testSlug === b.testSlug && String(a.performedAt).slice(0, 10) === String(b.performedAt).slice(0, 10) && sameList(a.values, b.values),
  // Ein Tag hat genau einen Tagebucheintrag; der neue gilt.
  diary: (a, b) => a.day === b.day,
  peakWeeks: (a, b) => a.eventDate === b.eventDate,
  labs: (a, b) => a.day === b.day && a.marker === b.marker && a.value === b.value,
}

function revive(data: ValidatedData, e: Held): { data: ValidatedData; removed: string[] | undefined } | null {
  // Durch denselben Lesepfad wie der Bestand: Migration, Ausbesserung, Prüfung.
  const version = Math.min(Math.max(Number(e.schemaVersion) || CURRENT_SCHEMA_VERSION, 5), CURRENT_SCHEMA_VERSION)
  const isDay = e.kind === 'testDays'
  const lists = isDay ? {} : e.kind === 'health.labs' ? { health: { labs: [e.raw] } } : { [e.kind]: [e.raw] }
  const read = parseStoredData({ version, athletes: [{ id: 'x', name: '', createdAt: e.savedAt, ...lists }], activeAthleteId: 'x', testDays: isDay ? [e.raw] : [] })
  const removed = read.report.repaired[0]?.removed
  // Nach «Alles löschen» entsteht «athlete-1» neu: dorthin gehört Altes nicht.
  const olderPerson = (ids: string[] | null) => data.athletes.some((a) => a.createdAt < e.savedAt && (!ids || ids.includes(a.id)))

  if (isDay) {
    const day = read.data?.testDays[0]
    if (!day || !olderPerson(day.athleteIds.length > 0 ? day.athleteIds : null)) return null
    if (data.deletions.some((m) => (m.area as string) === 'testDays' && m.id === day.id && m.gone)) return null
    const there = data.testDays.some(
      (d) => d.id === day.id || (d.plannedOn === day.plannedOn && d.title === day.title && sameList(d.testSlugs, day.testSlugs) && sameList([...d.athleteIds].sort(), [...day.athleteIds].sort())),
    )
    return there ? null : { data: { ...data, testDays: [...data.testDays, day] }, removed }
  }

  const area = e.kind.slice(e.kind.lastIndexOf('.') + 1) as ListArea
  const athleteId = e.id.slice(0, e.id.lastIndexOf('/'))
  const athlete = data.athletes.find((a) => a.id === athleteId)
  const entry = read.data && listOf(read.data.athletes[0], area)[0]
  if (!athlete || !entry || !olderPerson([athleteId])) return null
  // Widerruf heisst weg: nur, wenn die Einwilligung seit damals ununterbrochen gilt.
  if (area === 'labs') {
    const lab = consentFor(athlete.health, 'lab')
    if (lab.state !== 'granted' || !lab.grantedAt || lab.grantedAt >= e.savedAt) return null
  }
  const id = idOf(area, entry)
  if (athlete.deletions.some((m) => m.area === area && m.id === id && m.gone)) return null
  const list = listOf(athlete, area)
  if (list.some((x) => idOf(area, x) === id || SAME[area]?.(x, entry))) return null
  const entries = new Map([...list, entry].map((x) => [idOf(area, x), x]))
  const next = withList(athlete, area, arrange(area, entries.keys(), entries))
  return { data: { ...data, athletes: data.athletes.map((a) => (a === athlete ? next : a)) }, removed }
}
