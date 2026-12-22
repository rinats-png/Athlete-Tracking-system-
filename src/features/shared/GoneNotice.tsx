import { Suspense, lazy } from 'react'
import { loadExtra } from '@/i18n'

const Notice = lazy(() => Promise.all([import('./GonePersonNotice'), loadExtra()]).then(([m]) => ({ default: m.GonePersonNotice })))

/** Hinweis über jedem Bildschirm: die gewählte Person gibt es im Bestand nicht mehr (`domain/goneAthletes.ts`). */
export function GoneNotice() {
  return (
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  )
}
