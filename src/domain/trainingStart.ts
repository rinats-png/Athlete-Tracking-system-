import type { StoredPlannedSession } from '@/lib/store/localStore'
import { parseAmount } from './library'
import { startSuggestions, type StartSuggestion } from './sessionStart'

/**
 * «Training starten» (docs/training-starten.md): welche Art eine Einheit hat,
 * ob vor dem Start ein Einstellungsblatt nützt und wohin der Start führt.
 *
 * Tabelle «Arten und Einstellungen vor dem Start»:
 *
 * | Art | Blatt | Ziel |
 * |---|---|---|
 * | Kraft mit Last | ja | Satz-Vollbild |
 * | Kraft Körpergewicht | nur mit Zusatzlast | Satz-Vollbild |
 * | Laufintervalle | ja | Lauf-Vollbild |
 * | Dauerlauf | ja | Lauf-Vollbild |
 * | Rundenuhr | nein | Rundenuhr |
 * | Gemischt | Blatt des ersten Kraftblocks | Satz-Vollbild, danach der nächste Block |
 * | Mobilität, Technik, Erholung | nein | Zeit-Vollbild |
 * | Rad, Rudern, Schwimmen | ja, ein Zielwert | Zeit-Vollbild mit Zielwert |
 *
 * Intervallblöcke aus Regeln (`interval`) laufen als Schrittuhr im Player.
 *
 * Rein: kein React, kein Speicher.
 */

export type StartKind = 'strength' | 'bodyweight' | 'run_intervals' | 'run_steady' | 'clock' | 'steps' | 'mixed' | 'easy' | 'cyclic'
export type CyclicSport = 'bike' | 'row' | 'swim'
/** Wohin «Start» führt. */
export type StartTarget = 'sets' | 'run' | 'clock' | 'steps' | 'time'

export interface StartPlan {
  kind: StartKind
  /** Einstellungsblatt vor dem Start. */
  sheet: boolean
  target: StartTarget
  /** Lauf oder Rundenuhr: die Zahlen des Plans. */
  suggestion: StartSuggestion | null
  /** Rad, Rudern, Schwimmen. */
  sport: CyclicSport | null
}

type Part = StoredPlannedSession['blocks'][number]

export const isSetPart = (p: Part): boolean => p.type === 'library_exercise' || p.type === 'strength' || p.type === 'exercise'

/** Ausdauerart aus der Modalität der Bibliothek bzw. der Regel; null für Lauf, Zirkel, Mobilität. */
export function cyclicSportOf(modality: string): CyclicSport | null {
  const m = modality.toUpperCase()
  if (/^(BIKE|RAD|RADFAHREN|RAD_ERGOMETER|CYCLING)$/.test(m)) return 'bike'
  if (/^(ROW|RUDERN|RUDERERGOMETER)$/.test(m)) return 'row'
  if (/^(SWIM|SCHWIMMEN)$/.test(m)) return 'swim'
  return null
}

/**
 * Art und Startweg einer Einheit. `hasLoad`: ob eine der Übungen eine Last
 * trägt (Parametervertrag der Übung) — nur dann bekommt Körpergewicht ein Blatt.
 */
export function startPlanOf(session: Pick<StoredPlannedSession, 'blocks'>, hasLoad: boolean): StartPlan {
  const sets = session.blocks.filter(isSetPart)
  const conditioning = session.blocks.filter((b) => b.type === 'library_conditioning' || b.type === 'interval' || b.type === 'sprint_repeats')
  const suggestion = startSuggestions(session)[0] ?? null
  if (sets.length > 0 && conditioning.length > 0) return { kind: 'mixed', sheet: true, target: 'sets', suggestion, sport: null }
  if (sets.length > 0) return hasLoad ? { kind: 'strength', sheet: true, target: 'sets', suggestion: null, sport: null } : { kind: 'bodyweight', sheet: false, target: 'sets', suggestion: null, sport: null }
  if (session.blocks.some((b) => b.type === 'interval')) return { kind: 'steps', sheet: false, target: 'steps', suggestion: null, sport: null }
  if (suggestion?.kind === 'run_intervals') return { kind: 'run_intervals', sheet: true, target: 'run', suggestion, sport: null }
  if (suggestion?.kind === 'run_free') return { kind: 'run_steady', sheet: true, target: 'run', suggestion, sport: null }
  if (suggestion?.kind === 'clock_intervals') return { kind: 'clock', sheet: false, target: 'clock', suggestion, sport: null }
  for (const b of conditioning) {
    const sport = b.type === 'library_conditioning' ? cyclicSportOf(b.modality) : null
    if (sport) return { kind: 'cyclic', sheet: true, target: 'time', suggestion: null, sport }
  }
  return { kind: 'easy', sheet: false, target: 'time', suggestion: null, sport: null }
}

/** Was das Kraftblatt je Übung zeigt: Gewicht, Wiederholungen, Sätze. */
type StartValueSource = 'plan' | 'last' | 'empty' | 'default'

export interface SheetPart {
  part: number
  name: string
  weightKg: number | null
  reps: number | null
  sets: number
  /** Ob die Übung eine Last trägt (sonst kein Gewichtsfeld). */
  load: boolean
  /** Vorgabe, die sich nicht als einzelne Wiederholungszahl eingeben lässt. */
  planQuantity?: string
  measured?: boolean
  sources?: Partial<Record<'weightKg' | 'reps' | 'sets', StartValueSource>>
}

/**
 * Vorbelegung des Kraftblatts: Plan → letztes Mal → leer. Gewicht steht im
 * Plan nicht als Zahl (nur «72 % 1RM»), also vom letzten Arbeitssatz dieser
 * Übung; Wiederholungen und Sätze aus dem Plan, sonst vom letzten Mal.
 * Beim gemischten Training nur der erste Kraftblock (zusammenhängende Übungen).
 */
export function strengthSheet(
  session: Pick<StoredPlannedSession, 'blocks'>,
  info: (part: number) => { name: string; load: boolean; last: { weightKg: number | null; reps: number | null; sets: number } | null },
  mixed: boolean,
): SheetPart[] {
  const out: SheetPart[] = []
  let started = false
  for (const [i, p] of session.blocks.entries()) {
    if (!isSetPart(p)) {
      if (mixed && started) break
      continue
    }
    started = true
    const x = info(i)
    const raw = p.type === 'library_exercise' ? p.reps : null
    const amount = parseAmount(raw)
    const measured = amount != null && amount.kind !== 'reps'
    const numericPlanReps = p.type === 'strength' || p.type === 'exercise' ? p.reps : null
    const planReps = amount?.kind === 'reps' ? amount.min : numericPlanReps
    const planSets = p.type === 'library_exercise' || p.type === 'strength' || p.type === 'exercise' ? p.sets : null
    out.push({
      part: i,
      name: x.name,
      load: x.load,
      measured,
      planQuantity: amount?.kind !== 'reps' ? raw ?? undefined : undefined,
      weightKg: x.load ? (x.last?.weightKg ?? null) : null,
      reps: measured ? null : (planReps ?? x.last?.reps ?? null),
      sets: Math.min(20, Math.max(1, planSets ?? x.last?.sets ?? 1)),
      sources: {
        weightKg: x.load && x.last?.weightKg != null ? 'last' : 'empty',
        reps: measured ? 'empty' : planReps != null ? 'plan' : x.last?.reps != null ? 'last' : 'empty',
        sets: planSets != null ? 'plan' : x.last?.sets != null ? 'last' : 'default',
      },
    })
  }
  return out
}
