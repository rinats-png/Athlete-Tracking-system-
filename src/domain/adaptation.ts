import type { MethodRule } from '@/domain/libraryTypes'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'
import type { ValidatedPlanAdjustment } from '@/lib/store/schema'
import { blockWeek } from '@/domain/blockDays'
import { suggestsFromFeedback, type PlanMode } from '@/domain/planMode'

/**
 * Adaptive Schwierigkeit für Bibliothekspläne (Gesamtmaster v3 §11, Programm-
 * bibliothek §7).
 *
 * Grundsätze, die hier technisch durchgesetzt werden:
 *  - ±10/20/30 ist ein WUNSCH: bei Übungen wählt er, welche eine Stellgröße
 *    sich bewegt (Anstrengung oder Sätze), nie alle zugleich; nur die Dauer
 *    (Ausdauerteile) wird mit der Prozentzahl gerechnet;
 *  - KYDON schlägt von selbst nie eine Steigerung vor, nur eine Rücknahme;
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

// Stufen, 3 Tage, 2 Rückmeldungen, 14 Tage, Mittel 2 und 4: Festlegungen von KYDON ohne Studienbeleg.
export type IntentPct = -30 | -20 | -10 | 10 | 20 | 30
export const INTENT_STEPS: IntentPct[] = [-30, -20, -10, 10, 20, 30]

export interface FeedbackReview {
  /** Frühester Review: ≥ 3 Tage seit Start und ≥ 2 Rückmeldungen in den letzten 14 Tagen. */
  eligible: boolean
  reason: 'too_early' | 'too_few' | 'fits' | 'too_easy' | 'easy_minor' | 'too_easy_held' | 'too_hard' | 'too_hard_held' | 'pain' | 'pain_held'
  /** Vorgeschlagene Rücknahme; `null`, wenn es nichts vorzuschlagen gibt. */
  suggestedPct: IntentPct | null
  feedbackCount: number
  mean: number | null
}

const DAY_MS = 86_400_000
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY_MS

/** Schmerz in den letzten 14 Tagen, gleich in welchem Block er gemeldet wurde. */
export const painRecently = (blocks: StoredTrainingBlock[], today: string): boolean =>
  blocks.some((b) => b.completions.some((c) => c.pain && dayNum(today) - dayNum(c.day) <= 14))

/** An wie vielen erledigten Einheiten Beschwerden angekreuzt sind, gleich wie alt. */
export const painMarks = (blocks: StoredTrainingBlock[]): number =>
  blocks.reduce((n, b) => n + b.completions.filter((c) => c.pain).length, 0)

/** Die Angabe «Beschwerden» weg, die Einheiten bleiben. Unverändertes bleibt dasselbe Objekt. */
export const withoutPainMarks = (blocks: StoredTrainingBlock[]): StoredTrainingBlock[] =>
  painMarks(blocks) === 0 ? blocks : blocks.map((b) => (painMarks([b]) === 0 ? b : { ...b, completions: b.completions.map((c) => (c.pain ? { ...c, pain: false } : c)) }))

/**
 * `painKnown`: false, wenn Schmerzmarken anderer Geräte hier nicht ankommen
 * (ohne Einwilligung). `pain: false` heisst dann «unbekannt», nicht «kein
 * Schmerz», und es wird keine Steigerung vorgeschlagen (KYDON-Regel, nicht
 * wissenschaftlich geprüft).
 * Ob die Oberfläche die Richtung zeigen darf, entscheidet `shownReview`.
 *
 * Unter 18 (`minor`) schlägt die App nie eine Steigerung vor: darüber entscheidet
 * die Fachperson vor Ort.
 */
// Stufen, 3 Tage, 2 Rückmeldungen, 14 Tage, Mittel 2 und 4: Festlegungen von KYDON ohne Studienbeleg.
export function reviewFeedback(block: StoredTrainingBlock, today: string, painKnown = true, blocks: StoredTrainingBlock[] = [block], minor = false): FeedbackReview {
  const recent = block.completions.filter((c) => dayNum(today) - dayNum(c.day) <= 14 && dayNum(c.day) <= dayNum(today))
  const rated = recent.filter((c) => c.feedback != null)
  const mean = rated.length ? rated.reduce((a, c) => a + (c.feedback ?? 3), 0) / rated.length : null
  const base = { feedbackCount: rated.length, mean }
  if (dayNum(today) - dayNum(block.startDay) < 3) return { ...base, eligible: false, reason: 'too_early', suggestedPct: null }
  if (recent.some((c) => c.pain) || painRecently(blocks, today)) return { ...base, eligible: true, reason: 'pain', suggestedPct: -10 }
  if (rated.length < 2 || mean == null) return { ...base, eligible: false, reason: 'too_few', suggestedPct: null }
  if (mean <= 2 && minor) return { ...base, eligible: true, reason: 'easy_minor', suggestedPct: null }
  if (mean <= 2 && !painKnown) return { ...base, eligible: true, reason: 'too_easy_held', suggestedPct: null }
  // Kein automatischer Vorschlag zu mehr Belastung ohne Quelle (CLAUDE.md, Regel 11).
  if (mean <= 2) return { ...base, eligible: true, reason: 'too_easy', suggestedPct: null }
  if (mean >= 4) return { ...base, eligible: true, reason: 'too_hard', suggestedPct: -10 }
  return { ...base, eligible: true, reason: 'fits', suggestedPct: null }
}

