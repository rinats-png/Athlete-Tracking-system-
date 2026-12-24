import type { ReactNode } from 'react'
import { useLocale } from '@/features/shared/useLocale'
import { RowThumb } from '@/components/ui/Row'
import { testThumbImage } from '@/data/testImages'
import { getTest } from '@/data/testCatalog'
import { formatResultValue } from '@/lib/resultView'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredResult } from '@/lib/store/localStore'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'

/** Wert gross, Einheit halb so gross. */
export function BigValue({ result, className }: { result: StoredResult; className?: string }) {
  const locale = useLocale()
  const { data } = useAppData()
  const text = formatResultValue(result, locale, data.profile.unitSystem)
  const cut = text.lastIndexOf('\u00a0')
  return (
    <span className={cn('font-display leading-none font-semibold tracking-[-0.02em] tabular-nums whitespace-nowrap', className)}>
      {cut < 0 ? text : text.slice(0, cut)}
      {cut >= 0 && <span className="text-[max(12px,0.5em)] font-medium tracking-normal">{text.slice(cut)}</span>}
    </span>
  )
}

/** Kopf einer Testzeile: Bild, Name, darunter eine Angabe, der Wert rechts. */
export function TestHead({ result, sub, valueClass }: { result: StoredResult; sub: ReactNode; valueClass?: string }) {
  const locale = useLocale()
  const slug = result.testSlug
  return (
    <span className="flex items-center gap-3">
      <RowThumb image={testThumbImage(slug)} />
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 flex-[1_1_7rem]">
          <span className="block text-[15px] leading-snug font-semibold tracking-[-0.01em] hyphens-auto [overflow-wrap:anywhere]">{pick(getTest(slug)?.name, locale) ?? slug}</span>
          <span className="mt-0.5 block text-[13px] text-ink-secondary">{sub}</span>
        </span>
        <BigValue result={result} className={cn('ml-auto text-[20px]', valueClass)} />
      </span>
    </span>
  )
}
