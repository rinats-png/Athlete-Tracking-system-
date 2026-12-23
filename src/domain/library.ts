import { ROM_KIND, type RomKind } from '@/data/mobility'
import type {
  Autonomy,
  Complexity,
  LibraryExercise,
  MethodRule,
  PlanExerciseItem,
  PlanHead,
  PlanWeek,
  ProgramIndex,
  SessionTemplate,
  Specificity,
} from '@/domain/libraryTypes'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'
import { SEED_TEST_TO_SLUG } from '@/data/library/testMap'

/**
 * Fachlogik der Trainingsbibliothek (Übungsdatenbank v1.1, Programm-Seed v4).
 *
 * Rein: keine Netz-, Speicher- oder React-Abhängigkeit. Die Daten kommen als
 * Argument (nachgeladen in data/library). Hier steht, was aus ihnen folgt:
 * Filter, Ersatzübungen, die Prüfung der Regelkette und wer welchen Plan
 * übernehmen darf.
 */

// ---------------------------------------------------------------------------
// Mengenangaben
// ---------------------------------------------------------------------------

export type AmountKind = 'reps' | 'distance_m' | 'seconds'
export interface Amount {
  kind: AmountKind
  min: number
  max: number
}

/**
 * «8–10» → Wiederholungen 8–10; «30 m» → Strecke; «2 min» / «30 s» → Zeit.
 * Der Seed trägt Strecke und Zeit teils im Wiederholungsfeld (v4: 12 Fälle);
 * die Einheit entscheidet, gegen welche Grenze geprüft wird.
 */
/** Dezimalkomma → Punkt, an jeder Stelle: «72,5–77,5» hat zwei. */
const decimalPoint = (s: string) => s.replace(/(\d),(?=\d)/g, '$1.')

export function parseAmount(raw: string | number | null | undefined): Amount | null {
  if (raw == null) return null
  const s = decimalPoint(String(raw)).trim()
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:[–-]\s*(\d+(?:\.\d+)?))?\s*(.*)$/)
  if (!m) return null
  const a = Number(m[1])
  const b = m[2] != null ? Number(m[2]) : a
  const unit = m[3].toLowerCase()
  if (/^m\b/.test(unit)) return { kind: 'distance_m', min: a, max: b }
  if (/^min\b/.test(unit)) return { kind: 'seconds', min: a * 60, max: b * 60 }
  if (/^s\b/.test(unit)) return { kind: 'seconds', min: a, max: b }
  return { kind: 'reps', min: a, max: b }
}

// ---------------------------------------------------------------------------
// Regelkette
// ---------------------------------------------------------------------------

/** Unter welcher Methodenregel steht diese Position? Hauptübung → Regel der Einheit, Zusatz → Hypertrophie bzw. Rumpf. */
export function ruleIdForItem(item: PlanExerciseItem, template: SessionTemplate | undefined): string | null {
  if (!template) return null
  if (item.role === 'primary') return template.dose_bounds_rule_id
  return item.exercise_intent === 'TRUNK_STABILITY' ? 'MR_TS28' : 'MR_TS19'
}

const range = (b: MethodRule['dose_bounds'][string] | undefined): [number, number] | null =>
  Array.isArray(b) && typeof b[0] === 'number' && typeof b[1] === 'number' ? b : null

export interface DoseViolation {
  field: 'rpe' | 'sets' | 'reps' | 'distance_m' | 'seconds'
  value: number
  bounds: [number, number]
}

/** Position gegen die Dosisgrenzen ihrer Regel. Ohne passende Grenze ist nichts zu prüfen. */
export function checkDose(item: PlanExerciseItem, rule: MethodRule): DoseViolation[] {
  const out: DoseViolation[] = []
  const b = rule.dose_bounds
  const test = (field: DoseViolation['field'], lo: number, hi: number, bound: [number, number] | null) => {
    if (!bound) return
    if (lo < bound[0] || hi > bound[1]) out.push({ field, value: lo < bound[0] ? lo : hi, bounds: bound })
  }
  if (item.rpe != null) test('rpe', item.rpe, item.rpe, range(b.rpe))
  if (item.sets != null) test('sets', item.sets, item.sets, range(b.sets))
  const amount = parseAmount(item.reps)
  if (amount?.kind === 'reps') test('reps', amount.min, amount.max, range(b.reps))
  if (amount?.kind === 'distance_m') test('distance_m', amount.min, amount.max, range(b.distance_m))
  if (amount?.kind === 'seconds') test('seconds', amount.min, amount.max, range(b.holds_s) ?? range(b.work_s))
  return out
}

/**
 * Weitere Grenzen der Regeln, gegen die geprüft wird: Pause und Intensität in
 * Prozent des 1RM. Getrennt von `checkDose`, weil hier Befunde für den
 * Seed-Autor entstehen, kein Fehler im Bau: wie sich eine Pause oder eine
 * Prozentangabe zu einer Grenze verhält, hängt an der Methode und gehört zum
 * fachlichen Review (offener Bereich 8).
 */
export interface DoseFinding {
  field: 'rest_s' | 'intensity_pct_1rm'
  value: number
  bounds: [number, number]
}

/** «70 % 1RM», «72,5 % 1RM», «Opener (≈92 % 1RM)» → 70; «60–65 %» ohne 1RM-Angabe zählt nicht. */
export function parsePct1rm(raw: string | null | undefined): { min: number; max: number } | null {
  if (!raw || !/1\s*RM|NRM/i.test(raw) && !/rm\b/i.test(raw)) return null
  const m = decimalPoint(raw).match(/(\d+(?:\.\d+)?)\s*(?:[–-]\s*(\d+(?:\.\d+)?))?\s*%/)
  if (!m) return null
  const a = Number(m[1])
  return { min: a, max: m[2] != null ? Number(m[2]) : a }
}

