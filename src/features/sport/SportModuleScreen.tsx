import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowRight, Timer } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { pick } from '@/i18n/pick'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { ProgressCard } from '@/components/ui/Progress'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { abilityList } from '@/features/shared/TestRows'
import { motivFuer } from '@/data/motive'
import { testThumbImage } from '@/data/testImages'
import { NEUTRAL_IMAGE } from '@/data/exerciseImages'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate, formatNumber, formatSigned } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { metricLabelKey } from '@/domain/metricLabel'
import { CRITICAL_SPEED_SOURCE, criticalSpeed, criticalSpeedIssue, moduleReadout, type MetricReadout } from '@/domain/sportModule'
import { getTest } from '@/data/testCatalog'
import { disciplineById, SPORT_CATEGORIES, type SportCategoryId } from '@/data/sportProfiles'
import { eurMethodMissing, eurReadout, speedReserveReadout } from '@/domain/combinedMetrics'
import { csIntensityDomains } from '@/domain/fieldPhysiology'
import { formulaFor } from '@/domain/formulaRegistry'

/** Name des Tests in der Sprache der Oberfläche; ohne Katalogeintrag das Kürzel. */
const testName = (slug: string, locale: Parameters<typeof pick>[1]) => {
  const test = getTest(slug)
  return test ? pick(test.name, locale) : slug
}

/**
 * Das Sportmodul: die Kennzahlen der eigenen Sportart an einer Stelle.
 *
 * WAS DIESER BILDSCHIRM HINZUFÜGT, ist nicht Rechnung, sondern Ordnung. Die
 * Zahlen stehen schon in den Testkarten; hier stehen genau die, an denen
 * diese Sportart hängt, in der Reihenfolge, in der man sie ansieht.
 *
 * DREI DINGE SAGT ER NICHT:
 *
 *   - ob eine Zahl gut ist (§81),
 *   - ob eine Veränderung über dem Messfehler liegt — das beantwortet der
 *     Testverlauf mit seinen 2,77 Standardfehlern, und der Weg dorthin steht
 *     unten,
 *   - dass eine fehlende Messung eine Schwäche ist (§89). Sie steht als
 *     «noch nicht gemessen» da, mit dem Weg zum Test.
 */
