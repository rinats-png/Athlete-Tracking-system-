import { answerConsent, changeHealth } from '../src/domain/health'
import { markDeletions } from '../src/domain/syncRecords'
import type { StoredData } from '../src/lib/store/localStore'
import { parseStoredData, type HealthCategory } from '../src/lib/store/schema'
import { keepMemory } from '../src/lib/supabase/healthMemory'
import { noteHealthChange } from '../src/lib/supabase/retractionQueue'
import { missingToAsk, noteMissingDropped, splitMissing, type MissingEntry } from '../src/lib/supabase/healthMissing'
import { wantBack } from '../src/lib/supabase/healthRun'
export { writeHealthRun } from '../src/lib/supabase/healthRun'
import { markEntriesGone } from '../src/lib/health/sync'

/**
 * Was `syncKern.ts` vom Abgleich bündelt: der unveränderte Quelltext der App.
 * Kein Prüffall und kein Teil des Baus.
 */
export { chooseSelf, disputeSelf, countPending, resolveConflict, syncOnce, takeBackDeletion, waitingForOwner } from '../src/lib/supabase/sync'
export { claimStore, leaveDeletions, markAthleteDeleted, openTabFor, readSyncState, unmarkAthleteDeleted } from '../src/lib/supabase/syncState'
export { aiConsentState, grantAiConsent, retryPendingWithdrawal, withdrawAiConsent } from '../src/lib/aiConsent'
export * as nebenwege from './ausgehendEingang'
export { sharePayload } from '../src/lib/health/share'
export { setSensitiveConsent } from '../src/lib/supabase/sensitiveConsent'
export { syncHealthOnce } from '../src/lib/supabase/healthSync'
export { healthSeen } from '../src/lib/supabase/healthKnown'
export { getSupabase } from '../src/lib/supabase/client'
export { mergeHealth } from '../src/lib/health/sync'
export { olderEntries, readSyncBase } from '../src/lib/supabase/syncBase'
export { settleSyncBase } from '../src/lib/store/nextSyncBase'
export { readUnsent, unsentData } from '../src/lib/store/unsent'
export { markDeletions } from '../src/domain/syncRecords'
export { trackDays } from '../src/domain/trackDays'
export { newId } from '../src/lib/store/localStore'
export { settlePlace } from '../src/lib/store/parkedStore'
export { loadData } from '../src/lib/store/localStore'
export { emptyData, parseStoredData } from '../src/lib/store/schema'
export { chooseSensitiveConsent, readSensitiveConsent, readSensitiveMode, removalOpen } from '../src/lib/sensitiveConsent'
export { fromFile } from '../src/domain/health'
export { keepMemory, readMemory, rememberWithdrawals } from '../src/lib/supabase/healthMemory'
export { takeOverSofort } from '../src/lib/store/legacySofort'
export { dropPending } from '../src/lib/supabase/healthSync'
export { dropServerCopy } from '../src/lib/supabase/serverCopy'
export { noteUnowned, placeDue } from '../src/lib/store/place'
export { arrive, answer } from '../src/lib/store/unowned'
export { isUnowned, occupant, readLeft } from '../src/lib/supabase/syncState'

/** Die Antwort auf «Gilt diese Einwilligung noch?», wie der Knopf im Gesundheitsprofil (`updateHealth`). */
export function beantworteZusage(athleteId: string, category: HealthCategory, gilt: boolean): void {
  const before = parseStoredData(JSON.parse(localStorage.getItem('kydon.data.v1')!)).data!
  const at = new Date().toISOString()
  const next: StoredData = { ...before, athletes: before.athletes.map((a) => (a.id === athleteId ? { ...a, health: changeHealth(a.health, (h) => answerConsent(h, category, gilt, at), at) } : a)) }
  localStorage.setItem('kydon.data.v1', JSON.stringify(keepMemory(before, markDeletions(before, next))))
  const health = (d: StoredData) => d.athletes.find((a) => a.id === athleteId)!.health
  noteHealthChange(athleteId, health(before), health(next))
}

const bestand = (): StoredData => parseStoredData(JSON.parse(localStorage.getItem('kydon.data.v1')!)).data!
/** Wonach «Auf diesem Gerät fehlen n Einträge» fragt. */
export const fehlende = (athleteId: string): string[] => missingToAsk(bestand().athletes.find((a) => a.id === athleteId)!).map((m) => m.entryId).sort()
/** Dasselbe, wie es auf dem Bildschirm steht: mit der Fassung jeder Zeile. */
export const gefragt = (athleteId: string): MissingEntry[] => missingToAsk(bestand().athletes.find((a) => a.id === athleteId)!)
/**
 * Die Antwort darauf, wie die Knöpfe in `MissingQuestion.tsx`; `umgestellt`: bei diesen Einträgen das Kreuz umgestellt,
 * `ask`: was auf dem Bildschirm stand, als der Mensch antwortete.
 */
export function beantworteFehlende(athleteId: string, holen: boolean, umgestellt: string[] = [], ask = gefragt(athleteId)): void {
  if (holen) return wantBack(athleteId, ask.map((m) => m.row))
  const { drop, keep } = splitMissing(ask.map((m) => [m]), new Map(ask.flatMap((m) => (umgestellt.includes(m.entryId) ? [[m.row, { at: m.at, drop: !m.sure }]] : []))))
  if (keep.length > 0) wantBack(athleteId, keep.map((m) => m.row))
  noteMissingDropped(athleteId, drop)
  const before = bestand()
  localStorage.setItem('kydon.data.v1', JSON.stringify({ ...before, athletes: before.athletes.map((a) => (a.id === athleteId ? markEntriesGone(a, drop.map((m) => m.entryId), new Date().toISOString()) : a)) }))
}
export { storedText } from '../src/lib/store/localStore'
export { dropHealthOnServer } from '../src/lib/supabase/healthSync'
export { allowHealth, readHealthProof } from '../src/lib/supabase/healthWithdrawal'
export { moveState, previewMove, requestPerson } from '../src/lib/supabase/personMove'
export { answerSelf } from '../src/lib/supabase/healthSelf'
export { decideTrainerDeleted, readTrainerDeleted } from '../src/lib/supabase/trainerDeleted'