/**
 * Was der Bau von der Auswertung zeigt. Ausserhalb der Vorschau schlägt die App
 * aus Rückmeldungen nichts vor (`suggestsFromFeedback`): keine Richtung, nur
 * die eigene Angabe und bei Schmerz die Sperre. `null`: nichts zu sagen.
 */
export function shownReview(r: FeedbackReview, mode: PlanMode): FeedbackReview | null {
  if (suggestsFromFeedback(mode)) return r
  const held = { pain: 'pain_held', too_hard: 'too_hard_held', too_easy: 'too_easy_held', too_easy_held: 'too_easy_held', easy_minor: 'easy_minor' } as const
  const reason = held[r.reason as keyof typeof held]
  return reason ? { ...r, reason, suggestedPct: null } : null
}

export type Change = ValidatedPlanAdjustment['changes'][number]

/**
 * Teil-Index, der in einer Änderung «die Einheit selbst» meint (ihre geplante
 * Dauer, eigene Pläne). Eine Einheit hat höchstens 12 Teile (0–11), das
 * Speicherformat der Änderung erlaubt 0–12: 12 ist darum frei und eindeutig.
 */
export const SESSION_PART = 12

export interface Proposal {
  pct: IntentPct
  changes: Change[]
  /** Positionen, die an der Regelgrenze stehen und deshalb gleich bleiben. */
  atLimit: number
  /** Steigerung gesperrt (Schmerz). */
  blocked: boolean
}

const bound = (r: MethodRule | undefined, key: string): [number, number] | null => {
  const b = r?.dose_bounds[key]
  return Array.isArray(b) ? b : null
}
const within = (v: number, b: [number, number] | null) => b == null || (v >= b[0] && v <= b[1])

/** Künftige, nicht erledigte Einheiten außerhalb von Entlastungswochen. */
function adjustable(block: StoredTrainingBlock, today: string): StoredPlannedSession[] {
  const w = blockWeek(block, today)
  const fromWeek = w === 'before' ? 1 : w === 'after' ? block.weeks + 1 : w
  const done = new Set(block.completions.map((c) => c.sessionId))
  return block.sessions.filter((s) => s.kind === 'library' && !s.removed && s.note !== 'reduced' && s.weekFrom >= fromWeek && !done.has(s.id))
}

export function proposeAdjustment(block: StoredTrainingBlock, pct: IntentPct, rules: MethodRule[], today: string, blocks: StoredTrainingBlock[] = [block]): Proposal {
  const painRecent = painRecently([block, ...blocks], today)
  if (pct > 0 && painRecent) return { pct, changes: [], atLimit: 0, blocked: true }
  const byId = new Map(rules.map((r) => [r.rule_id, r]))
  const step = Math.abs(pct) / 10
  const sign = pct > 0 ? 1 : -1
  const changes: Change[] = []
  let atLimit = 0
  for (const s of adjustable(block, today)) {
    s.blocks.forEach((p, i) => {
      if (p.type === 'library_exercise') {
        const rule = p.ruleId ? byId.get(p.ruleId) : undefined
        // ±10 → Anstrengung (RPE ±1); ±20 → Sätze ±1; ±30 → Sätze ±2. Je Position genau eine Stellgröße.
        if (step === 1 && p.rpe != null) {
          const next = p.rpe + sign
          if (next >= 1 && next <= 10 && within(next, bound(rule, 'rpe'))) changes.push({ sessionId: s.id, part: i, field: 'rpe', from: String(p.rpe), to: String(next), ruleId: p.ruleId })
          else atLimit++
        } else if (step >= 2 && p.sets != null) {
          const next = p.sets + sign * (step - 1)
          if (next >= 1 && next <= 20 && within(next, bound(rule, 'sets'))) changes.push({ sessionId: s.id, part: i, field: 'sets', from: String(p.sets), to: String(next), ruleId: p.ruleId })
          else atLimit++
        }
      } else if (p.type === 'library_conditioning' && p.durationMin != null) {
        const rule = s.ruleId ? byId.get(s.ruleId) : undefined
        const next = Math.round(p.durationMin * (1 + pct / 100))
        const b = bound(rule, 'duration_min')
        // Dauer nur, wo die Regel eine Dauergrenze kennt; sonst bleibt sie (keine Dosis ohne Regel).
        if (b && next !== p.durationMin && within(next, b)) changes.push({ sessionId: s.id, part: i, field: 'durationMin', from: String(p.durationMin), to: String(next), ruleId: s.ruleId })
        else atLimit++
      }
    })
  }
  return { pct, changes, atLimit, blocked: false }
}

