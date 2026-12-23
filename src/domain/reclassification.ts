/** Eigene Datei, damit der Regelhinweis nicht die Testanleitungen ins Startpaket zieht. */
import { isOutdatedProtocol } from '@/domain/protocolRevision'
import { referenceStampStatus } from '@/domain/referenceHistory'
import type { RatingContext } from '@/domain/referenceSelection'
import type { StoredResult } from '@/lib/store/localStore'

export type Reclassification = 'recalculated' | 'withdrawn' | null

/**
 * Gilt noch die Regel, nach der beim Speichern eingeordnet wurde? Ohne
 * Stempel (Altbestand) lässt sich das nicht sagen — dann kein Hinweis.
 * Das Urteil selbst fällt an einer Stelle: `referenceStampStatus`.
 */
export function reclassification(result: StoredResult, context: RatingContext): Reclassification {
  // Frühere Anleitung: das sagt der Protokollhinweis, keine «zurückgezogene Regel».
  if (isOutdatedProtocol(result)) return null
  const status = referenceStampStatus(result, context)
  return status === 'current' ? null : status
}
