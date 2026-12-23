import { comparableResults, dailyResults, dayToDayLinked, detectionLimit, lastPerDay, ownScatter, plainScatter, underSameConditions } from '@/domain/change'
import { acuteChronic, completeness, dayLoad, loadGaps, restDays, localDay, rollingMean, toDay, fullLoadMean, loadDiary, weightTrend, window as diaryWindow, resultDay } from '@/domain/diary'
import { bestE1rmInWorkout } from '@/domain/training'
import type { StoredDecision, StoredDiaryEntry, StoredResult, StoredWorkout } from '@/lib/store/localStore'

/**
 * Cockpit und Decision-Log — Schicht S3 aus docs/ausbau.md.
 *
 * ZWEI DINGE, UND SIE SIND STRENG GETRENNT:
 *
 *   1. SIGNALE. Die Regeln des Coach-Cockpits v4 («Schlaf unter Baseline»,
 *      «Adhärenz niedrig»). Jede vergleicht sieben
 *      Tage mit achtundzwanzig, jede Schwelle ist ein Parameter, den ein
 *      Mensch setzt. Ein Signal ist ein HINWEIS ZUM HINSCHAUEN — v4 nennt es
 *      «Coach Review». Es ist keine Vorgabe, keine Farbe, keine Diagnose.
 *
 *   2. WIRKUNG. Eine Entscheidung nennt die Grösse, an der sie sich messen
 *      lassen will. Nach der Überprüfungsfrist vergleicht die App das Mittel
 *      DANACH mit dem Mittel DAVOR — gegen die eigene Streuung dieser Grösse
 *      bei diesem Menschen, mit derselben Schwelle wie am Testergebnis
 *      (change.ts). Das Ergebnis ist «ausserhalb der Schwankung»
 *      oder «innerhalb» — nie «hat gewirkt». Dass sich etwas verändert hat,
 *      während man etwas entschieden hat, ist eine Beobachtung, keine
 *      Ursache. Das Warum bleibt beim Menschen (§81).
 *
 * Es gibt keine Empfehlung in dieser Datei. Es gibt Zahlen und die Frage,
 * ob sie über dem Rauschen liegen.
 */

// --- Schwellen ---------------------------------------------------------------

export interface CockpitThresholds {
  /** Ø7 Schlaf unter Ø28 um mehr als … % */
  sleepDropPct: number
  /** Ø7 Energie unter Ø28 um mehr als … % */
  energyDropPct: number
  /** Ø7 Stress über Ø28 um mehr als … % */
  stressRisePct: number
  /** Gewichtstrend je Woche über … % des Körpergewichts, in beide Richtungen */
  weightChangePctWeek: number
  /** Ø7 Plan-Adhärenz unter … von 5 */
  adherenceBelow: number
  /** Vollständigkeit der letzten 14 Tage unter … % */
  minCompletenessPct: number
}

/**
 * Gewichtstrend als Signal? (Betreiberentscheidung D02.)
 *
 * `false`: Das Signal «Gewicht ändert sich schnell» erscheint nicht. Die
 * Schwelle von 1 % je Woche ist ein Startwert aus v4 ohne Quelle (Regel 6),
 * und eine Warnung über Körpergewichtsveränderungen ist im Gesundheitsbereich
 * eine Einstufung. Der Gewichtsverlauf bleibt im Tagebuch sichtbar.
 */
export const GEWICHTSTREND_SIGNAL_AKTIV = false

/** Die Vorgaben aus v4, Blatt Athleten-Profil — Startwerte, keine Wahrheiten. */
// KYDON-Regel ohne Quelle: Startwerte. Prozent auf Stufenskalen (Energie, Stress) ist eine Vereinfachung.
export const DEFAULT_THRESHOLDS: CockpitThresholds = {
  sleepDropPct: 15,
  energyDropPct: 15,
  stressRisePct: 25,
  weightChangePctWeek: 1,
  adherenceBelow: 4,
  minCompletenessPct: 70,
}

export type SignalKey =
  | 'sleep_below_baseline'
  | 'energy_below_baseline'
  | 'stress_above_baseline'
  | 'weight_change_fast'
  | 'adherence_low'
  | 'data_thin'

