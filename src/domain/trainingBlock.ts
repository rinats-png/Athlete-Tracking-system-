import { resultDay } from '@/domain/diary'
import type { RatingContext } from '@/domain/referenceSelection'
import { judgedChange, type JudgedChange } from '@/domain/performanceAssessment'
import type { BlockPlan } from '@/domain/trainingPlan'
import type { SportFamily, Phase } from '@/domain/trainingTypes'
import type { StoredPlanCompletion, StoredPlannedSession, StoredResult, StoredTrainingBlock } from '@/lib/store/localStore'
import { MOVE_GRACE_DAYS, addDays, blockEndDay, blockWeek, completionKey, dayNum, catchUpOccurrences, dayStr, inheritedTime, isDone, occurrences, openOccurrencesOn, sessionDate, sessionInWeek, type Occurrence } from '@/domain/blockDays'

export * from '@/domain/blockDays'

/**
 * Trainingsblock: Übernahme eines Plans, Coach Override, Wochenprüfung und
 * Block-Bericht (docs/training-engine.md, Nachtrag 1 der Doktrin).
 *
 * Reine Funktionen. Der Bericht urteilt nur gegen den Messfehler (`change.ts`);
 * ein nicht gemessener Retest steht als offen da, nie als Misserfolg.
 */

/** 1 = Montag … 7 = Sonntag. */
export const weekdayOf = (day: string): number => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1

/** Der Block beginnt immer an einem Montag: der Wochentag einer Einheit bleibt so eindeutig. */
export const mondayOnOrAfter = (day: string): string => {
  const wd = weekdayOf(day)
  return wd === 1 ? day : dayStr(dayNum(day) + (8 - wd))
}

/** Felder, die erst mit Schema 41/42 kamen (Bibliothekspläne, Versionen, verschobene Termine); für Blöcke anderer Herkunft leer. */
export const BLOCK_V41_DEFAULTS: Pick<StoredTrainingBlock, 'libraryPlanId' | 'libraryVersion' | 'planVersion' | 'adjustments' | 'moves'> = { libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [] }

/** Tage bis zum letzten Blocktag, dem Tag des Retests; negativ = vorbei. */
export const daysToRetest = (b: Pick<StoredTrainingBlock, 'startDay' | 'weeks'>, today: string): number => dayNum(blockEndDay(b)) - dayNum(today)

export function adoptBlock(plan: BlockPlan, ctx: { id: string; family: SportFamily; disciplineId: string | null; phase: Phase; startDay: string; now: string; orientationNote?: string | ((s: BlockPlan['sessions'][number]) => string) }): StoredTrainingBlock {
  return {
    ...BLOCK_V41_DEFAULTS,
    id: ctx.id,
    family: ctx.family,
    name: '',
    disciplineId: ctx.disciplineId,
    phase: ctx.phase,
    startDay: mondayOnOrAfter(ctx.startDay),
    weeks: plan.weeks,
    retestMetrics: plan.retest.metrics,
    templateId: null,
    eventDay: null,
    assignmentId: null,
    sessions: plan.sessions.map((s) => ({
      id: s.id,
      day: s.day,
      weekFrom: 1,
      weekTo: null,
      kind: 'rule',
      title: '',
      note: s.orientation ? (typeof ctx.orientationNote === 'function' ? ctx.orientationNote(s) : (ctx.orientationNote ?? '')).slice(0, 200) : '',
      ruleId: s.ruleId,
      ruleVersion: s.ruleVersion,
      primaryIntent: s.primaryIntent,
      evidenceStrength: s.evidenceStrength,
      evidenceSpecificity: s.evidenceSpecificity,
      plannedDurationMin: s.plannedDurationMin,
      highIntensity: s.highIntensity,
      blocks: s.blocks as StoredPlannedSession['blocks'],
      retestMetric: s.retestMetric,
      coachModified: false,
      coachModificationReason: null,
      removed: false,
    })),
    completions: [],
    status: 'active',
    createdAt: ctx.now,
    updatedAt: ctx.now,
  }
}

