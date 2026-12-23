import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import type { DimensionCoverage } from '@/domain/benchmark'

/**
 * Testabdeckung je Achse (§17).
 *
 * Oben die Kerntests der Sportart als Anzahl, darunter je Achse die Zahl der
 * gemessenen Tests — der Balken allein wäre nur ein Gefühl. Prozentzahlen
 * stehen hier nicht (KYDON-Festlegung).
 */
export function CoveragePanel({ coverage, headline }: { coverage: DimensionCoverage[]; headline: string }) {
  const { t } = useTranslation()

  return (
    <Panel data-testid="coverage-panel">
      <PanelHeader title={t('coverage.title')} subtitle={headline} />
      <ul className="space-y-3 px-4 py-4">
        {coverage.map((entry) => (
          <li key={entry.dimension}>
            {/* flex-wrap statt shrink-0: siehe ConfidencePanel — auf schmalen
                Geräten passen Beschriftung und Beleg nicht nebeneinander. */}
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[13px]">
              <span>{t(`dimensions.${entry.dimension}`)}</span>
              <span className="readout tabular-nums text-ink-secondary">
                {entry.measured} / {entry.available}
              </span>
            </div>
            <div
              role="meter"
              aria-valuenow={entry.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={`${entry.measured} / ${entry.available}`}
              // Ausdrücklich mit «Testabdeckung» benannt und nicht nur mit
              // «Abdeckung»: die Belastbarkeit hat eine gleichnamige
              // Komponente, und zwei Anzeigen mit demselben Namen sind für
              // Screenreader und Tastaturnutzer nicht unterscheidbar.
              aria-label={t('coverage.axisLabel', {
                axis: t(`dimensions.${entry.dimension}`),
              })}
              className="mt-1.5 h-1 w-full bg-line"
            >
              <div className="h-full bg-series-2" style={{ width: `${entry.percent}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="border-t border-line px-4 py-3 text-[12px] leading-relaxed text-ink-muted">
        {t('coverage.explain')}
      </p>
    </Panel>
  )
}
