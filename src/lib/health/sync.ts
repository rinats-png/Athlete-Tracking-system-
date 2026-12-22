import type { StoredAthlete, StoredCycleEntry, StoredLabEntry, StoredMedEntry, StoredPeakWeek, StoredPhotoEntry, StoredSelfImageEntry, StoredSymptomEntry } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { deliverWithdrawals, isWithdrawn, isWithdrawnEntry, mergeConsents, sameConsents, withoutWithdrawn } from '@/domain/health'

/**
 * Der verschlüsselte Abgleich der Gesundheitsschicht — die reine Logik.
 *
 * Diese Datei kennt weder Netz noch Schlüssel. Sie sagt, WAS ein Datensatz
 * ist, WELCHE auf dem Server anders stehen als hier und WIE fremde
 * Datensätze zurückfliessen. Ver- und Entschlüsselung macht crypto.ts,
 * das Hin und Her macht supabase/healthSync.ts.
 *
 * SIEBEN ARTEN, eine Kennung je Datensatz:
 *
 *   lab:<id>       Laborbefund        symptom:<id>   Symptomtag
 *   cycle:<id>     Zyklustag          self:<id>      Körperbild und Libido
 *   med:<id>       Supplement         peak:<id>      Peak Week
 *   photo:<id>     Vergleichsfoto
 *   meta           Einwilligungen und Einstellungen
 *
 * Die Art steht IM Datensatz und damit im Chiffrat — auf dem Server ist die
 * Kennung eine undurchsichtige Zeichenkette. Wer die Tabelle sieht, sieht
 * nicht, ob jemand Zyklusdaten führt. Das ist der Unterschied zu
 * `athlete_series`, wo `kind` in einer eigenen Spalte steht.
 */

export type HealthKind = 'lab' | 'symptom' | 'cycle' | 'self' | 'med' | 'peak' | 'photo' | 'meta'

export interface HealthRecord {
  /** `<art>:<id>`, bei meta nur `meta`. Nur lokal — und im Chiffrat. */
  entryId: string
  kind: HealthKind
  /** Für die Auswahl beim Schreiben. Steht auch in `data`. */
  updatedAt: string | null
  data: unknown
}

const ID = (kind: HealthKind, id: string) => `${kind}:${id}`

/** Bereich im Bestand → Art (`domain/syncRecords.ts`). */
const KIND_OF = new Map<string, HealthKind>([['labs', 'lab'], ['symptoms', 'symptom'], ['cycle', 'cycle'], ['selfImage', 'self'], ['meds', 'med'], ['photos', 'photo'], ['peakWeeks', 'peak']])

/** Löschmarken der Gesundheitsschicht: Kennung → Zeitpunkt. `gone: false` heisst zurückgeholt. */
const marksOf = (athlete: StoredAthlete, gone: boolean): Map<string, string> =>
  new Map(athlete.deletions.flatMap((m) => (m.gone === gone && KIND_OF.has(m.area) ? [[ID(KIND_OF.get(m.area)!, m.id), m.at] as const] : [])))

/** Alles, was dieser Athlet an Gesundheitsdaten trägt — als Datensätze. */
export function healthRecords(athlete: StoredAthlete): HealthRecord[] {
  const h = athlete.health
  const out: HealthRecord[] = [
    {
      entryId: 'meta',
      kind: 'meta',
      updatedAt: h.updatedAt,
      data: { consents: h.consents, trainingKcalPerDay: h.trainingKcalPerDay },
    },
  ]
  const add = (kind: HealthKind, list: { id: string; updatedAt: string }[]) => {
    for (const entry of list) out.push({ entryId: ID(kind, entry.id), kind, updatedAt: entry.updatedAt, data: entry })
  }
  add('lab', h.labs)
  add('symptom', h.symptoms)
  add('cycle', h.cycle)
  add('self', h.selfImage)
  add('med', h.meds)
  add('photo', h.photos)
  add('peak', athlete.peakWeeks)
  return out
}

/**
 * Was zu schreiben ist: jeder Eintrag, den der Server nicht so hat wie dieses
 * Gerät. `there` nennt je Kennung, welche Fassung dort steht (`updatedAt` im
 * Eintrag), `''` für gelöscht; was fehlt, kennt er nicht. Verglichen wird auf
 * Gleichheit: welche Uhr die Zeiten schrieb und ob sie richtig ging, ist egal.
 *
 * `meta` ist nie dabei: Einwilligungen werden zusammengeführt (`settleMeta`).
 */
