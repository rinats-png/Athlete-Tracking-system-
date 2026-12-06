import { LEGACY_TO_REGISTRY } from '@/data/library/legacyExerciseMap'
import { matchExercise } from '@/domain/workoutImport'
import { CLOCK_LIMITS, type ClockSpec } from '@/domain/workoutClock'
import { MAX_FREE_EXERCISES, type FreePick } from '@/domain/freeSession'
import { routineReady, type RoutineBlockDraft, type RoutineDraft } from '@/domain/freeRoutine'

/** Beim Import gelten enge Eingabegrenzen und die Grenzen des Baukastens. */
export const WORKOUT_BOARD_LIMITS = { characters: 16_384, lines: 40, lineLength: 240 } as const

export interface BoardRow {
  line: number
  source: string
  input: string
  excluded: boolean
  exerciseId?: string
}

export type BoardIssue = 'unrecognized' | 'exercise' | 'amount' | 'clock' | 'limit' | 'emptyBlock' | 'targets'
type CatalogExercise = { id: string; name: string }

type Candidate =
  | { kind: 'movement'; exercise: string; pick: FreePick | null }
  | { kind: 'header'; block: RoutineBlockDraft }
  | { kind: 'issue'; issue: BoardIssue }

const NUM = String.raw`\d{1,5}(?:[.,]\d{1,3})?`
const DURATION = String.raw`(${NUM})\s*(s|sec|min|sek|minutes?|minuten?|seg|secondes?|seconden|sekunder|sekunderna)`
const AMOUNT = new RegExp(String.raw`^(${NUM})(?:\s*[-–]\s*(${NUM}))?\s*(km|m|reps?|wdh\.?|s|sec|min|seg|sek)?$`, 'i')
const WEIGHT = new RegExp(String.raw`^(${NUM})\s*(kg|lb|lbs)$`, 'i')
const STRENGTH = /^(?:strength|kraft|kracht|force|fuerza|styrke|styrka|hypertrophy|hypertrophie|hipertrofia)(?:\s*:\s*(.+))?$/i
const GROUP = /^(?:supers(?:et|atz)|giant set|circuit|zirkel|circuito)(?:\s*:\s*(.+))?$/i
const CLOCK = /^(E[23]MOM|EMOM|AMRAP|FOR[ -]TIME|TABATA|HIIT|INTERVALL(?:E|EN)?|INTERVALS?|COUNTDOWN|STOPPUHR|STOPWATCH|BOXING|BOXEN|MMA|GRAPPLING)(?=\s|:|$)\s*:?\s*(.*)$/i
const RUN = /^(?:lauf|laufen|run|running|course|lopen|løb|løping|löpning|carrera)\s*:?\s+(.+)$/i
const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const number = (text: string) => Number(text.replace(',', '.'))
const within = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max

export function workoutBoardRows(source: string): BoardRow[] | null {
  if (source.length > WORKOUT_BOARD_LIMITS.characters) return null
  const lines = source.split(/\r?\n/)
  const rows = lines.flatMap((original, index) => {
    const input = original.trim()
    return input ? [{ line: index + 1, source: original, input, excluded: false }] : []
  })
  return rows.length <= WORKOUT_BOARD_LIMITS.lines ? rows : null
}

function lookup(name: string, exercises: readonly CatalogExercise[], confirmedId?: string): CatalogExercise | null {
  if (confirmedId) return exercises.find(({ id }) => id === confirmedId) ?? null
  const normalized = normalize(name)
  if (!normalized) return null
  const exact = new Map(exercises.filter(({ id, name }) => normalize(name) === normalized || normalize(id) === normalized).map((entry) => [entry.id, entry]))
  if (exact.size > 1) return null
  if (exact.size === 1) return [...exact.values()][0]
  const historical = matchExercise(name)
  return exercises.find(({ id }) => historical != null && id === LEGACY_TO_REGISTRY[historical]) ?? null
}

