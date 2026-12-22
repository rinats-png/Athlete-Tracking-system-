/**
 * Was `syncKern.ts` vom Abgleich bündelt: der unveränderte Quelltext der App.
 * Kein Prüffall und kein Teil des Baus.
 */
export { countPending, resolveConflict, syncOnce } from '../src/lib/supabase/sync'
export { markAthleteDeleted, readSyncState, releaseStore } from '../src/lib/supabase/syncState'
export { setSensitiveConsent } from '../src/lib/supabase/sensitiveConsent'
export { syncHealthOnce } from '../src/lib/supabase/healthSync'
export { mergeHealth } from '../src/lib/health/sync'
export { readSyncBase } from '../src/lib/supabase/syncBase'
export { readUnsent, unsentData } from '../src/lib/store/unsent'
export { markDeletions } from '../src/domain/syncRecords'
export { emptyData, parseStoredData } from '../src/lib/store/schema'
export { chooseSensitiveConsent, readSensitiveConsent, readSensitiveMode, removalOpen } from '../src/lib/sensitiveConsent'
