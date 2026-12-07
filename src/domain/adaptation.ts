import type { MethodRule } from '@/domain/libraryTypes'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'
import type { ValidatedPlanAdjustment } from '@/lib/store/schema'
import { blockWeek, occurrences } from '@/domain/trainingBlock'

/**
 * Adaptive Schwierigkeit für Bibliothekspläne (Gesamtmaster v3 §11, Programm-
 * bibliothek §7).
 *
 * Grundsätze, die hier technisch durchgesetzt werden:
 *  - ±10/20/30 % ist ein WUNSCH, kein Multiplikator: er wählt, welche eine
 *    Stellgröße sich bewegt (Anstrengung, Sätze, Dauer), nie alle zugleich;
 *  - jede neue Dosis bleibt in den Grenzen der Methodenregel der Position —
 *    was die Grenze sprengen würde, bleibt unverändert;
 *  - nur künftige, nicht erledigte Einheiten; Entlastungswochen bleiben;
 *  - Schmerz in den letzten 14 Tagen sperrt jede Steigerung;
 *  - nichts ändert sich ohne «Übernehmen»: das Ergebnis ist ein Vorschlag,
 *    die Übernahme erzeugt eine neue Planversion mit Änderungsliste.
 *
 * Die Zuordnung Wunsch → Stellgröße ist eine PRODUKTENTSCHEIDUNG, keine
 * Literaturregel; sie steht in docs/training-engine.md und gehört zum Review.
 */

export type IntentPct = -30 | -20 | -10 | 10 | 20 | 30
export const INTENT_STEPS: IntentPct[] = [-30, -20, -10, 10, 20, 30]

export interface FeedbackReview {
  /** Frühester Review: ≥ 3 Tage seit Start und ≥ 2 Rückmeldungen in den letzten 14 Tagen. */
  eligible: boolean
  reason: 'too_early' | 'too_few' | 'fits' | 'too_easy' | 'too_hard' | 'pain'
  /** Vorgeschlagene Richtung; `null`, wenn es nichts vorzuschlagen gibt. */
  suggestedPct: IntentPct | null
  feedbackCount: number
  mean: number | null
}

const DAY_MS = 86_400_000
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY_MS

export function reviewFeedback(block: StoredTrainingBlock, today: string): FeedbackReview {
  const recent = block.completions.filter((c) => dayNum(today) - dayNum(c.day) <= 14 && dayNum(c.day) <= dayNum(today))
  const rated = recent.filter((c) => c.feedback != null)
  const mean = rated.length ? rated.reduce((a, c) => a + (c.feedback ?? 3), 0) / rated.length : null
  const base = { feedbackCount: rated.length, mean }
  if (dayNum(today) - dayNum(block.startDay) < 3) return { ...base, eligible: false, reason: 'too_early', suggestedPct: null }
  if (recent.some((c) => c.pain)) return { ...base, eligible: true, reason: 'pain', suggestedPct: -10 }
  if (rated.length < 2 || mean == null) return { ...base, eligible: false, reason: 'too_few', suggestedPct: null }
  if (mean <= 2) return { ...base, eligible: true, reason: 'too_easy', suggestedPct: 10 }
  if (mean >= 4) return { ...base, eligible: true, reason: 'too_hard', suggestedPct: -10 }
  return { ...base, eligible: true, reason: 'fits', suggestedPct: null }
}

export type Change = ValidatedPlanAdjustment['changes'][number]

/**
 * Teil-Index, der in einer Änderung «die Einheit selbst» meint (ihre geplante
 * Dauer, eigene Pläne). Eine Einheit hat höchstens 12 Teile (0–11), das
 * Speicherformat der Änderung erlaubt 0–12: 12 ist darum frei und eindeutig.
 */
export const SESSION_PART = 12
/** Per version, every applied difference must fit in the persisted change history. */
export const MAX_ADJUSTMENT_CHANGES = 400

export interface Proposal {
  pct: IntentPct
  changes: Change[]
  /** Positionen, die an der Regelgrenze stehen und deshalb gleich bleiben. */
  atLimit: number
  /** Positionen ohne dokumentierten Wertebereich. */
  noRuleRange?: number
  /** Steigerung gesperrt (Schmerz). */
  blocked: boolean
}

const bound = (r: MethodRule | undefined, key: string): [number, number] | null => {
  const b = r?.dose_bounds[key]
  return Array.isArray(b) ? b : null
}
const within = (value: number, bounds: [number, number]) => value >= bounds[0] && value <= bounds[1]

