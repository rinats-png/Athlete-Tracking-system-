import { useTranslation } from 'react-i18next'
import { Row, RowGroup } from '@/components/ui/Row'
import type { PlanMode } from '@/domain/planMode'
import type { PerformanceDimension } from '@/types/domain'

/**
 * Wege ohne berechneten Plan, jeder mit Begründung. Keiner ersetzt still einen
 * fehlenden Plan, und keiner setzt ein Abo voraus. Bei ausgeschaltetem
 * Planschalter erscheinen nur die Wege, die dann auch gehen (keine tote Kachel).
 */
export function PlanAlternatives({ mode, gap, proven = false, several = false }: { mode: PlanMode; gap: PerformanceDimension | null; proven?: boolean; several?: boolean }) {
  const { t } = useTranslation()
  const items = [
    { key: 'free', to: '/plan/frei', why: t('gate.alt.free.why') },
          { key: 'own', to: '/plan/eigen', why: t('gate.alt.own.why') },
    ...(mode === 'off' ? [] : [{ key: 'block', to: '/plan/programme', why: gap ? t(proven ? 'gate.alt.block.whyGap' : 'gate.alt.block.whyOrientation', { dimension: t(`dimensions.${gap}`) }) : t(several ? 'gate.alt.block.whySeveral' : 'gate.alt.block.why') }]),
    { key: 'external', to: '/bericht', why: t('gate.alt.external.why') },
  ]
  return (
    <div className="mt-4" data-testid="plan-alternatives">
      <RowGroup title={t('gate.alt.title')}>
        {items.map((i) => <Row key={i.key} to={i.to} title={t(`gate.alt.${i.key}.name`)} sub={i.why} />)}
      </RowGroup>
    </div>
  )
}
