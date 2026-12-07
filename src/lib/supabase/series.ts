import type { StoredAthlete, StoredDecision, StoredDiaryEntry, StoredMeal, StoredWorkout } from '@/lib/store/localStore'
import { parseSeriesEntry } from '@/lib/store/schema'

/**
 * Zeitreihen neben dem Dokument — die reine Logik, ohne Netz.
 *
 * Diese Datei kennt keinen Server. Sie sagt, WAS eine Zeile ist, WELCHE
 * Zeilen seit dem letzten Abgleich zu schreiben sind, und WIE fremde Zeilen
 * in einen Athleten zurueckfliessen. sync.ts traegt sie hin und her. So
 * laesst sich alles hier ohne Verbindung pruefen — und die Regeln stehen an
 * einer Stelle statt in zwei Abfragen.
 *
 * DIE VIER ARTEN und wo sie im Athleten liegen:
 *
 *   diary     athlete.diary      Tag = entry.day
 *   workout   athlete.workouts   Tag = workout.day
 *   decision  athlete.decisions  Tag = decidedOn
 *   meal      athlete.meals      Tag = meal.day
 *
 * JEDER EINTRAG TRAEGT SEIN EIGENES `updatedAt`. Das ist der Zeitstempel,
 * der zwischen zwei Geraeten entscheidet: der juengere Eintrag gewinnt. Das
 * ist bewusst einfacher als der Vergleich-und-Setze am Dokument — bei
 * Tagebuchtagen gibt es keinen sinnvollen «Konflikt», nur einen spaeteren
 * Stand. Wer am Abend auf dem Telefon Schlaf eintraegt und am Morgen am
 * Rechner das Gewicht, will beides sehen, nicht eine Rueckfrage.
 *
 * Löschabsichten kommen ausschließlich aus einer lokalen Bearbeitung.
 * Fehlende Einträge können auf einem Gerät schlicht noch nicht vorliegen.
 */

export type SeriesKind = 'diary' | 'workout' | 'decision' | 'meal'
export const SERIES_KINDS: SeriesKind[] = ['diary', 'workout', 'decision', 'meal']

export interface SeriesRow {
  athlete_id: string
  kind: SeriesKind
  entry_id: string
  day: string
  payload: Record<string, unknown>
  device_id?: string
  updated_at?: string
  deleted_at?: string | null
}

export type SeriesEntryKey = Pick<SeriesRow, 'athlete_id' | 'kind' | 'entry_id'>
export type RemovedSeriesEntry = SeriesEntryKey & { day: string }

export function seriesEntryKey(row: SeriesEntryKey): string {
  return JSON.stringify([row.athlete_id, row.kind, row.entry_id])
}

type SeriesEntry = StoredDiaryEntry | StoredWorkout | StoredDecision | StoredMeal

function dayOf(kind: SeriesKind, entry: SeriesEntry): string {
  return kind === 'decision' ? (entry as StoredDecision).decidedOn : (entry as StoredDiaryEntry).day
}

function listOf(athlete: StoredAthlete, kind: SeriesKind): SeriesEntry[] {
  switch (kind) {
    case 'diary':
      return athlete.diary
    case 'workout':
      return athlete.workouts
    case 'decision':
      return athlete.decisions
    case 'meal':
      return athlete.meals
  }
}

function withList(athlete: StoredAthlete, kind: SeriesKind, list: SeriesEntry[]): StoredAthlete {
  switch (kind) {
    case 'diary':
      return { ...athlete, diary: list as StoredDiaryEntry[] }
    case 'workout':
      return { ...athlete, workouts: list as StoredWorkout[] }
    case 'decision':
      return { ...athlete, decisions: list as StoredDecision[] }
    case 'meal':
      return { ...athlete, meals: list as StoredMeal[] }
  }
}

/**
 * Die Gesundheitsschicht (S5) aus einem Dokument entfernen.
 *
 * DIESE DATEN VERLASSEN DAS GERAET NICHT. Sie sind besondere Kategorien nach
 * Art. 9 DSGVO; eine Zweitschrift auf dem Server braucht Ende-zu-Ende-
 * Verschluesselung mit einem Schluessel, den der Nutzer haelt, und die ist
 * nicht gebaut (docs/rechtspruefung-art9-mdr.md §4). Bis dahin bleiben sie
 * lokal — und der Export bleibt die Sicherung, die dem Nutzer gehoert (§32).
 *
 * Das steht hier und nicht im Bildschirm, damit es KEINEN Weg gibt, sie
 * versehentlich mitzuschicken: jeder Schreibvorgang geht durch diese Stelle.
 */
export function stripHealth(athlete: StoredAthlete): StoredAthlete {
  return {
    ...athlete,
    health: { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null },
    peakWeeks: [],
  }
}

export const ATHLETE_DOCUMENT_SCHEMA_VERSION = 48

