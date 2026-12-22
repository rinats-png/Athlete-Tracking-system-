import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'
import type { ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenElapsedS, isForgotten, workoutElapsedS } from '@/domain/activeWorkout'
import { formatClock } from '@/domain/workoutClock'
import { useTicker } from './useTicker'
import { useOtherAthlete } from './useOtherAthlete'

/**
 * «Training läuft» (Mockup Variante C): solange eine Einheit läuft, steht sie
 * über der Leiste auf jedem Bildschirm — mit Laufzeit und, beim Kraft-
 * training, der Satzpause. Ein Tipp führt zurück an die Stelle.
 * Nachgeladen von der App-Hülle, nur wenn eine Einheit läuft.
 */
export default function ActiveWorkoutBar({ workout }: { workout: ActiveWorkout }) {
  const { t } = useTranslation()
  const now = useTicker(true, 1000)
  const owner = useOtherAthlete(workout)
  // Vergessen (3 h ohne Aktivität): keine Stundenzahlen weiter, nur die erfasste Zeit — gesichert wird gleich (`useForgottenWorkout`).
  const elapsed = isForgotten(workout, now) ? forgottenElapsedS(workout) : workoutElapsedS(workout, now)
  const rest = workout.restEnd != null && workout.restEnd > now ? Math.ceil((workout.restEnd - now) / 1000) : null
  const restFromLogger = (() => {
    const d = workout.data as { logger?: { restEnd?: number | null } } | null
    const end = d?.logger?.restEnd
    return end != null && end > now ? Math.ceil((end - now) / 1000) : null
  })()
  const restLeft = rest ?? restFromLogger
  return (
    <>
      {/* Rechts bleibt Platz für den Aktionsknopf (ActionOrb). */}
      <div className="h-16" aria-hidden />
      <div className="fixed right-20 left-3 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.5rem)] z-30 mx-auto max-w-xl lg:bottom-4" data-testid="active-workout-bar">
        {/* Reduzierte Glasfläche (Bereiche.md): ruhig über dem Inhalt, grüner Punkt = läuft. */}
        <div className="nav-glass flex min-h-15 items-center gap-3 rounded-[var(--radius-card)] py-2 pr-2 pl-4 text-ink">
          <span className={cn('size-2.5 shrink-0 rounded-full', workout.pausedAt != null ? 'bg-[var(--k-signal-note)]' : 'bg-[var(--k-green)] shadow-[0_0_0_4px_color-mix(in_oklab,var(--k-green)_22%,transparent)]')} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{workout.pausedAt != null ? t('workout.bar.paused', { time: formatClock(elapsed) }) : t('workout.bar.running', { time: formatClock(elapsed) })}</p>
            <p className="truncate text-[12.5px] text-ink-secondary">{owner.title}{restLeft != null ? ` · ${t('workout.bar.rest', { time: formatClock(restLeft) })}` : ''}</p>
          </div>
          <Link to={workout.path} onClick={owner.open} data-testid="active-workout-back" className="k-action inline-flex min-h-11 items-center px-4 text-[14px] font-semibold">{t('workout.bar.back')}</Link>
        </div>
      </div>
    </>
  )
}
