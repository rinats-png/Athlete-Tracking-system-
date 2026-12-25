import type { StoredAthlete, StoredDecision, StoredDiaryEntry } from '@/lib/store/localStore'
import { decisionWithoutSensitive, diaryWithoutSensitive, SENSITIVE_BIOMETRICS, SENSITIVE_OBSERVATION_KEYS, SENSITIVE_PROFILE } from './sensitiveData'
import { DOC_AREAS, idOf, listOf, SERIES_AREAS, type DocArea, type Entry, type RecordArea, type SeriesArea } from './syncRecords'
import { KIND_OF } from './syncSeries'

/**
 * Was Trainer im Bestand des Inhabers gelöscht haben, so geordnet, dass ein Mensch es wiedererkennt. Der Server schickt zweierlei:
 * ganze Trainingszeilen und Teile, die aus einem Dokument (`kind` leer) oder aus einer lebenden Zeile verschwunden sind.
 */
export interface ServerRow { athlete_id: string; kind: string; entry_id: string; day: string | null; payload: Entry; deleted_at: string }
export interface ServerPart { id: string; athlete_id: string; kind: string; entry_id: string; lost: Entry; kept_at: string }

/** Ein Stück Inhalt. `before`: was heute dort steht, `null`, wenn der ganze Eintrag fehlt. `after`: mit dem Verlorenen. */
export interface Piece { area: RecordArea; before: Entry | null; after: Entry }
export interface DeletedItem {
  key: string
  athleteId: string
  at: string
  row: { kind: string; entry_id: string } | null
  part: string | null
  /** Der Teil gehört zu einer Zeile, die selbst noch gelöscht ist: erst die Zeile. */
  waits: boolean
  /** Es gehört Gesundheitsnahes dazu, das ohne Einwilligung hier nicht steht. */
  hidden: boolean
  pieces: Piece[]
}

const AREA_OF = Object.fromEntries(SERIES_AREAS.map((area) => [KIND_OF[area], area])) as Record<string, SeriesArea | undefined>
const DOCS = new Set<string>(DOC_AREAS)
const isEntry = (v: unknown): v is Entry => typeof v === 'object' && v !== null && !Array.isArray(v)
const without = (entry: Entry, keys: readonly string[]): Entry => Object.fromEntries(Object.entries(entry).filter(([key]) => !keys.includes(key)))

/** Ohne Gesundheitsnahes; `null`: der Eintrag selbst ist gesundheitsnah. */
function plain(area: RecordArea, entry: Entry): Entry | null {
  if (area === 'biometrics') return without(entry, SENSITIVE_BIOMETRICS)
  if (area === 'profile') return without(entry, SENSITIVE_PROFILE)
  if (area === 'observations') return SENSITIVE_OBSERVATION_KEYS.includes(String(entry.key)) ? null : entry
  if (area === 'decisions') return decisionWithoutSensitive(entry as unknown as StoredDecision) as unknown as Entry
  if (area === 'diary') return diaryWithoutSensitive({ ...entry, sessions: Array.isArray(entry.sessions) ? entry.sessions : [] } as unknown as StoredDiaryEntry) as unknown as Entry
  return entry
}
const filled = (v: unknown): boolean => v != null && v !== '' && !(Array.isArray(v) && v.length === 0)
/** Trägt der Eintrag etwas, das `plain` wegnimmt? */
const loses = (entry: Entry, left: Entry): boolean => Object.keys(entry).some((key) => key !== 'sessions' && filled(entry[key]) && JSON.stringify(entry[key]) !== JSON.stringify(left[key]))

function piecesOf(part: ServerPart, athlete: StoredAthlete | undefined): Piece[] {
  const area = AREA_OF[part.kind]
  if (area) {
    const before = athlete ? (listOf(athlete, area).find((e) => idOf(area, e) === part.entry_id || e.day === part.entry_id) ?? null) : null
    return [{ area, before, after: { ...before, ...part.lost } }]
  }
  if (part.kind !== '') return []
  const out: Piece[] = []
  const rest: Entry = {}
  for (const [key, value] of Object.entries(part.lost)) {
    if (DOCS.has(key) && Array.isArray(value)) {
      for (const entry of value.filter(isEntry)) {
        const before = athlete ? (listOf(athlete, key as DocArea).find((e) => idOf(key as DocArea, e) === idOf(key as DocArea, entry)) ?? null) : null
        out.push({ area: key as DocArea, before, after: { ...before, ...entry } })
      }
    } else if (key === 'profile' && isEntry(value)) {
      const before = (athlete?.profile ?? {}) as unknown as Entry
      out.push({ area: 'profile', before, after: { ...before, ...value } })
    } else rest[key] = value
  }
  if (Object.keys(rest).length > 0) {
    const before = (athlete ?? {}) as unknown as Entry
    out.push({ area: 'athlete', before, after: { ...before, ...rest } })
  }
  return out
}

/** Nach Person, je Person das Jüngste zuerst. */
export function trainerDeleted(rows: ServerRow[], parts: ServerPart[], athletes: StoredAthlete[], withSensitive: boolean): Map<string, DeletedItem[]> {
  const gone = new Set(rows.map((r) => `${r.athlete_id}/${r.kind}/${r.entry_id}`))
  const show = (pieces: Piece[]): Pick<DeletedItem, 'pieces' | 'hidden'> => {
    if (withSensitive) return { pieces, hidden: false }
    let hidden = false
    const seen = pieces.flatMap((p) => {
      const after = plain(p.area, p.after)
      if (!after || loses(p.after, after)) hidden = true
      return after ? [{ ...p, before: p.before && plain(p.area, p.before), after }] : []
    })
    return { pieces: seen, hidden }
  }
  const items: DeletedItem[] = [
    ...rows.map((r) => {
      const area = AREA_OF[r.kind]
      const entry = { ...(isEntry(r.payload) ? r.payload : {}), ...(r.day ? { day: r.day } : {}) }
      return { key: `${r.kind}/${r.entry_id}`, athleteId: r.athlete_id, at: r.deleted_at, row: { kind: r.kind, entry_id: r.entry_id }, part: null, waits: false, ...show(area ? [{ area, before: null, after: entry }] : []) }
    }),
    ...parts.map((p) => ({ key: p.id, athleteId: p.athlete_id, at: p.kept_at, row: null, part: p.id, waits: gone.has(`${p.athlete_id}/${p.kind}/${p.entry_id}`), ...show(piecesOf(p, athletes.find((a) => a.id === p.athlete_id))) })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  const out = new Map<string, DeletedItem[]>()
  for (const item of items) out.set(item.athleteId, [...(out.get(item.athleteId) ?? []), item])
  return out
}
