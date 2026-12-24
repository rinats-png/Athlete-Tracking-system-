import type { StoredPlanCompletion, StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Tage und Termine eines Trainingsblocks. Eigene Datei: «Heute» und der Bestand
 * brauchen beim Start nur das hier, nicht das Bearbeiten und den Bericht
 * (`trainingBlock.ts`, gibt alles von hier weiter).
 */

const DAY = 86_400_000

export const dayNum = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY

export const dayStr = (n: number) => new Date(n * DAY).toISOString().slice(0, 10)

export const blockEndDay = (b: Pick<StoredTrainingBlock, 'startDay' | 'weeks'>): string => dayStr(dayNum(b.startDay) + b.weeks * 7 - 1)

/** Gilt die Einheit in dieser Blockwoche? Vorlagen mit Phasen schalten Einheiten wochenweise zu. */
export const sessionInWeek = (s: Pick<StoredPlannedSession, 'weekFrom' | 'weekTo'>, week: number, blockWeeks: number): boolean => week >= s.weekFrom && week <= (s.weekTo ?? blockWeeks)

/** Welche Woche des Blocks ist heute? `before`/`after` außerhalb. */
export function blockWeek(block: Pick<StoredTrainingBlock, 'startDay' | 'weeks'>, today: string): number | 'before' | 'after' {
  const offset = dayNum(today) - dayNum(block.startDay)
  if (offset < 0) return 'before'
  const w = Math.floor(offset / 7) + 1
  return w > block.weeks ? 'after' : w
}

export const sessionDate = (block: Pick<StoredTrainingBlock, 'startDay'>, week: number, weekday: number): string => dayStr(dayNum(block.startDay) + (week - 1) * 7 + (weekday - 1))

/**
 * Erledigt? Jede Einheit hat höchstens einen Termin je Blockwoche, und der
 * Abschluss nennt seinen Plantermin (`planDay`, sonst der Trainingstag). Die
 * WOCHE entscheidet: wer den Wochentag einer Serie ändert, macht damit keine
 * erledigte Woche zu einer verpassten.
 */
export const isDone = (block: StoredTrainingBlock, sessionId: string, planned: string): StoredPlanCompletion | undefined => {
  const week = (day: string) => Math.floor((dayNum(day) - dayNum(block.startDay)) / 7)
  return block.completions.find((c) => c.sessionId === sessionId && week(c.planDay ?? c.day) === week(planned))
}

/* ---------- Termine: Einheiten mit echtem Datum (Kalender) ---------- */

/**
 * Ein Termin: eine Einheit in einer Blockwoche. `planned` ist der Tag aus dem
 * Plan, `date` der Tag, an dem sie jetzt liegt (nach einem Verschieben).
 */
export interface Occurrence {
  session: StoredPlannedSession
  week: number
  planned: string
  date: string
  moved: boolean
  done: boolean
  /**
   * Uhrzeit «HH:MM» (Ortszeit) oder `null` = ganztägig (ab Schema 47). Reihenfolge:
   * Uhrzeit dieses Termins (`moves[].time`), der Einheit (`session.time`), des Blocks (`defaultTime`).
   */
  time: string | null
}

/** Uhrzeit, die ein Termin ohne eigene Angabe erbt: die der Einheit, sonst die des Blocks. */
export const inheritedTime = (block: Pick<StoredTrainingBlock, 'defaultTime'>, session: Pick<StoredPlannedSession, 'time'>): string | null => session.time ?? block.defaultTime ?? null

/**
 * Alle Termine des Blocks, nach Datum sortiert (gestrichene fehlen).
 *
 * ROTATION (`block.rotation`, Schema 44): Die Einheiten folgen einander in
 * ihrer Reihenfolge (`day` = Stelle in der Reihe), nicht nach Wochentagen.
 * Erledigtes liegt an seinem Trainingstag; das Offene beginnt mit der
 * nächsten Einheit der Reihe frühestens heute (`today`) bzw. am Tag nach dem
 * letzten Training und verteilt sich gleichmässig über die Woche. In einer
 * Rotation gibt es deshalb nichts «Verpasstes» und nichts zu verschieben.
 */
export function occurrences(block: StoredTrainingBlock, today?: string): Occurrence[] {
  if (block.rotation) return rotationOccurrences(block, today)
  const moves = block.moves ?? []
  const out: Occurrence[] = []
  for (let week = 1; week <= block.weeks; week++) {
    for (const session of block.sessions) {
      if (session.removed || !sessionInWeek(session, week, block.weeks)) continue
      const nominal = sessionDate(block, week, session.day)
      const done = isDone(block, session.id, nominal)
      // Erledigtes behält seinen damaligen Plantermin, auch wenn die Serie inzwischen an einem anderen Wochentag liegt.
      const planned = done ? (done.planDay ?? done.day) : nominal
      const move = moves.find((m) => m.sessionId === session.id && m.from === planned)
      const date = move?.to ?? planned
      const time = move && move.time !== undefined ? move.time : inheritedTime(block, session)
      out.push({ session, week, planned, date, moved: date !== planned, done: done != null, time })
    }
  }
  return out.sort(byDateTime)
}

/** Nach Tag, dann Uhrzeit (ganztägig zuerst), dann Stelle in der Woche. */
const byDateTime = (a: Occurrence, b: Occurrence) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.session.day - b.session.day

/** Rotation: Reihenfolge Woche für Woche, darin nach Stelle; Erledigtes der Reihe nach zugeordnet. */
function rotationOccurrences(block: StoredTrainingBlock, today?: string): Occurrence[] {
  const seq: { session: StoredPlannedSession; week: number }[] = []
  for (let week = 1; week <= block.weeks; week++) {
    for (const session of [...block.sessions].sort((a, b) => a.day - b.day)) {
      if (!session.removed && sessionInWeek(session, week, block.weeks)) seq.push({ session, week })
    }
  }
  const taken = new Set<number>()
  const out: Occurrence[] = []
  for (const c of [...block.completions].sort((a, b) => a.day.localeCompare(b.day))) {
    const k = seq.findIndex((x, i) => !taken.has(i) && x.session.id === c.sessionId)
    if (k < 0) continue
    taken.add(k)
    out.push({ session: seq[k].session, week: seq[k].week, planned: c.planDay ?? c.day, date: c.day, moved: false, done: true, time: inheritedTime(block, seq[k].session) })
  }
  const last = out.reduce((m, o) => (o.date > m ? o.date : m), addDays(block.startDay, -1))
  let anchor = addDays(last, 1)
  if (anchor < block.startDay) anchor = block.startDay
  if (today && anchor < today) anchor = today
  const perWeek = Math.max(1, seq.filter((x) => x.week === 1).length)
  let n = 0
  seq.forEach((x, i) => {
    if (taken.has(i)) return
    const date = addDays(anchor, Math.round((n * 7) / perWeek))
    n++
    out.push({ session: x.session, week: x.week, planned: date, date, moved: false, done: false, time: inheritedTime(block, x.session) })
  })
  return out.sort(byDateTime)
}

/** Termine an einem Kalendertag. */
export const occurrencesOn = (block: StoredTrainingBlock, date: string): Occurrence[] => occurrences(block, date).filter((o) => o.date === date)

/** Offene Termine an einem Tag (aktiver Block). */
export function openOccurrencesOn(block: StoredTrainingBlock, today: string): Occurrence[] {
  if (block.status !== 'active') return []
  return occurrencesOn(block, today).filter((o) => !o.done)
}

/** Verpasste Termine: vor heute, nicht erledigt. Sie lassen sich nachholen (verschieben), nie stillschweigend. */
export function missedOccurrences(block: StoredTrainingBlock, today: string): Occurrence[] {
  if (block.status !== 'active') return []
  return occurrences(block, today).filter((o) => !o.done && o.date < today)
}

/**
 * Verpasste Termine, die sich noch nachholen lassen: nach Blockende nur bis
 * {@link MOVE_GRACE_DAYS} Tage — danach lehnt `moveOccurrence` jeden Tag ab,
 * dann wird auch nichts mehr angeboten.
 */
export function catchUpOccurrences(block: StoredTrainingBlock, today: string): Occurrence[] {
  return dayNum(today) > dayNum(blockEndDay(block)) + MOVE_GRACE_DAYS ? [] : missedOccurrences(block, today)
}

// Tagesfenster (Nachholen 14, Vorschau 14, Nachbartag 1, Wettkampf 2, voll ab 2,
// Bericht +14): Festlegungen von KYDON ohne Studienbeleg.
/** Wie weit ein Termin nach Blockende noch liegen darf: zwei Wochen zum Nachholen. */
export const MOVE_GRACE_DAYS = 14

/**
 * Für welchen Plantermin ein Abschluss gilt (`null` = für den Trainingstag).
 * In der Rotation gibt es keine festen Termine: die errechneten Daten wandern
 * mit jedem Training, als Kennzeichen taugen sie nicht.
 */
export const planDayFor = (block: Pick<StoredTrainingBlock, 'rotation'>, planned: string, day: string): string | null => (block.rotation || planned === day ? null : planned)

/**
 * Schlüssel eines Abschlusses gegen Doppel: je Einheit und Plantermin einer.
 * In der Rotation darf dieselbe Einheit zweimal am Tag laufen — ein Doppel ist
 * dort nur, was auch in Dauer, Anstrengung und Sätzen gleich ist.
 */
export const completionKey = (block: Pick<StoredTrainingBlock, 'rotation'>, c: StoredPlanCompletion): string => {
  const key = `${c.sessionId}|${c.planDay ?? c.day}`
  if (!block.rotation) return key
  const sets = (c.sets ?? []).map((s) => [s.exerciseId, s.name, s.set, s.reps, s.weightKg, s.durationS, s.distanceM])
  return `${key}|${c.day}|${c.durationMin}|${c.rpe}|${JSON.stringify(sets)}`
}

/** Ist dieser Abschluss schon erfasst? (doppeltes Speichern) */
export const isRecordedCompletion = (block: Pick<StoredTrainingBlock, 'completions' | 'rotation'>, c: StoredPlanCompletion): boolean => {
  const key = completionKey(block, c)
  return block.completions.some((x) => completionKey(block, x) === key)
}

/**
 * Diesen Plan fortsetzen. Es läuft höchstens einer: andere laufende pausieren
 * mit allem, was darin steht. Abgeschlossen wird dabei keiner.
 */
export function continueBlock(blocks: StoredTrainingBlock[], id: string, now: string): StoredTrainingBlock[] {
  if (!blocks.some((b) => b.id === id && b.status !== 'closed')) return blocks
  return blocks.map((b) => {
    const status = b.id === id ? 'active' : b.status === 'active' ? 'paused' : b.status
    return status === b.status ? b : { ...b, status, updatedAt: now }
  })
}

/**
 * Einen Block speichern. Ein NEUER laufender Block löst den bisherigen ab
 * (pausiert, nichts geht verloren) — sonst liefen zwei Pläne, und Heute,
 * Player und Blockansicht zeigten weiter den alten.
 */
export function putBlock(blocks: StoredTrainingBlock[], block: StoredTrainingBlock, now: string): StoredTrainingBlock[] {
  const isNew = !blocks.some((b) => b.id === block.id)
  const next = [...blocks.filter((b) => b.id !== block.id), { ...block, updatedAt: now }]
  return isNew && block.status === 'active' ? continueBlock(next, block.id, now) : next
}

/** Tag plus/minus `n` Tage. */
export const addDays = (day: string, n: number): string => dayStr(dayNum(day) + n)

/** Der Block, der gezeigt wird: der aktive, sonst der zuletzt geänderte. */
export function shownBlock(blocks: StoredTrainingBlock[]): StoredTrainingBlock | null {
  return blocks.find((b) => b.status === 'active') ?? [...blocks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
}
