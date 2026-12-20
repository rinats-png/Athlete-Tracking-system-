import { locateMoov, parseMp4Timing, type Mp4Timing } from '@/domain/mp4Timing'

/**
 * Zeitangaben einer Videodatei auf dem Gerät lesen (R12.10, Zeitbasis der
 * Laufanalyse). Gelesen wird nur der Kopf (`moov`), nicht das Bild; nichts
 * verlässt das Gerät. Größere Köpfe als {@link MAX_MOOV_BYTES} werden nicht
 * gelesen (dann ohne Containerangaben, die Auswertung läuft trotzdem).
 */
export const MAX_MOOV_BYTES = 32 * 1024 * 1024

export async function readVideoTiming(file: Blob): Promise<Mp4Timing | null> {
  try {
    const head = async (offset: number, length: number) => new Uint8Array(await file.slice(offset, offset + length).arrayBuffer())
    const at = await locateMoov(file.size, head)
    if (!at || at.length > MAX_MOOV_BYTES) return null
    return parseMp4Timing(await head(at.offset, at.length))
  } catch {
    return null
  }
}
