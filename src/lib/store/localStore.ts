import { OFF_NOTICE } from '@/lib/offNotice'
import { PLAYER_DRAFT_KEY } from './playerDraft'
import {
  CURRENT_SCHEMA_VERSION,
  emptyData,
  parseStoredData,
  storedDataSchema,
  type LoadReport,
  type AthleteView,
  type ValidatedAssessment,
  type ValidatedAthlete,
  type ValidatedBiometric,
  type ValidatedFocus,
  type ValidatedTestDay,
  type ValidatedObservation,
  type ValidatedDiaryEntry,
  type ValidatedDiarySession,
  type ValidatedWorkout,
  type ValidatedTrainingBlock,
  type ValidatedPlanTemplate,
  type ValidatedCustomExercise,
  type ValidatedPlannedSession,
  type ValidatedPlanCompletion,
  type ValidatedActivity,
  type ValidatedWorkoutExercise,
  type ValidatedWorkoutSet,
  type ValidatedDecision,
  type ValidatedInsightState,
  type ValidatedCockpit,
  type ValidatedMeal,
  type ValidatedMealItem,
  type ValidatedNutrition,
  type ValidatedHealth,
  type ValidatedHealthConsent,
  type ValidatedLabEntry,
  type ValidatedSymptomEntry,
  type ValidatedCycleEntry,
  type ValidatedSelfImageEntry,
  type ValidatedMedEntry,
  ValidatedPhotoEntry,
  type ValidatedPeakWeek,
  type ValidatedPeakDay,
  type ValidatedData,
  type ValidatedResult,
} from './schema'

/**
 * Lokaler Speicher für den Gastmodus.
 *
 * Alles bleibt im `localStorage` des Geräts. Es wird nichts übertragen, kein
 * Konto angelegt, keine Kennung vergeben — das ist die Zusage des Gastmodus
 * und der Grund, warum diese Schicht überhaupt existiert statt direkt gegen
 * ein Backend zu gehen.
 *
 * Die Schnittstelle ist bewusst dieselbe, die später eine Cloud-Variante
 * bekommt: laden, speichern, löschen. Ein Wechsel auf ein Konto heisst dann,
 * diesen Datensatz einmal hochzuladen — nicht die halbe App umzuschreiben.
 *
 * Validierung und Migration liegen in `schema.ts` und laufen bei jedem Laden.
 */

export const STORAGE_KEY = 'kydon.data.v1'

export type StoredData = ValidatedData
/**
 * Bestand EINES Athleten. Alle Auswertungen und Screens arbeiten hierauf und
 * bleiben dadurch athletenblind: sie bekommen einen Bestand, nicht einen
 * Bestand plus die Frage, wessen er ist.
 */
export type AthleteData = AthleteView
export type StoredAthlete = ValidatedAthlete
export type StoredResult = ValidatedResult
export type StoredAssessment = ValidatedAssessment
export type StoredBiometric = ValidatedBiometric
/** Trainingsschwerpunkt: ein Befund plus die Anweisung des Trainers dazu. */
export type StoredFocus = ValidatedFocus
export type StoredTestDay = ValidatedTestDay
export type StoredObservation = ValidatedObservation
export type StoredDiaryEntry = ValidatedDiaryEntry
export type StoredDiarySession = ValidatedDiarySession
export type StoredActivity = ValidatedActivity
export type StoredWorkout = ValidatedWorkout
export type StoredTrainingBlock = ValidatedTrainingBlock
export type StoredPlanTemplate = ValidatedPlanTemplate
export type StoredCustomExercise = ValidatedCustomExercise
export type StoredPlannedSession = ValidatedPlannedSession
export type StoredPlanCompletion = ValidatedPlanCompletion
export type StoredWorkoutExercise = ValidatedWorkoutExercise
export type StoredWorkoutSet = ValidatedWorkoutSet
export type StoredDecision = ValidatedDecision
export type StoredInsightState = ValidatedInsightState
export type StoredCockpit = ValidatedCockpit
export type StoredMeal = ValidatedMeal
export type StoredMealItem = ValidatedMealItem
export type StoredNutrition = ValidatedNutrition
export type StoredHealth = ValidatedHealth
export type StoredHealthConsent = ValidatedHealthConsent
export type StoredLabEntry = ValidatedLabEntry
export type StoredSymptomEntry = ValidatedSymptomEntry
export type StoredCycleEntry = ValidatedCycleEntry
export type StoredSelfImageEntry = ValidatedSelfImageEntry
export type StoredMedEntry = ValidatedMedEntry
export type StoredPhotoEntry = ValidatedPhotoEntry
export type StoredPeakWeek = ValidatedPeakWeek
export type StoredPeakDay = ValidatedPeakDay

