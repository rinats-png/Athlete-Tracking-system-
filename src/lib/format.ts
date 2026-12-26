import { ageAt } from '@/domain/age'
import type { AppLocale } from '@/types/domain'

export const KG_PER_LB = 0.45359237
const M_PER_MILE = 1609.344
export const M_PER_FOOT = 0.3048

/** So viele Nachkommastellen, wie der Wert hat, höchstens zwei. */
export function decimals(value: number): number {
  const hundredths = Math.round(Math.abs(value) * 100)
  return hundredths % 100 === 0 ? 0 : hundredths % 10 === 0 ? 1 : 2
}

export type UnitSystem = 'metric' | 'imperial'

/**
 * Formatierer sind teuer im Anlegen und eine Liste über 250 Personen braucht
 * hunderte davon je Neuzeichnen. Der Zeitversatz steht im Schlüssel, weil ein
 * Formatierer die Zeitzone beim Anlegen festhält.
 */
const DATE_FORMATS = new Map<string, Intl.DateTimeFormat>()
function dayFormat(locale: AppLocale, utc = false): Intl.DateTimeFormat {
  const key = `${locale}|${utc ? 'UTC' : new Date().getTimezoneOffset()}`
  let format = DATE_FORMATS.get(key)
  if (!format) DATE_FORMATS.set(key, (format = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric', timeZone: utc ? 'UTC' : undefined })))
  return format
}

/** mm:ss bzw. h:mm:ss — für Testzeiten und Pace. */
export function formatDuration(seconds_: number, withTenths = false): string {
  if (!Number.isFinite(seconds_) || seconds_ < 0) return '—'
  // Zuerst runden, dann zerlegen: sonst stünde für 119,7 s «1:60».
  const totalSeconds = withTenths ? Math.round(seconds_ * 10) / 10 : Math.round(seconds_)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const secondsText = withTenths
    ? seconds.toFixed(1).padStart(4, '0')
    : String(seconds).padStart(2, '0')

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${secondsText}`
    : `${minutes}:${secondsText}`
}

export function formatNumber(
  value: number | null | undefined,
  locale: AppLocale,
  fractionDigits = 1,
): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

/** Eingabewert (Gewicht, Wiederholungen) im Format der Sprache: höchstens
 * zwei Nachkommastellen, keine angehängten Nullen (102,5 · 42,5 · 100). */
export function formatAmount(value: number | null | undefined, locale: AppLocale): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)
}

/** Zahl für ein Eingabefeld: Dezimalzeichen der Sprache, ohne
 * Tausendertrennung (die ließe sich nicht zurücktippen), höchstens zwei
 * Nachkommastellen. Leer, wenn kein Wert da ist. */
export function formatInputNumber(value: number | null | undefined, locale: AppLocale): string {
  if (value == null || !Number.isFinite(value)) return ''
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false }).format(value)
}

/** Zustand einer getippten Zahl: leer, gültig, angefangen («92,» · «-») oder ungültig. */
export type InputNumberState = 'empty' | 'ok' | 'partial' | 'invalid'

/** Dezimalzeichen einer Sprache («,» auf Deutsch, «.» auf Englisch). */
export function decimalSeparator(locale: AppLocale): ',' | '.' {
  return new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value === '.' ? '.' : ','
}

/**
 * Getippte Zahl lesen, ohne still umzudeuten. «92,5» und «92.5» gelten beide,
 * «92,» ist angefangen (92). Ungültig statt geraten:
 * - Leerzeichen in der Zahl («92 5» — nie 925),
 * - zwei Trennzeichen («1.234,5», «9.2.5»),
 * - fremde Zeichen («92;5», «92 kg»),
 * - mit Sprache: das fremde Trennzeichen vor genau drei Ziffern («1.234» auf
 *   Deutsch, «1,234» auf Englisch) — das kann Tausendertrennung sein.
 * - `whole` (Feld ohne Nachkommastellen, etwa Schritte): dort in jeder Sprache
 *   und mit beiden Zeichen, sonst würden aus «10,000» Schritten 10.
 */
export function readInputNumber(raw: string, locale?: AppLocale, whole = false): { value: number | null; state: InputNumberState } {
  const text = raw.trim()
  if (text === '') return { value: null, state: 'empty' }
  if (/^[-+]?[.,]?$/.test(text)) return { value: null, state: 'partial' }
  const m = /^([-+]?)(\d*)([.,]?)(\d*)$/.exec(text)
  if (!m || (m[2] === '' && m[4] === '')) return { value: null, state: 'invalid' }
  const [, sign, int, sep, frac] = m
  if (sep && (whole || (locale && sep !== decimalSeparator(locale))) && /^[1-9]\d{0,2}$/.test(int) && /^\d{3}$/.test(frac)) {
    return { value: null, state: 'invalid' }
  }
  const value = Number(`${sign}${int || '0'}.${frac || '0'}`)
  if (!Number.isFinite(value)) return { value: null, state: 'invalid' }
  return { value, state: sep && frac === '' ? 'partial' : 'ok' }
}

/** Getippte Zahl als Wert; `null` für leer, unvollständig ohne Zahl oder ungültig (siehe `readInputNumber`). */
export function parseInputNumber(raw: string, locale?: AppLocale): number | null {
  return readInputNumber(raw, locale).value
}

/** Schritt für Pfeiltasten: Wert ± Schritt, auf die Stellen des Schritts gerundet, in den Grenzen. */
export function stepInputNumber(value: number | null, dir: 1 | -1, step = 1, min?: number, max?: number): number {
  const digits = (String(step).split('.')[1] ?? '').length
  let next = Number(((value ?? min ?? 0) + dir * step).toFixed(digits))
  if (min != null && next < min) next = min
  if (max != null && next > max) next = max
  return next
}

/**
 * Zahl mit Vorzeichen im Format der Sprache (R12.19c): «+» über 0, das
 * Minus der Sprache unter 0, ohne Vorzeichen bei 0 — auch wenn erst die
 * Rundung 0 ergibt (vorher «-0,0 %», wenn das «+» von Hand vor formatNumber stand).
 */
export function formatSigned(value: number | null | undefined, locale: AppLocale, fractionDigits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
    signDisplay: 'exceptZero',
  }).format(value)
}

export function formatDate(iso: string | null | undefined, locale: AppLocale): string {
  if (!iso) return '—'
  return dayFormat(locale, CALENDAR_DAY.test(iso)).format(new Date(iso))
}

/**
 * Eine Tagesangabe («2026-01-15», auch als 12 Uhr UTC geschrieben) bezeichnet den Tag
 * selbst, keinen Zeitpunkt: in Ortszeit stünde ab UTC+12 der Folgetag da.
 */
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}(T12:00(:00(\.000)?)?Z)?$/

/** Referenzstand; tragen zwei verschiedene Stände denselben Tag, steht die Uhrzeit dabei. */
export function formatVersion(version: string | null | undefined, other: string, locale: AppLocale): string {
  const day = formatDate(version, locale)
  if (!version || version === other || version.slice(0, 10) !== other.slice(0, 10) || !version.includes('T')) return day
  return `${day}, ${new Date(version).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`
}

/** "vor 3 Monaten" — im Diagnostikkontext die wichtigere Zeitangabe. */
export function formatRelativeMonths(iso: string | null | undefined, locale: AppLocale): string {
  if (!iso) return '—'
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (days < 31) return rtf.format(-days, 'day')
  if (days < 365) return rtf.format(-Math.round(days / 30), 'month')
  return rtf.format(-Math.round(days / 365), 'year')
}

/**
 * Anzeigewert eines Testergebnisses. Gespeichert wird immer metrisch; hier
 * entsteht die Einheit, die der Nutzer eingestellt hat.
 */
export function formatMeasurement(
  value: number,
  unit: string,
  locale: AppLocale,
  units: UnitSystem = 'metric',
  /** Weite, die auf Zentimeter erfasst wird (Sprung, Wurf): im Zollsystem ab 10 m in Fuss statt in Meilen. */
  fine = false,
): { value: string; unit: string } {
  switch (unit) {
    case 's':
      // Kurze Zeiten sind Sekunden im Format der Sprache, mit Hundertsteln,
      // wo welche gemessen sind: beim Sprint entscheiden sie («1,95 s»).
      // Auch eine Differenz (schnellere Zeit: negativ) steht mit Vorzeichen da.
      if (Math.abs(value) < 60) {
        const rounded = Math.round(value * 100) / 100
        return { value: formatNumber(rounded, locale, Number.isInteger(Math.round(rounded * 100) / 10) ? 1 : 2), unit: 's' }
      }
      {
        // Gemessene Hundertstel bleiben auch über einer Minute («1:07,43»).
        // Nur was auf Hundertstel gemessen ist: Gerechnetes (Achsenmarken, Mittel) bekommt keine.
        const exact = Math.abs(value) * 100
        const hundredths = Math.abs(exact - Math.round(exact)) < 1e-6 ? Math.round(exact) : 0
        const fraction = hundredths % 100
        const whole = formatDuration(fraction ? (hundredths - fraction) / 100 : Math.abs(value))
        const separator = formatNumber(0.5, locale, 1).charAt(1)
        return { value: `${value < 0 ? '-' : ''}${whole}${fraction ? `${separator}${String(fraction).padStart(2, '0')}` : ''}`, unit: '' }
      }
    case 'kg':
      return units === 'imperial'
        ? { value: formatNumber(value / KG_PER_LB, locale, 1), unit: 'lb' }
        : { value: formatNumber(value, locale, 1), unit: 'kg' }
    case 'm':
      // Sprungweiten unter 10 m liest man in Zentimetern, Laufdistanzen nicht.
      if (value < 10) {
        return units === 'imperial'
          ? { value: formatNumber(value * 39.3701, locale, 1), unit: 'in' }
          : { value: formatNumber(value * 100, locale, 0), unit: 'cm' }
      }
      // 12,45 m sind nicht 12 m: Nachkommastellen, wo eine Weite sie hat.
      if (units === 'metric') return { value: formatNumber(value, locale, value < 100 ? decimals(value) : 0), unit: 'm' }
      return fine
        ? { value: formatNumber(value / M_PER_FOOT, locale, decimals(value / M_PER_FOOT)), unit: 'ft' }
        : { value: formatNumber(value / M_PER_MILE, locale, 2), unit: 'mi' }
    case 'W':
      // Watt ist eine SI-Einheit und wird nicht umgerechnet — «Pferdestärken
      // pro Ruderschlag» braucht niemand.
      return { value: formatNumber(value, locale, 0), unit: 'W' }

    case 'kcal':
      return { value: formatNumber(value, locale, 0), unit: 'kcal' }

    case 'km':
      return units === 'imperial'
        ? { value: formatNumber(value / 1.609344, locale, 2), unit: 'mi' }
        : { value: formatNumber(value, locale, 2), unit: 'km' }

    case 'cm':
      // Körpermasse: im imperialen System in Zoll, nicht in Fuss —
      // Sprunghöhen in Fuss anzugeben wäre unbrauchbar grob.
      return units === 'imperial'
        ? { value: formatNumber(value / 2.54, locale, 1), unit: 'in' }
        : // Gemessen wird auf halbe und Zehntelzentimeter: 42,5 cm sind nicht 43 cm.
          { value: formatNumber(value, locale, Number.isInteger(Math.round(value * 10) / 10) ? 0 : 1), unit: 'cm' }

    case 'W/kg':
    case 'Index':
      // Eine Stelle auch ab 10: «29 W/kg» neben «29,46» im selben Ergebnis widerspricht sich.
      return { value: formatNumber(value, locale, value < 10 ? 2 : 1), unit }

    default:
      // Gemessene Nachkommastellen bleiben, sonst stünde oben «12» und darunter «12,26».
      return { value: value < 10 ? formatNumber(value, locale, 2) : formatAmount(value, locale), unit }
  }
}

/** Umrechnung für eine Achse: dieselbe Einheit, die {@link formatMeasurement} für den Wert wählt. */
export function chartScale(unit: string, units: UnitSystem, near: number, fine = false): { factor: number; unit: string } {
  const imperial = units === 'imperial'
  if (unit === 'kg' && imperial) return { factor: 1 / KG_PER_LB, unit: 'lb' }
  if (unit === 'cm' && imperial) return { factor: 1 / 2.54, unit: 'in' }
  if (unit === 'km' && imperial) return { factor: 1 / 1.609344, unit: 'mi' }
  if (unit === 'm' && near < 10) return imperial ? { factor: 39.3701, unit: 'in' } : { factor: 100, unit: 'cm' }
  if (unit === 'm' && imperial) return fine ? { factor: 1 / M_PER_FOOT, unit: 'ft' } : { factor: 1 / M_PER_MILE, unit: 'mi' }
  return { factor: 1, unit }
}

/**
 * Zusammengesetzte Einheiten (W/kg, kcal/min, ml/kg/min).
 *
 * Sie werden NICHT umgerechnet, auch nicht im imperialen System. Eine
 * Angabe wie «ml/lb/min» gibt es in der Sportwissenschaft nicht, und eine
 * erfundene Umrechnung wäre schlechter lesbar als die etablierte Einheit.
 */
export const NON_CONVERTED_UNITS = [
  'ml/kg/min',
  'W/kg',
  'kcal/min',
  'Sinclair',
  '/min',
  '× KG',
] as const

/** Alter heute (oder zu `asOf`). Zu einer Messung gehört `ageAt` mit dem Messdatum. */
export function ageFromBirthDate(birthDate: string | null, asOf: Date = new Date()): number | null {
  return ageAt(birthDate, asOf)
}
