import type { StoredDiaryEntry } from '@/lib/store/localStore'
import { closedEnd, dayLoad, knownDayLoad, loadDiary, localDay, toDay, weekLoad } from '@/domain/diary'
import { monotonyFrom } from '@/domain/monotony'
import { buildMetric, type DerivedMetric } from '@/domain/metricContract'

/**
 * Trainingslast im Verlauf (Master-Spezifikation D6).
 *
 * GRUNDLAGE: die Session-Last nach Foster (Dauer × Session-RPE, in AU) aus
 * dem Tagebuch — dieselbe Zahl wie in domain/diary.ts, an genau einer Stelle
 * gerechnet. Diese Datei fasst sie nur zusammen.
 *
 * WAS SIE LIEFERT, rein beschreibend:
 *   - Summen über 7, 28 und 90 Tage und die Wochenlasten der letzten zwölf
 *     Wochen,
 *   - die Veränderung dieser Woche gegen die Woche davor in Prozent,
 *   - Monotonie und Strain nach Foster (1998) für die laufende Woche.
 *
 * WAS SIE NICHT LIEFERT: ein Verletzungsrisiko, einen «Sweet Spot», eine
 * Ampel. Der A:C-Quotient bleibt in diary.ts eine beschreibende Zahl; hier
 * kommt er gar nicht vor. Eine Wochenlast ist nur mit den eigenen Wochen
 * vergleichbar — ein RPE von 7 heisst bei zwei Menschen nicht dasselbe.
 */

export const LOAD_ALGORITHM = 'srpe_foster_sums'
export const LOAD_VERSION = '1.0.0'

function shift(day: string, delta: number): string {
  return toDay(new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000))
}

export interface WeekLoad {
  /** Letzter Tag der Woche (die Woche endet an diesem Tag). */
  end: string
  load: number
  /** An wie vielen Tagen der Woche es einen Eintrag gab. */
  daysWithEntry: number
}

export interface LoadSummary {
  today: string
  load7: DerivedMetric<number>
  load28: DerivedMetric<number>
  load90: DerivedMetric<number>
  /** Zwölf Wochen, älteste zuerst. Die letzte endet heute. */
  weeks: WeekLoad[]
  /** Diese Woche gegen die Woche davor, in Prozent. */
  weeklyChangePct: DerivedMetric<number>
  /** Die Woche bis zum letzten abgeschlossenen Tag, nur wenn ganz bekannt. */
  week: number | null
  /** Mittlere Wochenlast der ganz bekannten unter den vier Wochen davor. */
  typicalWeek: number | null
  /** Summe der eingetragenen Einheiten der laufenden Woche: Untergrenze der Wochenlast (Last ist nie negativ). */
  knownWeek: number
  /** Alle vier Vorwochen sind vollständig bekannt. */
  beforeComplete: boolean
  /** Foster: Mittel der Tageslasten / Standardabweichung, über die laufende Woche. */
  monotony: DerivedMetric<number>
  /** Foster: Wochenlast × Monotonie. */
  strain: DerivedMetric<number>
}

function sumWindow(byDay: Map<string, StoredDiaryEntry>, end: string, days: number): { load: number; daysWithEntry: number } {
  let load = 0
  let daysWithEntry = 0
  for (let i = 0; i < days; i++) {
    const e = byDay.get(shift(end, -i))
    if (e) {
      daysWithEntry++
      load += dayLoad(e)
    }
  }
  return { load, daysWithEntry }
}