export interface Signal {
  key: SignalKey
  /** Zahlen für den Satz — was, gegen was, um wie viel. */
  values: Record<string, number | string>
}

// KYDON-Festlegung ohne Literaturbeleg: 7 gegen 28 Tage, mindestens 3 bzw. 10 Werte; Wirkung ab 4 Werten davor
// (wie MIN_POINTS_FOR_ERROR in change.ts) und 2 danach. Die 28 Tage enthalten die letzten 7; das dämpft die Abweichung.
const BASELINE_DAYS = 28
const RECENT_DAYS = 7
/** Ein Vergleich von sieben gegen achtundzwanzig Tage braucht in beiden Fenstern Substanz. */
const MIN_RECENT = 3
const MIN_BASELINE = 10

function drop(recent: { mean: number | null; n: number }, base: { mean: number | null; n: number }): number | null {
  if (recent.n < MIN_RECENT || base.n < MIN_BASELINE) return null
  if (recent.mean == null || base.mean == null || base.mean === 0) return null
  return ((recent.mean - base.mean) / base.mean) * 100
}

/**
 * Die Signale von heute. Reihenfolge nach Fenstern, nicht nach Gewicht — es
 * gibt keine Rangfolge, weil es keine Bewertung gibt.
 */
export function cockpitSignals(
  diary: StoredDiaryEntry[],
  thresholds: CockpitThresholds,
  today = localDay(),
): Signal[] {
  const out: Signal[] = []
  const compare = (field: 'sleepHours' | 'energy' | 'stress') => {
    const recent = rollingMean(diary, field, today, RECENT_DAYS)
    const base = rollingMean(diary, field, today, BASELINE_DAYS)
    const d = drop(recent, base)
    return d == null ? null : { d, recent: recent.mean!, base: base.mean! }
  }

  const sleep = compare('sleepHours')
  if (sleep && sleep.d < -thresholds.sleepDropPct) {
    out.push({ key: 'sleep_below_baseline', values: { recent: sleep.recent, base: sleep.base, pct: Math.abs(sleep.d) } })
  }
  const energy = compare('energy')
  if (energy && energy.d < -thresholds.energyDropPct) {
    out.push({ key: 'energy_below_baseline', values: { recent: energy.recent, base: energy.base, pct: Math.abs(energy.d) } })
  }
  const stress = compare('stress')
  if (stress && stress.d > thresholds.stressRisePct) {
    out.push({ key: 'stress_above_baseline', values: { recent: stress.recent, base: stress.base, pct: stress.d } })
  }

  const trend = weightTrend(diary, today)
  const weight = rollingMean(diary, 'weightKg', today, RECENT_DAYS)
  if (GEWICHTSTREND_SIGNAL_AKTIV && trend != null && weight.mean) {
    const pct = (trend / weight.mean) * 100
    if (Math.abs(pct) > thresholds.weightChangePctWeek) {
      out.push({ key: 'weight_change_fast', values: { kg: trend, pct, limit: thresholds.weightChangePctWeek } })
    }
  }

  const adherence = rollingMean(diary, 'adherence', today, RECENT_DAYS)
  if (adherence.n >= MIN_RECENT && adherence.mean != null && adherence.mean < thresholds.adherenceBelow) {
    out.push({ key: 'adherence_low', values: { recent: adherence.mean, limit: thresholds.adherenceBelow } })
  }

  // Erst, wenn das Tagebuch mindestens vierzehn Tage alt ist: wer gestern
  // angefangen hat, hat keine dünne Datenlage, sondern eine junge.
  const full = completeness(diary, today, 14) * 100
  const oldest = diary.reduce<string | null>((m, e) => (m == null || e.day < m ? e.day : m), null)
  const matured = oldest != null && daysBetween(oldest, today) >= 13
  if (matured && full < thresholds.minCompletenessPct) {
    out.push({ key: 'data_thin', values: { pct: full, limit: thresholds.minCompletenessPct } })
  }

  return out
}

