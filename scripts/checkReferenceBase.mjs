/**
 * Prüft die Referenzbasis vor dem Bau; bricht bei jedem Befund ab.
 * Lädt die TypeScript-Dateien direkt (Node ab 22.18).
 *
 *   node scripts/checkReferenceBase.mjs           prüfen
 *   node scripts/checkReferenceBase.mjs --stand   neuen REFERENCE_VERSION-Stand festhalten, dann prüfen
 *
 * Ein festgehaltener Stand wird nie überschrieben.
 */
import { writeFileSync } from 'node:fs'
import { pruefeHerkunft, pruefeReferenzbasis, pruefeZurueckgezogen } from '../src/data/referenceBase/check.ts'
import { REFERENZBASIS } from '../src/data/referenceBase/index.ts'
import { pruefeStaende, standVon } from '../src/data/referenceBase/staende.ts'
import { REFERENZSTAENDE } from '../src/data/referenceBase/staende.generated.ts'
import { REFERENCE_VERSION } from '../src/data/referenceModel.ts'
import { REFERENCES } from '../src/data/references.ts'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive.ts'
import { WITHDRAWN_REFERENCES } from '../src/data/referencesWithdrawn.ts'

const staende = [...REFERENZSTAENDE]
if (process.argv.includes('--stand') && !staende.some((s) => s.version === REFERENCE_VERSION)) {
  staende.push(standVon(REFERENCE_VERSION, REFERENCES))
  writeFileSync(
    new URL('../src/data/referenceBase/staende.generated.ts', import.meta.url),
    `// Erzeugt von scripts/checkReferenceBase.mjs --stand. Nicht von Hand ändern.
import type { Referenzstand } from './staende.ts'

/** Fingerabdruck jeder Regel je Referenzstand; nur für Bauprüfung und Prüffälle. */
export const REFERENZSTAENDE: Referenzstand[] = ${JSON.stringify(staende, null, 2)}
`,
  )
  console.log(`Stand ${REFERENCE_VERSION} festgehalten`)
}

const fehler = [
  ...pruefeReferenzbasis(REFERENZBASIS),
  ...pruefeHerkunft(REFERENCES, REFERENZBASIS),
  ...pruefeZurueckgezogen(WITHDRAWN_REFERENCES, REFERENZBASIS),
  ...pruefeStaende({
    version: REFERENCE_VERSION,
    aktiv: REFERENCES,
    staende,
    archiv: ARCHIVED_REFERENCES,
    zurueckgezogen: WITHDRAWN_REFERENCES,
  }),
]
if (fehler.length) {
  console.error(`Referenzbasis: ${fehler.length} Befund(e)`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exit(1)
}
console.log(
  `Referenzbasis ${REFERENZBASIS.version}: ${REFERENZBASIS.eintraege.length} Einträge, ` +
    `${REFERENZBASIS.fundstellen.length} Fundstellen, ` +
    `${WITHDRAWN_REFERENCES.length} zurückgezogene Vergleichswerte, ` +
    `${staende.length} Referenzstände, ${ARCHIVED_REFERENCES.length} archivierte Fassungen, ohne Befund`,
)