function seconds(value: string, maximum: number = CLOCK_LIMITS.workS.max, minimum: number = CLOCK_LIMITS.workS.min): number | null {
  const match = new RegExp(`^${DURATION}$`, 'i').exec(value.trim())
  if (!match) return null
  const result = number(match[1]) * (/^min/i.test(match[2]) ? 60 : 1)
  const rounded = Math.round(result)
  return within(rounded, minimum, maximum) && Math.abs(result - rounded) < 1e-8 ? rounded : null
}

function clockHeader(text: string): Candidate | null {
  const match = CLOCK.exec(text)
  if (!match) return null
  const label = match[1].toUpperCase()
  const tail = match[2].trim()
  const invalid = { kind: 'issue', issue: 'clock' } as const
  const clock = (preset: Extract<RoutineBlockDraft, { kind: 'clock' }>['preset'], kind: ClockSpec['kind'], workS: number, restS = 0, rounds = 1): Candidate => ({
    kind: 'header',
    block: { kind: 'clock', name: label, preset, spec: { kind, workS, restS, rounds, warnS: 0, prepS: 0 } },
  })

  if (/^(?:E[23]?MOM)$/.test(label)) {
    const pace = label === 'E2MOM' ? 120 : label === 'E3MOM' ? 180 : 60
    const preset = label === 'E2MOM' ? 'e2mom' : label === 'E3MOM' ? 'e3mom' : 'emom'
    const explicit = /^(\d{1,2})\s+(?:rounds?|runden|tours?|rondas?|rundor|runder|rondes?)$/i.exec(tail)
    const total = seconds(tail)
    const rounds = explicit ? Number(explicit[1]) : total == null ? 0 : total / pace
    return within(rounds, CLOCK_LIMITS.rounds.min, CLOCK_LIMITS.rounds.max) ? clock(preset, 'emom', pace, 0, rounds) : invalid
  }
  if (/^FOR[ -]TIME$/.test(label)) {
    const cap = seconds(tail.replace(/^(?:time\s+)?cap\s*:?\s*/i, ''))
    return !tail || cap != null ? clock('fortime', 'fortime', cap ?? 0) : invalid
  }
  if (label === 'STOPPUHR' || label === 'STOPWATCH') return !tail ? clock('stopwatch', 'fortime', 0) : invalid
  if (label === 'AMRAP' || label === 'COUNTDOWN') {
    const work = seconds(tail)
    return work == null ? invalid : label === 'AMRAP' ? clock('amrap', 'amrap', work) : clock('countdown', 'countdown', work)
  }
  const intervals = /^(\d{1,2})\s*[x×]\s*([^/]+)\/\s*(.+)$/i.exec(tail)
  if (!intervals) return invalid
  const rounds = Number(intervals[1])
  const work = seconds(intervals[2])
  // Eine ausdrücklich genannte Pause von null Sekunden ist zulässig.
  const rest = seconds(intervals[3], CLOCK_LIMITS.restS.max, CLOCK_LIMITS.restS.min)
  if (work == null || rest == null || !within(rounds, CLOCK_LIMITS.rounds.min, CLOCK_LIMITS.rounds.max)) return invalid
  if (label === 'BOXING' || label === 'BOXEN' || label === 'MMA' || label === 'GRAPPLING') {
    const preset = label === 'MMA' ? 'mma' : label === 'GRAPPLING' ? 'grappling' : 'boxing'
    return clock(preset, 'rounds', work, rest, rounds)
  }
  const kind = label === 'TABATA' ? 'tabata' : 'intervals'
  return clock(kind, kind, work, rest, rounds)
}

