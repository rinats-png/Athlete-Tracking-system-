import type { StoredPlanCompletion, StoredTrainingBlock } from '@/lib/store/localStore'
import type { ActiveWorkout } from './activeWorkout'
import { localDay } from './diary'
import { isRecordedCompletion, planDayFor } from './trainingBlock'
import type { SetLogEntry } from './setLog'

/**
 * Gemeldete Beschwerden dürfen nie still verschwinden. Lassen sie sich nicht
 * (oder noch nicht) als Erledigung speichern, bleiben sie als `PendingReport`
 * auf dem Gerät: weil die Anstrengung fehlt (`ask`) oder weil es die geplante
 * Einheit nicht mehr gibt. Bis dahin sperren sie wie eine gespeicherte Meldung
 * (`withReports`).
 */
export interface PendingReport {
  id: string
  athleteId: string
  /** `createdAt` dieses Athleten (`samePerson`); fehlt in älteren Meldungen. */
  athleteCreatedAt?: string
  /** Konto, dem die Meldung gehört; kein anderes sieht sie oder wird durch sie gesperrt. */
  owner: string | null
  sessionId: string
  blockId: string | null
  /** Plantermin aus der Adresse der Einheit. */
  slot: string
  day: string
  title: string
  pain: boolean
  feedback: number | null
  minutes: number
  sets: SetLogEntry[]
  swaps: StoredPlanCompletion['swaps']
  workoutId: string | null
  /** Die Anstrengung fehlt noch und wird erfragt. */
  ask: boolean
}

export type PlanTarget = { sessionId: string; slot: string; day: string; block: StoredTrainingBlock | null; recorded: boolean }

/** Wohin die Angaben einer begonnenen Planeinheit gehören. `block: null`: die Einheit gibt es nicht mehr. */
export function planTarget(blocks: StoredTrainingBlock[], unit: ActiveWorkout): PlanTarget {
  const query = new URLSearchParams(unit.path.split('?')[1] ?? '')
  const sessionId = query.get('s') ?? ''
  const day = localDay(new Date(unit.lastActiveAt ?? unit.startedAt))
  const slot = query.get('d') ?? day
  const block = blocks.find((b) => b.sessions.some((s) => s.id === sessionId)) ?? null
  const recorded = block != null && isRecordedCompletion(block, completionOf({ sessionId, day, pain: false, feedback: null, minutes: 1, sets: [], swaps: [] }, planDayFor(block, slot, day), 1))
  return { sessionId, slot, day, block, recorded }
}

type Report = Pick<PendingReport, 'sessionId' | 'day' | 'pain' | 'feedback' | 'minutes' | 'sets' | 'swaps'>

function completionOf(r: Report, planDay: string | null, rpe: number, diarySessionId: string | null = null): StoredPlanCompletion {
  return { sessionId: r.sessionId, day: r.day, durationMin: r.minutes, rpe, diarySessionId, avgHr: null, maxHr: null, feedback: r.feedback, pain: r.pain, planDay, sets: r.sets, swaps: r.swaps }
}

/**
 * Erledigung, die die Angaben trägt. Ist der Termin schon erledigt, kommt sie
 * ohne Sätze dazu (die stehen im Trainingslog): Auswertungen zählen den Termin
 * einmal (`uniqueCompletions`), die Sperre sieht die Angaben mit ihrem Tag.
 */
export function reportCompletion(block: StoredTrainingBlock, r: Report & { slot: string }, rpe: number, diarySessionId: string | null = null): StoredPlanCompletion {
  const c = completionOf(r, planDayFor(block, r.slot, r.day), rpe, diarySessionId)
  return isRecordedCompletion(block, c) ? { ...c, sets: [], swaps: [] } : c
}

/**
 * Blöcke, wie die Sperren sie sehen müssen: mit den noch nicht gespeicherten
 * Angaben. Nur zum Rechnen, nie speichern. Ohne passenden Block stehen sie in
 * einem gedachten, abgelösten Block, den nur die Schmerzsperre liest.
 */
export function withReports(blocks: StoredTrainingBlock[], reports: PendingReport[]): StoredTrainingBlock[] {
  if (reports.length === 0) return blocks
  const own = (r: PendingReport) => blocks.some((b) => b.id === r.blockId)
  const loose = reports.filter((r) => !own(r))
  // Die Anstrengung liest keine Sperre; der Platzhalter verlässt den Speicher nie.
  const synthetic = (r: PendingReport) => completionOf({ ...r, sets: [], swaps: [] }, null, 1)
  const merged = blocks.map((b) => {
    const mine = reports.filter((r) => r.blockId === b.id)
    return mine.length ? { ...b, completions: [...b.completions, ...mine.map(synthetic)] } : b
  })
  if (loose.length === 0) return merged
  return [...merged, { id: 'pending-reports', status: 'replaced', startDay: loose[0].day, weeks: 1, sessions: [], completions: loose.map(synthetic) } as unknown as StoredTrainingBlock]
}
