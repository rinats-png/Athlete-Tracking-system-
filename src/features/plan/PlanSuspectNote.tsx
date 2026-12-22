import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSuspectReferences } from '@/features/library/useLibrary'
import { planSuspicion } from '@/domain/planSuspect'

/** Drei Beispiele reichen als Beleg; der Rest als Zahl, sonst füllt der Hinweis den Bildschirm. */
const short = (items: string[], separator: string) => items.slice(0, 3).join(separator) + (items.length > 3 ? ` (+${items.length - 3})` : '')

/** Hinweis an einer Plandatei, die der frühere Export verfälscht hat. Nur ein Hinweis: nichts wird gesperrt oder gelöscht. */
export function PlanSuspectNote({ plan, testId }: { plan: unknown; testId: string }) {
  const { t } = useTranslation()
  const references = useSuspectReferences()
  const found = useMemo(() => (references ? planSuspicion(plan, references) : null), [plan, references])
  if (!found) return null
  return (
    <div role="note" className="mt-2 rounded-md border border-accent px-3 py-2 text-[13px]" data-testid={testId}>
      <p className="font-semibold">{t('planSuspect.title')}</p>
      {found.conditioning.length > 0 && <p>{t('planSuspect.conditioning', { sessions: short(found.conditioning, ', ') })}</p>}
      {found.dose.length > 0 && <p>{t('planSuspect.dose', { items: short(found.dose.map((d) => `${d.exercise}: ${d.now} ← ${d.original}`), ' · ') })}</p>}
      <p className="text-[12px] text-ink-secondary">{t('planSuspect.action')}</p>
    </div>
  )
}