function movement(row: BoardRow, exercises: readonly CatalogExercise[], inTimedBlock: boolean): Candidate {
  const text = row.input.replace(/^[-•]\s+/, '').trim()
  const separated = text.split(/\s*\|\s*/)
  const conventional = /^(.+?)\s+(\d{1,2}\s*[x×]\s*[^@]+?)(?:\s*@\s*(.+))?$/i.exec(text)
  const prefixed = /^(\d{1,2}\s*[x×]\s*\d{1,5}(?:\s*[-–]\s*\d{1,5})?)\s+(.+?)(?:\s*@\s*(.+))?$/i.exec(text)
  const single = /^(\d{1,5}(?:[.,]\d{1,3})?(?:\s*(?:km|m|min|s))?)\s+(.+?)(?:\s*@\s*(.+))?$/i.exec(text)
  const [name, dosage, rawWeight, rawRest] = separated.length >= 2 && separated.length <= 4 ? separated
    : conventional ? [conventional[1], conventional[2], conventional[3]]
    : prefixed ? [prefixed[2], prefixed[1], prefixed[3]]
    : inTimedBlock && single ? [single[2], single[1], single[3]]
    : ['', '', undefined]
  if (!name || !dosage || !/[\p{L}]/u.test(name)) return { kind: 'issue', issue: 'unrecognized' }

  const dose = /^(\d{1,2})\s*[x×]\s*(.+)$/i.exec(dosage)
  const sets = dose ? Number(dose[1]) : inTimedBlock ? 1 : 0
  const amount = AMOUNT.exec(dose ? dose[2].trim() : dosage)
  const weight = rawWeight ? WEIGHT.exec(rawWeight) : null
  const restText = rawRest?.replace(/^(?:rest|pause)\s*:?\s*/i, '').replace(/\s+(?:rest|pause)$/i, '')
  const rest = restText == null ? null : seconds(restText, CLOCK_LIMITS.restS.max, CLOCK_LIMITS.restS.min)
  if (!within(sets, 1, 20) || !amount || (rawWeight && !weight) || (rawRest != null && (rest == null || inTimedBlock))) return { kind: 'issue', issue: 'amount' }
  const unit = amount[3]?.toLowerCase()
  const canonicalUnit = unit === 'km' || unit === 'm' ? 'm' : unit === 'min' || unit === 's' || unit === 'sec' || unit === 'sek' || unit === 'seg' ? 's' : ''
  const multiply = unit === 'min' ? 60 : unit === 'km' ? 1000 : 1
  const min = Math.round(number(amount[1]) * multiply * 1000) / 1000
  const max = amount[2] == null ? min : Math.round(number(amount[2]) * multiply * 1000) / 1000
  const amountLimit = canonicalUnit === 'm' ? 100_000 : canonicalUnit === 's' ? 36_000 : 100
  const weightKg = weight ? number(weight[1]) * (weight[2].toLowerCase() === 'kg' ? 1 : .45359237) : null
  if (!within(min, 1, amountLimit) || !within(max, min, amountLimit) || (weightKg != null && weightKg > 1000)) return { kind: 'issue', issue: 'amount' }

  const exercise = lookup(name, exercises, row.exerciseId)
  const reps = `${min}${min === max ? '' : `–${max}`}${canonicalUnit ? ` ${canonicalUnit}` : ''}`
  return {
    kind: 'movement',
    exercise: name,
    pick: exercise ? {
      exerciseId: exercise.id, name: exercise.name, sets, reps,
      ...(weightKg == null ? {} : { weightKg: Math.round(weightKg * 100) / 100 }),
      ...(rest == null ? {} : { restS: rest }),
    } : null,
  }
}

