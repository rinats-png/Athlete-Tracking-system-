import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChangePill } from '@/components/charts/ChangePill'
import { Panel } from '@/components/ui/Panel'
import { heldChange } from '@/domain/change'
import { gapKey } from '@/domain/gapKey'
import type { PersonalProgress } from '@/domain/personalProgress'
import type { RatingContext } from '@/domain/referenceSelection'
import { BenchmarkRow } from '@/features/shared/BenchmarkRow'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { heldText } from '@/features/shared/situationText'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate, formatMeasurement } from '@/lib/format'
import { formatChange, formatDifference, formatFine, formatLimit, isFineDistance } from '@/lib/resultView'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredResult } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'
import type { TestDefinition } from '@/data/testCatalog'

/**
 * Persönliche Leistungsentwicklung im gewählten Zeitraum. Gerechnet und
 * geurteilt wird in `domain/personalProgress.ts`; hier steht nur, was die
 * Zahlen heissen. Grün nur über dem Messfehler (Regel 7).
 */
export function ProgressPanel({ progress, test, coloured, context, latest, children }: {
  progress: PersonalProgress
  /** Der Test in der Fassung der gezeigten Messungen. */
  test: TestDefinition
  /** Farbe nur, wenn auch die jüngste Messung ein Urteil trägt. */
  coloured: boolean
  context: RatingContext
  /** Der letzte Wert im Zeitraum ist auch der jüngste überhaupt. */
  latest: boolean
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const units = data.profile.unitSystem
  const { baseline, current, best, bestEver, change: judged, rate, rating, next } = progress
  if (!baseline || !current) return null

  const slug = test.slug
  const fmt = (r: StoredResult) => {
    const m = formatMeasurement(r.score as number, test.primaryUnit, locale, units, isFineDistance(slug))
    return `${m.value}${m.unit ? ` ${m.unit}` : ''}`
  }
  const near = current.score as number
  // Ein Betrag, der gerundet null ergäbe, obwohl er es nicht ist, bekommt mehr Stellen.
  const unlessZero = (text: string, v: number, signed: boolean) => (/[1-9]/.test(text) ? text : (formatFine(slug, v, locale, { near, signed, units }) ?? text))
  const difference = judged ? unlessZero(formatDifference(slug, judged.difference, locale, { near: baseline.score as number, units }), judged.difference, true) : null
  const change = !judged ? null : judged.changePercent != null ? formatChange(slug, judged, locale, { units }) : difference
  const verdict = judged && ({ better: 'improved', worse: 'declined', within_noise: 'withinNoise', unknown_error: 'noVerdict' } as const)[judged.verdict]
  const tone = coloured && verdict === 'improved' ? 'text-delta-up' : coloured && verdict === 'declined' ? 'text-delta-down' : ''
  const held = judged ? heldChange(data.results, current) : null
  const limit = !judged || judged.detectable == null ? null
    : judged.changePercent != null && judged.detectablePercent != null ? formatLimit(slug, judged, locale, units)
    : unlessZero(formatLimit(slug, judged, locale, units), judged.detectable, false)
  // Reichen auch drei Nachkommastellen nicht, stehen Tempo und Grenze über die ganze gemessene Spanne.
  const tooSmall = (v: number | null) => v != null && Math.abs(v) > 1e-9 && formatFine(slug, v, locale, { near, units }) == null
  const spanned = rate != null && (tooSmall(rate.amount) || tooSmall(rate.limit))
  // Gerundet auf null trägt das Tempo kein Vorzeichen.
  const pace = (v: number, signed: boolean) =>
    formatFine(slug, spanned ? (v * rate!.spanDays) / rate!.perDays : v, locale, { near, signed, units }) ?? formatDifference(slug, 0, locale, { near, units })
  // Das Tempo sagt nur, wohin die Zahl geht; «besser/schlechter» urteilt allein `change.ts`.
  const rateState = rate && (rate.direction === 'better' || rate.direction === 'worse' ? (rate.amount > 0 ? 'up' : 'down') : rate.direction)
  const comparison = rating?.comparison ?? null
  const currentLabel = t(latest ? 'progress.current' : 'progress.latestInPeriod')

  return (
    <Panel className="p-[18px]" data-testid="progress-panel">
      <h2 className="text-[14px] text-ink-secondary">{t('progress.title')}</h2>
      <p className={cn('readout mt-0.5 text-[34px] leading-none font-semibold tracking-[-0.02em] break-words text-ink', tone)}>
        {(change ?? fmt(current)).replace(/\u00a0/g, ' ')}
      </p>
      <p className="mt-1 text-[13px] text-ink-muted">{change ? t('change.firstToLast') : currentLabel}</p>
      {judged && <p className="mt-1"><ChangePill slug={slug} diff={judged.difference} near={baseline.score as number} locale={locale} units={units} reference={t('result.refFirst')} /></p>}
      {held && <p className="mt-1 text-[13px] text-ink-secondary" data-testid="history-held">{heldText(slug, held, t, locale)}</p>}
      <DirectionNote slug={slug} />

      {/* Zwei bis drei Spalten; passt eine Zahl bei grosser Schrift nicht daneben, rutscht sie in die nächste Zeile. */}
      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-3 border-t border-line pt-3 text-[13px] [&>div]:min-w-min [&>div]:flex-1 [&>div]:basis-[calc(50%-0.5rem)] sm:[&>div]:basis-[calc(33.3%-0.75rem)]">
        <div data-testid="progress-baseline">
          <dt className="label-tag">{t('development.option.baseline')}</dt>
          <dd className="readout mt-0.5">{fmt(baseline)}</dd>
          <dd className="text-[12px] text-ink-muted">{formatDate(baseline.performedAt, locale)}</dd>
        </div>
        <div data-testid="progress-current">
          <dt className="label-tag">{currentLabel}</dt>
          <dd className="readout mt-0.5">{fmt(current)}</dd>
          <dd className="text-[12px] text-ink-muted">{formatDate(current.performedAt, locale)}</dd>
        </div>
        {best && (
          <div data-testid="progress-best">
            <dt className="label-tag">{t('progress.best')}</dt>
            <dd className="readout mt-0.5">{fmt(best)}</dd>
            <dd className="text-[12px] text-ink-muted">{best === current ? t('progress.bestIsLast') : formatDate(best.performedAt, locale)}</dd>
            {bestEver && <dd className="text-[12px] text-ink-muted" data-testid="progress-best-ever">{t('progress.bestEver', { value: fmt(bestEver), date: formatDate(bestEver.performedAt, locale) })}</dd>}
          </div>
        )}
        <div data-testid="progress-change">
          <dt className="label-tag">{t('historyHome.change')}</dt>
          <dd className="readout mt-0.5">{difference ?? '—'}</dd>
          {judged?.changePercent != null && <dd className="readout text-[12px] text-ink-muted">{change}</dd>}
        </div>
        <div data-testid="progress-count">
          <dt className="label-tag">{t('progress.count')}</dt>
          <dd className="readout mt-0.5">{progress.shown.length}</dd>
          <dd className="text-[12px] text-ink-muted">{t('progress.days', { count: progress.days })}</dd>
        </div>
        <div className="max-sm:basis-full!">
          <dt className="label-tag">{t('historyHome.development')}</dt>
          <dd className={cn('mt-0.5 font-semibold', tone)} data-testid="history-verdict" data-verdict={verdict ?? 'insufficient'}>
            {verdict ? t(`historyHome.${verdict}`) : progress.undefinedMeasure ? t('historyHome.noVerdict') : t('historyHome.insufficient')}
          </dd>
          {progress.undefinedMeasure && <dd className="text-[12px] text-ink-muted">{t('evaluation.gap.undefined_measure')}</dd>}
          {judged && (
            <dd className="text-[12px] text-ink-muted" data-testid="history-error">
              {limit == null
                ? t(judged.reason === 'too_few' ? 'historyHome.errorUnknown' : 'historyHome.noBasis')
                : t(judged.basis === 'published' ? 'development.limit.published' : 'historyHome.errorBasis', { limit })}
              {(verdict === 'improved' || verdict === 'declined') && ` ${t('development.noCause')}`}
            </dd>
          )}
        </div>
      </dl>

      <dl className="mt-3 space-y-3 border-t border-line pt-3 text-[13px] [overflow-wrap:anywhere]">
        {!progress.undefinedMeasure && (
          <div data-testid="progress-rate" data-direction={rate?.direction ?? 'none'}>
            <dt className="label-tag">{t('progress.rate')}</dt>
            {rate ? (
              <>
                <dd className="readout mt-0.5">{t(spanned ? 'progress.perSpan' : `progress.per${rate.perDays}`, { amount: pace(rate.amount, true), days: rate.spanDays })}</dd>
                <dd className="text-[12px] leading-relaxed text-ink-muted">
                  {t(`progress.rateState.${rateState}`, { limit: rate.limit == null ? '' : pace(rate.limit, false) })} {t('progress.rateNote', { count: rate.points })}
                </dd>
              </>
            ) : (
              <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">{t('progress.rateNone')}</dd>
            )}
          </div>
        )}
        <div data-testid="progress-reference" data-rated={comparison ? 'yes' : 'no'}>
          <dt className="label-tag">{t('development.option.reference')}</dt>
          {comparison ? (
            <dd><ul className="-mx-4"><BenchmarkRow comparison={comparison} rated={{ result: current, context }} /></ul></dd>
          ) : (
            <dd className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">{t(gapKey(slug, rating?.gap ?? 'no_reference'))}</dd>
          )}
        </div>
        {next && (
          <div data-testid="progress-next" data-basis={next.basis}>
            <dt className="label-tag">{t('progress.next')}</dt>
            <dd className="mt-0.5">{next.overdueDays >= 0 ? t('retest.due', { date: formatDate(next.dueOn, locale) }) : <span className="readout">{formatDate(next.dueOn, locale)}</span>}</dd>
            <dd className="text-[12px] leading-relaxed text-ink-muted">{t(`progress.basis.${next.basis}`, { count: next.intervalDays })}</dd>
            {next.suggestion != null && <dd className="text-[12px] leading-relaxed text-ink-muted" data-testid="progress-suggestion">{t('reminders.suggest', { days: next.suggestion })}</dd>}
          </div>
        )}
      </dl>
      <p className="mt-3 border-t border-line pt-2 text-[12px] leading-relaxed text-ink-muted">{t('progress.noAdvice')}</p>
      {children}
    </Panel>
  )
}
