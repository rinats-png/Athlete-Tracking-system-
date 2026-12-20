import type { TFunction } from 'i18next'
import { occurrences } from '@/domain/trainingBlock'
import { sessionName } from '@/features/plan/planText'
import type { PlanIcsEvent } from '@/lib/export/ics'
import { planEventUid } from '@/lib/export/icsSync'
import { feedIcs, pushFeedIfChanged } from '@/lib/supabase/calendarFeed'
import { readFeedLocal } from '@/lib/supabase/calendarFeedState'
import { deviceTimeZone } from '@/lib/trainingReminders'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Termine des aktiven Blocks für das Kalender-Abo (docs/kalender-erinnerung.md).
 *
 * Die Termine kommen aus `occurrences` (einzige Terminrechnung, §16); hier
 * werden sie nur in Kalendereinträge übersetzt — wie beim Export im
 * Plankalender, mit derselben Kennung je Termin (`planEventUid`, bei Rotation
 * je Blockwoche). Anders als der
 * Export nimmt das Abo den ganzen Block (auch Erledigtes und Vergangenes):
 * ein abonnierter Kalender ersetzt bei jedem Laden seinen Inhalt, und
 * Vergangenes soll dort nicht verschwinden.
 */
export function feedPlanEvents(block: StoredTrainingBlock | null, t: TFunction): PlanIcsEvent[] {
  if (!block) return []
  const alarm = block.reminder ? { minutesBefore: block.reminder.leadMin, dayAt: block.reminder.dayAt } : null
  return occurrences(block).map((o) => ({
    uid: planEventUid(block.id, o.session.id, o.planned, o.week, block.rotation === true),
    date: o.date,
    title: sessionName(o.session, t),
    description: [t(`plan.intent.${o.session.primaryIntent}`), o.session.plannedDurationMin != null ? t('cal.minutes', { n: o.session.plannedDurationMin }) : ''].filter(Boolean).join(' · '),
    time: o.time ?? null,
    durationMin: o.session.plannedDurationMin,
    alarm: o.done ? null : alarm,
  }))
}

/** Kalendertext des Abos nach der Einstellung «Titel im Kalender». */
export function feedIcsFor(block: StoredTrainingBlock | null, t: TFunction, now: Date = new Date()): string {
  return feedIcs(feedPlanEvents(block, t), readFeedLocal().titles, t('calFeed.neutralTitle'), now, deviceTimeZone())
}

/** Nachführen, wenn sich etwas geändert hat (gedrosselt, siehe `pushFeedIfChanged`). */
export function refreshCalendarFeed(block: StoredTrainingBlock | null, t: TFunction) {
  return pushFeedIfChanged(feedIcsFor(block, t))
}
