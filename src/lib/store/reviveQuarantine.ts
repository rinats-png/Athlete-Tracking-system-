import type { StoredQuarantineEntry as Held } from './quarantine'
import { consentFor } from '@/domain/health'
import { arrange, idOf, listOf, withList, type Entry, type ListArea } from '@/domain/syncRecords'
import { CURRENT_SCHEMA_VERSION, isSideValue, parseStoredData, REPAIRED, type LoadReport, type ValidatedData } from './schema'

/** Abgewiesene Rohdaten auf dem Gerät (`quarantine.ts`). */
export const QUARANTINE_KEY = 'kydon.quarantine.v1'

/** Mehr als das hält die Quarantäne nicht — sie darf den Bestand nicht verdrängen. */
export const QUARANTINE_MAX_CHARS = 1_500_000

/** Darüber nur noch Vermerke und die geleerten Angaben selbst: ein paar Zeichen je Eintrag. */
const RESERVE_CHARS = 100_000

const at = (value: unknown, path: string): unknown => path.split('.').reduce<unknown>((v, key) => (v as Record<string, unknown> | null | undefined)?.[key], value)

/** Woran sich eine Ausbesserung wiedererkennen lässt, auch gekürzt: Eintrag, Angaben und ihre Werte. */
export const repairKey = (e: { kind: string; id: string; raw: unknown; removed?: string[] }): string =>
  JSON.stringify([e.kind, e.id, (e.removed ?? []).map((path) => [path, at(e.raw, path)])])

/** Nur Tag und geleerte Angaben: der übrige Eintrag steht im Bestand. */
function slim(e: Held): Held {
  const from = e.raw as Record<string, unknown> | null
  const raw: Record<string, unknown> = {}
  for (const key of ['id', 'day', 'eventDate', 'plannedOn', 'title']) if (from?.[key] !== undefined) raw[key] = from[key]
  for (const path of e.removed ?? []) {
    const keys = path.split('.')
    let into = raw
    for (const key of keys.slice(0, -1)) into = (into[key] ??= {}) as Record<string, unknown>
    into[keys[keys.length - 1]] = at(from, path)
  }
  return { ...e, raw }
}

/**
 * Die Quarantäne schreiben. Ist sie voll, kommen die `added` gekürzt dazu:
 * ohne das ginge der Rohwert einer Ausbesserung mit dem Speichern verloren.
 */
export function writeHeld(held: Held[], added: Held[]): boolean {
  try {
    let text = JSON.stringify([...held, ...added])
    if (text.length > QUARANTINE_MAX_CHARS) text = JSON.stringify([...held, ...added.map(slim)])
    if (text.length > QUARANTINE_MAX_CHARS + RESERVE_CHARS) return false
    localStorage.setItem(QUARANTINE_KEY, text)
    return true
  } catch {
    return false
  }
}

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
 * erst seit dem Zurücksetzen, und Laborwerte nach einem Widerruf. Liegen
 * bleibt, was auch von einer anderen Person stammen kann (`surelyOwn`).
 *
 * Synchron und beim Laden: Der Eintrag muss im Bestand stehen, bevor jemand
 * schreibt. Als erledigt gilt er erst, wenn der Bestand gespeichert ist;
 * scheitert das, bleibt er vorgemerkt, und die Meldung kommt wieder.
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

  const settledAt = now.toISOString()
  const done = { settledAt, repaired: true, seenAt: undefined }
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
    const revived = revive(next, e)
    if (revived === 'unsure') return e
    changed = true
    if (!revived) return { ...e, settledAt }
    next = revived.data
    return { ...e, ...done, removed: revived.removed }
  })
  const added: Held[] = [...fresh.values()].map((r) => ({ ...r, ...done, savedAt: settledAt, schemaVersion: CURRENT_SCHEMA_VERSION }))

  const known = new Set(report.repaired.map(repairKey))
  for (const e of held) {
    if (e?.repaired && !e.seenAt && !known.has(repairKey(e))) report.repaired.push({ kind: e.kind, id: e.id, reason: REPAIRED, raw: e.raw, removed: e.removed })
  }
  if (changed) {
    const saved = (next === data && report.repaired.length === 0) || save(next)
    const open = (e: Held): Held => (!saved && e?.settledAt === settledAt ? { ...e, settledAt: undefined } : e)
    writeHeld(held.map(open), added.map(open))
  }
  return next
}

/**
 * Gehört der Eintrag sicher zu dieser Person? Jedes Gerät nennt die erste
 * «athlete-1». Aus einer übernommenen Athletendatei Abgewiesenes lag bis dahin
 * unter der Kennung der Datei: es kann von jemand anderem sein. Sicher ist es,
 * wenn es hier nie eine zweite Person gab oder der Eintrag im
 * Änderungsnachweis oder an einem Termin dieser Person hängt.
 */
function surelyOwn(data: ValidatedData, athlete: ValidatedData['athletes'][number], entry: Entry): boolean {
  if (!/^athlete-\d+$/.test(athlete.id)) return true
  if (data.athletes.length === 1 && !data.deletions.some((m) => (m.area as string) === 'person')) return true
  return athlete.audit.some((a) => a.entityId === entry.id) || athlete.assessments.some((a) => a.id === entry.assessmentId)
}

/** Schon wieder da? Dieselbe Kennung, oder derselbe Eintrag neu angelegt. */
const SAME: Partial<Record<string, (a: Entry, b: Entry) => boolean>> = {
  results: (a, b) => a.testSlug === b.testSlug && String(a.performedAt).slice(0, 10) === String(b.performedAt).slice(0, 10) && sameList(a.values, b.values),
  // Ein Tag hat genau einen Tagebucheintrag; der neue gilt.
  diary: (a, b) => a.day === b.day,
  peakWeeks: (a, b) => a.eventDate === b.eventDate,
  labs: (a, b) => a.day === b.day && a.marker === b.marker && a.value === b.value,
}

function revive(data: ValidatedData, e: Held): { data: ValidatedData; removed: string[] | undefined } | 'unsure' | null {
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
  if (!surelyOwn(data, athlete, entry)) return 'unsure'
  const id = idOf(area, entry)
  if (athlete.deletions.some((m) => m.area === area && m.id === id && m.gone)) return null
  const list = listOf(athlete, area)
  if (list.some((x) => idOf(area, x) === id || SAME[area]?.(x, entry))) return null
  const entries = new Map([...list, entry].map((x) => [idOf(area, x), x]))
  const next = withList(athlete, area, arrange(area, entries.keys(), entries))
  return { data: { ...data, athletes: data.athletes.map((a) => (a === athlete ? next : a)) }, removed }
}
