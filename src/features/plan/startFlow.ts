import { PACE_KINDS } from '@/domain/paceGuide'
import type { TFunction } from 'i18next'
import { ageAt } from '@/domain/age'
import type { LibraryExercise } from '@/domain/libraryTypes'
import { setFieldsFor } from '@/domain/library'
import { lastSetsAnywhere } from '@/domain/setLog'
import type { StartSuggestion } from '@/domain/sessionStart'
import { isSetPart, strengthSheet, type SheetPart, type StartPlan } from '@/domain/trainingStart'
import { distanceFromPlan, paceFromTest, restKindFromPlan, targetFromPlan, timeTrialOf, UNIT_OF_SPORT, type TargetUnit } from '@/domain/targetPace'
import { DOUBLE_PROGRESSION, PROGRESSION_RULES, YOUTH_TECHNIQUE_FIRST } from '@/data/progressionRules'
import { PACE_RULES } from '@/data/paceRules'
import { catalogKeyOf, exerciseIdOfKey } from '@/domain/catalogKey'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/i18n/locales'
import { planMode } from '@/domain/planMode'
import { adviceMode } from '@/lib/adviceMode'
import { riegelExponent, riegelGroup } from '@/domain/riegel'
import { loadHint, type LoadHint } from '@/domain/progression'
import type { StoredPlannedSession, StoredResult, StoredTrainingBlock, StoredWorkout } from '@/lib/store/localStore'
import { readTargets } from '@/lib/workoutPrefs'
import { blockText } from './planText'
import type { PaceOffers, RunSheetValues } from '@/features/workout/StartSheet'

/**
 * Vorbelegung des Einstellungsblatts aus Plan, letztem Mal und Tests
 * (docs/training-starten.md, A3/F1). Die Regeln stehen in `domain/`
 * (`trainingStart.ts`, `targetPace.ts`); hier werden nur die Quellen der App
 * (Übungsdatenbank, Trainingslog, Tests, Merkzettel des Geräts) eingesammelt.
 */

type Part = StoredPlannedSession['blocks'][number]

/** Trägt die Übung eine Last? Ohne Übungsdatenbank: Bibliothek unbekannt (null). */
export function partHasLoad(p: Part, byId: Map<string, LibraryExercise> | null): boolean | null {
  if (p.type === 'library_exercise') {
    if (!byId) return null
    const e = byId.get(p.exerciseId)
    return e ? setFieldsFor(e.parameters).includes('weightKg') : true
  }
  return p.type === 'strength' || p.type === 'exercise'
}

/** Ob irgendeine Übung eine Last trägt; null, solange die Datenbank lädt. */
export function sessionHasLoad(session: StoredPlannedSession, byId: Map<string, LibraryExercise> | null): boolean | null {
  let unknown = false
  for (const p of session.blocks) {
    if (!isSetPart(p)) continue
    const x = partHasLoad(p, byId)
    if (x === true) return true
    if (x == null) unknown = true
  }
  return unknown ? null : false
}

export function sheetParts(session: StoredPlannedSession, plan: StartPlan, ctx: { byId: Map<string, LibraryExercise> | null; blocks: StoredTrainingBlock[]; workouts: StoredWorkout[]; t: TFunction }): SheetPart[] {
  return strengthSheet(
    session,
    (i) => {
      const p = session.blocks[i]
      const name = p.type === 'library_exercise' || p.type === 'exercise' ? p.name : blockText(p, ctx.t)
      const id = p.type === 'library_exercise' ? p.exerciseId : p.type === 'strength' || p.type === 'exercise' ? exerciseIdOfKey(p.exerciseKey) : null
      const last = id ? lastSetsAnywhere(id, name, ctx.blocks, ctx.workouts, catalogKeyOf) : null
      // Vorgabe aus den Arbeitssätzen: weder Aufwärm- noch Drop-Sätze (die sind absichtlich leichter).
      const done = last?.sets.filter((s) => s.kind !== 'warmup') ?? []
      const work = done.some((s) => s.kind !== 'drop') ? done.filter((s) => s.kind !== 'drop') : done
      const lastWeighted = [...work].reverse().find((s) => s.weightKg != null)
      return {
        name,
        load: partHasLoad(p, ctx.byId) !== false,
        last: last ? { weightKg: lastWeighted?.weightKg ?? null, reps: work.at(-1)?.reps ?? null, sets: work.length || last.sets.length } : null,
      }
    },
    plan.kind === 'mixed',
  )
}

export type SheetHint = 'double' | 'progression' | 'youth'

/**
 * Der Hinweis zur Last nach den Regeln dieses Baus (`data/progressionRules.ts`).
 * Steigerungen sind Empfehlungen (`adviceMode`); «Technik vor Last» unter 18
 * bremst nur und hängt darum nicht an deren Schalter.
 */
export const loadHintOf = (ctx: Omit<Parameters<typeof loadHint>[0], 'mode' | 'rules'>): LoadHint | null =>
  loadHint({ ...ctx, mode: ctx.minor ? planMode(import.meta.env?.VITE_TRAINING_PLAN) : adviceMode(), rules: { twoForTwo: PROGRESSION_RULES[0], double: DOUBLE_PROGRESSION, youth: YOUTH_TECHNIQUE_FIRST } })

