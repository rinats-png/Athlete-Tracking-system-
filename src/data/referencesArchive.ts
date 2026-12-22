import { BASIS_REFERENCES } from './referencesBase.ts'
import { ruleIdOf, type ArchivedReference, type ReferenceEntry } from './referenceModel.ts'

const GRIFFKRAFT_VON = '2026-12-22T07:00'
const GRIFFKRAFT_BIS = '2026-12-22T19:00'

/**
 * Griffkraft vor der Bindung an die Körperhaltung. Die Zahlen sind dieselben
 * wie heute; geändert haben sich nur Bedingung, Bindung und Hinweis. Ob das
 * noch stimmt, prüft der Fingerabdruck je Stand (`staende.generated.ts`) bei
 * jedem Bau: ändert sich ein Wert, müssen die alten Fassungen hier ausgeschrieben werden.
 */
function ohneHaltung({ requires: _r, orientationOnly: _o, protocolNote: _n, ...entry }: ReferenceEntry): ArchivedReference {
  return { from: GRIFFKRAFT_VON, until: GRIFFKRAFT_BIS, entry }
}
function mitAltemHinweis(entry: ReferenceEntry): ArchivedReference {
  return {
    from: GRIFFKRAFT_VON,
    until: GRIFFKRAFT_BIS,
    entry: {
      ...entry,
      protocolNote: {
        de: 'Gilt für das Bezugsprotokoll im Messverfahren (sitzend, hydraulisches Dynamometer). Die Anleitung der App misst stehend; Werte sind nur eingeschränkt vergleichbar.',
        en: 'Applies to the reference protocol of the source (seated, hydraulic dynamometer). The app’s instructions measure standing; values are only partly comparable.',
      },
    },
  }
}

/**
 * Frühere Fassungen von Referenzregeln, damit eine gespeicherte Einordnung mit
 * dem Stand nachrechenbar bleibt, nach dem sie entstanden ist.
 *
 * WANN HIER ETWAS DAZUKOMMT: sobald sich an einer Regel etwas ändert, das am
 * Ergebnis steht (Werte, Grenzen, Gruppe, Bindung), oder sie wegfällt. Dann
 *   1. die bisherige Fassung unverändert hierher, `until` = neuer Stand,
 *   2. `REFERENCE_VERSION` hochsetzen,
 *   3. `npm run check:refbase -- --stand` hält den neuen Stand fest.
 * `npm run check:refbase` bricht ab, wenn einer der Schritte fehlt.
 *
 * NICHT HIERHER gehören Werte, deren Nutzung nicht erlaubt ist. Die 31
 * zurückgezogenen Altvergleiche (`referencesWithdrawn.ts`) stehen deshalb
 * bewusst ohne Zahlen da und sind nicht nachrechenbar.
 */
export const ARCHIVED_REFERENCES: ArchivedReference[] = [
  ...BASIS_REFERENCES.filter((e) => e.id!.startsWith('grip-dodds-')).map(ohneHaltung),
  ...BASIS_REFERENCES.filter((e) => e.id!.startsWith('grip-intl-')).map(mitAltemHinweis),
]

/** Die Fassung einer Regel zum Referenzstand `version`; null, wenn es sie nicht (mehr) mit Werten gibt. */
export function referenceAt(
  ruleId: string,
  version: string,
  active: readonly ReferenceEntry[],
  archive: readonly ArchivedReference[] = ARCHIVED_REFERENCES,
): ReferenceEntry | null {
  const former = archive.find((a) => ruleIdOf(a.entry) === ruleId && a.from <= version && version < a.until)
  return former?.entry ?? active.find((entry) => ruleIdOf(entry) === ruleId) ?? null
}
