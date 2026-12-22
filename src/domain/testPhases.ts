import type { TestPhase } from '@/data/testCatalog'

/** Wo eine Testuhr mit Serien und Pausen gerade steht. */
export interface PhaseNow {
  index: number
  rest: boolean
  /** Nummer der laufenden Serie; in der Pause die der nächsten. */
  set: number
  sets: number
  /** Verbleibende Sekunden dieses Abschnitts. */
  left: number
}

/** Der Abschnitt zu einer verstrichenen Zeit; nach dem Ende null. */
export function phaseAt(phases: TestPhase[], elapsed: number): PhaseNow | null {
  const sets = phases.filter((p) => !p.rest).length
  let start = 0
  let set = 1
  for (const [index, phase] of phases.entries()) {
    const end = start + phase.seconds
    if (elapsed < end) return { index, rest: phase.rest === true, set, sets, left: end - Math.max(elapsed, start) }
    if (!phase.rest) set += 1
    start = end
  }
  return null
}
