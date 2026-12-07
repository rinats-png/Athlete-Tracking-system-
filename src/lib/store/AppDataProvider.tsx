import type { AppMode } from './appMode'
import { latestRoutineVersion, sameRoutineDraft, type RoutineTemplate, type RoutineVersion } from '@/domain/freeRoutine'
import { routineResultSchema, routineTemplateSchema, routineVersionSchema, type RoutineResult } from './routineTemplateSchema'
import { externalTrainingSchema, MAX_EXTERNAL_TRAINING, type ExternalTraining } from './externalTrainingSchema'
import { DERIVE_VERSION } from '@/domain/metricContract'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { clearBackup, recoverFromBackup, writeBackup } from './backup'
import { backupReminder, type BackupReminder } from '@/domain/backupReminder'
import { buildDemoData } from '@/data/demoSeed'
import { deriveMetrics, primaryValue } from '@/lib/metrics/derive'
import { exportAthlete, importAthlete } from '@/lib/store/handover'
import type { HandoverOutcome } from '@/lib/store/handover'
import { getTest } from '@/data/testCatalog'
import { ageFromBirthDate } from '@/lib/format'
import {
  bodyWeightAt,
  clearData,
  isWriteLocked,
  emptyData,
  exportData,
  importData,
  loadData,
  newId,
  removeAssessment,
  removeResult,
  saveData,
  upsertAssessment,
  upsertBiometric,
  upsertResult,
  type AthleteData,
  type ImportOutcome,
  type StoredAssessment,
  type StoredTestDay,
  type StoredObservation,
  type StoredDiaryEntry,
  type StoredDiarySession,
  type StoredWorkout,
  type StoredTrainingBlock,
  type StoredPlanTemplate,
  type StoredCustomExercise,
  type StoredActivity,
  type StoredDecision,
  type StoredCockpit,
  type StoredInsightState,
  type StoredMotionEntry,
  type StoredMeal,
  type StoredNutrition,
  type StoredHealth,
  type StoredPeakWeek,
  type StoredAthlete,
  type StoredBiometric,
  type StoredData,
  type StoredFocus,
  type StoredResult,
  type StoredPlanCompletion,
} from './localStore'
import { workoutFromSets } from '@/domain/setLog'
import { completionResultFields } from '@/domain/workoutResult'
import { findOpenOccurrence } from '@/domain/trainingBlock'
import type { WorkoutBenchmark } from '@/domain/workoutBenchmarks'
import type { CompetitionLab } from '@/domain/competitionLab'
import { competitionLabSchema, workoutBenchmarkSchema } from './workoutBenchmarkSchema'
import { EMPTY_TRAINING_CONTEXT, trainingContextSchema, type TrainingContext } from './trainingContextSchema'
import { applySubstitution } from '@/domain/adaptation'
import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'
import { AUDIT_LIMIT, emptyAthlete, type DiaryOptionalField } from './schema'
import { isBlankPlaceholder } from './placeholder'
import { isEmptyEntry } from '@/domain/diary'
import { cleanBounds, type OwnBounds } from '@/domain/ownAdaptation'
import { cleanMaxAgeSettings, type MaxAgeSettings } from '@/domain/testMaxAge'
import type { KioskResult } from '@/domain/kiosk'
import { mergeSeries, removedSeries, type SeriesRow } from '@/lib/supabase/series'
import { markAthleteDeleted, markSeriesDeleted } from '@/lib/supabase/syncState'
import { mergeHealth, type IncomingHealth } from '@/lib/health/sync'
import { FOCUS_HARD_LIMIT } from '@/domain/trainingFocus'
import { withTracking } from './trackedActions'
import type {
  AttemptSelection,
  LoadReport,
  ValidatedAudit,
  ValidatedContext,
  ProtocolInfo,
} from './schema'

/** Leere Messbedingungen — nichts erfasst heisst nicht «unbekannt geraten». */
const EMPTY_CONTEXT: ValidatedContext = {
  surface: '',
  temperatureC: null,
  timeOfDay: null,
  equipment: '',
  trainingStatus: '',
}

/** Keine Protokollangaben — «Protokoll unbekannt». */
const EMPTY_PROTOCOL: ProtocolInfo = {
  version: null,
  method: null,
  tester: '',
  deviation: '',
  abortReason: '',
  invalidAttempts: [],
}

/**
 * Zentraler Datenzugriff der App.
 *
 * Alle Screens lesen und schreiben hierüber, nie direkt am Speicher. Dadurch
 * bleibt der Abgleich mit dem Konto (`useAutoSync`) eine Sache dieser einen
 * Schicht und nicht jedes Screens.
 */


export interface RecordResultInput {
  testSlug: string
  performedAt: string
  values: Record<string, number>
  assessmentId?: string | null
  /** Rohversuche, wenn das Protokoll mehrere vorsieht. */
  attempts?: Record<string, number>[]
  attemptSelection?: AttemptSelection | null
  /** Bedingungen der Messung. Fehlt, wenn nichts erfasst wurde. */
  measurementContext?: Partial<ValidatedContext>
  /** Protokollangaben (v1.0). Fehlt bei Eingängen ohne Protokoll. */
  protocol?: Partial<ProtocolInfo>
  notes?: string
}

