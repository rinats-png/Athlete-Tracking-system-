import { resultDay } from '@/domain/diary'
import { PACE_TESTS, type PaceRule } from '@/data/paceRules'
import { runMeters } from '@/data/testVariants'
import type { PlanMode } from './planMode'
import type { CyclicSport } from './trainingStart'

/**
 * Zielwerte vor dem Start (docs/training-starten.md, F1, F2, F4).
 *
 * ZIELPACE (Lauf) aus drei Quellen, in dieser Reihenfolge angeboten:
 * 1. aus dem Plan, wenn die Beschreibung eine Pace nennt («4:30 min/km»);
 * 2. aus einem gemessenen Laufzeittest über eine belegte Rechnung
 *    (`data/paceRules.ts`, Riegel) — mit Quelle, Evidenz und Prüfstatus,
 *    ungeprüft nur in der Vorschau;
 * 3. freie Eingabe.
 *
 * EIN ZIELWERT je Ausdauerart (F2): Rad Watt, Rudern Zeit je 500 m,
 * Schwimmen Zeit je 100 m.
 *
 * PACE OHNE GPS (F4): ist die Strecke eines Abschnitts bekannt, rechnet die
 * App die Pace aus Strecke und Zeit; sonst bleibt sie leer und lässt sich im
 * Abschluss über die Strecke freiwillig nachtragen.
 *
 * Rein: kein React, kein Speicher, keine Uhr (Datum wird übergeben).
 */

export type TargetUnit = 'pace_km' | 'watt' | 'split_500' | 'split_100'

export const UNIT_OF_SPORT: Record<CyclicSport, TargetUnit> = { bike: 'watt', row: 'split_500', swim: 'split_100' }

/** Grenzen der Eingabe je Einheit (Sekunden bzw. Watt). */
export const TARGET_LIMITS: Record<TargetUnit, { min: number; max: number }> = {
  pace_km: { min: 120, max: 1200 },
  watt: { min: 20, max: 2000 },
  split_500: { min: 60, max: 400 },
  split_100: { min: 40, max: 400 },
}

/** «4:30», «4.30», «270» (Sekunden) → Sekunden; Unlesbares null. */
export function parseClockInput(text: string | null | undefined): number | null {
  const s = (text ?? '').trim()
  if (s === '') return null
  const m = s.match(/^(\d{1,2})[:.,](\d{1,2})$/)
  if (m) {
    const sec = Number(m[2])
    return sec < 60 ? Number(m[1]) * 60 + sec : null
  }
  return /^\d{1,4}$/.test(s) ? Number(s) : null
}

