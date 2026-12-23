import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Einstieg in die Suche: sieht aus wie ein Suchfeld und öffnet den Suchbildschirm. */
export function SearchEntry({ testId = 'search-entry', className }: { testId?: string; className?: string }) {
  const { t } = useTranslation()
  return (
    <Link to="/suche" data-testid={testId} className={cn('flex min-h-12 items-center gap-2.5 rounded-pill border border-glass-border bg-surface-raised px-4 text-[15px] text-ink-muted shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]', className)}>
      <Search size={18} aria-hidden className="shrink-0" />
      <span className="min-w-0 py-1.5 leading-snug">{t('search.placeholder')}</span>
    </Link>
  )
}

