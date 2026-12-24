import { useTranslation } from 'react-i18next'
import { incomparableReason } from '@/domain/protocolMatch'
import { isOutdatedProtocol } from '@/domain/protocolRevision'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Welche Messungen eines Tests in Kurve und Vergleich fehlen — und warum:
 * mit nichts vergleichbar (fehlende Vorgabe u. a.), nach früherer Anleitung
 * gemessen oder unter anderen Bedingungen (Methode, Last, Strecke …).
 * Ohne ausgelassene Messung steht nichts da.
 */
export function ExcludedNote({ results, comparable, className }: { results: StoredResult[]; comparable: StoredResult[]; className?: string }) {
  const { t } = useTranslation()
  if (comparable.length === 0) return null
  const shown = new Set(comparable.map((r) => r.id))
  const left = results.filter((r) => r.testSlug === comparable[0].testSlug && r.score != null && !shown.has(r.id))
  // Der eigene Grund geht vor: «anders gemessen» wäre bei fehlender Angabe falsch.
  const reasons = [...new Set(left.map(incomparableReason).filter((k) => k != null))]
  const rest = left.filter((r) => incomparableReason(r) == null)
  const renewed = !isOutdatedProtocol(comparable[0])
  const outdated = renewed ? rest.filter(isOutdatedProtocol).length : 0
  // Nach heutiger Regel ohne Wert: nicht stillschweigend weglassen.
  const dropped = results.filter((r) => r.testSlug === comparable[0].testSlug && r.score == null && 'formerly' in r).length
  if (left.length === 0 && dropped === 0) return null
  return (
    <div className={className}>
      {dropped > 0 && <p data-testid="history-dropped">{t('history.dropped', { count: dropped })}</p>}
      {reasons.map((k) => (
        // Mit Anzahl: der Grund allein läse sich, als gälte er dem gezeigten Wert.
        <p key={k} data-testid="history-incomparable">{t('history.leftOut', { count: left.filter((r) => incomparableReason(r) === k).length })} {t(k)}</p>
      ))}
      {outdated > 0 && <p data-testid="protocol-excluded">{t('protocol.excluded')}</p>}
      {rest.length > outdated && <p data-testid="history-protocol">{t('historyHome.otherProtocol', { count: rest.length - outdated })}</p>}
    </div>
  )
}