export function checkDoseExtra(item: PlanExerciseItem, rule: MethodRule): DoseFinding[] {
  const out: DoseFinding[] = []
  const b = rule.dose_bounds
  const rest = range(b.rest_s) ?? range(b.pause_s)
  if (item.rest_s != null && rest && (item.rest_s < rest[0] || item.rest_s > rest[1])) out.push({ field: 'rest_s', value: item.rest_s, bounds: rest })
  const pct = parsePct1rm(item.intensity)
  const pctBound = range(b.intensity_pct_1rm) ?? range(b.load_pct_1rm)
  if (pct && pctBound && (pct.min < pctBound[0] || pct.max > pctBound[1])) out.push({ field: 'intensity_pct_1rm', value: pct.min < pctBound[0] ? pct.min : pct.max, bounds: pctBound })
  return out
}

/**
 * Entlastungs- und Taperwochen (`reduced`) gegen die Regeln, die der Plan dafür
 * nennt (Deload TS5, Tapering K6 und L7). Zwei Prüfungen:
 *
 *  - RPE jeder Übung nicht über der Obergrenze der genannten Regeln;
 *  - Umfang (Sätze aller Übungen) gegenüber dem Mittel der Arbeitswochen, nur bei
 *    Plänen mit TS5 (`volume_share_of_normal`); K6/L7 geben die Kürzung in
 *    Prozent des Umfangs an, der bei Laufplänen aus Strecke und Zeit besteht,
 *    nicht aus Sätzen. Bei Plänen mit K6 oder L7 zusätzlich gilt deren Band.
 *
 * Der Umfang aus Sätzen ist eine Näherung; die Toleranz steht in
 * `DELOAD_SHARE_TOLERANCE`. Das Ergebnis sind Befunde, kein Urteil.
 */
export const DELOAD_RULES = ['MR_TS5', 'MR_K6', 'MR_L7'] as const
export const DELOAD_SHARE_TOLERANCE = 0.05

export interface DeloadFinding {
  week: number
  kind: 'rpe' | 'volume_share'
  value: number
  bounds: [number, number]
  ruleIds: string[]
}

export function auditDeload(plan: PlanHead, weeks: PlanWeek[], index: ProgramIndex): DeloadFinding[] {
  const listed = (DELOAD_RULES as readonly string[]).filter((id) => plan.method_rule_ids.includes(id))
  if (listed.length === 0) return []
  const rules = listed.map((id) => index.methodRules.find((r) => r.rule_id === id)).filter((r): r is MethodRule => !!r)
  const setsOf = (w: PlanWeek) => w.sessions.reduce((n, s) => n + s.items.reduce((m, it) => m + (it.kind === 'exercise' ? (it.sets ?? 0) : 0), 0), 0)
  const work = weeks.filter((w) => !w.reduced)
  const mean = work.length ? work.reduce((n, w) => n + setsOf(w), 0) / work.length : 0
  const out: DeloadFinding[] = []
  for (const w of weeks.filter((x) => x.reduced)) {
    const rpeCap = Math.max(...rules.map((r) => range(r.dose_bounds.rpe)?.[1] ?? -Infinity))
    const worst = Math.max(-Infinity, ...w.sessions.flatMap((s) => s.items.flatMap((it) => (it.kind === 'exercise' && it.rpe != null ? [it.rpe] : []))))
    if (Number.isFinite(rpeCap) && worst > rpeCap) out.push({ week: w.week, kind: 'rpe', value: worst, bounds: [0, rpeCap], ruleIds: listed })
    if (listed.includes('MR_TS5') && mean > 0) {
      const share = setsOf(w) / mean
      const bands: [number, number][] = []
      const ts5 = range(rules.find((r) => r.rule_id === 'MR_TS5')?.dose_bounds.volume_share_of_normal)
      if (ts5) bands.push(ts5)
      for (const r of rules.filter((x) => x.rule_id !== 'MR_TS5')) {
        const cut = range(r.dose_bounds.volume_reduction_pct)
        if (cut) bands.push([1 - cut[1] / 100, 1 - cut[0] / 100])
      }
      const ok = bands.some(([lo, hi]) => share >= lo - DELOAD_SHARE_TOLERANCE && share <= hi + DELOAD_SHARE_TOLERANCE)
      if (bands.length && !ok) out.push({ week: w.week, kind: 'volume_share', value: Math.round(share * 100) / 100, bounds: bands[0], ruleIds: listed })
    }
  }
  return out
}

const AUTONOMY_RANK: Record<Autonomy, number> = { AUTO_WITH_RULES: 0, COACH_SENSITIVE: 1, COACH_TEMPLATE: 2, COACH_ONLY: 3 }

/** Strengste Autonomie-Decke der Methoden eines Plans. */
export function strictestAutonomy(plan: PlanHead, rules: MethodRule[]): Autonomy {
  let worst: Autonomy = 'AUTO_WITH_RULES'
  for (const id of plan.method_rule_ids) {
    const r = rules.find((x) => x.rule_id === id)
    if (r && AUTONOMY_RANK[r.autonomy_ceiling] > AUTONOMY_RANK[worst]) worst = r.autonomy_ceiling
  }
  return worst
}

