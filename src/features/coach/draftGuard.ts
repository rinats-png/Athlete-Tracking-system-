import { useTranslation } from 'react-i18next'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { useAppData } from '@/lib/store/AppDataProvider'
import { draftKeyFor, readDraft, writeDraft } from './groupDraft'

/**
 * Auslassen oder abwesend melden: ein angefangener oder nicht gesicherter Wert
 * fällt nur nach Rückfrage weg. `false` = abgebrochen, nichts ändern.
 * Rohwerte eines errechneten Leitwerts liegen unter `id|feld`.
 * `agreed`: nach dem Ungesicherten wurde schon gefragt.
 */
export function useDraftGuard() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { unsavedOf, discardUnsaved } = useAppData()
  return (day: string, slugs: string[], athleteId: string, testDayId?: string | null, agreed = false): boolean => {
    const mine = (entry: string) => entry === athleteId || entry.startsWith(`${athleteId}|`)
    const found = slugs.flatMap((slug) => {
      const key = draftKeyFor(slug, day, testDayId)
      const test = getTest(slug)
      const pending = agreed ? [] : unsavedOf(athleteId, slug, day)
      const drafted = Object.entries(readDraft(key)).flatMap(([entry, value]) => {
        if (value == null || !test || !mine(entry) || pending.some((r) => Object.values(r.values).includes(value))) return []
        const field = entry.split('|')[1]
        const unit = field ? (test.fields.find((f) => f.key === field)?.unit ?? '') : test.primaryUnit
        return [`${field ? `${t(`fields.${field}`)}: ` : ''}${formatNumber(value, locale, 2)} ${unit}`.trim()]
      })
      const texts = [...pending.map((r) => formatResultValue(r, locale)), ...drafted]
      return texts.length ? [`${pick(test!.shortName, locale)}: ${texts.join(', ')}`] : []
    })
    if (found.length > 0 && !window.confirm(t('testDay.draftLoss', { values: found.join('; ') }))) return false
    for (const slug of slugs) {
      const key = draftKeyFor(slug, day, testDayId)
      writeDraft(key, Object.fromEntries(Object.entries(readDraft(key)).filter(([entry]) => !mine(entry))))
      discardUnsaved(athleteId, slug, day)
    }
    return true
  }
}