export interface LoadResult {
  data: StoredData
  report: LoadReport
  /** Der Speicher war nicht lesbar (privater Modus, gesperrt). */
  unavailable: boolean
  /**
   * Es lag gar kein Eintrag vor. Das ist der Fall beim ersten Start — und der
   * Fall nach einer Räumung durch den Browser. Beide sehen im Bestand gleich
   * aus, deshalb steht die Unterscheidung hier und nicht in den Daten: nur
   * dann darf die Zweitschrift einspringen.
   */
  absent: boolean
}

/**
 * Der Speicher darf nie die App zum Absturz bringen: privater Modus, volle
 * Quote oder ein beschädigter Eintrag führen zu einem leeren Bestand mit
 * Bericht, nicht zu einer weissen Seite.
 */
export function loadData(): LoadResult {
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return { data: emptyData(), report: emptyReport(), unavailable: true, absent: true }
  }
  const outcome = parseRaw(raw)
  // Alles, was nicht unverändert übernommen werden konnte, wird vor dem
  // ersten Schreibvorgang zurückgelegt (R11.6). Gerettet heisst sonst: beim
  // nächsten Speichern ist das Original weg.
  if (raw && (outcome.report.rejected.length > 0 || (outcome.absent && !outcome.report.fromNewerVersion))) {
    quarantineRaw(raw)
  }
  return outcome
}

/**
 * Einen gelesenen Rohstand prüfen — beim Start und wenn ein anderer Tab
 * geschrieben hat (`storage`-Ereignis). Schreibt nichts.
 */
export function parseRaw(raw: string | null): LoadResult {
  if (!raw) return { data: emptyData(), report: emptyReport(), unavailable: false, absent: true }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(raw)
  } catch {
    return {
      data: emptyData(),
      report: { ...emptyReport(), rejected: [{ kind: 'file', id: '-', reason: 'Kein gültiges JSON' }] },
      unavailable: false,
      // Ein beschädigter Eintrag ist so gut wie keiner: die Zweitschrift ist
      // die bessere Quelle.
      absent: true,
    }
  }

  const { data, report } = parseStoredData(parsedJson)
  return {
    data: data ?? emptyData(),
    report,
    unavailable: false,
    // Ein Stand aus einer NEUEREN Fassung ist vorhanden, nur nicht lesbar.
    // Als «fehlend» gemeldet, sprang früher die Zweitschrift ein — und eine
    // ältere Zweitschrift hätte den neueren Stand überschrieben (R11.6).
    absent: data == null && !report.fromNewerVersion,
  }
}

function emptyReport(): LoadReport {
  return { migratedFrom: null, fromNewerVersion: false, rejected: [] }
}

/**
 * Zurückgelegtes Original eines Bestands, der nicht unverändert lesbar war.
 *
 * Genau ein Eintrag, und er wird nie überschrieben: das ERSTE Original ist
 * das vollständigste — jeder spätere Stand ist schon aus der Rettung
 * entstanden. Scheitert das Zurücklegen am Speicherplatz, bleibt es beim
 * Bericht; die laufende Sitzung geht vor.
 */
