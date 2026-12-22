import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DecimalInput } from '@/components/ui/DecimalInput'
import { MethodField } from '@/features/shared/MethodField'
import { VariantFields } from '@/features/shared/VariantFields'
import { variantFieldsOf } from '@/domain/testVariants'
import { methodChoicesFor } from '@/data/protocolV1'
import { hasErrors, valueIssues } from '@/domain/validation'
import type { TestDefinition } from '@/data/testCatalog'

/**
 * Dunkle Eingabekarte: eine Person, ein Wert, eine Taste. Schreibt über
 * denselben Weg wie der Gruppentest (`useStationSave`); die Karte wird je
 * Person und Station neu aufgebaut, damit nie ein Wert bei der falschen
 * Person landet.
 */
export function StationEntryCard({
  number,
  name,
  stationLabel,
  test,
  blocked,
  method,
  onMethod,
  variant,
  onVariant,
  onSave,
  onAbsent,
}: {
  number: string
  name: string
  stationLabel: string
  test: TestDefinition
  blocked: boolean
  method: string | null
  onMethod: (method: string | null) => void
  variant: Record<string, number | null>
  onVariant: (key: string, value: number | null) => void
  onSave: (value: number) => void
  onAbsent?: () => void
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState<number | null>(null)
  const issues = valueIssues(test, test.primaryMetric, value)
  const errors = issues.filter((i) => i.severity === 'error')
  const ready = value != null && !hasErrors(issues) && !blocked

  return (
    <form
      className="deep-card p-5 sm:p-6"
      data-testid="station-entry"
      aria-label={t('testDay.entry')}
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onSave(value)
      }}
    >
      <p className="eyebrow">{t('testDay.entry')} / {number}</p>
      <p className="mt-2 text-[28px] leading-tight font-bold tracking-[-0.02em] [overflow-wrap:anywhere] hyphens-auto" data-testid="station-entry-name">{name}</p>
      <p className="mt-2 text-[14px] text-[color:var(--k-deep-soft)]">{stationLabel}</p>

      {methodChoicesFor(test.slug).length > 0 && (
        <div className="mt-4 rounded-[18px] bg-surface p-3 text-ink">
          <MethodField slug={test.slug} value={method} onChange={onMethod} />
        </div>
      )}

      {variantFieldsOf(test.slug).length > 0 && (
        <div className="mt-4 rounded-[18px] bg-surface p-3 text-ink">
          <VariantFields slug={test.slug} values={variant} onChange={onVariant} />
        </div>
      )}

      <label className="mt-4 flex items-baseline justify-center gap-2 rounded-[20px] border border-white/30 px-4 py-4 focus-within:border-[color:var(--k-deep-accent)] focus-within:outline-3 focus-within:outline-[color:var(--k-deep-accent)]">
        <span className="sr-only">{t('testDay.valueLabel', { unit: test.primaryUnit })}</span>
        <DecimalInput
          value={value}
          step={0.1}
          disabled={blocked}
          aria-invalid={errors.length > 0 || undefined}
          onValue={setValue}
          placeholder="—"
          size={5}
          className="readout min-h-14 w-full min-w-0 bg-transparent text-right text-[52px] leading-none font-bold outline-none placeholder:text-white/45"
        />
        <span aria-hidden className="w-1/3 shrink-0 text-[22px] font-semibold [overflow-wrap:anywhere]">{test.primaryUnit}</span>
      </label>
      {errors.length > 0 && (
        <p role="alert" className="mt-2 text-[13px] font-semibold text-[#FFD9A0]">{errors.map((i) => t(i.messageKey, i.values)).join(' · ')}</p>
      )}
      {blocked && <p role="status" className="mt-2 text-[13px] text-[#FFD9A0]">{t('kiosk.blocked')}</p>}

      <Button type="submit" variant="primary" size="lg" className="mt-4 w-full [overflow-wrap:anywhere]" disabled={!ready} data-testid="station-entry-save">
        {t('testDay.saveFor', { name })}
        <ArrowRight size={18} aria-hidden className="shrink-0" />
      </Button>
      {onAbsent && (
        <button type="button" onClick={onAbsent} className="mt-2 min-h-11 w-full text-center text-[15px] underline-offset-4 hover:underline" data-testid="station-entry-absent">
          {t('testDay.markAbsent')}
        </button>
      )}
    </form>
  )
}
