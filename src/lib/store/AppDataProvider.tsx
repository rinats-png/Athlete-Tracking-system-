import { replacedActivities } from '@/domain/activityReplace'
import { DERIVE_VERSION } from '@/domain/metricContract'
import { carryRetiredMetrics } from '@/domain/retiredMetrics'
import { isEstimatedMax } from '@/domain/protocolMatch'
import { coachTarget, ownProfileOf, type Area } from '@/domain/accountAreas'
import { isOwnProfile } from '@/domain/athleteName'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { backupNow, backupOwner, backupOwnerStale, clearBackup, clearBackupNewer, clearRestorePoints, dropPendingBackup, dropRestorePoint, isBackupFromNewerVersion, isBackupNewer, lastRestorePoint, onBackupNewer, ownStand, recoverFromBackup, scheduleBackup, writeRestorePoint } from './backup'
import { backupReminder, type BackupReminder } from '@/domain/backupReminder'
import { isUntouched } from './placeholder'
import { deriveMetrics, primaryValue } from '@/lib/metrics/derive'
import type { HandoverOutcome } from '@/lib/store/handover'
import { getTest, isFormerMeasure, testOf } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { athleteAtMeasurementAge } from '@/domain/measurementAge'
import { ageAt, ratingContextOf, referenceStampAfterEdit, referenceStampOf } from '@/domain/referenceSelection'
import { clearSkipped } from '@/domain/testDay'
import { claimedWorkout, diaryKindOf, diaryKindOfSession, planNote, type ActiveWorkout } from '@/domain/activeWorkout'
import {
  bodyWeightAt,
  clearData,
  isWriteLocked,
  lockWrites,
  emptyData,
  exportData,
  forgetGroupDrafts,
  loadData,
  newId,
  STORAGE_KEY,
  readRaw,
  removeAssessment,
  removeResult,
  saveData,
  upsertAssessment,
  upsertBiometric,
  upsertResult,
  type AthleteData,
  type StoredAssessment,
  type StoredTestDay,
  type StoredObservation,
  type StoredDiaryEntry,
  type StoredWorkout,
  type StoredTrainingBlock,
  type StoredPlannedSession,
  type StoredPlanTemplate,
  type StoredCustomExercise,
  type StoredActivity,
  type StoredDecision,
  type StoredCockpit,
  type StoredInsightState,
  type StoredMotionEntry,
  type StoredCalibration,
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
import { workoutFromSets, correctedSets, MAX_SETS_PER_SESSION, type SetLogEntry } from '@/domain/setLog'
import { keepWithin } from '@/domain/listLimit'
import { compactWorkoutsMotion, keepCalibrations, keepMotionEntries, withoutMotion } from '@/domain/motionLimits'
import type { CalibrationRecordV1 } from '@/domain/biomech/types'
import { keepReferences, type ReferenceRepsV1 } from '@/domain/referenceRecord'
import { completionResultFields } from '@/domain/workoutResult'
import { applySubstitution } from '@/domain/adaptation'
import { catalogKeyOf } from '@/domain/catalogKey'
import { diarySessionAfterSave } from '@/domain/workoutDiary'
import { attemptsAfterEdit } from '@/domain/assessment'
import { crossIssues, hasErrors, valueIssues } from '@/domain/validation'
import { AUDIT_LIMIT, emptyAthlete, type DiaryOptionalField } from './schema'
import { isRepeatSave } from '@/domain/kiosk'
import { isEmptyEntry, resultDay } from '@/domain/diary'
import { changeHealth, withdrawalsOf, withoutHeld } from '@/domain/healthConsent'
import { moveDrafts } from '@/lib/draftMove'
import { keepMemory, rememberWithdrawals } from '@/lib/supabase/healthMemory'
import type { MissingEntry, noteMissingDropped } from '@/lib/supabase/healthMissing'
import { noteHealthChange } from '@/lib/supabase/retractionQueue'
import { cleanBounds, type OwnBounds } from '@/domain/ownBounds'
import { cleanMaxAgeSettings, type MaxAgeSettings } from '@/domain/testMaxAge'
import type { KioskResult } from '@/domain/kiosk'
import { samePerson } from '@/domain/activeWorkout'
import { continueBlock, isRecordedCompletion, planDayFor, putBlock } from '@/domain/blockDays'
import { LIST_AREAS, listOf, markDeletions } from '@/domain/syncRecords'
import { trackDays } from '@/domain/trackDays'
import { applyRestore, undoRestore, type RestorePlan } from '@/domain/restoreApply'
import { answeredFirst, askFirst, askingFirst, forgetApart } from '@/lib/supabase/askFirst'
import { adoptOwnership, claimStore, foreignHere, forgetQuarantine, forgetSharedState, hasSynced, leaveDeletions, markAthleteDeleted, noteDemo, onSyncStateChange, ownerPrint, printOf, readSyncOwner, unmarkAthleteDeleted } from '@/lib/supabase/syncState'
import { olderEntries } from '@/lib/supabase/syncBase'
import { storedUser } from '@/lib/supabase/session'
import { copiesOfOthers, dropUnsent, forgetUnsent, keepUnsent, readUnsent, setAside, slotsOf } from './unsent'
import { readActiveWorkout, workoutPerson, writeActiveWorkout } from '@/lib/activeWorkout'
import { loadKeep, useForeignStore, type Foreign, type Refused } from './foreignStore'
import { NOBODY, aimedStore, begunFor, decided, departed, handedBack, heirOf, ownValues, shownStore, splitGone, withIds, withPerson, type Gone } from '@/domain/goneAthletes'
import { recallGone, rememberGone } from './goneMemory'
import { followRestore, forgetReports } from '@/lib/pendingReports'
import type { SyncTarget } from '@/lib/supabase/sync'
import { markEntriesGone, mergeHealth, type IncomingHealth } from '@/lib/health/sync'
import { sameHere } from '@/domain/birth'
import { FOCUS_HARD_LIMIT } from '@/domain/trainingFocus'
import { withTracking } from './trackedActions'
import { isWindowOutdated } from '@/lib/pwaUpdate'
import type {
  AttemptSelection,
  LoadReport,
  ValidatedAudit,
  ValidatedContext,
  ProtocolInfo,
} from './schema'
import { revisedVersionOf } from '@/domain/protocolRevision'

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

export type AppMode = 'own' | 'demo'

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
  /** «Beides»: in den Athletenbereich (eigenes Profil) oder in den Trainerbereich wechseln. */
  switchArea: (area: Area) => void
  /**
   * Legt einen betreuten Athleten an. `activate` steuert, ob er sofort der
   * aktive wird — im Einstieg darf er das NICHT, sonst wechselt der Bestand
   * unter dem laufenden Ablauf weg.
   */
  addAthlete: (name: string, options?: { activate?: boolean }) => string
  /** Mehrere auf einmal; gibt die Zahl der neuen zurück. `null`: hier liegt der Bestand eines anderen Kontos, es wurde nichts übernommen. */
  addAthletes: (names: string[], disciplineId?: string | null) => number | null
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
  workouts: StoredWorkout[]
  saveWorkout: (workout: StoredWorkout, opts?: { rpeNotRecorded?: boolean; origin?: WorkoutOrigin; athleteId?: string }) => Promise<Refused>
  /** Trainingsblöcke des aktiven Athleten (Training Engine). */
  trainingBlocks: StoredTrainingBlock[]
  /** Eigene Planvorlagen mit Versionen (Trainingsbereich Etappe 12). */
  planTemplates: StoredPlanTemplate[]
  savePlanTemplates: (list: StoredPlanTemplate[]) => void
  /** Eigene Übungen der Übungsbibliothek (Trainingsbereich Etappe 15). */
  customExercises: StoredCustomExercise[]
  saveCustomExercises: (list: StoredCustomExercise[]) => void
  saveTrainingBlock: (block: StoredTrainingBlock) => void
  deleteTrainingBlock: (id: string) => void
  /** Diesen Plan fortsetzen; ein anderer laufender pausiert (`continueBlock`). */
  continueTrainingBlock: (id: string) => void
  /** Eine geplante Einheit als erledigt eintragen: Block und Tagebuch (Last) in einem Schritt. */
  /** Angaben zu Beschwerden an einen Block hängen, ohne Tagebuch und Training (`domain/pendingReport.ts`). */
  addPlanReport: (athleteId: string, blockId: string, completion: StoredPlanCompletion) => void
  completePlannedSession: (input: { blockId: string; sessionId: string; day: string; durationMin: number; rpe: number; kind: 'strength' | 'endurance'; hr?: { avg: number; max: number } | null; feedback?: number | null; pain?: boolean; planDay?: string | null; sets?: SetLogEntry[]; swaps?: StoredPlanCompletion['swaps']; title?: string; substitutions?: { from: string; fromName: string; to: string; toName: string }[]; result?: { rounds?: number | null; reps?: number | null; distanceM?: number | null } | null; note?: string; athleteId?: string }) => boolean
  /** Freies Training (ohne Termin im Plan): Einheit ins Tagebuch, Sätze ins Trainingslog. Hakt keinen Termin ab. */
  logFreeSession: (input: { day: string; title: string; durationMin: number; rpe: number; kind: 'strength' | 'endurance'; sets?: SetLogEntry[]; result?: { rounds?: number; reps?: number; distanceM?: number }; note?: string }) => boolean
  /** Aktivitäten aus einem Import übernehmen; gleiche Kennung bleibt, dieselbe Einheit mit anders gelesenen Zahlen wird ersetzt. Gibt die Zahl neuer zurück, `null` wie bei `addAthletes`. */
  importActivities: (list: StoredActivity[]) => number | null
  /** Einheiten aus Strong/Hevy übernehmen; schon vorhandene (gleiche Kennung) bleiben unberührt. Gibt die Zahl der neuen zurück, `null` wie bei `addAthletes`. */
  importWorkouts: (list: Omit<StoredWorkout, 'createdAt' | 'updatedAt'>[]) => number | null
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
  /** Gibt zurück, ob der Bestand ihn angenommen hat. */
  saveMotionEntry: (entry: StoredMotionEntry) => boolean
  deleteMotionEntry: (id: string) => void
  /**
   * Individuelle Kalibrierungen der Kamera (R12.7, ab Version 49): jüngste
   * zuerst, je Ansicht höchstens drei (`keepCalibrations`).
   */
  calibrations: StoredCalibration[]
  saveCalibration: (record: CalibrationRecordV1) => void
  deleteCalibration: (id: string) => void
  /**
   * Eigene Referenzwiederholungen (R12.19c, innerhalb Version 49): je Übung,
   * Ansicht und Modell die jüngste (`keepReferences`).
   */
  referenceReps: ReferenceRepsV1[]
  saveReferenceReps: (record: ReferenceRepsV1) => void
  deleteReferenceReps: (id: string) => void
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
  /** Was hier fehlt und im Konto noch liegt, endgültig löschen (`supabase/healthMissing.ts`). */
  /** `note`: `noteMissingDropped`, vom Bildschirm mitgegeben, damit es nicht im Startpaket liegt. */
  dropMissingEntries: (entries: MissingEntry[], note: typeof noteMissingDropped) => void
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
   * Der Bestand JETZT, auch wenn React noch nicht neu gezeichnet hat (Stand
   * eines anderen Tabs ist schon übernommen). Für den Abgleich, der erst in
   * seiner Sperre liest (`syncOnce`).
   */
  currentStore: () => StoredData
  /**
   * Zugang des Abgleichs (`lib/supabase/sync.ts`) zum Bestand: lesen,
   * speichern, beim Bestandswechsel räumen. Verglichen wird dort, nicht hier.
   */
  syncTarget: SyncTarget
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
    values: Record<string, Record<string, number>>,
    conditions?: { surface: string; temperatureC: number | null; equipment: string },
    /** Messverfahren der Station; fehlt es, bleibt es am Ergebnis unbekannt. */
    method?: string | null,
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
    method?: string | null,
  ) => boolean
  saveAssessment: (assessment: StoredAssessment) => void
  /** Testtage des Geräts. Gehören keinem einzelnen Athleten. */
  testDays: StoredTestDay[]
  saveTestDay: (day: StoredTestDay) => void
  /** Einen einzelnen Athleten zur Übergabe ausgeben. Null, wenn es ihn nicht gibt. */
  exportAthleteJson: (athleteId: string) => Promise<string | null>
  /** Einen übergebenen Athleten aufnehmen — ergänzend, nie ersetzend. */
  importAthleteJson: (json: string) => Promise<HandoverOutcome>
  deleteTestDay: (id: string) => void
  deleteAssessment: (id: string) => void
  /** `keepCopies`: Was für dieses Konto schon gesichert ist (`unsent.ts`), bleibt im Profil. */
  resetAll: (keepCopies?: boolean) => void
  /** Alles hier entfernen, aber erst, wenn es in einer Sicherung im Profil liegt. `false`: Das ging nicht, es bleibt alles. */
  removeHere: () => Promise<boolean>
  /** Der Bestand hier gehört einem anderen Konto: weder ansehen noch schreiben (`foreignStore.ts`). */
  foreign: Foreign
  /** Was aus der letzten abgewiesenen Eingabe wurde. */
  refused: Refused
  /** Wer verschwunden ist, während dieser Reiter offen war (`domain/goneAthletes.ts`), und was aus der letzten Eingabe für so jemanden wurde. */
  gone: Gone
  refusedGone: Refused
  /** Weiter mit der Person, die jetzt im Bestand gewählt ist. */
  settle: () => void
  screenOpened: () => void
  /**
   * Dem eigenen Konto noch einmal Platz machen (`place.ts`): der fremde Bestand
   * kommt auf den seines Kontos. Danach lädt die App neu. `false`: nichts verändert.
   */
  beginOwnStore: () => Promise<boolean>
  exportJson: () => string
  /**
   * Ausgewählte Einträge einer gelesenen Sicherung übernehmen
   * (`domain/restore.ts`). Davor wird der jetzige Bestand auf dem Gerät
   * gesichert; gelingt das nicht, geschieht nichts (`no_backup`).
   */
  restoreBackup: (backup: StoredData, plan: RestorePlan, selected: ReadonlySet<string>) => Promise<'done' | 'no_backup' | 'changed' | 'storage_full'>
  /** Die letzte Wiederherstellung zurücknehmen; `null`, wenn das nicht ging. */
  undoRestore: () => Promise<{ undone: number; kept: number } | null>
  /** Meldet, ob der letzte Schreibvorgang gescheitert ist. */
  storageBlocked: boolean
  /** Erfasste Ergebnisse, die das Gerät noch nicht angenommen hat. */
  unsavedResults: ReadonlySet<string>
  /** Davon die einer Person für Test und Tag. */
  unsavedOf: (athleteId: string, testSlug: string, day: string) => StoredResult[]
  /** Verworfenes Ungesichertes aus Arbeitsspeicher und Zweitschrift nehmen; Gesichertes bleibt immer. */
  discardUnsaved: (athleteId: string, testSlug: string, day: string) => void
  /** Ein anderes Fenster hat den Bestand mit einer neueren Fassung angehoben: hier wird nichts mehr gespeichert (OutdatedWindow). */
  overtaken: boolean
  /** Dasselbe sofort, auch wenn das Speicherereignis noch aussteht. */
  isOvertaken: () => boolean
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