/** Eine wiederkehrende Vorlage mit absolviertem Termin bleibt als Planbeleg erhalten. */
export function futureUncompletedSessionIds(block: StoredTrainingBlock, today: string): Set<string> {
  const completed = new Set(block.completions.map((entry) => entry.sessionId))
  return new Set(occurrences(block, today)
    .filter((entry) => entry.date >= today && !completed.has(entry.session.id))
    .map((entry) => entry.session.id))
}

/** Künftige, nicht erledigte Einheiten außerhalb von Entlastungswochen. */
function adjustable(block: StoredTrainingBlock, today: string): StoredPlannedSession[] {
  const w = blockWeek(block, today)
  const fromWeek = w === 'before' ? 1 : w === 'after' ? block.weeks + 1 : w
  const open = futureUncompletedSessionIds(block, today)
  return block.sessions.filter((s) => s.kind === 'library' && s.note !== 'reduced' && s.weekFrom >= fromWeek && open.has(s.id))
}

export function proposeAdjustment(block: StoredTrainingBlock, pct: IntentPct, rules: MethodRule[], today: string): Proposal {
  const painRecent = block.completions.some((c) => c.pain && c.day <= today && dayNum(today) - dayNum(c.day) <= 14)
  if (pct > 0 && painRecent) return { pct, changes: [], atLimit: 0, blocked: true }
  const byId = new Map(rules.map((r) => [r.rule_id, r]))
  const step = Math.abs(pct) / 10
  const sign = pct > 0 ? 1 : -1
  const changes: Change[] = []
  let atLimit = 0
  let noRuleRange = 0
  for (const s of adjustable(block, today)) {
    s.blocks.forEach((p, i) => {
      if (p.type === 'library_exercise') {
        const rule = p.ruleId ? byId.get(p.ruleId) : undefined
        // ±10 → Anstrengung (RPE ±1); ±20 → Sätze ±1; ±30 → Sätze ±2. Je Position genau eine Stellgröße.
        if (step === 1 && p.rpe != null) {
          const next = p.rpe + sign
          const limits = bound(rule, 'rpe')
          if (!limits) noRuleRange++
          else if (next >= 1 && next <= 10 && within(next, limits)) changes.push({ sessionId: s.id, part: i, field: 'rpe', from: String(p.rpe), to: String(next), ruleId: p.ruleId })
          else atLimit++
        } else if (step >= 2 && p.sets != null) {
          const next = p.sets + sign * (step - 1)
          const limits = bound(rule, 'sets')
          if (!limits) noRuleRange++
          else if (next >= 1 && next <= 20 && within(next, limits)) changes.push({ sessionId: s.id, part: i, field: 'sets', from: String(p.sets), to: String(next), ruleId: p.ruleId })
          else atLimit++
        }
      } else if (p.type === 'library_conditioning' && p.durationMin != null) {
        const rule = s.ruleId ? byId.get(s.ruleId) : undefined
        const next = Math.round(p.durationMin * (1 + pct / 100))
        const b = bound(rule, 'duration_min')
        // Dauer nur, wo die Regel eine Dauergrenze kennt; sonst bleibt sie (keine Dosis ohne Regel).
        if (!b) noRuleRange++
        else if (next !== p.durationMin && within(next, b)) changes.push({ sessionId: s.id, part: i, field: 'durationMin', from: String(p.durationMin), to: String(next), ruleId: s.ruleId })
        else atLimit++
      }
    })
  }
  return { pct, changes, atLimit, noRuleRange, blocked: false }
}

