import { useTranslation } from 'react-i18next'
import type { PerformanceDimension } from '@/types/domain'

/**
 * Schwerpunkt wählen (P9): Sind mehrere Achsen offen, wählt die App keine vor.
 * Die Knöpfe stehen in der Reihenfolge des Profils.
 */
export function FocusChips({ options, value, onToggle }: { options: PerformanceDimension[]; value: PerformanceDimension[]; onToggle: (d: PerformanceDimension) => void }) {
  const { t } = useTranslation()
  return (
    <fieldset data-testid="focus-chips">
      <legend className="label-tag">{t('plan.focus.title')}</legend>
      <p className="mt-1 text-[13px] text-ink-secondary">{t('plan.focus.hint')}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={value.includes(d)}
            onClick={() => onToggle(d)}
            className={`min-h-11 max-w-full rounded-pill border px-4 text-[13px] font-semibold ${value.includes(d) ? 'border-transparent bg-accent text-accent-ink' : 'border-line text-ink'}`}
          >
            {t(`dimensions.${d}`)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
