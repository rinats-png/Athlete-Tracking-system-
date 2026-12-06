import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Utensils } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES } from '@/data/visuals'
import { FuelPlanned } from '@/features/fuel/FuelPlanned'
import { FuelHub } from '@/features/nutrition/FuelingPanels'
import { entryOn, rollingMean, toDay } from '@/domain/diary'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planEnabled } from '@/domain/planMode'
import { openSessionsOn } from '@/domain/trainingBlock'

/**
 * Fuel: Verpflegung, Flüssigkeit und Erholung nach Disziplin (docs/fuel.md).
 *
 * Eigener Bereich in der unteren Leiste. Die Mahlzeiten und der Tagesbedarf
 * bleiben in der Ernährung; von hier führt eine Karte dorthin und zurück.
 * Die Schranke (Pro) sitzt an der Route.
 */
export function FuelScreen() {
  const { t } = useTranslation()
  const { diary, trainingBlocks } = useAppData()
  const today = toDay(new Date())
  const weight = entryOn(diary, today)?.weightKg ?? rollingMean(diary, 'weightKg', today, 7).mean
  const activeBlock = planEnabled() ? trainingBlocks.find((block) => block.status === 'active') : undefined
  const sessions = activeBlock ? openSessionsOn(activeBlock, today) : []

  return (
    <>
      <ScreenHeader eyebrow={t('fuel.eyebrow')} title={t('fuel.title')} intro={t('fuel.intro')} image={AREA_IMAGES.fuel} />
      <FuelPlanned sessions={sessions} />
      <Panel className="mb-5">
        <Link to="/ernaehrung" data-testid="fuel-to-nutrition" className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-sunken">
          <Utensils size={20} aria-hidden className="shrink-0 text-accent-text" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-ink-secondary">{t('fuel.mealsLabel')}</span>
            <span className="block text-[15px] font-semibold">{t('fuel.mealsLink')}</span>
          </span>
          <ArrowRight size={18} aria-hidden className="shrink-0" />
        </Link>
      </Panel>
      <FuelHub day={today} weightKg={weight ?? null} sessions={sessions} />
    </>
  )
}
