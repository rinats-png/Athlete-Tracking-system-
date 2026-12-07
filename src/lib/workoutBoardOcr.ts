import { WORKOUT_BOARD_LIMITS, workoutBoardRows } from '@/domain/workoutBoard'

type NativeTextDetector = { detect(image: HTMLImageElement): Promise<unknown> }
type NativeTextDetectorConstructor = new () => NativeTextDetector

const RECOGNITION_TIMEOUT_MS = 8_000
export type BoardOcrResult = { kind: 'text'; text: string } | { kind: 'ocrEmpty' | 'ocrFailed' | 'ocrLimit' }

function nativeTextDetector() {
  const { TextDetector } = globalThis as typeof globalThis & { TextDetector?: NativeTextDetectorConstructor }
  return typeof TextDetector === 'function' ? TextDetector : null
}

export function boardOcrAvailable(): boolean {
  return nativeTextDetector() != null
}

function reviewText(result: unknown): BoardOcrResult {
  if (!Array.isArray(result)) return { kind: 'ocrFailed' }
  if (result.length > WORKOUT_BOARD_LIMITS.lines) return { kind: 'ocrLimit' }
  const chunks: string[] = []
  let length = 0
  for (const entry of result) {
    if (entry == null || typeof entry.rawValue !== 'string') return { kind: 'ocrFailed' }
    if (entry.rawValue.length > WORKOUT_BOARD_LIMITS.characters) return { kind: 'ocrLimit' }
    const chunk = entry.rawValue.trim().replace(/\r\n?/g, '\n')
    if (/[\u0000-\u0008\u000b-\u001f\u007f]/u.test(chunk)) return { kind: 'ocrFailed' }
    if (!chunk) continue
    length += chunk.length + Number(chunks.length > 0)
    if (length > WORKOUT_BOARD_LIMITS.characters) return { kind: 'ocrLimit' }
    chunks.push(chunk)
  }
  if (!chunks.length) return { kind: 'ocrEmpty' }
  const text = chunks.join('\n')
  if (!workoutBoardRows(text)) return { kind: 'ocrLimit' }
  return { kind: 'text', text }
}

/** Opt-in Browserfunktion am bereits lokal dekodierten Vorschaubild. */
export async function recognizeBoardImage(image: HTMLImageElement, signal: AbortSignal): Promise<BoardOcrResult> {
  const Detector = nativeTextDetector()
  if (!Detector || !image.complete || !image.naturalWidth || signal.aborted) return { kind: 'ocrFailed' }
  let deadline: ReturnType<typeof setTimeout> | undefined
  let stop: () => void = () => undefined
  const interruption = new Promise<BoardOcrResult>((resolve) => {
    stop = () => resolve({ kind: 'ocrFailed' })
    deadline = setTimeout(stop, RECOGNITION_TIMEOUT_MS)
    signal.addEventListener('abort', stop, { once: true })
  })
  try {
    const recognition = new Detector().detect(image).then(reviewText)
    return await Promise.race([recognition, interruption])
  } catch {
    return { kind: 'ocrFailed' }
  } finally {
    clearTimeout(deadline)
    signal.removeEventListener('abort', stop)
  }
}