export const QUARANTINE_KEY = 'kydon.data.v1.quarantine'

function quarantineRaw(raw: string): void {
  try {
    if (localStorage.getItem(QUARANTINE_KEY) != null) return
    localStorage.setItem(QUARANTINE_KEY, JSON.stringify({ savedAt: new Date().toISOString(), raw }))
  } catch {
    /* Kein Platz: der Bericht nennt die abgewiesenen Einträge trotzdem. */
  }
}

/** Das zurückgelegte Original als Text — zum Herunterladen. Null, wenn keins da ist. */
export function readQuarantine(): { savedAt: string; raw: string } | null {
  try {
    const value = localStorage.getItem(QUARANTINE_KEY)
    if (!value) return null
    const parsed = JSON.parse(value) as { savedAt?: unknown; raw?: unknown }
    return typeof parsed.raw === 'string' && typeof parsed.savedAt === 'string'
      ? { savedAt: parsed.savedAt, raw: parsed.raw }
      : null
  } catch {
    return null
  }
}

export function saveData(data: StoredData): boolean {
  try {
    // Ein einziger setItem-Aufruf: entweder steht danach der neue Stand oder
    // — bei voller Quote — unverändert der alte. Halbe Stände gibt es nicht.
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, version: CURRENT_SCHEMA_VERSION }))
    return true
  } catch {
    // Quota überschritten oder Speicher gesperrt. Der Aufrufer meldet das;
    // die laufende Sitzung bleibt benutzbar.
    return false
  }
}

export function clearData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
    // Wer alles löscht, meint auch das zurückgelegte Original und eine
    // angefangene Einheit.
    localStorage.removeItem(QUARANTINE_KEY)
    localStorage.removeItem(PLAYER_DRAFT_KEY)
  } catch {
    /* Der Speicher war ohnehin nicht verfügbar. */
  }
}

/**
 * Exportformat. Der Umschlag macht die Datei ohne Kontext lesbar.
 *
 * Geschrieben wird die neue Kennung. Gelesen werden BEIDE: Exporte aus der
 * Zeit vor der Umbenennung tragen `BASELINE_DATA_EXPORT`, und ein Export, der
 * nach einem Update nicht mehr einlesbar wäre, bräche das Versprechen, dass
 * der Export immer die vollständige Rettung ist (§32).
 */
export const EXPORT_FORMAT = 'KYDON_DATA_EXPORT'
export const LEGACY_EXPORT_FORMATS: readonly string[] = ['BASELINE_DATA_EXPORT']

export interface ExportEnvelope {
  format: typeof EXPORT_FORMAT | 'BASELINE_DATA_EXPORT'
  schemaVersion: number
  appVersion: string
  createdAt: string
  data: StoredData
}

export function exportData(data: StoredData, appVersion = __APP_VERSION__): string {
  const envelope: ExportEnvelope = {
    format: EXPORT_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion,
    createdAt: new Date().toISOString(),
    data,
  }
  // Namensnennung nach ODbL §4.3, sobald eine Mahlzeit einen Wert aus Open
  // Food Facts traegt (docs/odbl.md). Der Import ignoriert das Feld.
  const notices = exportNotices(data)
  return JSON.stringify(notices.length > 0 ? { ...envelope, notices } : envelope, null, 2)
}

/** Die Notizen, die ein Export tragen muss — heute nur die zu Open Food Facts. */
export function exportNotices(data: StoredData): string[] {
  const hasOff = data.athletes.some((a) => (a.meals ?? []).some((m) => m.items.some((i) => i.source === 'off')))
  return hasOff ? [OFF_NOTICE] : []
}

export interface ImportOutcome {
  ok: boolean
  data: StoredData | null
  report: LoadReport
  /** Verständlicher Grund, wenn der Import gar nicht möglich war. */
  error: 'invalid_json' | 'unknown_format' | 'newer_version' | 'storage_full' | null
}

