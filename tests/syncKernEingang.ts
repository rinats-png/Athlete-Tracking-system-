import { answerConsent, changeHealth } from '../src/domain/health'
import { markDeletions } from '../src/domain/syncRecords'
import type { StoredData } from '../src/lib/store/localStore'
import { parseStoredData, type HealthCategory } from '../src/lib/store/schema'
import { keepMemory } from '../src/lib/supabase/healthMemory'
import { noteHealthChange } from '../src/lib/supabase/retractionQueue'
import { missingToAsk, noteMissingDropped, splitMissing } from '../src/lib/supabase/healthMissing'
import { wantBack } from '../src/lib/supabase/healthRun'
import { markEntriesGone } from '../src/lib/health/sync'

/**
 * Was `syncKern.ts` vom Abgleich bündelt: der unveränderte Quelltext der App.
 * Kein Prüffall und kein Teil des Baus.
 */
export { countPending, resolveConflict, syncOnce } from '../src/lib/supabase/sync'
export { claimStore, markAthleteDeleted, openTabFor, readSyncState, releaseStore, unmarkAthleteDeleted } from '../src/lib/supabase/syncState'
export { aiConsentState, grantAiConsent, retryPendingWithdrawal, withdrawAiConsent } from '../src/lib/aiConsent'
export * as nebenwege from './ausgehendEingang'
export { sharePayload } from '../src/lib/health/share'
export { setSensitiveConsent } from '../src/lib/supabase/sensitiveConsent'
export { syncHealthOnce } from '../src/lib/supabase/healthSync'
export { mergeHealth } from '../src/lib/health/sync'
export { readSyncBase } from '../src/lib/supabase/syncBase'
export { readUnsent, unsentData } from '../src/lib/store/unsent'
export { markDeletions } from '../src/domain/syncRecords'
export { emptyData, parseStoredData } from '../src/lib/store/schema'
export { chooseSensitiveConsent, readSensitiveConsent, readSensitiveMode, removalOpen } from '../src/lib/sensitiveConsent'
export { fromFile } from '../src/domain/health'
export { keepMemory } from '../src/lib/supabase/healthMemory'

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
/** Die Antwort darauf, wie die Knöpfe in `MissingQuestion.tsx`; `umgestellt`: bei diesen Einträgen das Kreuz umgestellt. */
export function beantworteFehlende(athleteId: string, holen: boolean, umgestellt: string[] = []): void {
  const before = bestand()
  const ask = missingToAsk(before.athletes.find((a) => a.id === athleteId)!)
  if (holen) return wantBack(athleteId, ask.map((m) => m.row))
  const { drop, keep } = splitMissing(ask, new Set(ask.flatMap((m) => (umgestellt.includes(m.entryId) ? [m.row] : []))))
  if (keep.length > 0) wantBack(athleteId, keep.map((m) => m.row))
  const ids = drop.map((m) => m.entryId)
  localStorage.setItem('kydon.data.v1', JSON.stringify({ ...before, athletes: before.athletes.map((a) => (a.id === athleteId ? markEntriesGone(a, ids, new Date().toISOString()) : a)) }))
  noteMissingDropped(athleteId, ids)
}
