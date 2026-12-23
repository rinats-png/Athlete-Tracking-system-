import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { QuickFilter } from '@/domain/testFilter'
import type { EquipmentId } from '@/data/equipment'
import type { AppLocale } from '@/types/domain'
import { cn } from '@/lib/utils'
import { EquipmentFilter } from './EquipmentFilter'

/** Inhalt der Filter: im Blatt (Telefon) und in der Seitenspalte (ab 1024 px) derselbe. */
export function CatalogFilter({ keys, counts, active, onToggle, onClear, owned, onOwned, locale }: {
  keys: readonly QuickFilter[]
  counts: Partial<Record<QuickFilter, number>>
  active: readonly QuickFilter[]
  onToggle: (key: QuickFilter) => void
  onClear: () => void
  owned: Set<EquipmentId>
  onOwned: (owned: Set<EquipmentId>) => void
  locale: AppLocale
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('shelf.filter')}>
        {keys.map((key) => {
          const on = active.includes(key)
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              data-testid={`filter-${key}`}
              onClick={() => onToggle(key)}
              className={cn('inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-4 text-left text-[14px] font-medium', on ? 'border-accent bg-accent-quiet font-semibold text-accent-text' : 'border-line bg-surface text-ink-secondary')}
            >
              {on && <Check size={15} aria-hidden />}
              {t(`shelf.quick.${key}`)}
              <span className="text-[12px] text-ink-muted tabular-nums">{counts[key] ?? 0}</span>
            </button>
          )
        })}
      </div>
      {active.length > 0 && <Button variant="ghost" size="sm" onClick={onClear}>{t('shelf.clear')}</Button>}
      <div className="border-t border-line pt-4">
        <EquipmentFilter owned={owned} onChange={onOwned} locale={locale} />
      </div>
    </div>
  )
}