export const planHealthPush = (records: HealthRecord[], there: ReadonlyMap<string, string>): HealthRecord[] => records.filter((r) => r.kind !== 'meta' && there.get(r.entryId) !== r.updatedAt)

/**
 * Was hier ausdrücklich gelöscht wurde: Kennung und Zeitpunkt nach der Uhr
 * dieses Geräts.
 *
 * Gelesen wird das allein an den Löschmarken des Bestands. Dass ein Eintrag
 * nur fehlt, heisst nichts: das Gerät kann leer sein oder eine ältere
 * Zweitschrift tragen, und niemand hat dort etwas gelöscht.
 */
export function deletedEntries(athlete: StoredAthlete): Map<string, string> {
  return marksOf(athlete, true)
}

/** Was hier gelöscht war und zurückgeholt wurde: Kennung und Zeitpunkt. */
export function restoredEntries(athlete: StoredAthlete): Map<string, string> {
  return marksOf(athlete, false)
}

/** Ein entschlüsselter Datensatz vom Server, mitsamt seiner Zeile. */
export interface IncomingHealth {
  entryId: string
  deleted: boolean
  data: unknown
  /** Hier seit dem letzten Abgleich unverändert: die Zeile gilt, auch wenn die Uhr des anderen Geräts nachgeht. */
  wins?: boolean
}

function parts(entryId: string): { kind: HealthKind; id: string } | null {
  if (entryId === 'meta') return { kind: 'meta', id: '' }
  const i = entryId.indexOf(':')
  if (i <= 0) return null
  const kind = entryId.slice(0, i) as HealthKind
  if (!['lab', 'symptom', 'cycle', 'self', 'med', 'peak', 'photo'].includes(kind)) return null
  return { kind, id: entryId.slice(i + 1) }
}

type ListKey = 'labs' | 'symptoms' | 'cycle' | 'selfImage' | 'meds' | 'photos'
const LIST_OF: Record<Exclude<HealthKind, 'meta' | 'peak'>, ListKey> = {
  lab: 'labs',
  symptom: 'symptoms',
  cycle: 'cycle',
  self: 'selfImage',
  med: 'meds',
  photo: 'photos',
}

const CATEGORY_OF: Record<Exclude<HealthKind, 'meta' | 'peak'>, HealthCategory> = {
  lab: 'lab',
  symptom: 'symptoms',
  cycle: 'cycle',
  self: 'selfImage',
  med: 'meds',
  photo: 'photos',
}

/** Ob ein Datensatz unter einen Widerruf fällt (`isWithdrawnEntry` in `domain/health.ts`). */
export function isWithdrawnRecord(health: StoredAthlete['health'], entryId: string, data: unknown): boolean {
  const p = parts(entryId)
  if (!p || p.kind === 'meta' || p.kind === 'peak') return false
  const createdAt = (data as { createdAt?: unknown } | null)?.createdAt
  return isWithdrawnEntry(health, CATEGORY_OF[p.kind], typeof createdAt === 'string' ? createdAt : null)
}

type Consent = StoredAthlete['health']['consents'][number]

/** Einwilligungen und Einstellungen, wie sie im Datensatz `meta` stehen. */
export interface HealthMeta {
  consents: Consent[]
  trainingKcalPerDay: number | null
}
/**
 * Wann eine Einwilligung und ihr letzter Widerruf beim Server eintrafen, nach
 * dessen Uhr. Das steht je Kategorie im Datensatz und wandert nicht, wenn
 * jemand etwas anderes daran ändert. Fehlt es, kam die Angabe mit dem letzten
 * Schreiben der Zeile (`at`).
 */
type Arrived = Partial<Record<HealthCategory, { grantedAt?: string; withdrawnAt?: string }>>
/** Dasselbe vom Server. `at`: wann die Zeile dort zuletzt geschrieben wurde, nach dessen Uhr. */
export type ServerMeta = HealthMeta & { at: string; arrived?: Arrived }

export function metaOf(data: unknown): HealthMeta | null {
  const meta = data as { consents?: unknown; trainingKcalPerDay?: unknown } | null
  if (!meta || typeof meta !== 'object' || !Array.isArray(meta.consents)) return null
  return { consents: meta.consents as Consent[], trainingKcalPerDay: typeof meta.trainingKcalPerDay === 'number' ? meta.trainingKcalPerDay : null }
}

/** `metaOf` für eine Zeile vom Server, geschrieben um `at`. */
export function serverMetaOf(data: unknown, at: string): ServerMeta | null {
  const meta = metaOf(data)
  const arrived = (data as { arrived?: unknown } | null)?.arrived
  return meta && { ...meta, at, ...(arrived && typeof arrived === 'object' ? { arrived: arrived as Arrived } : {}) }
}