/** Beschreibende Kennzahlen für den Kopf des Cockpits — Ø7 gegen Ø28. */
export function cockpitOverview(diary: StoredDiaryEntry[], today = localDay(), busy?: ReadonlySet<string>) {
  const pair = (field: 'sleepHours' | 'energy' | 'weightKg') => ({
    recent: rollingMean(diary, field, today, RECENT_DAYS),
    base: rollingMean(diary, field, today, BASELINE_DAYS),
  })
  const load7 = diaryWindow(diary, today, RECENT_DAYS).reduce((s, w) => s + (w.entry ? dayLoad(w.entry) : 0), 0)
  // Mittel nur aus ganz bekannten Tagen: ein fehlender Tag ist nicht 0.
  const trusted = loadDiary(diary, busy)
  // Wie Belastung, Rückblick und Bereitschaft: nur die Wochen vor der laufenden.
  const mean = fullLoadMean(trusted, shiftDay(today, -RECENT_DAYS), BASELINE_DAYS)
  return {
    sleep: pair('sleepHours'),
    energy: pair('energy'),
    weight: pair('weightKg'),
    load: { recent: load7, baseWeekly: mean == null ? null : mean * 7 },
    ratio: acuteChronic(diary, today, busy),
    loadGaps: loadGaps(diary, today, busy),
    restDays: restDays(diary, today, busy).length,
    completeness: completeness(diary, today, 14),
  }
}

// --- Wirkung -----------------------------------------------------------------

export type EffectVerdict =
  | 'above_noise_up'
  | 'above_noise_down'
  | 'within_noise'
  /** Die Tageswerte davor hängen zusammen (etwa das Gewicht): nur die Zahlen, kein Urteil. */
  | 'observed'
  /** Davor immer derselbe Wert: daraus lässt sich keine Schwankung schätzen, also kein Urteil (S-2). */
  | 'no_scatter'
  | 'insufficient'

export interface EffectReport {
  verdict: EffectVerdict
  before: { mean: number; n: number } | null
  after: { mean: number; n: number } | null
  /** Änderung in Prozent des Mittels davor. */
  changePercent: number | null
  /** Die typische Schwankung dieser Grösse bei diesem Menschen, in Prozent. */
  typicalErrorPercent: number | null
  /** Ab dieser Änderung in Prozent ist sie mehr als Schwankung: die Grenze, an der geurteilt wird. */
  detectablePercent: number | null
}

/** Ab so vielen Werten DAVOR lässt sich eine Streuung schätzen; danach reichen zwei. */
export const EFFECT_MIN_BEFORE = 4
export const EFFECT_MIN_AFTER = 2
export const EFFECT_WINDOW_DAYS = 28

/**
 * Mittel danach gegen Mittel davor, gegen die Streuung davor.
 *
 * Streuung und Schwelle kommen aus change.ts, geschätzt aus den Werten vor der
 * Entscheidung. Sie gelten hier für zwei EINZELNE Werte (`baseCount` 1) und
 * werden gegen MITTEL gehalten: das ist bewusst
 * konservativ. Ein Mittel schwankt weniger als ein Einzelwert; wer es
 * gegen die Einzelwertstreuung hält, übersieht eher eine echte Veränderung,
 * als dass er eine erfindet. Das ist die richtige Richtung.
 *
 * Das gilt nur, solange die Tage voneinander unabhängig schwanken. Das Gewicht
 * von heute liegt aber nah an dem von gestern: Folgedifferenzen fallen dann zu
 * klein aus, und ein langsames Auf und Ab sähe aus wie eine Wirkung. Darum
 * zählt die grössere von zwei Streuungen, und wo der Zusammenhang belegt ist
 * ({@link dayToDayLinked}), gibt es kein Urteil
 * (docs/sprint/ENTWICKLUNG-PRUEFUNG.md, E-3).
 */
