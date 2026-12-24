import { Suspense, lazy } from 'react'
import { useTranslation } from 'react-i18next'
import { loadExtra } from '@/i18n'

/** Der eine Satz im Startpaket: steht, bis der Hinweis geladen ist, und auch, wenn das ohne Netz nicht geht. */
function Short() {
  const { t } = useTranslation()
  return (
    <p role="status" data-testid="sync-attention" data-kind="otherAccount" className="mb-4 rounded-[var(--radius-sm)] border border-warning/35 bg-warning/10 px-3 py-2 text-[13px] text-ink-secondary">
      {t('syncAttention.otherAccount')}
    </p>
  )
}

const Notice = lazy(() =>
  Promise.all([import('./ForeignStoreNotice'), loadExtra()])
    .then(([m]) => ({ default: m.ForeignStoreNotice }))
    .catch(() => ({ default: Short })),
)

/** Hinweis über jedem Bildschirm: der Bestand hier gehört einem anderen Konto (`lib/store/foreignStore.ts`). */
export function ForeignStoreNotice({ link }: { link?: boolean }) {
  return (
    <Suspense fallback={<Short />}>
      <Notice link={link} />
    </Suspense>
  )
}
