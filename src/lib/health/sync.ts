import type { StoredAthlete, StoredCycleEntry, StoredLabEntry, StoredMedEntry, StoredPeakWeek, StoredPhotoEntry, StoredSelfImageEntry, StoredSymptomEntry } from '@/lib/store/localStore'
import { healthConsentSchema, type HealthCategory } from '@/lib/store/schema'
import { remark, type RecordArea } from '@/domain/syncRecords'
import { entryStanding, labelled, mergeConsents, sameConsents, sharedConsents, spelledOut, wasEverWithdrawn, withoutWithdrawn, type Standing } from '@/domain/healthConsent'
import { isShareNote, mergeNotes, sameNotes, type ShareNote } from './shareNotes'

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

/** Diese Einträge sind gelöscht, auch wenn sie nicht in diesem Bestand liegen: der nächste Abgleich leert ihre Zeilen. */
export function markEntriesGone(athlete: StoredAthlete, entryIds: string[], at: string): StoredAthlete {
  const deletions = [...KIND_OF].reduce((marks, [area, kind]) => remark(marks, area as RecordArea, entryIds.flatMap((id) => (id.startsWith(`${kind}:`) ? [id.slice(kind.length + 1)] : [])), [], at), athlete.deletions)
  return deletions === athlete.deletions ? athlete : { ...athlete, deletions }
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

/** Zu welcher Einwilligung ein Datensatz gehört. `null`: zu keiner. */
export function categoryOf(entryId: string): HealthCategory | null {
  const p = parts(entryId)
  return !p || p.kind === 'meta' || p.kind === 'peak' ? null : CATEGORY_OF[p.kind]
}

/** Wie es um einen Datensatz steht: gilt er, ist er unklar, oder fällt er unter einen Widerruf (`domain/healthConsent.ts`). */
export function recordStanding(health: StoredAthlete['health'], entryId: string, data: unknown): Standing {
  const p = parts(entryId)
  if (!p || p.kind === 'meta' || p.kind === 'peak') return 'valid'
  return entryStanding(health, CATEGORY_OF[p.kind], data as { createdAt?: unknown; grant?: unknown } | null)
}

type Consent = StoredAthlete['health']['consents'][number]

/** Einwilligungen, Einstellungen und Vermerke zu Freigaben, wie sie im Datensatz `meta` stehen. */
export interface HealthMeta {
  consents: Consent[]
  trainingKcalPerDay: number | null
  shares?: ShareNote[]
}
/** Dasselbe vom Server. `at`: `updated_at` der Zeile. */
export type ServerMeta = HealthMeta & { at: string }

export function metaOf(data: unknown): HealthMeta | null {
  const meta = data as { consents?: unknown; trainingKcalPerDay?: unknown; shares?: unknown } | null
  if (!meta || typeof meta !== 'object' || !Array.isArray(meta.consents)) return null
  return {
    consents: meta.consents.flatMap((c) => healthConsentSchema.safeParse(c).data ?? []),
    trainingKcalPerDay: typeof meta.trainingKcalPerDay === 'number' ? meta.trainingKcalPerDay : null,
    ...(Array.isArray(meta.shares) ? { shares: meta.shares.filter(isShareNote) } : {}),
  }
}
/** So steht es im Datensatz: mit ausgeschriebenen Listen, damit ihr Fehlen eine ältere App verrät. */
export const metaData = ({ consents, trainingKcalPerDay, shares }: HealthMeta) => ({ consents: spelledOut(consents), trainingKcalPerDay, ...(shares?.length ? { shares } : {}) })

/** Was davon auf den Server gehört. */
export const forServer = (meta: HealthMeta): HealthMeta => ({ ...meta, consents: sharedConsents(meta.consents) })

/** Was von einer gelöschten Person bleibt: welche Einwilligungen widerrufen waren, sonst nichts. `null`: keine. */
export function withdrawalsOnly(...known: (HealthMeta | null | undefined)[]): HealthMeta | null {
  const consents = known.reduce<Consent[]>((all, m) => mergeConsents(all, m?.consents ?? []), []).filter(wasEverWithdrawn)
  return consents.length > 0 ? { consents: spelledOut(consents), trainingKcalPerDay: null } : null
}

export const sameMeta = (a: HealthMeta, b: HealthMeta): boolean => a.trainingKcalPerDay === b.trainingKcalPerDay && sameConsents(a.consents, b.consents)

/**
 * Der gemeinsame Stand von hier (`mine`) und vom Server (`theirs`). Einwilligungen
 * und Vermerke werden vereinigt. Für den Trainingsverbrauch zählt, wer ihn seit
 * dem letzten gemeinsamen Stand (`known`) geändert hat; `null`: es gab keinen.
 */
export function settleMeta(mine: HealthMeta & { updatedAt?: string | null }, known: HealthMeta | null, theirs: ServerMeta): HealthMeta {
  const [here, there] = [mine.trainingKcalPerDay, theirs.trainingKcalPerDay]
  const keep = known ? here !== known.trainingKcalPerDay : (mine.updatedAt ?? '') > theirs.at
  return { consents: mergeConsents(mine.consents, theirs.consents), trainingKcalPerDay: keep ? here : known ? there : (there ?? here), shares: mergeNotes(mine.shares, theirs.shares) }
}
/** Ob der Server schon alles so stehen hat. */
export const asStored = (next: HealthMeta, theirs: ServerMeta): boolean => sameMeta(next, theirs) && sameNotes(next.shares, theirs.shares)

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
 *   Einwilligung         → vereinigt. Was unter eine widerrufene Zusage fällt,
 *                          kommt nicht herein, und was davon da ist, geht. Was
 *                          unklar ist, bleibt, wo es ist: hier Liegendes bleibt
 *                          liegen, Fremdes kommt erst nach der Antwort. Ohne
 *                          Kennung kommt es gleich: das Gerät, auf dem es
 *                          entstand, hat eine ältere App und fragt nie
 *
 * Gibt denselben Athleten zurück, wenn nichts zu tun war.
 */
export function mergeHealth(athlete: StoredAthlete, incoming: IncomingHealth[]): { athlete: StoredAthlete; changed: number } {
  let health = labelled(athlete.health)
  let peaks = athlete.peakWeeks
  let changed = 0

  // Zuerst die Einwilligungen, wo immer sie stehen: sie entscheiden, was von den Einträgen gilt.
  for (const row of incoming) {
    const meta = row.entryId === 'meta' && !row.deleted ? metaOf(row.data) : null
    if (!meta) continue
    const next = { trainingKcalPerDay: meta.trainingKcalPerDay, consents: mergeConsents(health.consents, meta.consents) }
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
    if (!p || p.kind === 'meta') continue
    const standing = row.deleted ? 'valid' : recordStanding(health, row.entryId, row.data)
    if (standing === 'ended') continue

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
    const theirs = row.data as AnyEntry
    if (!theirs || typeof theirs !== 'object' || theirs.id !== p.id) continue
    // Eine ältere App lässt die Kennung der Zusage weg: dann gilt die, unter der er hier liegt.
    const entry = theirs.grant || !list[index]?.grant ? theirs : { ...theirs, grant: list[index].grant }
    if (index < 0) {
      if (standing === 'open' && entry.grant) continue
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
