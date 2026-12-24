import type { DoubleProgressionRule, LoadRule, ProgressionRule } from '@/data/progressionRules'
import type { PlanMode } from '@/domain/planMode'
import type { SetLogEntry } from '@/domain/setLog'
import { PAIN_LOCK_DAYS, reviewFeedback } from '@/domain/adaptation'
import { blockWeek, sessionInWeek } from '@/domain/trainingBlock'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Wann spricht eine Progressionsregel (`data/progressionRules.ts`) für eine
 * höhere Last? Rein: kein React, kein Speicher.
 *
 * Gezählt wird je Einheit der LETZTE Arbeitssatz der Übung (Aufwärm- und
 * Drop-Sätze zählen nicht: ein Drop-Satz hat weniger Last). Ziel ist die obere Zahl der geplanten Wiederholungen
 * («6–8» → 8): Wer am oberen Ende zwei darüber liegt, liegt über der Spanne.
 */

/** Obere Zahl einer Wiederholungsangabe: «8» → 8, «6–8» → 8, «8 je Seite» → 8; ohne Zahl, mit Zeiteinheit oder Strecke («45 m») null. */
export function targetRepsOf(planned: string | null | undefined): number | null {
  if (!planned || /\d\s*(s|sek|sec|min|m)\b/i.test(planned)) return null
  const nums = planned.match(/\d+/g)?.map(Number) ?? []
  return nums.length > 0 ? Math.max(...nums) : null
}

/** Die letzten Einheiten mit dieser Übung, jüngste zuerst: je Einheit die Wiederholungen des letzten Arbeitssatzes. */
export function recentLastSets(exerciseId: string, blocks: StoredTrainingBlock[], n: number): { day: string; reps: number }[] {
  const out: { day: string; reps: number }[] = []
  for (const b of blocks)
    for (const c of b.completions) {
      const work = (c.sets ?? []).filter((s: SetLogEntry) => s.exerciseId === exerciseId && s.kind !== 'warmup' && s.kind !== 'drop' && s.reps != null)
      if (work.length > 0) out.push({ day: c.day, reps: work.sort((a, z) => a.set - z.set)[work.length - 1].reps as number })
    }
  return out.sort((a, z) => z.day.localeCompare(a.day)).slice(0, n)
}

/**
 * Sind die gezählten Einheiten mit heute vergleichbar? Nur mit einer einzigen
 * eingetragenen Last über alle Arbeitssätze und derselben Vorgabe wie heute: «zwei
 * mehr als geplant» sagt sonst nichts über die Last, die heute ansteht. War die
 * Übung damals nur Ersatz oder ist die Einheit unbekannt, fehlt die Vorgabe: Stille.
 * Verglichen werden bewusst nur die jüngsten Einheiten. Bei wechselnder Vorgabe
 * (schwer, leicht) oder ungekennzeichneten Aufwärmsätzen schweigt die Regel lieber.
 */
export function sameBasis(exerciseId: string, blocks: StoredTrainingBlock[], recent: { day: string }[], reps: string | null | undefined): boolean {
  const days = new Set(recent.map((x) => x.day))
  const loads = new Set<number | null>()
  for (const b of blocks)
    for (const c of b.completions) {
      if (!days.has(c.day)) continue
      const work = (c.sets ?? []).filter((s: SetLogEntry) => s.exerciseId === exerciseId && s.kind !== 'warmup' && s.kind !== 'drop' && s.reps != null)
      if (work.length === 0) continue
      work.forEach((s) => loads.add(s.weightKg ?? null))
      const then = b.sessions.find((s) => s.id === c.sessionId)?.blocks.find((p) => p.type === 'library_exercise' && p.exerciseId === exerciseId)
      if (then?.type !== 'library_exercise' || targetRepsOf(then.reps) !== targetRepsOf(reps)) return false
    }
  return loads.size === 1 && !loads.has(null)
}

/** Ist die Regel in diesem Bau sichtbar? Ungeprüft nur in der Vorschau. */
export const progressionVisible = (rule: Pick<LoadRule, 'review'>, mode: PlanMode): boolean => mode === 'preview' || (mode === 'live' && rule.review.state === 'reviewed')

/** Spricht die Regel für eine Steigerung? Braucht so viele Einheiten, wie die Regel verlangt, sonst nein. */
export function suggestsIncrease(rule: ProgressionRule, recent: { reps: number }[], targetReps: number | null): boolean {
  if (targetReps == null || recent.length < rule.consecutiveSessions) return false
  return recent.slice(0, rule.consecutiveSessions).every((s) => s.reps >= targetReps + rule.repsOverTarget)
}

