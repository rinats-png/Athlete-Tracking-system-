import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getTest } from '@/data/testCatalog'
import { assessQuality, type QualityPerson } from '@/domain/dataQuality'
import { incomparableReason } from '@/domain/protocolMatch'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Messungen ohne Wert stehen in keiner Tabelle und keiner Kurve — hier stehen
 * sie mit Grund. Mit `unranked` auch jene mit Wert, die mit nichts
 * vergleichbar sind.
 */
export function WithoutValueList({ results, profile, unranked, className }: { results: StoredResult[]; profile?: QualityPerson; unranked?: boolean; className?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const without = results.filter((r) => r.score == null || (unranked && incomparableReason(r) != null))
  if (without.length === 0) return null
  return (
    <ul className={`divide-y divide-line ${className ?? ''}`} data-testid="history-without-value">
      {without.map((r) => (
        <li key={r.id} className="px-4 py-2.5">
          <Link to={`/ergebnis/${r.id}`} className="block min-h-11 text-[13px]">
            {pick(getTest(r.testSlug)?.name, locale) ?? r.testSlug} · {formatDate(r.performedAt, locale)} · {r.score == null ? '—' : formatResultValue(r, locale)}
          </Link>
          <p className="text-[11px] text-warning">{r.score == null ? assessQuality(r, profile).reasons.map((k) => t(k)).join(' ') : t(incomparableReason(r)!)}</p>
        </li>
      ))}
    </ul>
  )
}