// ---------------------------------------------------------------------------
// Übungskennungen in Freitexten
// ---------------------------------------------------------------------------

/** Kennung im Text: voll (`EX_SPD_093_A_SKIP_B_SKIP`) oder kurz (`EX_SPD_093`). */
const TEXT_REF = /\bEX_[A-Z0-9]+(?:_[A-Z0-9]+)*\b/g

/**
 * Findet Übungskennungen in einem Freitext (Beschreibung, Hinweise eines
 * Planpunkts) und löst sie gegen die Datenbank auf. Die Kurzform
 * `EX_<Bereich>_<Nr.>` gilt nur, wenn genau eine Übung so beginnt; eine
 * Kennung mit falschem Bereich (`EX_PLYO_093` statt `EX_SPD_093`) bleibt
 * unaufgelöst (`id: null`).
 */
export function exerciseTextRefs(text: string, exercises: { id: string }[]): { token: string; id: string | null }[] {
  const out: { token: string; id: string | null }[] = []
  for (const token of text.match(TEXT_REF) ?? []) {
    const exact = exercises.find((e) => e.id === token)
    if (exact) { out.push({ token, id: exact.id }); continue }
    const short = /^EX_[A-Z_]+?_\d{3}$/.test(token) ? exercises.filter((e) => e.id.startsWith(token + '_')) : []
    out.push({ token, id: short.length === 1 ? short[0].id : null })
  }
  return out
}

/** Freitexte eines Planpunkts, in denen Kennungen stehen können. */
function itemText(item: object): string {
  return Object.entries(item)
    .filter(([k, v]) => k !== 'exercise_id' && typeof v === 'string')
    .map(([, v]) => v as string)
    .join(' ')
}

export interface PlanAudit {
  positions: number
  /** Positionen in Arbeitswochen außerhalb der Grenzen ihrer Regel. */
  violations: { week: number; session: string; exerciseId: string; ruleId: string; violation: DoseViolation }[]
  unknownExercises: string[]
  /** Übungskennungen in Beschreibung und Hinweisen, die keine Datenbankübung treffen (R10). */
  unresolvedTextRefs: string[]
  intentMismatches: { exerciseId: string; intent: string }[]
  templateMismatches: { session: string; intent: string }[]
  /** Plan-Autonomie ist lockerer als die strengste seiner Methoden. */
  autonomyTooLoose: boolean
  /** Regeln des Plans ohne Studienquelle. */
  unsourcedRules: string[]
  /** Weitere Grenzen (Pause, Prozent des 1RM) in Arbeitswochen: Befunde für den Seed-Autor. */
  findings: { week: number; session: string; exerciseId: string; ruleId: string; finding: DoseFinding }[]
  /** Entlastungs- und Taperwochen gegen Deload-/Taper-Regeln. */
  deload: DeloadFinding[]
}

/**
 * Prüft einen Plan gegen seine Regelkette. Deload- und Taperwochen (`reduced`)
 * sind von den Dosisgrenzen der Arbeitswochen ausgenommen — so steht es im
 * Seed; ob das fachlich trägt, ist Teil des Reviews.
 */
export function auditPlan(plan: PlanHead, weeks: PlanWeek[], index: ProgramIndex, exercises: LibraryExercise[]): PlanAudit {
  const byId = new Set(exercises.map((e) => e.id))
  const intents = new Map(index.intents.map((i) => [i.intent_id, new Set(i.exercise_ids)]))
  const templates = new Map(index.sessionTemplates.map((t) => [t.session_template_id, t]))
  const rules = new Map(index.methodRules.map((r) => [r.rule_id, r]))
  const audit: PlanAudit = {
    positions: 0,
    violations: [],
    unknownExercises: [],
    unresolvedTextRefs: [],
    intentMismatches: [],
    templateMismatches: [],
    autonomyTooLoose: AUTONOMY_RANK[plan.autonomy] < AUTONOMY_RANK[strictestAutonomy(plan, index.methodRules)],
    unsourcedRules: plan.method_rule_ids.filter((id) => !(rules.get(id)?.evidence_refs?.length)),
    findings: [],
    deload: auditDeload(plan, weeks, index),
  }
  for (const w of weeks) {
    for (const s of w.sessions) {
      const t = templates.get(s.session_template_id)
      for (const item of s.items) {
        audit.positions++
        for (const ref of exerciseTextRefs(itemText(item), exercises)) if (!ref.id) audit.unresolvedTextRefs.push(ref.token)
        if (item.kind !== 'exercise') continue
        if (!byId.has(item.exercise_id)) audit.unknownExercises.push(item.exercise_id)
        if (!intents.get(item.exercise_intent)?.has(item.exercise_id)) audit.intentMismatches.push({ exerciseId: item.exercise_id, intent: item.exercise_intent })
        if (t && !t.exercise_intents.includes(item.exercise_intent)) audit.templateMismatches.push({ session: s.name, intent: item.exercise_intent })
        if (w.reduced) continue
        const ruleId = ruleIdForItem(item, t)
        const rule = ruleId ? rules.get(ruleId) : undefined
        if (!rule || !ruleId) continue
        for (const v of checkDose(item, rule)) audit.violations.push({ week: w.week, session: s.name, exerciseId: item.exercise_id, ruleId, violation: v })
        for (const f of checkDoseExtra(item, rule)) audit.findings.push({ week: w.week, session: s.name, exerciseId: item.exercise_id, ruleId, finding: f })
      }
    }
  }
  return audit
}

