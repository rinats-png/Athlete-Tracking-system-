import type { TFunction } from 'i18next'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/i18n/locales'
import { formatNumber } from '@/lib/format'
import { draftKeyFor, readDraft, writeDraft } from './groupDraft'

/**
 * Auslassen oder abwesend melden: ein angefangener, noch nicht gespeicherter
 * Wert fällt nur nach Rückfrage weg. `false` = abgebrochen, nichts ändern.
 * Rohwerte eines errechneten Leitwerts liegen unter `id|feld`.
 */
export function confirmDraftLoss(t: TFunction, locale: AppLocale, day: string, slugs: string[], athleteId: string, testDayId?: string | null): boolean {
  const mine = (entry: string) => entry === athleteId || entry.startsWith(`${athleteId}|`)
  const found = slugs.flatMap((slug) => {
    const key = draftKeyFor(slug, day, testDayId)
    const test = getTest(slug)
    const texts = Object.entries(readDraft(key)).flatMap(([entry, value]) => {
      if (value == null || !test || !mine(entry)) return []
      const field = entry.split('|')[1]
      const unit = field ? (test.fields.find((f) => f.key === field)?.unit ?? '') : test.primaryUnit
      return [`${field ? `${t(`fields.${field}`)}: ` : ''}${formatNumber(value, locale, 2)} ${unit}`.trim()]
    })
    return texts.length ? [{ key, text: `${pick(test!.shortName, locale)}: ${texts.join(', ')}` }] : []
  })
  if (found.length === 0) return true
  if (!window.confirm(t('testDay.draftLoss', { values: found.map((f) => f.text).join('; ') }))) return false
  for (const { key } of found) writeDraft(key, Object.fromEntries(Object.entries(readDraft(key)).filter(([entry]) => !mine(entry))))
  return true
}
