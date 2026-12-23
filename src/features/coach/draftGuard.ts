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
  /** Was bei dieser Person angefangen oder nicht gesichert ist, je Test ein Text. */
  const openInputs = (day: string, slugs: string[], athleteId: string, testDayId?: string | null, agreed = false): string[] => {
    const mine = (entry: string) => entry === athleteId || entry.startsWith(`${athleteId}|`)
    return slugs.flatMap((slug) => {
      const test = getTest(slug)
      const pending = agreed ? [] : unsavedOf(athleteId, slug, day)
      const drafted = Object.entries(readDraft(draftKeyFor(slug, day, testDayId))).flatMap(([entry, value]) => {
        if (value == null || !test || !mine(entry) || pending.some((r) => Object.values(r.values).includes(value))) return []
        const field = entry.split('|')[1]
        const unit = field ? (test.fields.find((f) => f.key === field)?.unit ?? '') : test.primaryUnit
        return [`${field ? `${t(`fields.${field}`)}: ` : ''}${formatNumber(value, locale, 2)} ${unit}`.trim()]
      })
      const texts = [...pending.map((r) => formatResultValue(r, locale)), ...drafted]
      return texts.length ? [`${pick(test!.shortName, locale)}: ${texts.join(', ')}`] : []
    })
  }
  const drop = (day: string, slugs: string[], athleteId: string, testDayId?: string | null) => {
    for (const slug of slugs) {
      const key = draftKeyFor(slug, day, testDayId)
      writeDraft(key, Object.fromEntries(Object.entries(readDraft(key)).filter(([entry]) => entry !== athleteId && !entry.startsWith(`${athleteId}|`))))
      discardUnsaved(athleteId, slug, day)
    }
  }
  const confirm = (day: string, slugs: string[], athleteId: string, testDayId?: string | null, agreed = false): boolean => {
    const found = openInputs(day, slugs, athleteId, testDayId, agreed)
    if (found.length > 0 && !window.confirm(t('testDay.draftLoss', { values: found.join('; ') }))) return false
    drop(day, slugs, athleteId, testDayId)
    return true
  }
  return Object.assign(confirm, { openInputs, drop })
}