function candidate(row: BoardRow, exercises: readonly CatalogExercise[], inTimedBlock: boolean): Candidate {
  const text = row.input.trim()
  if (text.length > WORKOUT_BOARD_LIMITS.lineLength) return { kind: 'issue', issue: 'limit' }
  const strength = STRENGTH.exec(text)
  const group = GROUP.exec(text)
  if (strength || group) {
    const name = (strength ?? group)?.[1]?.trim() || (group ? text : '')
    return name.length > 80 ? { kind: 'issue', issue: 'limit' }
      : { kind: 'header', block: { kind: 'strength', name, picks: [], ...(group ? { group: true } : {}) } }
  }
  const clock = clockHeader(text)
  if (clock) return clock
  const run = RUN.exec(text)
  if (!run) return movement(row, exercises, inTimedBlock)
  const [distance, time] = run[1].split(/\s*[@|]\s*/)
  const dist = new RegExp(`^(${NUM})\\s*(km|m)$`, 'i').exec(distance)
  const targetM = dist ? number(dist[1]) * (dist[2].toLowerCase() === 'km' ? 1000 : 1) : null
  const targetS = seconds(time ?? distance, 36_000)
  if (run[1].split(/[@|]/).length > 2 || (targetM == null && (time != null || targetS == null)) || (time != null && targetS == null) ||
    (targetM != null && !within(targetM, 100, 100_000)) || (targetS != null && targetS % 60 !== 0)) return { kind: 'issue', issue: 'targets' }
  return { kind: 'header', block: { kind: 'run', name: text.slice(0, 60), targetM, targetMin: targetS == null ? null : targetS / 60 } }
}

export interface BoardReview {
  draft: RoutineDraft | null
  limited: boolean
  entries: { line: number; issue?: BoardIssue; block?: RoutineBlockDraft; exercise?: string; pick?: FreePick }[]
}

/** Bausteine entstehen nur aus lesbaren, bestätigbaren Zeilen. Unklar bleibt im Prüfprotokoll. */
export function reviewWorkoutBoard(title: string, rows: readonly BoardRow[], exercises: readonly CatalogExercise[], defaultStrengthName: string): BoardReview {
  const entries: BoardReview['entries'] = []
  const blocks: RoutineBlockDraft[] = []
  let current: RoutineBlockDraft | undefined
  let header: BoardReview['entries'][number] | undefined

  const finishBlock = () => {
    if (!current) return
    if ((current.kind === 'strength' && current.picks.length === 0) ||
      (current.kind === 'clock' && ['emom', 'e2mom', 'e3mom', 'amrap', 'fortime'].includes(current.preset) && !current.tasks)) {
      if (header) header.issue = 'emptyBlock'
    } else blocks.push(current)
    current = undefined
    header = undefined
  }

  for (const row of rows) {
    if (row.excluded) continue
    const entry: BoardReview['entries'][number] = { line: row.line }
    entries.push(entry)
    const parsed = candidate(row, exercises, current?.kind === 'clock')
    if (parsed.kind === 'issue') {
      entry.issue = parsed.issue
      continue
    }
    if (parsed.kind === 'header') {
      finishBlock()
      current = parsed.block
      if (current.kind === 'strength' && !current.name) current.name = defaultStrengthName
      entry.block = current
      header = entry
      continue
    }
    entry.exercise = parsed.exercise
    if (!parsed.pick) {
      entry.issue = 'exercise'
      continue
    }
    entry.pick = parsed.pick
    if (current?.kind === 'clock') {
      const exercise = parsed.pick
      const task = `${exercise.name} ${exercise.sets > 1 ? `${exercise.sets} × ` : ''}${exercise.reps}${exercise.weightKg == null ? '' : ` @ ${exercise.weightKg} kg`}`
      const tasks = current.tasks ? `${current.tasks}\n${task}` : task
      if (tasks.length > 200) entry.issue = 'limit'
      else current.tasks = tasks
    } else {
      if (current?.kind !== 'strength') {
        finishBlock()
        current = { kind: 'strength', name: defaultStrengthName, picks: [] }
      }
      if (current.picks.length >= MAX_FREE_EXERCISES || current.picks.some((pick) => pick.exerciseId === parsed.pick?.exerciseId)) entry.issue = 'limit'
      else current.picks.push(parsed.pick)
    }
  }
  finishBlock()
  // Der tatsächliche Baukasten entscheidet weiterhin über seine eigene Zulässigkeit.
  const draft = { title: title.trim(), blocks }
  const limited = blocks.length > 0 && draft.title.length > 0 && !routineReady(draft)
  return { entries, limited, draft: draft.title.length <= 60 && routineReady(draft) && !entries.some(({ issue }) => issue) ? draft : null }
}
