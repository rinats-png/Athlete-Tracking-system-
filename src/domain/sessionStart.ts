import type { StoredPlannedSession } from '@/lib/store/localStore'

/**
 * Womit eine geplante Einheit gestartet wird: Lauf-Intervalle nach Strecke,
 * Intervalle nach Zeit (Rundenuhr) oder ein freier Lauf.
 *
 * Gelesen wird die Beschreibung der Bibliotheks-Einheit («6 × 800 m, Pause
 * 400 m Trab», «6 × 30 s zügig / 90 s locker», «3 × 6 min schwellig, Pause
 * 2 min»). Was sich nicht eindeutig lesen lässt, wird nicht geraten: dann
 * steht die Zahl leer bzw. der Plantext als Hinweis daneben, und der Mensch
 * stellt sie ein. Eine Pause nach Strecke («400 m Trab») hat keine Zeit — der
 * Lauf-Tracker beendet Pausen nach Zeit, also bleibt sie offen und der
 * Plantext steht dabei.
 */

export type StartSuggestion =
  | { kind: 'run_intervals'; reps: number; workM: number; restS: number | null; planText: string }
  | { kind: 'clock_intervals'; rounds: number; workS: number; restS: number; planText: string }
  | { kind: 'run_free'; minutes: number | null; planText: string }

const RUN_MODALITIES = /^(LAUFEN|LAUF|LAUFEN_ODER_RAD|WETTKAMPF)$/
const num = (s: string) => Number(s.replace(',', '.'))
// «Pause» in den acht Sprachen der Bibliothek (die Beschreibung kommt übersetzt, `domain/libraryI18n`).
const PAUSE = /(?:Pause|rest|récup(?:ération)?|repos|pausa|descanso|pauze|rust|hvile|vila|paus)\s*(\d+(?:[.,]\d+)?)\s*(s|sek|min)\b/i
const seconds = (v: string, unit: string) => Math.round(num(v) * (unit.startsWith('min') ? 60 : 1))

/** Reine Lesart einer Beschreibung; `modality` entscheidet zwischen Lauf und Uhr. */
export function parseConditioning(description: string, modality: string, durationMin: number | null): StartSuggestion | null {
  const text = description.replace(/\s+/g, ' ').trim()
  const isRun = RUN_MODALITIES.test(modality)

  // N × M m (Strecke), optional «Pause X s|min»
  const dist = text.match(/(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(m|km)\b/i)
  if (dist && isRun) {
    const workM = Math.round(num(dist[2]) * (dist[3].toLowerCase() === 'km' ? 1000 : 1))
    const pause = text.match(PAUSE)
    return { kind: 'run_intervals', reps: Number(dist[1]), workM, restS: pause ? seconds(pause[1], pause[2].toLowerCase()) : null, planText: text }
  }

  // N × X s|min … / Y s|min  oder  N × X min …, Pause Y min
  const timed = text.match(/(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(s|sek|min)\b/i)
  if (timed) {
    const rest = text.match(/\/\s*(\d+(?:[.,]\d+)?)\s*(s|sek|min)\b/i) ?? text.match(PAUSE)
    const workS = seconds(timed[2], timed[3].toLowerCase())
    // «je 2×30 s» bei Mobilität ist keine Intervalluhr.
    if (workS >= 5 && !/^MOBILIT/.test(modality)) return { kind: 'clock_intervals', rounds: Number(timed[1]), workS, restS: rest ? seconds(rest[1], rest[2].toLowerCase()) : 0, planText: text }
  }

  if (isRun) return { kind: 'run_free', minutes: durationMin, planText: text }
  return null
}

/** Die Startvorschläge einer Einheit, je Konditionsteil einer, ohne Doppelte. */
export function startSuggestions(session: Pick<StoredPlannedSession, 'blocks'>): StartSuggestion[] {
  const out: StartSuggestion[] = []
  for (const b of session.blocks) {
    if (b.type !== 'library_conditioning') continue
    const s = parseConditioning(b.description, b.modality, b.durationMin)
    if (s && !out.some((x) => JSON.stringify(x) === JSON.stringify(s))) out.push(s)
  }
  return out
}

/** Nur Rückwege in den Player sind erlaubt — kein offener Sprung irgendwohin. */
export const safeBack = (back: string | null): string | null => (back && (back === '/plan/frei' || /^\/plan\/heute(\?[\w=&%.|:-]*)?$/.test(back)) ? back : null)
