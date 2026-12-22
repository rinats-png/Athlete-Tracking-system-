import type { AthleteData } from '@/lib/store/localStore'
import { ratingContextOf } from '@/domain/rating'
import type { ReminderSettings } from '@/domain/reminders'

export { ratingContextOf }

export function reminderSettingsOf(profile: AthleteData['profile']): ReminderSettings {
  return {
    remindersEnabled: profile.remindersEnabled,
    reminderIntervalDays: profile.reminderIntervalDays,
  }
}

/** Alle Sportarten der Person, Hauptsportart zuerst. */
export function disciplineIdsOf(profile: AthleteData['profile']): string[] {
  return ratingContextOf(profile).disciplineIds
}
