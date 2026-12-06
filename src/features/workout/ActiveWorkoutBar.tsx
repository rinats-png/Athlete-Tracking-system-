import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Pause, Play, Timer } from 'lucide-react'
import type { ActiveWorkout } from '@/domain/activeWorkout'
import { forgottenElapsedS, isForgotten, workoutElapsedS } from '@/domain/activeWorkout'
import { formatClock } from '@/domain/workoutClock'
import { useTicker } from './useTicker'

/**
 * «Training läuft» (Mockup Variante C): solange eine Einheit läuft, steht sie
 * über der Leiste auf jedem Bildschirm — mit Laufzeit und, beim Kraft-
 * training, der Satzpause. Ein Tipp führt zurück an die Stelle.
 * Nachgeladen von der App-Hülle, nur wenn eine Einheit läuft.
 */
export default function ActiveWorkoutBar({ workout }: { workout: ActiveWorkout }) {
  const { t } = useTranslation()
  const now = useTicker(true, 1000)
  // Vergessen (3 h ohne Aktivität): keine Stundenzahlen weiter, nur die erfasste Zeit — gesichert wird gleich (`useForgottenWorkout`).
  const elapsed = isForgotten(workout, now) ? forgottenElapsedS(workout) : workoutElapsedS(workout, now)
  const rest = workout.restEnd != null && workout.restEnd > now ? Math.ceil((workout.restEnd - now) / 1000) : null
  const restFromLogger = (() => {
    const data = workout.data as { logger?: { restEnd?: number | null; restPausedAt?: number | null } } | null
    const end = data?.logger?.restEnd
    const from = data?.logger?.restPausedAt ?? now
    return end != null && end > from ? Math.ceil((end - from) / 1000) : null
  })()
  const restLeft = rest ?? restFromLogger
  return (
    <>
      {/* Rechts bleibt Platz für den Aktionsknopf (ActionOrb). */}
      <div className="h-16" aria-hidden />
      <div className="scope-dark fixed right-20 left-3 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.5rem)] z-30 mx-auto max-w-xl lg:bottom-4" data-testid="active-workout-bar">
        <div className="flex min-h-15 items-center gap-2 rounded-xl border border-line-strong bg-surface py-2 pr-2 pl-3">
          {restLeft != null ? <Timer className="shrink-0 text-energy" size={17} aria-hidden /> : workout.pausedAt != null ? <Pause className="shrink-0 text-ink-secondary" size={17} aria-hidden /> : <Play className="shrink-0 text-accent-text" size={17} aria-hidden />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{workout.pausedAt != null ? t('workout.bar.paused', { time: formatClock(elapsed) }) : t('workout.bar.running', { time: formatClock(elapsed) })}</p>
            <p className="truncate text-[12px] text-ink-secondary">{workout.title}{restLeft != null ? ` · ${t('workout.bar.rest', { time: formatClock(restLeft) })}` : ''}</p>
          </div>
          <Link to={workout.path} data-testid="active-workout-back" className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-accent bg-accent px-3 text-[14px] font-semibold text-accent-ink">{t('workout.bar.back')}</Link>
        </div>
      </div>
    </>
  )
}