export interface AppDataValue {
  mode: AppMode
  /**
   * Bestand des AKTIVEN Athleten. Jeder Screen liest hierauf und muss deshalb
   * nicht wissen, ob gerade ein einzelner Nutzer oder ein Trainer mit zehn
   * Kunden vor dem Gerät sitzt.
   */
  data: AthleteData
  /** Rolle des Geräts: eigener Bestand oder mehrere betreute Athleten. */
  role: StoredData['role']
  setRole: (role: StoredData['role']) => void
  athletes: StoredAthlete[]
  activeAthleteId: string
  switchAthlete: (id: string) => void
  /**
   * Legt einen betreuten Athleten an. `activate` steuert, ob er sofort der
   * aktive wird — im Einstieg darf er das NICHT, sonst wechselt der Bestand
   * unter dem laufenden Ablauf weg.
   */
  addAthlete: (name: string, options?: { activate?: boolean }) => string
  renameAthlete: (id: string, name: string) => void
  /**
   * Beobachtungswerte des aktiven Athleten. Sie tragen KEINEN Score und
   * KEINE Achse — deshalb stehen sie neben `data.results` und nicht darin.
   */
  observations: StoredObservation[]
  addObservation: (entry: { key: string; observedAt: string; value: number; device: string; note: string }) => void
  deleteObservation: (id: string) => void
  /**
   * Tagebuch des aktiven Athleten (Schicht S1). Ein Eintrag je Tag.
   *
   * `saveDiaryEntry` legt den Tag an oder ergänzt ihn — ein Feld nach dem
   * anderen, so wie es abends eingetippt wird. Wird der Eintrag dadurch
   * leer, verschwindet er: ein leerer Tag ist kein Tag, sondern eine Lücke.
   */
  diary: StoredDiaryEntry[]
  saveDiaryEntry: (day: string, patch: Partial<Omit<StoredDiaryEntry, 'id' | 'day' | 'createdAt' | 'updatedAt'>>) => void
  /** Welche freiwilligen Felder dieser Athlet im Tagebuch sieht. */
  diaryFields: DiaryOptionalField[]
  setDiaryFields: (fields: DiaryOptionalField[]) => void
  /**
   * Trainingslog des aktiven Athleten (Schicht S2).
   *
   * Eine Einheit mit Dauer und RPE schreibt ihre Session-Last ins Tagebuch
   * desselben Tages — als Tagebuch-Einheit mit fester Kennung, damit ein
   * zweites Speichern sie ersetzt und ein Löschen sie mitnimmt. Eine Last,
   * die an zwei Stellen stünde, wäre zwei Wahrheiten.
   *
   * `rpeNotRecorded` (ab Version 48): Eine Einheit mit Dauer, aber ohne RPE
   * bekommt trotzdem eine Tagebuch-Einheit — mit RPE «nicht erfasst» (null
   * plus Kennzeichen, keine Last). Nur für die vergessene Einheit
   * (`features/workout/saveForgotten.ts`); sonst bleibt es bei «ohne RPE kein
   * Tagebuch». Wird die RPE später nachgetragen, ersetzt die Einheit mit Last
   * dieselbe Tagebuch-Einheit.
   */
  /** Gerätegebundene Trainingsstandards und persönliche Versuche. */
  benchmarks: WorkoutBenchmark[]
  saveBenchmark: (value: WorkoutBenchmark, expected: WorkoutBenchmark | null) => boolean
  deleteBenchmark: (expected: WorkoutBenchmark) => boolean
  competitionLab: CompetitionLab | null
  saveCompetitionLab: (value: CompetitionLab, expected: CompetitionLab | null) => boolean
  trainingContext: TrainingContext | null
  saveTrainingContext: (patch: Partial<TrainingContext>) => boolean
  workouts: StoredWorkout[]
  saveWorkout: (workout: StoredWorkout, opts?: { rpeNotRecorded?: boolean }) => void
  /** Trainingsblöcke des aktiven Athleten (Training Engine). */
  trainingBlocks: StoredTrainingBlock[]
  /** Eigene Planvorlagen mit Versionen (Trainingsbereich Etappe 12). */
  planTemplates: StoredPlanTemplate[]
  savePlanTemplates: (list: StoredPlanTemplate[]) => void
  /** Eigene Übungen der Übungsbibliothek (Trainingsbereich Etappe 15). */
  customExercises: StoredCustomExercise[]
  saveCustomExercises: (list: StoredCustomExercise[]) => void
  saveTrainingBlock: (block: StoredTrainingBlock) => void
  activateTrainingBlock: (block: StoredTrainingBlock, athleteId: string, expected: StoredTrainingBlock | null) => boolean
  deleteTrainingBlock: (id: string) => void
  /** Eine geplante Einheit als erledigt eintragen: Block und Tagebuch (Last) in einem Schritt. */
  completePlannedSession: (input: { blockId: string; sessionId: string; day: string; durationMin: number; rpe: number; kind: 'strength' | 'endurance'; hr?: { avg: number; max: number } | null; feedback?: number | null; pain?: boolean; planDay?: string | null; sets?: StoredPlanCompletion['sets']; swaps?: StoredPlanCompletion['swaps']; title?: string; substitutions?: { from: string; fromName: string; to: string; toName: string }[]; result?: { rounds?: number | null; reps?: number | null; distanceM?: number | null } | null }) => boolean
  /** Freies Training (ohne Termin im Plan): Einheit ins Tagebuch, Sätze ins Trainingslog. Hakt keinen Termin ab. */
  routines: RoutineTemplate[]
  routineVersions: RoutineVersion[]
  routineHistory: RoutineResult[]
  saveRoutine: (routine: RoutineTemplate) => boolean
  removeRoutine: (id: string) => boolean
  externalTraining: ExternalTraining[]
  saveExternalTraining: (entry: ExternalTraining, expected: ExternalTraining | null) => boolean
  removeExternalTraining: (entry: ExternalTraining) => boolean
  correctSessionRpe: (diarySessionId: string, rpe: number) => boolean
  logFreeSession: (input: { day: string; title: string; durationMin: number; rpe: number; kind: 'strength' | 'endurance'; sets?: StoredPlanCompletion['sets']; result?: { rounds?: number; reps?: number; distanceM?: number }; note?: string; athleteId?: string; routineResult?: Pick<RoutineResult, 'id' | 'template' | 'strengthBlocks' | 'timedBlocks'> }) => boolean
  /** Aktivitäten aus einem Import übernehmen; schon vorhandene (gleiche Kennung) bleiben, wie sie sind. Gibt die Zahl neuer zurück. */
  importActivities: (list: StoredActivity[]) => number
  /** Einheiten aus Strong/Hevy übernehmen; schon vorhandene (gleiche Kennung) bleiben unberührt. Gibt die Zahl der neuen zurück. */
  importWorkouts: (list: Omit<StoredWorkout, 'createdAt' | 'updatedAt'>[]) => number
  /** Alle importierten Aktivitäten des aktiven Athleten löschen. */
  clearActivities: () => void
  activities: StoredActivity[]
  /** Ob der aktive Athlet seine Check-in-Werte dem Trainer zeigt. */
  shareCheckins: boolean
  setShareCheckins: (on: boolean) => void
  deleteWorkout: (id: string) => void
  /**
   * Decision-Log und Cockpit-Schwellen des aktiven Athleten (Schicht S3).
   * Entscheidungen werden nie gelöscht, nur verworfen: ein Log, aus dem
   * Einträge verschwinden, beweist nichts.
   */
  decisions: StoredDecision[]
  saveDecision: (decision: StoredDecision) => void
  cockpit: StoredCockpit
  saveCockpit: (patch: Partial<StoredCockpit>) => void
  /** Zustand der Hinweise (Insight Engine): bestätigt, verworfen, Sperrfrist. */
  insightState: StoredInsightState[]
  updateInsightState: (fn: (state: StoredInsightState[]) => StoredInsightState[]) => void
  /**
   * Gespeicherte Lauf- und Hantelanalysen des aktiven Athleten (ab Version 48):
   * nur Kennzahlen, fest «nicht validiert», neueste zuerst, höchstens 200.
   */
  motionEntries: StoredMotionEntry[]
  saveMotionEntry: (entry: StoredMotionEntry) => void
  deleteMotionEntry: (id: string) => void
  /** Höchstalter je Test für den KYDON-Coach, je Athlet (ab Version 48; vorher `kydon.coachMaxAge.v1`). */
  coachMaxAge: MaxAgeSettings
  saveCoachMaxAge: (settings: MaxAgeSettings) => void
  /** Eigene Grenzen eines Blocks für die Anpassung eigener Pläne (ab Version 48; vorher `kydon.ownBounds.v1`). */
  saveOwnBounds: (blockId: string, bounds: OwnBounds) => void
  /** Mahlzeiten und Aktivitätsniveau des aktiven Athleten (Schicht S4). */
  meals: StoredMeal[]
  saveMeal: (meal: StoredMeal) => void
  deleteMeal: (id: string) => void
  nutrition: StoredNutrition
  saveNutrition: (patch: Partial<StoredNutrition>) => void
  /**
   * Gesundheitsschicht (S5, Art. 9). Bewusst EIN Zugang statt zehn
   * Speicherfunktionen: die Regeln stehen in domain/health.ts und geben
   * jeweils ein neues Objekt zurück — der Provider legt es nur ab. So kann
   * kein Bildschirm die Einwilligung umgehen, indem er eine Liste direkt
   * beschreibt.
   */
  health: StoredHealth
  updateHealth: (fn: (health: StoredHealth) => StoredHealth) => void
  peakWeeks: StoredPeakWeek[]
  savePeakWeek: (week: StoredPeakWeek) => void
  deletePeakWeek: (id: string) => void
  /** Verschluesselte Datensaetze vom Server einarbeiten (S5). Gibt zurueck, wie viele wirkten. */
  mergeHealthRecords: (athleteId: string, incoming: IncomingHealth[]) => number
  /** Einwilligung eines Athleten setzen. */
  setConsent: (id: string, consent: StoredAthlete['consent']) => void
  /** Archiviert statt gelöscht — Messwerte gehen nie verloren. */
  archiveAthlete: (id: string, archived: boolean) => void
  /** Endgültig, mit allem Bestand. Nur auf ausdrückliche Bestätigung. */
  deleteAthlete: (id: string) => void
  /** Befund des letzten Ladevorgangs: Migration, abgewiesene Datensätze. */
  loadReport: LoadReport
  /** Körpergewicht zum Stichtag, für Relativkraft und Sinclair. */
  bodyWeightAt: (iso: string) => number | null
  saveProfile: (patch: Partial<AthleteData['profile']>) => void
  saveBranding: (patch: Partial<StoredData['branding']>) => void
  /** Notizen des Trainers zum aktiven Athleten (§74). */
  athleteNotes: string
  saveAthleteNotes: (notes: string) => void
  /**
   * Trainingsschwerpunkte des aktiven Athleten (§74).
   *
   * Der Text kommt vom Trainer; die App wertet ihn nie aus und erzeugt ihn
   * nie. Angelegt und geschlossen wird ausdrücklich von Hand — ein
   * Schwerpunkt, den die App selbst setzt, wäre eine Trainingsempfehlung.
   */
  /** Der gesamte Bestand — für Export, Sicherung und Abgleich. */
  store: StoredData
  /**
   * Athleten aus einer Zweitschrift übernehmen.
   *
   * NUR HINZUFÜGEN, nie ersetzen: ein Abgleich, der einen lokalen Athleten
   * überschreibt, wäre genau der Datenverlust, den §89 verbietet. Wer schon
   * hier ist, bleibt unangetastet; über abweichende Stände entscheidet der
   * Nutzer im Profil.
   */
  mergeAthletes: (incoming: StoredAthlete[]) => boolean
  /** Athleten entfernen, die ein anderes Gerät gelöscht hat (Grabstein vom Server). */
  dropAthletes: (ids: string[]) => boolean
  /** Den Bestand auf diesem Gerät durch einen leeren ersetzen (Teamwechsel). */
  replacePool: () => StoredData | null
  /**
   * Fremde Zeitreihen-Zeilen (Tagebuch, Einheiten, Entscheidungen,
   * Mahlzeiten) in die vorhandenen Athleten einarbeiten. Der juengere
   * Eintrag gewinnt; ein Grabstein loescht. Siehe lib/supabase/series.ts.
   */
  mergeSeriesRows: (rows: SeriesRow[]) => number
  focuses: StoredFocus[]
  saveFocus: (focus: StoredFocus) => void
  closeFocus: (id: string, closed: boolean) => void
  deleteFocus: (id: string) => void
  /** Änderungsnachweis des aktiven Athleten, neueste zuerst (§57). */
  audit: ValidatedAudit[]
  saveBiometric: (entry: Omit<StoredBiometric, 'id' | 'createdAt'>) => void
  /** Legt ein Ergebnis an und rechnet die abgeleiteten Metriken gleich mit. */
  recordResult: (input: RecordResultInput) => StoredResult | null
  deleteResult: (id: string) => void
  /**
   * Einen Messwert korrigieren.
   *
   * DIE LÜCKE, DIE DAS SCHLIESST: bisher liess sich ein Ergebnis nur löschen.
   * Wer 172,5 statt 127,5 eintippte, musste es wegwerfen und neu erfassen —
   * und verlor dabei Datum, Bedingungen, Beleg und die Zuordnung zum Termin.
   * Der häufigste Handgriff war der einzige, den die App nicht konnte.
   *
   * Abgeleitete Werte werden NEU GERECHNET, nicht mitgeschleppt: eine
   * korrigierte Last mit dem alten Relativkraftwert daneben wäre ein stiller
   * Rechenfehler (§89). Auch Körpergewicht und Alter zum — womöglich
   * geänderten — Messtag werden neu bestimmt.
   */
  editResult: (
    id: string,
    patch: {
      values?: Record<string, number>
      performedAt?: string
      measurementContext?: Partial<ValidatedContext>
      protocol?: Partial<ProtocolInfo>
      notes?: string
    },
  ) => StoredResult | null
  /** Belegbild an ein bestehendes Ergebnis hängen oder entfernen (§14). */
  setResultPhoto: (id: string, dataUrl: string | null) => void
  /**
   * Eine Station eines Gruppentests: ein Test, viele Athleten, ein
   * Schreibvorgang. Gibt die Zahl der geschriebenen Ergebnisse zurück.
   */
  /**
   * `conditions` gilt für ALLE geschriebenen Werte: an einem Testtag sind
   * Untergrund, Temperatur und Ausrüstung für jeden dieselben.
   */
  recordForGroup: (
    testSlug: string,
    performedAt: string,
    values: Readonly<Record<string, Record<string, number>>>,
    conditions?: { surface: string; temperatureC: number | null; equipment: string },
  ) => number
  /**
   * Kiosk-Modus: das Ergebnis EINES Athleten (nicht des aktiven) mit allen
   * Versuchen. Ungültige bleiben in `attempts` und stehen in
   * `protocol.invalidAttempts`; `values` ist der beste gültige Versuch.
   * Gibt zurück, ob geschrieben wurde.
   */
  recordKioskResult: (
    athleteId: string,
    testSlug: string,
    performedAt: string,
    result: KioskResult,
    conditions?: { surface: string; temperatureC: number | null; equipment: string },
  ) => boolean
  saveAssessment: (assessment: StoredAssessment) => void
  /** Testtage des Geräts. Gehören keinem einzelnen Athleten. */
  testDays: StoredTestDay[]
  saveTestDay: (day: StoredTestDay) => void
  /** Einen einzelnen Athleten zur Übergabe ausgeben. Null, wenn es ihn nicht gibt. */
  exportAthleteJson: (athleteId: string) => string | null
  /** Einen übergebenen Athleten aufnehmen — ergänzend, nie ersetzend. */
  importAthleteJson: (json: string) => HandoverOutcome
  deleteTestDay: (id: string) => void
  deleteAssessment: (id: string) => void
  resetAll: () => void
  loadDemo: () => void
  exportJson: () => string
  importJson: (json: string) => ImportOutcome
  /** Meldet, ob der letzte Schreibvorgang gescheitert ist. */
  storageBlocked: boolean
  /** Ob und warum eine Sicherung fällig ist (§32). */
  backupDue: BackupReminder
  /** Der Export ist erfolgt — Grundlage der nächsten Erinnerung. */
  markExported: () => void
  /**
   * Der Bestand kam aus der Zweitschrift zurück, weil der Gerätespeicher
   * geräumt worden war. Trägt den Zeitpunkt der Zweitschrift.
   */
  recoveredAt: string | null
}

