import { createHash } from 'node:crypto'
import { ruleIdOf, type ArchivedReference, type ReferenceEntry, type WithdrawnReference } from '../referenceModel.ts'
import { referenceAt } from '../referencesArchive.ts'

/**
 * Prüft, dass jede je ausgelieferte Einordnung nachrechenbar bleibt. Läuft im
 * Build (`scripts/checkReferenceBase.mjs`) und in den Prüffällen; die App lädt
 * diese Datei nicht.
 *
 * Je Referenzstand hält `staende.generated.ts` zu jeder Regel einen
 * Fingerabdruck ihrer Fassung fest. Ändert sich eine Regel, stimmt er nicht
 * mehr — dann braucht es einen neuen Stand und die alte Fassung im Archiv.
 */

export interface Referenzstand {
  version: string
  /** Regelkennung → Fingerabdruck der Fassung. */
  regeln: Record<string, string>
}

/** Schlüssel sortiert, damit die Schreibreihenfolge nichts ausmacht; `undefined` fällt weg. */
function geordnet(wert: unknown): unknown {
  if (Array.isArray(wert)) return wert.map(geordnet)
  if (wert === null || typeof wert !== 'object') return wert
  return Object.fromEntries(
    Object.entries(wert)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => [k, geordnet(v)]),
  )
}

export const fingerabdruck = (entry: ReferenceEntry): string =>
  createHash('sha256').update(JSON.stringify(geordnet(entry))).digest('hex').slice(0, 16)

export function standVon(version: string, aktiv: readonly ReferenceEntry[]): Referenzstand {
  const regeln = aktiv.map((e): [string, string] => [ruleIdOf(e), fingerabdruck(e)]).sort(([a], [b]) => (a < b ? -1 : 1))
  return { version, regeln: Object.fromEntries(regeln) }
}

export interface Standpruefung {
  version: string
  aktiv: readonly ReferenceEntry[]
  staende: readonly Referenzstand[]
  archiv: readonly ArchivedReference[]
  zurueckgezogen: readonly Pick<WithdrawnReference, 'id' | 'ruleIds'>[]
}

export function pruefeStaende({ version, aktiv, staende, archiv, zurueckgezogen }: Standpruefung): string[] {
  const fehler: string[] = []
  const ohneWerte = new Set(zurueckgezogen.flatMap((w) => w.ruleIds))
  const heute = standVon(version, aktiv)
  if (Object.keys(heute.regeln).length !== aktiv.length) fehler.push('Referenzen: doppelte Regelkennung')

  staende.forEach((s, i) => {
    if (i > 0 && s.version <= staende[i - 1].version) fehler.push(`Stand ${s.version}: nicht nach ${staende[i - 1].version}`)
  })
  const letzter = staende.at(-1)
  if (letzter?.version !== version) {
    fehler.push(`Stand ${version} ist nicht festgehalten (npm run check:refbase -- --stand)`)
  } else {
    for (const id of new Set([...Object.keys(letzter.regeln), ...Object.keys(heute.regeln)])) {
      if (letzter.regeln[id] === heute.regeln[id]) continue
      const was = !letzter.regeln[id] ? 'neu' : !heute.regeln[id] ? 'entfernt' : 'geändert'
      fehler.push(`${id}: ${was} ohne neuen Referenzstand (REFERENCE_VERSION hochsetzen, alte Fassung nach referencesArchive.ts)`)
    }
  }

  // Jede Regel jedes früheren Stands muss in der damaligen Fassung auffindbar sein.
  for (const s of staende) {
    if (s.version === version) continue
    for (const [id, abdruck] of Object.entries(s.regeln)) {
      const damals = referenceAt(id, s.version, aktiv, archiv)
      if (!damals && ohneWerte.has(id)) continue
      if (!damals || fingerabdruck(damals) !== abdruck) fehler.push(`${id}: Fassung vom Stand ${s.version} fehlt im Archiv`)
    }
  }

  archiv.forEach((a, i) => {
    const id = ruleIdOf(a.entry)
    if (!(a.from < a.until && a.until <= version)) fehler.push(`${id}: Archivzeitraum ${a.from} bis ${a.until} ist unmöglich`)
    if (ohneWerte.has(id)) fehler.push(`${id}: ohne Werte zurückgezogen und zugleich mit Werten im Archiv`)
    if (archiv.some((b, j) => j < i && ruleIdOf(b.entry) === id && a.from < b.until && b.from < a.until)) {
      fehler.push(`${id}: Archivzeiträume überschneiden sich`)
    }
  })
  return fehler
}
