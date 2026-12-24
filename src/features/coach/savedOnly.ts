import { resultDay } from '@/domain/diary'
import type { StoredAthlete } from '@/lib/store/localStore'

/** Zählen und «gemessen» melden nur, was wirklich auf dem Gerät liegt. */
export function savedOnly(athletes: StoredAthlete[], unsaved: ReadonlySet<string>): StoredAthlete[] {
  if (unsaved.size === 0) return athletes
  return athletes.map((a) => (a.results.some((r) => unsaved.has(r.id)) ? { ...a, results: a.results.filter((r) => !unsaved.has(r.id)) } : a))
}

export const hasUnsaved = (athlete: StoredAthlete, slug: string, day: string, unsaved: ReadonlySet<string>): boolean =>
  unsaved.size > 0 && athlete.results.some((r) => r.testSlug === slug && resultDay(r.performedAt) === day && unsaved.has(r.id))
