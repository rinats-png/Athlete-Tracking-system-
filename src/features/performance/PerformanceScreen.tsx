import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { InfoNote } from '@/components/ui/InfoNote'
import { Row as UiRow, RowGroup } from '@/components/ui/Row'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { LatestTrend } from './LatestTrend'
import { useLocale } from '@/features/shared/useLocale'
import { confidenceTone } from '@/features/today/AthleteToday'
import { useAppData } from '@/lib/store/AppDataProvider'
import { athleteToday } from '@/domain/performanceView'
import { radarProfile } from '@/lib/scoring'
import { axisLabel, isPendingAxis } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import type { AxisBasis, ScoreMode } from '@/types/domain'
import { ratingContextOf } from '@/domain/referenceSelection'
import { formatNumber } from '@/lib/format'

/**
 * Performance — das Leistungsprofil des Athleten (Produktdoktrin §8–§10, §14).
 *
 * Kein Gesamtwert: er würde fehlende Dimensionen verdecken. Stattdessen steht
 * zuerst die Datenbasis (Data Confidence, Abdeckung der Kerntests als Anzahl,
 * Alter), dann jede Dimension mit Perzentil, Referenz, Alter der Messung und
 * — wo es keine gibt — dem Hinweis «keine Referenz» oder «keine Daten».
 */