const arrivedAt = (theirs: ServerMeta, category: HealthCategory, field: 'grantedAt' | 'withdrawnAt'): string => {
  const at = theirs.arrived?.[category]?.[field]
  return typeof at === 'string' ? at : theirs.at
}

/** Was in `next` schon beim Server stand, mit dem Zeitpunkt, zu dem es eintraf. Neues bekommt ihn beim nächsten Schreiben. */
function arrivals(next: Consent[], theirs: ServerMeta, refused: ReadonlySet<HealthCategory> = new Set()): Arrived {
  const out: Arrived = {}
  for (const c of next) {
    const there = theirs.consents.find((x) => x.category === c.category)
    if (!there) continue
    const kept = (field: 'grantedAt' | 'withdrawnAt') => there[field] != null && (there[field] === c[field] || (field === 'withdrawnAt' && refused.has(c.category)))
    out[c.category] = Object.fromEntries((['grantedAt', 'withdrawnAt'] as const).filter(kept).map((field) => [field, arrivedAt(theirs, c.category, field)]))
  }
  return out
}

/** Der Stand vom Server, unverändert, mit allen Zeitpunkten: so lässt er sich neu schreiben, ohne dass sie wandern. */
export const pinned = (theirs: ServerMeta): ServerMeta => ({ ...theirs, arrived: arrivals(theirs.consents, theirs) })

/**
 * Was von einer gelöschten Person bleibt: welche Einwilligungen widerrufen
 * waren, sonst nichts. `null`: keine.
 */
export function withdrawalsOnly(theirs: ServerMeta | null, known: ServerMeta | null): ServerMeta | null {
  const consents = mergeConsents(theirs?.consents ?? [], known?.consents ?? []).filter((c) => c.withdrawnAt != null)
  const at = theirs?.at ?? known?.at
  if (consents.length === 0 || !at) return null
  const times = [known, theirs].flatMap((m) => (m ? [arrivals(consents, m)] : []))
  const arrived: Arrived = {}
  for (const { category } of consents) arrived[category] = Object.assign({}, ...times.map((x) => x[category]))
  return { consents, trainingKcalPerDay: null, arrived, at }
}

export const sameMeta = (a: HealthMeta, b: HealthMeta): boolean => a.trainingKcalPerDay === b.trainingKcalPerDay && sameConsents(a.consents, b.consents)

/**
 * Der gemeinsame Stand der Einwilligungen von hier (`health`) und vom Server
 * (`theirs`). `known` ist, was dieses Gerät dort zuletzt sah, `null` ohne Stand.
 *
 * WER WUSSTE WAS, entscheidet, nicht wessen Uhr vorgeht: ein Widerruf von hier,
 * den der Server noch nicht kennt, hebt auf, was dort steht. Steht umgekehrt
 * dort ein Widerruf, den dieses Gerät nicht kannte, und hier eine Einwilligung,
 * die jünger aussieht, dann ist offen, ob sie es ist: `doubt`. Wer die Uhr am
 * Server gemessen hat, fragt mit `valid` noch einmal, gegen das Eintreffen DES
 * WIDERRUFS (`since`), nicht der letzten Änderung der Zeile; was dabei nicht
 * besteht, gilt als widerrufen.
 */
export function settleMeta(health: StoredAthlete['health'], known: HealthMeta | null, theirs: ServerMeta, valid?: (grantedAt: string, since: string) => boolean): { meta: HealthMeta & { arrived: Arrived }; doubt: boolean } {
  const withdrawal = (m: HealthMeta | null, c: Consent) => m?.consents.find((x) => x.category === c.category)?.withdrawnAt ?? null
  const isNew = (c: Consent) => c.withdrawnAt !== withdrawal(theirs, c) && (known ? c.withdrawnAt !== withdrawal(known, c) : (c.withdrawnAt ?? '') > arrivedAt(theirs, c.category, 'grantedAt'))
  let doubt = false
  const refused = new Set<HealthCategory>()
  for (const c of health.consents) {
    const there = theirs.consents.find((x) => x.category === c.category)
    if (!there || !isWithdrawn(there) || isWithdrawn(c) || c.grantedAt == null || c.grantedAt <= there.withdrawnAt!) continue
    if (c.withdrawnAt === there.withdrawnAt || (known && withdrawal(known, c) === there.withdrawnAt)) continue
    if (!valid) doubt = true
    else if (!valid(c.grantedAt, arrivedAt(theirs, c.category, 'withdrawnAt'))) refused.add(c.category)
  }
  const consents = mergeConsents(deliverWithdrawals(health.consents, theirs.consents, isNew), theirs.consents).map((c) => (refused.has(c.category) ? { ...c, withdrawnAt: c.grantedAt } : c))
  const [mine, there] = [health.trainingKcalPerDay, theirs.trainingKcalPerDay]
  const keep = known ? mine !== known.trainingKcalPerDay : (health.updatedAt ?? '') > theirs.at
  return { meta: { consents, trainingKcalPerDay: keep ? mine : known ? there : (there ?? mine), arrived: arrivals(consents, theirs, refused) }, doubt }
}

