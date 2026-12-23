import { buildMetric, type DerivedMetric } from '@/domain/metricContract'
import { ADULT_AGE } from './consent'
import { coreFoodByKey, type Per100 } from '@/data/foods'
import { localDay, rollingMean, shiftDay, toDay, window as diaryWindow } from '@/domain/diary'
import type { StoredDiaryEntry, StoredMeal, StoredMealItem } from '@/lib/store/localStore'

/**
 * Ernährung rechnen — Schicht S4 aus docs/ausbau.md.
 *
 * DIE EINE REGEL, DIE ALLES HIER PRÄGT (docs/ausbau.md, Abschnitt 4): Die
 * App rechnet REFERENZWERTE nach benannter Formel mit benannter Quelle und
 * benanntem Fehler — und stellt daneben, was gegessen wurde. Sie sagt nie
 * «iss 3.265 kcal». Sie sagt: «Die Formel schätzt 3.265. Du lagst bei
 * 2.398. Dein beobachteter Umsatz liegt bei 2.909.» Das ist dieselbe
 * Konstruktion wie ein Perzentil: ein Massstab, kein Befehl (§81).
 *
 * Formeln aus dem Coaching-System v4.0.0, geprüft gegen dessen Testbericht
 * (tests/nutrition.spec.ts):
 *
 *   Grundumsatz     Mifflin-St Jeor 1990: 10·kg + 6,25·cm − 5·Jahre + s
 *                   (s = +5 Männer, −161 Frauen). Schätzfehler etwa ±10 %.
 *                   Unter 18 Jahren keine Zahl (Festlegung von KYDON).
 *   Gesamtumsatz    Grundumsatz × PAL — der PAL ist eine Selbstauskunft.
 *   Beobachteter    Ø Zufuhr − (Δ Gewicht · 7.700 / 21 Tage): Fenster 28 Tage,
 *   Umsatz          Gewicht als 7-Tage-Mittel, erst ab 14 Datentagen; darunter
 *                   dominieren Wasser und Glykogen.
 *   Energie         KH·4 + Protein·4 + Fett·9
 *   Mikro-          Anteil der Lebensmittel mit hinterlegten Mikronährstoffen
 *   Abdeckung       — eine Aussage über die DATEN, nicht über die Ernährung.
 *
 * Auch der beobachtete Umsatz ist eine Schätzung (Selbstauskunft zum Essen,
 * 7.700 kcal/kg als Faustzahl), keine Messung.
 */

// 7700 kcal/kg: Faustzahl, für Sportler nicht geprüft; Festlegung von KYDON. Beim Abnehmen eher
// zu hoher, beim Zunehmen eher zu tiefer Umsatz.
export const KCAL_PER_KG_BODY_MASS = 7700
export const OBSERVED_MIN_DAYS = 14
export const OBSERVED_WINDOW_DAYS = 28
/**
 * Abstand der beiden 7-Tage-Gewichtsmittel (Mitte zu Mitte): erstes Mittel
 * über Tag 1–7, letztes über Tag 22–28 → 21 Tage. Über diese Spanne ist die
 * Gewichtsänderung entstanden; durch 28 zu teilen unterschätzte das
 * Energiedefizit um ein Viertel (R12.15, docs/r12/sportwissenschaft.md).
 */
export const OBSERVED_WEIGHT_SPAN_DAYS = OBSERVED_WINDOW_DAYS - 7

/** Die PAL-Stufen, wie v4 sie führt. Eine Selbstauskunft, keine Messung. */
// Fünf Stufen: übliche Rechnerkonvention ohne geprüfte Quelle, Festlegung von KYDON. Nicht nach unten erweitern.
export const PAL_LEVELS = [1.2, 1.375, 1.55, 1.725, 1.9] as const
export type Pal = (typeof PAL_LEVELS)[number]

export interface Macros {
  kcal: number
  protein: number
  fat: number
  carbs: number
  fiber: number
}

export const EMPTY_MACROS: Macros = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 }

