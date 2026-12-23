import { Component, Suspense, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { isChunkLoadError } from '@/lib/chunkError'

/**
 * Ein Teil, der auf einem offenen Bildschirm nachlädt (Timer, Kamera). Kommt
 * er nicht an, bleibt der Bildschirm stehen: darauf kann eine ungespeicherte
 * Eingabe sein. Neu geladen wird nur auf Wunsch. Andere Fehler gehen weiter.
 *
 * `onDismiss`: der Teil wurde ausdrücklich geöffnet; der Hinweis liegt dann oben
 * über dem Bildschirm und lässt sich schliessen. Sonst steht er im Textfluss.
 */
export class LoadablePart extends Component<{ children: ReactNode; onDismiss?: () => void }, { error: unknown }> {
  state = { error: null as unknown }
  static getDerivedStateFromError(error: unknown) {
    return { error }
  }
  render() {
    const { error } = this.state
    if (!error) return <Suspense fallback={null}>{this.props.children}</Suspense>
    if (!isChunkLoadError(error)) throw error
    const { onDismiss } = this.props
    const dismiss = onDismiss && (() => {
      onDismiss()
      this.setState({ error: null })
    })
    return <PartMissing onDismiss={dismiss} />
  }
}

function PartMissing({ onDismiss }: { onDismiss?: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="alert" data-testid="part-missing" className={'border border-critical bg-plane px-3 py-2 text-[14px] text-ink ' + (onDismiss ? 'fixed inset-x-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[95] mx-auto max-w-md' : 'mb-4')}>
      <p>{t('app.routeError.part')}</p>
      <Button className="mt-2" variant="primary" size="sm" onClick={() => window.location.reload()}>
        {t('app.routeError.reload')}
      </Button>
      {onDismiss && (
        <Button className="ml-2 mt-2" variant="ghost" size="sm" onClick={onDismiss}>
          {t('actions.close')}
        </Button>
      )}
    </div>
  )
}
