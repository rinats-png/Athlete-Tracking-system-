import { useTranslation } from 'react-i18next'
import { PAIR_METHODS } from '@/data/setFormats'
import { MethodClassInfo } from '@/features/shared/MethodClassInfo'
import { cn } from '@/lib/utils'

/** Supersatz und Kontrast dort, wo Übungen verbunden werden: ein Satz je Form und ihre Einordnung. */
export function PairMethodNotes({ testId, className }: { testId: string; className?: string }) {
  const { t } = useTranslation()
  return (
    <div className={cn('space-y-3', className)} data-testid={testId}>
      {PAIR_METHODS.map((m) => (
        <div key={m.id}>
          <p className="text-[13px] text-ink-secondary"><span className="font-semibold text-ink">{t(`method.pair.${m.id}.name`)}:</span> {t(`method.pair.${m.id}.about`)}</p>
          <MethodClassInfo name={t(`method.pair.${m.id}.name`)} method={m} testId={`${testId}-${m.id}`} className="mt-1" />
        </div>
      ))}
    </div>
  )
}
