import { DEFAULT_TEST_MAX_AGE_DAYS, TEST_MAX_AGE_DAYS } from '@/data/coachSettings'

/**
 * Höchstalter einer Messung für den KYDON-Coach — einstellbar
 * (Entscheidung des Auftraggebers, 28.10.2026).
 *
 * Eine PRODUKTEINSTELLUNG, KEIN NORMWERT (`data/coachSettings.ts`). Wer sie
 * ändert, beantwortet für sich die Frage «zeigt diese Messung noch meinen
 * heutigen Stand?». Rein: keine Oberfläche, kein Speicher.
 *
 * Auflösung je Test, die erste Angabe gewinnt:
 *  1. eigener Wert für diesen Test (`perTest`);
 *  2. Wert des Produkts für diesen Test (`TEST_MAX_AGE_DAYS`, mit Grund im
 *     Code) — er hängt am Test und geht deshalb einem allgemeinen Standard vor;
 *  3. eigener Standard für alle Tests (`defaultDays`);
 *  4. Standard des Produkts (`DEFAULT_TEST_MAX_AGE_DAYS`, 120 Tage).
 *
 * Grenzen 14–730 Tage. Darunter wäre fast jede Messung nach zwei Wochen
 * «zu alt» und der Coach stünde dauernd still; darüber zählte eine Messung
 * aus dem vorletzten Jahr als heutiger Stand. Auch das sind
 * Produktfestlegungen. Eingaben außerhalb werden auf die Grenze gesetzt,
 * Bruchteile auf ganze Tage gerundet; was keine Zahl ist, gilt als «nicht
 * gesetzt».
 */

export const MAX_AGE_MIN_DAYS = 14
export const MAX_AGE_MAX_DAYS = 730

export interface MaxAgeSettings {
  /** Eigener Standard für alle Tests; null = Standard des Produkts. */
  defaultDays: number | null
  /** Eigener Wert je Test (Slug → Tage). */
  perTest: Record<string, number>
}

export type MaxAgeSource = 'test' | 'product_test' | 'default' | 'product'

export const EMPTY_MAX_AGE: MaxAgeSettings = { defaultDays: null, perTest: {} }

/** Ganze Tage innerhalb der Grenzen; null, wenn es keine Zahl ist. */
export function clampMaxAge(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n)) return null
  return Math.min(MAX_AGE_MAX_DAYS, Math.max(MAX_AGE_MIN_DAYS, Math.round(n)))
}

/** Gespeicherte Angaben bereinigen: Unbekanntes fällt weg, Zahlen in die Grenzen. */
export function cleanMaxAgeSettings(raw: unknown): MaxAgeSettings {
  if (!raw || typeof raw !== 'object') return { defaultDays: null, perTest: {} }
  const r = raw as { defaultDays?: unknown; perTest?: unknown }
  const perTest: Record<string, number> = {}
  if (r.perTest && typeof r.perTest === 'object') {
    for (const [slug, v] of Object.entries(r.perTest as Record<string, unknown>)) {
      const days = clampMaxAge(v)
      if (days != null && /^[a-z0-9_]{1,80}$/.test(slug)) perTest[slug] = days
    }
  }
  return { defaultDays: clampMaxAge(r.defaultDays), perTest }
}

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