/**
 * Import mit vollständiger Prüfung.
 *
 * Angenommen werden sowohl der Umschlag als auch ein blanker Bestand — ältere
 * Exporte hatten keinen Umschlag, und die dürfen nicht wertlos werden.
 */
export function importData(json: string): ImportOutcome {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return { ok: false, data: null, report: emptyReport(), error: 'invalid_json' }
  }

  const candidate =
    parsed &&
    typeof parsed === 'object' &&
    ((parsed as ExportEnvelope).format === EXPORT_FORMAT ||
      LEGACY_EXPORT_FORMATS.includes((parsed as ExportEnvelope).format))
      ? (parsed as ExportEnvelope).data
      : parsed

  if (!candidate || typeof candidate !== 'object' || !('version' in (candidate as object))) {
    return { ok: false, data: null, report: emptyReport(), error: 'unknown_format' }
  }

  const { data, report } = parseStoredData(candidate)
  if (!data) {
    return {
      ok: false,
      data: null,
      report,
      error: report.fromNewerVersion ? 'newer_version' : 'unknown_format',
    }
  }

  if (!saveData(data)) {
    return { ok: false, data: null, report, error: 'storage_full' }
  }
  return { ok: true, data, report, error: null }
}

/** Kennungen ohne Zufallsquelle des Servers — `crypto` ist überall verfügbar. */
export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function upsertResult(data: AthleteData, result: StoredResult): AthleteData {
  const results = data.results.filter((r) => r.id !== result.id)
  results.push(result)
  results.sort((a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime())
  return { ...data, results }
}

export function removeResult(data: AthleteData, id: string): AthleteData {
  return { ...data, results: data.results.filter((r) => r.id !== id) }
}

export function upsertAssessment(data: AthleteData, assessment: StoredAssessment): AthleteData {
  const assessments = data.assessments.filter((a) => a.id !== assessment.id)
  assessments.push(assessment)
  assessments.sort((a, b) => (a.performedOn < b.performedOn ? 1 : -1))
  return { ...data, assessments }
}

export function removeAssessment(data: AthleteData, id: string): AthleteData {
  return {
    ...data,
    assessments: data.assessments.filter((a) => a.id !== id),
    // Ergebnisse bleiben erhalten und verlieren nur die Zuordnung — ein
    // gelöschter Termin darf keine Messwerte mitnehmen.
    results: data.results.map((r) => (r.assessmentId === id ? { ...r, assessmentId: null } : r)),
  }
}

export function upsertBiometric(data: AthleteData, entry: StoredBiometric): AthleteData {
  // Ein Eintrag je Tag: eine spätere Messung am selben Tag ersetzt die frühere.
  const biometrics = data.biometrics.filter((b) => b.measuredOn !== entry.measuredOn)
  biometrics.push(entry)
  biometrics.sort((a, b) => (a.measuredOn < b.measuredOn ? 1 : -1))
  return { ...data, biometrics }
}

/** Das zum Zeitpunkt gültige Körpergewicht: der jüngste Eintrag davor. */
export function bodyWeightAt(data: AthleteData, iso: string): number | null {
  const day = iso.slice(0, 10)
  const before = data.biometrics
    .filter((b) => b.bodyWeightKg != null && b.measuredOn <= day)
    .sort((a, b) => (a.measuredOn < b.measuredOn ? 1 : -1))[0]
  if (before?.bodyWeightKg != null) return before.bodyWeightKg
  // Kein Eintrag vor dem Test: der früheste vorhandene ist die beste Schätzung.
  const earliest = [...data.biometrics]
    .filter((b) => b.bodyWeightKg != null)
    .sort((a, b) => (a.measuredOn > b.measuredOn ? 1 : -1))[0]
  return earliest?.bodyWeightKg ?? null
}

export { CURRENT_SCHEMA_VERSION, emptyData, storedDataSchema }