/**
 * Was einen Steigerungshinweis trotz erfüllter Regel SPERRT (R11.5,
 * Langzeitsimulation). Ohne diese Sperren sagte der Player «Last steigern»,
 * während der Plan im selben Moment etwas anderes sagt:
 *
 *  - `deload`: die Einheit liegt in einer Entlastungswoche des Plans
 *    (`note: 'reduced'`) — der Plan senkt, der Hinweis höbe an;
 *  - `pain`: Schmerz in den letzten 14 Tagen — dieselbe Sperre wie für jede
 *    Steigerung in `adaptation.ts`;
 *  - `pause`: zwischen den gezählten Einheiten oder seit der jüngsten bis
 *    heute liegen mehr als {@link PROGRESSION_MAX_GAP_DAYS} Tage — «zwei
 *    Einheiten in Folge» vor einer langen Pause sagen nichts über heute;
 *  - `feedback_down`: die Rückmeldungen des Blocks schlagen eine Rücknahme
 *    vor (zu schwer oder Schmerz, `reviewFeedback`).
 *
 * Die Sperren dosieren nichts und setzen keine Last fest; sie verhindern nur
 * zwei widersprüchliche Aussagen. Die 14 Tage sind das Fenster, das die App
 * schon für Rückmeldung und Schmerz benutzt — eine Produktfestlegung, keine
 * Trainingsregel (gehört zur fachlichen Prüfung, docs/r11/langzeitsimulation.md).
 */
export type ProgressionBlocker = 'deload' | 'pain' | 'pause' | 'feedback_down'

/** Höchster Abstand in Tagen zwischen den gezählten Einheiten und bis heute. */
export const PROGRESSION_MAX_GAP_DAYS = 14

const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000

export function progressionBlockers(ctx: {
  today: string
  session: Pick<StoredPlannedSession, 'id' | 'note'>
  blocks: StoredTrainingBlock[]
  /** Die gezählten Einheiten, jüngste zuerst (`recentLastSets`). */
  recent: { day: string }[]
}): ProgressionBlocker[] {
  const out: ProgressionBlocker[] = []
  // Eine freie Einheit gehört zu keinem Block: dann gilt die Lage des aktiven.
  const active = ctx.blocks.filter((b) => b.status === 'active')
  const own = active.find((b) => b.sessions.some((s) => s.id === ctx.session.id))
  const reducedWeek = (b: StoredTrainingBlock) => {
    const w = blockWeek(b, ctx.today)
    return typeof w === 'number' && b.sessions.some((s) => !s.removed && s.note === 'reduced' && sessionInWeek(s, w, b.weeks))
  }
  if (ctx.session.note === 'reduced' || (!own && active.some(reducedWeek))) out.push('deload')
  const today = dayNum(ctx.today)
  if (ctx.blocks.some((b) => b.completions.some((c) => c.pain && dayNum(c.day) <= today && today - dayNum(c.day) <= PAIN_LOCK_DAYS))) out.push('pain')
  const days = [today, ...ctx.recent.map((r) => dayNum(r.day))]
  if (days.some((d, i) => i > 0 && days[i - 1] - d > PROGRESSION_MAX_GAP_DAYS)) out.push('pause')
  const down = (b: StoredTrainingBlock) => (reviewFeedback(b, ctx.today).suggestedPct ?? 0) < 0
  if ((own ? [own] : active).some(down)) out.push('feedback_down')
  return out
}

/** Stand der doppelten Progression nach der letzten Einheit mit dieser Übung. */
export interface DoubleState {
  /** `raise`: Bedingung erfüllt · `reserve`: Reserve nicht eingetragen · `close`: zu wenig Reserve · `hold`: noch nicht am oberen Ende. */
  state: 'raise' | 'reserve' | 'close' | 'hold'
  day: string
  reps: number[]
  weightKg: number
  top: number
}

/** Wiederholungs-SPANNE («6–8» → 6 und 8); ein einzelnes Ziel ist keine. */
export function rangeOf(planned: string | null | undefined): [number, number] | null {
  const m = planned?.match(/^\s*(\d+)\s*[–-]\s*(\d+)/)
  return m && Number(m[2]) > Number(m[1]) && targetRepsOf(planned) === Number(m[2]) ? [Number(m[1]), Number(m[2])] : null
}

/**
 * Doppelte Progression: zählt nur die jüngste Einheit und nur gerade
 * Arbeitssätze mit derselben Last. Sie sagt nichts ohne Spanne, ohne Last, mit
 * gemischten Lasten, nach einer Entlastungseinheit, unter der Spanne (die Last
 * war zu schwer) oder wenn damals eine andere Vorgabe galt.
 */
