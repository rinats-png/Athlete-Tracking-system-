import { useTranslation } from 'react-i18next'
import { incomparableReason } from '@/domain/protocolMatch'
import { isOutdatedProtocol } from '@/domain/protocolRevision'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Welche Messungen eines Tests in Kurve und Vergleich fehlen — und warum:
 * nach früherer Anleitung gemessen oder unter anderen Bedingungen
 * (Methode, Last, Strecke …) oder mit nichts vergleichbar. Ohne ausgelassene Messung steht nichts da.
 */
export function ExcludedNote({ results, comparable, className }: { results: StoredResult[]; comparable: StoredResult[]; className?: string }) {
  const { t } = useTranslation()
  if (comparable.length === 0) return null
  const shown = new Set(comparable.map((r) => r.id))
  const left = results.filter((r) => r.testSlug === comparable[0].testSlug && r.score != null && !shown.has(r.id))
  const renewed = !isOutdatedProtocol(comparable[0])
  const outdated = renewed ? left.filter(isOutdatedProtocol).length : 0
  // Mit nichts vergleichbar ist nicht «anders gemessen».
  const unfit = left.filter((r) => !(renewed && isOutdatedProtocol(r)) && incomparableReason(r) != null).length
  const other = left.length - outdated - unfit
  // Nach heutiger Regel ohne Wert: nicht stillschweigend weglassen.
  const dropped = results.filter((r) => r.testSlug === comparable[0].testSlug && r.score == null && 'formerly' in r).length
  if (left.length === 0 && dropped === 0) return null
  return (
    <div className={className}>
      {dropped > 0 && <p data-testid="history-dropped">{t('history.dropped', { count: dropped })}</p>}
      {outdated > 0 && <p data-testid="protocol-excluded">{t('protocol.excluded')}</p>}
      {other > 0 && <p data-testid="history-protocol">{t('historyHome.otherProtocol', { count: other })}</p>}
      {unfit > 0 && <p data-testid="history-not-comparable">{t('protocol.notComparableLeft', { count: unfit })}</p>}
    </div>
  )
}