/** Woher eine neue Einheit im Trainingslog stammt, wenn sie nicht dort eingetippt wurde. */
type WorkoutOrigin = Pick<ActiveWorkout, 'kind' | 'path' | 'athleteId'> & { data?: unknown }

/**
 * Die Tagebuch-Art einer neuen Einheit: Lauf und Uhr sind Ausdauer, eine
 * geplante Einheit folgt ihrer Absicht (`/plan/heute?s=<Einheit>`), eine freie
 * reine Ergometer-Einheit ist Ausdauer, alles andere Kraft.
 */
function originKindOf(blocks: StoredTrainingBlock[], origin: WorkoutOrigin | undefined): 'strength' | 'endurance' {
  if (origin?.kind === 'run' || origin?.kind === 'clock') return 'endurance'
  if (origin?.kind === 'free') {
    const s = (origin.data as { session?: StoredPlannedSession } | null | undefined)?.session
    return s && Array.isArray(s.blocks) ? diaryKindOfSession(s) : 'strength'
  }
  const id = origin?.kind === 'plan' ? new URLSearchParams(origin.path.split('?')[1]).get('s') : null
  const planned = id ? blocks.flatMap((b) => b.sessions).find((s) => s.id === id) : undefined
  return planned ? diaryKindOf(planned.primaryIntent) : 'strength'
}

/**
 * Ein vom Trainer angelegter Kunde gilt als eingerichtet: seine Angaben kommen
 * aus dem Profil, nicht aus dem Einstieg.
 */
function coachedAthlete(name: string, disciplineId: string | null = null) {
  const base = emptyAthlete(newId())
  const discipline = disciplineById(disciplineId)
  return {
    ...base,
    name: name.trim().slice(0, 120),
    profile: {
      ...base.profile,
      onboardingCompletedAt: new Date().toISOString(),
      ...(discipline && { disciplineId: discipline.id, sportCategoryId: discipline.categoryId }),
    },
  }
}

const AppDataContext = createContext<AppDataValue | null>(null)

const MODE_KEY = 'kydon.mode'
/** Zuletzt gewählte betreute Person dieses Geräts («Beides»). */
const COACH_ATHLETE_KEY = 'kydon.coach.athlete'

function readCoachAthlete(): string | null {
  try {
    return localStorage.getItem(COACH_ATHLETE_KEY)
  } catch {
    return null
  }
}

function writeCoachAthlete(id: string) {
  try {
    localStorage.setItem(COACH_ATHLETE_KEY, id)
  } catch {
    /* Ohne Speicher zeigt der Trainerbereich die erste Person. */
  }
}

export function readMode(): AppMode | null {
  try {
    const value = localStorage.getItem(MODE_KEY)
    // «guest» ist der frühere Name des eigenen Bestands.
    if (value === 'own' || value === 'guest') return 'own'
    return value === 'demo' ? 'demo' : null
  } catch {
    return null
  }
}

export function writeMode(mode: AppMode | null) {
  try {
    if (mode) localStorage.setItem(MODE_KEY, mode)
    else localStorage.removeItem(MODE_KEY)
  } catch {
    /* Ohne Speicher gilt der Modus nur für diese Sitzung. */
  }
}

const NO_RESULTS: ReadonlySet<string> = new Set()

/** Ein Ergebnis samt seinem Protokolleintrag aus der Person nehmen. */
const withoutResult = <A extends StoredData['athletes'][number]>(athlete: A, id: string): A => ({
  ...athlete,
  results: athlete.results.filter((r) => r.id !== id),
  audit: athlete.audit.filter((e) => e.entityId !== id),
})

type Demo = Pick<typeof import('@/data/demoSeed'), 'buildDemoData' | 'repairDemoTexts'>
/** `demo`: die Beispieldaten gehören zur Demo und müssen vor dem ersten Rendern da sein; der eigene Bestand lädt sie nie. */
export type AppDataProviderProps = { areaPerWindow?: () => boolean; children: React.ReactNode } & ({ mode: 'own'; demo?: undefined } | { mode: 'demo'; demo: Demo })

