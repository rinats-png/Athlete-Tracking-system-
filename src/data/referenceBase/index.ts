import { EINTRAEGE, REFERENZBASIS_VERSION } from './entries.generated.ts'
import { FUNDSTELLEN } from './sources.generated.ts'
import type { Referenzbasis } from './schema.ts'

/**
 * Versionierte Referenzbasis. Die Dateien `*.generated.ts` erzeugt
 * `scripts/buildReferenceBase.mjs` aus den geprüften Abrufen; Zahlen werden
 * dort nie von Hand geändert.
 *
 * An die Bewertung angebunden über `src/data/referencesBase.ts` — dort steht
 * je Gruppe, ob sie eine Stufe trägt, nur orientiert oder gesperrt ist.
 */
export const REFERENZBASIS: Referenzbasis = {
  version: REFERENZBASIS_VERSION,
  eintraege: EINTRAEGE,
  fundstellen: FUNDSTELLEN,
}

export type { Fundstelle, ReferenzEintrag, Referenzbasis } from './schema.ts'