/**
 * Ein Plan gilt erst als geprüft, wenn ALLE seine Regeln fachlich geprüft
 * sind UND eine Studienquelle tragen (Regel 11: keine Trainingsregel ohne
 * Quelle). Ein Plan ohne Regeln ist nicht «geprüft», sondern unbelegt —
 * bis R11 ergab `every` auf der leeren Liste hier `true`.
 */
export function planReviewed(plan: PlanHead, rules: MethodRule[]): boolean {
  if (plan.method_rule_ids.length === 0) return false
  return plan.method_rule_ids.every((id) => {
    const rule = rules.find((r) => r.rule_id === id)
    return rule?.review_status === 'REVIEWED' && (rule.evidence_refs?.length ?? 0) > 0
  })
}

/**
 * Prüfstand eines übernommenen Blocks: Die Prüfung gilt für eine Fassung des
 * Plans. Trägt der Block eine andere (ältere Fassung, oder beim Import
 * abweichend: Kennzeichen «~», `domain/planFile.ts`), ist er ungeprüft.
 */
export function libraryBlockReviewed(plan: PlanHead, libraryVersion: string | null, rules: MethodRule[]): boolean {
  return libraryVersion === plan.version && planReviewed(plan, rules)
}

const SPECIFICITY_ORDER: readonly Specificity[] = ['DIRECT', 'RELATED', 'GENERAL', 'EXTRAPOLATED']
const weaker = (a: Specificity, b: Specificity): Specificity => (SPECIFICITY_ORDER.indexOf(a) >= SPECIFICITY_ORDER.indexOf(b) ? a : b)

/**
 * Wie nah die Quellen einer Regel an diesem Plan sind. Dieselbe Regel steht in
 * Plänen mit verschiedenen Zielen; ihre Quelle hat aber nur eine Zielgrösse
 * untersucht (`target_goals`). «Direkt» gilt darum nur bei passendem Planziel.
 * Bei anderem Ziel ist es höchstens «verwandt», und «übertragen», wenn der Plan
 * die Methode nicht einmal selbst nennt, sondern nur über eine Vorlage mitführt.
 */
export function planSpecificity(rule: MethodRule, plan: Pick<PlanHead, 'goal' | 'evidence'>): Specificity {
  const own = plan.evidence[rule.method_id] as Specificity | undefined
  const level = own ? weaker(own, rule.evidence_default) : rule.evidence_default
  if (rule.target_goals?.includes(plan.goal)) return level
  return weaker(level, rule.target_goals && !own ? 'EXTRAPOLATED' : 'RELATED')
}

/** Regeln des Plans, die wegen eines fachlichen Einwands zurückgehalten sind (`review_hold`). */
export const heldRules = (plan: PlanHead, rules: MethodRule[]): string[] => plan.method_rule_ids.filter((id) => rules.some((r) => r.rule_id === id && r.review_hold))

/**
 * Darf ein Bibliotheksplan in diesem Bau gezeigt und übernommen werden?
 * Vorschau: jeder (als ungeprüft gekennzeichnet). Ohne Vorschauschalter
 * (`live`): nur geprüfte Pläne — dieselbe Regel wie `ruleUsable` für das
 * Regelregister (Produktdoktrin Nachtrag 1, Punkt 4). Aus: keiner.
 * Ein Plan mit zurückgehaltener Regel fehlt in jedem Bau. Ein schon laufender
 * Block bleibt bedienbar: er hängt nicht an dieser Sperre.
 */
export function libraryPlanUsable(plan: PlanHead, rules: MethodRule[], mode: 'off' | 'preview' | 'live'): boolean {
  if (mode === 'off' || heldRules(plan, rules).length > 0) return false
  return mode === 'preview' || planReviewed(plan, rules)
}

// ---------------------------------------------------------------------------
// Wer darf übernehmen?
// ---------------------------------------------------------------------------

/**
 * Jeder Plan ist frei wählbar — für Athleten wie für Trainer (Entscheidung
 * vom 9. Oktober 2026). Statt einer Sperre steht an jedem Plan klein, ob er
 * zur eigenen Sportart passt:
 *
 *  - `match`: der Plan ist für diese Sportart gebaut (Sportarten-Zuordnung
 *    des Programm-Seeds, `sport_id_map`);
 *  - `supports`: der Plan trainiert eine Fähigkeit, die das Sportprofil der
 *    Sportart stark gewichtet (Gewicht ≥ 0,7 in `dimensionWeights`);
 *  - `other`: anderer Schwerpunkt — wählbar, nur ohne Bezug zur Sportart.
 *
 * Welche Fähigkeiten ein Planziel trainiert (`DIMS_OF_GOAL`), ist eine
 * Produktzuordnung aus dem Ziel des Plans, keine Wirksamkeitsaussage; sie
 * gehört zum fachlichen Review.
 */
export type PlanFit = 'match' | 'supports' | 'other'

/** Sportart → Planziele des Seeds (aus `sport_id_map`, KYDON-Kennungen). */
export const GOALS_OF_DISCIPLINE: Record<string, string[]> = {
  hyrox: ['HYROX'],
  functional_fitness: ['GENERAL_FITNESS', 'HYROX'],
  general_fitness: ['GENERAL_FITNESS'],
  run_800m: ['RUN_5K'],
  run_5k_discipline: ['RUN_5K'],
  run_1500m: ['RUN_10K'],
  run_10k_discipline: ['RUN_10K'],
  powerlifting: ['POWERLIFTING'],
  judo: ['COMBAT_SPORT_GRAPPLING'],
  wrestling: ['COMBAT_SPORT_GRAPPLING'],
  bjj: ['COMBAT_SPORT_GRAPPLING'],
  boxing: ['COMBAT_SPORT_STRIKING'],
  kickboxing: ['COMBAT_SPORT_STRIKING'],
  muay_thai: ['COMBAT_SPORT_STRIKING'],
  mma: ['COMBAT_SPORT_STRIKING', 'COMBAT_SPORT_GRAPPLING'],
}

