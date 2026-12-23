import { useTranslation } from 'react-i18next'
import { resultMark } from '@/domain/resultCaveats'
import type { StoredResult } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'

/** Vermerk an jedem gezeigten Wert, der nach einer überholten Anleitung gemessen oder mit nichts vergleichbar ist. */
export function OutdatedMark({ result, className }: { result: Pick<StoredResult, 'testSlug' | 'protocol' | 'values'>; className?: string }) {
  const { t } = useTranslation()
  const mark = resultMark(result)
  if (!mark) return null
  return (
    <span className={cn('block font-sans text-[11px] leading-snug font-normal tracking-normal text-ink-muted', className)} data-testid="outdated-mark">
      {t(mark)}
    </span>
  )
}