/** Energie aus den Makros — v4 rechnet so, wo keine kcal-Angabe vorliegt. */
export function kcalFromMacros(m: Pick<Macros, 'protein' | 'fat' | 'carbs'>): number {
  return m.protein * 4 + m.carbs * 4 + m.fat * 9
}

/** Die Nährwerte einer Position: per100 des Lebensmittels, auf die Grammzahl. */
export function itemMacros(item: StoredMealItem): Macros {
  const f = item.grams / 100
  const p = item.per100
  return { kcal: p.kcal * f, protein: p.protein * f, fat: p.fat * f, carbs: p.carbs * f, fiber: p.fiber * f }
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce((s, m) => ({ kcal: s.kcal + m.kcal, protein: s.protein + m.protein, fat: s.fat + m.fat, carbs: s.carbs + m.carbs, fiber: s.fiber + m.fiber }), { ...EMPTY_MACROS })
}

export function mealMacros(meal: Pick<StoredMeal, 'items'>): Macros {
  return sumMacros(meal.items.map(itemMacros))
}

export function dayMacros(meals: StoredMeal[], day: string): Macros {
  return sumMacros(meals.filter((m) => m.day === day).map(mealMacros))
}

/** Anteil der Positionen mit hinterlegten Mikronährstoffen — Kern-Einträge, die welche tragen. */
export function microCoverage(meals: StoredMeal[], day: string): { covered: number; total: number } {
  const items = meals.filter((m) => m.day === day).flatMap((m) => m.items)
  const covered = items.filter((i) => i.source === 'core' && i.foodKey != null && coreFoodByKey(i.foodKey)?.micro != null).length
  return { covered, total: items.length }
}

/**
 * Grundumsatz nach Mifflin-St Jeor 1990. Null, wenn eine Grösse fehlt — kein
 * geratener Körper.
 *
 * Kein fester Fehlerwert: bei Sportlern rund die Hälfte innerhalb ±10 %
 * (O'Neill 2023, doi 10.1007/s40279-023-01896-z, Table 3, CC BY 4.0).
 */
export function bmrMifflin(input: { weightKg: number | null; heightCm: number | null; ageYears: number | null; sex: 'male' | 'female' | 'other' | null }): number | null {
  const { weightKg, heightCm, ageYears, sex } = input
  if (weightKg == null || heightCm == null || ageYears == null) return null
  // Für 'other' gibt es keine belegte Konstante. Lieber keine Zahl als eine erfundene.
  if (sex !== 'male' && sex !== 'female') return null
  // Unter ADULT_AGE keine Zahl: Festlegung von KYDON. Mifflin wurde an 19- bis 78-Jährigen aufgestellt.
  if (ageYears < ADULT_AGE) return null
  return 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === 'male' ? 5 : -161)
}

export function tdeeFromBmr(bmr: number | null, pal: number): number | null {
  return bmr == null ? null : Math.round(bmr * pal)
}

export interface MeanIntake {
  /** Mittlere Zufuhr in kcal; `null` ohne belegten Tag. */
  mean: number | null
  /** Belegte Tage: Tage mit mehr als 0 kcal. */
  days: number
}

/** Mittlere Zufuhr über `windowDays` Tage bis `endDay`. Ein Tag ohne Energie (nichts oder nur Wasser erfasst) ist kein belegter Tag. */
export function meanIntake(meals: StoredMeal[], endDay: string, windowDays: number): MeanIntake {
  const intakes = diaryWindow([], endDay, windowDays).map((w) => dayMacros(meals, w.day).kcal).filter((k) => k > 0)
  return { mean: intakes.length > 0 ? intakes.reduce((a, b) => a + b, 0) / intakes.length : null, days: intakes.length }
}

export const EA_INTAKE_WINDOW_DAYS = 7
/** Mindestens die Hälfte des Fensters, wie beim beobachteten Umsatz (14 von 28 Tagen). Festlegung von KYDON, ohne Quelle. */
export const EA_INTAKE_MIN_DAYS = 4