/** Planziel → Fähigkeiten, die der Plan vor allem trainiert. */
export const DIMS_OF_GOAL: Record<string, string[]> = {
  HYROX: ['strength_endurance', 'endurance'],
  RUN_5K: ['endurance'],
  RUN_10K: ['endurance'],
  GENERAL_FITNESS: ['strength_endurance', 'endurance'],
  POWERLIFTING: ['max_strength'],
  GENERAL_STRENGTH: ['max_strength', 'relative_strength'],
  HYPERTROPHY: ['max_strength'],
  COMBAT_SPORT_GRAPPLING: ['strength_endurance', 'relative_strength', 'max_strength'],
  COMBAT_SPORT_STRIKING: ['strength_endurance', 'endurance', 'power'],
}

/** Vorlagen der Trainingsfamilien sprechen dieselben Ziele. */
export const GOAL_OF_FAMILY: Record<string, string> = { hybrid: 'HYROX', combat_grappling: 'COMBAT_SPORT_GRAPPLING', combat_striking: 'COMBAT_SPORT_STRIKING' }

/** Passt ein Planziel zur Sportart? `null`, wenn keine Sportart gewählt ist. */
export function planFit(goal: string, discipline: { id: string; dimensionWeights: Partial<Record<string, number>> } | null | undefined): PlanFit | null {
  if (!discipline) return null
  if ((GOALS_OF_DISCIPLINE[discipline.id] ?? []).includes(goal)) return 'match'
  // Kampfsportpläne passen nur zu ihrer Sportart: dass Kraft gefragt ist, macht
  // aus einer Judo-Vorlage keinen Kraftdreikampfplan.
  if (goal.startsWith('COMBAT_SPORT')) return 'other'
  const strong = (DIMS_OF_GOAL[goal] ?? []).some((d) => (discipline.dimensionWeights[d] ?? 0) >= 0.7)
  return strong ? 'supports' : 'other'
}

export const FIT_ORDER: Record<PlanFit, number> = { match: 0, supports: 1, other: 2 }

// ---------------------------------------------------------------------------
// Übungen: Filter und Ersatz
// ---------------------------------------------------------------------------

export interface ExerciseFilter {
  query: string
  pattern: string | null
  equipment: string | null
  complexity: Complexity | null
  selfGuidedOnly: boolean
  category: string | null
  /** Beweglichkeit: bewegt oder gehalten. */
  rom: RomKind | null
}

export const EMPTY_FILTER: ExerciseFilter = { query: '', pattern: null, equipment: null, complexity: null, selfGuidedOnly: false, category: null, rom: null }

export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')

export function filterExercises(list: LibraryExercise[], f: ExerciseFilter): LibraryExercise[] {
  const q = fold(f.query.trim())
  return list.filter(
    (e) =>
      (!q || fold(e.name).includes(q) || fold(e.id).includes(q)) &&
      (!f.pattern || e.patterns.includes(f.pattern)) &&
      (!f.equipment || e.equipment.includes(f.equipment)) &&
      (!f.complexity || e.complexity === f.complexity) &&
      (!f.selfGuidedOnly || e.coachGate === 'SELF_GUIDED_WITH_CUES') &&
      (!f.category || e.category === f.category) &&
      (!f.rom || ROM_KIND[e.id] === f.rom),
  )
}

const COMPLEXITY_RANK: Record<Complexity, number> = { LOW: 0, MODERATE: 1, HIGH: 2 }

/**
 * Geht die Übung mit dem, was da ist? Körpergewicht ist immer da. Eine leere
 * Auswahl heisst «nicht angegeben» und filtert nichts — sonst stünde nach dem
 * ersten Öffnen kein einziger Ersatz mehr da.
 *
 * Die Geräteliste der Übungsdatenbank nennt fast immer ALTERNATIVEN (Face
 * Pull: Kabel oder Band; Farmers Walk: Kurzhanteln oder Kettlebells). Darum
 * genügt eines. Zwei Übungen brauchen zusätzlich ein Zubehör (Step-up den
 * Kasten, Mid-Thigh Pull das Rack); dort ist der Filter zu großzügig — er
 * zeigt dann eine Übung, die nicht geht, statt eine zu verstecken, die geht.
 */
export function hasGear(e: Pick<LibraryExercise, 'equipment'>, available: string[]): boolean {
  if (available.length === 0) return true
  return e.equipment.some((q) => q === 'eq_bodyweight' || available.includes(q))
}

