import type { ComponentType } from 'react'

/**
 * «Heute» schon vor dem ersten Bild holen (nur beim Trainer): kommt der
 * Bildschirm erst beim Rendern, deckt React ihn rund 0,3 s später auf. Das
 * Teilpaket fordert `vorab.js` gleichzeitig mit dem Startpaket an.
 */
let fertig: ComponentType | null = null

/** Wartet höchstens `grenzeMs`; danach lädt die Startseite es wie jeden Bildschirm. */
export function ladeCoachStart(grenzeMs = 800): Promise<unknown> {
  return Promise.race([
    import('./CoachToday').then((m) => (fertig = m.CoachToday), () => null),
    new Promise((r) => setTimeout(r, grenzeMs)),
  ])
}

export const coachStart = () => fertig
