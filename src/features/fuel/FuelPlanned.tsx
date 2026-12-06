import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planEnabled } from '@/domain/planMode'
import { openSessionsOn } from '@/domain/trainingBlock'
import { sessionName } from '@/features/plan/planText'

/**
 * Fuel und Plan verknüpft (Trainingsbereich Etappe 13): die heute geplanten
 * Einheiten stehen über der Verpflegung, damit klar ist, wofür gegessen und
 * getrunken wird. Die Karte nennt nur, was im Plan steht (Name, Dauer, wo eine
 * Regel sie festlegt); sie rechnet keine Mengen und gibt keine Empfehlung.
 */
export function FuelPlanned({ day }: { day: string }) {
  const { t } = useTranslation()
  const { trainingBlocks } = useAppData()
  if (!planEnabled()) return null
  const block = trainingBlocks.find((b) => b.status === 'active')
  const sessions = block ? openSessionsOn(block, day) : []
  if (sessions.length === 0) return null
  return (
    <Panel className="scope-stone kydon-data mb-5" data-testid="fuel-planned">
      <PanelHeader title={t('fuelPlan.title')} note={t('fuelPlan.sub')} />
      <ul className="divide-y divide-line px-4 pb-1">
        {sessions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-[15px]" data-testid={`fuel-planned-${s.id}`}>
            <span className="font-semibold">{sessionName(s, t)}</span>
            <span className="flex flex-wrap gap-x-3 text-[14px] text-ink-secondary">
              {s.plannedDurationMin != null && <span className="tabular-nums">{t('cal.minutes', { n: s.plannedDurationMin })}</span>}
              {s.highIntensity && <span>{t('cal.key')}</span>}
            </span>
          </li>
        ))}
      </ul>
      <Link to="/plan/heute" data-testid="fuel-to-player" className="flex min-h-12 items-center justify-between gap-3 border-t border-line px-4 py-3 text-[14px] text-accent-text">
        {t('fuelPlan.toPlayer')}
        <ArrowRight size={18} aria-hidden className="shrink-0" />
      </Link>
    </Panel>
  )
}
