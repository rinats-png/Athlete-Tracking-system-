import type { DoubleProgressionRule, LoadRule, ProgressionRule } from '@/data/progressionRules'
import type { PlanMode } from '@/domain/planMode'
import type { SetLogEntry } from '@/domain/setLog'
import { reviewFeedback } from '@/domain/adaptation'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Wann spricht eine Progressionsregel (`data/progressionRules.ts`) für eine
 * höhere Last? Rein: kein React, kein Speicher.
 *
 * Gezählt wird je Einheit der LETZTE Arbeitssatz der Übung (Aufwärmsätze
 * zählen nicht). Ziel ist die obere Zahl der geplanten Wiederholungen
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
      const work = (c.sets ?? []).filter((s: SetLogEntry) => s.exerciseId === exerciseId && s.kind !== 'warmup' && s.reps != null)
      if (work.length > 0) out.push({ day: c.day, reps: work.sort((a, z) => a.set - z.set)[work.length - 1].reps as number })
    }
  return out.sort((a, z) => z.day.localeCompare(a.day)).slice(0, n)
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
  if (ctx.session.note === 'reduced') out.push('deload')
  const today = dayNum(ctx.today)
  if (ctx.blocks.some((b) => b.completions.some((c) => c.pain && dayNum(c.day) <= today && today - dayNum(c.day) <= 14))) out.push('pain')
  const days = [today, ...ctx.recent.map((r) => dayNum(r.day))]
  if (days.some((d, i) => i > 0 && days[i - 1] - d > PROGRESSION_MAX_GAP_DAYS)) out.push('pause')
  const block = ctx.blocks.find((b) => b.status === 'active' && b.sessions.some((s) => s.id === ctx.session.id))
  if (block) {
    const r = reviewFeedback(block, ctx.today)
    if (r.suggestedPct != null && r.suggestedPct < 0) out.push('feedback_down')
  }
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

/** Obere Zahl einer Wiederholungs-SPANNE («6–8» → 8); ein einzelnes Ziel ist keine Spanne. */
export function rangeTopOf(planned: string | null | undefined): number | null {
  const m = planned?.match(/^\s*(\d+)\s*[–-]\s*(\d+)/)
  return m && Number(m[2]) > Number(m[1]) && targetRepsOf(planned) === Number(m[2]) ? Number(m[2]) : null
}

/**
 * Doppelte Progression: zählt nur die jüngste Einheit und nur gerade
 * Arbeitssätze mit derselben Last. Ohne Spanne, ohne Last, mit gemischten
 * Lasten oder nach einer Entlastungseinheit sagt die Regel nichts.
 */
export function doubleProgression(rule: DoubleProgressionRule, exerciseId: string, blocks: StoredTrainingBlock[], planned: { reps: string | null | undefined; sets: number | null }): DoubleState | null {
  const top = rangeTopOf(planned.reps)
  if (top == null) return null
  const latest = blocks
    .flatMap((b) => b.completions.map((c) => ({ day: c.day, reduced: b.sessions.find((s) => s.id === c.sessionId)?.note === 'reduced', work: (c.sets ?? []).filter((s: SetLogEntry) => s.exerciseId === exerciseId && s.kind !== 'warmup' && s.reps != null) })))
    .filter((x) => x.work.length > 0)
    .sort((a, z) => z.day.localeCompare(a.day))[0]
  if (!latest || latest.reduced) return null
  const kg = latest.work[0].weightKg
  if (kg == null || kg <= 0 || latest.work.some((s) => s.kind === 'drop' || s.weightKg !== kg)) return null
  const sets = [...latest.work].sort((a, z) => a.set - z.set)
  const reps = sets.map((s) => s.reps as number)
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
  const free = (recent: { day: string }[]) => progressionBlockers({ today, session, blocks, recent }).length === 0
  const d = ctx.hasReserve && progressionVisible(rules.double, mode) ? doubleProgression(rules.double, ctx.exerciseId, blocks, ctx.planned) : null
  const double: LoadHint | null = d && !(ctx.lastDay != null && ctx.lastDay > d.day) && free([d]) ? { kind: 'double', rule: rules.double, ...d } : null
  if (d?.state === 'raise' && double) return double
  if (progressionVisible(rules.twoForTwo, mode)) {
    const target = targetRepsOf(ctx.planned.reps)
    const recent = recentLastSets(ctx.exerciseId, blocks, rules.twoForTwo.consecutiveSessions)
    if (target != null && suggestsIncrease(rules.twoForTwo, recent, target) && free(recent)) return { kind: 'two_for_two', rule: rules.twoForTwo, target, recent }
  }
  return double
}
