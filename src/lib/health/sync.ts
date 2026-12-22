import type { StoredAthlete, StoredCycleEntry, StoredLabEntry, StoredMedEntry, StoredPeakWeek, StoredPhotoEntry, StoredSelfImageEntry, StoredSymptomEntry } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'

/**
 * Der verschlüsselte Abgleich der Gesundheitsschicht — die reine Logik.
 *
 * Diese Datei kennt weder Netz noch Schlüssel. Sie sagt, WAS ein Datensatz
 * ist, WELCHE seit dem letzten Abgleich zu schreiben sind und WIE fremde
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
  // Zurückgeholt zählt wie geändert: auf dem Server ist der Eintrag gelöscht.
  const back = marksOf(athlete, false)
  const add = (kind: HealthKind, list: { id: string; updatedAt: string }[]) => {
    for (const entry of list) {
      const entryId = ID(kind, entry.id)
      const at = back.get(entryId) ?? ''
      out.push({ entryId, kind, updatedAt: at > entry.updatedAt ? at : entry.updatedAt, data: entry })
    }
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
 * Was zu schreiben ist: was sich hier seit dem letzten Abgleich geändert hat —
 * oder alles, wenn es noch keinen gab. `lastRun` ist der Beginn des letzten
 * Laufs nach der Uhr dieses Geräts, wie die Zeitstempel der Datensätze.
 */
export const planHealthPush = (records: HealthRecord[], lastRun: string | null): HealthRecord[] => records.filter((r) => lastRun == null || r.updatedAt == null || r.updatedAt > lastRun)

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

/** Ein entschlüsselter Datensatz vom Server, mitsamt seiner Zeile. */
export interface IncomingHealth {
  entryId: string
  deleted: boolean
  data: unknown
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

const isWithdrawn = (health: StoredAthlete['health'], category: HealthCategory): boolean => health.consents.some((c) => c.category === category && c.withdrawnAt != null)

/** Ob ein Datensatz zu einer widerrufenen Kategorie gehört. */
export function isWithdrawnEntry(health: StoredAthlete['health'], entryId: string): boolean {
  const p = parts(entryId)
  return p != null && p.kind !== 'meta' && p.kind !== 'peak' && isWithdrawn(health, CATEGORY_OF[p.kind])
}

type Consent = StoredAthlete['health']['consents'][number]
/** Je Kategorie gilt der jüngere Schritt; bei Gleichstand der Widerruf. */
function mergeConsents(mine: Consent[], theirs: Consent[]): Consent[] {
  const step = (c: Consent) => c.withdrawnAt ?? c.grantedAt ?? ''
  const out = new Map(mine.map((c) => [c.category, c]))
  for (const c of theirs) {
    const own = out.get(c.category)
    if (!own || step(c) > step(own) || (step(c) === step(own) && own.withdrawnAt == null)) out.set(c.category, c)
  }
  return [...out.values()]
}

type AnyEntry = StoredLabEntry | StoredSymptomEntry | StoredCycleEntry | StoredSelfImageEntry | StoredMedEntry | StoredPhotoEntry

/**
 * Fremde Datensätze in einen Athleten einarbeiten.
 *
 *   Grabstein            → der Eintrag verschwindet lokal
 *   unbekannter Eintrag  → kommt dazu
 *   bekannter Eintrag    → der jüngere gewinnt; bei Gleichstand der lokale
 *
 *   Einwilligung         → der jüngere Schritt gilt; nach einem Widerruf
 *                          kommt kein Eintrag der Kategorie herein, und was
 *                          noch da ist, geht
 *
 * Gibt denselben Athleten zurück, wenn nichts zu tun war.
 */
export function mergeHealth(athlete: StoredAthlete, incoming: IncomingHealth[]): { athlete: StoredAthlete; changed: number } {
  let health = athlete.health
  let peaks = athlete.peakWeeks
  let changed = 0

  for (const row of incoming) {
    const p = parts(row.entryId)
    if (!p) continue

    if (p.kind === 'meta') {
      if (row.deleted) continue
      const meta = row.data as { consents?: unknown; trainingKcalPerDay?: unknown; updatedAt?: unknown } | null
      if (!meta || typeof meta !== 'object' || !Array.isArray(meta.consents)) continue
      health = {
        ...health,
        consents: mergeConsents(health.consents, meta.consents as Consent[]),
        trainingKcalPerDay: typeof meta.trainingKcalPerDay === 'number' ? meta.trainingKcalPerDay : null,
      }
      changed += 1
      continue
    }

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
      } else if ((week.updatedAt ?? '') > (peaks[index].updatedAt ?? '')) {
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
    } else if ((entry.updatedAt ?? '') > (list[index].updatedAt ?? '')) {
      health = { ...health, [listKey]: list.map((e, i) => (i === index ? entry : e)) }
      changed += 1
    }
  }

  // Zum Schluss, weil die Einwilligung auch nach den Einträgen stehen kann.
  for (const kind of Object.keys(CATEGORY_OF) as (keyof typeof CATEGORY_OF)[]) {
    if (!isWithdrawn(health, CATEGORY_OF[kind]) || health[LIST_OF[kind]].length === 0) continue
    health = { ...health, [LIST_OF[kind]]: [] }
    changed += 1
  }

  if (changed === 0) return { athlete, changed }
  return { athlete: { ...athlete, health, peakWeeks: peaks }, changed }
}

/** Ob dieser Athlet überhaupt etwas zu verschlüsseln hat. */
export function hasHealthData(athlete: StoredAthlete): boolean {
  const h = athlete.health
  return h.labs.length + h.symptoms.length + h.cycle.length + h.selfImage.length + h.meds.length + athlete.peakWeeks.length > 0
}
