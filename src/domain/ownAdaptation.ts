import type { EvidenceRule, Range } from '@/domain/trainingTypes'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'
import { blockWeek } from '@/domain/trainingBlock'
import { SESSION_PART, type Change, type IntentPct, type Proposal, painRecently } from '@/domain/adaptation'

/**
 * Adaptive Anpassung für EIGENE und BERECHNETE Pläne (Trainingsbibliothek,
 * offener Bereich 9).
 *
 * Dieselbe Mechanik wie bei Bibliotheksplänen (`adaptation.ts`): Rückmeldung
 * 1–5 und Schmerz je Einheit, Wunsch ±10/20/30, Vorschlag mit Vorher/Nachher,
 * erst «Übernehmen» erzeugt eine neue Planversion, die letzte ist rücknehmbar.
 *
 * WAS DIE MECHANIK IST — UND WAS NICHT: Die Stufen ±10/20/30 und die Skala
 * 1–5 stammen aus dem Produktkonzept (KYDON Trainingsplan-Gesamtmaster v3,
 * Abschnitt E «±10/20/30 %», §10.4 und §11 «Adaptive Review»), nicht aus einer
 * Studie. Sie sind ein Änderungs-WUNSCH (bei reinen Dauereinheiten ändert sich
 * die Dauer um diese Prozentzahl). Welche
 * Stellgröße sich bewegt, ist eine Produktfestlegung von KYDON. Nichts davon
 * ist eine Trainingsregel mit Quelle im Sinne von Regel 11; die Anpassung
 * dosiert deshalb nie selbst, sondern bleibt in GRENZEN, die von anderswo
 * kommen:
 *
 *  - Einheit aus einer Regel des Registers (berechneter Plan, `kind: 'rule'`):
 *    nur die Spanne, die die Regel selbst nennt (`prescription`), z. B. Sätze
 *    2–3. Nennt die Regel für die Stellgröße keine Spanne, bleibt die Position
 *    (keine Dosis ohne Regel). Eigene Grenzen gelten hier NICHT — wer die
 *    Regel verlassen will, nimmt den Coach Override mit Grund.
 *  - Eigene Einheit (`kind: 'own'`): die Grenzen, die der Mensch je Position
 *    festlegt («eigene Grenzen, keine geprüfte Regel»). Hat er keine
 *    festgelegt, gilt die KAPPUNG OHNE REGEL: höchstens ±30 % um den
 *    ursprünglich geplanten Wert (Planversion 1). Die 30 % sind der größte
 *    einzelne Wunsch der Mechanik — mehrere Anpassungen hintereinander können
 *    sich so nicht weiter vom Plan entfernen als ein einziger größter Wunsch.
 *    Auch das ist eine Produktfestlegung, keine Trainingsregel.
 *  - Offene Einheiten (`kind: 'open'`) tragen keine Dosis und bleiben.
 *
 * Zuordnung Wunsch → Stellgröße (Produktfestlegung, Stufe n = |Wunsch|/10):
 *  - Übung mit Sätzen und Wiederholungen: n = 1 → Wiederholungen ±1,
 *    n = 2 → Sätze ±1, n = 3 → Sätze ±2;
 *  - Intervalle (nur Wiederholungen der Arbeitsphase): ±n;
 *  - wiederholte Sprints: n = 1 → Wiederholungen ±1, sonst Sätze ±(n−1);
 *  - eigene Einheit nur mit Dauer: Dauer ±(n·10) %, auf Minuten gerundet.
 * Je Position genau eine Stellgröße.
 *
 * Eine eigene Einheit gilt für mehrere Wochen (`weekFrom`…`weekTo`). Die
 * Änderung gilt für ihre noch kommenden Termine; erledigte Termine behalten
 * ihr Satz-Log (was wirklich war). Einheiten, deren letzte Woche vorbei ist,
 * bleiben unverändert.
 */

export type OwnField = 'sets' | 'reps' | 'durationMin'

/** Grenzen, die der Mensch je Position festlegt: Schlüssel `Einheit:Teil` (Teil 12 = die Einheit selbst). */
export type OwnBounds = Record<string, Partial<Record<OwnField, Range>>>

/** Kappung ohne Regel: höchstens so viel Prozent um den ursprünglich geplanten Wert. */
export const OWN_CAP_PCT = 30

/** Technische Grenzen des Speicherformats (Schema), keine Trainingsaussage. */
const HARD: Record<OwnField, Range> = { sets: [1, 20], reps: [1, 100], durationMin: [1, 600] }

export type BoundSource = 'rule' | 'own' | 'cap'

export interface OwnBound {
  source: BoundSource
  range: Range
  /** Regel des Registers, wenn `source === 'rule'`. */
  ruleId: string | null
}

export interface OwnProposal extends Proposal {
  /** Je Änderung (gleicher Index wie `changes`) die Grenze, in der sie liegt. */
  bounds: OwnBound[]
  /** Positionen ohne Regelspanne in Regel-Einheiten: bleiben, weil keine Dosis ohne Regel. */
  noRuleRange: number
}

