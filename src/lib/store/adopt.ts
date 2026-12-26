import type { StoredAthlete, StoredData } from './localStore'
import { isKept } from './replacedCopy'
import { holdsNoRecords, isBlankPlaceholder, noneIn } from './placeholder'
import { emptyAthlete } from './schema'
import { teamOfStore } from './teamOrigin'

/**
 * Athleten vom Server in den Bestand aufnehmen. Eigene Datei, damit sie erst
 * mit dem Abgleich geladen wird und nicht im Startpaket liegt.
 */

/** Stand des Einstiegs und Anzeige gehören zum Gerät, nicht zur Person. */
const DEVICE_FIELDS = ['onboardingCompletedAt', 'onboardingStep', 'locale', 'unitSystem']

/** Hier selbst Eingetragenes im Profil, das beim Server anders (oder nicht) steht. */
function differsInProfile(a: StoredAthlete, server?: StoredAthlete): boolean {
  const blank = emptyAthlete().profile as Record<string, unknown>
  const theirs = (server?.profile ?? {}) as Record<string, unknown>
  return Object.entries(a.profile).some(([key, value]) => {
    const text = JSON.stringify(value)
    return !DEVICE_FIELDS.includes(key) && text !== JSON.stringify(blank[key]) && text !== JSON.stringify(theirs[key])
  })
}

/**
 * Trägt nichts selbst Eingetragenes, das verloren ginge: Der Athlet vom Server
 * darf ihn ohne Rückfrage ersetzen. Strenger als {@link isBlankPlaceholder}.
 * Gesundheitsangaben prüft {@link carriesHealth}.
 */
export const isReplaceable = (a: StoredAthlete, server?: StoredAthlete): boolean =>
  isBlankPlaceholder(a) &&
  !a.notes &&
  !differsInProfile(a, server) &&
  a.consent.grantedAt == null &&
  noneIn([a.activities, a.trainingBlocks, a.planTemplates, a.customExercises, a.focuses])

/** Gesundheitsangaben und Peak Weeks stehen in keinem Dokument und überstehen den Ersatz. */
export const carriesHealth = (a: StoredAthlete): boolean => a.peakWeeks.length > 0 || Object.values(a.health).some((v) => (Array.isArray(v) ? v.length > 0 : v != null))

/**
 * `refused`: dort steht inzwischen etwas, das nicht ersetzt werden darf.
 * `take`: Für diesen Athleten hat der Mensch den Serverstand gewählt.
 */
export function adoptAthletes(current: StoredData, incoming: StoredAthlete[], take?: string): { store: StoredData; refused: string[] } {
  const refused: string[] = []
  const fresh: StoredAthlete[] = []
  for (const a of incoming) {
    const mine = current.athletes.find((x) => x.id === a.id)
    if (!mine) fresh.push(a)
    else if (isReplaceable(mine, a) || (take === a.id && (isBlankPlaceholder(mine) || holdsNoRecords(mine) || isKept(mine)))) {
      // In ein Team gehen eigene Gesundheitsangaben nie mit: Sie liegen dann nur in der Kopie.
      fresh.push(teamOfStore() != null && carriesHealth(mine) ? a : { ...a, health: mine.health, peakWeeks: mine.peakWeeks })
    }
    else refused.push(a.id)
  }
  if (fresh.length === 0) return { store: current, refused }
  // Ein leerer Platzhalter (frischer Bestand) weicht, sobald echte
  // Athleten kommen — sonst stünde neben dem Teambestand ein namenloser.
  const kept = current.athletes.filter((a) => !fresh.some((f) => f.id === a.id) && (!isReplaceable(a) || carriesHealth(a)))
  const athletes = [...kept, ...fresh]
  const active = athletes.find((a) => a.id === current.activeAthleteId)
  const activeAthleteId = active && !isBlankPlaceholder(active) ? active.id : fresh[0].id
  return { store: { ...current, athletes, activeAthleteId }, refused }
}

/**
 * Geholtes gilt erst als übernommen, wenn es auf dem Gerät liegt. Passt es nicht
 * in den Speicher, bleibt der alte Stand und alles gilt als abgelehnt: Sonst
 * ginge nach dem Neustart der alte Stand ohne Rückfrage über den neuen.
 */
export function adoptSaved(current: StoredData, incoming: StoredAthlete[], adopt: typeof adoptAthletes, save: (next: StoredData) => boolean): { store: StoredData; refused: string[] } {
  const result = adopt(current, incoming)
  return result.store === current || save(result.store) ? result : { store: current, refused: incoming.map((a) => a.id) }
}