/** Wie viele Einheiten (ohne gestrichene) der Block insgesamt vorsieht. */
export const plannedTotal = (block: Pick<StoredTrainingBlock, 'sessions' | 'weeks'>): number =>
  Array.from({ length: block.weeks }, (_, i) => block.sessions.filter((s) => !s.removed && sessionInWeek(s, i + 1, block.weeks)).length).reduce((a, b) => a + b, 0)

export type OverrideResult = { ok: true; block: StoredTrainingBlock } | { ok: false; error: 'reason_required' | 'unknown_session' | 'day_taken' | 'nothing_changed' }

/**
 * Coach Override: Tag ändern oder Einheit streichen. Jede Änderung braucht
 * einen Grund; ohne Grund wird sie abgewiesen. Zwei Schlüsseleinheiten an
 * einem Tag nimmt die App nicht an (Planungsregel 1).
 */
export function overrideSession(block: StoredTrainingBlock, sessionId: string, change: { day?: number; removed?: boolean }, reason: string, now: string): OverrideResult {
  const session = block.sessions.find((s) => s.id === sessionId)
  if (!session) return { ok: false, error: 'unknown_session' }
  const why = reason.trim()
  if (why.length === 0) return { ok: false, error: 'reason_required' }
  const day = change.day ?? session.day
  const removed = change.removed ?? session.removed
  if (day === session.day && removed === session.removed) return { ok: false, error: 'nothing_changed' }
  const overlap = (a: StoredPlannedSession, b: StoredPlannedSession) => a.weekFrom <= (b.weekTo ?? block.weeks) && b.weekFrom <= (a.weekTo ?? block.weeks)
  if (!removed && block.sessions.some((s) => s.id !== sessionId && !s.removed && s.day === day && overlap(s, session))) return { ok: false, error: 'day_taken' }
  return {
    ok: true,
    block: {
      ...block,
      updatedAt: now,
      sessions: block.sessions.map((s) => (s.id === sessionId ? { ...s, day, removed, coachModified: true, coachModificationReason: why.slice(0, 200) } : s)),
      // Die Serie bekommt einen neuen Wochentag: einzeln verschobene Termine dieser Einheit hängen am alten und fallen weg.
      moves: (block.moves ?? []).filter((m) => m.sessionId !== sessionId),
    },
  }
}

/** Gültige Uhrzeit «HH:MM» (24 Stunden)? */
export const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

/** Offene Einheiten an einem Kalendertag — nach ihrem jetzigen Termin, auch wenn er verschoben wurde. */
export function openSessionsOn(block: StoredTrainingBlock, today: string): StoredPlannedSession[] {
  return openOccurrencesOn(block, today).map((o) => o.session)
}

/**
 * Offene Termine zum Durchführen: heute, verpasste (jüngste zuerst) und die
 * kommenden bis `horizonDays` voraus. Jede lässt sich heute erledigen; der
 * Abschluss zählt für ihren Plantermin (`planDay`), nicht für heute.
 */
export function openToDo(block: StoredTrainingBlock, today: string, horizonDays = 14): { today: Occurrence[]; missed: Occurrence[]; upcoming: Occurrence[] } {
  if (block.status !== 'active') return { today: [], missed: [], upcoming: [] }
  const limit = addDays(today, horizonDays)
  const open = occurrences(block, today).filter((o) => !o.done)
  return {
    today: open.filter((o) => o.date === today),
    missed: open.filter((o) => o.date < today).reverse(),
    upcoming: open.filter((o) => o.date > today && o.date <= limit),
  }
}

/** Einen offenen Termin finden (für den Player: «diese Einheit jetzt»). */
export function findOpenOccurrence(block: StoredTrainingBlock, sessionId: string, planned: string): Occurrence | null {
  if (block.status !== 'active') return null
  // In der Rotation hängt das Datum am Trainingstag: die nächste offene Einheit dieser Art gilt.
  if (block.rotation) return occurrences(block, planned).find((o) => o.session.id === sessionId && !o.done) ?? null
  return occurrences(block).find((o) => o.session.id === sessionId && o.planned === planned && !o.done) ?? null
}