export function loadSummary(diary: StoredDiaryEntry[], today: string = localDay(), busy?: ReadonlySet<string>): LoadSummary {
  const byDay = new Map(diary.map((e) => [e.day, e]))
  const period = (days: number) => ({ from: shift(today, -(days - 1)), to: today })

  const sum = (days: number, min: number) => {
    const w = sumWindow(byDay, today, days)
    return buildMetric(
      { key: `load_${days}d`, algorithm: LOAD_ALGORITHM, algorithmVersion: LOAD_VERSION, unit: 'AU', minSample: min, targetSample: Math.ceil(days * 0.8) },
      { value: w.load, sampleSize: w.daysWithEntry, period: period(days), completeness: w.daysWithEntry / days, warnings: ['self_report'] },
    )
  }

  const weeks: WeekLoad[] = []
  for (let i = 11; i >= 0; i--) {
    const end = shift(today, -7 * i)
    const w = sumWindow(byDay, end, 7)
    weeks.push({ end, ...w })
  }

  // KYDON-Festlegung, nicht aus Foster: verglichen wird nur aus ganz bekannten Wochen (ab 2 von 4
  // Vorwochen), die Monotonie nur aus sieben bekannten Tagen. Lücken zählen nie als Ruhe.
  // Vergleiche nur zwischen ganz bekannten Wochen, bis zum letzten abgeschlossenen Tag.
  // Summen oben lesen das ganze Tagebuch, Vergleiche nur die belastbaren Einträge.
  const trusted = loadDiary(diary, busy)
  const trustedByDay = new Map(trusted.map((e) => [e.day, e]))
  const end = closedEnd(trusted, today)
  const week = weekLoad(trusted, end)
  const before = [1, 2, 3, 4].map((k) => weekLoad(trusted, shift(end, -7 * k)))
  const changeValue = week != null && before[0] != null && before[0] > 0 ? ((week - before[0]) / before[0]) * 100 : null
  const weeklyChangePct = buildMetric(
    { key: 'load_weekly_change_pct', algorithm: LOAD_ALGORITHM, algorithmVersion: LOAD_VERSION, unit: '%', minSample: 3, targetSample: 6 },
    {
      value: changeValue == null ? null : Math.round(changeValue * 10) / 10,
      sampleSize: changeValue == null ? 0 : 7,
      period: { from: shift(end, -13), to: end },
      warnings: ['self_report'],
    },
  )

  const previousFour = before.flatMap((w) => (w == null ? [] : [w]))
  const typicalWeek = previousFour.length >= 2 ? previousFour.reduce((a, b) => a + b, 0) / previousFour.length : null

  // Monotonie nach Foster: die sieben Tageslasten der Woche, Ruhetage mit 0.
  // Fehlt ein Tag, gibt es keinen Wert.
  const dayLoads: number[] = []
  for (let i = 0; i < 7; i++) {
    const known = knownDayLoad(trustedByDay.get(shift(end, -i)))
    if (known != null) dayLoads.push(known)
  }
  let monotonyValue: number | null = null
  let monotonyExact: number | null = null
  if (dayLoads.length === 7) {
    const mean = dayLoads.reduce((s, x) => s + x, 0) / 7
    const sd = Math.sqrt(dayLoads.reduce((s, x) => s + (x - mean) ** 2, 0) / 7)
    monotonyExact = monotonyFrom(mean, sd)
    monotonyValue = monotonyExact == null ? null : Math.round(monotonyExact * 100) / 100
  }
  const monoSpec = { algorithm: 'foster_monotony', algorithmVersion: '1.0.0', minSample: 7, targetSample: 7 }
  const monotony = buildMetric(
    { ...monoSpec, key: 'load_monotony', unit: '' },
    { value: monotonyValue, sampleSize: dayLoads.length, period: { from: shift(end, -6), to: end }, warnings: ['self_report'] },
  )
  // Sieben bekannte Tage ohne Wert heisst: fast gleiche Last, nicht fehlende Angabe.
  if (monotony.value == null && dayLoads.length === 7) monotony.warnings = monotony.warnings.filter((w) => w !== 'missing_input')
  const strain = buildMetric(
    { ...monoSpec, key: 'load_strain', unit: 'AU' },
    {
      // Aus der ungerundeten Monotonie; gerundet wird erst das Ergebnis.
      value: monotonyExact == null || week == null ? null : Math.round(week * monotonyExact),
      sampleSize: dayLoads.length,
      period: { from: shift(end, -6), to: end },
      warnings: ['self_report'],
    },
  )

  if (strain.value == null && dayLoads.length === 7 && week != null) strain.warnings = strain.warnings.filter((w) => w !== 'missing_input')
  return {
    today,
    // KYDON-Festlegung der Anzeige: Summen erst ab 3/10/30 erfassten Tagen (7/28/90 Tage),
    // 80 % als Ziel für volle Belastbarkeit. Keine Literaturwerte.
    load7: sum(7, 3),
    load28: sum(28, 10),
    load90: sum(90, 30),
    weeks,
    weeklyChangePct,
    // Ungerundet, damit die Schwelle nicht an der Rundung kippt; gerundet wird bei der Anzeige.
    week,
    typicalWeek,
    knownWeek: sumWindow(byDay, end, 7).load,
    beforeComplete: previousFour.length === 4,
    monotony,
    strain,
  }
}

/**
 * Ob die laufende Woche deutlich über dem eigenen Niveau liegt — für die
 * Regel `load_spike_review`. Die Schwelle ist eine Festlegung dieser App
 * (vorläufig, siehe formulaRegistry), kein Grenzwert aus der Literatur.
 */
export const LOAD_SPIKE_PCT = 30

export function loadSpike(summary: LoadSummary): { spike: boolean; pct: number | null; atLeast: boolean } {
  const none = { spike: false, pct: null, atLeast: false }
  const typical = summary.typicalWeek
  if (typical == null || typical <= 0) return none
  if (summary.week != null) {
    const pct = ((summary.week - typical) / typical) * 100
    return { spike: pct > LOAD_SPIKE_PCT, pct: Math.round(pct), atLeast: false }
  }
  // Lücken in der laufenden Woche: sicher ist der Sprung nur, wenn die eingetragenen
  // Tage allein schon darüber liegen und der Bezug vollständig ist. Nie eine Entwarnung.
  const pct = ((summary.knownWeek - typical) / typical) * 100
  return summary.beforeComplete && pct > LOAD_SPIKE_PCT ? { spike: true, pct: Math.floor(pct), atLeast: true } : none
}