/**
 * Ersatzübungen nach der Kette der Übungsdatenbank (Kap. 19): erst gleiches
 * Bewegungsmuster, dann vorhandenes Gerät, dann nicht komplexer, dann ohne
 * zusätzliche Belastungshinweise. Ein Muskel allein macht keinen Ersatz.
 * `available` = vorhandene Geräte; leer = ohne Gerätefilter.
 *
 * Zwei Muster sind Sammelbecken: ACCESSORY_ISOLATION (Beinbeuger, Bizepscurl,
 * Bear Crawl, Turkish Get-up …) und MOBILITY_ROM (Sprunggelenk bis Schulter).
 * Teilen zwei Übungen nur so ein Muster, ersetzen sie einander nur, wenn die
 * Datenbank sie als Variante verknüpft (Regression/Progression, in eine der
 * beiden Richtungen) — sonst stünde der Bizepscurl als Ersatz für den
 * Beinbeuger da. Mobilisation und Kraft ersetzen einander nie: Beinschwingen
 * sind kein Ersatz für Good Mornings, auch wenn beide die Hüfte strecken.
 * Verknüpfte Varianten zählen wie ein weiteres gemeinsames Muster. Als
 * verknüpft gelten auch zwei Vorstufen derselben Übung (Beinbeuger liegend
 * und stehend sind beide Regression des Nordic Hamstring Curl).
 */
const CATCH_ALL_PATTERNS = new Set(['ACCESSORY_ISOLATION', 'MOBILITY_ROM'])
export function isVariantOf(a: LibraryExercise, b: LibraryExercise, list: LibraryExercise[]): boolean {
  const ids = (names: string[]) => names.map((n) => resolveByName(n, list)?.id).filter((id): id is string => id != null)
  const links = (x: LibraryExercise, y: LibraryExercise) => ids([...x.regressions, ...x.progressions]).includes(y.id)
  const siblings = list.some((x) => x.id !== a.id && x.id !== b.id && ids(x.regressions).includes(a.id) && ids(x.regressions).includes(b.id))
  return links(a, b) || links(b, a) || siblings
}
export function substitutes(target: LibraryExercise, list: LibraryExercise[], available: string[] = [], limit = 5): LibraryExercise[] {
  const common = (e: LibraryExercise) => e.patterns.filter((p) => target.patterns.includes(p))
  const shared = (e: LibraryExercise) => common(e).length
  const mobility = (e: LibraryExercise) => e.category === 'MOB'
  const variant = (e: LibraryExercise) => isVariantOf(target, e, list)
  const qualifies = (e: LibraryExercise) =>
    shared(e) > 0 && mobility(e) === mobility(target) && (common(e).some((p) => !CATCH_ALL_PATTERNS.has(p)) || variant(e))
  return list
    .filter((e) => e.id !== target.id && qualifies(e))
    .filter((e) => hasGear(e, available))
    .map((e) => ({
      e,
      score:
        (shared(e) + (variant(e) ? 1 : 0)) * 10 -
        Math.max(0, COMPLEXITY_RANK[e.complexity] - COMPLEXITY_RANK[target.complexity]) * 4 -
        e.caution.filter((c) => !target.caution.includes(c)).length,
    }))
    .sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name))
    .slice(0, limit)
    .map((x) => x.e)
}

/**
 * Ersatz im Training: zuerst die Ersatzübungen, die der Plan selbst nennt
 * (`substitutions` des Programm-Seeds), dann die Kette oben. Übungen, die nur
 * mit Trainer gehen, kommen nur, wenn die ersetzte es auch tut — ein Tausch
 * im Training darf nicht anspruchsvoller werden als der Plan.
 */
export function substituteOptions(target: LibraryExercise, list: LibraryExercise[], planSubs: Record<string, string[]> = {}, available: string[] = []): { exercise: LibraryExercise; fromPlan: boolean }[] {
  const allowed = (e: LibraryExercise) => e.coachGate !== 'COACH_REQUIRED' || target.coachGate === 'COACH_REQUIRED'
  // Auch die Ersatzübungen des Plans brauchen ihr Gerät: ein Tausch auf die Langhantel hilft ohne Langhantel nicht.
  const fromPlan = (planSubs[target.id] ?? []).map((id) => list.find((e) => e.id === id)).filter((e): e is LibraryExercise => e != null && allowed(e) && hasGear(e, available))
  const chain = substitutes(target, list, available, 8).filter((e) => allowed(e) && !fromPlan.some((p) => p.id === e.id))
  return [...fromPlan.map((exercise) => ({ exercise, fromPlan: true })), ...chain.slice(0, 5).map((exercise) => ({ exercise, fromPlan: false }))]
}

/**
 * Parametervertrag → Eingabefelder eines Satzes im Player. Höchstens drei
 * Felder, damit die Zeile auf ein Telefon passt; was die Übung nicht kennt,
 * fragt der Player nicht ab.
 */
export type SetField = 'weightKg' | 'reps' | 'rir' | 'rpe' | 'durationS' | 'distanceM'
export function setFieldsFor(parameters: string[]): SetField[] {
  const has = (...k: string[]) => k.some((x) => parameters.includes(x))
  const out: SetField[] = []
  if (has('load_kg', 'load_optional', 'added_load_optional', 'pct_1rm_optional')) out.push('weightKg')
  if (has('reps', 'reps_or_time', 'reps_or_contacts', 'work_s_or_reps', 'duration_s_or_reps', 'rounds')) out.push('reps')
  if (has('duration_s', 'time_s', 'effort_duration_s') || (out.length === 0 && has('duration_s_or_reps', 'reps_or_time'))) out.push('durationS')
  if (has('distance_m', 'distance_m_optional') && out.length < 2) out.push('distanceM')
  if (out.length < 3) out.push(has('rir', 'rir_optional') ? 'rir' : 'rpe')
  if (out.length === 1) out.unshift('reps')
  return out.slice(0, 3)
}

