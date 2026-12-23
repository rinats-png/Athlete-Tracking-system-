import { getTest, type TestField } from '@/data/testCatalog'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Messvarianten lesen (`data/testVariants.ts`). Getrennt wird nicht hier,
 * sondern im gemeinsamen Protokollschlüssel (`protocolMatch.ts`).
 */

export type Measured = Pick<StoredResult, 'testSlug' | 'values'>

/** Die Variantenfelder eines Tests; leer, wo es nur eine Durchführung gibt. */
export const variantFieldsOf = (testSlug: string): TestField[] =>
  getTest(testSlug)?.fields.filter((f) => f.type === 'choice') ?? []

export const isVariantKey = (testSlug: string, key: string): boolean => variantFieldsOf(testSlug).some((f) => f.key === key)

// Erst mit den Bildschirmen gebraucht: `testVariantEntry.ts` (nicht von hier weiterreichen, sonst kommt es mit dem Start).
