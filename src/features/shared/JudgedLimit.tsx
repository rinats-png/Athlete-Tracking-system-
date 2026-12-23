import { useTranslation } from 'react-i18next'
import { earlierComparable, type ChangeReport } from '@/domain/change'
import { publishedErrorFor } from '@/domain/performanceAssessment'
import { ratingContextOf } from '@/domain/referenceSelection'
import { formatLimit } from '@/lib/resultView'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredResult } from '@/lib/store/localStore'

/** Die Grenze hinter einem Änderungsurteil im Bericht, mit Herkunft, wo sie aus einer Studie stammt. */
export function JudgedLimit({ result, judged }: { result: StoredResult; judged: Pick<ChangeReport, 'verdict' | 'basis' | 'detectable' | 'detectablePercent' | 'changePercent' | 'difference' | 'base'> }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  if (judged.verdict === 'unknown_error' || judged.detectable == null) return null
  const earlier = earlierComparable(data.results, result)
  const literature = judged.basis === 'published' ? publishedErrorFor(result, ratingContextOf(data.profile), earlier) : null
  const limit = formatLimit(result.testSlug, judged, locale)
  return (
    <span className="block text-[11px] text-ink-muted" data-testid="judged-limit">
      {literature ? t('development.limit.published', { limit }) : t('development.limit.own', { limit, count: earlier.length })}
      {literature && (
        <>
          {' '}
          {t(`development.literature.${literature.id}`)}{' '}
          <a href={`https://doi.org/${literature.source.doi}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {literature.source.title}
          </a>
          . {t('development.literature.caution')}
        </>
      )}
    </span>
  )
}
