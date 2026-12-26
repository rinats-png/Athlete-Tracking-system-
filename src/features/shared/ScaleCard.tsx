import { useTranslation } from 'react-i18next'
import { Panel } from '@/components/ui/Panel'
import { cn } from '@/lib/utils'

const STEPS = [1, 2, 3, 4, 5]

/**
 * Skala 1–5 als eigene Karte (Entwurf 055/071): Name links, «4 von 5» rechts.
 * Gleiche Regeln wie `TapScale` (Radiogruppe, zweites Antippen hebt auf, keine
 * Farbe je Stufe). `onPick` ersetzt die Radiogruppe durch einfache Tasten, wenn
 * das Antippen erst in einen Dialog führt.
 */
export function ScaleCard({ label, value, onChange, onPick, lowLabel, highLabel, testId }: {
  label: string
  value: number | null
  onChange?: (next: number | null) => void
  onPick?: (next: number) => void
  lowLabel?: string
  highLabel?: string
  testId?: string
}) {
  const { t } = useTranslation()
  return (
    <Panel className="px-[17px] pt-3.5 pb-3.5" data-testid={testId}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-[15px] font-bold">{label}</span>
        <span className="text-[13px] font-bold tabular-nums">{value == null ? '–' : t('observation.ofMax', { value, max: 5 })}</span>
      </p>
      <div role={onPick ? 'group' : 'radiogroup'} aria-label={label} className="mt-2.5 grid grid-cols-5 gap-1 min-[360px]:gap-[7px]">
        {STEPS.map((step) => {
          const on = value === step
          return (
            <button
              key={step}
              type="button"
              role={onPick ? undefined : 'radio'}
              aria-checked={onPick ? undefined : on}
              aria-pressed={onPick ? on : undefined}
              aria-label={`${label}: ${step}`}
              onClick={() => (onPick ? onPick(step) : onChange?.(on ? null : step))}
              className={cn('min-h-11 rounded-[13px] text-[13px] font-bold tabular-nums', on ? 'bg-[var(--k-pick)] text-[var(--k-pick-ink)] forced-colors:border-2' : 'bg-[var(--k-faint)] text-ink')}
            >
              {step}
            </button>
          )
        })}
      </div>
      {(lowLabel || highLabel) && (
        <p className="mt-1 flex justify-between text-[12px] text-ink-secondary">
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </p>
      )}
    </Panel>
  )
}
