import type { StoredPlanCompletion, StoredTrainingBlock } from '@/lib/store/localStore'
import { continuedBy, type ActiveWorkout, type Person } from './activeWorkout'
import { PAIN_LOCK_DAYS } from './adaptation'
import { localDay } from './diary'
import { isRecordedCompletion, planDayFor } from './trainingBlock'
import type { SetLogEntry } from './setLog'

/**
 * Gemeldete Beschwerden dürfen nie still verschwinden. Lassen sie sich nicht
 * (oder noch nicht) als Erledigung speichern, bleiben sie als `PendingReport`
 * auf dem Gerät: weil die Anstrengung fehlt (`ask`) oder weil es die geplante
 * Einheit nicht mehr gibt. Bis dahin sperren sie wie eine gespeicherte Meldung
 * (`withReports`).
 *
 * Eine Nachfrage bleibt {@link PAIN_LOCK_DAYS} Tage offen. Danach gilt sie als
 * «nicht beantwortet» (`askState`): ein eigener Zustand, weder Erledigung noch
 * beschwerdefrei. Die Meldung wird dabei weder gelöscht noch umgeschrieben.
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
  /** Der Hinweis «nicht beantwortet» ist bestätigt. */
  noticed?: boolean
}

export type AskState = 'open' | 'unanswered' | 'none'

/**
 * Stand der Nachfrage. Geschlossen wird erst einen Tag, nachdem die Sperre
 * abgelaufen ist (`painRecently`): durch das Schliessen geht nichts auf.
 */
export function askState(r: Pick<PendingReport, 'ask' | 'day'>, today: string): AskState {
  if (!r.ask) return 'none'
  return ageDays(r.day, today) > PAIN_LOCK_DAYS ? 'unanswered' : 'open'
}

/** Kalendertage seit `day` (beides Ortstage, wie `painRecently` sie zählt). */
export const ageDays = (day: string, today: string): number => (Date.parse(today) - Date.parse(day)) / 86_400_000

/** Was die Sperren lesen: eine nicht beantwortete Meldung wird nie zur gedachten Erledigung. */
export const lockingReports = (reports: PendingReport[], today: string): PendingReport[] => reports.filter((r) => askState(r, today) !== 'unanswered')

/** Einheiten, die nur angesehen wurden und bei denen Beschwerden angekreuzt sind (nicht die gezeigte). */
export const viewedPain = (units: Iterable<[string, { finish: { pain: boolean } }]>, shown: string): string[] => [...units].filter(([key, u]) => key !== shown && u.finish.pain).map(([key]) => key)

type UnitDraft = { finish: { pain: boolean; minutes?: number | null; feedback?: number | null } }

/** Angekreuzte Beschwerden verlassener Einheiten (`data.units`). `path`: die gezeigte Einheit, ihr alter Entwurf zählt nicht. */
export function leftPain(data: unknown, path: string): [string, UnitDraft['finish']][] {
  const units = Object.entries((data as { units?: Record<string, UnitDraft> } | null)?.units ?? {}).filter(([, u]) => u?.finish)
  const query = new URLSearchParams(path.split('?')[1] ?? '')
  const rest = units.filter(([key]) => key !== query.get('s'))
  return viewedPain(rest, `${query.get('s')}|${query.get('d')}`).map((key) => [key, new Map(rest).get(key)!.finish])
}

/**
 * Angekreuzte, noch nicht gespeicherte Beschwerden im Zwischenstand, auch in der
 * darunter ruhenden Einheit: je Fundstelle die Einheit und ihre Kennung im Player
 * (`sessionId|Termin`, in der Rotation nur die Einheit).
 */
export function draftTicks(w: ActiveWorkout | null): { unit: ActiveWorkout; key: string }[] {
  if (!w) return []
  const below = draftTicks(w.parent ?? null)
  if (w.kind !== 'plan') return below
  const query = new URLSearchParams(w.path.split('?')[1] ?? '')
  const shown = (w.data as { finish?: { pain?: unknown } } | null)?.finish?.pain === true
  const keys = [...(shown ? [`${query.get('s')}|${query.get('d')}`] : []), ...leftPain(w.data, w.path).map(([key]) => key)]
  return [...keys.map((key) => ({ unit: w, key })), ...below]
}

/**
 * Sperrt ein nur im Zwischenstand stehender Haken diesen Athleten? Je Einheit
 * nach ihrem eigenen Athleten und Konto, nicht nach der Uhr, die obenauf liegt.
 */
export const draftPain = (w: ActiveWorkout | null, athleteId: string, athletes: Person[], mine: (owner: string | undefined) => boolean): boolean =>
  draftTicks(w).some(({ unit }) => mine(unit.user) && continuedBy(unit, athleteId, athletes))

/** Beschwerden auf ausdrücklichen Wunsch festhalten, ohne sie einer Einheit zuzuordnen: sie sperren, sonst nichts. */
export function looseReport(id: string, athlete: Person, owner: string | null, day: string): PendingReport {
  return { id, athleteId: athlete.id, athleteCreatedAt: athlete.createdAt, owner, sessionId: '', blockId: null, slot: day, day, title: '', pain: true, feedback: null, minutes: 0, sets: [], swaps: [], workoutId: null, ask: false }
}

/**
 * Beschwerden einer verlassenen Einheit (Wechsel im Player), bevor deren Entwurf
 * wegfällt. Mit eingetragener Dauer hat sie stattgefunden: dann gehören sie zu
 * ihr und es wird nachgefragt. Sonst bleiben sie ohne Einheit. Gesperrt wird immer.
 */
export function leftReport(id: string, athlete: Person & { trainingBlocks: StoredTrainingBlock[] }, owner: string | null, day: string, key: string, finish: { minutes?: number | null; feedback?: number | null }, title: (s: StoredTrainingBlock['sessions'][number]) => string): PendingReport {
  const [sessionId, slot] = key.split('|')
  const block = athlete.trainingBlocks.find((b) => b.sessions.some((s) => s.id === sessionId))
  const session = block?.sessions.find((s) => s.id === sessionId)
  const loose = looseReport(id, athlete, owner, day)
  if (!block || !session || !realDraft(finish)) return loose
  return { ...loose, sessionId, blockId: block.id, slot: slot ?? day, title: title(session), minutes: finish.minutes as number, feedback: finish.feedback ?? null, ask: true }
}

export const realDraft = (finish: { minutes?: number | null }): boolean => typeof finish.minutes === 'number' && Number.isInteger(finish.minutes) && finish.minutes >= 1 && finish.minutes <= 600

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

/** Die Planeinheit, zu der ein Haken gehören kann. `planned`: Termin des gezeigten Vorkommens, in der Rotation ohne Bedeutung. */
export type TickUnit = { blockId: string; sessionId: string; weekday: number; rotation: boolean; planned: string | null }

/**
 * Gehört die Kennung `blockId|sessionId[|Termin]` zu diesem Vorkommen? Der Termin
 * trennt nur die Wochen einer festen Planung. Liegt er nicht mehr auf dem
 * Wochentag der Einheit (Serie verschoben), oder läuft der Block als Rotation,
 * zählt er nicht: sonst bliebe ein Haken, den niemand mehr lösen kann.
 */
export function sameUnit(key: string, u: TickUnit): boolean {
  const [blockId, sessionId, date] = key.split('|')
  if (blockId !== u.blockId || sessionId !== u.sessionId) return false
  return u.rotation || !date || date === u.planned || (new Date(`${date}T12:00:00`).getDay() || 7) !== u.weekday
}