/** Sekunden → «m:ss». */
export function formatMinSec(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return '–:––'
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Ein Zielwert in seinen Grenzen, sonst null. */
export function clampTarget(unit: TargetUnit, value: number | null): number | null {
  if (value == null || !Number.isFinite(value)) return null
  const { min, max } = TARGET_LIMITS[unit]
  return value >= min && value <= max ? Math.round(value) : null
}

/** Eingabe einer Einheit lesen: Watt als Zahl, alles andere als Zeit. */
export function parseTarget(unit: TargetUnit, text: string): number | null {
  if (unit === 'watt') return clampTarget(unit, /^\d{1,4}$/.test(text.trim()) ? Number(text.trim()) : null)
  return clampTarget(unit, parseClockInput(text))
}

/** Anzeige eines Zielwerts ohne Einheit («4:30», «210»). */
export const formatTarget = (unit: TargetUnit, value: number | null): string => (unit === 'watt' ? (value == null ? '–' : String(value)) : formatMinSec(value))

/**
 * Zielwert aus dem Plantext, wenn er einen nennt: «4:30 min/km», «4:30/km»,
 * «200 W», «2:05/500 m», «1:45/100 m». Nichts wird geraten.
 */
export function targetFromPlan(unit: TargetUnit, text: string | null | undefined): number | null {
  const s = (text ?? '').replace(/\s+/g, ' ')
  if (unit === 'watt') {
    const m = s.match(/(\d{2,4})\s*(?:W|Watt)\b/)
    return clampTarget(unit, m ? Number(m[1]) : null)
  }
  const per = unit === 'pace_km' ? '(?:min\\s*)?\\/\\s*km' : unit === 'split_500' ? '\\/\\s*500\\s*m' : '\\/\\s*100\\s*m'
  const m = s.match(new RegExp(`(\\d{1,2}:\\d{2})\\s*${per}`, 'i'))
  return clampTarget(unit, m ? parseClockInput(m[1]) : null)
}

/** Zielzeit eines Abschnitts als Eingabe («3:36» oder Sekunden), 5 s bis 2 h. */
export function parseSegmentS(text: string): number | null {
  const v = parseClockInput(text)
  return v != null && v >= 5 && v <= 7200 ? v : null
}

/** Lauf-Zielwert vor dem Start: Pace (s/km), Zeit je Abschnitt (s), Dauer (min) oder Strecke (Eingabe km → m). */
export type RunTargetMode = 'pace' | 'seg' | 'dur' | 'dist'

export function parseRunTarget(mode: RunTargetMode, text: string): number | null {
  if (mode === 'pace') return parseTarget('pace_km', text)
  if (mode === 'seg') return parseSegmentS(text)
  const n = Number(text.trim().replace(',', '.'))
  if (text.trim() === '' || !Number.isFinite(n)) return null
  if (mode === 'dur') return n >= 1 && n <= 600 ? Math.round(n) : null
  return n >= 0.1 && n <= 100 ? Math.round(n * 1000) : null
}

/** Zielzeit eines Abschnitts aus Zielpace und Strecke (Sekunden), gerundet. */
export function segmentTargetS(paceSPerKm: number | null, distanceM: number | null): number | null {
  if (paceSPerKm == null || distanceM == null || distanceM <= 0) return null
  return Math.round((paceSPerKm * distanceM) / 1000)
}

/** Pace aus bekannter Strecke und gestoppter Zeit (F4); null unter 50 m oder 10 s. */
export function paceFromKnownDistance(distanceM: number | null, seconds: number): number | null {
  if (distanceM == null || distanceM < 50 || seconds < 10) return null
  return (seconds / distanceM) * 1000
}

/** Ein gemessener Laufzeittest als Strecke und Zeit. */
export interface TimeTrial {
  testSlug: string
  day: string
  distanceM: number
  seconds: number
}

/** Aus einem gespeicherten Ergebnis einen Laufzeittest lesen, wo die Form passt. */
export function timeTrialOf(result: { testSlug: string; performedAt: string; values: Record<string, number> }): TimeTrial | null {
  const def = PACE_TESTS[result.testSlug]
  if (!def) return null
  const distanceM = def.distanceM != null ? runMeters(result.testSlug, result.values, def.distanceM) : result.values.distanceM
  const seconds = def.seconds ?? result.values.durationSeconds
  if (!(distanceM > 0) || !(seconds > 0)) return null
  return { testSlug: result.testSlug, day: resultDay(result.performedAt), distanceM, seconds }
}

/** Ist die Ableitung in diesem Bau sichtbar? Ungeprüft nur in der Vorschau. */
export const paceRuleVisible = (rule: PaceRule, mode: PlanMode): boolean => mode === 'preview' || (mode === 'live' && rule.review.state === 'reviewed')

const dayDiff = (a: string, b: string) => (Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000

/**
 * Zielpace aus dem jüngsten Laufzeittest (Riegel: t2 = t1 · (d2/d1)^k, k je
 * Gruppe aus `riegel.ts`; ohne Angabe die Näherung der Regel),
 * als Wettkampftempo über die Zielstrecke. Null, wenn die Regel in diesem
 * Bau nicht gilt, die Strecke ausserhalb der Quelldaten liegt oder kein Test
 * jung genug ist.
 */
export function paceFromTest(trials: TimeTrial[], targetM: number | null, rule: PaceRule, mode: PlanMode, today: string, exponent: number = rule.exponent): { paceSPerKm: number; trial: TimeTrial; exponent: number } | null {
  if (!paceRuleVisible(rule, mode) || targetM == null || targetM < rule.minM || targetM > rule.maxM) return null
  const fresh = trials.filter((x) => dayDiff(today, x.day) >= 0 && dayDiff(today, x.day) <= rule.maxAgeDays).sort((a, b) => b.day.localeCompare(a.day))
  const trial = fresh[0]
  if (!trial) return null
  const t2 = trial.seconds * (targetM / trial.distanceM) ** exponent
  const pace = Math.round((t2 / targetM) * 1000)
  return clampTarget('pace_km', pace) != null ? { paceSPerKm: pace, trial, exponent } : null
}

/** Strecke eines Dauerlaufs aus dem Plan («10 km», «8000 m»); sonst null. */
export function distanceFromPlan(text: string | null | undefined): number | null {
  const m = (text ?? '').match(/(\d+(?:[.,]\d+)?)\s*(km|m)\b/i)
  if (!m) return null
  const v = Number(m[1].replace(',', '.')) * (m[2].toLowerCase() === 'km' ? 1000 : 1)
  return v >= 100 && v <= 100_000 ? Math.round(v) : null
}

/** Pausenart aus dem Plantext: «Trab» → traben, «Geh…» → gehen, «Steh…» → stehen; sonst offen. */
export function restKindFromPlan(text: string | null | undefined): 'jog' | 'walk' | 'stand' | null {
  const s = (text ?? '').toLowerCase()
  if (/trab|jog|trot|footing/.test(s)) return 'jog'
  if (/\bgeh|walk|marche|caminar/.test(s)) return 'walk'
  if (/\bsteh|stand|stationary/.test(s)) return 'stand'
  return null
}
