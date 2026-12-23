import { lazy, useEffect, useSyncExternalStore } from 'react'
import { loadExtra } from '@/i18n'
import { LoadablePart } from './LoadablePart'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { useAppData } from '@/lib/store/AppDataProvider'

const Notice = lazy(() => Promise.all([import('./GonePersonNotice'), loadExtra()]).then(([m]) => ({ default: m.GonePersonNotice })))

/**
 * Ob es etwas zu sagen oder zu entscheiden gibt: die gewählte Person ist nicht mehr
 * da, eine Eingabe wurde abgewiesen, oder für die laufende Einheit ist noch offen,
 * wem sie gehört.
 */
export function useGoneNotice(): boolean {
  const { gone, refusedGone } = useAppData()
  const workout = useActiveWorkout()
  return gone.shown != null || refusedGone != null || workout?.undecided === true || workout?.parent?.undecided === true
}

/** Wie viele Vollbilder ihn gerade selbst zeigen. */
let covering = 0
const watchers = new Set<() => void>()
const cover = (by: number) => {
  covering += by
  watchers.forEach((tell) => tell())
}
const watch = (tell: () => void) => {
  watchers.add(tell)
  return () => void watchers.delete(tell)
}

/**
 * Hinweis über jedem Bildschirm: die gewählte Person gibt es im Bestand nicht mehr
 * (`domain/goneAthletes.ts`). Ein Vollbild, das ihn verdeckt, zeigt ihn selbst
 * (`onTop`); darunter steht er dann nicht noch einmal.
 */
export function GoneNotice({ onTop = false }: { onTop?: boolean }) {
  const covered = useSyncExternalStore(watch, () => covering > 0)
  useEffect(() => {
    if (!onTop) return
    cover(1)
    return () => cover(-1)
  }, [onTop])
  if (covered && !onTop) return null
  return (
    <LoadablePart>
      <Notice />
    </LoadablePart>
  )
}
