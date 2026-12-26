import { audioContext } from '@/lib/endSignal'

/**
 * Fest eingebaute Ansagen (docs/stimmen.md): eine weibliche und eine männliche
 * Stimme in allen 8 Sprachen, als kurze Tondateien unter `public/voice`.
 *
 * WARUM DATEIEN STATT SPRACHAUSGABE: die Systemstimme klingt je Gerät anders,
 * fehlt auf manchen Android-Geräten in der gewählten Sprache ganz und
 * spricht auf iOS nur, solange der Bildschirm an ist. Die Dateien klingen
 * überall gleich und laufen ohne Netz, sobald sie einmal geladen sind
 * (Service Worker, Zwischenspeicher `voice`).
 *
 * BAUKASTEN: ganze Sätze für das Feste («Pause», «Letzte Runde»), Zahlen 1–50
 * und drei Wörter («Runde», «Intervall», «Kilometer»), die vor eine Zahl
 * gestellt werden. Was der Baukasten nicht kann (Zahl über 50, andere
 * Sekundenzahl), spricht wie bisher die Systemstimme.
 */

export const VOICE_LANGS = ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'] as const
export type VoiceLang = (typeof VOICE_LANGS)[number]
export type VoiceKind = 'f' | 'm' | 'system'

export const PHRASES = [
  'go', 'rest', 'jogRest', 'done', 'allIntervals', 'last100', 'lastRound', 'halfway',
  'last3', 'last5', 'last10', 'nextSet', 'nextExercise', 'restOver', 'start', 'saved',
  'paused', 'resumed', 'faster', 'slower', 'onPace',
] as const
export type PhraseId = (typeof PHRASES)[number]
export const MAX_NUMBER = 50

/** Was angesagt wird — unabhängig von Sprache und Stimme. */
export type Cue =
  | { phrase: PhraseId }
  | { number: number }
  | { round: number }
  | { interval: number }
  | { km: number }
  | { lastSeconds: number }

/** Die Dateien (ohne Endung) einer Ansage, oder null, wenn der Baukasten sie nicht kann. */
export function cueClips(cue: Cue): string[] | null {
  const n = (v: number) => (Number.isInteger(v) && v >= 1 && v <= MAX_NUMBER ? `n${v}` : null)
  if ('phrase' in cue) return [cue.phrase]
  if ('number' in cue) return n(cue.number) ? [n(cue.number)!] : null
  if ('round' in cue) return n(cue.round) ? ['wRound', n(cue.round)!] : null
  if ('interval' in cue) return n(cue.interval) ? ['wInterval', n(cue.interval)!] : null
  if ('km' in cue) return n(cue.km) ? ['wKm', n(cue.km)!] : null
  return cue.lastSeconds === 3 || cue.lastSeconds === 5 || cue.lastSeconds === 10 ? [`last${cue.lastSeconds}`] : null
}

/** Alle Dateien einer Sprache und Stimme (zum Vorladen). */
export function allClips(): string[] {
  return [...PHRASES, 'wRound', 'wInterval', 'wKm', ...Array.from({ length: MAX_NUMBER }, (_, i) => `n${i + 1}`)]
}

export function voiceLang(locale: string): VoiceLang | null {
  const l = locale.slice(0, 2).toLowerCase()
  const lang = l === 'no' ? 'nb' : l
  return (VOICE_LANGS as readonly string[]).includes(lang) ? (lang as VoiceLang) : null
}

const KIND_KEY = 'kydon.workout.voiceKind'

export function voiceKind(): VoiceKind {
  try {
    const v = localStorage.getItem(KIND_KEY)
    return v === 'm' || v === 'system' ? v : 'f'
  } catch {
    return 'f'
  }
}

export function setVoiceKind(kind: VoiceKind): void {
  try {
    localStorage.setItem(KIND_KEY, kind)
  } catch {
    // ohne Speicher gilt die Wahl nur bis zum Neuladen
  }
}

const clipUrl = (lang: VoiceLang, kind: 'f' | 'm', id: string) => `/voice/${lang}/${kind}/${id}.mp3`

const buffers = new Map<string, Promise<AudioBuffer | null>>()

function load(url: string): Promise<AudioBuffer | null> {
  const ctx = audioContext()
  if (!ctx) return Promise.resolve(null)
  let p = buffers.get(url)
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => (b ? ctx.decodeAudioData(b) : null))
      .catch(() => null)
    p.then((b) => {
      if (!b) buffers.delete(url)
    })
    buffers.set(url, p)
  }
  return p
}

/** Lädt die Ansagen einer Sprache im Hintergrund (nach dem Start-Tipp). */
export function preloadVoice(locale: string): void {
  const lang = voiceLang(locale)
  const kind = voiceKind()
  if (!lang || kind === 'system') return
  for (const id of allClips()) void load(clipUrl(lang, kind, id))
}

let playing: AudioBufferSourceNode[] = []

/**
 * Spielt eine Ansage; false, wenn das nicht geht (Systemstimme gewählt,
 * Sprache fehlt, Baukasten kann es nicht, kein Audiokontext, Datei fehlt).
 */
export async function playCue(cue: Cue, locale: string): Promise<boolean> {
  const lang = voiceLang(locale)
  const kind = voiceKind()
  const ids = cueClips(cue)
  const ctx = audioContext()
  if (!lang || kind === 'system' || !ids || !ctx) return false
  const parts = await Promise.all(ids.map((id) => load(clipUrl(lang, kind, id))))
  if (parts.some((b) => !b)) return false
  for (const s of playing) {
    try {
      s.stop()
    } catch {
      // schon zu Ende
    }
  }
  playing = []
  let at = ctx.currentTime + 0.02
  for (const b of parts as AudioBuffer[]) {
    const src = ctx.createBufferSource()
    src.buffer = b
    src.connect(ctx.destination)
    src.start(at)
    playing.push(src)
    at += b.duration + 0.04
  }
  return true
}