/** Je Position der Hinweis, wenn eine Regel für mehr Last spricht, unter 18 «Technik vor Last»; der Zwischenstand steht erst im Satz-Log. */
export function sheetProgression(session: StoredPlannedSession, parts: SheetPart[], ctx: { byId: Map<string, LibraryExercise> | null; blocks: StoredTrainingBlock[]; workouts: StoredWorkout[]; today: string; minor: boolean }): Record<number, SheetHint> {
  const out: Record<number, SheetHint> = {}
  for (const sp of parts) {
    const p = session.blocks[sp.part]
    if (p.type !== 'library_exercise' || !sp.load) continue
    const ex = ctx.byId?.get(p.exerciseId)
    const hint = loadHintOf({ exerciseId: p.exerciseId, planned: { reps: p.reps, sets: p.sets }, hasReserve: ex != null && setFieldsFor(ex.parameters).includes('rir'), lastDay: lastSetsAnywhere(p.exerciseId, p.name, ctx.blocks, ctx.workouts, catalogKeyOf)?.day ?? null, minor: ctx.minor, today: ctx.today, session, blocks: ctx.blocks })
    if (hint?.kind === 'two_for_two') out[sp.part] = 'progression'
    else if (hint?.kind === 'youth') out[sp.part] = 'youth'
    else if (hint?.kind === 'double' && hint.state === 'raise') out[sp.part] = 'double'
  }
  return out
}

/** Merkzettel-Schlüssel der Zielwerte: dieselbe Beschreibung, dieselben Vorgaben vom letzten Mal. */
export const targetKey = (kind: string, text: string) => `${kind}:${text.slice(0, 80)}`

export function runDefaults(s: StartSuggestion & { kind: 'run_intervals' | 'run_free' }): RunSheetValues {
  const last = readTargets(targetKey('run', s.planText))
  const planPace = targetFromPlan('pace_km', s.planText)
  const mode = (['pace', 'seg', 'dur', 'dist'] as const)[last?.mode ?? -1] ?? (s.kind === 'run_free' && s.minutes != null ? 'dur' : 'pace')
  const value = mode === 'pace' ? (planPace ?? last?.value ?? null) : mode === 'dur' && s.kind === 'run_free' && s.minutes != null && last?.mode == null ? s.minutes : (last?.value ?? null)
  // Zielart vom letzten Mal; ein älterer Merkzettel hat keine und bleibt Richtwert.
  const limit = { paceKind: PACE_KINDS[last?.paceKind ?? -1] ?? null, paceSlow: last?.paceSlow ?? null }
  if (s.kind === 'run_intervals') {
    return { reps: s.reps, workM: s.workM, restS: s.restS ?? last?.restS ?? null, rest: restKindFromPlan(s.planText) ?? (['jog', 'walk', 'stand'] as const)[last?.rest ?? -1] ?? null, mode, value, ...limit }
  }
  return { reps: null, workM: null, restS: null, rest: null, mode, value, ...limit }
}

export function paceOffers(s: StartSuggestion & { kind: 'run_intervals' | 'run_free' }, results: StoredResult[], locale: AppLocale, today: string, profile?: { sex: string | null; birthDate: string | null }): PaceOffers {
  const last = readTargets(targetKey('run', s.planText))
  const targetM = s.kind === 'run_intervals' ? s.workM : distanceFromPlan(s.planText)
  const trials = results.map(timeTrialOf).filter((x) => x != null)
  const group = riegelGroup(profile?.sex, ageAt(profile?.birthDate ?? null, today))
  const fromTest = paceFromTest(trials, targetM, PACE_RULES[0], adviceMode(), today, riegelExponent(group))
  const test = fromTest ? { paceSPerKm: fromTest.paceSPerKm, day: fromTest.trial.day, group, exponent: fromTest.exponent, testName: (() => { const def = getTest(fromTest.trial.testSlug); return def ? pick(def.name, locale) : fromTest.trial.testSlug })() } : null
  return { plan: targetFromPlan('pace_km', s.planText), last: last?.mode === 0 ? (last.value ?? null) : null, test }
}

/** Rad, Rudern, Schwimmen: Einheit und Vorbelegung (Plan → letztes Mal). */
export function cyclicDefaults(session: StoredPlannedSession, plan: StartPlan): { unit: TargetUnit; value: number | null; text: string } | null {
  if (!plan.sport) return null
  const unit = UNIT_OF_SPORT[plan.sport]
  const block = session.blocks.find((b) => b.type === 'library_conditioning')
  const text = block && block.type === 'library_conditioning' ? [block.description, block.zone ?? ''].join(' ') : ''
  const last = readTargets(targetKey(unit, text))
  return { unit, value: targetFromPlan(unit, text) ?? last?.value ?? null, text }
}

/** Wohin eine Lauf- oder Uhrvorgabe führt, mit den Zahlen des Plans (und den Zielwerten des Blatts). */
export function startHref(x: StartSuggestion, back: string, extra?: Record<string, string>): string {
  const q = new URLSearchParams({ back, plan: x.planText, ...(extra ?? {}) })
  if (x.kind === 'run_intervals') {
    q.set('reps', String(x.reps))
    q.set('workM', String(x.workM))
    if (x.restS != null) q.set('restS', String(x.restS))
    return `/plan/lauf?${q}`
  }
  if (x.kind === 'clock_intervals') {
    q.set('rounds', String(x.rounds))
    q.set('workS', String(x.workS))
    q.set('restS', String(x.restS))
    return `/plan/uhr?${q}`
  }
  return `/plan/lauf?${q}`
}
