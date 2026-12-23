import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getTest } from '@/data/testCatalog'
import { assessQuality, type QualityPerson } from '@/domain/dataQuality'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import type { StoredResult } from '@/lib/store/localStore'

/** Messungen ohne Wert stehen in keiner Tabelle und keiner Kurve — hier stehen sie mit Grund. */
export function WithoutValueList({ results, profile, className }: { results: StoredResult[]; profile?: QualityPerson; className?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const without = results.filter((r) => r.score == null)
  if (without.length === 0) return null
  return (
    <ul className={`divide-y divide-line ${className ?? ''}`} data-testid="history-without-value">
      {without.map((r) => (
        <li key={r.id} className="px-4 py-2.5">
          <Link to={`/ergebnis/${r.id}`} className="block min-h-11 text-[13px]">
            {pick(getTest(r.testSlug)?.name, locale) ?? r.testSlug} · {formatDate(r.performedAt, locale)} · —
          </Link>
          <p className="text-[11px] text-warning">{assessQuality(r, profile).reasons.map((k) => t(k)).join(' ')}</p>
        </li>
      ))}
    </ul>
  )
}
