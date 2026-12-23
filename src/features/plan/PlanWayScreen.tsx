import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Lock } from 'lucide-react'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { planMode } from '@/domain/planMode'
import { adviceMode } from '@/lib/adviceMode'
import { exerciseThumbUrl } from '@/data/exerciseImages'
import { cn } from '@/lib/utils'

/**
 * Weg zum Plan: fertiger Plan (alle Pläne und Vorlagen an einem Ort), eigener
 * Plan oder berechnet aus belegten Regeln.
 */
const WAYS: { key: string; image: string; to: string | null }[] = [
  { key: 'library', image: 'kettlebell_swing', to: '/plan/programme' },
  { key: 'own', image: 'back_squat', to: '/plan/eigen' },
  { key: 'computed', image: 'treadmill', to: '/plan/pruefung' },
]

export function PlanWayScreen() {
  const { t } = useTranslation()
  if (planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'off') return <EmptyState title={t('plan.title')} body={t('plan.off')} />
  const computes = adviceMode() !== 'off'
  const [first, ...rest] = computes ? WAYS : WAYS.filter((w) => w.key !== 'computed')
  const status = (w: (typeof WAYS)[number]) => t(w.to ? 'planWay.available' : 'planWay.soon')
  // Der erste Weg (fertige Pläne) ist der Blickfang als breite Fotofläche;
  // die übrigen stehen ruhig als Zeilen mit kleinem Motiv darunter.
  const hero = (
    <PhotoCard image={exerciseThumbUrl(first.image)} className={cn('min-h-[200px] gap-1 p-5', !first.to && 'opacity-80')}>
      <span className="inline-flex w-fit min-h-6 items-center rounded-pill bg-[color-mix(in_oklab,var(--k-image-ink)_16%,transparent)] px-2.5 text-[12px]">{status(first)}</span>
      <p className="mt-1 flex items-center gap-1.5 text-[24px] leading-tight font-semibold">
        {!first.to && <Lock size={16} aria-hidden />}
        {t(`planWay.${first.key}.title`)}
      </p>
      <p className="max-w-[80%] text-[14px] opacity-85">{t(`planWay.${first.key}.sub`)}</p>
      {first.to && <span aria-hidden className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-pill bg-[color-mix(in_oklab,var(--k-image-ink)_22%,transparent)]"><ChevronRight size={20} /></span>}
    </PhotoCard>
  )
  return (
    <div data-testid="plan-way">
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={t('planWay.title')} intro={computes ? t('planWay.intro') : undefined} />
      {first.to ? (
        <Link to={first.to} data-testid={`way-${first.key}`} className="block rounded-[var(--radius-card)]">{hero}</Link>
      ) : (
        <div data-testid={`way-${first.key}`} aria-disabled="true">{hero}</div>
      )}
      <RowGroup className="mt-3">
        {rest.map((w) => (
          <Row
            key={w.key}
            to={w.to ?? undefined}
            testId={`way-${w.key}`}
            lead={<RowThumb image={exerciseThumbUrl(w.image)} />}
            title={<span className="inline-flex items-center gap-1.5">{!w.to && <Lock size={14} aria-hidden />}{t(`planWay.${w.key}.title`)}</span>}
            sub={t(`planWay.${w.key}.sub`)}
            value={status(w)}
          />
        ))}
      </RowGroup>
      <p className="mt-4 text-[13px] text-ink-muted">{t('planWay.note')}</p>
    </div>
  )
}