export type MoveError = 'unknown_occurrence' | 'done' | 'past' | 'out_of_range' | 'two_key' | 'nothing_changed' | 'bad_time'
export type MoveWarning = 'key_adjacent' | 'event_close' | 'crowded' | 'outside_block' | 'stacked'

/**
 * Hinweise zu einem Zieltag, bevor jemand verschiebt — sie sperren nicht, sie
 * sagen, worauf zu achten ist: zwei harte Tage hintereinander, zu nah am
 * Wettkampf, ein voller Tag, ein Tag außerhalb des Blocks.
 */
export function moveWarnings(block: StoredTrainingBlock, sessionId: string, planned: string, to: string): MoveWarning[] {
  const all = occurrences(block)
  const self = all.find((o) => o.session.id === sessionId && o.planned === planned)
  if (!self) return []
  const others = all.filter((o) => o !== self)
  const out: MoveWarning[] = []
  const near = (d: string, n: number) => Math.abs(dayNum(d) - dayNum(to)) <= n
  if (self.session.highIntensity && others.some((o) => o.session.highIntensity && o.date !== to && near(o.date, 1))) out.push('key_adjacent')
  if (block.eventDay && dayNum(to) <= dayNum(block.eventDay) && near(block.eventDay, self.session.highIntensity ? 2 : 0)) out.push('event_close')
  if (others.filter((o) => o.date === to).length >= 2) out.push('crowded')
  if (self.planned !== to && self.date !== to && hasCaughtUp(others, to)) out.push('stacked')
  if (to < block.startDay || to > blockEndDay(block)) out.push('outside_block')
  return out
}

/**
 * Einen einzelnen Termin verschieben (Kalender). Frei: jeder Tag von heute bis
 * zwei Wochen nach Blockende. Gesperrt sind nur Erledigtes, die Vergangenheit
 * und zwei Schlüsseleinheiten an einem Tag (Planungsregel 1). Zurück auf den
 * geplanten Tag löscht die Verschiebung.
 *
 * Uhrzeit (ab Schema 47): `time` setzt die Uhrzeit dieses einen Termins
 * («HH:MM» oder `null` = ganztägig); fehlt der Wert, bleibt die bisherige.
 * Nur die Uhrzeit zu ändern (`to` = jetziger Tag) ist erlaubt. Entspricht sie
 * der geerbten Uhrzeit (Einheit, Block), wird sie nicht eigens gespeichert.
 */
export function moveOccurrence(block: StoredTrainingBlock, sessionId: string, planned: string, to: string, today: string, now: string, time?: string | null): { ok: true; block: StoredTrainingBlock } | { ok: false; error: MoveError } {
  // Rotation: Termine folgen dem Training, da gibt es nichts zu verschieben.
  if (block.rotation) return { ok: false, error: 'unknown_occurrence' }
  if (time != null && !isTime(time)) return { ok: false, error: 'bad_time' }
  const all = occurrences(block)
  const self = all.find((o) => o.session.id === sessionId && o.planned === planned)
  if (!self) return { ok: false, error: 'unknown_occurrence' }
  if (self.done) return { ok: false, error: 'done' }
  const timeChanged = time !== undefined && time !== self.time
  if (to === self.date && !timeChanged) return { ok: false, error: 'nothing_changed' }
  if (to < today) return { ok: false, error: 'past' }
  if (dayNum(to) > dayNum(blockEndDay(block)) + MOVE_GRACE_DAYS) return { ok: false, error: 'out_of_range' }
  if (to !== self.date && self.session.highIntensity && all.some((o) => o !== self && o.date === to && o.session.highIntensity)) return { ok: false, error: 'two_key' }
  const old = (block.moves ?? []).find((m) => m.sessionId === sessionId && m.from === planned)
  const rest = (block.moves ?? []).filter((m) => m !== old)
  // Eigene Uhrzeit nur, wo sie von der geerbten abweicht.
  const wanted = time !== undefined ? time : old?.time
  const ownTime = wanted !== undefined && wanted !== inheritedTime(block, self.session) ? { time: wanted } : {}
  const moves = to === planned && !('time' in ownTime) ? rest : [...rest, { sessionId, from: planned, to, at: now, ...ownTime }]
  return { ok: true, block: { ...block, moves: moves.slice(-400), updatedAt: now } }
}

