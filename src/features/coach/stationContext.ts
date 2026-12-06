import type { ValidatedTestDay } from '@/lib/store/schema'
import { toDay } from '@/domain/diary'

/** Ein Stationslink bindet Teilnehmer und Bedingungen an genau einen Testtag. */
export function stationContext(days: readonly ValidatedTestDay[], id: string | null, slug: string, date: string) {
  const matching = days.filter((plan) => plan.testSlugs.includes(slug) && (id == null ? plan.plannedOn === date : plan.id === id))
  const plan = matching.length === 1 ? matching[0] : null
  const day = plan?.plannedOn ?? date
  // Tagesvergleich im Bestand verwendet das ISO-Datum in UTC.
  const time = new Date(`${day}T12:00:00Z`)
  const validDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(time.getTime()) && toDay(time) === day
  const conflict = matching.length > 1 || (id != null && plan == null)
  return { plan, day, performedAt: validDay ? time.toISOString() : null, conflict }
}

export function stationLink(route: 'kiosk' | 'gruppentest', slug: string, day: string, id?: string) {
  const params = new URLSearchParams({ test: slug, tag: day })
  if (id) params.set('testtag', id)
  return `/trainer/${route}?${params.toString()}`
}
