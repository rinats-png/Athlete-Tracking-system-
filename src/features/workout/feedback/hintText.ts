/**
 * Texte der Hinweise (R12.8): Schlüssel aus dem Katalog, «vermutlich»-
 * Fassung bei knapp über dem Messfehler, Körperteile und Kriterien aus den
 * Texten des Kamerazählers. Zahlen nur in der Zusammenfassung (Detailzeile).
 */
import type { TFunction } from 'i18next'
import type { AppLocale } from '@/i18n/locales'
import type { LossLine, PlannedHint } from '@/domain/feedback'
import type { TempoAssessment } from '@/domain/repTempo'
import type { CycleAssessment } from '@/domain/motionModels/types'
import type { ReferenceAttempt, ReferenceComparison } from '@/domain/referenceReps'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'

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

/**
 * Tempozeile (R12.19c, `assessTempo`): Aussage und Messwerte, im Zähler und
 * in der Zusammenfassung. Die Zahlen sind genau die gerundeten Werte, an
 * denen die Aussage entschieden wurde (Vorzeichen über `signed`).
 */
export function tempoLineText(a: TempoAssessment, t: TFunction, locale: AppLocale, unit: 'deg' | 'percent'): { text: string; detail: string | null } {
  const text = t(`workout.camera.pace.${a.verdict}`)
  if (a.verdict === 'none' || a.verdict === 'unknown') return { text, detail: null }
  if ((a.verdict === 'romReduced' || a.verdict === 'romIncreased') && a.rom) {
    const d1 = (v: number) => (Number.isInteger(v) ? 0 : 1)
    return { text, detail: t('workout.camera.pace.detailRom', { delta: signed(a.rom.delta, locale, d1(a.rom.delta)), u: formatNumber(a.rom.u, locale, d1(a.rom.u)), unit: unitSymbol(unit) }) }
  }
  const c = a.changes[a.basis]
  if (!c) return { text, detail: null }
  return {
    text,
    detail: t(a.basis === 'concentricS' ? 'workout.camera.pace.detailCon' : 'workout.camera.pace.detailTotal', {
      value: formatNumber(c.value, locale, 2),
      ref: formatNumber(c.ref, locale, 2),
      delta: signed(c.deltaPct, locale, 0),
      u: formatNumber(c.uPct, locale, 0),
    }),
  }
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

/**
 * Grund eines nicht gezählten Zyklus (Bewegungsmodell, R12.2) — wie im Zähler angezeigt.
 * Teilwiederholung (R13.22-T, `partialRep`): Wert, Bezug und Schwelle stehen im Text;
 * ohne Sprache und Einheit (Aufrufe aus der Kalibrierung) in ganzen Zahlen ohne Einheit.
 */
export function cycleReasonText(a: CycleAssessment, t: TFunction, opt: { locale?: AppLocale; unit?: 'deg' | 'percent' } = {}): string {
  if (a.reason === 'partialRep' && a.partial) {
    const n = (v: number, d: number) => (opt.locale ? formatNumber(v, opt.locale, d) : String(Math.round(v * 10 ** d) / 10 ** d))
    const unit = opt.unit ? unitSymbol(opt.unit) : ''
    return t('motionModel.partial', { rom: n(a.partial.romDeg, 0), ref: n(a.partial.refDeg, 0), min: n(a.partial.minDeg, 1), unit })
  }
  return a.verdict === 'unassessable'
    ? t('motionModel.unassessable', { why: t(`motionModel.reason.${a.reason}`) })
    : t('motionModel.rejected', { feature: a.reason === 'sequence' ? t('motionModel.reason.sequence') : t(`motionModel.req.${a.reason}`) })
}

/** Grund einer Zusammenfassungszeile «nicht gezählt» (Schlüssel aus `SetSummary.notCounted.rejectedBy`). */
export function rejectedReasonText(reason: string, t: TFunction): string {
  if (reason === 'partialRep') return t('motionModel.reason.partialRep')
  return t('motionModel.rejected', { feature: reason === 'sequence' ? t('motionModel.reason.sequence') : t(`motionModel.req.${reason}`) })
}

/** Wert mit Einheit der Zählgröße (Grad oder Prozent); `signed`: mit Vorzeichen (+/−, 0 ohne). */
export function unitValue(v: number, unit: 'deg' | 'percent', t: TFunction, locale: AppLocale, signed = false): string {
  return t(`calib.ref.unit.${unit}`, { v: signed ? formatSigned(v, locale, 1) : formatNumber(v, locale, 1) })
}

/** Ein Versuch der Referenzaufnahme mit Grund (R12.19c). */
export function attemptText(a: ReferenceAttempt, t: TFunction, maxReps: number): string {
  if (a.ok) return t('calib.ref.attemptOk', { n: a.n })
  const reason = a.reason === 'notCounted' && a.assessment ? t('calib.ref.reason.notCounted', { why: cycleReasonText(a.assessment, t) }) : t(`calib.ref.reason.${a.reason}`, { max: maxReps })
  return t('calib.ref.attemptBad', { n: a.n, reason })
}

/** Live-Zeile im Zähler: letzte Wiederholung gegen die eigene Referenz (nur Umfang). */
export function referenceLineText(c: ReferenceComparison | null, t: TFunction, locale: AppLocale, unit: 'deg' | 'percent'): string | null {
  if (!c?.rom) return null
  const u = unitValue(c.rom.u, unit, t, locale)
  return c.rom.dir === 'within' ? t('workout.camera.ref.within', { u }) : t('workout.camera.ref.change', { delta: unitValue(c.rom.delta, unit, t, locale, true), u })
}

/** Zeilen der Zusammenfassung: Satz gegen die eigene Referenz (Umfang, Dauer). */
export function referenceSummaryLines(c: ReferenceComparison | null, t: TFunction, locale: AppLocale, unit: 'deg' | 'percent'): { id: 'rom' | 'tempo'; text: string }[] {
  if (!c) return []
  const out: { id: 'rom' | 'tempo'; text: string }[] = []
  if (c.rom) {
    const o = { value: unitValue(c.rom.value, unit, t, locale), ref: unitValue(c.rom.ref, unit, t, locale), u: unitValue(c.rom.u, unit, t, locale), delta: unitValue(c.rom.delta, unit, t, locale, true) }
    out.push({ id: 'rom', text: t(c.rom.dir === 'within' ? 'feedback.sum.ref.rom.within' : 'feedback.sum.ref.rom.change', o) })
  }
  if (c.tempo) {
    const o = { metric: t(`feedback.sum.ref.metric.${c.tempo.metric}`), value: formatNumber(c.tempo.value, locale, 2), ref: formatNumber(c.tempo.ref, locale, 2), u: formatNumber(c.tempo.uPct, locale, 0), delta: formatSigned(c.tempo.deltaPct, locale, 0) }
    out.push({ id: 'tempo', text: t(c.tempo.dir === 'within' ? 'feedback.sum.ref.tempo.within' : 'feedback.sum.ref.tempo.change', o) })
  }
  return out
}
