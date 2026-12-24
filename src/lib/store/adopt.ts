import type { StoredAthlete, StoredData } from './localStore'
import { isBlankPlaceholder, noneIn } from './placeholder'

/**
 * Athleten vom Server in den Bestand aufnehmen. Eigene Datei, damit sie erst
 * mit dem Abgleich geladen wird und nicht im Startpaket liegt.
 */

/**
 * Trägt höchstens Profil und Einstellungen: Der gleichnamige Athlet vom
 * Server darf ihn ersetzen. Strenger als {@link isBlankPlaceholder}, denn hier
 * ginge der Rest verloren. Gesundheitsangaben prüft {@link carriesHealth}.
 */
export const isReplaceable = (a: StoredAthlete): boolean =>
  isBlankPlaceholder(a) &&
  !a.notes &&
  a.consent.grantedAt == null &&
  noneIn([a.activities, a.trainingBlocks, a.planTemplates, a.customExercises, a.focuses])

/** Gesundheitsangaben und Peak Weeks stehen in keinem Dokument und überstehen den Ersatz. */
export const carriesHealth = (a: StoredAthlete): boolean => a.peakWeeks.length > 0 || Object.values(a.health).some((v) => (Array.isArray(v) ? v.length > 0 : v != null))

/** `refused`: dort steht inzwischen etwas, das nicht ersetzt werden darf. */
export function adoptAthletes(current: StoredData, incoming: StoredAthlete[]): { store: StoredData; refused: string[] } {
  const refused: string[] = []
  const fresh: StoredAthlete[] = []
  for (const a of incoming) {
    const mine = current.athletes.find((x) => x.id === a.id)
    if (!mine) fresh.push(a)
    else if (isReplaceable(mine)) fresh.push({ ...a, health: mine.health, peakWeeks: mine.peakWeeks })
    else refused.push(a.id)
  }
  if (fresh.length === 0) return { store: current, refused }
  // Ein leerer Platzhalter (frischer Bestand) weicht, sobald echte
  // Athleten kommen — sonst stünde neben dem Teambestand ein namenloser.
  const kept = current.athletes.filter((a) => !fresh.some((f) => f.id === a.id) && (!isReplaceable(a) || carriesHealth(a)))
  const athletes = [...kept, ...fresh]
  const activeAthleteId = athletes.some((a) => a.id === current.activeAthleteId) ? current.activeAthleteId : athletes[0].id
  return { store: { ...current, athletes, activeAthleteId }, refused }
}