export function doubleProgression(rule: DoubleProgressionRule, exerciseId: string, blocks: StoredTrainingBlock[], planned: { reps: string | null | undefined; sets: number | null }): DoubleState | null {
  const range = rangeOf(planned.reps)
  if (!range) return null
  const [bottom, top] = range
  const latest = blocks
    .flatMap((b) => b.completions.map((c) => ({ day: c.day, session: b.sessions.find((s) => s.id === c.sessionId), work: (c.sets ?? []).filter((s: SetLogEntry) => s.exerciseId === exerciseId && s.kind !== 'warmup' && s.reps != null) })))
    .filter((x) => x.work.length > 0)
    .sort((a, z) => z.day.localeCompare(a.day))[0]
  if (!latest?.session || latest.session.note === 'reduced') return null
  const then = latest.session.blocks.find((p) => p.type === 'library_exercise' && p.exerciseId === exerciseId)
  if (then?.type !== 'library_exercise' || rangeOf(then.reps)?.join() !== range.join()) return null
  const kg = latest.work[0].weightKg
  if (kg == null || kg <= 0 || latest.work.some((s) => s.kind === 'drop' || s.weightKg !== kg)) return null
  const sets = [...latest.work].sort((a, z) => a.set - z.set)
  const reps = sets.map((s) => s.reps as number)
  if (reps.some((n) => n < bottom)) return null
  const full = reps.every((n) => n >= top) && reps.length >= (planned.sets ?? 1)
  const state = !full ? 'hold' : sets.some((s) => s.rir != null && s.rir < rule.minReserve) ? 'close' : sets.some((s) => s.rir == null) ? 'reserve' : 'raise'
  return { state, day: latest.day, reps, weightKg: kg, top }
}

/** Der eine Hinweis zur Last, den eine Übung heute bekommt. */
export type LoadHint =
  | { kind: 'youth' }
  | { kind: 'two_for_two'; rule: ProgressionRule; target: number; recent: { day: string; reps: number }[] }
  | ({ kind: 'double'; rule: DoubleProgressionRule } & DoubleState)

/**
 * Genau ein Hinweis, nie zwei: unter 18 nur «Technik vor Last»; sonst eine
 * erfüllte Steigerung, zuletzt der Zwischenstand der doppelten Progression.
 * Ungeprüfte Regeln und gesperrte Lagen (`progressionBlockers`) sagen nichts.
 */
export function loadHint(ctx: {
  mode: PlanMode
  rules: { twoForTwo: ProgressionRule; double: DoubleProgressionRule; youth: LoadRule }
  minor: boolean
  exerciseId: string
  planned: { reps: string | null | undefined; sets: number | null }
  /** Hat die Übung ein Feld für die Reserve? Ohne es sagt die doppelte Progression nichts. */
  hasReserve: boolean
  /** Letzter Tag mit dieser Übung, auch frei trainiert. Ist er jünger als die letzte Plan-Einheit, gilt deren Last nicht mehr. */
  lastDay: string | null
  today: string
  session: Pick<StoredPlannedSession, 'id' | 'note'>
  blocks: StoredTrainingBlock[]
}): LoadHint | null {
  const { rules, mode, today, session, blocks } = ctx
  if (ctx.minor) return progressionVisible(rules.youth, mode) ? { kind: 'youth' } : null
  // Danach frei trainiert oder in einer Entlastungseinheit gezählt: diese Zahlen sagen nichts über die heutige Last.
  const reducedOn = (day: string) => blocks.some((b) => b.completions.some((c) => c.day === day && (c.sets ?? []).some((s) => s.exerciseId === ctx.exerciseId) && b.sessions.find((s) => s.id === c.sessionId)?.note === 'reduced'))
  const free = (recent: { day: string }[]) =>
    !(ctx.lastDay != null && recent.length > 0 && ctx.lastDay > recent[0].day) && !recent.some((r) => reducedOn(r.day)) && progressionBlockers({ today, session, blocks, recent }).length === 0
  const d = ctx.hasReserve && progressionVisible(rules.double, mode) ? doubleProgression(rules.double, ctx.exerciseId, blocks, ctx.planned) : null
  const double: LoadHint | null = d && free([d]) ? { kind: 'double', rule: rules.double, ...d } : null
  // Ohne Reserve am oberen Ende geht «bleib bei dieser Last» vor.
  if (double && (d?.state === 'raise' || d?.state === 'close')) return double
  if (progressionVisible(rules.twoForTwo, mode)) {
    const target = targetRepsOf(ctx.planned.reps)
    const recent = recentLastSets(ctx.exerciseId, blocks, rules.twoForTwo.consecutiveSessions)
    if (target != null && suggestsIncrease(rules.twoForTwo, recent, target) && sameBasis(ctx.exerciseId, blocks, recent, ctx.planned.reps) && free(recent)) return { kind: 'two_for_two', rule: rules.twoForTwo, target, recent }
  }
  return double
}
