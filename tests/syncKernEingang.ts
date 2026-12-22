import { answerConsent, changeHealth, newWithdrawals } from '../src/domain/health'
import { markDeletions } from '../src/domain/syncRecords'
import type { StoredData } from '../src/lib/store/localStore'
import { parseStoredData, type HealthCategory } from '../src/lib/store/schema'
import { keepMemory } from '../src/lib/supabase/healthMemory'
import { noteRetraction } from '../src/lib/supabase/shareRetraction'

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
  for (const c of newWithdrawals(health(before), health(next))) noteRetraction(athleteId, c)
}