export const boundKey = (sessionId: string, part: number) => `${sessionId}:${part}`

/** Woche, ab der angepasst wird (vor dem Start: 1; nach dem Ende: nichts). */
function fromWeek(block: StoredTrainingBlock, today: string): number {
  const w = blockWeek(block, today)
  return w === 'before' ? 1 : w === 'after' ? block.weeks + 1 : w
}

/** Einheiten eigener und berechneter Pläne, die noch Termine vor sich haben. */
export function ownAdjustable(block: StoredTrainingBlock, today: string): StoredPlannedSession[] {
  const w = fromWeek(block, today)
  return block.sessions.filter((s) => (s.kind === 'own' || s.kind === 'rule') && !s.removed && (s.weekTo ?? block.weeks) >= w)
}

/** Gilt die Mechanik für diesen Block? Bibliothekspläne haben ihre eigene (`adaptation.ts`). */
export function ownAdaptationApplies(block: StoredTrainingBlock): boolean {
  return !block.libraryPlanId && block.sessions.some((s) => s.kind === 'own' || s.kind === 'rule')
}

/**
 * Ursprünglich geplanter Wert einer Stellgröße: das `from` der ersten
 * Anpassung, die sie berührt hat, sonst der heutige Wert.
 */
export function originalValue(block: StoredTrainingBlock, sessionId: string, part: number, field: OwnField, current: number): number {
  const first = block.adjustments.flatMap((a) => a.changes).find((c) => c.sessionId === sessionId && c.part === part && c.field === field)
  const v = first ? Number(first.from) : current
  return Number.isFinite(v) ? v : current
}

/** Kappung ohne Regel um den ursprünglichen Wert. */
export function capRange(original: number, field: OwnField): Range {
  // Oben nach innen gerundet: bei wenigen Sätzen lieber nicht erhöhen als die Zusage brechen (2 → 3 wären +50 %).
  // Unten bleibt immer ein Schritt möglich (nach Schmerz muss leichter gehen).
  const lo = Math.max(HARD[field][0], Math.min(Math.ceil((original * (100 - OWN_CAP_PCT)) / 100), original - 1))
  const hi = Math.min(HARD[field][1], Math.floor((original * (100 + OWN_CAP_PCT)) / 100))
  return [lo, Math.max(lo, hi)]
}

/** Spanne der Regel für eine Stellgröße eines Teils; `null`, wenn die Regel keine nennt. */
function ruleRange(rule: EvidenceRule | undefined, partType: string, field: OwnField): Range | null {
  const p = rule?.prescription
  if (!p) return null
  if (field === 'sets') return p.sets ?? null
  if (field === 'reps') return partType === 'strength' ? (p.repsPerSet ?? null) : (p.repetitions ?? null)
  return null
}

/** Eine eigene Grenze nur, wenn sie gültig ist (Zahlen, min ≤ max, im Speicherformat). */
function validOwn(r: Range | undefined, field: OwnField): Range | null {
  if (!r || !Number.isFinite(r[0]) || !Number.isFinite(r[1]) || r[0] > r[1]) return null
  return [Math.max(HARD[field][0], r[0]), Math.min(HARD[field][1], r[1])]
}

/** Welche Stellgröße bei welchem Teil und welcher Stufe, mit Schrittweite. */
function target(part: StoredPlannedSession['blocks'][number], step: number): { field: OwnField; value: number; delta: number } | null {
  switch (part.type) {
    case 'exercise':
    case 'strength':
      if (step === 1) return part.reps != null ? { field: 'reps', value: part.reps, delta: 1 } : null
      return part.sets != null ? { field: 'sets', value: part.sets, delta: step - 1 } : null
    case 'interval':
      return { field: 'reps', value: part.repetitions, delta: step }
    case 'sprint_repeats':
      return step === 1 ? { field: 'reps', value: part.repetitions, delta: 1 } : { field: 'sets', value: part.sets, delta: step - 1 }
    default:
      return null
  }
}

/**
 * Vorschlag für einen eigenen oder berechneten Plan. Ändert nichts; erst
 * `applyAdjustment` (adaptation.ts) mit dem Ergebnis legt eine neue Version an.
 */
