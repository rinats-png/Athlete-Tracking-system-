import { useTranslation } from 'react-i18next'
import type { BuiltInId } from '@/data/builtInMethods'
import { builtInMethod } from '@/domain/builtInMethods'
import { cn } from '@/lib/utils'
import { MethodClassInfo } from './MethodClassInfo'

/**
 * Eingebaute Methoden dort, wo man ihnen begegnet: Name, Einordnung und
 * Kurztext mit den Grenzen der Quellen. `open` zeigt den Kurztext ohne Antippen.
 */
export function BuiltInMethodNotes({ ids, testId, open = false, className }: { ids: readonly BuiltInId[]; testId: string; open?: boolean; className?: string }) {
  const { t } = useTranslation()
  if (ids.length === 0) return null
  return (
    <div className={cn('space-y-3', className)} data-testid={testId}>
      {ids.map((id) => {
        const note = t(`method.builtIn.${id}.note`)
        return (
          <div key={id}>
            <p className="text-[13px] text-ink-secondary"><span className="font-semibold text-ink">{t(`method.builtIn.${id}.name`)}</span>{open && <>: {note}</>}</p>
            <MethodClassInfo name={t(`method.builtIn.${id}.name`)} method={builtInMethod(id)} testId={`${testId}-${id}`} note={open ? undefined : note} template={false} className="mt-1" />
          </div>
        )
      })}
    </div>
  )
}