export function PerformanceScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, workouts } = useAppData()
  const { profile, results } = data
  const today = useMemo(() => athleteToday({ profile, results, workouts }), [profile, results, workouts])
  const [mode, setMode] = useState<ScoreMode>('population')
  const axes = useMemo(() => radarProfile(results.filter((r) => r.score != null), mode, new Date(), profile.disciplineId, ratingContextOf(profile)), [results, profile, mode])
  const percentile = (score: number | null, basis: AxisBasis | null) => `${basis?.evidence === 'model' ? '≈' : ''}P${Math.round(score ?? 0)}`
  const groupOf = (basis: AxisBasis | null) => (basis ? pick(basis.label, locale) : null)
  const gapBasis = today.dimensions.find((d) => d.axisId === today.gap?.axisId)?.basis ?? null
  const discipline = disciplineById(profile.disciplineId)
  const unrated = today.unrated
  const covered = today.dimensions.filter((d) => d.status === 'referenced').length
  const oldest = today.dimensions.reduce<number | null>((acc, d) => (d.ageDays != null && (acc == null || d.ageDays > acc) ? d.ageDays : acc), null)
  const names = (slugs: string[]) => slugs.map((s) => pick(getTest(s)?.name, locale) ?? s).join(', ')
  const best = today.strongest
  const change = today.changes.find((c) => c.report.verdict === 'better' || c.report.verdict === 'worse') ?? null
  const nextTest = today.nextTest ? getTest(today.nextTest.slug) : null

  return (
    <div data-testid="performance-screen">
      <ScreenHeader eyebrow={pick(discipline?.name, locale) ?? t('performance.eyebrow')} title={t('performance.title')} intro={t('performance.intro')} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="empty:hidden lg:col-span-2">
          <LatestTrend results={results} />
        </div>

        <Panel float data-testid="perf-basis">
          <PanelHeader
            title={t('performance.basis.title')}
            className="flex-wrap"
            action={
              <span className={cn('inline-flex items-center gap-1.5 rounded-pill bg-accent-quiet px-3 py-1 text-[12px] font-medium', confidenceTone(today.confidence.level))} data-testid="perf-confidence">
                <ShieldCheck size={14} aria-hidden />
                {t('performance.confidence', { level: t(`performance.level.${today.confidence.level}`) })}
              </span>
            }
          />
          <dl className="px-4 pb-3 text-[14px]">
            {today.coverage && (
              <Row label={t('performance.basis.coverage')} value={t('athleteToday.coverage', { measured: today.coverage.measured, total: today.coverage.total })} testId="perf-coverage" />
            )}
            <Row label={t('performance.basis.oldest')} value={oldest == null ? '–' : t('performance.basis.days', { count: oldest })} />
            <Row label={t('performance.basis.references')} value={t('performance.basis.referencesValue', { covered, total: today.dimensions.length })} />
          </dl>
          {today.coverage && today.coverage.missing.length > 0 && (
            <p className="border-t border-line px-4 py-2 text-[12px] leading-relaxed text-ink-secondary" data-testid="perf-missing">
              {t('performance.basis.missing', { names: names(today.coverage.missing) })}
            </p>
          )}
          {today.coverage && today.coverage.stale.length > 0 && (
            <p className="px-4 pb-2 text-[12px] text-ink-secondary">{t('performance.basis.stale', { count: today.coverage.stale.length })}</p>
          )}
          <InfoNote text={t('performance.basis.noTotal')} className="px-4" />
        </Panel>

        <Panel>
          <PanelHeader title={mode === 'population' ? t('performance.radar.title') : t('radar.title')} subtitle={mode === 'population' ? undefined : t('radar.modePersonalBest')} />
          <div className="px-4 pt-3">
            {/* Ohne Normen trägt der Vergleich mit der eigenen Bestleistung das Profil. */}
            <SegmentedControl<ScoreMode>
              label={t('performance.view')}
              value={mode}
              onChange={setMode}
              options={[
                { value: 'population', label: t('radar.population') },
                { value: 'personal_best', label: t('radar.personalBest') },
              ]}
            />
          </div>
          <div className="px-2 pb-2">
            {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
            <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
              <RadarProfile axes={axes} mode={mode} locale={locale} />
            </div>
          </div>
          <p className="px-4 pb-3 text-center text-[12px] text-ink-muted">{t('performance.radar.note')}</p>
          <OutdatedNote results={data.results} />
        </Panel>

        <Panel className="lg:col-span-2" data-testid="perf-dimensions">
          <PanelHeader title={t('performance.dimensions.title')} note={t('performance.dimensions.sub')} />
          <ul className="px-4 pb-3">
            {today.dimensions.map((d) => (
              <li key={d.axisId} className="border-t border-line py-3 first:border-t-0" data-testid={`dim-${d.axisId}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 text-[15px] font-medium hyphens-auto [overflow-wrap:anywhere]">{axisLabel(d.axisId, t, locale)}</span>
                  {d.status === 'referenced' ? (
                    <span className="readout text-[18px]">{percentile(d.score, d.basis)}</span>
                  ) : (
                    <span className="rounded-md bg-surface-raised px-2 py-0.5 text-[12px] text-ink-secondary">
                      {t(`performance.status.${d.status}`)}
                    </span>
                  )}
                </div>
                {d.status === 'referenced' ? (
                  <div className="percentile-track mt-3" aria-hidden>
                    <i className="percentile-track__mark" style={{ left: `${Math.max(0, Math.min(100, d.score ?? 0))}%` }} />
                  </div>
                ) : (
                  <div className="mt-3 h-[9px] rounded-pill" aria-hidden style={{ background: 'repeating-linear-gradient(135deg, var(--line) 0 2px, transparent 2px 6px)' }} />
                )}
                {d.status === 'referenced' && (
                  <div aria-hidden className="mt-2 flex justify-between text-[11px] text-ink-muted tabular-nums">
                    {[0, 25, 50, 75, 100].map((n) => <span key={n}>{n}</span>)}
                  </div>
                )}
                <p className="mt-1 text-[12px] text-ink-muted">
                  {d.status === 'unmeasured'
                    ? t(isPendingAxis(d.axisId) ? 'performance.dimensions.pending' : 'performance.dimensions.unmeasured')
                    : [
                        d.status === 'noReference' ? t('performance.dimensions.noReference') : (groupOf(d.basis) ?? t('performance.dimensions.reference')),
                        d.personal != null ? t('performance.dimensions.personal', { percent: formatNumber(d.personal, locale, 1) }) : null,
                        d.ageDays != null ? t('performance.dimensions.age', { count: d.ageDays }) : null,
                        d.open ? t('performance.dimensions.open') : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel className="grid divide-y divide-line px-[18px] py-1 lg:col-span-2 lg:grid-cols-2 lg:gap-x-8">
          <Card title={t('performance.cards.strongest')} testId="perf-strongest">
            {best ? (
              <>
                <p className="font-display text-[22px] leading-tight font-semibold">{axisLabel(best.axisId, t, locale)}</p>
                <p className="text-[12px] text-ink-secondary">{[percentile(best.score, best.basis), groupOf(best.basis)].filter(Boolean).join(' · ')}</p>
              </>
            ) : (
              <p className="text-[13px] text-ink-secondary">{unrated > 0 ? t('overview.unrated', { count: unrated }) : t('performance.cards.none')}</p>
            )}
          </Card>
          <Card title={t('performance.cards.gap')} testId="perf-gap">
            {today.gap ? (
              <>
                <p className="font-display text-[22px] leading-tight font-semibold">{axisLabel(today.gap.axisId, t, locale)}</p>
                <p className="text-[12px] text-ink-secondary">{t('performance.cards.gapNote', { score: Math.round(today.gap.score ?? 0) })}</p>
                {groupOf(gapBasis) && <p className="text-[12px] text-ink-muted">{groupOf(gapBasis)}</p>}
              </>
            ) : (
              <p className="text-[13px] text-ink-secondary">{today.openGaps.length > 1 ? t('athleteToday.gap.several', { axes: today.openGaps.map((g) => axisLabel(g.axisId, t, locale)).join(', ') }) : today.anyRated ? t('performance.cards.gapNone') : unrated > 0 ? t('overview.unrated', { count: unrated }) : t('performance.cards.none')}</p>
            )}
          </Card>
          <Card title={t('performance.cards.change')} testId="perf-change">
            {change ? (
              <>
                <p className="font-display text-[22px] leading-tight font-semibold">{pick(getTest(change.slug)?.name, locale) ?? change.slug}</p>
                <p className="text-[12px] text-ink-secondary">{t(`athleteToday.changes.verdict.${change.report.verdict}`)}</p>
                <Link to={`/verlauf/test/${change.slug}`} className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('performance.links.history')}</Link>
              </>
            ) : (
              <p className="text-[13px] text-ink-secondary">{t('performance.cards.changeNone')}</p>
            )}
          </Card>
          <Card title={t('performance.cards.next')} testId="perf-next">
            {nextTest && today.nextTest ? (
              <>
                <p className="font-display text-[22px] leading-tight font-semibold">{pick(nextTest.name, locale)}</p>
                <p className="text-[12px] text-ink-secondary">{t(`overview.reasons.${today.nextTest.reasons[0] ?? 'core'}`)}</p>
              </>
            ) : (
              <p className="text-[13px] text-ink-secondary">{t('performance.cards.none')}</p>
            )}
          </Card>
        </Panel>

        <RowGroup className="lg:col-span-2" title={t('performance.linksTitle')}>
          {(
            [
              ['/verlauf', 'history'],
              ['/verlauf/werte', 'values'],
              ['/verlauf/erinnerungen', 'reminders'],
              ['/analyse', 'analysis'],
              ['/bericht', 'report'],
              ['/uebersicht', 'overview'],
            ] as const
          ).map(([to, key]) => <UiRow key={key} to={to} title={t(`performance.links.${key}`)} />)}
        </RowGroup>
      </div>
    </div>
  )
}

function Row({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 border-t border-line py-2 first:border-t-0" data-testid={testId}>
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="readout min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
    </div>
  )
}

/** Eine Aussage als ruhige Zeile in der gemeinsamen Karte — keine Karte in der Karte. */
function Card({ title, testId, children }: { title: string; testId: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 py-4 hyphens-auto [overflow-wrap:anywhere]" data-testid={testId}>
      <p className="eyebrow mb-1.5">{title}</p>
      {children}
    </div>
  )
}
