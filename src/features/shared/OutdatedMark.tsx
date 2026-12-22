import { useTranslation } from 'react-i18next'
import { isOutdatedProtocol } from '@/domain/protocolRevision'
import type { StoredResult } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'

/** «Frühere Anleitung» an jedem gezeigten Wert, der nach einer überholten Anleitung gemessen ist. */
export function OutdatedMark({ result, className }: { result: Pick<StoredResult, 'testSlug' | 'protocol'>; className?: string }) {
  const { t } = useTranslation()
  if (!isOutdatedProtocol(result)) return null
  return (
    <span className={cn('block font-sans text-[11px] leading-snug font-normal tracking-normal text-ink-muted', className)} data-testid="outdated-mark">
      {t('protocol.outdatedShort')}
    </span>
  )
}
