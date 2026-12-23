import { useTranslation } from 'react-i18next'
import { toAppLocale } from '@/i18n/locales'
import { formatInputNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

/**
 * Sichtbare Begründung, warum eine Eingabe wie «1.234,5» nicht zählt.
 * `className` blendet sie ein, solange das Feld daneben ungültig ist;
 * vorgelesen wird schon der Hinweis am Feld selbst.
 */
export function NumberHint({ className }: { className: string }) {
  const { t, i18n } = useTranslation()
  return (
    <p aria-hidden className={cn('mt-1 hidden text-[13px] font-semibold', className)} data-testid="number-hint">
      {t('validation.notANumber', { example: formatInputNumber(92.5, toAppLocale(i18n.resolvedLanguage)) })}
    </p>
  )
}