/** Liegt an diesem Tag schon eine offene Einheit, die aus der Vergangenheit dorthin nachgeholt wurde? */
export const hasCaughtUp = (all: Occurrence[], date: string): boolean => all.some((o) => !o.done && o.date === date && o.planned < date)

export interface Placement {
  sessionId: string
  planned: string
  from: string
  to: string
  /** Was die Vorschau dazu sagen muss. `back_to_back`: direkt neben einer anderen nachgeholten Einheit. */
  warnings: (MoveWarning | 'back_to_back')[]
}

/**
 * Verpasste Termine neu verteilen (K07): jeder auf einen eigenen freien Tag ab
 * heute, der älteste zuerst. Frei heisst: dort liegt nichts und es ist nicht der
 * Wettkampftag. Tage, an denen `moveWarnings` warnt (harte neben harte, zu nah
 * am Wettkampf), werden nicht belegt; nachgeholte Einheiten liegen möglichst
 * nicht Tag an Tag und lieber im Block als danach — sonst steht es in der
 * Vorschau. Bestehende Termine und Erledigtes bleiben, gestapelt wird nichts.
 * Passt ein Termin nirgends hin, bleibt er stehen (`unplaced`). Das Ergebnis
 * ist EINE Änderung am Block.
 */
export function redistributeMissed(block: StoredTrainingBlock, today: string, now: string): { block: StoredTrainingBlock; placements: Placement[]; unplaced: number } {
  let next = block
  const placements: Placement[] = []
  let unplaced = 0
  const last = addDays(blockEndDay(block), MOVE_GRACE_DAYS)
  for (const miss of catchUpOccurrences(block, today)) {
    const all = occurrences(next)
    const free: string[] = []
    for (let day = today; day <= last; day = addDays(day, 1)) if (day !== block.eventDay && !all.some((o) => o.date === day)) free.push(day)
    const choices = free.flatMap((day) => {
      const warnings: Placement['warnings'] = moveWarnings(next, miss.session.id, miss.planned, day)
      if (warnings.some((w) => w !== 'outside_block')) return []
      if (all.some((o) => !o.done && o.planned < o.date && Math.abs(dayNum(o.date) - dayNum(day)) === 1)) warnings.push('back_to_back')
      return [{ day, warnings }]
    })
    // Ohne Hinweis zuerst, dann «nur eng», dann nach dem Block; unter Gleichen der früheste Tag.
    const rank = (c: (typeof choices)[number]) => (c.warnings.includes('outside_block') ? 2 : 0) + (c.warnings.includes('back_to_back') ? 1 : 0)
    const best = [...choices].sort((a, b) => rank(a) - rank(b))[0]
    const to = best?.day
    const moved = to ? moveOccurrence(next, miss.session.id, miss.planned, to, today, now) : null
    if (!moved?.ok) {
      unplaced++
      continue
    }
    next = moved.block
    placements.push({ sessionId: miss.session.id, planned: miss.planned, from: miss.date, to: to!, warnings: best.warnings })
  }
  return { block: next, placements, unplaced }
}

/** Was eine Vorschau gesehen hat: ändert es sich, muss neu entschieden werden (Konflikt). */
export const planStamp = (block: Pick<StoredTrainingBlock, 'sessions' | 'moves' | 'completions'>): string => JSON.stringify([block.sessions, block.moves ?? [], block.completions.length])

/** Einen Termin ganz auf den Plan zurücksetzen: geplanter Tag, geerbte Uhrzeit. */
export function resetOccurrence(block: StoredTrainingBlock, sessionId: string, planned: string, now: string): StoredTrainingBlock {
  const moves = (block.moves ?? []).filter((m) => !(m.sessionId === sessionId && m.from === planned))
  return moves.length === (block.moves ?? []).length ? block : { ...block, moves, updatedAt: now }
}

export type TimeResult = { ok: true; block: StoredTrainingBlock } | { ok: false; error: 'bad_time' | 'unknown_session' }

/**
 * Uhrzeit einer Einheit setzen (alle ihre Termine; `null` = Standard des
 * Blocks). Kein Grund nötig: die Uhrzeit ändert weder Tag noch Dosis.
 * Termine mit eigener Uhrzeit (`moves[].time`) behalten sie.
 */
