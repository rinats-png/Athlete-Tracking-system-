import type { TFunction } from 'i18next'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/i18n/locales'
import { formatNumber } from '@/lib/format'
import { readDraft, writeDraftEntry } from './groupDraft'

/**
 * Auslassen oder abwesend melden: ein angefangener, noch nicht gespeicherter
 * Wert fällt nur nach Rückfrage weg. `false` = abgebrochen, nichts ändern.
 */
export function confirmDraftLoss(t: TFunction, locale: AppLocale, day: string, slugs: string[], athleteId: string): boolean {
  const found = slugs.flatMap((slug) => {
    const value = readDraft(`${slug}|${day}`)[athleteId]
    const test = getTest(slug)
    return value == null || !test ? [] : [{ slug, text: `${pick(test.shortName, locale)}: ${formatNumber(value, locale, 2)} ${test.primaryUnit}` }]
  })
  if (found.length === 0) return true
  if (!window.confirm(t('testDay.draftLoss', { values: found.map((f) => f.text).join(', ') }))) return false
  for (const { slug } of found) writeDraftEntry(`${slug}|${day}`, athleteId, null)
  return true
}