/** Zufuhr für die Energieverfügbarkeit: die letzten 7 abgeschlossenen Tage. Der laufende Tag fehlt, weil er noch nicht fertig erfasst ist. */
export function intakeForEnergyAvailability(meals: StoredMeal[], today: string): MeanIntake & { enough: boolean } {
  const intake = meanIntake(meals, shiftDay(today, -1), EA_INTAKE_WINDOW_DAYS)
  const enough = intake.days >= EA_INTAKE_MIN_DAYS
  return { mean: enough ? intake.mean : null, days: intake.days, enough }
}

/**
 * Beobachteter Umsatz über die letzten 28 Tage: mittlere Zufuhr an Tagen mit
 * Mahlzeiten, korrigiert um die Gewichtsänderung (7-Tage-Mittel am Ende
 * gegen 7-Tage-Mittel am Anfang, weil Tagesgewichte schwanken).
 *
 * Null unter 14 Tagen mit Zufuhr ODER ohne Gewicht an beiden Enden. Ein
 * Umsatz aus einer Woche wäre eine Wasserbilanz, kein Umsatz.
 */
export function observedTdee(meals: StoredMeal[], diary: StoredDiaryEntry[], endDay = localDay()): { tdee: number; intakeMean: number; weightDelta: number; days: number } | null {
  const days = diaryWindow([], endDay, OBSERVED_WINDOW_DAYS).map((w) => w.day)
  const { mean: intakeMean, days: intakeDays } = meanIntake(meals, endDay, OBSERVED_WINDOW_DAYS)
  if (intakeMean == null || intakeDays < OBSERVED_MIN_DAYS) return null
  const endW = rollingMean(diary, 'weightKg', endDay, 7)
  const startW = rollingMean(diary, 'weightKg', days[6], 7)
  if (endW.mean == null || startW.mean == null || endW.n < 2 || startW.n < 2) return null
  const weightDelta = endW.mean - startW.mean
  const tdee = observedTdeeFormula(intakeMean, weightDelta, OBSERVED_WEIGHT_SPAN_DAYS)
  return { tdee, intakeMean, weightDelta, days: intakeDays }
}

/** Reine Formelvariante für Prüffälle und für die Anzeige der Herleitung. */
export function observedTdeeFormula(intakeMean: number, weightDeltaKg: number, days: number): number {
  return Math.round(intakeMean - (weightDeltaKg * KCAL_PER_KG_BODY_MASS) / days)
}

/** Eine Position aus einem Kern-Lebensmittel bauen. */
export function itemFromCore(foodKey: string, grams: number, id: string): StoredMealItem | null {
  const f = coreFoodByKey(foodKey)
  if (!f) return null
  return { id, foodKey, name: f.name, source: 'core', grams, per100: strip(f.per100), barcode: null }
}

function strip(p: Per100): StoredMealItem['per100'] {
  return { kcal: p.kcal, protein: p.protein, fat: p.fat, carbs: p.carbs, fiber: p.fiber }
}

/**
 * Der beobachtete Umsatz nach dem Metric Contract: als Schätzung markiert,
 * mit Stichprobe (Tage mit Zufuhr) und Vollständigkeit über 28 Tage.
 */

export function observedTdeeMetric(meals: StoredMeal[], diary: StoredDiaryEntry[], today: string): DerivedMetric<number> & { weightDelta: number | null } {
  const o = observedTdee(meals, diary, today)
  const metric = buildMetric(
    {
      key: 'observed_tdee',
      algorithm: 'observed_tdee_energy_balance',
      // 1.1.0 (R12.15): Gewichtsänderung über 21 statt 28 Tage verteilt.
      algorithmVersion: '1.1.0',
      unit: 'kcal',
      minSample: OBSERVED_MIN_DAYS,
      targetSample: 24,
      estimate: true,
    },
    {
      value: o?.tdee ?? null,
      sampleSize: o?.days ?? 0,
      period: { from: toDay(new Date(Date.parse(`${today}T00:00:00Z`) - (OBSERVED_WINDOW_DAYS - 1) * 86_400_000)), to: today },
      completeness: o ? o.days / OBSERVED_WINDOW_DAYS : undefined,
      warnings: ['self_report'],
    },
  )
  return { ...metric, weightDelta: o?.weightDelta ?? null }
}
