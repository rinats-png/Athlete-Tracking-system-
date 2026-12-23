import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { PlanLockedNotice } from '@/features/plan/PlanLockedNotice'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/** Ganze Seite (Block, Heute, Kalender, eigener Plan) zu einem gesperrten Plan. */
export function PlanLockedPage({ title, block, onPause, children }: { title: string; block: StoredTrainingBlock; onPause?: () => void; children?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div>
      <ScreenHeader eyebrow={t('planHub.eyebrow')} title={title} />
      <PlanLockedNotice block={block} onPause={onPause} />
      {children}
    </div>
  )
}
