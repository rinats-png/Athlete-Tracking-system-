import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarClock, ChevronRight } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { getTest } from '@/data/testCatalog'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { InsightReport, Recommendation } from '@/domain/insights'
import { AussagenListe, leerText, verlaufTitel } from '@/features/shared/StaerkenListe'
import { useStaerken } from '@/features/shared/useStaerken'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { AppLocale } from '@/types/domain'
import { pick } from '@/i18n/pick'

/**
 * Hinweise aus dem Profil.
 *
 * Jede Zeile nennt ihre Herleitung mit. Ein Hinweis ohne sichtbare Grundlage
 * wäre in dieser App ein Orakel — und ein Orakel, dem man nicht widersprechen
 * kann, ist genau das, was eine Diagnostik nicht sein darf.
 */
export function InsightsPanel({
  report,
  unrated,
  locale,
}: {
  report: InsightReport
  /** Gemessene Achsen ohne Einstufung, die einen Befund verhindern. */
  unrated: number
  locale: AppLocale
}) {
  const { t } = useTranslation()
  const profil = useStaerken()
  const { data } = useAppData()

  return (
    <div className="grid gap-4 md:grid-cols-2 hyphens-auto [overflow-wrap:anywhere] [&>*]:min-w-0">
      {/* Ist oben etwas belegt und hier nichts zu sagen, entfällt der Kasten. */}
      {(profil.verlauf.length > 0 || !data.profile.disciplineId || profil.naechsterSchritt) && (
      <Panel data-testid="insights-findings">
        <PanelHeader title={t(verlaufTitel(profil))} />
        <div>
          {/* Stärken, Möglichkeiten und Lagen stehen oben; hier nur, was dort fehlt. */}
          <AussagenListe aussagen={profil.verlauf} leer={profil.naechsterSchritt ? leerText(profil, t) : undefined} />
          {!data.profile.disciplineId && <p className="px-4 pb-3 text-[13px] text-ink-secondary">{t('staerken.ohneDisziplin')}</p>}
          {profil.naechsterSchritt && unrated > 0 && <p className="px-4 pb-3 text-[13px] text-ink-secondary">{t('overview.unrated', { count: unrated })}</p>}
        </div>
      </Panel>
      )}

      <div className="space-y-4">
        <Panel>
          <PanelHeader title={t('insights.nextAssessment')} />
          <div className="px-4 py-4">
            {report.next.date == null ? (
              <p className="text-[13px] text-ink-secondary">{t('insights.nextNone')}</p>
            ) : (
              <>
                <p className="flex items-center gap-2">
                  <CalendarClock size={18} className="shrink-0 text-ink-muted" aria-hidden />
                  <span
                    className={cn(
                      'readout font-display text-[20px] font-semibold',
                      report.next.overdue && 'text-warning',
                    )}
                  >
                    {formatDate(report.next.date, locale)}
                  </span>
                  {report.next.overdue && (
                    <span className="text-[12px] text-warning">{t('insights.overdue')}</span>
                  )}
                </p>
                <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
                  {t(`insights.nextBasis.${report.next.basis}`, {
                    days: report.next.intervalDays,
                  })}
                </p>
              </>
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader title={t('insights.recommendations')} note={t('insights.recommendationsHint')} />
          {report.recommendations.length === 0 ? (
            <p className="px-4 py-4 text-[13px] text-ink-secondary">{t('insights.noRecommendations')}</p>
          ) : (
            <ul>
              {report.recommendations.slice(0, 6).map((recommendation, index) => (
                <RecommendationRow
                  key={`${recommendation.kind}-${index}`}
                  recommendation={recommendation}
                  locale={locale}
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}

function RecommendationRow({
  recommendation,
  locale,
}: {
  recommendation: Recommendation
  locale: AppLocale
}) {
  const { t } = useTranslation()
  const suggested = recommendation.suggestedTestSlugs
    .map((slug) => getTest(slug))
    .filter((test): test is NonNullable<typeof test> => test != null)

  const dimensionName = recommendation.dimension
    ? t(`dimensions.${recommendation.dimension}`)
    : ''

  return (
    <li data-testid="recommendation" data-kind={recommendation.kind} className="border-t border-line px-4 py-3 first:border-t-0">
      <p className="text-[14px] leading-snug">
        {t(`insights.recommendation.${recommendation.kind}`, {
          ...recommendation.values,
          dimension: dimensionName,
          test: pick(suggested[0]?.name, locale) ?? '',
        })}
      </p>
      {recommendation.evidence === 'weak' && <p className="mt-1 text-[12px] text-ink-muted">{t('insights.evidence.weak')}</p>}
      {/* Nur hier zusätzlich die Zahl: die übrigen Empfehlungen nennen sie schon im Satz oder im Kennsatz. */}
      {recommendation.kind === 'retest_stale' && typeof recommendation.values.measurements === 'number' && (
        <p className="mt-1 text-[12px] text-ink-muted">{t('insights.basedOn', { count: recommendation.values.measurements })}</p>
      )}
      {/* Trainingsschwerpunkt (§30). Ausdrücklich als Performance-Empfehlung
          gekennzeichnet — was daraus für den Trainingsplan folgt, entscheidet
          der Athlet oder sein Trainer. */}
      {recommendation.emphasis && (
        <div className="mt-2 rounded-[var(--radius-sm)] bg-accent-quiet px-3 py-2">
          <p className="label-tag">{t('emphasis.title')}</p>
          <p className="mt-1 text-[13px] leading-snug">
            {recommendation.emphasis.focusKeys.map((key) => t(key)).join(' · ')}
          </p>
          <p className="mt-1 text-[12px] text-ink-secondary">
            {t('emphasis.volume', {
              minWeeks: recommendation.emphasis.weeksToRetest[0],
              maxWeeks: recommendation.emphasis.weeksToRetest[1],
            })}
          </p>
          <p className="mt-1 text-[12px] text-ink-muted">
            {t('emphasis.verifyWith', {
              tests: recommendation.emphasis.verifyWith
                .map((slug) => pick(getTest(slug)?.shortName, locale) ?? slug)
                .join(', '),
            })}
          </p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
            {/* Bei «low» steht die Datenmenge schon oben (insights.evidence.weak). */}
            {recommendation.emphasisConfidence !== 'low' && `${t(`emphasis.confidence.${recommendation.emphasisConfidence}`)} · `}
            {t('emphasis.disclaimer')}
          </p>
        </div>
      )}

      {suggested.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {suggested.map((test) => (
            <li key={test.slug}>
              <Link
                to={`/tests/${test.slug}`}
                className="inline-flex min-h-11 items-center gap-1 rounded-pill border border-line px-3 text-[12px] transition-colors hover:bg-surface-sunken"
              >
                {pick(test.name, locale)}
                <ChevronRight size={12} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