const AppDataContext = createContext<AppDataValue | null>(null)

export function AppDataProvider({ mode, children }: { mode: AppMode; children: React.ReactNode }) {
  /**
   * Beim ersten Betreten des Demomodus einmalig befüllen — synchron beim
   * ersten Rendern, nicht nachgeladen. Ein nachgereichter Bestand liesse erst
   * den Leerzustand erscheinen und würde das Layout verschieben, sobald er
   * eintrifft; genau darauf gehen Fehlklicks zurück.
   */
  const [initial] = useState(() => loadData())
  const [store, setStore] = useState<StoredData>(() =>
    mode === 'demo' && countResults(initial.data) === 0 ? buildDemoData() : initial.data,
  )
  const [storageBlocked, setStorageBlocked] = useState(initial.unavailable)
  /**
   * Der jeweils letzte geschriebene Stand, synchron.
   *
   * DER FEHLER, DEN DAS BEHEBT: Drei Schreibvorgänge hintereinander im
   * selben Ereignis — Profil, Gewicht, Ergebnis — bauten alle auf demselben
   * alten Bestand auf, weil der Zustand von React erst beim nächsten Rendern
   * nachzieht. Der letzte gewann, die beiden ersten waren weg: ein Einstieg,
   * der Profil und Ergebnis speichert, verlor das Profil. Die Referenz hält
   * den Stand fest, sobald er geschrieben ist, nicht erst, sobald er
   * gerendert ist.
   */
  const storeRef = useRef<StoredData>(store)
  const [recoveredAt, setRecoveredAt] = useState<string | null>(null)

  /**
   * Wiederherstellung nach einer Räumung des Gerätespeichers.
   *
   * Nur wenn der `localStorage` gar nichts hergab UND noch nichts gemessen
   * wurde, darf die Zweitschrift einspringen. Sonst überschriebe eine alte
   * Sicherung einen frischen Bestand — genau der Datenverlust, den sie
   * verhindern soll.
   */
  useEffect(() => {
    if (mode === 'demo') return
    if (initial.unavailable) return
    // Lag ein Eintrag vor, ist er die Wahrheit — auch ein leerer. Sonst
    // überschriebe eine alte Sicherung einen absichtlich geleerten Bestand.
    if (!initial.absent) return
    let abgebrochen = false
    void recoverFromBackup().then((recovery) => {
      if (abgebrochen || !recovery) return
      // In der Zwischenzeit wurde schon geschrieben: dann gilt das Neue.
      if (storeRef.current !== initial.data) return
      storeRef.current = recovery.data
      setStore(recovery.data)
      setRecoveredAt(recovery.savedAt)
      saveData(recovery.data)
    })
    return () => {
      abgebrochen = true
    }
    // Einmal beim Start, nicht bei jeder Änderung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  useEffect(() => {
    if (mode === 'demo' && countResults(initial.data) === 0 && countResults(store) > 0) {
      if (!saveData(store) && !isWriteLocked()) setStorageBlocked(true)
    }
    // Nur beim Moduswechsel, nicht bei jeder Änderung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  const commitStore = useCallback(
    (next: StoredData, requireStorage = false) => {
      // Eingaben, die eine Bestätigung der dauerhaften Speicherung anbieten,
      // bleiben bei einem Schreibfehler im Entwurf und erscheinen nicht als gespeichert.
      if (requireStorage && isWriteLocked()) return false
      if (requireStorage && !saveData(next)) {
        setStorageBlocked(true)
        return false
      }
      storeRef.current = next
      setStore(next)
      // Bei einem Bestand aus einer neueren Fassung wird bewusst nicht
      // gespeichert (localStore.ts) und die Zweitschrift bleibt unberührt.
      if (isWriteLocked()) return false
      const persisted = requireStorage || saveData(next)
      if (!persisted) setStorageBlocked(true)
      if (mode !== 'demo') void writeBackup(next)
      return persisted
    },
    [mode],
  )

  const commitSeriesEdit = useCallback((next: StoredData) => {
    const current = storeRef.current
    const before = current.athletes.find((athlete) => athlete.id === current.activeAthleteId)
    const after = next.athletes.find((athlete) => athlete.id === current.activeAthleteId)
    // Ein noch vorhandener Eintrag ist keine wirksame Löschung. Die Vormerkung
    // geht vor, damit eine gespeicherte Löschung auch nach einem Neustart übertragen werden kann.
    if (mode !== 'demo' && before && after && !markSeriesDeleted(removedSeries(before, after))) {
      setStorageBlocked(true)
      return
    }
    commitStore(next, true)
  }, [commitStore, mode])

  /** Sicht auf den aktiven Athleten eines beliebigen Stands. */
  const viewOf = (source: StoredData): AthleteData => {
    const athlete = source.athletes.find((a) => a.id === source.activeAthleteId) ?? source.athletes[0]
    return {
      branding: source.branding,
      profile: athlete.profile,
      biometrics: athlete.biometrics,
      assessments: athlete.assessments,
      results: athlete.results,
    }
  }

  /**
   * Der aktive Athlet. Fällt die Kennung ins Leere — etwa nach einem Import
   * eines fremden Bestands — wird der erste genommen statt eine leere Seite
   * zu zeigen.
   */
  const active =
    store.athletes.find((a) => a.id === store.activeAthleteId) ?? store.athletes[0]

  const data: AthleteData = useMemo(
    () => ({
      branding: store.branding,
      profile: active.profile,
      biometrics: active.biometrics,
      assessments: active.assessments,
      results: active.results,
    }),
    [store.branding, active],
  )

  /**
   * Änderung am aktiven Athleten zurück in den Gesamtbestand schreiben,
   * zusammen mit einem Eintrag im Änderungsnachweis (§57).
   *
   * Der Nachweis hält fest, WANN WAS passiert ist — nicht, was vorher
   * drinstand. Ein Verlaufsspeicher mit allen alten Ständen wäre ein
   * zweiter Bestand mit denselben personenbezogenen Daten, den niemand
   * angefordert hat.
   */
  const commitAthlete = useCallback(
    (update: (current: AthleteData) => AthleteData, event?: Omit<ValidatedAudit, 'id' | 'at'>) => {
      const entry: ValidatedAudit | null = event
        ? { ...event, id: newId(), at: new Date().toISOString() }
        : null
      const source = storeRef.current
      const activeId = source.athletes.some((a) => a.id === source.activeAthleteId)
        ? source.activeAthleteId
        : source.athletes[0].id
      const next = update(viewOf(source))

      commitStore({
        ...source,
        branding: next.branding,
        athletes: source.athletes.map((athlete) =>
          athlete.id === activeId
            ? {
                ...athlete,
                profile: next.profile,
                biometrics: next.biometrics,
                assessments: next.assessments,
                results: next.results,
                audit: entry ? [entry, ...athlete.audit].slice(0, AUDIT_LIMIT) : athlete.audit,
              }
            : athlete,
        ),
      })
    },
    [commitStore],
  )

  const recordResult = useCallback<AppDataValue['recordResult']>(
    ({ testSlug, performedAt, values, assessmentId = null, attempts = [], attemptSelection = null, measurementContext, protocol, notes }) => {
      const test = getTest(testSlug)
      if (!test) return null

      const context = {
        bodyWeightKg: bodyWeightAt(data, performedAt),
        ageYears: ageFromBirthDate(data.profile.birthDate),
        sex: data.profile.sex,
      }
      const metrics = deriveMetrics(test, values, context)
      const result: StoredResult = {
        id: newId(),
        testSlug,
        performedAt,
        values,
        metrics,
        score: primaryValue(test, values, metrics),
        bodyWeightKg: context.bodyWeightKg,
        ageYears: context.ageYears,
        sex: context.sex,
        assessmentId,
        attempts,
        attemptSelection,
        context: { ...EMPTY_CONTEXT, ...measurementContext },
        protocol: { ...EMPTY_PROTOCOL, ...protocol },
        notes,
        // Ein Beleg kommt nach dem Eintragen dazu, nicht währenddessen: die
        // Zahl ist der Zweck, das Bild ist die Absicherung.
        photo: null,
        deriveVersion: DERIVE_VERSION,
        createdAt: new Date().toISOString(),
      }
      commitAthlete((current) => upsertResult(current, result), {
        action: 'created',
        entity: 'result',
        entityId: result.id,
        label: test.name.de,
      })
      return result
    },
    [commitAthlete, data],
  )


  /**
   * Schwerpunkte schreiben.
   *
   * Eigener Weg statt `commitAthlete`, weil Schwerpunkte nicht Teil der
   * Athletensicht sind: die Auswertungen rechnen mit Messwerten, und ein
   * Trainersatz darf in keine Rechnung geraten. Der Nachweis hält fest, DASS
   * etwas geändert wurde, nicht was drinstand (§57).
   */
  const commitFocuses = useCallback(
    (
      update: (current: StoredFocus[]) => StoredFocus[],
      event: { action: ValidatedAudit['action']; id: string },
    ) => {
      const source = storeRef.current
      const activeId = source.athletes.some((a) => a.id === source.activeAthleteId)
        ? source.activeAthleteId
        : source.athletes[0].id
      const entry: ValidatedAudit = {
        id: newId(),
        at: new Date().toISOString(),
        action: event.action,
        entity: 'focus',
        entityId: event.id,
        label: '',
      }
      commitStore({
        ...source,
        athletes: source.athletes.map((athlete) =>
          athlete.id === activeId
            ? {
                ...athlete,
                focuses: update(athlete.focuses).slice(0, FOCUS_HARD_LIMIT),
                audit: [entry, ...athlete.audit].slice(0, AUDIT_LIMIT),
              }
            : athlete,
        ),
      })
    },
    [commitStore],
  )

  const updateRoutines = useCallback((update: (athlete: StoredAthlete) => Pick<StoredAthlete, 'routines' | 'routineVersions'> | null) => {
    const current = storeRef.current
    const athlete = current.athletes.find((a) => a.id === current.activeAthleteId)
    if (!athlete) return false
    const changed = update(athlete)
    if (!changed) return false
    if (changed === athlete) return true
    return commitStore({
      ...current,
      athletes: current.athletes.map((a) => a === athlete ? { ...a, ...changed } : a),
    }, true)
  }, [commitStore])

  const value = useMemo<AppDataValue>(
    () => ({
      mode,
      data,
      role: store.role,
      setRole: (role) => commitStore({ ...store, role }),
      athletes: store.athletes,
      activeAthleteId: active.id,
      switchAthlete: (id) => {
        if (store.athletes.some((a) => a.id === id)) {
          commitStore({ ...store, activeAthleteId: id })
        }
      },
      addAthlete: (name, options) => {
        const activate = options?.activate ?? true
        // Der jeweils letzte geschriebene Stand, nicht der zuletzt
        // gerenderte: zwei Athleten kurz hintereinander angelegt, und der
        // erste wäre sonst wieder weg.
        const source = storeRef.current
        const base = emptyAthlete(newId())
        // Ein vom Trainer angelegter Kunde gilt als eingerichtet: seine
        // Angaben kommen aus dem Profil, nicht aus dem Einstieg.
        const athlete = {
          ...base,
          name: name.trim().slice(0, 120),
          profile: { ...base.profile, onboardingCompletedAt: new Date().toISOString() },
        }
        // Ein neu angelegter Athlet wird sofort der aktive: alles andere wäre
        // ein zusätzlicher Klick für den einzigen sinnvollen nächsten Schritt.
        commitStore({
          ...source,
          athletes: [...source.athletes, athlete],
          activeAthleteId: activate ? athlete.id : source.activeAthleteId,
        })
        return athlete.id
      },
      renameAthlete: (id, name) =>
        commitStore({
          ...store,
          athletes: store.athletes.map((a) =>
            a.id === id ? { ...a, name: name.slice(0, 120) } : a,
          ),
        }),
      observations:
        store.athletes.find((a) => a.id === store.activeAthleteId)?.observations ?? [],
      addObservation: (entry) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId
              ? {
                  ...a,
                  observations: [
                    ...a.observations,
                    { id: newId(), createdAt: new Date().toISOString(), ...entry },
                  ],
                }
              : a,
          ),
        })
      },
      diary: store.athletes.find((a) => a.id === store.activeAthleteId)?.diary ?? [],
      saveDiaryEntry: (day, patch) => {
        const current = storeRef.current
        const now = new Date().toISOString()
        commitSeriesEdit({
          ...current,
          athletes: current.athletes.map((a) => {
            if (a.id !== current.activeAthleteId) return a
            const existing = a.diary.find((e) => e.day === day)
            const merged: StoredDiaryEntry = existing
              ? { ...existing, ...patch, updatedAt: now }
              : {
                  id: newId(),
                  day,
                  weightKg: null,
                  sleepHours: null,
                  sleepQuality: null,
                  energy: null,
                  stress: null,
                  soreness: null,
                  steps: null,
                  adherence: null,
                  sessions: [],
                  note: '',
                  ...patch,
                  createdAt: now,
                  updatedAt: now,
                }
            const rest = a.diary.filter((e) => e.day !== day)
            const removed = existing?.sessions.filter((entry) => !merged.sessions.some((session) => session.id === entry.id)) ?? []
            const routineHistory = removed.length ? a.routineHistory.filter((entry) => !removed.some((session) => session.id === entry.diarySessionId)) : a.routineHistory
            return { ...a, routineHistory, diary: isEmptyEntry(merged) ? rest : [...rest, merged] }
          }),
        })
      },
      diaryFields: store.athletes.find((a) => a.id === store.activeAthleteId)?.diaryFields ?? [],
      setDiaryFields: (fields) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId ? { ...a, diaryFields: fields } : a,
          ),
        })
      },
      benchmarks: store.athletes.find((a) => a.id === store.activeAthleteId)?.benchmarks ?? [],
      saveBenchmark: (value, expected) => {
        const current = storeRef.current
        const athlete = current.athletes.find((entry) => entry.id === current.activeAthleteId)
        const parsed = workoutBenchmarkSchema.safeParse(value)
        if (!athlete || !parsed.success) return false
        const previous = athlete.benchmarks.find((entry) => entry.id === value.id) ?? null
        if (previous !== expected || (previous == null && athlete.benchmarks.length >= 24)) return false
        if (parsed.data.attempts.some((attempt) => attempt.workoutId &&
          !previous?.attempts.some((old) => old.id === attempt.id && old.workoutId === attempt.workoutId) &&
          !athlete.workouts.some((workout) => workout.id === attempt.workoutId))) return false
        if (parsed.data.attempts.some((attempt) => attempt.routineResultId &&
          !previous?.attempts.some((old) => old.id === attempt.id && old.routineResultId === attempt.routineResultId) &&
          !athlete.routineHistory.some((routine) => routine.id === attempt.routineResultId))) return false
        const benchmarks = previous == null ? [...athlete.benchmarks, parsed.data] :
          athlete.benchmarks.map((entry) => entry.id === value.id ? parsed.data : entry)
        return commitStore({ ...current, athletes: current.athletes.map((entry) =>
          entry.id === athlete.id ? { ...entry, benchmarks } : entry) }, true)
      },
      deleteBenchmark: (expected) => {
        const current = storeRef.current
        const athlete = current.athletes.find((entry) => entry.id === current.activeAthleteId)
        if (!athlete?.benchmarks.includes(expected)) return false
        return commitStore({ ...current, athletes: current.athletes.map((entry) =>
          entry.id === athlete.id ? { ...entry, benchmarks: entry.benchmarks.filter((item) => item.id !== expected.id) } : entry) }, true)
      },
      competitionLab: store.athletes.find((a) => a.id === store.activeAthleteId)?.competitionLab ?? null,
      saveCompetitionLab: (value, expected) => {
        const current = storeRef.current
        const athlete = current.athletes.find((entry) => entry.id === current.activeAthleteId)
        const parsed = competitionLabSchema.safeParse(value)
        if (!athlete || athlete.competitionLab !== expected || !parsed.success) return false
        return commitStore({ ...current, athletes: current.athletes.map((entry) =>
          entry.id === athlete.id ? { ...entry, competitionLab: parsed.data } : entry) }, true)
      },
      trainingContext: store.athletes.find((a) => a.id === store.activeAthleteId)?.trainingContext ?? null,
      saveTrainingContext: (patch) => {
        const current = storeRef.current
        const athlete = current.athletes.find((entry) => entry.id === current.activeAthleteId)
        const parsed = trainingContextSchema.safeParse({ ...(athlete?.trainingContext ?? EMPTY_TRAINING_CONTEXT), ...patch })
        if (!athlete || !parsed.success) return false
        return commitStore({ ...current, athletes: current.athletes.map((entry) =>
          entry.id === athlete.id ? { ...entry, trainingContext: parsed.data } : entry) }, true)
      },
      workouts: store.athletes.find((a) => a.id === store.activeAthleteId)?.workouts ?? [],
      activities: store.athletes.find((a) => a.id === store.activeAthleteId)?.activities ?? [],
      shareCheckins: store.athletes.find((a) => a.id === store.activeAthleteId)?.shareCheckins ?? false,
      setShareCheckins: (on) => {
        const current = storeRef.current
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, shareCheckins: on } : a)) })
      },
      importActivities: (list) => {
        const current = storeRef.current
        const active = current.athletes.find((a) => a.id === current.activeAthleteId)
        const have = new Set((active?.activities ?? []).map((a) => a.id))
        const fresh = list.filter((a) => !have.has(a.id))
        if (fresh.length === 0) return 0
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId ? { ...a, activities: [...a.activities, ...fresh].sort((x, y) => x.startedAt.localeCompare(y.startedAt)) } : a,
          ),
        })
        return fresh.length
      },
      importWorkouts: (list) => {
        const current = storeRef.current
        const active = current.athletes.find((a) => a.id === current.activeAthleteId)
        const have = new Set((active?.workouts ?? []).map((w) => w.id))
        const now = new Date().toISOString()
        // Ohne Dauer und RPE entsteht keine Tagebuch-Einheit: die Last käme sonst aus einer Schätzung.
        const fresh: StoredWorkout[] = list.filter((w) => !have.has(w.id)).map((w) => ({ ...w, diarySessionId: null, createdAt: now, updatedAt: now }))
        if (fresh.length === 0) return 0
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, workouts: [...a.workouts, ...fresh] } : a)) })
        return fresh.length
      },
      clearActivities: () => {
        const current = storeRef.current
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, activities: [] } : a)) })
      },
      saveWorkout: (workout, opts) => {
        const current = storeRef.current
        const now = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => {
            if (a.id !== current.activeAthleteId) return a
            const previous = a.workouts.find((w) => w.id === workout.id) ?? null
            const remaining = a.workouts.filter((w) => w.id !== workout.id)
            // Bei Player-Einheiten liegen Dauer und RPE im verknüpften
            // Tagebucheintrag. Eine reine Satzkorrektur erhält diese Einheit.
            if (previous?.diarySessionId && previous.durationMin == null && previous.rpe == null
              && workout.day === previous.day && workout.durationMin == null && workout.rpe == null
              && opts?.rpeNotRecorded !== true) {
              const saved = { ...workout, diarySessionId: previous.diarySessionId, updatedAt: now }
              return { ...a, workouts: [...remaining, saved] }
            }
            const sessionId = workout.diarySessionId ?? previous?.diarySessionId ?? newId()
            // RPE ausdrücklich «nicht erfasst»: beim Sichern einer vergessenen
            // Einheit, und weiter, solange sie ohne RPE gespeichert wird.
            const previousUnrated = !!previous?.diarySessionId && a.diary.some((e) => e.sessions.some((s) => s.id === previous.diarySessionId && s.rpeNotRecorded))
            const unrated = workout.rpe == null && (opts?.rpeNotRecorded === true || previousUnrated)
            const wantsSession = workout.durationMin != null && (workout.rpe != null || unrated)
            // Die alte Tagebuch-Einheit weicht — auch wenn der Tag gewechselt hat.
            let diary = a.diary.map((e) => ({ ...e, sessions: e.sessions.filter((s) => s.id !== sessionId) }))
            if (wantsSession) {
              const existing = diary.find((e) => e.day === workout.day)
              const session: StoredDiarySession =
                workout.rpe != null
                  ? { id: sessionId, kind: 'strength', durationMin: workout.durationMin!, rpe: workout.rpe, note: workout.title.slice(0, 200) }
                  : { id: sessionId, kind: 'strength', durationMin: workout.durationMin!, rpe: null, rpeNotRecorded: true, note: workout.title.slice(0, 200) }
              diary = existing
                ? diary.map((e) => (e.day === workout.day ? { ...e, sessions: [...e.sessions, session], updatedAt: now } : e))
                : [...diary, { id: newId(), day: workout.day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [session], note: '', createdAt: now, updatedAt: now }]
            }
            diary = diary.filter((e) => !isEmptyEntry(e))
            const saved: StoredWorkout = { ...workout, diarySessionId: wantsSession ? sessionId : null, updatedAt: now }
            return { ...a, diary, workouts: [...remaining, saved] }
          }),
        })
      },
      trainingBlocks: store.athletes.find((a) => a.id === store.activeAthleteId)?.trainingBlocks ?? [],
      planTemplates: store.athletes.find((a) => a.id === store.activeAthleteId)?.planTemplates ?? [],
      customExercises: store.athletes.find((a) => a.id === store.activeAthleteId)?.customExercises ?? [],
      saveCustomExercises: (list) => {
        const current = storeRef.current
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, customExercises: list.slice(0, 50) } : a)) })
      },
      savePlanTemplates: (list) => {
        const current = storeRef.current
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, planTemplates: list.slice(0, 20) } : a)) })
      },
      saveTrainingBlock: (block) => {
        const current = storeRef.current
        const now = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, trainingBlocks: [...a.trainingBlocks.filter((b) => b.id !== block.id), { ...block, updatedAt: now }] } : a)),
        })
      },
      activateTrainingBlock: (block, athleteId, expected) => {
        const current = storeRef.current
        const athlete = current.athletes.find((entry) => entry.id === athleteId)
        if (!athlete || current.activeAthleteId !== athleteId || block.status !== 'active') return false
        const active = athlete.trainingBlocks.filter((entry) => entry.status === 'active')
        if (active.length > 1 || (active[0] ?? null) !== expected || athlete.trainingBlocks.some((entry) => entry.id === block.id)) return false
        const now = new Date().toISOString()
        const trainingBlocks = [
          ...athlete.trainingBlocks.map((entry) => entry === expected ? { ...entry, status: 'closed' as const, updatedAt: now } : entry),
          { ...block, updatedAt: now },
        ]
        return commitStore({ ...current, athletes: current.athletes.map((entry) =>
          entry === athlete ? { ...entry, trainingBlocks } : entry) }, true)
      },
      deleteTrainingBlock: (id) => {
        const current = storeRef.current
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, trainingBlocks: a.trainingBlocks.filter((b) => b.id !== id) } : a)) })
      },
      completePlannedSession: ({ blockId, sessionId, day, durationMin, rpe, kind, hr, feedback, pain, planDay, sets, swaps, title, substitutions, result }) => {
        const current = storeRef.current
        const athlete = current.athletes.find((a) => a.id === current.activeAthleteId)
        const block = athlete?.trainingBlocks.find((entry) => entry.id === blockId)
        if (!block || block.status !== 'active') return false
        const planned = planDay ?? day
        if (!findOpenOccurrence(block, sessionId, planned)) return false
        if (block.completions.some((c) => c.sessionId === sessionId && (c.planDay ?? c.day) === planned)) return false
        const now = new Date().toISOString()
        return commitStore({
          ...current,
          athletes: current.athletes.map((a) => {
            if (a !== athlete) return a
            const diarySessionId = newId()
            const session = { id: diarySessionId, kind, durationMin, rpe, note: `plan:${sessionId}`.slice(0, 200) }
            const existing = a.diary.find((e) => e.day === day)
            const diary = existing
              ? a.diary.map((e) => (e.day === day ? { ...e, sessions: [...e.sessions, session], updatedAt: now } : e))
              : [...a.diary, { id: newId(), day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [session], note: '', createdAt: now, updatedAt: now }]
            const completion = { sessionId, day, durationMin, rpe, diarySessionId, avgHr: hr?.avg ?? null, maxHr: hr?.max ?? null, feedback: feedback ?? null, pain: pain ?? false, planDay: planned === day ? null : planned, sets: (sets ?? []).slice(0, 160), swaps: (swaps ?? []).slice(0, 12), ...completionResultFields(result) }
            // Sätze mit Wiederholungen auch ins Trainingslog (Verlauf, e1RM); die Last bleibt beim Tagebuch.
            const workout = workoutFromSets(completion.sets, { id: newId(), day, title: title ?? '', diarySessionId, now, newId, legacyOf: (id) => REGISTRY_TO_LEGACY[id] })
            // Ersatz «auch künftig»: in den folgenden Einheiten tauschen, als neue Planversion (rücknehmbar).
            const withSubs = (b: StoredTrainingBlock) => (substitutions ?? []).reduce((acc, sub) => applySubstitution(acc, sub, { id: newId(), now, today: day }), b)
            return { ...a, diary, workouts: workout ? [...a.workouts, workout] : a.workouts, trainingBlocks: a.trainingBlocks.map((b) => (b.id === blockId ? withSubs({ ...b, completions: [...b.completions, completion], updatedAt: now }) : b)) }
          }),
        }, true)
      },
      routines: store.athletes.find((a) => a.id === store.activeAthleteId)?.routines ?? [],
      routineVersions: store.athletes.find((a) => a.id === store.activeAthleteId)?.routineVersions ?? [],
      routineHistory: store.athletes.find((a) => a.id === store.activeAthleteId)?.routineHistory ?? [],
      saveRoutine: (routine) => updateRoutines((athlete) => {
        const parsed = routineTemplateSchema.safeParse(routine)
        if (!parsed.success) return null
        const remaining = athlete.routines.filter((entry) => entry.id !== routine.id)
        if (remaining.length >= 40) return null
        const latest = latestRoutineVersion(athlete.routineVersions, routine.id)
        const routines = [...remaining, parsed.data]
        if (latest && sameRoutineDraft(latest, parsed.data)) {
          const head = athlete.routines.find((entry) => entry.id === routine.id)
          return head && sameRoutineDraft(head, parsed.data) ? athlete : { routines, routineVersions: athlete.routineVersions }
        }
        const revision = routineVersionSchema.safeParse({
          ...parsed.data, id: newId(), routineId: routine.id, ordinal: (latest?.ordinal ?? 0) + 1, createdAt: new Date().toISOString(),
        })
        return revision.success ? { routines, routineVersions: [...athlete.routineVersions, revision.data] } : null
      }),
      removeRoutine: (id) => updateRoutines((athlete) => ({
        routines: athlete.routines.filter((entry) => entry.id !== id), routineVersions: athlete.routineVersions,
      })),
      externalTraining: active.externalTraining,
      saveExternalTraining: (entry, expected) => {
        const current = storeRef.current
        const athlete = current.athletes.find((a) => a.id === current.activeAthleteId)
        const parsed = externalTrainingSchema.safeParse(entry)
        if (!athlete || !parsed.success || (athlete.externalTraining.find((old) => old.id === entry.id) ?? null) !== expected) return false
        const externalTraining = [...athlete.externalTraining.filter((old) => old !== expected), parsed.data]
        if (externalTraining.length > MAX_EXTERNAL_TRAINING) return false
        return commitStore({ ...current, athletes: current.athletes.map((a) => a === athlete ? { ...a, externalTraining } : a) }, true)
      },
      removeExternalTraining: (entry) => {
        const current = storeRef.current
        const athlete = current.athletes.find((a) => a.id === current.activeAthleteId)
        if (!athlete?.externalTraining.includes(entry)) return false
        const externalTraining = athlete.externalTraining.filter((old) => old !== entry)
        return commitStore({ ...current, athletes: current.athletes.map((a) => a === athlete ? { ...a, externalTraining } : a) }, true)
      },
      correctSessionRpe: (diarySessionId, rpe) => {
        const current = storeRef.current
        const athlete = current.athletes.find((a) => a.id === current.activeAthleteId)
        if (!athlete || !Number.isInteger(rpe) || rpe < 1 || rpe > 10) return false
        const existing = athlete.diary.find((entry) => entry.sessions.some((session) => session.id === diarySessionId))
        if (!existing) return false
        const now = new Date().toISOString()
        const diary = athlete.diary.map((entry) => entry === existing ? {
          ...entry, updatedAt: now,
          sessions: entry.sessions.map((session) => session.id === diarySessionId ? { ...session, rpe, rpeNotRecorded: undefined } : session),
        } : entry)
        const routineHistory = athlete.routineHistory.map((entry) => entry.diarySessionId === diarySessionId ? { ...entry, rpe } : entry)
        // Manuell erfasste und vergessene Einheiten tragen ihre Dauer auch im Trainingslog.
        const workouts = athlete.workouts.map((entry) => entry.diarySessionId === diarySessionId && entry.durationMin != null ? { ...entry, rpe, updatedAt: now } : entry)
        const trainingBlocks = athlete.trainingBlocks.map((block) => block.completions.some((entry) => entry.diarySessionId === diarySessionId) ? {
          ...block, updatedAt: now,
          completions: block.completions.map((entry) => entry.diarySessionId === diarySessionId ? { ...entry, rpe } : entry),
        } : block)
        return commitStore({ ...current, athletes: current.athletes.map((a) => a === athlete ? { ...a, diary, routineHistory, trainingBlocks, workouts } : a) }, true)
      },
      logFreeSession: ({ day, title, durationMin, rpe, kind, sets, result, note, athleteId, routineResult }) => {
        const current = storeRef.current
        const athlete = current.athletes.find((a) => a.id === current.activeAthleteId)
        if (!athlete || (athleteId && athleteId !== athlete.id)) return false
        if (routineResult && athlete.routineHistory.some((entry) => entry.id === routineResult.id)) return true
        const template = routineResult?.template
        if (template && !athlete.routineVersions.some((version) => version.routineId === template.routineId && version.id === template.routineVersionId)) return false
        const diarySessionId = newId()
        const recorded = routineResult ? routineResultSchema.safeParse({ ...routineResult, diarySessionId, day, title, durationMin, rpe }) : null
        if (recorded && !recorded.success) return false
        const now = new Date().toISOString()
        const session = { id: diarySessionId, kind, durationMin, rpe, note: `frei:${title}${note?.trim() ? ` · ${note.trim()}` : ''}`.slice(0, 200), ...(result ?? {}) }
        const existing = athlete.diary.find((e) => e.day === day)
        const diary = existing
          ? athlete.diary.map((e) => e.day === day ? { ...e, sessions: [...e.sessions, session], updatedAt: now } : e)
          : [...athlete.diary, { id: newId(), day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [session], note: '', createdAt: now, updatedAt: now }]
        const workout = workoutFromSets(sets ?? [], { id: newId(), day, title, diarySessionId, now, newId, legacyOf: (id) => REGISTRY_TO_LEGACY[id] })
        return commitStore({
          ...current,
          athletes: current.athletes.map((a) => a === athlete ? {
            ...a,
            diary,
            workouts: workout ? [...a.workouts, workout] : a.workouts,
            routineHistory: recorded?.success ? [...a.routineHistory, recorded.data] : a.routineHistory,
          } : a),
        }, true)
      },
      decisions: store.athletes.find((a) => a.id === store.activeAthleteId)?.decisions ?? [],
      saveDecision: (decision) => {
        const current = storeRef.current
        const now = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId
              ? { ...a, decisions: [...a.decisions.filter((d) => d.id !== decision.id), { ...decision, updatedAt: now }] }
              : a,
          ),
        })
      },
      cockpit: store.athletes.find((a) => a.id === store.activeAthleteId)?.cockpit ?? { sleepDropPct: 15, energyDropPct: 15, stressRisePct: 25, weightChangePctWeek: 1, adherenceBelow: 4, minCompletenessPct: 70 },
      saveCockpit: (patch) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, cockpit: { ...a.cockpit, ...patch } } : a)),
        })
      },
      motionEntries: store.athletes.find((a) => a.id === store.activeAthleteId)?.motionEntries ?? [],
      saveMotionEntry: (entry) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId
              ? { ...a, motionEntries: [entry, ...(a.motionEntries ?? []).filter((m) => m.id !== entry.id)].sort((x, y) => (x.measuredAt < y.measuredAt ? 1 : -1)).slice(0, 200) }
              : a,
          ),
        })
      },
      deleteMotionEntry: (id) => {
        const current = storeRef.current
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, motionEntries: (a.motionEntries ?? []).filter((m) => m.id !== id) } : a)) })
      },
      coachMaxAge: cleanMaxAgeSettings(store.athletes.find((a) => a.id === store.activeAthleteId)?.coachMaxAge ?? null),
      saveCoachMaxAge: (settings) => {
        const current = storeRef.current
        const clean = cleanMaxAgeSettings(settings)
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, coachMaxAge: clean } : a)) })
      },
      saveOwnBounds: (blockId, bounds) => {
        const current = storeRef.current
        const now = new Date().toISOString()
        const clean = cleanBounds(bounds)
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId
              ? { ...a, trainingBlocks: a.trainingBlocks.map((b) => (b.id === blockId ? { ...b, ownBounds: clean, updatedAt: now } : b)) }
              : a,
          ),
        })
      },
      insightState: store.athletes.find((a) => a.id === store.activeAthleteId)?.insightState ?? [],
      updateInsightState: (fn) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, insightState: fn(a.insightState ?? []) } : a)),
        })
      },
      meals: store.athletes.find((a) => a.id === store.activeAthleteId)?.meals ?? [],
      saveMeal: (meal) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, meals: [...a.meals.filter((m) => m.id !== meal.id), meal] } : a)),
        })
      },
      deleteMeal: (id) => {
        const current = storeRef.current
        commitSeriesEdit({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, meals: a.meals.filter((m) => m.id !== id) } : a)),
        })
      },
      nutrition: store.athletes.find((a) => a.id === store.activeAthleteId)?.nutrition ?? { pal: 1.55, weightRateBand: null },
      health: store.athletes.find((a) => a.id === store.activeAthleteId)?.health ?? { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null },
      updateHealth: (fn) => {
        const current = storeRef.current
        // Der Zeitstempel wird HIER gesetzt, an der einen Stelle, durch die
        // jede Aenderung laeuft: der verschluesselte Abgleich braucht ihn fuer
        // Einwilligungen und Einstellungen, die selbst keinen tragen.
        const at = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, health: { ...fn(a.health), updatedAt: at } } : a)),
        })
      },
      peakWeeks: store.athletes.find((a) => a.id === store.activeAthleteId)?.peakWeeks ?? [],
      savePeakWeek: (week) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId ? { ...a, peakWeeks: [...a.peakWeeks.filter((w) => w.id !== week.id), week] } : a,
          ),
        })
      },
      mergeHealthRecords: (athleteId, incoming) => {
        const current = storeRef.current
        let total = 0
        const athletes = current.athletes.map((a) => {
          if (a.id !== athleteId) return a
          const { athlete, changed } = mergeHealth(a, incoming)
          total += changed
          return athlete
        })
        // Nur schreiben, wenn wirklich etwas anders ist: sonst entstuende bei
        // jedem Abgleich ein neuer Stand ohne Aenderung.
        if (total > 0) commitStore({ ...current, athletes })
        return total
      },
      deletePeakWeek: (id) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, peakWeeks: a.peakWeeks.filter((w) => w.id !== id) } : a)),
        })
      },
      saveNutrition: (patch) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, nutrition: { ...a.nutrition, ...patch } } : a)),
        })
      },
      deleteWorkout: (id) => {
        const current = storeRef.current
        const now = new Date().toISOString()
        commitSeriesEdit({
          ...current,
          athletes: current.athletes.map((a) => {
            if (a.id !== current.activeAthleteId) return a
            const gone = a.workouts.find((w) => w.id === id)
            const diary = gone?.diarySessionId
              ? a.diary
                  .map((e) => e.sessions.some((s) => s.id === gone.diarySessionId)
                    ? { ...e, sessions: e.sessions.filter((s) => s.id !== gone.diarySessionId), updatedAt: now }
                    : e)
                  .filter((e) => !isEmptyEntry(e))
              : a.diary
            return { ...a, diary, workouts: a.workouts.filter((w) => w.id !== id),
              routineHistory: gone?.diarySessionId ? a.routineHistory.filter((entry) => entry.diarySessionId !== gone.diarySessionId) : a.routineHistory,
            }
          }),
        })
      },
      deleteObservation: (id) => {
        const current = storeRef.current
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId
              ? { ...a, observations: a.observations.filter((o) => o.id !== id) }
              : a,
          ),
        })
      },
      setConsent: (id, consent) =>
        commitStore({
          ...storeRef.current,
          athletes: storeRef.current.athletes.map((a) => (a.id === id ? { ...a, consent } : a)),
        }),
      archiveAthlete: (id, archived) => {
        const remaining = store.athletes.filter((a) => a.id !== id && !a.archived)
        commitStore({
          ...store,
          athletes: store.athletes.map((a) => (a.id === id ? { ...a, archived } : a)),
          // Wer den aktiven Athleten archiviert, soll nicht auf einem
          // ausgeblendeten Bestand stehen bleiben.
          activeAthleteId:
            archived && id === active.id && remaining.length > 0
              ? remaining[0].id
              : store.activeAthleteId,
        })
      },
      deleteAthlete: (id) => {
        // Der letzte Athlet lässt sich nicht löschen — ein Bestand ohne
        // Athleten ist nicht darstellbar. Zum Leeren gibt es "alles löschen".
        const current = storeRef.current
        const rest = current.athletes.filter((a) => a.id !== id)
        if (rest.length === 0 || rest.length === current.athletes.length) return
        if (mode !== 'demo' && !markAthleteDeleted(id)) {
          setStorageBlocked(true)
          return
        }
        commitStore({
          ...current,
          athletes: rest,
          activeAthleteId: id === current.activeAthleteId ? rest[0].id : current.activeAthleteId,
        }, true)
      },
      loadReport: initial.report,
      bodyWeightAt: (iso) => bodyWeightAt(data, iso),
      saveProfile: (patch) =>
        commitAthlete((current) => ({ ...current, profile: { ...current.profile, ...patch } })),
      saveBranding: (patch) => commitStore({ ...store, branding: { ...store.branding, ...patch } }),
      saveBiometric: (entry) =>
        commitAthlete((current) =>
          upsertBiometric(current, { ...entry, id: newId(), createdAt: new Date().toISOString() }),
        ),
      recordResult,
      /**
       * Ein Test, viele Athleten, EIN Schreibvorgang.
       *
       * Athletenweise über `recordResult` zu gehen ginge nicht: die Aktion
       * schreibt immer in den aktiven Athleten, und zwischen zwei Aufrufen
       * zieht der Zustand nicht nach — die Werte überschrieben einander.
       * Deshalb baut diese Aktion den gesamten Bestand in einem Zug.
       */
      recordForGroup: (testSlug, performedAt, values, conditions) => {
        const test = getTest(testSlug)
        const source = storeRef.current
        if (!test || source.role !== 'coach') return 0
        let written = 0
        const athletes = source.athletes.map((athlete) => {
          const input = Object.hasOwn(values, athlete.id) ? values[athlete.id] : undefined
          if (athlete.archived || !input || Object.keys(input).length === 0) return athlete
          const view = {
            branding: source.branding,
            profile: athlete.profile,
            biometrics: athlete.biometrics,
            assessments: athlete.assessments,
            results: athlete.results,
          }
          const context = {
            bodyWeightKg: bodyWeightAt(view, performedAt),
            ageYears: ageFromBirthDate(athlete.profile.birthDate),
            sex: athlete.profile.sex,
          }
          const metrics = deriveMetrics(test, input, context)
          const result: StoredResult = {
            id: newId(),
            testSlug,
            performedAt,
            values: input,
            metrics,
            score: primaryValue(test, input, metrics),
            bodyWeightKg: context.bodyWeightKg,
            ageYears: context.ageYears,
            sex: context.sex,
            assessmentId: null,
            attempts: [],
            attemptSelection: null,
            context: { ...EMPTY_CONTEXT, ...(conditions ?? {}) },
            protocol: EMPTY_PROTOCOL,
            notes: undefined,
            photo: null,
            createdAt: new Date().toISOString(),
          }
          written++
          const entry: ValidatedAudit = {
            id: newId(),
            at: new Date().toISOString(),
            action: 'created',
            entity: 'result',
            entityId: result.id,
            label: test.name.de,
          }
          return {
            ...athlete,
            results: [result, ...athlete.results].sort((a, b) =>
              b.performedAt.localeCompare(a.performedAt),
            ),
            audit: [entry, ...athlete.audit].slice(0, AUDIT_LIMIT),
          }
        })
        return written > 0 && commitStore({ ...source, athletes }, true) ? written : 0
      },
      recordKioskResult: (athleteId, testSlug, performedAt, res, conditions) => {
        const test = getTest(testSlug)
        const source = storeRef.current
        const athlete = source.athletes.find((a) => a.id === athleteId)
        if (!test || source.role !== 'coach' || !athlete || athlete.archived || res.attempts.length === 0) return false
        const view = {
          branding: source.branding,
          profile: athlete.profile,
          biometrics: athlete.biometrics,
          assessments: athlete.assessments,
          results: athlete.results,
        }
        const context = {
          bodyWeightKg: bodyWeightAt(view, performedAt),
          ageYears: ageFromBirthDate(athlete.profile.birthDate),
          sex: athlete.profile.sex,
        }
        const metrics = deriveMetrics(test, res.values, context)
        const result: StoredResult = {
          id: newId(),
          testSlug,
          performedAt,
          values: res.values,
          metrics,
          score: primaryValue(test, res.values, metrics),
          bodyWeightKg: context.bodyWeightKg,
          ageYears: context.ageYears,
          sex: context.sex,
          assessmentId: null,
          attempts: res.attempts,
          attemptSelection: 'best',
          context: { ...EMPTY_CONTEXT, ...(conditions ?? {}) },
          protocol: { ...EMPTY_PROTOCOL, invalidAttempts: res.invalidIndexes.map((index) => ({ index, reason: '' })) },
          notes: undefined,
          photo: null,
          createdAt: new Date().toISOString(),
        }
        const entry: ValidatedAudit = {
          id: newId(),
          at: new Date().toISOString(),
          action: 'created',
          entity: 'result',
          entityId: result.id,
          label: test.name.de,
        }
        return commitStore({
          ...source,
          athletes: source.athletes.map((a) =>
            a.id === athleteId
              ? { ...a, results: [result, ...a.results].sort((x, y) => y.performedAt.localeCompare(x.performedAt)), audit: [entry, ...a.audit].slice(0, AUDIT_LIMIT) }
              : a,
          ),
        }, true)
      },
      setResultPhoto: (id, dataUrl) => {
        const target = data.results.find((r) => r.id === id)
        if (!target) return
        commitAthlete(
          (current) => ({
            ...current,
            results: current.results.map((r) =>
              r.id === id
                ? { ...r, photo: dataUrl ? { dataUrl, addedAt: new Date().toISOString() } : null }
                : r,
            ),
          }),
          {
            action: 'edited',
            entity: 'result',
            entityId: id,
            label: getTest(target.testSlug)?.name.de ?? target.testSlug,
          },
        )
      },
      editResult: (id, patch) => {
        const previous = data.results.find((r) => r.id === id)
        if (!previous) return null
        const test = getTest(previous.testSlug)
        if (!test) return null

        const performedAt = patch.performedAt ?? previous.performedAt
        const values = patch.values ?? previous.values
        const context = {
          bodyWeightKg: bodyWeightAt(data, performedAt),
          ageYears: ageFromBirthDate(data.profile.birthDate),
          sex: data.profile.sex,
        }
        const metrics = deriveMetrics(test, values, context)
        const next: StoredResult = {
          ...previous,
          performedAt,
          values,
          metrics,
          score: primaryValue(test, values, metrics),
          bodyWeightKg: context.bodyWeightKg,
          ageYears: context.ageYears,
          sex: context.sex,
          context: { ...previous.context, ...patch.measurementContext },
          protocol: { ...previous.protocol, ...patch.protocol },
          notes: patch.notes ?? previous.notes,
        }

        commitAthlete((current) => upsertResult(current, next), {
          action: 'edited',
          entity: 'result',
          entityId: id,
          label: test.name.de,
        })
        return next
      },
      deleteResult: (id) => {
        const removed = data.results.find((r) => r.id === id)
        commitAthlete((current) => removeResult(current, id), {
          action: 'deleted',
          entity: 'result',
          entityId: id,
          label: removed ? (getTest(removed.testSlug)?.name.de ?? removed.testSlug) : '',
        })
      },
      testDays: store.testDays,
      saveTestDay: (day) => {
        const current = storeRef.current
        const exists = current.testDays.some((d) => d.id === day.id)
        commitStore({
          ...current,
          testDays: exists
            ? current.testDays.map((d) => (d.id === day.id ? day : d))
            : [...current.testDays, day],
        })
      },
      deleteTestDay: (id) => {
        const current = storeRef.current
        // Nur die Planung verschwindet. Die Messwerte des Tages liegen bei den
        // Athleten und bleiben — ein gelöschter Plan darf keine Daten mitnehmen.
        commitStore({ ...current, testDays: current.testDays.filter((d) => d.id !== id) })
      },
      exportAthleteJson: (athleteId) => exportAthlete(storeRef.current, athleteId),
      importAthleteJson: (json) => {
        const outcome = importAthlete(json, storeRef.current)
        if (outcome.ok && outcome.data) commitStore(outcome.data)
        return outcome
      },
      saveAssessment: (assessment) =>
        commitAthlete((current) => upsertAssessment(current, assessment), {
          action: data.assessments.some((a) => a.id === assessment.id) ? 'edited' : 'created',
          entity: 'assessment',
          entityId: assessment.id,
          label: assessment.title ?? assessment.performedOn,
        }),
      deleteAssessment: (id) =>
        commitAthlete((current) => removeAssessment(current, id), {
          action: 'deleted',
          entity: 'assessment',
          entityId: id,
          label: data.assessments.find((a) => a.id === id)?.title ?? '',
        }),
      resetAll: () => {
        clearData()
        void clearBackup()
        const fresh = emptyData()
        storeRef.current = fresh
        setStore(fresh)
        setStorageBlocked(false)
      },
      loadDemo: () => commitStore(buildDemoData()),
      store,
      mergeAthletes: (incoming) => {
        const current = storeRef.current
        const kept = current.athletes.filter((a) => !isBlankPlaceholder(a))
        const known = new Set(kept.map((a) => a.id))
        const fresh = incoming.filter((a) => a && !known.has(a.id))
        if (fresh.length === 0) return true
        // Ein leerer Platzhalter (frischer Bestand) weicht, sobald echte
        // Athleten kommen — sonst stünde neben dem Teambestand ein namenloser.
        const athletes = [...kept, ...fresh]
        const activeAthleteId = athletes.some((a) => a.id === current.activeAthleteId) ? current.activeAthleteId : athletes[0].id
        return commitStore({ ...current, athletes, activeAthleteId }, true)
      },
      dropAthletes: (ids) => {
        const current = storeRef.current
        const gone = new Set(ids)
        const rest = current.athletes.filter((a) => !gone.has(a.id))
        if (rest.length === current.athletes.length) return true
        // Ein Bestand ohne Athleten ist nicht darstellbar: dann ein leerer.
        const athletes = rest.length > 0 ? rest : [emptyAthlete()]
        const activeAthleteId = athletes.some((a) => a.id === current.activeAthleteId) ? current.activeAthleteId : athletes[0].id
        return commitStore({ ...current, athletes, activeAthleteId }, true)
      },
      replacePool: () => {
        // Der Bestand eines anderen Kontos verlässt dieses Gerät — Rolle,
        // Branding und Exportdatum bleiben, sie gehören dem Gerät.
        const current = storeRef.current
        const fresh = { ...emptyData(), role: current.role, branding: current.branding, lastExportAt: current.lastExportAt }
        return commitStore(fresh, true) ? fresh : null
      },
      mergeSeriesRows: (rows) => {
        const current = storeRef.current
        let changed = 0
        const athletes = current.athletes.map((a) => {
          const r = mergeSeries(a, rows)
          changed += r.changed
          return r.athlete
        })
        if (changed > 0 && !commitStore({ ...current, athletes }, true)) return -1
        return changed
      },
      focuses: active.focuses,
      saveFocus: (focus) =>
        commitFocuses(
          (current) =>
            current.some((f) => f.id === focus.id)
              ? current.map((f) => (f.id === focus.id ? focus : f))
              : [...current, focus],
          { action: active.focuses.some((f) => f.id === focus.id) ? 'edited' : 'created', id: focus.id },
        ),
      closeFocus: (id, closed) =>
        commitFocuses(
          (list) =>
            list.map((f) =>
              f.id === id ? { ...f, closedAt: closed ? new Date().toISOString() : null } : f,
            ),
          { action: 'edited', id },
        ),
      deleteFocus: (id) =>
        commitFocuses((list) => list.filter((f) => f.id !== id), { action: 'deleted', id }),
      athleteNotes: active.notes,
      saveAthleteNotes: (notes) =>
        commitStore({
          ...store,
          athletes: store.athletes.map((a) =>
            a.id === active.id ? { ...a, notes: notes.slice(0, 4000) } : a,
          ),
        }),
      audit: active.audit,
      exportJson: () => exportData(store),
      backupDue: backupReminder(store),
      markExported: () => commitStore({ ...store, lastExportAt: new Date().toISOString() }),
      recoveredAt,
      importJson: (json) => {
        const outcome = importData(json)
        if (outcome.ok && outcome.data) {
          storeRef.current = outcome.data
          setStore(outcome.data)
        }
        return outcome
      },
      storageBlocked,
    }),
    [mode, data, store, active.id, active.focuses, initial.report, recordResult, commitAthlete, commitFocuses, commitStore, commitSeriesEdit, updateRoutines, storageBlocked, recoveredAt],
  )

  // Die Zählung hängt an den Aktionen, nicht an den Bildschirmen — siehe
  // trackedActions.ts. Ohne Einwilligung ist jede Hülle ein Durchreichen.
  const tracked = useMemo(() => withTracking(value), [value])

  return <AppDataContext.Provider value={tracked}>{children}</AppDataContext.Provider>
}

/** Messungen über alle Athleten — nur zur Frage «ist der Bestand leer?». */
function countResults(store: StoredData): number {
  return store.athletes.reduce((sum, athlete) => sum + athlete.results.length, 0)
}

export function useAppData() {
  const context = useContext(AppDataContext)
  if (!context) throw new Error('useAppData muss innerhalb von <AppDataProvider> benutzt werden')
  return context
}