/** Erste Zahl einer Wiederholungsangabe («6–8» → 6, «30 s» → 30); `null` ohne Zahl. */
export function firstNumber(text: string | null | undefined): number | null {
  const m = text?.match(/\d+/)
  return m ? Number(m[0]) : null
}

/**
 * Was die geplante Dosis eines Satzes vorgibt: «8–10» → Wiederholungen,
 * «30 s»/«2 min» → Dauer, «45 m»/«20 m pro Seite» → Strecke. Eine Strecke
 * ist keine Wiederholungszahl — sonst stünden beim Farmers Walk 45
 * Wiederholungen im Protokoll und flössen ins Volumen (Gewicht × Wdh.) ein.
 */
export function plannedDose(text: string | null | undefined): { reps: number | null; durationS: number | null; distanceM: number | null } {
  const n = firstNumber(text)
  const none = { reps: null, durationS: null, distanceM: null }
  // «AMRAP−2»: so viele wie möglich minus zwei. Die 2 ist keine Wiederholungszahl.
  if (n == null || !text || /amrap/i.test(text)) return none
  // Zeit und Strecke dürfen Kommazahlen sein («2,5 min»); Wiederholungen bleiben ganze Zahlen.
  const exact = Number(decimalPoint(text).match(/\d+(\.\d+)?/)![0])
  if (/\d\s*min\b/i.test(text)) return { ...none, durationS: Math.round(exact * 60) }
  if (/\d\s*(s|sek|sec)\b/i.test(text)) return { ...none, durationS: exact }
  if (/\d\s*m\b/i.test(text)) return { ...none, distanceM: exact }
  return { ...none, reps: n }
}

/**
 * Gibt der Plan Zeit oder Strecke vor, braucht der Satz dieses Feld, auch wenn
 * die Übung «Wiederholungen oder Zeit» zulässt – sonst ginge die Vorgabe
 * verloren und ein abgehakter Satz bliebe leer.
 */
export function fieldsForDose(fields: SetField[], planned: string | null | undefined): SetField[] {
  const dose = plannedDose(planned)
  const need: SetField | null = dose.durationS != null ? 'durationS' : dose.distanceM != null ? 'distanceM' : null
  if (!need || fields.includes(need)) return fields
  return fields.includes('reps') ? fields.map((f) => (f === 'reps' ? need : f)) : [need, ...fields].slice(0, 3)
}

/** Varianten-Graph: Regression/Progression stehen als Namen; aufgelöst, wo der Name eindeutig zu einer Übung passt. */
export function resolveByName(name: string, list: LibraryExercise[]): LibraryExercise | null {
  const n = fold(name)
  const head = (s: string) => fold(s.split('(')[0].trim())
  return list.find((e) => fold(e.name) === n) ?? list.find((e) => head(e.name) === head(name)) ?? null
}

// ---------------------------------------------------------------------------
// Übernehmen: Bibliotheksplan → Trainingsblock
// ---------------------------------------------------------------------------

const DAY: Record<string, number> = { Mo: 1, Di: 2, Mi: 3, Do: 4, Fr: 5, Sa: 6, So: 7 }
/** Einheitenvorlage → Intention (Schlüssel `plan.intent.*`, gleiche Wörter wie in Hub, Kalender und Player). */
export const INTENT_OF_TEMPLATE: Record<string, string> = {
  SES_AEROBIC_BASE: 'AEROBIC_BASE',
  'SES_GPP*': 'GPP',
  'SES_HYPERTROPHY*': 'HYPERTROPHY_SUPPORT',
  SES_MAINTENANCE: 'TAPER_MAINTENANCE',
  SES_MAX_STRENGTH: 'MAX_STRENGTH',
  SES_METCON: 'METCON',
  SES_MOBILITY: 'MOBILITY',
  SES_POWER: 'POWER',
  SES_PRIMING: 'PRIMING',
  SES_STATION_SPECIFIC: 'HYROX_STATIONS',
  'SES_STRENGTH_VOLUME*': 'STRENGTH_VOLUME',
  SES_THRESHOLD: 'THRESHOLD',
  SES_VO2: 'VO2MAX',
  SES_RSA: 'REPEATED_HIGH_INTENSITY',
}

const HIGH_INTENSITY_TEMPLATES = new Set(['SES_VO2', 'SES_RSA', 'SES_POWER', 'SES_MAX_STRENGTH', 'SES_METCON'])

/** Sitzungskennung im Block: Plan, Woche, Position — stabil über Planversionen. */
export const librarySessionId = (planId: string, week: number, index: number) => `${planId}:w${week}:${index}`

const PHASE_OF_CATEGORY: Record<string, StoredTrainingBlock['phase']> = {
  FOUNDATION: 'GPP',
  METHOD_DEVELOPMENT: 'BUILD',
  SPORT_SPECIFIC: 'SPECIFIC',
  COMPETITION_OR_READINESS: 'SPECIFIC',
  MAINTENANCE: 'TRANSITION',
}

const FAMILY_OF_GOAL: Record<string, StoredTrainingBlock['family']> = {
  COMBAT_SPORT_GRAPPLING: 'combat_grappling',
  COMBAT_SPORT_STRIKING: 'combat_striking',
  HYROX: 'hybrid',
}

/** Lookups für die Abbildung einer Seed-Einheit (einmal je Plan bauen). */
function sessionLookups(index: ProgramIndex, exercises: LibraryExercise[]) {
  return {
    names: new Map(exercises.map((e) => [e.id, e.name])),
    templates: new Map(index.sessionTemplates.map((t) => [t.session_template_id, t])),
    rules: new Map(index.methodRules.map((r) => [r.rule_id, r])),
  }
}

