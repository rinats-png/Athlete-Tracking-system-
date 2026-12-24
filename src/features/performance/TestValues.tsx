import { latestStand } from '@/domain/protocolMatch'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { comparableResults } from '@/domain/change'
import { standingOf } from '@/domain/coreStatement'
import { resultMark } from '@/domain/resultCaveats'
import { getTest } from '@/data/testCatalog'
import { BigValue } from '@/features/shared/TestHead'
import { RowThumb } from '@/components/ui/Row'
import { testThumbImage } from '@/data/testImages'
import { splitTitle } from '@/features/diagnostics/splitTitle'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { formatDifference } from '@/lib/resultView'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredResult } from '@/lib/store/localStore'

/** So viele Tests stehen hier; der Rest liegt im Verlauf. */
const SHOWN = 5

/** Die jüngste Messung je Test mit dem neutralen Abstand zur vergleichbaren davor. */
export function TestValues({ results, without }: { results: StoredResult[]; without: string | null }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const units = useAppData().data.profile.unitSystem
  const rows = useMemo(() => {
    const newest = [...results].filter((r) => r.score != null && getTest(r.testSlug) && r.testSlug !== without).sort((a, b) => b.performedAt.localeCompare(a.performedAt))
    return newest
      .filter((r, i) => newest.findIndex((x) => x.testSlug === r.testSlug) === i)
      .map((r) => latestStand(newest.filter((x) => x.testSlug === r.testSlug))!)
      .sort((a, b) => b.performedAt.localeCompare(a.performedAt))
      .slice(0, SHOWN)
      .map((r) => {
        const series = comparableResults(results, r.testSlug, undefined, r)
        const at = series.findIndex((x) => x.id === r.id)
        return { result: r, previous: at > 0 ? series[at - 1] : null, standing: standingOf(results, r) }
      })
  }, [results, without])
  if (rows.length === 0) return null
  return (
    <section className="min-w-0" data-testid="perf-values">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="section-title">{t('performance.values.title')}</h2>
        <Link to="/verlauf" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text">{t('performance.links.history')}</Link>
      </div>
      <ul className="panel divide-y divide-line px-4">
        {rows.map(({ result, previous, standing }) => (
          <li key={result.id}>
            <Link to={`/verlauf/test/${result.testSlug}`} className="block min-w-0 py-2.5">
              {/* Entwurf 056: kompakt — Kurzname ohne Gerätezusatz, eine Unterzeile, der Wert rechts. */}
              <span className="flex items-center gap-3">
                <RowThumb image={testThumbImage(result.testSlug)} />
                <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
                  <span className="min-w-0 flex-[1_1_8rem] hyphens-auto [overflow-wrap:anywhere]">
                    <span className="block text-[15px] leading-snug font-semibold">{splitTitle(pick(getTest(result.testSlug)?.name, locale) ?? result.testSlug)[0]}</span>
                    <span className="block text-[12px] leading-snug text-ink-secondary">
                      {[
                        previous
                          ? t('performance.values.diff', { amount: formatDifference(result.testSlug, (result.score as number) - (previous.score as number), locale, { near: previous.score as number, units }) })
                          // «Nicht vergleichbar» sagt schon der Vermerk dahinter.
                          : standing && standing !== 'notComparable' ? t(`performance.values.${standing}`) : null,
                        resultMark(result) ? t(resultMark(result)!) : null,
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <BigValue result={result} className="ml-auto text-[17px]" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
