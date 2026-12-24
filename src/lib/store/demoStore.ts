import type { StoredAthlete, StoredData } from './localStore'
import { APART, SETUP, isDemoOnly, sameAs } from './placeholder'
import { LIST_AREAS } from '@/domain/syncRecords'

/** Beim Laden der Beispieldaten entstanden, oder von {@link isDemoOnly} geprüft. */
const DEMO_APART = new Set<string>([...APART, ...LIST_AREAS, 'health', 'deletions'])

/**
 * Ein Bestand, in dem nichts steht als die Beispieldaten. Strenger als
 * {@link isDemoOnly}, das nur Einträge ansieht: Auch ein Name oder eine Angabe im
 * Profil gehört schon jemandem. `demo`: die Beispieldaten von heute.
 */
export function isDemoStore(data: StoredData, demo: StoredData): boolean {
  const { organisation, logoDataUrl, footer } = data.branding
  const seed = demo.athletes[0]
  // Der Wettkampf liegt vom Tag des Ladens an gerechnet voraus.
  const profile = (a: StoredAthlete) => ({ ...a.profile, competition: a.profile.competition?.name })
  return (
    data.testDays.length === 0 &&
    !organisation && !logoDataUrl && !footer &&
    data.athletes.every((a) => isDemoOnly(a) && a.health.trainingKcalPerDay == null && sameAs(seed, a, DEMO_APART) && sameAs(profile(seed), profile(a), SETUP))
  )
}
