import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { StatTile } from '@/components/ui/StatTile'
import { EmptyState } from '@/components/ui/EmptyState'
import { KydonCurve } from '@/components/kydon/KydonFormen'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES } from '@/data/visuals'
import { MetricMeta } from '@/features/shared/MetricMeta'
import { useLocale } from '@/features/shared/useLocale'
import { Gate } from '@/features/billing/Gate'
import { useAppData } from '@/lib/store/AppDataProvider'
import { busyDays, loadGaps, localDay, restDays } from '@/domain/diary'
import { gapText, restList } from '@/features/shared/loadGapText'
import { LOAD_SPIKE_PCT, loadSpike, loadSummary, type LoadSummary } from '@/domain/load'
import type { DerivedMetric } from '@/domain/metricContract'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DurabilityPanel } from './DurabilityPanel'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'

/**
 * Belastung — Trainingslast und Ermüdungsresistenz (Master-Spezifikation D4, D6).
 *
 * Oben die Last aus dem Tagebuch (Session-RPE nach Foster): Summen über 7,
 * 28 und 90 Tage, zwölf Wochen als Balken, die Veränderung zur Vorwoche,
 * Monotonie und Strain. Darunter die Ermüdungsresistenz aus Tests.
 *
 * Alles beschreibend. Keine Ampel, kein «Sweet Spot», kein Verletzungsrisiko:
 * eine Wochenlast ist nur mit den eigenen Wochen vergleichbar, und der
 * Hinweis auf eine hohe Woche ist ein Anlass hinzuschauen (§19 Regel 7).
 */
export function LoadScreen() {
  const { t } = useTranslation()
  const { diary, activities, workouts } = useAppData()
  const busy = useMemo(() => busyDays(activities, workouts), [activities, workouts])
  const today = localDay()
  const summary = useMemo(() => loadSummary(diary, today, busy), [diary, today, busy])
  const hasLoad = summary.weeks.some((w) => w.daysWithEntry > 0)

  return (
    <>
      <ScreenHeader eyebrow={t('load.eyebrow')} title={t('load.title')} intro={t('load.intro')} image={AREA_IMAGES.load} />

      {!hasLoad ? (
        <EmptyState
          title={t('load.emptyTitle')}
          body={t('load.emptyBody')}
          action={
            <Link to="/tagebuch" className="underline underline-offset-2">
              {t('load.toDiary')}
            </Link>
          }
        />
      ) : (
        <LoadPanels summary={summary} gaps={loadGaps(diary, today, busy)} rest={restDays(diary, today, busy, 35)} />
      )}

      <Gate feature="durability">
        <DurabilityPanel className="mb-4" />
      </Gate>

      <p className="mb-6 max-w-[62ch] text-[12px] leading-relaxed text-ink-muted">{t('load.noAdvice')}</p>
    </>
  )
}

/** Keine Summe: kein Eintrag, oder nur Einheiten ohne RPE neben Nullen. */
const noSum = (w: LoadSummary['weeks'][number]) => w.daysWithEntry === 0 || (w.load === 0 && w.unrated > 0)