export function effectReport(before: number[], after: number[]): EffectReport {
  if (before.length < EFFECT_MIN_BEFORE || after.length < EFFECT_MIN_AFTER) {
    return { verdict: 'insufficient', before: summarize(before), after: summarize(after), changePercent: null, typicalErrorPercent: null, detectablePercent: null }
  }
  const b = summarize(before)!
  const a = summarize(after)!
  if (b.mean === 0) return { verdict: 'insufficient', before: b, after: a, changePercent: null, typicalErrorPercent: null, detectablePercent: null }
  const consecutive = ownScatter(before)!
  const plain = plainScatter(before)
  const threshold = Math.max(detectionLimit(consecutive, 1) ?? 0, detectionLimit(plain, 1) ?? 0)
  const scatter = plain.sd > consecutive.sd ? plain : consecutive
  const change = ((a.mean - b.mean) / Math.abs(b.mean)) * 100
  // Schwankung 0 hiesse Schwelle 0, und jede Kleinigkeit gälte als Wirkung (wie `ownScatter` in change.ts: kein Urteil).
  if (threshold <= Math.abs(b.mean) * 1e-9) return { verdict: 'no_scatter', before: b, after: a, changePercent: change, typicalErrorPercent: null, detectablePercent: null }
  const typical = (scatter.sd / Math.abs(b.mean)) * 100
  const verdict: EffectVerdict = dayToDayLinked(before) ? 'observed' : Math.abs(a.mean - b.mean) <= threshold ? 'within_noise' : change > 0 ? 'above_noise_up' : 'above_noise_down'
  return { verdict, before: b, after: a, changePercent: change, typicalErrorPercent: Math.round(typical * 100) / 100, detectablePercent: Math.round((threshold / Math.abs(b.mean)) * 10_000) / 100 }
}

function summarize(xs: number[]): { mean: number; n: number } | null {
  if (xs.length === 0) return null
  return { mean: xs.reduce((s, x) => s + x, 0) / xs.length, n: xs.length }
}

/** Die Zeitreihe einer Messgrösse, je Tag ein Wert, chronologisch. */
export function metricSeries(
  metric: StoredDecision['metric'],
  diary: StoredDiaryEntry[],
  workouts: StoredWorkout[],
  results: StoredResult[],
): { day: string; value: number }[] {
  if (!metric) return []
  if (metric.kind === 'diary') {
    const key = metric.key as 'weightKg' | 'sleepHours' | 'energy' | 'stress' | 'soreness' | 'adherence' | 'load'
    return [...diary]
      .sort((a, b) => a.day.localeCompare(b.day))
      .map((e) => ({ day: e.day, value: key === 'load' ? dayLoad(e) : (e[key] ?? null) }))
      .filter((p): p is { day: string; value: number } => p.value != null && (key !== 'load' || p.value > 0))
  }
  if (metric.kind === 'exercise') {
    const values = [...workouts]
      .sort((a, b) => a.day.localeCompare(b.day))
      .map((w) => ({ day: w.day, value: bestE1rmInWorkout(w, metric.key) }))
      .filter((p): p is { day: string; value: number } => p.value != null)
    return lastPerDay(values, (p) => p.day)
  }
  // Davor gegen danach nur unter einem Protokoll (Verfahren, Last, Strecke …), auf einem Gerät und mit gleich vielen Versuchen.
  const daily = dailyResults(comparableResults(results, metric.key))
  return underSameConditions(daily, daily.at(-1)).map((r) => ({ day: resultDay(r.performedAt), value: r.score as number }))
}

/** Die Wirkung einer Entscheidung: Fenster davor gegen Fenster danach. */
export function decisionEffect(
  decision: StoredDecision,
  diary: StoredDiaryEntry[],
  workouts: StoredWorkout[],
  results: StoredResult[],
  today = localDay(),
): EffectReport | null {
  if (!decision.metric) return null
  const series = metricSeries(decision.metric, diary, workouts, results)
  const start = shiftDay(decision.decidedOn, -EFFECT_WINDOW_DAYS)
  const end = decision.reviewOn && decision.reviewOn < today ? decision.reviewOn : today
  const before = series.filter((p) => p.day >= start && p.day < decision.decidedOn).map((p) => p.value)
  const after = series.filter((p) => p.day >= decision.decidedOn && p.day <= end).map((p) => p.value)
  return effectReport(before, after)
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

function shiftDay(day: string, delta: number): string {
  return toDay(new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000))
}

/** Offene Entscheidungen, deren Überprüfungsdatum verstrichen ist. */
export function overdueDecisions(decisions: StoredDecision[], today = localDay()): StoredDecision[] {
  return decisions.filter((d) => d.status === 'open' && d.reviewOn != null && d.reviewOn < today)
}
