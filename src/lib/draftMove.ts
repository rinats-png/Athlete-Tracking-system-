import { storedUser } from '@/lib/supabase/session'

/**
 * Begonnene Eingaben (`features/tests/runDraft.ts`) ziehen mit der Person: Ist der leere Platzhalter eines frischen Geräts
 * ihr gewichen oder gab ihr der Abgleich eine neue Kennung, lägen sie sonst unter einer Kennung, die niemand mehr öffnet.
 * `to: null`: noch offen, wem sie gehören; dann bleiben sie liegen. Was die Person dort selbst schon hat, bleibt.
 * Nur in diesem Tab und nur für das angemeldete Konto.
 */
export function moveDrafts(moves: [from: string, to: string | null][]): void {
  const owner = storedUser()?.id ?? ''
  try {
    for (const [from, to] of moves) {
      if (to == null || to === from) continue
      for (const key of Object.keys(sessionStorage)) {
        const [head, person, ...rest] = key.split('|')
        if (person !== from || !/^kydon\.draft\.(test|checkin|observation)\./.test(head) || !head.endsWith(`.${owner}`)) continue
        const next = [head, to, ...rest].join('|')
        if (sessionStorage.getItem(next) == null) sessionStorage.setItem(next, sessionStorage.getItem(key)!)
        sessionStorage.removeItem(key)
      }
    }
  } catch {
    // Ohne Sitzungsspeicher gibt es keine Entwürfe.
  }
}
