/**
 * Vergleich eines Satzes mit früheren Einheiten (R12.8).
 *
 * Eigener kleiner Eingabetyp (`PastSet`): frühere Sätze derselben
 * Zählregel mit Datum und je Wiederholung Dauer, Umfang und Tempo.
 * Speichern und Lesen übernimmt R12.9 (Bewegungsdaten); diese Datei rechnet
 * nur.
 *
 * DAS URTEIL KOMMT AUS `domain/change.ts` (Regel 7): `judgeSeries` hält den
 * Satz gegen den davor, die Streuung stammt aus mindestens vier früheren
 * Satzmitteln. Eine zweite Schwelle gibt es hier nicht. «Besser/schlechter» wird daraus NICHT: ein
 * größerer Umfang oder ein höheres Tempo ist ein Messwert, keine
 * Verbesserung — die Engine sagt «größer/kleiner», «schneller/langsamer».
 *
 * Verglichen wird nur mit Sätzen derselben Regel und derselben Einheit
 * (Grad bzw. Prozent) und — wo angegeben — derselben Kameraansicht. Das
 * Tempo ist Grad/s im Bild; es hängt von Ansicht und Abstand ab. Darum ist
 * der Vergleich zwischen Tagen erst mit eigenem Messfehler zulässig.
 *
 * Rein: Daten werden übergeben, keine Uhr.
 */
import type { BiomechView } from '@/domain/biomech/types'
import type { Rep } from '@/domain/repCounter'
import { judgeSeries, lastPerDay, MIN_POINTS_FOR_VERDICT } from '@/domain/change'
import { localDay } from '@/domain/diary'
import { HISTORY_MIN_REPS, MIN_OBSERVATION_QUALITY } from './catalog'
import { repQuality } from './observe'

/** Ein früherer Satz derselben Zählregel (Eingang aus R12.9). */
export interface PastSet {
  /** ISO-Datum bzw. -Zeitpunkt der Einheit. */
  date: string
  ruleId: string
  /** Einheit des Umfangs: Grad oder Prozent (wie `CounterSummary.unit`). */
  unit: 'deg' | 'percent'
  /** Kameraansicht, falls bekannt (schräg seit R12.2b: verglichen wird nur gleiche Ansicht). */
  view?: BiomechView
  reps: { durationS: number | null; rom: number | null; speed: number | null }[]
}

export type HistoryMetric = 'duration' | 'rom' | 'speed'

/** «higher»/«lower»: über dem eigenen Messfehler; Richtung des Messwerts, keine Wertung. */
export type HistoryVerdict = 'higher' | 'lower' | 'within_noise' | 'unknown_error' | 'first' | 'notEnough'

export interface HistoryLine {
  metric: HistoryMetric
  verdict: HistoryVerdict
  /** Mittel dieses Satzes. */
  current: number | null
  /** Mittel des letzten früheren Satzes. */
  previous: number | null
  previousDate: string | null
  /** Änderung in Prozent gegenüber dem letzten Satz. */
  changePercent: number | null
  /** Ab dieser Änderung (Prozent) über dem Messfehler; null = Messfehler unbekannt. */
  detectablePercent: number | null
  /** Wie viele Sätze noch fehlen, bis der Messfehler geschätzt werden kann. */
  missing: number
  /** Wiederholungen dieses Satzes im Mittel (mit Mindestqualität; Dauer und Tempo mit belastbarer Zeit). */
  n: number
}

export interface HistoryComparison {
  sets: number
  lines: HistoryLine[]
}

const meanOf = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const round1 = (v: number) => Math.round(v * 10) / 10

/** Satzmittel der aktuellen Wiederholungen (nur mit Mindestqualität; Dauer und Tempo nur mit belastbarer Zeit). */
export function currentSetMeans(reps: readonly Rep[]): Record<HistoryMetric, { value: number | null; n: number }> {
  const ok = reps.filter((r) => {
    const q = repQuality(r)
    return q != null && q >= MIN_OBSERVATION_QUALITY
  })
  const timed = ok.filter((r) => r.timed)
  const dur = timed.map((r) => r.phase1S + r.upS)
  const spd = timed.map((r) => r.speed)
  const rom = ok.map((r) => r.romDeg)
  return {
    duration: { value: meanOf(dur), n: dur.length },
    rom: { value: meanOf(rom), n: rom.length },
    speed: { value: meanOf(spd), n: spd.length },
  }
}

const pastMean = (s: PastSet, m: HistoryMetric): number | null => {
  const xs = s.reps.map((r) => (m === 'duration' ? r.durationS : m === 'rom' ? r.rom : r.speed)).filter((v): v is number => v != null && Number.isFinite(v) && v > 0)
  return xs.length >= HISTORY_MIN_REPS ? meanOf(xs) : null
}

/**
 * Den aktuellen Satz mit früheren Sätzen derselben Regel vergleichen.
 * `current.date` liegt nach allen früheren; frühere mit späterem Datum
 * werden ignoriert (kein Vergleich mit der Zukunft).
 */
export function compareWithHistory(current: { ruleId: string; unit: 'deg' | 'percent'; view?: BiomechView; date: string; reps: readonly Rep[] }, past: readonly PastSet[]): HistoryComparison {
  const same = past
    .filter((s) => s.ruleId === current.ruleId && s.unit === current.unit && (current.view == null || s.view == null || s.view === current.view) && s.date < current.date)
    .sort((a, b) => a.date.localeCompare(b.date))
  const now = currentSetMeans(current.reps)
  // Je Tag der letzte Satz: Sätze eines Tages liegen näher beieinander, als Tage es tun.
  const dayOf = (iso: string) => localDay(new Date(iso))
  const lines = (['duration', 'rom', 'speed'] as const).map((metric): HistoryLine => {
    const cur = now[metric]
    const sets = same.map((s) => ({ date: s.date, v: pastMean(s, metric) })).filter((x): x is { date: string; v: number } => x.v != null)
    const series = lastPerDay(sets, (x) => dayOf(x.date)).filter((x) => dayOf(x.date) !== dayOf(current.date))
    const prev = series.at(-1) ?? null
    const base = { metric, n: cur.n, current: cur.value == null ? null : round1(cur.value), previous: prev ? round1(prev.v) : null, previousDate: prev?.date ?? null }
    const missing = Math.max(0, MIN_POINTS_FOR_VERDICT - (series.length + (cur.value != null ? 1 : 0)))
    if (cur.value == null || cur.n < HISTORY_MIN_REPS) return { ...base, verdict: 'notEnough', changePercent: null, detectablePercent: null, missing }
    if (!prev) return { ...base, verdict: 'first', changePercent: null, detectablePercent: null, missing }
    // Schwankung nur aus den früheren Sätzen, dieser eingeschlossen hiesse, sein Sprung hebt die eigene Schwelle an.
    const { verdict, changePercent, detectablePercent } = judgeSeries([...series.map((x) => x.v), cur.value])
    const v: HistoryVerdict = verdict === 'better' ? 'higher' : verdict === 'worse' ? 'lower' : verdict
    return { ...base, verdict: v, changePercent, detectablePercent, missing }
  })
  return { sets: same.length, lines }
}