export function proposeOwnAdjustment(
  block: StoredTrainingBlock,
  pct: IntentPct,
  /** `blocks`: alle Blöcke des Athleten, damit Schmerz auch aus einem früheren sperrt. */
  opts: { today: string; bounds: OwnBounds; rules: EvidenceRule[]; blocks?: StoredTrainingBlock[] },
): OwnProposal {
  const painRecent = painRecently([block, ...(opts.blocks ?? [])], opts.today)
  if (pct > 0 && painRecent) return { pct, changes: [], atLimit: 0, blocked: true, bounds: [], noRuleRange: 0 }
  const byId = new Map(opts.rules.map((r) => [r.id, r]))
  const step = Math.abs(pct) / 10
  const sign = pct > 0 ? 1 : -1
  const changes: Change[] = []
  const bounds: OwnBound[] = []
  let atLimit = 0
  let noRuleRange = 0

  const push = (s: StoredPlannedSession, part: number, field: OwnField, from: number, to: number, bound: OwnBound) => {
    // Kappung ohne Regel: ein zu grosser Schritt geht bis zur nächsten erlaubten Zahl, nie gegen die Richtung.
    if (bound.source === 'cap') {
      const capped = Math.min(bound.range[1], Math.max(bound.range[0], to))
      if (to !== from && (capped === from || capped > from !== to > from)) {
        atLimit++
        return
      }
      to = capped
    }
    if (to === from) return
    if (to < bound.range[0] || to > bound.range[1]) {
      atLimit++
      return
    }
    changes.push({ sessionId: s.id, part, field, from: String(from), to: String(to), ruleId: bound.source === 'rule' ? bound.ruleId : null })
    bounds.push(bound)
  }

  for (const s of ownAdjustable(block, opts.today)) {
    if (s.kind === 'rule') {
      const rule = s.ruleId ? byId.get(s.ruleId) : undefined
      s.blocks.forEach((p, i) => {
        const t = target(p, step)
        if (!t) return
        const r = ruleRange(rule, p.type, t.field)
        if (!r) {
          noRuleRange++
          return
        }
        push(s, i, t.field, t.value, t.value + sign * t.delta, { source: 'rule', range: r, ruleId: s.ruleId })
      })
      continue
    }
    // Eigene Einheit: Übungen, sonst die Dauer der Einheit selbst.
    const exercises = s.blocks.map((p, i) => ({ p, i })).filter(({ p }) => p.type === 'exercise')
    if (exercises.length > 0) {
      for (const { p, i } of exercises) {
        const t = target(p, step)
        if (!t) continue
        const own = validOwn(opts.bounds[boundKey(s.id, i)]?.[t.field], t.field)
        const bound: OwnBound = own ? { source: 'own', range: own, ruleId: null } : { source: 'cap', range: capRange(originalValue(block, s.id, i, t.field, t.value), t.field), ruleId: null }
        push(s, i, t.field, t.value, t.value + sign * t.delta, bound)
      }
    } else if (s.plannedDurationMin != null) {
      const from = s.plannedDurationMin
      // Zur heutigen Dauer hin gerundet, sonst fiele +30 % knapp aus der Kappung.
      const to = (pct > 0 ? Math.floor : Math.ceil)((from * (100 + pct)) / 100)
      const own = validOwn(opts.bounds[boundKey(s.id, SESSION_PART)]?.durationMin, 'durationMin')
      const bound: OwnBound = own ? { source: 'own', range: own, ruleId: null } : { source: 'cap', range: capRange(originalValue(block, s.id, SESSION_PART, 'durationMin', from), 'durationMin'), ruleId: null }
      push(s, SESSION_PART, 'durationMin', from, to, bound)
    }
  }
  return { pct, changes, atLimit, blocked: false, bounds, noRuleRange }
}

/** Positionen eigener Einheiten, für die der Mensch Grenzen festlegen kann (für die Oberfläche). */
export interface OwnPosition {
  key: string
  sessionId: string
  part: number
  fields: { field: OwnField; value: number }[]
}

export function ownPositions(block: StoredTrainingBlock, today: string): OwnPosition[] {
  const out: OwnPosition[] = []
  for (const s of ownAdjustable(block, today)) {
    if (s.kind !== 'own') continue
    const ex = s.blocks.map((p, i) => ({ p, i })).filter(({ p }) => p.type === 'exercise')
    if (ex.length) {
      for (const { p, i } of ex) {
        if (p.type !== 'exercise') continue
        const fields: OwnPosition['fields'] = [{ field: 'sets', value: p.sets }]
        if (p.reps != null) fields.push({ field: 'reps', value: p.reps })
        out.push({ key: boundKey(s.id, i), sessionId: s.id, part: i, fields })
      }
    } else if (s.plannedDurationMin != null) {
      out.push({ key: boundKey(s.id, SESSION_PART), sessionId: s.id, part: SESSION_PART, fields: [{ field: 'durationMin', value: s.plannedDurationMin }] })
    }
  }
  return out
}

/** Grenzen aufräumen: nur gültige Spannen bekannter Stellgrößen (für Gerätespeicher und Eingaben). */
export function cleanBounds(raw: unknown): OwnBounds {
  const out: OwnBounds = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== 'string' || k.length > 100 || !v || typeof v !== 'object') continue
    const entry: Partial<Record<OwnField, Range>> = {}
    for (const f of ['sets', 'reps', 'durationMin'] as OwnField[]) {
      const r = (v as Record<string, unknown>)[f]
      if (Array.isArray(r) && r.length === 2) {
        const ok = validOwn([Number(r[0]), Number(r[1])], f)
        if (ok) entry[f] = ok
      }
    }
    if (Object.keys(entry).length) out[k] = entry
  }
  return out
}
