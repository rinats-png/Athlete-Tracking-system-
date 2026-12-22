import { EINTRAEGE, REFERENZBASIS_VERSION } from './entries.generated.ts'
import { FUNDSTELLEN } from './sources.generated.ts'
import type { Referenzbasis } from './schema.ts'

/**
 * Versionierte Referenzbasis. Die Dateien `*.generated.ts` erzeugt
 * `scripts/buildReferenceBase.mjs` aus den geprüften Abrufen; Zahlen werden
 * dort nie von Hand geändert.
 *
 * Noch nicht an die Bewertung angebunden.
 */
export const REFERENZBASIS: Referenzbasis = {
  version: REFERENZBASIS_VERSION,
  eintraege: EINTRAEGE,
  fundstellen: FUNDSTELLEN,
}

export type { Fundstelle, ReferenzEintrag, Referenzbasis } from './schema.ts'
