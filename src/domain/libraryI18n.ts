import type { ExerciseText, LibraryExercise, MethodRule, PlanHead, PlanItem, PlanWeek, ProgramIndex } from '@/domain/libraryTypes'

/**
 * Übersetzung der Trainingsbibliothek (Übungen, Pläne, Methodenregeln).
 *
 * Die Bibliothek ist deutsch erzeugt (`scripts/buildLibrary.mjs`). Für jede
 * weitere Sprache liegt je Bereich eine Tabelle in
 * `data/library/i18n/<lang>/<bereich>.json`: Schlüssel ist `textKey()` des
 * deutschen Satzes, Wert die Übersetzung. Gleicher Satz an zwei Stellen —
 * gleiche Übersetzung; so bleiben auch Varianten-Namen und Übungsnamen
 * deckungsgleich (`resolveByName`).
 *
 * Übersetzt werden NUR die Felder, die der Nutzer sieht — sie stehen hier
 * an genau einer Stelle (`map*`). Kennungen, Zahlenfelder, Wochentage,
 * Modalitäten (die Fachlogik liest sie), Quellen und Autorennamen bleiben
 * unberührt. Fehlt ein Eintrag, bleibt der deutsche Text stehen — sichtbar,
 * nicht leer.
 *
 * Rein: kein React, kein Netz, kein Speicher.
 */

export type LibraryTable = Record<string, string>
export type LibraryArea = 'exercises' | 'index' | 'plans' | `texts_${string}`

/** Kurzer, stabiler Schlüssel eines deutschen Textes (FNV-1a, 32 Bit, Basis 36). */
export function textKey(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

// Einheiten und Kennungen, die in jeder Sprache gleich bleiben.
const NEUTRAL = /(?:\d*\s*RM\b|\bRPE\b|\bRIR\b|\bmin\b|\bkm\b|\bkg\b|\bm\b|\bs\b|\bx\b|\b(?:EX|MR|TEST|SES|PLN)_[A-Z0-9_]+|\b(?:TS|[HKL])\d{1,2}\b)/g

/** Braucht der Text eine Übersetzung? Reine Zahlen, Einheiten und Kennungen nicht («8–10», «65.0 % 1RM», «30 s»). */
export function needsTranslation(s: string): boolean {
  return /\p{L}{2,}/u.test(s.replace(NEUTRAL, ' '))
}

/** Zahlen eines Textes (ohne die an Buchstaben hängenden wie «GA1», «TS7»), sortiert — müssen in jeder Sprache gleich sein. */
export function numbersOf(s: string): string[] {
  return (s.match(/(?<!\p{L})\d+/gu) ?? []).sort()
}

/** Kennungen im Text (Übungs-, Regel-, Testkennungen), sortiert — werden nie übersetzt. */
export function idsOf(s: string): string[] {
  return (s.match(/\b(?:EX|MR|TEST|SES|PLN)_[A-Z0-9_]+|\b(?:TS|[HKL])\d{1,2}\b/g) ?? []).sort()
}

type Fn = (s: string) => string
const arr = (xs: string[], f: Fn) => xs.map(f)

// ---------------------------------------------------------------------------
// Sichtbare Felder — die einzige Stelle, die sie kennt.
// ---------------------------------------------------------------------------

export function mapExercise(e: LibraryExercise, f: Fn): LibraryExercise {
  return { ...e, name: f(e.name), section: f(e.section), regressions: arr(e.regressions, f), progressions: arr(e.progressions, f) }
}

export function mapExerciseText(x: ExerciseText, f: Fn): ExerciseText {
  return {
    ...x,
    steps: arr(x.steps, f),
    cues: f(x.cues),
    errors: f(x.errors),
    muscles: f(x.muscles),
    abilities: f(x.abilities),
    sportsNote: f(x.sportsNote),
    transfer: f(x.transfer),
    // Quellen (Autoren, Zeitschrift, Link) bleiben, wie sie sind.
  }
}

function mapRule(r: MethodRule, f: Fn): MethodRule {
  return {
    ...r,
    name: f(r.name),
    quality_cutoff: f(r.quality_cutoff),
    evidence_note: r.evidence_note ? f(r.evidence_note) : r.evidence_note,
    dose_bounds: Object.fromEntries(Object.entries(r.dose_bounds).map(([k, v]) => [k, typeof v === 'string' ? f(v) : v])),
  }
}

function mapPlanHead(p: PlanHead, f: Fn): PlanHead {
  return {
    ...p,
    title: f(p.title),
    level: f(p.level),
    prerequisites: f(p.prerequisites),
    equipment_required: arr(p.equipment_required, f),
    autonomy_reason: p.autonomy_reason ? f(p.autonomy_reason) : p.autonomy_reason,
    fuel_note: f(p.fuel_note),
    blocks: p.blocks.map((b) => ({ ...b, name: f(b.name), focus: f(b.focus) })),
    progression_rules: arr(p.progression_rules, f),
    retest: { ...p.retest, timing: f(p.retest.timing), decision_rule: f(p.retest.decision_rule) },
  }
}

export function mapProgramIndex(i: ProgramIndex, f: Fn): ProgramIndex {
  return {
    ...i,
    methodRules: i.methodRules.map((r) => mapRule(r, f)),
    tests: i.tests.map((x) => ({
      ...x,
      name: f(x.name),
      protocol: f(x.protocol),
      measurement_error_note: f(x.measurement_error_note),
      typical_error: x.typical_error ? { ...x.typical_error, value: f(x.typical_error.value) } : x.typical_error,
    })),
    plans: i.plans.map((p) => mapPlanHead(p, f)),
  }
}

const opt = (s: string | null, f: Fn) => (s ? f(s) : s)

function mapItem(it: PlanItem, f: Fn): PlanItem {
  // Modalität bleibt: `sessionStart` liest daran Lauf oder Uhr ab.
  if (it.kind === 'exercise') return { ...it, reps: opt(it.reps, f), intensity: opt(it.intensity, f), notes: f(it.notes) }
  return { ...it, description: f(it.description), distance: opt(it.distance, f), zone: opt(it.zone, f), notes: f(it.notes) }
}

export function mapPlanWeeks(weeks: PlanWeek[], f: Fn): PlanWeek[] {
  // Der Wochentag («Mo», «Di» …) ist Kennung; die Oberfläche übersetzt ihn (`prog.day.*`).
  return weeks.map((w) => ({ ...w, sessions: w.sessions.map((s) => ({ ...s, name: f(s.name), items: s.items.map((it) => mapItem(it, f)) })) }))
}

// ---------------------------------------------------------------------------
// Anwenden und Auflisten
// ---------------------------------------------------------------------------

/** Übersetzer aus einer Tabelle; ohne Tabelle (Deutsch) oder ohne Eintrag bleibt der Text. */
export function translator(table: LibraryTable | null): Fn {
  if (!table) return (s) => s
  return (s) => (typeof s === 'string' && s && needsTranslation(s) ? (table[textKey(s)] ?? s) : s)
}

/** Alle sichtbaren Texte, die eine Übersetzung brauchen (für Prüffall und Pflege). */
export function visibleTexts<T>(data: T, map: (d: T, f: Fn) => unknown): string[] {
  const out = new Set<string>()
  map(data, (s) => {
    if (typeof s === 'string' && s && needsTranslation(s)) out.add(s)
    return s
  })
  return [...out]
}
