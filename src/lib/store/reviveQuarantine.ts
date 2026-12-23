import type { StoredQuarantineEntry as Held } from './quarantine'
import { CURRENT_SCHEMA_VERSION, parseStoredData, REPAIRED_TEMPERATURE, type LoadReport, type ValidatedData } from './schema'

/** Abgewiesene Rohdaten auf dem Gerät (`quarantine.ts`). */
export const QUARANTINE_KEY = 'kydon.quarantine.v1'

/** Mehr als das hält die Quarantäne nicht — sie darf den Bestand nicht verdrängen. */
export const QUARANTINE_MAX_CHARS = 1_500_000

/** Scheiterte dieser Eintrag an der Temperatur? (Begründung aus der Datenprüfung, `schema.ts`) */
const failedOnTemperature = (e: Held): boolean =>
  (e.kind === 'testDays' && e.reason.startsWith('conditions.temperatureC:')) || (e.kind === 'results' && e.reason.startsWith('context.temperatureC:'))

const sameList = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Einträge, die allein an einer unmöglichen Temperatur gescheitert waren
 * («21.5» stand als 215 im Bestand): festhalten und zurückholen.
 *
 * Was `parseStoredData` eben ausgebessert hat (`report.repaired`), kommt mit
 * Rohwert in die Quarantäne und wird gleich gespeichert. Was schon früher
 * herausgefallen ist, kommt mit leerer Temperatur zurück; geraten wird nichts.
 * NICHT zurück kommt, was es schon gibt (auch neu angelegt), was ausdrücklich
 * gelöscht wurde, und was zu Personen gehört, die es hier nicht mehr gibt oder
 * erst seit dem Zurücksetzen.
 *
 * Synchron und beim Laden: Der Eintrag muss im Bestand stehen, bevor jemand
 * schreibt. Als erledigt gilt er erst, wenn der Bestand gespeichert ist;
 * scheitert das, versucht es der nächste Start wieder.
 */
export function reviveFromQuarantine(data: ValidatedData, report: LoadReport, save: (data: ValidatedData) => boolean, now = new Date()): ValidatedData {
  let held: Held[] = []
  try {
    const text = localStorage.getItem(QUARANTINE_KEY)
    // Die Kennung steht in jeder dieser Begründungen: ohne sie wird nichts gelesen.
    if (report.repaired.length === 0 && !text?.includes('temperatureC')) return data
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
    if (fresh.delete(keyOf(e))) return { ...e, ...done }
    if (e.settledAt || !failedOnTemperature(e)) return e
    changed = true
    const revived = revive(next, e)
    if (!revived) return { ...e, settledAt: at }
    next = revived
    return { ...e, ...done }
  })
  for (const r of fresh.values()) held.push({ ...r, ...done, savedAt: at, schemaVersion: CURRENT_SCHEMA_VERSION })

  const known = new Set(report.repaired.map(keyOf))
  for (const e of held) {
    if (e?.repaired && !e.seenAt && !known.has(keyOf(e))) report.repaired.push({ kind: e.kind, id: e.id, reason: REPAIRED_TEMPERATURE, raw: e.raw })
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

function revive(data: ValidatedData, e: Held): ValidatedData | null {
  // Durch denselben Lesepfad wie der Bestand: Migration, Ausbesserung, Prüfung.
  const version = Math.min(Math.max(Number(e.schemaVersion) || CURRENT_SCHEMA_VERSION, 5), CURRENT_SCHEMA_VERSION)
  const store = (testDays: unknown[], results: unknown[]) =>
    parseStoredData({ version, athletes: [{ id: 'x', name: '', createdAt: e.savedAt, results }], activeAthleteId: 'x', testDays }).data
  // Nach «Alles löschen» entsteht «athlete-1» neu: dorthin gehört Altes nicht.
  const olderPerson = (ids: string[] | null) => data.athletes.some((a) => a.createdAt < e.savedAt && (!ids || ids.includes(a.id)))

  if (e.kind === 'testDays') {
    const day = store([e.raw], [])?.testDays[0]
    if (!day || !olderPerson(day.athleteIds.length > 0 ? day.athleteIds : null)) return null
    if (data.deletions.some((m) => (m.area as string) === 'testDays' && m.id === day.id && m.gone)) return null
    const there = data.testDays.some(
      (d) => d.id === day.id || (d.plannedOn === day.plannedOn && d.title === day.title && sameList(d.testSlugs, day.testSlugs) && sameList([...d.athleteIds].sort(), [...day.athleteIds].sort())),
    )
    return there ? null : { ...data, testDays: [...data.testDays, day] }
  }

  const athleteId = e.id.slice(0, e.id.lastIndexOf('/'))
  const athlete = data.athletes.find((a) => a.id === athleteId)
  const result = store([], [e.raw])?.athletes[0]?.results[0]
  if (!athlete || !result || !olderPerson([athleteId])) return null
  if (athlete.deletions.some((m) => m.area === 'results' && m.id === result.id && m.gone)) return null
  const there = athlete.results.some(
    (r) => r.id === result.id || (r.testSlug === result.testSlug && r.performedAt.slice(0, 10) === result.performedAt.slice(0, 10) && sameList(r.values, result.values)),
  )
  if (there) return null
  const results = [...athlete.results, result].sort((a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime())
  return { ...data, athletes: data.athletes.map((a) => (a === athlete ? { ...a, results } : a)) }
}
