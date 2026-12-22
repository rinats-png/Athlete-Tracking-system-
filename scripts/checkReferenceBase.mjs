/**
 * Prüft die Referenzbasis vor dem Bau; bricht bei jedem Befund ab.
 * Lädt die TypeScript-Dateien direkt (Node ab 22.18).
 *
 *   node scripts/checkReferenceBase.mjs
 */
import { pruefeReferenzbasis, pruefeZurueckgezogen } from '../src/data/referenceBase/check.ts'
import { REFERENZBASIS } from '../src/data/referenceBase/index.ts'
import { WITHDRAWN_REFERENCES } from '../src/data/referencesWithdrawn.ts'

const fehler = [...pruefeReferenzbasis(REFERENZBASIS), ...pruefeZurueckgezogen(WITHDRAWN_REFERENCES, REFERENZBASIS)]
if (fehler.length) {
  console.error(`Referenzbasis: ${fehler.length} Befund(e)`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exit(1)
}
console.log(
  `Referenzbasis ${REFERENZBASIS.version}: ${REFERENZBASIS.eintraege.length} Einträge, ` +
    `${REFERENZBASIS.fundstellen.length} Fundstellen, ` +
    `${WITHDRAWN_REFERENCES.length} zurückgezogene Vergleichswerte, ohne Befund`,
)