/** Eine Einheit des Seeds als geplante Einheit (gleiche Abbildung wie beim Übernehmen eines Plans). */
function toPlanned(plan: PlanHead, w: PlanWeek, i: number, s: PlanWeek['sessions'][number], L: ReturnType<typeof sessionLookups>): StoredPlannedSession {
  const { names, templates, rules } = L
  const tpl = templates.get(s.session_template_id)
  const rule = tpl ? rules.get(tpl.dose_bounds_rule_id) : undefined
  const durations = s.items.flatMap((it) => (it.kind === 'conditioning' && it.duration_min != null ? [it.duration_min] : []))
  return {
    id: librarySessionId(plan.plan_id, w.week, i),
    day: DAY[s.day] ?? 1,
    weekFrom: w.week,
    weekTo: w.week,
    kind: 'library',
    title: s.name.slice(0, 60),
    note: w.reduced ? 'reduced' : '',
    ruleId: tpl?.dose_bounds_rule_id ?? null,
    ruleVersion: plan.version,
    primaryIntent: INTENT_OF_TEMPLATE[s.session_template_id] ?? 'GPP',
    evidenceStrength: null,
    evidenceSpecificity: rule ? planSpecificity(rule, plan) : null,
    plannedDurationMin: durations.length ? Math.min(600, Math.round(durations.reduce((a, b) => a + b, 0))) : null,
    highIntensity: HIGH_INTENSITY_TEMPLATES.has(s.session_template_id) && !w.reduced,
    blocks: s.items.slice(0, 12).map((it) =>
      it.kind === 'exercise'
        ? {
            type: 'library_exercise' as const,
            exerciseId: it.exercise_id,
            name: (names.get(it.exercise_id) ?? it.exercise_id).slice(0, 120),
            sets: it.sets,
            reps: it.reps != null ? String(it.reps).slice(0, 40) : null,
            rpe: it.rpe,
            restS: it.rest_s,
            intensity: it.intensity ? String(it.intensity).slice(0, 40) : null,
            intent: it.exercise_intent,
            role: it.role,
            ruleId: ruleIdForItem(it, tpl),
            note: (it.notes ?? '').slice(0, 200),
          }
        : {
            type: 'library_conditioning' as const,
            modality: it.modality.slice(0, 40),
            description: it.description.slice(0, 200),
            durationMin: it.duration_min,
            distance: it.distance,
            zone: it.zone ? it.zone.slice(0, 80) : null,
            note: (it.notes ?? '').slice(0, 200),
          },
    ),
    retestMetric: '',
    coachModified: false,
    coachModificationReason: null,
    removed: false,
  }
}

/**
 * Eine einzelne Einheit aus der Programmbibliothek, ohne den Plan zu
 * übernehmen — für ein freies Training aus dem Katalog. Inhalt und Dosis
 * sind dieselben wie im Plan; `id` ist eigen, damit kein Termin berührt wird.
 */
export function librarySession(plan: PlanHead, weeks: PlanWeek[], week: number, index: number, programIndex: ProgramIndex, exercises: LibraryExercise[], id: string): StoredPlannedSession | null {
  const w = weeks.find((x) => x.week === week)
  const s = w?.sessions[index]
  if (!w || !s) return null
  return { ...toPlanned(plan, w, index, s, sessionLookups(programIndex, exercises)), id: id.slice(0, 80), weekFrom: 1, weekTo: null }
}


/**
 * Macht aus einem Bibliotheksplan einen Block: jede Einheit jeder Woche wird
 * eine Einheit mit `weekFrom = weekTo = Woche`; die Dosis ist Momentaufnahme
 * des Seeds (spätere Seed-Versionen schreiben laufende Blöcke nicht um).
 */
export function materializePlan(
  plan: PlanHead,
  weeks: PlanWeek[],
  index: ProgramIndex,
  exercises: LibraryExercise[],
  ctx: { id: string; startDay: string; now: string; disciplineId: string | null },
): StoredTrainingBlock {
  const L = sessionLookups(index, exercises)
  const sessions: StoredPlannedSession[] = []
  for (const w of weeks) w.sessions.forEach((s, i) => sessions.push(toPlanned(plan, w, i, s, L)))
  return {
    moves: [],
    id: ctx.id,
    family: FAMILY_OF_GOAL[plan.goal] ?? null,
    name: plan.title.slice(0, 60),
    disciplineId: ctx.disciplineId,
    phase: PHASE_OF_CATEGORY[plan.category] ?? 'BUILD',
    startDay: ctx.startDay,
    weeks: plan.weeks,
    retestMetrics: plan.retest.test_ids.map((t) => SEED_TEST_TO_SLUG[t]).filter((x): x is string => !!x).slice(0, 8),
    templateId: null,
    eventDay: null,
    assignmentId: null,
    sessions,
    completions: [],
    status: 'active',
    libraryPlanId: plan.plan_id,
    libraryVersion: plan.version,
    planVersion: 1,
    adjustments: [],
    createdAt: ctx.now,
    updatedAt: ctx.now,
  }
}

/** Nächster Montag ab `today` (heute, wenn heute Montag ist) — Bibliothekspläne beginnen mit Woche 1 am Montag. */
export function nextMonday(today: string): string {
  const d = new Date(`${today}T00:00:00Z`)
  const add = (8 - (d.getUTCDay() || 7)) % 7
  return new Date(d.getTime() + add * 86_400_000).toISOString().slice(0, 10)
}
