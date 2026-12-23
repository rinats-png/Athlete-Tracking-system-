import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import type { StoredTrainingBlock } from '@/lib/store/localStore'
import { uniqueCompletions } from '@/domain/trainingBlock'

/**
 * Mehrere laufende Pläne: der Mensch wählt, welcher weiterläuft; die anderen
 * pausieren und bleiben mit allen Einheiten erhalten. Pausierte Pläne lassen
 * sich hier jederzeit fortsetzen.
 */
export function PlanChoice() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { trainingBlocks, continueTrainingBlock } = useAppData()
  const running = trainingBlocks.filter((b) => b.status === 'active')
  const paused = trainingBlocks.filter((b) => b.status === 'paused')
  const several = running.length > 1
  const list = several ? running : paused
  if (list.length === 0) return null
  const name = (b: StoredTrainingBlock) => b.name || t(`plan.phase.${b.phase}`)
  return (
    <Panel className="mb-4" data-testid={several ? 'plan-choice' : 'plan-paused'}>
      <div className="px-4 pt-4">
        <h2 className="text-[17px] font-semibold">{t(several ? 'planChoice.title' : 'planChoice.pausedTitle')}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{t(several ? 'planChoice.body' : running.length > 0 ? 'planChoice.pausedSwap' : 'planChoice.pausedBody')}</p>
      </div>
      <ul className="px-4 pb-2">
        {list.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-2 first:border-t-0">
            <div className="min-w-0 flex-1">
              <p className="font-medium break-words">{name(b)}</p>
              <p className="text-[12px] text-ink-secondary">{t('planChoice.line', { date: formatDate(`${b.startDay}T12:00:00Z`, locale), weeks: b.weeks, done: uniqueCompletions(b).length })}</p>
            </div>
            <Button type="button" size="sm" variant="outline" aria-label={`${t('planChoice.continue')}: ${name(b)}`} data-testid={`plan-continue-${b.id}`} onClick={() => continueTrainingBlock(b.id)}>
              {t('planChoice.continue')}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