/** Ob die fremde Fassung die hiesige ablöst. */
const newer = (theirs: { updatedAt?: string | null }, mine: { updatedAt?: string | null }, wins?: boolean) => (wins ? theirs.updatedAt !== mine.updatedAt : (theirs.updatedAt ?? '') > (mine.updatedAt ?? ''))

type AnyEntry = StoredLabEntry | StoredSymptomEntry | StoredCycleEntry | StoredSelfImageEntry | StoredMedEntry | StoredPhotoEntry

/**
 * Fremde Datensätze in einen Athleten einarbeiten.
 *
 *   Grabstein            → der Eintrag verschwindet lokal
 *   unbekannter Eintrag  → kommt dazu
 *   bekannter Eintrag    → ist er hier unverändert (`wins`), gilt der fremde;
 *                          sonst der jüngere, bei Gleichstand der lokale
 *
 *   Einwilligung         → je Kategorie zählen der letzte Widerruf und die
 *                          letzte Einwilligung; was vor dem Widerruf erfasst
 *                          wurde, kommt nicht herein, und was noch da ist, geht
 *
 * Gibt denselben Athleten zurück, wenn nichts zu tun war.
 */
export function mergeHealth(athlete: StoredAthlete, incoming: IncomingHealth[]): { athlete: StoredAthlete; changed: number } {
  let health = athlete.health
  let peaks = athlete.peakWeeks
  let changed = 0

  // Zuerst die Einwilligungen, wo immer sie stehen: sie entscheiden, was von den Einträgen gilt.
  for (const row of incoming) {
    const meta = row.entryId === 'meta' && !row.deleted ? metaOf(row.data) : null
    if (!meta) continue
    const next = { ...meta, consents: mergeConsents(health.consents, meta.consents) }
    if (sameMeta(health, next)) continue
    health = { ...health, ...next }
    changed += 1
  }
  const allowed = withoutWithdrawn(health)
  if (allowed !== health) {
    health = allowed
    changed += 1
  }

  for (const row of incoming) {
    const p = parts(row.entryId)
    if (!p || p.kind === 'meta' || (!row.deleted && isWithdrawnRecord(health, row.entryId, row.data))) continue

    if (p.kind === 'peak') {
      const index = peaks.findIndex((w) => w.id === p.id)
      if (row.deleted) {
        if (index >= 0) {
          peaks = peaks.filter((w) => w.id !== p.id)
          changed += 1
        }
        continue
      }
      const week = row.data as StoredPeakWeek
      if (!week || typeof week !== 'object' || week.id !== p.id) continue
      if (index < 0) {
        peaks = [...peaks, week]
        changed += 1
      } else if (newer(week, peaks[index], row.wins)) {
        peaks = peaks.map((w, i) => (i === index ? week : w))
        changed += 1
      }
      continue
    }

    const listKey = LIST_OF[p.kind]
    const list = health[listKey] as AnyEntry[]
    const index = list.findIndex((e) => e.id === p.id)
    if (row.deleted) {
      if (index >= 0) {
        health = { ...health, [listKey]: list.filter((e) => e.id !== p.id) }
        changed += 1
      }
      continue
    }
    const entry = row.data as AnyEntry
    if (!entry || typeof entry !== 'object' || entry.id !== p.id) continue
    if (index < 0) {
      health = { ...health, [listKey]: [...list, entry] }
      changed += 1
    } else if (newer(entry, list[index], row.wins)) {
      health = { ...health, [listKey]: list.map((e, i) => (i === index ? entry : e)) }
      changed += 1
    }
  }

  if (changed === 0) return { athlete, changed }
  return { athlete: { ...athlete, health, peakWeeks: peaks }, changed }
}

/** Ob dieser Athlet überhaupt etwas zu verschlüsseln hat. */
export function hasHealthData(athlete: StoredAthlete): boolean {
  const h = athlete.health
  return h.labs.length + h.symptoms.length + h.cycle.length + h.selfImage.length + h.meds.length + athlete.peakWeeks.length > 0
}