function LoadPanels({ summary, gaps, rest }: { summary: LoadSummary; gaps: ReturnType<typeof loadGaps>; rest: string[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const spike = loadSpike(summary)
  const n = (m: DerivedMetric<number>, digits = 0) => (m.value == null ? '—' : formatNumber(m.value, locale, digits))
  const max = Math.max(1, ...summary.weeks.map((w) => w.load))

  // Gezeichnete Wochen, denen Tage fehlen, die jüngste zuerst.
  const partial = summary.weeks.filter((w) => !noSum(w) && w.known < 7).reverse()
  return (
    <>
      {/* Blickfang: die Last der letzten sieben Tage groß mit ruhiger Welle; 28 und 90 Tage als Zeilen darunter. */}
      <section className="k-glass mb-3 overflow-hidden rounded-[var(--radius-card)]" data-testid="load-sums">
        <div className="relative isolate px-5 pt-4 pb-12">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[52%]"><KydonCurve type="week" /></div>
          <h2 className="text-[14px] font-medium text-ink-secondary">{t('load.sums.title')}</h2>
          <p className="mt-2 text-[15px] font-medium text-ink">{t('load.sums.days', { days: '7' })}</p>
          <p className="readout text-[40px] leading-none font-semibold text-ink">
            {n(summary.load7)} <span className="text-[14px] font-normal text-ink-secondary">{t('units.au')}</span>
          </p>
          <MetricMeta metric={summary.load7} className="mt-2" />
          {summary.unrated.d7 > 0 && <p className="mt-1 text-[12.5px] text-ink-secondary" data-testid="load-unrated">{t('loadState.unrated', { count: summary.unrated.d7 })}</p>}
        </div>
        <ul className="divide-y divide-line border-t border-line px-5">
          {([
            ['28', summary.load28, summary.unrated.d28],
            ['90', summary.load90, summary.unrated.d90],
          ] as const).map(([days, metric, unrated]) => (
            <li key={days} className="py-3">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-[14px] text-ink-secondary">{t('load.sums.days', { days })}</span>
                <span className="readout text-[20px] font-semibold text-ink">
                  {n(metric)} <span className="text-[12px] font-normal text-ink-secondary">{t('units.au')}</span>
                </span>
              </p>
              <MetricMeta metric={metric} className="mt-1" />
              {unrated > 0 && <p className="mt-1 text-[12px] text-ink-secondary">{t('loadState.unrated', { count: unrated })}</p>}
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-5 py-3 text-[12.5px] leading-relaxed text-ink-secondary">{t('load.sums.why')}</p>
      </section>

      <BuiltInMethodNotes ids={['session_load']} testId="load-method" className="mb-4" />

      <Panel className="mb-4" data-testid="load-weeks">
        <PanelHeader
          title={t('load.weeks.title')}
          subtitle={
            summary.typicalWeek == null
              ? t('load.weeks.noTypical')
              : t('load.weeks.typical', { value: formatNumber(summary.typicalWeek, locale, 0) })
          }
        />
        <div className="px-4 pb-2 pt-4">
          <div className="flex h-32 items-end gap-1" role="img" aria-label={t('load.weeks.aria')}>
            {summary.weeks.map((w, i) => (
              <div key={w.end} className="flex h-full flex-1 flex-col justify-end" title={`${formatDate(w.end, locale)} · ${noSum(w) ? '—' : `${formatNumber(w.load, locale, 0)} ${t('units.au')}`}`}>
                <div
                  data-week={w.end}
                  className={cn(
                    'w-full rounded-t-[3px]',
                    noSum(w) ? 'h-px bg-line' : i === summary.weeks.length - 1 ? 'bg-[var(--k-green)]' : 'bg-ink-muted/50',
                    !noSum(w) && w.known < 3 && 'opacity-50',
                  )}
                  style={noSum(w) ? undefined : { height: `${Math.max(2, (w.load / max) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-ink-muted">
            <span>{formatDate(summary.weeks[0].end, locale)}</span>
            <span>{t('load.weeks.thisWeek')}</span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">{t('load.weeks.legend')}</p>
          {/* Teilsummen beim Namen: ein Balken allein sagt nicht, dass Tage fehlen. */}
          {partial.length > 0 && (
            <ul className="mt-1 text-[11px] leading-relaxed text-ink-secondary" data-testid="load-weeks-partial">
              {partial.map((w) => (
                <li key={w.end}>{formatDate(w.end, locale)}: {t('load.daysKnown', { known: w.known })}</li>
              ))}
            </ul>
          )}
        </div>
      </Panel>

      <Panel className="mb-4" data-testid="load-week-detail">
        <PanelHeader title={t('load.detail.title')} note={t('load.detail.why')} />
        <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <StatTile
            label={t('load.detail.change')}
            value={summary.weeklyChangePct.value == null ? '—' : `${formatSigned(summary.weeklyChangePct.value, locale, 0)}`}
            unit="%"
            meta={<MetricMeta metric={summary.weeklyChangePct} />}
          />
          <StatTile label={t('load.detail.monotony')} value={n(summary.monotony, 2)} meta={<MetricMeta metric={summary.monotony} />} />
          <StatTile label={t('load.detail.strain')} value={n(summary.strain)} unit={t('units.au')} meta={<MetricMeta metric={summary.strain} />} />
        </div>
        {gaps.days > 0 && (
          <p className="border-t border-line px-4 py-3 text-[12px] text-ink-secondary" data-testid="load-needs-full-weeks">
            {t('load.gaps', gapText(gaps, locale))}
            {spike.pct == null && ` ${t('load.spikeUnchecked')}`}
          </p>
        )}
        {/* Die Woche ist vollständig, die Monotonie fehlt trotzdem: dann liegt es an der 5-%-Regel. */}
        {summary.monotony.value == null && summary.monotony.sampleSize === 7 && (
          <p className="border-t border-line px-4 py-3 text-[12px] text-ink-secondary">{t('load.evenLoad')}</p>
        )}
        {rest.length > 0 && (
          <p className="border-t border-line px-4 py-3 text-[12px] text-ink-secondary" data-testid="load-rest-days">
            {t('load.restDays', { weeks: 5, list: restList(rest, locale) })}
          </p>
        )}
        <details className="border-t border-line px-4 py-2 text-[12px] leading-relaxed text-ink-muted">
          <summary className="min-h-11 cursor-pointer content-center">{t('load.limits')}</summary>
          <p>{t('formulaText.load_monotony.note')}</p>
          <p className="mt-1">{t('formulaText.acute_chronic_ratio.note')}</p>
        </details>
        <div className="border-t border-line px-4 py-3 text-[12px] leading-relaxed text-ink-secondary">
          {spike.spike ? (
            <p data-testid="load-spike">{t(spike.atLeast ? 'load.detail.spikeAtLeast' : 'load.detail.spike', { pct: spike.pct, threshold: LOAD_SPIKE_PCT })} {t('load.detail.spikeCondition')}</p>
          ) : spike.pct != null ? (
            <p>{t('load.detail.vsTypical', { pct: `${spike.pct > 0 ? '+' : ''}${spike.pct}` })}</p>
          ) : null}
          <p className="mt-1 text-[11px] text-ink-muted">{t('load.detail.method')}</p>
        </div>
      </Panel>
    </>
  )
}
