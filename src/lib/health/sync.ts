import type { StoredAthlete, StoredCycleEntry, StoredLabEntry, StoredMedEntry, StoredPeakWeek, StoredPhotoEntry, StoredSelfImageEntry, StoredSymptomEntry } from '@/lib/store/localStore'
import { healthConsentSchema, type HealthCategory } from '@/lib/store/schema'
import { hashOf, remark, type RecordArea } from '@/domain/syncRecords'
import { entryStanding, grantLabel, isMarked, labelled, mergeConsents, sameConsents, sharedConsents, spelledOut, wasEverWithdrawn, withoutWithdrawn, type Standing } from '@/domain/healthConsent'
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

/** Der Tag eines Eintrags, wie er in der Liste steht. `''`: keiner. */
export function dayOf(data: unknown): string {
  const { day, from, eventDate } = (data ?? {}) as Record<string, unknown>
  const found = day ?? from ?? eventDate
  return typeof found === 'string' ? found : ''
}

/** Diese Einträge sind gelöscht, auch wenn sie nicht in diesem Bestand liegen: der nächste Abgleich leert ihre Zeilen. */
export function markEntriesGone(known: StoredAthlete, entryIds: string[], at: string): StoredAthlete {
  const { athlete } = mergeHealth(known, entryIds.map((entryId) => ({ entryId, deleted: true, data: null })))
  const deletions = [...KIND_OF].reduce((marks, [area, kind]) => remark(marks, area as RecordArea, entryIds.flatMap((id) => (id.startsWith(`${kind}:`) ? [id.slice(kind.length + 1)] : [])), [], at), athlete.deletions)
  return deletions === athlete.deletions ? athlete : { ...athlete, deletions }
}

/** Ein entschlüsselter Datensatz vom Server, mitsamt seiner Zeile. */
export interface IncomingHealth {
  entryId: string
  deleted: boolean
  data: unknown
  /**
   * Wer seit dem gemeinsamen Stand geändert hat (`bothVersions.ts`). `true`: nur das andere Gerät, seine Zeile gilt.
   * `false`: dieses hier, seine Fassung bleibt. Beides gleich, was die Uhren sagen. Fehlt es, gilt die jüngere.
   */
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

/** Derselbe Inhalt. Wann er geschrieben wurde und unter welcher Zusage, macht keine zweite Fassung. */
export function sameContent(a: unknown, b: unknown): boolean {
  const bare = (data: unknown) => hashOf({ ...(data as object), grant: undefined })
  return bare(a) === bare(b)
}

/** Ob die fremde Fassung die hiesige ablöst. Die Zeit allein sagt nicht, dass es dieselbe ist: zwei Geräte können im selben Augenblick schreiben. */
const newer = (theirs: { updatedAt?: string | null }, mine: { updatedAt?: string | null }, wins?: boolean) => (wins ? theirs.updatedAt !== mine.updatedAt || !sameContent(theirs, mine) : wins == null && (theirs.updatedAt ?? '') > (mine.updatedAt ?? ''))

type AnyEntry = StoredLabEntry | StoredSymptomEntry | StoredCycleEntry | StoredSelfImageEntry | StoredMedEntry | StoredPhotoEntry

/**
 * Fremde Datensätze in einen Athleten einarbeiten.
 *
 *   Grabstein            → der Eintrag verschwindet lokal
 *   unbekannter Eintrag  → kommt dazu
 *   bekannter Eintrag    → wer ihn geändert hat, sagt `wins`; sonst gilt der
 *                          jüngere, bei Gleichstand der lokale. Die
 *                          Zusage, unter der er entstand, geht dabei nie verloren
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
    const mine = index < 0 ? null : list[index]
    const theirsWins = !mine || newer(theirs, mine, row.wins)
    const older = !theirsWins && theirs.updatedAt !== mine.updatedAt
    // Bei gleicher Fassung gilt die Kennung vom Server: dort sehen sie alle.
    const grant = older ? grantLabel(mine.grant, theirs.grant) : grantLabel(theirs.grant, mine?.grant)
    const from = theirsWins ? theirs : mine
    const entry = from.grant === grant ? from : { ...from, grant }
    const standing = recordStanding(health, row.entryId, entry)
    if (entry === mine || (!mine && (standing === 'ended' || (standing === 'open' && grant)))) continue
    // Erfährt dieses Gerät erst jetzt, dass sein Eintrag unter einer widerrufenen Zusage entstand, geht er auch hier.
    health = { ...health, [listKey]: !mine ? [...list, entry] : standing === 'ended' ? list.filter((e) => e !== mine) : list.map((e) => (e === mine ? entry : e)) }
    changed += 1
  }

  if (changed === 0) return { athlete, changed }
  return { athlete: { ...athlete, health, peakWeeks: peaks }, changed }
}

/**
 * Ob der Zeile die Kennung der Zusage fehlt, unter der ihr Eintrag hier liegt: eine
 * ältere App hat sie weggelassen. Dann schreibt dieses Gerät sie zurück, sonst
 * fragte ein drittes nach einem Eintrag, der gilt. Nur die Kennungen dieser
 * Fassung: eine alte hat vielleicht erst dieses Gerät ergänzt.
 */
export function lacksGrant(record: HealthRecord, stored: unknown): boolean {
  const [here, there] = [record.data, stored].map((data) => (data as { grant?: string } | null)?.grant)
  return here != null && isMarked(here) && here !== there
}

/** Ob dieser Athlet überhaupt etwas zu verschlüsseln hat. */
export function hasHealthData(athlete: StoredAthlete): boolean {
  const h = athlete.health
  return h.labs.length + h.symptoms.length + h.cycle.length + h.selfImage.length + h.meds.length + athlete.peakWeeks.length > 0
}
