/**
 * Methode 12: Tempoverlust mit dem Schlitten, aus zwei Zeiten über dieselbe
 * Strecke. Bei gleicher Strecke kürzt sie sich heraus:
 * Verlust = 1 − (Zeit ohne ÷ Zeit mit).
 *
 * Das ist das mittlere Tempo, nicht das Höchsttempo. Es gibt bewusst keine
 * Zielzone und keinen Lastvorschlag; dafür ist keine Regel geprüft (Regel 11).
 */
export type SledLoss = { state: 'open' } | { state: 'faster' } | { state: 'ok'; percent: number }

export function sledLoss(freeS: number | null, sledS: number | null): SledLoss {
  if (freeS == null || sledS == null || !(freeS > 0) || !(sledS > 0) || !Number.isFinite(freeS) || !Number.isFinite(sledS)) return { state: 'open' }
  // Mit Schlitten schneller: vertauscht oder verschiedene Strecken.
  if (sledS < freeS) return { state: 'faster' }
  return { state: 'ok', percent: (1 - freeS / sledS) * 100 }
}
