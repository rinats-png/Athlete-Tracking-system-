import { compareToEntry, REFERENCES, WITHHELD_REFERENCES } from '@/data/references'
import { directionOf } from '@/data/metricDirection'
import { REFERENCE_VERSION, ruleIdOf, type ReferenceEntry } from '@/data/referenceModel'
import { referenceAt } from '@/data/referencesArchive'
import { candidateOf, referenceStampOf, type Candidate, type RatingContext } from '@/domain/referenceSelection'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Gespeicherte Regelkennungen und frühere Fassungen. Eigene Datei, damit das
 * Archiv erst mit den Bildschirmen kommt, die eine alte Einordnung zeigen.
 */

const BY_RULE_ID: ReadonlyMap<string, ReferenceEntry> = /*@__PURE__*/ new Map(/*@__PURE__*/ REFERENCES.map((entry) => [ruleIdOf(entry), entry]))

/** Der Eintrag zu einer gespeicherten Regelkennung — null, wenn es ihn nicht mehr gibt. */
export function ruleById(ruleId: string): ReferenceEntry | null {
  return BY_RULE_ID.get(ruleId) ?? null
}

/**
 * Die Einordnung, wie sie beim Speichern galt — mit der damaligen Fassung der
 * Regel aus dem Archiv, nicht mit der heutigen Auswahl. Die Regel legt Gruppe,
 * Werte und Kennzahl fest; ein seither geändertes Profil spielt keine Rolle.
 *
 * null: kein Nachweis gespeichert, oder die Fassung steht nicht mehr mit
 * Werten im Bestand (`referencesArchive.ts`). Dann wird nichts geraten.
 */
export function formerRatingOf(result: StoredResult): Candidate | null {
  const stamp = result.reference
  if (!stamp || typeof stamp.ruleId !== 'string' || typeof stamp.referenceVersion !== 'string') return null
  // Trägt die Gruppe heute keinen Fremdvergleich mehr (zu klein, Personen mehrfach), wird auch der frühere nicht wiederholt.
  if (WITHHELD_REFERENCES.some((w) => w.reason === 'sample' && w.basisId === stamp.ruleId)) return null
  const entry = referenceAt(stamp.ruleId, stamp.referenceVersion, REFERENCES)
  // Die heutige Fassung gilt nur dort als damalige, wo der Bestand je Stand geprüft ist.
  if (entry && entry === ruleById(stamp.ruleId) && !checkedVersion(stamp.referenceVersion)) return null
  const value = entry ? (result.metrics[entry.metricKey] ?? result.values[entry.metricKey]) : undefined
  if (!entry || value == null || !Number.isFinite(value)) return null
  const direction = directionOf(result.testSlug, entry.metricKey)
  // Wie viele Personen die Gruppe zählt, ist oft erst später belegt worden; die Regel der Gruppengrössen gilt auch rückwirkend.
  const persons = REFERENCES.find((e) => ruleIdOf(e) === stamp.ruleId)?.persons ?? entry.persons ?? entry.source.n
  const comparison = compareToEntry(persons == null ? entry : { ...entry, persons }, value, direction)
  return comparison.shown ? candidateOf(comparison, entry.metricKey, direction, []) : null
}

/** Ab diesem Stand belegt der Fingerabdruck je Stand, dass jede geänderte Fassung im Archiv steht (`staende.generated.ts`). */
export const REFERENCES_CHECKED_SINCE = '2026-12-22T12:00'
const checkedVersion = (version: string) => version >= REFERENCES_CHECKED_SINCE && version <= REFERENCE_VERSION

/**
 * Gilt die Regel heute in derselben Fassung wie zum Stand `version`? Der
 * Referenzstand steigt mit jeder Änderung irgendeiner Regel; gemeldet wird nur
 * eine an der eigenen. Lässt es sich nicht belegen, gilt sie als geändert.
 */
function sameRuleAt(ruleId: string, version: string): boolean {
  return checkedVersion(version) && referenceAt(ruleId, version, REFERENCES) === ruleById(ruleId)
}

/**
 * Wie die gespeicherte Einordnung zur heutigen steht.
 *
 *   current       dieselbe Regel in derselben Fassung
 *   recalculated  heute gilt eine andere Regel oder eine andere Fassung
 *   withdrawn     die gespeicherte Regel gibt es nicht mehr («Regel zurückgezogen»)
 *   null          kein Nachweis gespeichert (ältere Ergebnisse)
 *
 * Wirft nie: eine unbekannte oder verstümmelte Kennung ist «zurückgezogen»,
 * kein Fehler — das Ergebnis selbst bleibt gültig und wird neu eingeordnet.
 */
export type ReferenceStampStatus = 'current' | 'recalculated' | 'withdrawn' | null

export function referenceStampStatus(result: StoredResult, context: RatingContext): ReferenceStampStatus {
  const stamp = result.reference
  if (!stamp || typeof stamp.ruleId !== 'string' || typeof stamp.referenceVersion !== 'string') return null
  if (!BY_RULE_ID.has(stamp.ruleId)) return 'withdrawn'
  const now = referenceStampOf(result, context)
  return now && now.ruleId === stamp.ruleId && sameRuleAt(stamp.ruleId, stamp.referenceVersion) ? 'current' : 'recalculated'
}
