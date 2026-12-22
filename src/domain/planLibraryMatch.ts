import { substitutes } from '@/domain/library'
import { numbersOf } from '@/domain/libraryI18n'
import type { LibraryExercise, MethodRule, PlanHead, PlanWeek, ProgramIndex } from '@/domain/libraryTypes'
import type { StoredPlannedSession } from '@/lib/store/localStore'

/**
 * Stammt eine Bibliothekseinheit aus einer Plandatei wirklich aus dem Plan der
 * Bibliothek? Eine Datei ist fremder Inhalt: nur was hier passt, darf unter
 * dem Plan, seinen Quellen und seinem Prüfstand laufen (Regel 11).
 *
 * Passen heißt: dieselbe Einheit derselben Woche, verändert höchstens so, wie
 * die App selbst es kann — Sätze, RPE und Dauer innerhalb der Grenzen der
 * Methodenregel (nie in Entlastungswochen), Ersatzübung aus der Kette.
 * Texte vergleicht die Prüfung nur über ihre Zahlen, weil der Absender eine
 * andere Sprache haben kann; die Texte selbst kommen dann aus der Bibliothek
 * des Empfängers, nicht aus der Datei.
 */

/** Plan der Bibliothek dieses Geräts, in der Sprache der Oberfläche. */
export interface ImportLibrary {
  plan: PlanHead
  weeks: PlanWeek[]
  index: ProgramIndex
  exercises: LibraryExercise[]
}

type Part = StoredPlannedSession['blocks'][number]

/** Was die Datei von einer Einheit mitbringt und was hier verglichen wird. */
export interface FileContent {
  day: number
  weekFrom: number
  weekTo: number | null
  intent: string
  title: string
  note: string
  minutes: number | null
  ruleId: string | null
  highIntensity: boolean
  blocks: Part[]
}

const sameNumbers = (a: string | null, b: string | null): boolean => (a == null || b == null ? a == null && b == null : numbersOf(a).join() === numbersOf(b).join())

/** Gleich, oder eine Änderung, wie `proposeAdjustment` sie vorschlägt. */
function dose(value: number | null, ref: number | null, bounds: MethodRule['dose_bounds'][string] | undefined, limit: [number, number], fixed: boolean): boolean {
  if (value === ref) return true
  if (fixed || value == null || ref == null || value < limit[0] || value > limit[1]) return false
  return !Array.isArray(bounds) || (value >= Number(bounds[0]) && value <= Number(bounds[1]))
}

/**
 * Ordnet die Einheiten der Datei denen der Bibliothek zu (`reference`: der
 * frisch übernommene Plan). Jede Einheit der Bibliothek wird nur einmal
 * vergeben. Zurück kommt die Einheit, wie sie beim Empfänger entsteht, oder
 * `null`, wenn nichts passt.
 */
export function libraryMatcher(reference: StoredPlannedSession[], lib: ImportLibrary): (s: FileContent) => StoredPlannedSession | null {
  const rules = new Map(lib.index.methodRules.map((r) => [r.rule_id, r]))
  const byId = new Map(lib.exercises.map((e) => [e.id, e]))
  const chains = new Map<string, Set<string>>()
  const used = new Set<string>()

  /** Ersatz, wie ihn das Training anbietet: vom Plan genannt oder aus der Kette, nie anspruchsvoller. */
  const substitute = (from: string, to: string): LibraryExercise | null => {
    const target = byId.get(from)
    const other = byId.get(to)
    if (!target || !other) return null
    if (other.coachGate === 'COACH_REQUIRED' && target.coachGate !== 'COACH_REQUIRED') return null
    let chain = chains.get(from)
    if (!chain) {
      chain = new Set([...(lib.plan.substitutions[from] ?? []), ...substitutes(target, lib.exercises, [], lib.exercises.length).map((e) => e.id)])
      chains.set(from, chain)
    }
    return chain.has(to) ? other : null
  }

  const matchPart = (part: Part, ref: Part, sessionRuleId: string | null, fixed: boolean): Part | null => {
    if (part.type === 'library_exercise' && ref.type === 'library_exercise') {
      if (part.role !== ref.role || part.intent !== ref.intent || part.ruleId !== ref.ruleId || part.superset !== ref.superset || part.restS !== ref.restS) return null
      if (!sameNumbers(part.reps, ref.reps) || !sameNumbers(part.intensity, ref.intensity) || !sameNumbers(part.note, ref.note)) return null
      const bounds = (ref.ruleId ? rules.get(ref.ruleId) : undefined)?.dose_bounds
      if (!dose(part.sets, ref.sets, bounds?.sets, [1, 20], fixed) || !dose(part.rpe, ref.rpe, bounds?.rpe, [1, 10], fixed)) return null
      let name = ref.name
      if (part.exerciseId !== ref.exerciseId) {
        const other = substitute(ref.exerciseId, part.exerciseId)
        if (!other) return null
        name = other.name.slice(0, 120)
      }
      return { ...ref, exerciseId: part.exerciseId, name, sets: part.sets, rpe: part.rpe }
    }
    if (part.type === 'library_conditioning' && ref.type === 'library_conditioning') {
      if (part.modality !== ref.modality) return null
      if (!sameNumbers(part.description, ref.description) || !sameNumbers(part.distance, ref.distance) || !sameNumbers(part.zone, ref.zone) || !sameNumbers(part.note, ref.note)) return null
      // Die Dauer passt die App nur an, wo die Regel der Einheit eine Grenze dafür kennt.
      const bounds = (sessionRuleId ? rules.get(sessionRuleId) : undefined)?.dose_bounds.duration_min
      if (!dose(part.durationMin, ref.durationMin, bounds, [0, 600], fixed || !Array.isArray(bounds))) return null
      return { ...ref, durationMin: part.durationMin }
    }
    return null
  }

  const match = (s: FileContent, ref: StoredPlannedSession): StoredPlannedSession | null => {
    if (s.intent !== ref.primaryIntent || s.ruleId !== ref.ruleId || s.highIntensity !== ref.highIntensity || s.note !== ref.note || s.minutes !== ref.plannedDurationMin) return null
    if (!sameNumbers(s.title, ref.title) || s.blocks.length !== ref.blocks.length) return null
    const blocks: Part[] = []
    for (const [i, part] of ref.blocks.entries()) {
      const hit = matchPart(s.blocks[i], part, ref.ruleId, ref.note === 'reduced')
      if (!hit) return null
      blocks.push(hit)
    }
    return { ...ref, blocks }
  }

  return (s) => {
    if (s.weekTo !== s.weekFrom) return null
    const score = (r: StoredPlannedSession) => (r.title === s.title ? 2 : 0) + (r.day === s.day ? 1 : 0)
    const candidates = reference.filter((r) => r.weekFrom === s.weekFrom && !used.has(r.id)).sort((a, b) => score(b) - score(a))
    for (const ref of candidates) {
      const hit = match(s, ref)
      if (hit) {
        used.add(ref.id)
        return hit
      }
    }
    return null
  }
}
