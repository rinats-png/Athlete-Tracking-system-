import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Die Person, für die hier gearbeitet wird, ist verschwunden, ohne dass das an
 * diesem Fenster jemand wollte (`domain/goneAthletes.ts`). Der Hinweis sagt es
 * vor der Eingabe, und nach einer abgewiesenen, wo sie liegt. Weiter geht es
 * erst, wenn jemand sagt, mit wem.
 */
export function GonePersonNotice() {
  const { t } = useTranslation()
  const { gone, refusedGone, settle, store } = useAppData()
  const workout = useActiveWorkout()
  const unit = workout?.undecided === true || workout?.parent?.undecided === true
  const said = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    // Gespeichert wird oft weit unten auf der Seite: die Antwort muss zu sehen sein.
    if (refusedGone) said.current?.scrollIntoView({ block: 'center' })
  }, [refusedGone])

  const nameOf = (id: string | null) => (gone.people.find((p) => p.id === id)?.name ?? '').trim()
  const names = gone.last.filter((id) => id !== gone.shown).map(nameOf).filter(Boolean)
  const next = store.athletes.find((a) => a.id === store.activeAthleteId)?.name.trim()

  return (
    <div
      role="status"
      data-testid="gone-person"
      data-shown={gone.shown ?? ''}
      className="mb-4 space-y-2 rounded-[var(--radius-sm)] border border-warning/35 bg-warning/10 px-3 py-2 text-[13px] text-ink-secondary"
    >
      {gone.shown && <p>{t('sync.gone.shown', { name: nameOf(gone.shown) || t('sync.gone.unnamed') })}</p>}
      {unit && <p data-testid="gone-unit">{t('sync.gone.unit')}</p>}
      {refusedGone && (
        <p ref={said} role="alert" className="font-medium text-ink" data-testid="gone-refused" data-kept={refusedGone === 'kept' ? 'yes' : 'no'}>
          {!gone.shown && !unit && `${names.length > 0 ? t('sync.gone.absent', { names: names.join(', ') }) : t('sync.gone.unsure')} `}
          {t(refusedGone === 'blocked' ? 'sync.gone.blocked' : `sync.foreign.${refusedGone}`)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button type="button" size="sm" variant="outline" data-testid="gone-next" onClick={settle}>
          {(gone.shown || unit) && next ? t('sync.gone.next', { name: next }) : t('sync.gone.go')}
        </Button>
        {refusedGone === 'kept' && (
          <Link to="/profil#sync" className="inline-flex min-h-11 items-center font-medium text-accent-text underline underline-offset-2">
            {t('sync.foreign.copies')}
          </Link>
        )}
      </div>
    </div>
  )
}
