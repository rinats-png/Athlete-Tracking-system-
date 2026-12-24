import { daysSince } from '@/domain/diary'
import { TEST_MAX_AGE_DAYS, DEFAULT_TEST_MAX_AGE_DAYS } from '@/data/coachSettings'
import { type MaxAgeSettings, type MaxAgeSource, clampMaxAge } from './testMaxAge'

/** Teil von `testMaxAge.ts`, den der Start nicht braucht. Von dort weitergereicht. */

export const EMPTY_MAX_AGE: MaxAgeSettings = { defaultDays: null, perTest: {} }

export function resolveMaxAge(
  slug: string,
  settings: MaxAgeSettings = EMPTY_MAX_AGE,
  productPerTest: Record<string, number> = TEST_MAX_AGE_DAYS,
): { days: number; source: MaxAgeSource } {
  const own = clampMaxAge(settings.perTest[slug])
  if (own != null) return { days: own, source: 'test' }
  const product = productPerTest[slug]
  if (product != null && Number.isFinite(product) && product > 0) return { days: product, source: 'product_test' }
  const def = clampMaxAge(settings.defaultDays)
  if (def != null) return { days: def, source: 'default' }
  return { days: DEFAULT_TEST_MAX_AGE_DAYS, source: 'product' }
}

/** Standard für alle Tests, der gerade gilt. */
export function effectiveDefault(settings: MaxAgeSettings = EMPTY_MAX_AGE): number {
  return clampMaxAge(settings.defaultDays) ?? DEFAULT_TEST_MAX_AGE_DAYS
}

/** Standard setzen; null setzt auf den Standard des Produkts zurück. */
export function withDefaultMaxAge(settings: MaxAgeSettings, days: unknown): MaxAgeSettings {
  return { ...settings, defaultDays: clampMaxAge(days) }
}

/** Wert für einen Test setzen; null (oder keine Zahl) setzt ihn zurück. */
export function withTestMaxAge(settings: MaxAgeSettings, slug: string, days: unknown): MaxAgeSettings {
  const perTest = { ...settings.perTest }
  const v = clampMaxAge(days)
  if (v == null) delete perTest[slug]
  else perTest[slug] = v
  return { ...settings, perTest }
}

/** Ob eine Messung ihr Höchstalter überschritten hat — die eine Stelle dafür. */
export function zuAlt(result: { testSlug: string; performedAt: string }, asOf: Date, settings?: MaxAgeSettings): boolean {
  return daysSince(result.performedAt, asOf) > resolveMaxAge(result.testSlug, settings).days
}
