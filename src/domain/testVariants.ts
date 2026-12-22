import { REFERENCES } from '@/data/references'
import { VARIANT_CODES, type VariantKey } from '@/data/testVariants'
import { getTest, type TestField } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Messvarianten lesen (`data/testVariants.ts`). Getrennt wird nicht hier,
 * sondern im gemeinsamen Protokollschlüssel (`protocolMatch.ts`).
 */

type Measured = Pick<StoredResult, 'testSlug' | 'values'>

/** Die Variantenfelder eines Tests; leer, wo es nur eine Durchführung gibt. */
export const variantFieldsOf = (testSlug: string): TestField[] =>
  getTest(testSlug)?.fields.filter((f) => f.type === 'choice') ?? []

export const isVariantKey = (testSlug: string, key: string): boolean => variantFieldsOf(testSlug).some((f) => f.key === key)

/** Die angegebenen Varianten in der Reihenfolge des Katalogs. */
export function statedVariants(result: Measured): { key: string; value: number }[] {
  return variantFieldsOf(result.testSlug).flatMap(({ key, choices }) => {
    const value = result.values?.[key]
    return value != null && choices?.includes(value) ? [{ key, value }] : []
  })
}

/** Sprachneutral für den Export: `punchType=jab;bodySide=left`; leer ohne Angabe. */
export const variantExport = (result: Measured): string =>
  statedVariants(result).map(({ key, value }) => `${key}=${(VARIANT_CODES[key as VariantKey] as Record<number, string>)[value]}`).join(';')

/** Gleicher Text = gleiche Variante; unbekannt ist nur sich selbst gleich. */
export const variantKeyOf = (result: Measured): string =>
  variantFieldsOf(result.testSlug).map(({ key }) => result.values?.[key] ?? '').join('/')

/** Die Varianten dieses Tests aus einer Wertemenge, für Stationen mit einer Wahl für alle. */
export const variantValues = (testSlug: string, values: Record<string, number | null>): Record<string, number> =>
  Object.fromEntries(variantFieldsOf(testSlug).flatMap(({ key }) => (values[key] == null ? [] : [[key, values[key]]])))

/**
 * Die Varianten, für die es einen Vergleich mit Stufe oder Rang gibt. Die
 * Oberfläche schlägt sie vor; vorbelegt wird nichts.
 */
export function referencedChoices(testSlug: string, key: string): number[] {
  const wanted = REFERENCES.flatMap((e) =>
    e.testSlug === testSlug && !e.orientationOnly && e.requires?.values?.[key] != null ? [e.requires.values[key]] : [],
  )
  return [...new Set(wanted)]
}
