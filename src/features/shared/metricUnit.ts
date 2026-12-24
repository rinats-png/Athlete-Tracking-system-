import type { TestDefinition } from '@/data/testCatalog'
import type { AppLocale } from '@/i18n/locales'
import { formatDuration, formatNumber } from '@/lib/format'
import { formatDerived } from '@/lib/resultView'

/** Ein Tempo liest man als Minuten und Sekunden, nicht als «285,00». */
const PACES: [RegExp, string][] = [
  [/^avg_pace_s_per_km$/, '/km'],
  [/^avg_pace_s_per_500m$/, '/500 m'],
  [/^css_pace_s_100m$/, '/100 m'],
]

/**
 * Anzeige einer Kennzahl mit Einheit: eingegebene Werte bringen sie aus dem
 * Katalogfeld mit, errechnete stehen in `METRIC_UNITS` (lib/resultView).
 */
export function formatMetric(test: TestDefinition, key: string, value: number, locale: AppLocale): string {
  const pace = PACES.find(([pattern]) => pattern.test(key))
  if (pace) return `${formatDuration(value)}\u00a0${pace[1]}`
  const unit = test.fields.find((f) => f.key === key)?.unit
  return unit ? `${formatNumber(value, locale, 2)}\u00a0${unit}` : formatDerived(key, value, locale)
}
