import type { StoredHealth } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'

// Eigene Datei: das Wiederherstellen steht im Startpaket, der Rest von `health.ts` wird nachgeladen.

/** Welche Liste zu welcher Kategorie gehört. Eine Stelle, damit der Widerruf nichts übersieht. */
export const LIST_OF: Record<HealthCategory, keyof StoredHealth> = {
  lab: 'labs',
  symptoms: 'symptoms',
  cycle: 'cycle',
  selfImage: 'selfImage',
  meds: 'meds',
  photos: 'photos',
}

/** Listen, deren Einwilligung widerrufen ist: aus einer Sicherung kommt dorthin nichts zurück. */
export function withdrawnLists(health: StoredHealth): ReadonlySet<string> {
  return new Set(health.consents.filter((c) => c.withdrawnAt != null).map((c) => LIST_OF[c.category]))
}