export function SportModuleScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()

  const category = (data.profile.sportCategoryId ?? null) as SportCategoryId | null
  const readout = useMemo(() => moduleReadout(data.results, category), [data.results, category])
  const cs = useMemo(
    () => (category === 'running' || category === 'triathlon' ? criticalSpeed(data.results) : null),
    [data.results, category],
  )
  const csIssue = category === 'running' || category === 'triathlon' ? criticalSpeedIssue(data.results) : null
  const reserve = useMemo(() => speedReserveReadout(data.results), [data.results])
  const eur = useMemo(() => eurReadout(data.results), [data.results])
  const eurNoMethod = useMemo(() => eurMethodMissing(data.results), [data.results])
  const domains = cs ? csIntensityDomains(cs.speed) : null

  const discipline = disciplineById(data.profile.disciplineId)
  const sportName = pick(discipline?.name ?? SPORT_CATEGORIES.find((c) => c.id === category)?.name, locale) ?? ''

  if (!readout) {
    return (
      <>
        <ScreenHeader eyebrow={t('sportModule.eyebrow')} title={t('sportModule.title')} intro={t('sportModule.intro')} />
        <EmptyState
          title={t('sportModule.noCategory')}
          body={t('sportModule.noCategoryBody')}
          action={
            <Button asChild variant="primary" size="sm">
              <Link to="/profil">{t('nav.profile')}</Link>
            </Button>
          }
        />
      </>
    )
  }

  const measured = readout.metrics.filter((metric) => metric.latest != null)
  const unmeasured = readout.metrics.filter((metric) => metric.latest == null)
  const sources = measured.map((metric) => metric.fromTest).filter((slug): slug is string => !!slug)

  return (
    <>
      <ScreenHeader eyebrow={t('messen.moduleEyebrow', { sport: sportName })} title={t('messen.moduleTitle')} intro={t('sportModule.intro')} />

      <div className="max-w-2xl" data-testid="sport-module">
        <PhotoHero short className="mb-3" motiv={motivFuer({ sport: data.profile.disciplineId, ansicht: 'held' })} chip={sportName} title={abilityList(sources, t, locale) || t('sportModule.figures')} />
        <ProgressCard className="mb-5" title={t('messen.captured')} done={readout.measured} total={readout.metrics.length} note={t('sportModule.coverage', { measured: readout.measured, total: readout.metrics.length })} />
        {measured.length > 0 && (
          <RowGroup title={t('messen.present')} className="mb-5">
            {measured.map((metric) => (
              <Figure key={metric.key} metric={metric} />
            ))}
          </RowGroup>
        )}
        {unmeasured.length > 0 && (
          <RowGroup title={t('messen.openMeasurements')}>
            {unmeasured.map((metric) => (
              <Figure key={metric.key} metric={metric} />
            ))}
          </RowGroup>
        )}
      </div>

      {cs && (
        <Panel className="mt-4" data-testid="critical-speed">
          <PanelHeader title={t('sportModule.criticalSpeed')} note={t('sportModule.criticalSpeedSub')} />
          <div className="px-4 py-3 text-[13px] leading-relaxed">
            <p className="readout text-[24px] tabular-nums">
              {formatNumber(cs.speed, locale, 2)} <span className="text-[13px] text-ink-muted">m/s</span>
            </p>
            <p className="mt-1 text-ink-secondary">
              {t('sportModule.criticalSpeedPace', { pace: formatPace(1000 / cs.speed) })} ·{' '}
              {t('sportModule.reserve', { meters: formatNumber(cs.reserve, locale, 0) })}
            </p>
            <p className="mt-2 text-[12px] text-ink-muted">
              {cs.from.length === 2
                ? t('sportModule.fromTwoRuns', {
                    first: testName(cs.from[0].testSlug, locale),
                    second: testName(cs.from[1].testSlug, locale),
                  })
                : t('sportModule.fromRuns', { n: cs.from.length })}
              {cs.outside > 0 && <> {t('sportModule.runsOutside', { n: cs.outside })}</>}
              {' '}{t('sportModule.criticalSpeedRuns')}
            </p>
            {domains && (
              <p className="mt-2 text-ink-secondary" data-testid="cs-domains">
                {t('sportModule.domains', {
                  moderate: formatPace(1000 / domains.moderateUpper),
                  heavy: formatPace(1000 / domains.heavyUpper),
                })}
              </p>
            )}
            <p className="mt-2 max-w-[62ch] text-[13px] leading-snug text-ink-muted">
              {t('formulaText.critical_speed_m_s.formula')} — {CRITICAL_SPEED_SOURCE}. {t('formulaText.critical_speed_m_s.note')}
              {domains && <> · {formulaFor('cs_intensity_domains')?.reference}</>}
            </p>
          </div>
        </Panel>
      )}

      {/* Wer den Test selbst gemacht hat, erfährt, warum sein Wert hier nicht steht. */}
      {!cs && (category === 'running' || category === 'triathlon') && !(csIssue && (csIssue.outside > 0 || csIssue.implausible)) && data.results.some((r) => r.metrics.critical_speed_m_s != null) && (
        <Panel className="mt-4" data-testid="critical-speed-other">
          <PanelHeader title={t('sportModule.criticalSpeed')} />
          <p className="px-4 py-3 text-[13px] leading-relaxed text-ink-secondary">{t('sportModule.criticalSpeedRuns')}</p>
        </Panel>
      )}

      {!cs && csIssue && (csIssue.outside > 0 || csIssue.implausible) && (
        <Panel className="mt-4" data-testid="critical-speed-issue">
          <PanelHeader title={t('sportModule.criticalSpeed')} />
          <p className="px-4 py-3 text-[13px] leading-relaxed text-ink-secondary">
            {csIssue.outside > 0 && <>{t('sportModule.runsOutside', { n: csIssue.outside })} </>}
            {csIssue.implausible && t('quality.csImplausible')}
          </p>
        </Panel>
      )}

      {(reserve || eur || eurNoMethod) && (
        <Panel className="mt-4" data-testid="combined-metrics">
          <PanelHeader title={t('sportModule.combined')} note={t('sportModule.combinedSub')} />
          <ul className="divide-y divide-line px-4 text-[13px] leading-relaxed">
            {reserve && (
              <li className="py-3" data-testid="speed-reserve">
                <p className="readout text-[20px] tabular-nums">
                  SRR {formatNumber(reserve.srr, locale, 2)}
                  <span className="ml-3 text-[13px] text-ink-muted">
                    ASR {formatNumber(reserve.asr * 3.6, locale, 1)} km/h
                  </span>
                </p>
                <p className="mt-1 text-ink-secondary">
                  {t('sportModule.speedReserve', {
                    mss: formatNumber(reserve.mss * 3.6, locale, 1),
                    mas: formatNumber(reserve.mas * 3.6, locale, 1),
                  })}
                </p>
                {/* Nach längerem Anlauf ist das Tempo meist höher; ohne die Angabe sähe das wie Fortschritt aus. */}
                <p className="mt-1 text-ink-secondary" data-testid="speed-reserve-run-up">
                  {t('fields.flyingRunUp')}: {reserve.from[0].values.flyingRunUp ? t(`variants.flyingRunUp.${reserve.from[0].values.flyingRunUp}`) : t('protocol.methodUnstated')}
                </p>
                <p className="mt-1 max-w-[62ch] text-[12px] text-ink-muted">
                  {t('formulaText.speed_reserve_ratio.formula')} — {formulaFor('speed_reserve_ratio')?.reference}
                </p>
              </li>
            )}
            {eurNoMethod && (
              <li className="py-3 text-ink-secondary" data-testid="eur-no-method">{t('sportModule.eurNoMethod')}</li>
            )}
            {eur && (
              <li className="py-3" data-testid="eur">
                <p className="readout text-[20px] tabular-nums">
                  {t('sportModule.eur')} {formatNumber(eur.ratio, locale, 2)}
                </p>
                <p className="mt-1 text-ink-secondary">
                  {t('sportModule.eurFrom', {
                    cmj: formatNumber(eur.cmjCm, locale, 1),
                    sj: formatNumber(eur.sjCm, locale, 1),
                    date: formatDate(eur.performedAt, locale),
                  })}
                </p>
                <p className="mt-1 max-w-[62ch] text-[12px] text-ink-muted">
                  {t('formulaText.eccentric_utilization_ratio.formula')} — {formulaFor('eccentric_utilization_ratio')?.reference}
                </p>
              </li>
            )}
          </ul>
          <p className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-muted">{t('sportModule.combinedNote')}</p>
        </Panel>
      )}

      <p role="note" className="mt-4 rounded-[20px] bg-[var(--k-tone-ok)] px-[18px] py-4 text-[14px] leading-snug text-ink" data-testid="sport-module-scope">
        {t('sportModule.scope')}
      </p>

      <Panel className="mt-4">
        <div className="px-4 py-3">
          <p className="max-w-[62ch] text-[13px] leading-relaxed text-ink-secondary">{t('sportModule.toHistory')}</p>
          <Button asChild variant="ghost" size="sm" className="mt-1 -ml-3">
            <Link to="/verlauf">
              {t('nav.history')}
              <ArrowRight size={14} aria-hidden />
            </Link>
          </Button>
        </div>
      </Panel>
    </>
  )

  function Figure({ metric }: { metric: MetricReadout }) {
    const name = t(metricLabelKey(metric.fromTest ?? '', metric.key), { defaultValue: metric.key })
    const slug = metric.fromTest
    const image = slug ? testThumbImage(slug) : null

    if (metric.latest == null) {
      return (
        // Nicht gemessen ist nicht schwach — und keine Null.
        <Row
          to="/diagnostik"
          testId={`metric-${metric.key}`}
          lead={<RowThumb><Timer aria-hidden /></RowThumb>}
          title={name}
          sub={<span data-testid={`unmeasured-${metric.key}`}>{t(metric.outdated ? 'result.outdatedMetric' : 'sportModule.notMeasured')}</span>}
        />
      )
    }

    // Gestalt der Wertzeile; im Dokument folgt die Zahl gleich auf ihren Namen.
    return (
      <div data-testid={`metric-${metric.key}`} className="grid min-h-16 grid-cols-[auto_minmax(0,1fr)_auto] content-center items-center gap-x-[11px] py-[11px]">
        <span className="row-span-2 flex"><RowThumb image={image === NEUTRAL_IMAGE ? null : image} /></span>
        <span className="k-h3 text-ink hyphens-auto [overflow-wrap:anywhere]">{name}</span>
        <span className="readout row-span-2 text-right text-[14px] font-[690] text-ink">{formatNumber(metric.latest, locale, metric.digits)}{/_(percent|pct)$/.test(metric.key) && '\u00a0%'}</span>
        <span className="k-small col-start-2 mt-[3px] block">
          {metric.latestAt && <span className="block">{formatDate(metric.latestAt, locale)}{slug ? ` · ${testName(slug, locale)}` : ''}</span>}
          {metric.change != null && metric.previousAt && (
            // Die Differenz mit Vorzeichen. Keine Farbe, kein Pfeil, kein
            // Urteil — ob sie über dem Messfehler liegt, sagt der Verlauf.
            <span className="block tabular-nums" data-testid={`change-${metric.key}`}>
              {formatSigned(metric.change, locale, metric.digits)}{' '}
              {t('sportModule.sincePrevious', { date: formatDate(metric.previousAt, locale) })}
            </span>
          )}
        </span>
      </div>
    )
  }
}

/** m:ss je Kilometer — eine Geschwindigkeit liest ein Läufer als Tempo. */
function formatPace(seconds: number): string {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
