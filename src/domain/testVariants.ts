import { VARIANT_ASKED_WHEN, VARIANT_CODES, VARIANT_NOT_SEPARATING, VARIANT_ONLY_WITH, type VariantKey } from '@/data/testVariants'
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

/** Die Felder, die bei diesen Angaben überhaupt eine Bedeutung haben (`VARIANT_ONLY_WITH`). */
export const askedVariantFields = (testSlug: string, values: Record<string, number | null | undefined>): TestField[] =>
  variantFieldsOf(testSlug).filter(({ key }) => {
    const only = VARIANT_ONLY_WITH[key]
    if (VARIANT_ASKED_WHEN[key]?.(values) === false) return false
    return !only || only.values.includes(values[only.key] ?? NaN)
  })

/** Eine geänderte Angabe samt allem, was mit ihr seine Bedeutung verliert und deshalb geleert wird. */
export function variantChange(testSlug: string, values: Record<string, number | null | undefined>, key: string, value: number | null): Record<string, number | null> {
  const asked = new Set(askedVariantFields(testSlug, { ...values, [key]: value }).map((f) => f.key))
  const dropped = variantFieldsOf(testSlug).filter((f) => values[f.key] != null && !asked.has(f.key))
  return { [key]: value, ...Object.fromEntries(dropped.map((f) => [f.key, null])) }
}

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

/** Umkehrung von {@link variantExport}; was der Test nicht kennt, fällt weg. */
export function parseVariants(testSlug: string, text: string): Record<string, number> {
  const fields = variantFieldsOf(testSlug)
  return Object.fromEntries(
    text.split(';').flatMap((part) => {
      const [key, code] = part.split('=')
      const field = fields.find((f) => f.key === key)
      const value = field?.choices?.find((c) => (VARIANT_CODES[key as VariantKey] as Record<number, string>)[c] === code)
      return value == null ? [] : [[key, value]]
    }),
  )
}

/**
 * Die Angabe, wie sie im Vergleich zählt: wo die Frage nichts beschreibt (Zählweise bei der festen
 * Vorschrift des Tragetests), gilt ein trotzdem gespeicherter Wert als nicht vorhanden.
 */
export const comparedVariant = (values: Record<string, number | null | undefined>, key: string): number | null =>
  VARIANT_ASKED_WHEN[key]?.(values) === false ? null : (values[key] ?? null)

/** Gleicher Text = gleiche Variante; unbekannt ist nur sich selbst gleich. */
export const variantKeyOf = (result: Measured): string =>
  variantFieldsOf(result.testSlug).filter(({ key }) => !VARIANT_NOT_SEPARATING.has(key)).map(({ key }) => comparedVariant(result.values ?? {}, key) ?? '').join('/')

/** Die Varianten dieses Tests aus einer Wertemenge, für Stationen mit einer Wahl für alle. */
export const variantValues = (testSlug: string, values: Record<string, number | null>): Record<string, number> =>
  Object.fromEntries(variantFieldsOf(testSlug).flatMap(({ key }) => (values[key] == null ? [] : [[key, values[key]]])))