/** `areaPerWindow`: Trainer- und Athletenbereich wählt jedes Fenster für sich («Beides»), sonst gilt die Rolle auf dem ganzen Gerät. */
export function AppDataProvider({ mode, demo, areaPerWindow = () => false, children }: AppDataProviderProps) {
  const ownArea = useRef(areaPerWindow)
  /**
   * Beim ersten Betreten des Demomodus einmalig befüllen — synchron beim
   * ersten Rendern, nicht nachgeladen. Ein nachgereichter Bestand liesse erst
   * den Leerzustand erscheinen und würde das Layout verschieben, sobald er
   * eintrifft; genau darauf gehen Fehlklicks zurück.
   *
   * NUR IN EINEN LEEREN BESTAND. Steht schon etwas da — auch ohne ein einziges
   * Ergebnis —, gehört es jemandem und bleibt.
   */
  /** Der Speichertext vor dem Laden: Das schreibt einen älteren Bestand schon um. */
  const [startRaw] = useState(readRaw)
  const [initial] = useState(() => loadData())
  const [seeding] = useState(() => mode === 'demo' && isUntouched(initial.data))
  const [stored, setStore] = useState<StoredData>(() => (!demo ? initial.data : seeding ? demo.buildDemoData() : demo.repairDemoTexts(initial.data)))
  const [storageBlocked, setStorageBlocked] = useState(initial.unavailable)
  /**
   * Trainer-Erfassung bei vollem Speicher: die Kennungen der Ergebnisse, die
   * nicht auf dem Gerät liegen, je mit Person, Test und Zeitpunkt. Ein neuer
   * Versuch ersetzt genau dieses, ohne Zeitfenster — sonst stünden nach dem
   * Freiwerden mehrere (auch der unberichtigte) Werte im Bestand.
   */
  const pendingRef = useRef(new Map<string, string>())
  const [unsavedResults, setUnsavedResults] = useState<ReadonlySet<string>>(NO_RESULTS)
  /**
   * Bericht des Ladens. Ein zweiter Tab kann ihn ändern: schreibt dort eine
   * neuere Fassung, gilt die Sperre auch hier — und die Meldung dazu (R11.6).
   */
  const [loadReport, setLoadReport] = useState(initial.report)
  const [overtaken, setOvertaken] = useState(false)
  const overtakenRef = useRef(false)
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
  const storeRef = useRef<StoredData>(stored)
  /** Der Stand beim Start; in der Demo die eben angelegten Beispieldaten. */
  const [start] = useState(stored)
  const { foreign, join, joinedRaw, refused, refusedGone, setRefusedGone, refuse, refusing } = useForeignStore(mode, storeRef)
  /** Wer verschwunden ist, während dieser Reiter offen war (`domain/goneAthletes.ts`). */
  const [gone, setGoneState] = useState<Gone>(() => (mode === 'demo' ? NOBODY : recallGone(stored)))
  const goneRef = useRef(gone)
  const setGone = useCallback((next: Gone) => {
    if (next === goneRef.current) return
    // Vorab laden: gebraucht wird es vielleicht erst ohne Netz.
    if (next.people.length > 0) void loadKeep().catch(() => undefined)
    if (mode !== 'demo') rememberGone(goneRef.current, next)
    goneRef.current = next
    setGoneState(next)
  }, [mode])
  /**
   * Die laufende Einheit zieht mit: Ist der leere Platzhalter jemandem gewichen, ist sie ihre, oder es ist noch offen, wem
   * sie gehört. Und mit der Person, der der Abgleich eine neue Kennung gab.
   */
  const followPlaceholder = useCallback(() => {
    const { yielded, renamed } = goneRef.current
    const moves: [string, string | null][] = [...(yielded ? [[yielded.from, yielded.to] as [string, string | null]] : []), ...Object.entries(renamed)]
    const run = moves.length > 0 ? readActiveWorkout() : null
    const next = run && moves.reduce((w, [from, to]) => claimedWorkout(w, from, to), run)
    if (next !== run) writeActiveWorkout(next)
    moveDrafts(moves)
  }, [])
  useEffect(() => {
    if (goneRef.current.people.length > 0) void loadKeep().catch(() => undefined)
    followPlaceholder()
  }, [followPlaceholder])
  /** Jemand hat entschieden, für wen es weitergeht. Was noch offen ist, bleibt zuordenbar. */
  const settle = useCallback(() => {
    setRefusedGone(null)
    if (goneRef.current.people.length > 0) setGone({ ...goneRef.current, shown: null, unsure: null, last: [] })
  }, [setGone, setRefusedGone])
  /** Dasselbe auf «Weiter»: wer gewählt ist, hat dann jemand nachgesehen. */
  const goOn = useCallback(() => {
    const chosen = storeRef.current.activeAthleteId
    setGone(decided(goneRef.current, chosen))
    const run = readActiveWorkout()
    const open = run?.undecided ? run : run?.parent?.undecided ? run.parent : null
    if (run && open?.athleteId) writeActiveWorkout(claimedWorkout(run, open.athleteId, chosen))
    if (goneRef.current.yielded) moveDrafts([[goneRef.current.yielded.from, goneRef.current.yielded.to]])
    settle()
  }, [setGone, settle])
  /** Ein neuer Bildschirm: was dort steht, ist für die Person begonnen, die er zeigt. */
  const screenOpened = useCallback(() => {
    if (goneRef.current.shown == null) settle()
  }, [settle])
  /** Was die Ansichten zeigen. Geschrieben, abgeglichen und exportiert wird der Bestand selbst (`storeRef`). */
  const store = useMemo(() => shownStore(stored, gone), [stored, gone])
  const [recoveredAt, setRecoveredAt] = useState<string | null>(null)
  /** Der Speichertext, auf dem `storeRef` steht. Weicht er ab, hat ein anderer Tab geschrieben. */
  const lastRawRef = useRef<string | null | undefined>(undefined)
  if (lastRawRef.current === undefined) lastRawRef.current = readRaw()

  const persist = useCallback((data: StoredData) => {
    const ok = saveData(data)
    if (ok) lastRawRef.current = readRaw()
    return ok
  }, [])

  const adoptData = useCallback((stand: StoredData) => {
    const activeId = goneRef.current.shown ?? storeRef.current.activeAthleteId
    const theirs = ownArea.current() ? { ...stand, role: storeRef.current.role } : stand
    const has = (id: string) => theirs.athletes.some((a) => a.id === id)
    let data = has(activeId) ? { ...theirs, activeAthleteId: activeId } : theirs
    const next = departed(goneRef.current, storeRef.current, data)
    // Hat, wen dieser Reiter zeigt, nur eine neue Kennung, zeigt er sie weiter.
    if (next.renamed[activeId]) data = { ...data, activeAthleteId: next.renamed[activeId] }
    setGone(next)
    followPlaceholder()
    storeRef.current = data
    setStore(data)
  }, [setGone, followPlaceholder])

  /**
   * Den von einem anderen Tab geschriebenen Stand übernehmen (R11.6). Der
   * aktive Athlet bleibt der dieses Tabs: eine Messung darf nicht bei der
   * Person landen, die gerade im anderen Tab ausgewählt ist. Mit der Rolle
   * «Beides» bleibt es auch der Bereich: sonst stellte der Wechsel dort dieses
   * Fenster auf das eigene Profil um, mitten in einer Eingabe für jemand anderen.
   */
  /** Kennt der gespeicherte Bestand ein Ergebnis, ist es nicht mehr ungesichert (anderes Fenster). */
  const settleUnsaved = useCallback((stored: StoredData) => {
    if (pendingRef.current.size === 0) return
    let changed = false
    for (const athlete of stored.athletes) for (const r of athlete.results) changed = pendingRef.current.delete(r.id) || changed
    if (changed) setUnsavedResults(new Set(pendingRef.current.keys()))
  }, [])

  const adoptExternal = useCallback((written: string | null) => {
    // In einem Fenster des früheren Kontos bleibt stehen, was dort steht: es ist
    // verdeckt und schreibt nichts, und eine begonnene Eingabe behält ihre Person.
    // Und der Bestand eines anderen Kontos kommt nie auf den Bildschirm.
    if (foreignHere()) return
    // Ein Reiter mit älterer Fassung kennt nicht, was hier eingetragen wurde: zusammenführen statt ersetzen.
    const raw = joinedRaw(written)
    lastRawRef.current = raw
    if (raw == null) {
      // Ein anderer Tab hat alles gelöscht (Zurücksetzen, Gerät leeren):
      // nichts davon darf dieser Tab beim nächsten Schreiben zurückbringen —
      // auch nicht über seine noch zurückgehaltene Zweitschrift (R11.13).
      dropPendingBackup()
      const empty = emptyData()
      setGone(NOBODY)
      storeRef.current = empty
      setStore(empty)
      return
    }
    // Derselbe Weg wie beim Start: Migration, Prüfung, Quarantäne — und
    // die Schreibsperre, falls der andere Tab eine neuere Fassung ist.
    const outcome = loadData()
    overtakenRef.current = outcome.locked
    setOvertaken(outcome.locked)
    if (outcome.locked) {
      setLoadReport(outcome.report)
      return
    }
    // Unlesbares nicht übernehmen — und nichts darüberschreiben, was dieser
    // Tab nicht gelesen hat: lieber der eigene, bekannte Stand.
    if (outcome.absent || outcome.unavailable) return
    adoptData(outcome.data)
    settleUnsaved(outcome.data)
  }, [setGone, joinedRaw, adoptData, settleUnsaved])

  /** Dieselbe Sperre, wenn die neuere Fassung bei vollem Speicher nur noch die Zweitschrift erreicht hat. */
  const yieldToNewer = useCallback(async (): Promise<boolean> => {
    if (!(await isBackupFromNewerVersion())) return false
    lockWrites()
    dropPendingBackup()
    overtakenRef.current = true
    setOvertaken(true)
    setLoadReport((report) => ({ ...report, fromNewerVersion: true }))
    return true
  }, [])

  /**
   * Der Stand, auf dem ein Schreibvorgang aufbaut. Das `storage`-Ereignis
   * kommt nicht in jedem Browser vor der nächsten Eingabe an (WebKit).
   */
  const latest = useCallback(() => {
    const raw = readRaw()
    if (raw !== lastRawRef.current) adoptExternal(raw)
    return storeRef.current
  }, [adoptExternal])

  const isOvertaken = useCallback(() => {
    if (isWindowOutdated()) latest()
    return overtakenRef.current
  }, [latest])
  /** Der Stand, auf dem eine Handlung rechnet: auch mit denen, die es im Bestand nicht mehr gibt. */
  const everyone = useCallback(() => {
    const now = latest()
    return aimedStore(now, goneRef.current)
  }, [latest])
  /** Wen dieser Reiter gerade zeigt, und wen er zeigte, als eine Handlung ihre Aktionen bekam. */
  const drawnFor = useRef('')
  const begunBy = store.activeAthleteId
  /**
   * Dasselbe für eine Eingabe in die gewählte Person. Wird eine Handlung erst
   * fertig, nachdem der Reiter schon jemand anderen zeigt, rechnet sie weiter
   * für die Person, für die sie begonnen hat. Hier, an der einen Stelle vor dem
   * Schreiben, und nicht an jedem Weg, auf dem die Person wechseln kann.
   */
  const aimed = useCallback(() => {
    const now = everyone()
    // Was für den leeren Platzhalter begann, gehört der Person, der er gewichen ist.
    const who = heirOf(goneRef.current, begunBy)
    if (begunBy === drawnFor.current || who === now.activeAthleteId) return now
    if (now.athletes.some((a) => a.id === who)) return begunFor(now, who)
    // Hier gelöscht, während es noch lief: es wird eine Sicherung, kein Eintrag bei jemand anderem.
    setGone(withPerson(goneRef.current, who))
    return begunFor(everyone(), who)
  }, [everyone, begunBy, setGone])
  /** Für wen eine laufende Einheit gespeichert wird: für den, mit dem sie begonnen hat. */
  const traineeOf = useCallback((begunWith: string | undefined): string => {
    if (!begunWith) return aimed().activeAthleteId
    const id = goneRef.current.renamed[begunWith] ?? begunWith
    // Nach dem Neuladen ist von einer gelöschten Person nur noch die Kennung bekannt.
    if (!aimed().athletes.some((a) => a.id === id)) setGone(withPerson(goneRef.current, id))
    return id
  }, [aimed, setGone])
  /** Ob der Bestand Eingaben für diese Person annimmt. */
  const accepts = useCallback((id: string) => foreignHere() == null && storeRef.current.athletes.some((a) => a.id === id), [])

  /**
   * Wiederherstellung nach einer Räumung des Gerätespeichers.
   *
   * Nur wenn der `localStorage` gar nichts hergab UND noch nichts gemessen
   * wurde, darf die Zweitschrift einspringen. Sonst überschriebe eine alte
   * Sicherung einen frischen Bestand — genau der Datenverlust, den sie
   * verhindern soll.
   *
   * AUCH IN DER DEMO: nach einer Räumung hält sie das Gerät für leer und legt
   * Beispieldaten an. Zurück im eigenen Bestand ersetzten die sonst die
   * Zweitschrift — und damit alles, was nur dort noch stand.
   */
  const recovering = useRef<Promise<void>>(Promise.resolve())
  useEffect(() => {
    if (initial.unavailable || (mode === 'demo' && !initial.absent)) return
    // Lag ein Eintrag vor, ist er die Wahrheit — auch ein leerer. Sonst
    // überschriebe eine alte Sicherung einen absichtlich geleerten Bestand.
    // AUSNAHME: der localStorage konnte zuletzt nicht mehr speichern (Quote
    // voll), und die Zweitschrift trägt den neueren Stand (backup.ts, R11.7).
    // Ein Bestand aus einer neueren Fassung bleibt in jedem Fall unangetastet.
    if (!initial.absent && initial.locked) return
    let abgebrochen = false
    recovering.current = (async () => {
      if (!initial.absent && (await yieldToNewer())) return
      const newer = !initial.absent && (await isBackupNewer(startRaw))
      // Zuletzt hat hier eine ältere Fassung geschrieben: Was diese davor gespeichert hatte, kennt sie nicht.
      if (!initial.absent && !newer && mode !== 'demo' && initial.report.migratedFrom != null && initial.report.quarantine.length === 0) {
        const own = await ownStand()
        if (!own || abgebrochen || foreignHere() != null || isWriteLocked()) return
        const theirs = latest()
        // Keine gemeinsame Person: Dort wurde alles gelöscht und neu begonnen. Das bleibt so.
        if (!own.athletes.some((a) => theirs.athletes.some((b) => a.id === b.id && sameHere(a, b)))) return
        // Was hier geladen wurde, ist schon der Stand der älteren Fassung: Bekannt ist davon nichts.
        const data = join(own, theirs, [])
        if (!data) return
        lastRawRef.current = readRaw()
        adoptData(data)
        scheduleBackup(data)
        return
      }
      if (abgebrochen || (!initial.absent && !newer)) return
      const recovery = await recoverFromBackup()
      if (abgebrochen) return
      if (!recovery) {
        if (newer) clearBackupNewer()
        return
      }
      // In der Zwischenzeit wurde schon geschrieben: dann gilt das Neue.
      if (storeRef.current !== start) {
        if (mode === 'demo') void setAside(recovery)
        return
      }
      // Mit der Räumung ging auch die Marke, wem dieser Bestand gehört. Ohne
      // sie bekäme ihn das nächste Konto, das sich hier anmeldet. Kennt ihn auch
      // die Zweitschrift nicht (vor dem 22.12.2026), wird nicht geraten.
      const owned = recovery.ownership?.user != null
      // In der Demo hat ein anderes Konto nichts vom Bestand des ersten: es bekommt die Beispieldaten.
      const passing = mode === 'demo' && owned && storedUser() != null && recovery.ownership!.user !== storedUser()!.id
      if (passing || (owned ? !adoptOwnership(recovery.ownership!) : readSyncOwner() == null && storedUser() != null)) {
        void setAside(recovery)
        return
      }
      storeRef.current = recovery.data
      // Die Zweitschrift kann älter sein als der letzte Abgleich.
      forgetSharedState()
      setStore(recovery.data)
      // «Wiederhergestellt» heisst: der Gerätespeicher war geräumt. Bei der
      // vollen Quote war er das nicht — dort steht der Speicherhinweis.
      if (!newer) setRecoveredAt(recovery.savedAt)
      if (persist(recovery.data)) clearBackupNewer()
      else if (!isWriteLocked()) {
        setStorageBlocked(true)
        // Was nur aus der Zweitschrift kommt, liegt nicht auf dem Gerät.
        const onDevice = new Set(initial.data.athletes.flatMap((a) => a.results.map((r) => r.id)))
        keepUnsaved(new Map(recovery.data.athletes.flatMap((a) => a.results.filter((r) => !onDevice.has(r.id)).map((r) => [`${a.id}|${r.testSlug}|${r.performedAt}`, r.id] as const))))
        // Das Laden kann den Text im localStorage umgeschrieben haben: Der Vermerk muss den nennen, der jetzt dasteht.
        void backupNow(recovery.data)
      }
    })()
    return () => {
      abgebrochen = true
    }
    // Einmal beim Start, nicht bei jeder Änderung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  const rejected = loadReport.rejected.length
  /**
   * Der Bestand gehört dem Konto, das hier etwas einträgt — auch, wenn der
   * Abgleich aus ist oder noch nie lief. Sonst gälte er nach dem Abmelden als
   * herrenlos und landete im nächsten Konto, das sich hier anmeldet. Dasselbe
   * gilt für die Zweitschrift: sie wird auch dann nachgeführt, wenn ein
   * Abgleich nur die Herkunft geklärt und am Bestand nichts geändert hat.
   */
  useEffect(() => {
    if (mode === 'demo') return noteDemo()
    if (isUntouched(stored)) return
    claimStore()
    const follow = () => {
      if (foreignHere() === 'window') return
      // Liess sich hier nicht alles lesen oder ist der Bestand gerade gelöscht
      // worden, darf dieser hier sie nicht ersetzen. Hat sie den neueren Stand
      // (Quote voll), lässt `backupOwner` sie stehen.
      if (rejected > 0 || readSyncOwner() == null || isWriteLocked() || !backupOwnerStale()) return
      const now = latest()
      if (!isUntouched(now)) backupOwner(now)
    }
    // Erst wenn feststeht, ob beim Start die Zweitschrift einspringt: Vorher überschriebe es sie womöglich.
    let ended = false
    let off: (() => void) | undefined
    void recovering.current.catch(() => undefined).then(() => {
      if (ended) return
      follow()
      off = onSyncStateChange(follow)
    })
    return () => {
      ended = true
      off?.()
    }
  }, [mode, stored, rejected, latest])
  // Was widerrufen ist, geht auch aus den Kopien auf dem Gerät: beim Start und nach jedem weiteren Widerruf.
  const withdrawn = useMemo(() => stored.athletes.flatMap((a) => withdrawalsOf(a.health).map((w) => `${a.id}/${w}`)).join(), [stored])
  useEffect(() => {
    if (mode !== 'demo' && withdrawn) void import('./withdrawnCopies').then((m) => m.clearWithdrawn(storeRef.current))
  }, [mode, withdrawn])
  // Das frühere Konto ist wieder da: jetzt gilt, was inzwischen geschrieben wurde.
  useEffect(() => {
    if (foreign !== 'window') latest()
  }, [foreign, latest])

  useEffect(() => {
    if (seeding) {
      if (!persist(stored) && !isWriteLocked()) setStorageBlocked(true)
    }
    // Nur beim Moduswechsel, nicht bei jeder Änderung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  /**
   * Zweiter Tab (R11.6). Ohne das hielt jeder Tab seinen eigenen Stand im
   * Arbeitsspeicher, und der zuletzt schreibende überschrieb still, was der
   * andere eingetragen hatte. Jetzt übernimmt ein Tab jeden Stand, den ein
   * anderer geschrieben hat, bevor er selbst wieder schreibt — Schreibvorgänge
   * bauen immer auf `storeRef` auf, also auf dem zuletzt übernommenen Stand.
   */
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      try {
        if (event.storageArea && event.storageArea !== localStorage) return
      } catch {
        return
      }
      adoptExternal(event.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [adoptExternal])

  /** Dasselbe, wenn der andere Tab nur noch in die Zweitschrift schreiben konnte (voller Speicher, backup.ts). */
  useEffect(() => {
    if (mode === 'demo') return
    return onBackupNewer(() => {
      const before = latest()
      void (async () => {
        if (await yieldToNewer()) return
        if (foreignHere() || isWriteLocked() || !(await isBackupNewer(readRaw()))) return
        const recovery = await recoverFromBackup()
        // Wurde hier in genau diesem Augenblick selbst etwas eingetragen, gilt das: zusammenführen kann das nur der Abgleich.
        if (recovery && storeRef.current === before) adoptData(recovery.data)
      })()
    })
  }, [mode, latest, adoptData, yieldToNewer])

  const commitStore = useCallback(
    (wanted: StoredData, options?: { plain: true; bare?: boolean }): boolean => {
      let next = handedBack(wanted)
      // Die eine Stelle, an der jeder Schreibweg vorbeikommt: in den Bestand
      // eines anderen Kontos schreibt niemand (`foreignStore.ts`). Der Abgleich
      // prüft selbst, für wen er läuft, und hat nichts zu sichern.
      const now = storeRef.current
      if (options?.plain) {
        if (foreignHere()) return false
        // Hier verschwindet jemand, ohne dass es jemand an diesem Reiter wollte.
        const { shown } = goneRef.current
        if (shown != null && next.athletes.some((a) => a.id === shown)) next = { ...next, activeAthleteId: shown }
        setGone(departed(goneRef.current, now, next, options.bare))
        followPlaceholder()
      } else {
        // Und in den Bestand kommt niemand über eine Eingabe zurück, der dort
        // gelöscht ist; sie landet aber auch bei niemand anderem.
        const parts = splitGone(now, goneRef.current, next)
        if (parts.refused) {
          refuse(parts.refused.before, parts.refused.next, foreignHere() ? 'foreign' : 'gone')
          setGone(parts.gone)
        }
        if (!parts.next) return false
        next = parts.next
        if (foreignHere()) {
          if (next.athletes === now.athletes && next.testDays === now.testDays && next.branding === now.branding) {
            // Nur die Ansicht: ein anderer Athlet, der andere Bereich. Sie gilt für diese Sitzung.
            storeRef.current = next
            setStore(next)
          } else refuse(now, next)
          return false
        }
      // Was eine Handlung gelöscht hat, bekommt hier seine Löschmarke. Der
      // Abgleich und das Zurückspielen bringen ihre Marken selbst mit (`plain`).
        // Und was sie am Tagebuch änderte, steht je Feld in den Listen (`trackDays.ts`).
        next = trackDays(now, markDeletions(now, next), newId)
        // Was dieses Gerät über Einwilligungen und Widerrufe weiss, überlebt den Bestand (`healthMemory.ts`).
        if (mode !== 'demo') next = keepMemory(now, next)
      }
      storeRef.current = next
      setStore(next)
      // Bei einem Bestand aus einer neueren Fassung wird bewusst nicht
      // gespeichert (localStore.ts) — das ist kein voller Speicher, und die
      // Zweitschrift darf ihn ebenso wenig ersetzen.
      if (isWriteLocked()) return false
      if (!persist(next)) {
        setStorageBlocked(true)
        // Der localStorage hält jetzt einen ÄLTEREN Stand. Die Zweitschrift
        // wird sofort geschrieben und trägt den Vermerk, dass sie neuer ist —
        // sonst ginge diese Eingabe beim nächsten Start verloren (backup.ts).
        if (mode !== 'demo') {
          void backupNow(next)
        }
        return false
      }
      // Wieder vollständig gespeichert: der localStorage ist die Wahrheit, und
      // die Meldung verschwindet — sie zeigt den Zustand, nicht die
      // Vergangenheit (R11.6).
      setStorageBlocked(false)
      // Mit dem ganzen Stand ist auch alles bisher Ungesicherte angekommen.
      pendingRef.current.clear()
      setUnsavedResults(NO_RESULTS)
      clearBackupNewer()
      // Die Zweitschrift läuft nebenher: sie darf die Eingabe nicht bremsen,
      // und ihr Scheitern ist kein Fehler der Sitzung. Gedrosselt — Folgen
      // von Änderungen (Tippen in einer Notiz) klonen den Bestand nur einmal
      // nachlaufend statt je Tastendruck (backup.ts, R11.7).
      if (mode !== 'demo') scheduleBackup(next)
      return true
    },
    [mode, persist, refuse, setGone, followPlaceholder],
  )

  /** Was nicht aufs Gerät kam (Schlüssel → Kennung), für den nächsten Versuch merken. */
  const keepUnsaved = useCallback((created: Map<string, string>) => {
    if (created.size === 0) return
    for (const [key, id] of created) pendingRef.current.set(id, key)
    setUnsavedResults(new Set(pendingRef.current.keys()))
  }, [])

  const pendingId = useCallback((key: string) => {
    // Bekam die Person inzwischen eine neue Kennung, ist es noch derselbe Versuch.
    const now = (k: string) => k.replace(/^[^|]*/, (id) => goneRef.current.renamed[id] ?? id)
    return [...pendingRef.current].reverse().find(([, k]) => now(k) === key)?.[0]
  }, [])

  const unsavedOf = useCallback(
    (athleteId: string, testSlug: string, day: string) =>
      (latest().athletes.find((a) => a.id === athleteId)?.results ?? []).filter(
        (r) => pendingRef.current.has(r.id) && r.testSlug === testSlug && resultDay(r.performedAt) === day,
      ),
    [latest],
  )

  const discardUnsaved = useCallback(
    (athleteId: string, testSlug: string, day: string) => {
      const ids = new Set(unsavedOf(athleteId, testSlug, day).map((r) => r.id))
      if (ids.size === 0) return
      for (const id of ids) pendingRef.current.delete(id)
      setUnsavedResults(new Set(pendingRef.current.keys()))
      const source = latest()
      // Mit Löschmarke: der Abgleich darf es nicht zurückbringen.
      commitStore({ ...source, athletes: source.athletes.map((a) => (a.id === athleteId ? [...ids].reduce(withoutResult, a) : a)) })
    },
    [unsavedOf, latest, commitStore],
  )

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

  // Was die Ansichten sehen: Alter und altersabhängige Kennzahlen am
  // Messdatum. Schreiben, Abgleich und Export nehmen weiter den Bestand.
  const athletesView = useMemo(() => store.athletes.map(athleteAtMeasurementAge), [store.athletes])
  const activeView = athleteAtMeasurementAge(active)
  // Und nicht, wofür unklar ist, ob die Einwilligung noch gilt: danach fragt die Einwilligungsseite.
  const ownHealth = store.athletes.find((a) => a.id === store.activeAthleteId)?.health
  const shownHealth = useMemo(() => ownHealth && withoutHeld(ownHealth), [ownHealth])
  // Beim Zeichnen, nicht danach: ein Bildschirm kann sofort beim Öffnen eine Einheit beginnen.
  workoutPerson(active.id)
  drawnFor.current = begunBy

  const data: AthleteData = useMemo(
    () => ({
      branding: store.branding,
      profile: active.profile,
      biometrics: active.biometrics,
      assessments: active.assessments,
      results: activeView.results,
    }),
    [store.branding, active, activeView],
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
      const source = aimed()
      const next = update(viewOf(source))

      commitStore({
        ...source,
        branding: next.branding,
        athletes: source.athletes.map((athlete) =>
          athlete.id === source.activeAthleteId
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
    [commitStore, aimed],
  )

  const recordResult = useCallback<AppDataValue['recordResult']>(
    ({ testSlug, performedAt, values, assessmentId = null, attempts = [], attemptSelection = null, measurementContext, protocol, notes }) => {
      // Ein Wert aus einer früheren Fassung (CSV-Import) wird mit ihr gelesen.
      const test = testOf(testSlug, values)
      if (!test) return null

      const source = aimed()
      const view = viewOf(source)
      const context = {
        bodyWeightKg: bodyWeightAt(view, performedAt),
        ageYears: ageAt(view.profile.birthDate, performedAt),
        sex: view.profile.sex,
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
        // `version: null` ausdrücklich (CSV-Import): Anleitung unbekannt.
        protocol: {
          ...EMPTY_PROTOCOL,
          ...protocol,
          // Aus mehreren Wiederholungen gerechnet: nie als «direkt getestet» speichern (A03-3).
          ...(isEstimatedMax({ testSlug, values }) ? { method: 'estimated_e1rm' } : {}),
          version: protocol?.version === null ? null : (revisedVersionOf(testSlug) ?? protocol?.version ?? null),
        },
        notes,
        // Ein Beleg kommt nach dem Eintragen dazu, nicht währenddessen: die
        // Zahl ist der Zweck, das Bild ist die Absicherung.
        photo: null,
        deriveVersion: DERIVE_VERSION,
        createdAt: new Date().toISOString(),
      }
      result.reference = referenceStampOf(result, ratingContextOf(view.profile)) ?? undefined
      commitAthlete((current) => upsertResult(current, result), {
        action: 'created',
        entity: 'result',
        entityId: result.id,
        label: test.name.de,
      })
      // Nicht angenommen: die Eingabe bleibt stehen, der Hinweis sagt, wo sie liegt.
      return accepts(source.activeAthleteId) ? result : null
    },
    [commitAthlete, aimed, accepts],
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
      const source = aimed()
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
          athlete.id === source.activeAthleteId
            ? {
                ...athlete,
                focuses: keepWithin(update(athlete.focuses), athlete.focuses.length, FOCUS_HARD_LIMIT),
                audit: [entry, ...athlete.audit].slice(0, AUDIT_LIMIT),
              }
            : athlete,
        ),
      })
    },
    [commitStore, aimed],
  )

  /** Fest über die Lebensdauer: ein laufender Abgleich hält ihn über mehrere Zeichnungen. */
  const syncTarget = useMemo<SyncTarget>(
    () => ({
      read: latest,
      write: (next) => commitStore(next, { plain: true }),
      switchPool: () => {
        // Der Bestand eines anderen Kontos verlässt dieses Gerät — Rolle,
        // Branding und Exportdatum bleiben, sie gehören dem Gerät.
        const current = latest()
        void clearRestorePoints()
        commitStore({ ...emptyData(), role: current.role, branding: current.branding, lastExportAt: current.lastExportAt }, { plain: true, bare: true })
      },
    }),
    [commitStore, latest],
  )

  const value = useMemo<AppDataValue>(
    () => ({
      mode,
      data,
      role: store.role,
      setRole: (role) => commitStore({ ...everyone(), role }),
      athletes: athletesView,
      activeAthleteId: active.id,
      switchAthlete: (id) => {
        if (stored.athletes.some((a) => a.id === id)) {
          settle()
          commitStore({ ...everyone(), activeAthleteId: id })
        }
      },
      switchArea: (area) => {
        settle()
        const source = latest()
        if (area === 'coach') {
          commitStore({ ...source, role: 'coach', activeAthleteId: coachTarget(source.athletes, readCoachAthlete(), source.activeAthleteId) })
          return
        }
        const before = source.athletes.find((a) => a.id === source.activeAthleteId)
        if (before && !isOwnProfile(before)) writeCoachAthlete(before.id)
        const found = ownProfileOf(source.athletes)
        // Ohne eigenes Profil entsteht eines — ein neues, nie eine frühere Kennung.
        const base = found ?? { ...coachedAthlete(''), isSelf: true }
        const ready = found?.profile.onboardingCompletedAt != null
        const own = ready ? base : { ...base, profile: { ...base.profile, onboardingCompletedAt: base.profile.onboardingCompletedAt ?? new Date().toISOString() } }
        commitStore({
          ...source,
          role: 'solo',
          athletes: ready ? source.athletes : found ? source.athletes.map((a) => (a.id === own.id ? own : a)) : [...source.athletes, own],
          activeAthleteId: own.id,
        })
      },
      addAthlete: (name, options) => {
        const activate = options?.activate ?? true
        // Der jeweils letzte geschriebene Stand, nicht der zuletzt
        // gerenderte: zwei Athleten kurz hintereinander angelegt, und der
        // erste wäre sonst wieder weg.
        const source = everyone()
        const athlete = coachedAthlete(name)
        if (activate) settle()
        // Ein neu angelegter Athlet wird sofort der aktive: alles andere wäre
        // ein zusätzlicher Klick für den einzigen sinnvollen nächsten Schritt.
        commitStore({
          ...source,
          athletes: [...source.athletes, athlete],
          activeAthleteId: activate ? athlete.id : source.activeAthleteId,
        })
        return athlete.id
      },
      // Mehrfachaufnahme: EIN Schreibvorgang, der aktive Athlet bleibt.
      addAthletes: (names, disciplineId) => {
        if (names.length === 0) return 0
        const source = everyone()
        commitStore({ ...source, athletes: [...source.athletes, ...names.map((name) => coachedAthlete(name, disciplineId))] })
        return foreignHere() == null ? names.length : null
      },
      renameAthlete: (id, name) =>
        commitStore({
          ...everyone(),
          athletes: everyone().athletes.map((a) =>
            a.id === id ? { ...a, name: name.slice(0, 120) } : a,
          ),
        }),
      observations:
        store.athletes.find((a) => a.id === store.activeAthleteId)?.observations ?? [],
      addObservation: (entry) => {
        const current = aimed()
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
        const current = aimed()
        const now = new Date().toISOString()
        commitStore({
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
            // Nur dieser Eintrag: ein zweiter desselben Tags (von einem anderen Gerät) bleibt, bis der Abgleich beide zusammenführt.
            const rest = a.diary.filter((e) => e !== existing)
            return { ...a, diary: isEmptyEntry(merged) ? rest : [...rest, merged] }
          }),
        })
      },
      diaryFields: store.athletes.find((a) => a.id === store.activeAthleteId)?.diaryFields ?? [],
      setDiaryFields: (fields) => {
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId ? { ...a, diaryFields: fields } : a,
          ),
        })
      },
      workouts: store.athletes.find((a) => a.id === store.activeAthleteId)?.workouts ?? [],
      activities: store.athletes.find((a) => a.id === store.activeAthleteId)?.activities ?? [],
      shareCheckins: store.athletes.find((a) => a.id === store.activeAthleteId)?.shareCheckins ?? false,
      setShareCheckins: (on) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, shareCheckins: on } : a)) })
      },
      importActivities: (list) => {
        // Der eben gelaufene Lauf gehört zur laufenden Einheit, alles andere zur gewählten Person.
        const run = readActiveWorkout()
        const who = traineeOf(run && list.some((a) => a.id === `kydon-run-${run.startedAt}`) ? run.athleteId : undefined)
        const current = aimed()
        const active = current.athletes.find((a) => a.id === who)
        const have = new Set((active?.activities ?? []).map((a) => a.id))
        const fresh = list.filter((a) => !have.has(a.id))
        if (fresh.length === 0) return 0
        // Dieselbe Einheit, anders gelesen, ersetzt die alte, sonst stünde sie doppelt da.
        const again = new Set(replacedActivities(active?.activities ?? [], list).map((a) => a.id))
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === who ? { ...a, activities: [...a.activities.filter((x) => !again.has(x.id)), ...fresh].sort((x, y) => x.startedAt.localeCompare(y.startedAt)) } : a,
          ),
        })
        return accepts(who) ? fresh.length : null
      },
      importWorkouts: (list) => {
        const current = aimed()
        const active = current.athletes.find((a) => a.id === current.activeAthleteId)
        const have = new Set((active?.workouts ?? []).map((w) => w.id))
        const now = new Date().toISOString()
        // Ohne Dauer und RPE entsteht keine Tagebuch-Einheit: die Last käme sonst aus einer Schätzung.
        const fresh: StoredWorkout[] = list.filter((w) => !have.has(w.id)).map((w) => ({ ...w, diarySessionId: null, createdAt: now, updatedAt: now }))
        if (fresh.length === 0) return 0
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, workouts: [...a.workouts, ...fresh] } : a)) })
        return accepts(current.activeAthleteId) ? fresh.length : null
      },
      clearActivities: () => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, activities: [] } : a)) })
      },
      saveWorkout: (workout, opts) => {
        const earlier = refusing.current
        const who = traineeOf(opts?.athleteId ?? opts?.origin?.athleteId)
        const current = aimed()
        const now = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => {
            // Eine laufende oder vergessene Einheit gehört dem, der sie begonnen hat.
            if (a.id !== who) return a
            const previous = a.workouts.find((w) => w.id === workout.id) ?? null
            const sessionId = workout.diarySessionId ?? previous?.diarySessionId ?? newId()
            // RPE ausdrücklich «nicht erfasst»: beim Sichern einer vergessenen
            // Einheit, und weiter, solange sie ohne RPE gespeichert wird.
            const previousUnrated = !!previous?.diarySessionId && a.diary.some((e) => e.sessions.some((s) => s.id === previous.diarySessionId && s.rpeNotRecorded))
            const unrated = workout.rpe == null && (opts?.rpeNotRecorded === true || previousUnrated)
            // Eine bestehende Einheit behält ihre Art; eine neue folgt ihrer
            // Herkunft (`originKindOf`).
            const old = a.diary.flatMap((e) => e.sessions).find((s) => s.id === sessionId)
            const kind = old?.kind ?? originKindOf(a.trainingBlocks, opts?.origin)
            // Was nach dem Speichern steht; die Player-Einheit bleibt (`workoutDiary.ts`).
            const session = diarySessionAfterSave({ old, workout, previous, sessionId, kind, unrated, previousUnrated })
            // Die alte Tagebuch-Einheit weicht — auch wenn der Tag gewechselt hat.
            let diary = a.diary.map((e) => ({ ...e, sessions: e.sessions.filter((s) => s.id !== sessionId) }))
            if (session) {
              const existing = diary.find((e) => e.day === workout.day)
              diary = existing
                ? diary.map((e) => (e.day === workout.day ? { ...e, sessions: [...e.sessions, session], updatedAt: now } : e))
                : [...diary, { id: newId(), day: workout.day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [session], note: '', createdAt: now, updatedAt: now }]
            }
            diary = diary.filter((e) => !isEmptyEntry(e))
            const saved: StoredWorkout = { ...workout, diarySessionId: session ? sessionId : null, updatedAt: now }
            const trainingBlocks = !previous ? a.trainingBlocks : a.trainingBlocks.map((b) => (b.completions.some((c) => c.diarySessionId === previous.diarySessionId && c.sets?.length) ? { ...b, updatedAt: now, completions: b.completions.map((c) => (c.diarySessionId === previous.diarySessionId && c.sets ? { ...c, sets: correctedSets(c.sets, previous, saved) } : c)) } : b))
            const others = a.workouts.filter((w) => w.id !== workout.id)
            // Mit Bewegungsdaten: Grenzen im Gerätespeicher (R12.9) einhalten.
            return { ...a, diary, trainingBlocks, workouts: saved.exercises.some((ex) => ex.sets.some((x) => x.motion)) ? compactWorkoutsMotion([...others, saved]) : [...others, saved] }
          }),
        })
        return refusing.current === earlier ? Promise.resolve(null) : refusing.current
      },
      trainingBlocks: store.athletes.find((a) => a.id === store.activeAthleteId)?.trainingBlocks ?? [],
      planTemplates: store.athletes.find((a) => a.id === store.activeAthleteId)?.planTemplates ?? [],
      customExercises: store.athletes.find((a) => a.id === store.activeAthleteId)?.customExercises ?? [],
      saveCustomExercises: (list) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, customExercises: keepWithin(list, a.customExercises.length, 50) } : a)) })
      },
      savePlanTemplates: (list) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, planTemplates: keepWithin(list, a.planTemplates.length, 20) } : a)) })
      },
      saveTrainingBlock: (block) => {
        const current = aimed()
        const now = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, trainingBlocks: putBlock(a.trainingBlocks, block, now) } : a)),
        })
      },
      deleteTrainingBlock: (id) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, trainingBlocks: a.trainingBlocks.filter((b) => b.id !== id) } : a)) })
      },
      continueTrainingBlock: (id) => {
        const current = aimed()
        const now = new Date().toISOString()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, trainingBlocks: continueBlock(a.trainingBlocks, id, now) } : a)) })
      },
      addPlanReport: (athleteId, blockId, completion) => {
        const current = aimed()
        const now = new Date().toISOString()
        const owner = current.athletes.some((a) => a.id === athleteId) ? athleteId : current.activeAthleteId
        const entry = { ...completion, sets: (completion.sets as SetLogEntry[]).slice(0, MAX_SETS_PER_SESSION).map(withoutMotion) }
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === owner ? { ...a, trainingBlocks: a.trainingBlocks.map((b) => (b.id === blockId ? { ...b, completions: [...b.completions, entry], updatedAt: now } : b)) } : a)) })
      },
      completePlannedSession: ({ blockId, sessionId, day, durationMin, rpe, kind, hr, feedback, pain, planDay, sets, swaps, title, substitutions, result, note, athleteId }) => {
        // `athleteId`: eine von Hand gesicherte Einheit gehört dem, der sie begonnen hat.
        const owner = traineeOf(athleteId)
        const current = aimed()
        const now = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => {
            if (a.id !== owner) return a
            const block = a.trainingBlocks.find((b) => b.id === blockId)
            if (!block) return a
            const logged = (sets ?? []).slice(0, MAX_SETS_PER_SESSION)
            const diarySessionId = newId()
            // Bewegungsdaten (R12.9) stehen nur am Training, nicht doppelt an der Erledigung.
            const completion = { sessionId, day, durationMin, rpe, diarySessionId, avgHr: hr?.avg ?? null, maxHr: hr?.max ?? null, feedback: feedback ?? null, pain: pain ?? false, planDay: planDayFor(block, planDay ?? day, day), sets: logged.map(withoutMotion), swaps: (swaps ?? []).slice(0, 12), ...completionResultFields(result) }
            if (isRecordedCompletion(block, completion)) return a
            const session = { id: diarySessionId, kind, durationMin, rpe, note: planNote(sessionId, note) }
            const existing = a.diary.find((e) => e.day === day)
            const diary = existing
              ? a.diary.map((e) => (e.day === day ? { ...e, sessions: [...e.sessions, session], updatedAt: now } : e))
              : [...a.diary, { id: newId(), day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [session], note: '', createdAt: now, updatedAt: now }]
            // Sätze mit Wiederholungen auch ins Trainingslog (Verlauf, e1RM); die Last bleibt beim Tagebuch.
            const workout = workoutFromSets(logged, { id: newId(), day, title: title ?? '', diarySessionId, now, newId, legacyOf: catalogKeyOf })
            // Ersatz «auch künftig»: in den folgenden Einheiten tauschen, als neue Planversion (rücknehmbar).
            const withSubs = (b: StoredTrainingBlock) => (substitutions ?? []).reduce((acc, sub) => applySubstitution(acc, sub, { id: newId(), now, today: day }), b)
            return { ...a, diary, workouts: workout ? compactWorkoutsMotion([...a.workouts, workout]) : a.workouts, trainingBlocks: a.trainingBlocks.map((b) => (b.id === blockId ? withSubs({ ...b, completions: [...b.completions, completion], updatedAt: now }) : b)) }
          }),
        })
        return accepts(owner)
      },
      logFreeSession: ({ day, title, durationMin, rpe, kind, sets, result, note }) => {
        const who = traineeOf(readActiveWorkout()?.athleteId)
        const current = aimed()
        const now = new Date().toISOString()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => {
            if (a.id !== who) return a
            const diarySessionId = newId()
            // Die Notiz beginnt mit der Kennung «frei:Titel»; eine eigene Notiz hängt dahinter.
            const session = { id: diarySessionId, kind, durationMin, rpe, note: `frei:${title}${note?.trim() ? ` · ${note.trim()}` : ''}`.slice(0, 200), ...(result ?? {}) }
            const existing = a.diary.find((e) => e.day === day)
            const diary = existing
              ? a.diary.map((e) => (e.day === day ? { ...e, sessions: [...e.sessions, session], updatedAt: now } : e))
              : [...a.diary, { id: newId(), day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [session], note: '', createdAt: now, updatedAt: now }]
            const workout = workoutFromSets((sets ?? []).slice(0, MAX_SETS_PER_SESSION), { id: newId(), day, title, diarySessionId, now, newId, legacyOf: catalogKeyOf })
            return { ...a, diary, workouts: workout ? compactWorkoutsMotion([...a.workouts, workout]) : a.workouts }
          }),
        })
        return accepts(who)
      },
      decisions: store.athletes.find((a) => a.id === store.activeAthleteId)?.decisions ?? [],
      saveDecision: (decision) => {
        const current = aimed()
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
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, cockpit: { ...a.cockpit, ...patch } } : a)),
        })
      },
      motionEntries: store.athletes.find((a) => a.id === store.activeAthleteId)?.motionEntries ?? [],
      saveMotionEntry: (entry) => {
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId
              ? { ...a, motionEntries: keepMotionEntries(a.motionEntries ?? [], entry) }
              : a,
          ),
        })
        return accepts(current.activeAthleteId)
      },
      deleteMotionEntry: (id) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, motionEntries: (a.motionEntries ?? []).filter((m) => m.id !== id) } : a)) })
      },
      calibrations: store.athletes.find((a) => a.id === store.activeAthleteId)?.calibrations ?? [],
      saveCalibration: (record) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, calibrations: keepCalibrations(a.calibrations ?? [], record) } : a)) })
      },
      deleteCalibration: (id) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, calibrations: (a.calibrations ?? []).filter((c) => c.id !== id) } : a)) })
      },
      referenceReps: store.athletes.find((a) => a.id === store.activeAthleteId)?.referenceReps ?? [],
      saveReferenceReps: (record) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, referenceReps: keepReferences(a.referenceReps ?? [], record) } : a)) })
      },
      deleteReferenceReps: (id) => {
        const current = aimed()
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, referenceReps: (a.referenceReps ?? []).filter((r) => r.id !== id) } : a)) })
      },
      coachMaxAge: cleanMaxAgeSettings(store.athletes.find((a) => a.id === store.activeAthleteId)?.coachMaxAge ?? null),
      saveCoachMaxAge: (settings) => {
        const current = aimed()
        const clean = cleanMaxAgeSettings(settings)
        commitStore({ ...current, athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, coachMaxAge: clean } : a)) })
      },
      saveOwnBounds: (blockId, bounds) => {
        const current = aimed()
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
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, insightState: fn(a.insightState ?? []) } : a)),
        })
      },
      meals: store.athletes.find((a) => a.id === store.activeAthleteId)?.meals ?? [],
      saveMeal: (meal) => {
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, meals: [...a.meals.filter((m) => m.id !== meal.id), meal] } : a)),
        })
      },
      deleteMeal: (id) => {
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, meals: a.meals.filter((m) => m.id !== id) } : a)),
        })
      },
      nutrition: store.athletes.find((a) => a.id === store.activeAthleteId)?.nutrition ?? { pal: 1.55, weightRateBand: null },
      health: shownHealth ?? { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null },
      updateHealth: (fn) => {
        const current = aimed()
        // Der Zeitstempel wird HIER gesetzt, an der einen Stelle, durch die
        // jede Aenderung laeuft: der verschluesselte Abgleich braucht ihn fuer
        // Einstellungen, die selbst keinen tragen.
        const at = new Date().toISOString()
        const before = current.athletes.find((a) => a.id === current.activeAthleteId)
        if (!before) return
        const health = changeHealth(before.health, fn, at)
        commitStore({ ...current, athletes: current.athletes.map((a) => (a === before ? { ...a, health } : a)) })
        // Was der Trainer von einer widerrufenen Kategorie oder einem gelöschten Eintrag hat, muss auch weg.
        if (mode === 'demo' || !accepts(before.id)) return
        noteHealthChange(before.id, before.health, health)
      },
      peakWeeks: store.athletes.find((a) => a.id === store.activeAthleteId)?.peakWeeks ?? [],
      savePeakWeek: (week) => {
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) =>
            a.id === current.activeAthleteId ? { ...a, peakWeeks: [...a.peakWeeks.filter((w) => w.id !== week.id), week] } : a,
          ),
        })
      },
      dropMissingEntries: (entries, note) => {
        const current = aimed()
        const before = current.athletes.find((a) => a.id === current.activeAthleteId)
        if (!before) return
        if (mode !== 'demo' && accepts(before.id)) note(before.id, entries)
        commitStore({ ...current, athletes: current.athletes.map((a) => (a === before ? markEntriesGone(a, entries.map((m) => m.entryId), new Date().toISOString()) : a)) })
      },
      mergeHealthRecords: (athleteId, incoming) => {
        const current = latest()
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
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, peakWeeks: a.peakWeeks.filter((w) => w.id !== id) } : a)),
        })
      },
      saveNutrition: (patch) => {
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => (a.id === current.activeAthleteId ? { ...a, nutrition: { ...a.nutrition, ...patch } } : a)),
        })
      },
      deleteWorkout: (id) => {
        const current = aimed()
        commitStore({
          ...current,
          athletes: current.athletes.map((a) => {
            if (a.id !== current.activeAthleteId) return a
            const gone = a.workouts.find((w) => w.id === id)
            const diary = gone?.diarySessionId
              ? a.diary
                  .map((e) => ({ ...e, sessions: e.sessions.filter((s) => s.id !== gone.diarySessionId) }))
                  .filter((e) => !isEmptyEntry(e))
              : a.diary
            return { ...a, diary, workouts: a.workouts.filter((w) => w.id !== id) }
          }),
        })
      },
      deleteObservation: (id) => {
        const current = aimed()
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
          ...everyone(),
          athletes: everyone().athletes.map((a) => (a.id === id ? { ...a, consent } : a)),
        }),
      archiveAthlete: (id, archived) => {
        const remaining = store.athletes.filter((a) => a.id !== id && !a.archived)
        commitStore({
          ...everyone(),
          athletes: everyone().athletes.map((a) => (a.id === id ? { ...a, archived } : a)),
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
        if (!stored.athletes.some((a) => a.id === id)) return settle()
        const rest = latest().athletes.filter((a) => a.id !== id)
        if (rest.length === 0) return
        // Für den Abgleich vormerken — sonst holt er den Athleten vom Server zurück.
        // Sofort, nicht nachgeladen: wird die App jetzt geschlossen, muss die Marke stehen.
        // Nicht im Bestand eines anderen Kontos: sie löschte ihn dort nach der nächsten Anmeldung.
        if (!foreignHere()) {
        markAthleteDeleted(id)
        const gone = latest().athletes.find((a) => a.id === id)
        if (gone) {
          forgetReports(gone)
          // Die laufende Einheit der gelöschten Person geht mit ihr.
          const running = readActiveWorkout()
          if (running && samePerson(running, gone)) writeActiveWorkout(running.parent && !samePerson(running.parent, gone) ? running.parent : null)
          else if (running?.parent && samePerson(running.parent, gone)) writeActiveWorkout({ ...running, parent: undefined })
        }
        }
        commitStore({
          ...latest(),
          athletes: rest,
          activeAthleteId: id === stored.activeAthleteId ? rest[0].id : stored.activeAthleteId,
        })
      },
      loadReport,
      bodyWeightAt: (iso) => bodyWeightAt(data, iso),
      saveProfile: (patch) =>
        commitAthlete((current) => ({ ...current, profile: { ...current.profile, ...patch } })),
      saveBranding: (patch) => commitStore({ ...aimed(), branding: { ...store.branding, ...patch } }),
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
      recordForGroup: (testSlug, performedAt, begun, conditions, method = null) => {
        const current = getTest(testSlug)
        if (!current) return 0
        const source = aimed()
        const values = ownValues(goneRef.current, begun)
        let written = 0
        const saved = new Set<string>()
        const created = new Map<string, string>()
        const athletes = source.athletes.map((entryBefore) => {
          let athlete = entryBefore
          const input = values[athlete.id]
          if (!input || Object.keys(input).length === 0) return athlete
          // Eine Liste mit alten Punktwerten bleibt eine Messung nach der früheren Anleitung.
          const test = testOf(testSlug, input) ?? current
          // Unmögliche Werte erreichen den Bestand auf keinem Weg.
          if (hasErrors(crossIssues(input)) || Object.entries(input).some(([key, value]) => hasErrors(valueIssues(test, key, value)))) return athlete
          const pendingKey = `${athlete.id}|${testSlug}|${performedAt}`
          const pending = pendingId(pendingKey)
          if (pending) athlete = withoutResult(athlete, pending)
          const counts = accepts(athlete.id) ? 1 : 0
          // Doppeltes Speichern derselben Aktion: zählt als gespeichert, entsteht aber nicht neu.
          if (isRepeatSave(athlete.results, { testSlug, performedAt, values: input, attempts: [] })) {
            written += counts
            return athlete
          }
          const view = {
            branding: source.branding,
            profile: athlete.profile,
            biometrics: athlete.biometrics,
            assessments: athlete.assessments,
            results: athlete.results,
          }
          const context = {
            bodyWeightKg: bodyWeightAt(view, performedAt),
            ageYears: ageAt(athlete.profile.birthDate, performedAt),
            sex: athlete.profile.sex,
          }
          const metrics = deriveMetrics(test, input, context)
          // Ohne Leitwert entstünde ein leeres Ergebnis.
          if (primaryValue(test, input, metrics) == null) return athlete
          const result: StoredResult = {
            id: pending ?? newId(),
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
            protocol: { ...EMPTY_PROTOCOL, version: isFormerMeasure(testSlug, input) ? null : revisedVersionOf(testSlug), method },
            notes: undefined,
            photo: null,
            deriveVersion: DERIVE_VERSION,
            createdAt: new Date().toISOString(),
          }
          saved.add(athlete.id)
          if (counts) created.set(pendingKey, result.id)
          result.reference = referenceStampOf(result, ratingContextOf(athlete.profile)) ?? undefined
          written += counts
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
        // Auch ohne neuen Wert schreiben: eine Wiederholung nach vollem Speicher
        // darf erst «gespeichert» heissen, wenn sie wirklich auf dem Gerät liegt.
        // Auch, was der Bestand niemandem mehr zuordnen kann: Nur dort wird daraus eine Sicherung (`refuse`).
        if ((written > 0 || athletes.some((a, i) => a !== source.athletes[i])) && !commitStore({ ...source, athletes, testDays: clearSkipped(source.testDays, saved, testSlug, resultDay(performedAt)) })) {
          keepUnsaved(created)
          return 0
        }
        return written
      },
      recordKioskResult: (begunWith, testSlug, performedAt, res, conditions, method = null) => {
        const test = getTest(testSlug)
        const source = aimed()
        const athleteId = goneRef.current.renamed[begunWith] ?? begunWith
        const pendingKey = `${athleteId}|${testSlug}|${performedAt}`
        const pending = pendingId(pendingKey)
        const stored = source.athletes.find((a) => a.id === athleteId)
        const athlete = stored && pending ? withoutResult(stored, pending) : stored
        if (!test || !athlete || res.attempts.length === 0) return false
        if (Object.entries(res.values).some(([key, value]) => hasErrors(valueIssues(test, key, value)))) return false
        if (isRepeatSave(athlete.results, { testSlug, performedAt, values: res.values, attempts: res.attempts })) return commitStore(source)
        const view = {
          branding: source.branding,
          profile: athlete.profile,
          biometrics: athlete.biometrics,
          assessments: athlete.assessments,
          results: athlete.results,
        }
        const context = {
          bodyWeightKg: bodyWeightAt(view, performedAt),
          ageYears: ageAt(athlete.profile.birthDate, performedAt),
          sex: athlete.profile.sex,
        }
        const metrics = deriveMetrics(test, res.values, context)
        const result: StoredResult = {
          id: pending ?? newId(),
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
          protocol: { ...EMPTY_PROTOCOL, version: revisedVersionOf(testSlug), method, invalidAttempts: res.invalidIndexes.map((index) => ({ index, reason: '' })) },
          notes: undefined,
          photo: null,
          deriveVersion: DERIVE_VERSION,
          createdAt: new Date().toISOString(),
        }
        result.reference = referenceStampOf(result, ratingContextOf(athlete.profile)) ?? undefined
        const entry: ValidatedAudit = {
          id: newId(),
          at: new Date().toISOString(),
          action: 'created',
          entity: 'result',
          entityId: result.id,
          label: test.name.de,
        }
        const ok = commitStore({
          ...source,
          testDays: clearSkipped(source.testDays, new Set([athleteId]), testSlug, resultDay(performedAt)),
          athletes: source.athletes.map((a) =>
            a.id === athleteId
              ? { ...athlete, results: [result, ...athlete.results].sort((x, y) => y.performedAt.localeCompare(x.performedAt)), audit: [entry, ...athlete.audit].slice(0, AUDIT_LIMIT) }
              : a,
          ),
        })
        // Für jemanden, den der Bestand nicht mehr annimmt, liegt eine Sicherung da (`refuse`).
        if (!accepts(athleteId)) return false
        if (!ok) keepUnsaved(new Map([[pendingKey, result.id]]))
        return ok
      },
      setResultPhoto: (id, dataUrl) => {
        const data = viewOf(aimed())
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
        const data = viewOf(aimed())
        const previous = data.results.find((r) => r.id === id)
        if (!previous) return null
        const test = testOf(previous.testSlug, patch.values ?? previous.values)
        if (!test) return null

        const performedAt = patch.performedAt ?? previous.performedAt
        const values = patch.values ?? previous.values
        // Alter und Geschlecht gehören zur Messung: ein später geändertes
        // Profil schreibt sie nicht still um. Nur ein neues Messdatum
        // rechnet das Alter neu.
        const context = {
          bodyWeightKg: bodyWeightAt(data, performedAt),
          ageYears:
            performedAt === previous.performedAt
              ? previous.ageYears
              : (ageAt(data.profile.birthDate, performedAt) ?? previous.ageYears),
          sex: previous.sex,
        }
        const metrics = deriveMetrics(test, values, context)
        const next: StoredResult = {
          ...previous,
          ...attemptsAfterEdit(previous, values),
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
          deriveVersion: DERIVE_VERSION,
        }
        // Abgeschaltete Kennzahlen: der gespeicherte Wert bleibt stehen.
        next.metrics = carryRetiredMetrics(previous, next)
        next.reference = referenceStampAfterEdit(previous, next, ratingContextOf(data.profile))

        commitAthlete((current) => upsertResult(current, next), {
          action: 'edited',
          entity: 'result',
          entityId: id,
          label: test.name.de,
        })
        return next
      },
      deleteResult: (id) => {
        const data = viewOf(aimed())
        const removed = data.results.find((r) => r.id === id)
        commitAthlete((current) => removeResult(current, id), {
          action: 'deleted',
          entity: 'result',
          entityId: id,
          label: removed ? (getTest(removed.testSlug)?.name.de ?? removed.testSlug) : '',
        })
      },
      testDays: store.testDays,
      saveTestDay: (wanted) => {
        const current = aimed()
        const day = withIds(wanted, (id) => goneRef.current.renamed[id] ?? id)
        const exists = current.testDays.some((d) => d.id === day.id)
        commitStore({
          ...current,
          testDays: exists
            ? current.testDays.map((d) => (d.id === day.id ? day : d))
            : [...current.testDays, day],
        })
      },
      deleteTestDay: (id) => {
        const current = aimed()
        // Nur die Planung verschwindet. Die Messwerte des Tages liegen bei den
        // Athleten und bleiben — ein gelöschter Plan darf keine Daten mitnehmen.
        commitStore({ ...current, testDays: current.testDays.filter((d) => d.id !== id) })
      },
      // Aus einem Fenster, dessen Konto hier nicht mehr angemeldet ist, geht nichts hinaus; gefragt wird im Augenblick des Ausgebens.
      // Nachgeladen: der Start braucht die Übergabe nicht.
      exportAthleteJson: async (athleteId) => {
        const { exportAthlete } = await import('./handover')
        return foreignHere() === 'window' ? null : exportAthlete(everyone(), athleteId)
      },
      importAthleteJson: async (json) => {
        const { importAthlete } = await import('./handover')
        const outcome = importAthlete(json, latest())
        // Vor einem fremden Bestand nichts dazulegen: die Datei gehört nicht zu ihm.
        if (outcome.quarantine.length > 0 && !foreignHere()) void import('./quarantine').then((m) => m.keepInQuarantine(outcome.quarantine))
        if (outcome.ok && outcome.data) {
          setGone(NOBODY)
          commitStore(outcome.data)
        }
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
      removeHere: async () => {
        const user = storedUser()?.id
        if (!user || foreignHere()) return false
        // Was während des Sicherns dazukommt, muss mit hinein.
        for (let before: string | null = null; ; ) {
          const data = storeRef.current
          const at = new Date().toISOString()
          const kept = isUntouched(data) || (await keepUnsent({ at, count: data.athletes.reduce((n, a) => n + LIST_AREAS.reduce((m, area) => m + listOf(a, area).length, 0), data.testDays.length), user, owner: printOf(user), print: at }, data))
          if (storedUser()?.id !== user || foreignHere()) {
            if (kept) await dropUnsent(at)
            return false
          }
          if (before) await dropUnsent(before)
          if (!kept) return false
          if (storeRef.current === data) break
          before = at
        }
        value.resetAll(true)
        return true
      },
      resetAll: (keepCopies = false) => {
        const here = foreignHere()
        if (here === 'window') return
        const user = storedUser()?.id ?? readSyncOwner()
        // Was hier für andere Konten wartet, bleibt: ihr Platz (`place.ts`) und ihre Sicherungen.
        const mine = readUnsent(user)
        const others = slotsOf([...copiesOfOthers(user), ...(keepCopies ? mine : [])])
        const before = storeRef.current.athletes
        const fresh = emptyData()
        setGone(NOBODY)
        storeRef.current = fresh
        if (here === 'store') {
          // Der Bestand gehört einem anderen: von diesem Konto liegen hier nur Sicherungen.
          for (const copy of mine) void dropUnsent(copy.at)
        } else {
          // Zuerst: ein Abgleich, der gerade läuft — auch in einem anderen Tab —,
          // hielte den leeren Bestand sonst für lauter gelöschte Angaben. Das
          // Gerät ist leer, das Konto nicht.
          const synced = hasSynced()
          forgetSharedState()
          const owner = readSyncOwner()
          if (owner) {
            rememberWithdrawals(before, owner)
            leaveDeletions(owner, before)
            // Von selbst kommt nichts zurück: erst sagt jemand, was mit der Kopie im Konto geschieht. Ist sie es, die schon
            // gelöscht ist, war das hier die Antwort.
            if (askingFirst(owner) === 'server') answeredFirst(owner)
            else if (synced) askFirst(owner, 'device')
            // Hier ist nun niemand mehr, der zu trennen wäre.
            forgetApart(owner)
          }
          // Nur mit dem eigenen Bestand: Meldungen und angefangene Gruppentests eines anderen Kontos gehören ihm.
          forgetReports()
          clearData()
          forgetQuarantine()
          forgetGroupDrafts()
          lastRawRef.current = null
          void clearBackup(user, others)
        }
        forgetUnsent((copy) => keepCopies || copy.user !== user)
        setStore(fresh)
        setStorageBlocked(false)
      },
      foreign,
      refused,
      gone,
      refusedGone,
      settle: goOn,
      screenOpened,
      beginOwnStore: async () => {
        // Was noch unterwegs ist, zuerst: eine abgewiesene Eingabe, die Wiederherstellung beim Start.
        await Promise.all([refusing.current, recovering.current])
        const settled = await import('./parkedStore').then((m) => m.settlePlace()).catch(() => false)
        // Wie beim Start: die App liest ihren Bestand genau einmal, und erst danach.
        if (settled) window.location.reload()
        return settled
      },
      store: stored,
      currentStore: () => storeRef.current,
      syncTarget,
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
          ...everyone(),
          athletes: everyone().athletes.map((a) =>
            a.id === active.id ? { ...a, notes: notes.slice(0, 4000) } : a,
          ),
        }),
      audit: active.audit,
      exportJson: () => exportData(foreignHere() === 'window' ? emptyData() : stored, undefined, ownerPrint(), foreignHere() ? [] : olderEntries()),
      backupDue: backupReminder(stored),
      markExported: () => commitStore({ ...everyone(), lastExportAt: new Date().toISOString() }),
      recoveredAt,
      restoreBackup: async (backup, plan, selected) => {
        const at = new Date().toISOString()
        const before = latest()
        if (foreignHere()) {
          refuse(before, before)
          return 'changed'
        }
        const { data: next, applied } = applyRestore(before, backup, plan, selected, at)
        // Erst die Sicherung, dann die Änderung.
        if (!(await writeRestorePoint({ at, before, applied }))) return 'no_backup'
        // Während des Sicherns kann der Abgleich gespeichert haben.
        if (latest() !== before) {
          await dropRestorePoint(at)
          return 'changed'
        }
        for (const a of applied) if (a.area === 'person') unmarkAthleteDeleted(a.id)
        // Zurückgeholt ist nicht mehr verschwunden.
        setGone(NOBODY)
        if (commitStore(next)) {
          // Gemerkte Beschwerden gehen mit auf die Person, die jetzt hier die eigene ist.
          followRestore(before.athletes, next)
          return 'done'
        }
        // Kein Platz: der Stand davor bleibt der gültige.
        commitStore(before, { plain: true })
        await dropRestorePoint(at)
        return 'storage_full'
      },
      undoRestore: async () => {
        const point = await lastRestorePoint()
        if (!point || foreignHere()) return null
        const current = latest()
        const { data: next, undone, kept } = undoRestore(current, point.before, point.applied)
        for (const a of point.applied) if (a.area === 'person' && !next.athletes.some((x) => x.id === a.id) && current.athletes.some((x) => x.id === a.id)) markAthleteDeleted(a.id)
        setGone(NOBODY)
        if (!commitStore(next)) return null
        followRestore(current.athletes, next)
        await dropRestorePoint(point.at)
        return { undone, kept }
      },
      storageBlocked,
      unsavedResults,
      unsavedOf,
      discardUnsaved,
      overtaken,
      isOvertaken,
    }),
    [mode, data, stored, store, gone, refusedGone, settle, goOn, screenOpened, setGone, everyone, aimed, accepts, traineeOf, athletesView, active.id, active.focuses, shownHealth, initial.report, recordResult, commitAthlete, commitFocuses, commitStore, syncTarget, storageBlocked, unsavedResults, keepUnsaved, pendingId, unsavedOf, discardUnsaved, overtaken, isOvertaken, loadReport, recoveredAt, foreign, refused, refuse, refusing, latest],
  )

  // Die Zählung hängt an den Aktionen, nicht an den Bildschirmen — siehe
  // trackedActions.ts. Ohne Einwilligung ist jede Hülle ein Durchreichen.
  const tracked = useMemo(() => withTracking(value), [value])

  return <AppDataContext.Provider value={tracked}>{children}</AppDataContext.Provider>
}

export function useAppData() {
  const context = useContext(AppDataContext)
  if (!context) throw new Error('useAppData muss innerhalb von <AppDataProvider> benutzt werden')
  return context
}
