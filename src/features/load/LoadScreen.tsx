import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { DeepCard, MetricValue } from '@/components/ui/DeepCard'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { InfoCard } from '@/features/shared/InfoCard'
import { dayLabel, shiftDay } from '@/features/shared/DayStrip'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { StatTile } from '@/components/ui/StatTile'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { MetricMeta } from '@/features/shared/MetricMeta'
import { useLocale } from '@/features/shared/useLocale'
import { Gate } from '@/features/billing/Gate'
import { useAppData } from '@/lib/store/AppDataProvider'
import { busyDays, entryOn, loadGaps, localDay, restDays } from '@/domain/diary'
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
  const locale = useLocale()
  const busy = useMemo(() => busyDays(activities, workouts), [activities, workouts])
  const today = localDay()
  const summary = useMemo(() => loadSummary(diary, today, busy), [diary, today, busy])
  const hasLoad = summary.weeks.some((w) => w.daysWithEntry > 0)

  return (
    <>
      <ScreenHeader eyebrow={t('v17.tb.loadEyebrow', { date: dayLabel(today, locale, today, false) })} title={t('v17.tb.loadTitle')} intro={t('load.intro')} />

      {!hasLoad ? (
        <EmptyState
          title={t('load.emptyTitle')}
          body={t('load.emptyBody')}
          action={
            <Link to="/tagebuch" className="k-action inline-flex min-h-12 items-center px-6 text-[15px] font-semibold">
              {t('load.toDiary')}
            </Link>
          }
        />
      ) : (
        <LoadPanels
          summary={summary}
          gaps={loadGaps(diary, today, busy)}
          rest={restDays(diary, today, busy, 35)}
          logged={(days) => Array.from({ length: days }, (_, i) => entryOn(diary, shiftDay(today, -i))).filter(Boolean).length}
        />
      )}

      <Gate feature="durability">
        <DurabilityPanel className="my-4" />
      </Gate>

      <p className="mb-6 max-w-[62ch] text-[13px] leading-snug text-ink-muted">{t('load.noAdvice')}</p>
    </>
  )
}

