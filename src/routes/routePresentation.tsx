import { Suspense, lazy, type ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { loadExtra } from '@/i18n'

export function RouteLoading() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" data-route-loading className="min-h-[40vh] py-6 text-sm text-ink-secondary">
      {t('terra.loading')}
    </div>
  )
}

export function RouteFailed() {
  const { t } = useTranslation()
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-5 py-10">
      <h1 className="kydon-title">{t('terra.routeError')}</h1>
      <p className="text-ink-secondary">{t('terra.routeErrorHint')}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="primary" onClick={() => window.location.reload()}>{t('terra.retry')}</Button>
        <Button asChild><a href="/">{t('nav.athleteToday')}</a></Button>
      </div>
    </main>
  )
}

export function screen<T extends Record<string, ComponentType>>(
  load: () => Promise<T>,
  name: keyof T & string,
) {
  // Der Zusatzteil des Wörterbuchs kommt mit dem ersten nachgeladenen
  // Bildschirm — vor dem Rendern, sonst stünden dort kurz die Schlüssel.
  const Lazy = lazy(() =>
    Promise.all([load(), loadExtra()]).then(([module]) => ({
      default: module[name] as ComponentType,
    })),
  )
  return (
    <Suspense fallback={<RouteLoading />}>
      <Lazy />
    </Suspense>
  )
}