/** Übernimmt einen Vorschlag: neue Planversion, Änderungsliste bleibt im Block (rekonstruierbar). */
export function applyAdjustment(block: StoredTrainingBlock, p: Proposal, meta: { id: string; now: string; source: 'feedback' | 'manual' | 'substitution' }): StoredTrainingBlock {
  if (p.changes.length === 0) return block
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
  const entry: ValidatedPlanAdjustment = { id: meta.id, at: meta.now, fromVersion: block.planVersion, toVersion, source: meta.source, intentPct: p.pct, changes: p.changes.slice(0, 400) }
  return { ...block, sessions, planVersion: toVersion, adjustments: [...block.adjustments, entry].slice(-40), updatedAt: meta.now }
}

/**
 * Rücknahmen tragen in ihrer Kennung, was sie zurücknehmen (`undo:<id>`), damit
 * der Bestand dafür kein neues Feld braucht.
 */
const UNDO = 'undo:'
const undoId = (id: string) => `${UNDO}${id}`.slice(0, 80)

/** Die letzte noch nicht zurückgenommene Anpassung; Rücknahmen selbst zählen nicht. */
function revertTarget(block: StoredTrainingBlock): ValidatedPlanAdjustment | null {
  const ids = new Set(block.adjustments.map((a) => a.id))
  for (let i = block.adjustments.length - 1; i >= 0; i--) {
    const a = block.adjustments[i]
    if (!a.id.startsWith(UNDO) && !ids.has(undoId(a.id))) return a
  }
  return null
}

export const canRevert = (block: StoredTrainingBlock): boolean => revertTarget(block) != null

/**
 * Macht die letzte offene Anpassung rückgängig (Änderungsliste rückwärts); die
 * Rücknahme ist selbst eine neue Version. Ein zweites Mal trifft die Anpassung
 * davor, nie die Rücknahme.
 */
export function revertLast(block: StoredTrainingBlock, meta: { now: string; id?: string }): StoredTrainingBlock {
  const target = revertTarget(block)
  if (!target) return block
  const inverse: Proposal = { pct: (-target.intentPct || 10) as IntentPct, changes: target.changes.map((c) => ({ ...c, from: c.to, to: c.from })), atLimit: 0, blocked: false }
  const id = undoId(target.id)
  const next = applyAdjustment(block, inverse, { id, now: meta.now, source: 'manual' })
  // Ein zurückgenommener Ersatz ist auch kein Schwierigkeitswunsch.
  return next === block || target.intentPct !== 0 ? next : { ...next, adjustments: next.adjustments.map((a) => (a.id === id ? { ...a, intentPct: 0 } : a)) }
}

/**
 * Ersatz übernehmen: eine im Training ersetzte Übung auch in den folgenden,
 * nicht erledigten Einheiten des Blocks tauschen. Dosis und Methodenregel der
 * Position bleiben (der Ersatz teilt das Bewegungsmuster, `library.ts`); es
 * entsteht eine neue Planversion mit Änderungsliste, also rücknehmbar.
 * `from`/`to` der Änderung tragen `id|Name`.
 */
export function applySubstitution(block: StoredTrainingBlock, sub: { from: string; fromName: string; to: string; toName: string }, meta: { id: string; now: string; today: string }): StoredTrainingBlock {
  const w = blockWeek(block, meta.today)
  const fromWeek = w === 'before' ? 1 : w === 'after' ? block.weeks + 1 : w
  const done = new Set(block.completions.map((c) => c.sessionId))
  const changes: Change[] = []
  for (const s of block.sessions) {
    if (s.kind !== 'library' || s.removed || done.has(s.id) || (s.weekTo ?? block.weeks) < fromWeek) continue
    s.blocks.forEach((p, i) => {
      if (p.type === 'library_exercise' && p.exerciseId === sub.from) changes.push({ sessionId: s.id, part: i, field: 'exercise', from: `${sub.from}|${sub.fromName}`.slice(0, 120), to: `${sub.to}|${sub.toName}`.slice(0, 120), ruleId: p.ruleId })
    })
  }
  const next = applyAdjustment(block, { pct: 10, changes, atLimit: 0, blocked: false }, { id: meta.id, now: meta.now, source: 'substitution' })
  // Ein Ersatz ist kein Schwierigkeitswunsch: im Protokoll steht 0 %.
  return next === block ? block : { ...next, adjustments: next.adjustments.map((a) => (a.id === meta.id ? { ...a, intentPct: 0 } : a)) }
}