export function setSessionTime(block: StoredTrainingBlock, sessionId: string, time: string | null, now: string): TimeResult {
  if (time != null && !isTime(time)) return { ok: false, error: 'bad_time' }
  if (!block.sessions.some((s) => s.id === sessionId)) return { ok: false, error: 'unknown_session' }
  const sessions = block.sessions.map((s) => {
    if (s.id !== sessionId) return s
    const { time: _drop, ...rest } = s
    return time == null ? rest : { ...rest, time }
  })
  return { ok: true, block: { ...block, sessions, updatedAt: now } }
}

/** Standard-Uhrzeit des Blocks (`null` = ganztägig). */
export function setBlockTime(block: StoredTrainingBlock, time: string | null, now: string): TimeResult {
  if (time != null && !isTime(time)) return { ok: false, error: 'bad_time' }
  const { defaultTime: _drop, ...rest } = block
  return { ok: true, block: { ...(time == null ? rest : { ...rest, defaultTime: time }), updatedAt: now } }
}

/** Erinnerung am Trainingstag ein (Vorlauf in Minuten, Uhrzeit für Termine ohne Uhrzeit) oder aus (`null`). */
export function setReminder(block: StoredTrainingBlock, reminder: { leadMin: number; dayAt: string } | null, now: string): TimeResult {
  if (reminder && (!isTime(reminder.dayAt) || !Number.isInteger(reminder.leadMin) || reminder.leadMin < 0 || reminder.leadMin > 720)) return { ok: false, error: 'bad_time' }
  const { reminder: _drop, ...rest } = block
  return { ok: true, block: { ...(reminder ? { ...rest, reminder: { leadMin: reminder.leadMin, dayAt: reminder.dayAt } } : rest), updatedAt: now } }
}

export interface WeekCheck {
  week: number
  planned: number
  done: number
}

/** Wochenprüfung: geplante gegen erledigte Einheiten, nur Zählung. */
export function weekChecks(block: StoredTrainingBlock, today: string): WeekCheck[] {
  const current = blockWeek(block, today)
  const upTo = current === 'before' ? 0 : current === 'after' ? block.weeks : current
  const active = block.sessions.filter((s) => !s.removed)
  return Array.from({ length: upTo }, (_, i) => {
    const week = i + 1
    const inWeek = active.filter((s) => sessionInWeek(s, week, block.weeks))
    if (block.rotation) {
      // Rotation: erledigt ist, was in dieser Kalenderwoche des Blocks trainiert wurde.
      const from = sessionDate(block, week, 1)
      const to = sessionDate(block, week, 7)
      return { week, planned: inWeek.length, done: Math.min(inWeek.length, block.completions.filter((c) => c.day >= from && c.day <= to).length) }
    }
    const done = inWeek.filter((s) => isDone(block, s.id, sessionDate(block, week, s.day))).length
    return { week, planned: inWeek.length, done }
  })
}

/**
 * Erledigungen ohne Doppel: je Einheit und Plantermin eine (dieselbe Regel wie
 * beim Erledigen im Provider). Ein Doppel kann nur von außen kommen — Abgleich
 * zweier Geräte, Import —, und dann zählte der Bericht eine Einheit zweimal,
 * die Wochenprüfung aber einmal (R11.5, Langzeitsimulation).
 */