/**
 * Das Serverdokument behält das Format der vorigen ausgelieferten App.
 * Der lokale Schemawechsel enthält nur gerätegebundene Funktionen.
 */
export function withoutLocalTraining(athlete: StoredAthlete) {
  const {
    benchmarks: _benchmarks, competitionLab: _competitionLab,
    routines: _routines, routineVersions: _routineVersions, routineHistory: _routineHistory,
    externalTraining: _externalTraining, trainingContext: _trainingContext, ...document
  } = athlete
  return document
}

export function stripSeries(athlete: StoredAthlete) {
  return withoutLocalTraining(stripHealth({ ...athlete, diary: [], workouts: [], decisions: [], meals: [], activities: [] }))
}

/** Alle Zeilen eines Athleten, so wie sie lokal liegen. */
export function seriesRows(athlete: StoredAthlete, deviceId = ''): SeriesRow[] {
  const rows: SeriesRow[] = []
  for (const kind of SERIES_KINDS) {
    for (const entry of listOf(athlete, kind)) {
      rows.push({ athlete_id: athlete.id, kind, entry_id: entry.id, day: dayOf(kind, entry), payload: entry as unknown as Record<string, unknown>, device_id: deviceId })
    }
  }
  return rows
}

/** Die Löschungen eines bestätigten lokalen Bearbeitungsschritts. */
export function removedSeries(before: StoredAthlete, after: StoredAthlete): RemovedSeriesEntry[] {
  const removed: RemovedSeriesEntry[] = []
  for (const kind of SERIES_KINDS) {
    const previous = listOf(before, kind)
    const current = listOf(after, kind)
    if (previous === current || previous.length === 0) continue
    const kept = new Set(current.map((entry) => entry.id))
    for (const entry of previous) {
      if (!kept.has(entry.id)) removed.push({ athlete_id: before.id, kind, entry_id: entry.id, day: dayOf(kind, entry) })
    }
  }
  return removed
}

/** Lokale Änderungen seit Beginn des letzten erfolgreichen Schreibens. */
export function planSeriesPush(
  athlete: StoredAthlete,
  lastSyncedAt: string | null,
  deviceId = '',
): SeriesRow[] {
  const since = lastSyncedAt == null ? Number.NaN : Date.parse(lastSyncedAt)
  return seriesRows(athlete, deviceId).filter((row) => {
    const updatedAt = payloadTime(row.payload)
    return !Number.isFinite(since) || !Number.isFinite(updatedAt) || updatedAt >= since
  })
}

export function payloadTime(payload: Record<string, unknown>): number {
  return typeof payload.updatedAt === 'string' ? Date.parse(payload.updatedAt) : Number.NaN
}

/**
 * Fremde Zeilen in einen Athleten einarbeiten.
 *
 *   Grabstein            → der Eintrag verschwindet lokal
 *   unbekannter Eintrag  → kommt dazu
 *   bekannter Eintrag    → der juengere gewinnt (updatedAt der Nutzlast);
 *                          bei Gleichstand bleibt der lokale
 *
 * Gibt den Athleten unveraendert (dieselbe Referenz) zurueck, wenn nichts
 * zu tun war — damit kein Schreibvorgang ohne Aenderung entsteht.
 */
export function mergeSeries(athlete: StoredAthlete, rows: SeriesRow[]): { athlete: StoredAthlete; changed: number } {
  let next = athlete
  let changed = 0
  for (const kind of SERIES_KINDS) {
    const incoming = rows.filter((r) => r.athlete_id === athlete.id && r.kind === kind)
    if (incoming.length === 0) continue
    const list = new Map(listOf(next, kind).map((entry) => [entry.id, entry]))
    let touched = false
    for (const row of incoming) {
      if (row.deleted_at) {
        if (list.delete(row.entry_id)) {
          touched = true
          changed += 1
        }
        continue
      }
      const entry = parseSeriesEntry(kind, row.payload)
      if (!entry || entry.id !== row.entry_id || dayOf(kind, entry) !== row.day) continue
      const local = list.get(row.entry_id)
      if (!local || Date.parse(entry.updatedAt) > Date.parse(local.updatedAt)) {
        list.set(row.entry_id, entry)
        touched = true
        changed += 1
      }
    }
    if (touched) next = withList(next, kind, [...list.values()])
  }
  return { athlete: next, changed }
}

/** Ob ein Dokument vom Server noch Zeitreihen traegt — aus der Zeit vor dieser Trennung. */
export function carriesSeries(document: unknown): boolean {
  const d = document as Partial<StoredAthlete> | null
  if (!d || typeof d !== 'object') return false
  return SERIES_KINDS.some((kind) => {
    const key = kind === 'diary' ? 'diary' : kind === 'workout' ? 'workouts' : kind === 'decision' ? 'decisions' : 'meals'
    const list = (d as Record<string, unknown>)[key]
    return Array.isArray(list) && list.length > 0
  })
}