/** Übernimmt einen Vorschlag: neue Planversion, Änderungsliste bleibt im Block (rekonstruierbar). */
export function applyAdjustment(block: StoredTrainingBlock, p: Proposal, meta: { id: string; now: string; source: 'feedback' | 'manual' | 'substitution' }): StoredTrainingBlock {
  if (p.blocked || p.changes.length === 0 || p.changes.length > MAX_ADJUSTMENT_CHANGES || block.planVersion >= 999) return block
  const bySession = new Map<string, Change[]>()
  for (const c of p.changes) bySession.set(c.sessionId, [...(bySession.get(c.sessionId) ?? []), c])
  const sessions = block.sessions.map((s) => {
    const cs = bySession.get(s.id)
    if (!cs) return s
    const whole = cs.find((x) => x.part === SESSION_PART && x.field === 'durationMin')
    return {
      ...s,
      ...(whole ? { plannedDurationMin: Number(whole.to) } : {}),
      blocks: s.blocks.map((part, i) => {
        const c = cs.find((x) => x.part === i)
        if (!c) return part
        if (part.type === 'library_exercise' && (c.field === 'rpe' || c.field === 'sets')) return { ...part, [c.field]: Number(c.to) }
        if (part.type === 'library_conditioning' && c.field === 'durationMin') return { ...part, durationMin: Number(c.to) }
        // Eigene und berechnete Pläne (ownAdaptation.ts): Sätze und Wiederholungen.
        if ((part.type === 'exercise' || part.type === 'strength') && (c.field === 'sets' || c.field === 'reps')) return { ...part, [c.field]: Number(c.to) }
        if (part.type === 'interval' && c.field === 'reps') return { ...part, repetitions: Number(c.to) }
        if (part.type === 'sprint_repeats' && (c.field === 'sets' || c.field === 'reps')) return c.field === 'sets' ? { ...part, sets: Number(c.to) } : { ...part, repetitions: Number(c.to) }
        if (part.type === 'library_exercise' && c.field === 'exercise') {
          const [exerciseId, ...name] = c.to.split('|')
          return { ...part, exerciseId, name: name.join('|') || part.name }
        }
        return part
      }),
    }
  })
  const toVersion = block.planVersion + 1
  const entry: ValidatedPlanAdjustment = { id: meta.id, at: meta.now, fromVersion: block.planVersion, toVersion, source: meta.source, intentPct: p.pct, changes: p.changes }
  return { ...block, sessions, planVersion: toVersion, adjustments: [...block.adjustments, entry].slice(-40), updatedAt: meta.now }
}

function stillAtChangedValue(session: StoredPlannedSession, change: Change): boolean {
  if (change.part === SESSION_PART) return change.field === 'durationMin' && String(session.plannedDurationMin) === change.to
  const part = session.blocks[change.part]
  if (!part) return false
  if (change.field === 'exercise') {
    return part.type === 'library_exercise' && `${part.exerciseId}|${part.name}`.slice(0, 120) === change.to
  }
  if (change.field === 'reps' && (part.type === 'interval' || part.type === 'sprint_repeats')) {
    return String(part.repetitions) === change.to
  }
  return change.field in part && String((part as Record<string, unknown>)[change.field]) === change.to
}

/** Die Rücknahme erzeugt eine neue Version nur für offene, noch unveränderte Positionen. */
export function revertLast(block: StoredTrainingBlock, meta: { id: string; now: string }): StoredTrainingBlock {
  const last = block.adjustments[block.adjustments.length - 1]
  if (!last) return block
  const open = futureUncompletedSessionIds(block, meta.now.slice(0, 10))
  const sessions = new Map(block.sessions.filter((session) => open.has(session.id)).map((session) => [session.id, session]))
  const changes = last.changes.flatMap((change) => {
    const session = sessions.get(change.sessionId)
    return session && stillAtChangedValue(session, change) ? [{ ...change, from: change.to, to: change.from }] : []
  })
  const inverse: Proposal = { pct: (-last.intentPct || 10) as IntentPct, changes, atLimit: 0, blocked: false }
  return applyAdjustment(block, inverse, { ...meta, source: 'manual' })
}

/**
 * Ersatz übernehmen: eine im Training ersetzte Übung auch in den folgenden,
 * nicht erledigten Einheiten des Blocks tauschen. Dosis und Methodenregel der
 * Position bleiben (der Ersatz teilt das Bewegungsmuster, `library.ts`); es
 * entsteht eine neue Planversion mit Änderungsliste, also rücknehmbar.
 * `from`/`to` der Änderung tragen `id|Name`.
 */
export function applySubstitution(block: StoredTrainingBlock, sub: { from: string; fromName: string; to: string; toName: string }, meta: { id: string; now: string; today: string }): StoredTrainingBlock {
  const open = futureUncompletedSessionIds(block, meta.today)
  const changes: Change[] = []
  for (const s of block.sessions) {
    if (s.kind !== 'library' || !open.has(s.id)) continue
    s.blocks.forEach((p, i) => {
      if (p.type === 'library_exercise' && p.exerciseId === sub.from) changes.push({ sessionId: s.id, part: i, field: 'exercise', from: `${sub.from}|${sub.fromName}`.slice(0, 120), to: `${sub.to}|${sub.toName}`.slice(0, 120), ruleId: p.ruleId })
    })
  }
  const next = applyAdjustment(block, { pct: 10, changes, atLimit: 0, blocked: false }, { id: meta.id, now: meta.now, source: 'substitution' })
  // Ein Ersatz ist kein Schwierigkeitswunsch: im Protokoll steht 0 %.
  return next === block ? block : { ...next, adjustments: next.adjustments.map((a) => (a.id === meta.id ? { ...a, intentPct: 0 } : a)) }
}
