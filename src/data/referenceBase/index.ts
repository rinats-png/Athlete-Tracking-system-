import { EINTRAEGE, REFERENZBASIS_VERSION } from './entries.generated.ts'
import { FORSCHUNG_EINTRAEGE, FORSCHUNG_VERSION } from './forschung.generated.ts'
import { OPL_EINTRAEGE } from './openpowerlifting.ts'
import { OPL_STAND } from './openpowerlifting.generated.ts'
import { FUNDSTELLEN } from './sources.generated.ts'
import type { Referenzbasis } from './schema.ts'

/**
 * Versionierte Referenzbasis. Die Dateien `*.generated.ts` erzeugen
 * `scripts/buildReferenceBase.mjs` aus den geprüften Abrufen und
 * `scripts/buildReferenceBaseForschung.mjs` aus den beiden Lesungen in
 * `docs/forschung`, `scripts/buildOpenpowerlifting.mjs` aus der eigenen
 * Auswertung; Zahlen werden dort nie von Hand geändert.
 *
 * An die Bewertung angebunden über `src/data/referencesBase.ts` — dort steht
 * je Gruppe, ob sie eine Stufe trägt, nur orientiert oder gesperrt ist.
 */
export const REFERENZBASIS: Referenzbasis = {
  version: `${REFERENZBASIS_VERSION}+${FORSCHUNG_VERSION}+opl.${OPL_STAND}`,
  eintraege: [...EINTRAEGE, ...FORSCHUNG_EINTRAEGE, ...OPL_EINTRAEGE],
  fundstellen: FUNDSTELLEN,
}

export type { Fundstelle, ReferenzEintrag, Referenzbasis } from './schema.ts'
