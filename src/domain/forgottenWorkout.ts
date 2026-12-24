import type { StoredWorkout } from '@/lib/store/localStore'
import { forgottenAssumedPlanned, forgottenElapsedS, type ActiveWorkout } from './activeWorkout'
import { MAX_SETS_PER_SESSION, workoutFromSets, type SetLogEntry } from './setLog'
import { localDay } from '@/domain/diary'

/**
 * Vergessene Einheit sichern (docs/training-starten.md, A8/F3).
 *
 * Nach drei Stunden ohne Aktivität wird die laufende Einheit beendet und mit
 * der bis zur letzten Aktivität erfassten Zeit ins Trainingslog geschrieben:
 * Dauer und erfasste Sätze. Eine Anstrengung (RPE) wird NICHT erfunden: Ab
 * Version 48 entsteht eine Tagebuch-Einheit mit RPE «nicht erfasst» (null
 * plus Kennzeichen, nie 0) und darum ohne Last (`saveWorkout` mit
 * `rpeNotRecorded`). Wer die RPE im Trainingslog nachträgt, bekommt an
 * derselben Stelle die Einheit samt Last. Eine geplante Einheit bleibt offen.
 *
 * Kein Satz und weniger als eine Minute: nichts zu sichern (`null`). Beendet wird
 * trotzdem, und der Hinweis sagt es (`saveForgotten.ts`).
 *
 * Lange geplante Einheit (über drei Stunden, `activeWorkout.ts`): gesichert
 * erst nach geplanter Dauer + Puffer, mit der Zeit bis zur geplanten Dauer,
 * wenn bis dahin nichts angetippt wurde — die Notiz sagt dann, dass die Zeit
 * angenommen ist (`notePlanned`).
 *
 * `rpe` und `minutes`: nur beim Sichern von Hand, aus den schon gemachten
 * Angaben des Athleten.
 *
 * Rein: Zeit, Kennungen und Notiz werden übergeben.
 */
export function forgottenWorkout(w: ActiveWorkout, ctx: { id: string; now: string; newId: () => string; legacyOf: (exerciseId: string) => string | undefined; note: string; notePlanned?: string; rpe?: number; minutes?: number }): StoredWorkout | null {
  const nowMs = Date.parse(ctx.now)
  const at = Number.isFinite(nowMs) ? nowMs : undefined
  const seconds = forgottenElapsedS(w, at)
  const note = forgottenAssumedPlanned(w, at) && ctx.notePlanned ? ctx.notePlanned : ctx.note
  const sets = setsOf(w.data)
  if (sets.length === 0 && seconds < 60 && ctx.minutes == null) return null
  // Ortstag des letzten Satzes, nicht der UTC-Tag (R11.5).
  const day = localDay(new Date(w.lastActiveAt ?? w.startedAt))

  const durationMin = ctx.minutes ?? Math.min(600, Math.max(1, Math.round(seconds / 60)))
  const fromSets = workoutFromSets(sets, { id: ctx.id, day, title: w.title, diarySessionId: '', now: ctx.now, newId: ctx.newId, legacyOf: ctx.legacyOf })
  return {
    id: ctx.id,
    day,
    title: w.title.slice(0, 60),
    exercises: fromSets?.exercises ?? [],
    durationMin,
    rpe: ctx.rpe ?? null,
    diarySessionId: null,
    note: note.slice(0, 500),
    createdAt: ctx.now,
    updatedAt: ctx.now,
  }
}

/**
 * Beschwerden und Rückmeldung aus dem Abschluss einer begonnenen Planeinheit
 * (`data.finish`). `null`: nichts eingetragen.
 */
export function reportedFinish(data: unknown): { pain: boolean; feedback: number | null } | null {
  const f = (data as { finish?: { pain?: unknown; feedback?: unknown } } | null)?.finish
  const pain = f?.pain === true
  const feedback = typeof f?.feedback === 'number' && Number.isInteger(f.feedback) && f.feedback >= 1 && f.feedback <= 5 ? f.feedback : null
  return pain || feedback != null ? { pain, feedback } : null
}

/**
 * Nur angesehen: der Player startet schon beim Öffnen eine Einheit. Ohne Satz,
 * Anstrengung, Dauer, Rückmeldung, Uhr, Puls und Tausch ist nichts belegt, dass
 * sie stattfand (Betreiberentscheidung 23.12., D 32).
 */
export function viewedOnly(data: unknown): boolean {
  const d = data as { finish?: { rpe?: unknown; minutes?: unknown; feedback?: unknown }; timer?: unknown; hr?: unknown; logger?: { swaps?: unknown[] } } | null
  return setsOf(data).length === 0 && d?.finish?.rpe == null && d?.finish?.minutes == null && d?.finish?.feedback == null && !d?.timer && !d?.hr && !d?.logger?.swaps?.length
}

/** Erfasste Sätze aus dem Zwischenstand (Player und freies Training legen sie unter `sets` ab). */
export function setsOf(data: unknown): SetLogEntry[] {
  const list = (data as { sets?: unknown } | null)?.sets
  if (!Array.isArray(list)) return []
  return list.filter((s): s is SetLogEntry => !!s && typeof s === 'object' && typeof (s as SetLogEntry).set === 'number' && typeof (s as SetLogEntry).part === 'number' && typeof (s as SetLogEntry).name === 'string').slice(0, MAX_SETS_PER_SESSION)
}

/** Abgehakte Sätze mit unlesbarer Angabe aus dem Zwischenstand («Kniebeuge 1: 90kg»), kurz genug für die Notiz. */
export function unreadSetsOf(data: unknown): string[] {
  const list = (data as { logger?: { unread?: unknown } } | null)?.logger?.unread
  return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string').slice(0, 5).map((s) => s.slice(0, 60)) : []
}
