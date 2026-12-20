/**
 * Texte der Hinweise (R12.8): Schlüssel aus dem Katalog, «vermutlich»-
 * Fassung bei knapp über dem Messfehler, Körperteile und Kriterien aus den
 * Texten des Kamerazählers. Zahlen nur in der Zusammenfassung (Detailzeile).
 */
import type { TFunction } from 'i18next'
import type { AppLocale } from '@/i18n/locales'
import type { LossLine, PlannedHint } from '@/domain/feedback'
import { formatDate, formatNumber } from '@/lib/format'

type HintLike = Pick<PlannedHint, 'id' | 'textKey' | 'uncertain' | 'kind' | 'params'>

export const unitSymbol = (unit: 'deg' | 'percent'): string => (unit === 'deg' ? '°' : '%')

/** Zahl mit Vorzeichen (−/+) im Format der Sprache. */
export function signed(v: number, locale: AppLocale, digits = 0): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: 'exceptZero' }).format(v)
}

/** Text der Tempoverlust-Zeile (`lossLine`): im Zähler und in der Zusammenfassung. */
export function lossLineText(line: LossLine, t: TFunction, locale: AppLocale): string {
  const n = (v: number) => formatNumber(v, locale, 0)
  if (line.key === 'lossNone' || line.key === 'lossUnknown') return t(`workout.camera.${line.key}`)
  if (line.key === 'lossNoise') return t('workout.camera.lossNoise', { band: n(line.band) })
  return t(`workout.camera.${line.key}`, { percent: n(line.percent), band: n(line.band) })
}

export function hintText(t: TFunction, h: HintLike, locale: AppLocale): string {
  const key = h.kind === 'observation' && h.uncertain ? `${h.textKey}Uncertain` : h.textKey
  const p = h.params
  return t(key, {
    parts: (p.parts ?? []).map((x) => t(`workout.camera.part.${x}`)).join(', '),
    criterion: p.criterion ? t(`workout.camera.criterion.${p.criterion}`) : '',
    count: p.n ?? 0,
    date: p.date ? formatDate(p.date, locale) : '',
  })
}

/** Messwerte zu einem Hinweis (Zusammenfassung); null, wo es keine gibt. */
export function hintDetail(t: TFunction, h: HintLike, unit: 'deg' | 'percent', locale: AppLocale): string | null {
  const p = h.params
  if ((h.id === 'obs.romReduced' || h.id === 'obs.romIncreased') && p.delta != null && p.u != null && p.feature == null) {
    return t('feedback.detail.rom', { delta: signed(p.delta, locale, Number.isInteger(p.delta) ? 0 : 1), u: formatNumber(p.u, locale, Number.isInteger(p.u) ? 0 : 1), unit: unitSymbol(unit) })
  }
  if (h.id === 'obs.tempoSlower' && p.percent != null && p.band != null) return t('feedback.detail.tempo', { percent: formatNumber(p.percent, locale, 0), band: formatNumber(p.band, locale, 0) })
  if (h.id.endsWith('ThanBefore') && p.percent != null && p.band != null) return t('feedback.detail.history', { percent: signed(p.percent, locale, 1), band: formatNumber(p.band, locale, 1) })
  return null
}