function LoadPanels({ summary, gaps, rest, logged }: { summary: LoadSummary; gaps: ReturnType<typeof loadGaps>; rest: string[]; logged: (days: number) => number }) {
  const [range, setRange] = useState<'7' | '28'>('7')
  const { t } = useTranslation()
  const locale = useLocale()
  const spike = loadSpike(summary)
  const n = (m: DerivedMetric<number>, digits = 0) => (m.value == null ? '—' : formatNumber(m.value, locale, digits))
  const max = Math.max(1, ...summary.weeks.map((w) => w.load))

  return (
    <>
      {/* Entwurf 085: Zeitraum wählen, die Summe als Wertkarte, darunter die erfassten Tage. */}
      <section className="mb-3" data-testid="load-sums">
        <SegmentedControl
          className="mb-3 sm:!w-full"
          label={t('load.sums.title')}
          value={range}
          onChange={setRange}
          options={(['7', '28'] as const).map((days) => ({ value: days, label: t('load.sums.days', { days }) }))}
        />
        <DeepCard className="mb-3">
          <h2 className="eyebrow">{range === '7' ? t('v17.load') : `${t('v17.tb.loadTitle')} · ${t('load.sums.days', { days: range })}`}</h2>
          <MetricValue className="mt-2" size="giant" value={n(range === '7' ? summary.load7 : summary.load28)} unit="AU" />
          <span aria-hidden className="mt-4 block h-1.5 overflow-hidden rounded-pill bg-white/15">
            <span className="block h-full rounded-pill bg-[var(--k-deep-accent)]" style={{ width: `${(logged(Number(range)) / Number(range)) * 100}%` }} />
          </span>
          <p className="mt-2 text-[13px] text-[var(--k-deep-soft)]">{t('v17.tb.daysWithEntry')}: {logged(Number(range))} / {range}</p>
          <MetricMeta metric={range === '7' ? summary.load7 : summary.load28} className="mt-2" />
        </DeepCard>
        {summary.typicalWeek == null && <InfoCard className="mb-3" title={t('v17.compareOpen')} icon={<CalendarDays aria-hidden />}>{t('v17.compareOpenBody')}</InfoCard>}

        <h2 className="section-title mb-[11px]">{t('v17.tb.last28')}</h2>
        <Panel className="mb-3 px-[18px] py-3.5">
          <p className="flex items-baseline justify-between gap-3 text-[15px] font-bold"><span>{t('v17.tb.daysWithEntry')}</span><span className="tabular-nums">{logged(28)} / 28</span></p>
          <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-pill bg-surface-sunken"><span className="block h-full rounded-pill bg-[var(--series-1)]" style={{ width: `${(logged(28) / 28) * 100}%` }} /></span>
          <p className="mt-2 text-[13px] text-ink-secondary">{t('v17.tb.auDocumented', { value: n(summary.load28) })}</p>
        </Panel>
        <Link to="/tagebuch" className="k-action mb-3 flex min-h-12 w-full items-center justify-center gap-2.5 rounded-pill px-4 text-[14px] font-bold">
          {t('v17.tb.checkMissing')}
          <CalendarDays size={17} aria-hidden />
        </Link>

        <Panel>
          <ul className="divide-y divide-line px-5">
            {([
              ['28', summary.load28],
              ['90', summary.load90],
            ] as const).map(([days, metric]) => (
              <li key={days} className="py-3">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="text-[14px] text-ink-secondary">{t('load.sums.days', { days })}</span>
                  <span className="readout text-[20px] font-semibold text-ink">
                    {n(metric)} <span className="text-[12px] font-normal text-ink-secondary">AU</span>
                  </span>
                </p>
                <MetricMeta metric={metric} className="mt-1" />
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-[13px] leading-snug text-ink-secondary">{t('load.sums.why')}</p>
        </Panel>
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
              <div key={w.end} className="flex h-full flex-1 flex-col justify-end" title={`${formatDate(w.end, locale)} · ${formatNumber(w.load, locale, 0)} AU`}>
                <div
                  data-week={w.end}
                  className={cn(
                    'w-full rounded-t-[3px]',
                    w.daysWithEntry === 0 ? 'h-px bg-line' : i === summary.weeks.length - 1 ? 'bg-[var(--k-green)]' : 'bg-ink-muted/50',
                    w.daysWithEntry > 0 && w.daysWithEntry < 3 && 'opacity-50',
                  )}
                  style={w.daysWithEntry === 0 ? undefined : { height: `${Math.max(2, (w.load / max) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[12px] text-ink-muted">
            <span>{formatDate(summary.weeks[0].end, locale)}</span>
            <span>{t('load.weeks.thisWeek')}</span>
          </div>
          <p className="mt-2 text-[13px] leading-snug text-ink-muted">{t('load.weeks.legend')}</p>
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
          <StatTile label={t('load.detail.strain')} value={n(summary.strain)} unit="AU" meta={<MetricMeta metric={summary.strain} />} />
        </div>
        {gaps.days > 0 && (
          <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary" data-testid="load-needs-full-weeks">
            {t('load.gaps', gapText(gaps, locale))}
            {spike.pct == null && ` ${t('load.spikeUnchecked')}`}
          </p>
        )}
        {/* Die Woche ist vollständig, die Monotonie fehlt trotzdem: dann liegt es an der 5-%-Regel. */}
        {summary.monotony.value == null && summary.monotony.sampleSize === 7 && (
          <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary">{t('load.evenLoad')}</p>
        )}
        {rest.length > 0 && (
          <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary" data-testid="load-rest-days">
            {t('load.restDays', { weeks: 5, list: restList(rest, locale) })}
          </p>
        )}
        <details className="border-t border-line px-4 py-2 text-[13px] leading-snug text-ink-muted">
          <summary className="min-h-11 cursor-pointer content-center">{t('load.limits')}</summary>
          <p>{t('formulaText.load_monotony.note')}</p>
          <p className="mt-1">{t('formulaText.acute_chronic_ratio.note')}</p>
        </details>
        <div className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary">
          {spike.spike ? (
            <p data-testid="load-spike">{t(spike.atLeast ? 'load.detail.spikeAtLeast' : 'load.detail.spike', { pct: spike.pct, threshold: LOAD_SPIKE_PCT })} {t('load.detail.spikeCondition')}</p>
          ) : spike.pct != null ? (
            <p>{t('load.detail.vsTypical', { pct: `${spike.pct > 0 ? '+' : ''}${spike.pct}` })}</p>
          ) : null}
          <p className="mt-1 text-[12px] text-ink-muted">{t('load.detail.method')}</p>
        </div>
      </Panel>
    </>
  )
}