export function uniqueCompletions(block: Pick<StoredTrainingBlock, 'completions' | 'rotation'>): StoredPlanCompletion[] {
  const seen = new Set<string>()
  return block.completions.filter((c) => {
    const key = completionKey(block, c)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export interface MetricReport {
  metric: string
  status: 'open' | 'measured'
  report: JudgedChange | null
}
export interface BlockReport {
  planned: number
  done: number
  metrics: MetricReport[]
  /** Der Block ist zu Ende oder abgeschlossen: erst dann wird eine Messung als fehlend gezählt. */
  finished: boolean
}

/**
 * Block-Bericht: wie viele Einheiten liefen, und was zeigt die Messung am
 * Blockende. Gemessen gilt eine Messung des Tests im Zeitraum der letzten
 * Blockwoche bis zwei Wochen danach; verglichen wird mit der Messung davor
 * gegen den typischen Messfehler (`changeReport`).
 */
export function blockReport(block: StoredTrainingBlock, results: StoredResult[], today: string, context?: RatingContext): BlockReport {
  const done = uniqueCompletions(block).length
  const planned = plannedTotal(block)
  const from = dayNum(block.startDay) + (block.weeks - 1) * 7
  const to = dayNum(block.startDay) + block.weeks * 7 + 14
  const finished = block.status === 'closed' || blockWeek(block, today) === 'after'
  const metrics = block.retestMetrics.map<MetricReport>((metric) => {
    const final = results
      .filter((r) => r.testSlug === metric && r.score != null && dayNum(resultDay(r.performedAt)) >= from && dayNum(resultDay(r.performedAt)) <= to)
      .sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0]
    return final ? { metric, status: 'measured', report: judgedChange(results, final, context) } : { metric, status: 'open', report: null }
  })
  return { planned, done, metrics, finished }
}

/** Reihenfolge der Phasen für den nächsten Block. Der Taper hängt an einem Wettkampftermin und wird nicht vorgeschlagen. */
const NEXT_PHASE: Record<Phase, Phase> = { GPP: 'BUILD', BUILD: 'SPECIFIC', SPECIFIC: 'SPECIFIC', TAPER: 'TRANSITION', TRANSITION: 'GPP' }

export interface NextBlockSuggestion {
  phase: Phase
  /** Messungen ohne belegte Verbesserung. Hält eine Verbesserung an, die im Block begann, steht der Test nicht hier. */
  unproven: string[]
  missing: string[]
}

/**
 * ADAPT: was für den nächsten Block bleibt. Die Lücken selbst kommen beim
 * Planen aus den neuen Messungen (`requirementGap`); hier steht nur, welche
 * Retests nichts belegt haben oder fehlen, und die nächste Phase als Vorschlag.
 */
export function nextBlockSuggestion(block: StoredTrainingBlock, report: BlockReport): NextBlockSuggestion {
  // Eine Verbesserung von vor dem Block sagt nichts über den Block.
  const heldInBlock = (held: JudgedChange['held']) => held?.verdict === 'better' && resultDay(held.since) >= block.startDay
  return {
    phase: NEXT_PHASE[block.phase],
    unproven: report.metrics.filter((m) => m.status === 'measured' && m.report && m.report.verdict !== 'better' && !heldInBlock(m.report.held)).map((m) => m.metric),
    missing: report.metrics.filter((m) => m.status === 'open').map((m) => m.metric),
  }
}

export interface CalendarCell {
  /** 1 = Montag … 7 = Sonntag. */
  weekday: number
  date: string
  sessions: { session: StoredPlannedSession; done: boolean }[]
}

/** Eine Blockwoche als sieben Tage mit ihren Einheiten (gestrichene fehlen, Wochenspanne beachtet, Verschiebungen eingerechnet). */
export function calendarWeek(block: StoredTrainingBlock, week: number): CalendarCell[] {
  return calendarDays(block, sessionDate(block, week, 1), 7).map((c) => ({ weekday: c.weekday, date: c.date, sessions: c.items.map((o) => ({ session: o.session, done: o.done })) }))
}

export interface CalendarDay {
  weekday: number
  date: string
  items: Occurrence[]
}

/** `count` Kalendertage ab `from`, je mit ihren Terminen — unabhängig von Blockwochen. */
export function calendarDays(block: StoredTrainingBlock, from: string, count: number, today?: string): CalendarDay[] {
  const all = occurrences(block, today)
  return Array.from({ length: count }, (_, i) => {
    const date = dayStr(dayNum(from) + i)
    return { weekday: weekdayOf(date), date, items: all.filter((o) => o.date === date) }
  })
}

/** Montag der Woche, in der `day` liegt. */
export const mondayOf = (day: string): string => dayStr(dayNum(day) - (weekdayOf(day) - 1))

/* ---------- Eigener Plan (Trainingsbereich Etappe 4) ---------- */

export interface OwnBlockInput {
  id: string
  name: string
  family: SportFamily | null
  disciplineId: string | null
  phase: Phase
  weeks: number
  startDay: string
  now: string
}

/** Leerer eigener Plan: Name, Länge, Phase und Start sind die Entscheidung des Menschen; keine Regel, keine Evidenzangabe. */
export function createOwnBlock(i: OwnBlockInput): StoredTrainingBlock {
  return {
    ...BLOCK_V41_DEFAULTS,
    adjustments: [],
    id: i.id,
    name: i.name.trim().slice(0, 60),
    family: i.family,
    disciplineId: i.disciplineId,
    phase: i.phase,
    startDay: mondayOnOrAfter(i.startDay),
    weeks: Math.min(26, Math.max(1, Math.round(i.weeks))),
    retestMetrics: [],
    templateId: null,
    eventDay: null,
    assignmentId: null,
    sessions: [],
    completions: [],
    status: 'active',
    createdAt: i.now,
    updatedAt: i.now,
  }
}

export interface OwnSessionInput {
  id: string
  day: number
  intent: string
  title: string
  note: string
  minutes: number | null
  weekFrom: number
  weekTo: number | null
  highIntensity: boolean
}
export type EditResult = { ok: true; block: StoredTrainingBlock } | { ok: false; error: 'bad_weeks' | 'day_taken' | 'unknown_session' | 'no_intent' }

const overlaps = (a: Pick<StoredPlannedSession, 'weekFrom' | 'weekTo'>, b: Pick<StoredPlannedSession, 'weekFrom' | 'weekTo'>, weeks: number) => a.weekFrom <= (b.weekTo ?? weeks) && b.weekFrom <= (a.weekTo ?? weeks)

/** Eigene Einheit hinzufügen. Zwei Einheiten am selben Tag in denselben Wochen nimmt die App nicht an. */
export function addOwnSession(block: StoredTrainingBlock, i: OwnSessionInput, now: string): EditResult {
  if (!i.intent) return { ok: false, error: 'no_intent' }
  const weekTo = i.weekTo ?? null
  if (i.weekFrom < 1 || i.weekFrom > block.weeks || (weekTo != null && (weekTo < i.weekFrom || weekTo > block.weeks))) return { ok: false, error: 'bad_weeks' }
  const s: StoredPlannedSession = {
    id: i.id,
    day: i.day,
    weekFrom: i.weekFrom,
    weekTo,
    kind: 'own',
    title: i.title.trim().slice(0, 60),
    note: i.note.trim().slice(0, 200),
    ruleId: null,
    ruleVersion: null,
    primaryIntent: i.intent,
    evidenceStrength: null,
    evidenceSpecificity: null,
    plannedDurationMin: i.minutes != null && i.minutes >= 1 ? Math.min(600, Math.round(i.minutes)) : null,
    highIntensity: i.highIntensity,
    blocks: [],
    retestMetric: '',
    coachModified: false,
    coachModificationReason: null,
    removed: false,
  }
  if (block.sessions.some((x) => !x.removed && x.day === s.day && overlaps(x, s, block.weeks))) return { ok: false, error: 'day_taken' }
  return { ok: true, block: { ...block, sessions: [...block.sessions, s], updatedAt: now } }
}

/** Einheit auf einen anderen Tag kopieren (gleiche Wochen); die Kopie ist eine eigene Einheit. */
export function duplicateSession(block: StoredTrainingBlock, sessionId: string, day: number, newId: string, now: string): EditResult {
  const src = block.sessions.find((s) => s.id === sessionId && !s.removed)
  if (!src) return { ok: false, error: 'unknown_session' }
  const copy: StoredPlannedSession = { ...src, id: newId, day, coachModified: false, coachModificationReason: null }
  if (block.sessions.some((x) => !x.removed && x.day === day && overlaps(x, copy, block.weeks))) return { ok: false, error: 'day_taken' }
  return { ok: true, block: { ...block, sessions: [...block.sessions, copy], updatedAt: now } }
}

/** Eigene Einheit löschen. Nur `own`: Einheiten aus Regeln oder Vorlagen werden gestrichen (Override mit Grund). */
export function deleteOwnSession(block: StoredTrainingBlock, sessionId: string, now: string): EditResult {
  const s = block.sessions.find((x) => x.id === sessionId)
  if (!s || s.kind !== 'own') return { ok: false, error: 'unknown_session' }
  return { ok: true, block: { ...block, sessions: block.sessions.filter((x) => x.id !== sessionId), updatedAt: now } }
}

/**
 * Woche kopieren: alle Einheiten, die in `from` gelten, gelten auch in `to`.
 * Eine Einheit mit Wochenspanne wird dafür auf eine eigene Kopie für `to`
 * gesetzt; belegte Tage in `to` werden übersprungen und gemeldet.
 */
export function copyWeek(block: StoredTrainingBlock, from: number, to: number, newId: () => string, now: string): { block: StoredTrainingBlock; copied: number; skipped: number } {
  let copied = 0
  let skipped = 0
  let sessions = block.sessions
  for (const s of block.sessions.filter((x) => !x.removed && sessionInWeek(x, from, block.weeks))) {
    if (sessionInWeek(s, to, block.weeks)) continue
    const copy: StoredPlannedSession = { ...s, id: newId(), weekFrom: to, weekTo: to, coachModified: false, coachModificationReason: null }
    if (sessions.some((x) => !x.removed && x.day === copy.day && overlaps(x, copy, block.weeks))) {
      skipped++
      continue
    }
    sessions = [...sessions, copy]
    copied++
  }
  return { block: copied > 0 ? { ...block, sessions, updatedAt: now } : block, copied, skipped }
}

export interface ExerciseInput {
  exerciseKey: string | null
  name: string
  sets: number
  reps: number | null
  load: string
}
export type ExerciseResult = { ok: true; block: StoredTrainingBlock } | { ok: false; error: 'unknown_session' | 'no_name' | 'too_many' | 'bad_sets' }

/** Übung zu einer EIGENEN Einheit. Einheiten aus Regeln behalten ihre Dosis; dort wählt der Trainer die Übung nicht über diesen Weg. */
export function addExercise(block: StoredTrainingBlock, sessionId: string, e: ExerciseInput, now: string): ExerciseResult {
  const s = block.sessions.find((x) => x.id === sessionId)
  if (!s || s.kind !== 'own') return { ok: false, error: 'unknown_session' }
  const name = e.name.trim().slice(0, 60)
  if (!name) return { ok: false, error: 'no_name' }
  if (!Number.isInteger(e.sets) || e.sets < 1 || e.sets > 20 || (e.reps != null && (!Number.isInteger(e.reps) || e.reps < 1 || e.reps > 100))) return { ok: false, error: 'bad_sets' }
  if (s.blocks.length >= 10) return { ok: false, error: 'too_many' }
  const part = { type: 'exercise' as const, exerciseKey: e.exerciseKey, name, sets: e.sets, reps: e.reps, load: e.load.trim().slice(0, 30) }
  return { ok: true, block: { ...block, updatedAt: now, sessions: block.sessions.map((x) => (x.id === sessionId ? { ...x, blocks: [...x.blocks, part] } : x)) } }
}

export function removeExercise(block: StoredTrainingBlock, sessionId: string, index: number, now: string): ExerciseResult {
  const s = block.sessions.find((x) => x.id === sessionId)
  if (!s || s.kind !== 'own' || !s.blocks[index] || s.blocks[index].type !== 'exercise') return { ok: false, error: 'unknown_session' }
  return { ok: true, block: { ...block, updatedAt: now, sessions: block.sessions.map((x) => (x.id === sessionId ? { ...x, blocks: x.blocks.filter((_, i) => i !== index) } : x)) } }
}

/** Rotation ein- oder ausschalten (eigener Plan). Erledigtes bleibt, wie es ist. */
export function setRotation(block: StoredTrainingBlock, on: boolean, now: string): StoredTrainingBlock {
  if (Boolean(block.rotation) === on) return block
  const { rotation: _drop, ...rest } = block
  return { ...(on ? { ...rest, rotation: true } : rest), moves: on ? [] : block.moves, updatedAt: now }
}
