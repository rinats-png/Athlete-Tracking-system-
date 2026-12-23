import type { TFunction } from 'i18next'
import type { Fact } from '@/domain/askKydon'
import { getTest } from '@/data/testCatalog'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/i18n/locales'
import { heldKey, type HeldChange } from '@/domain/change'

/** «Veränderung hält an», mit dem Datum der Meldung. */
export const heldText = (slug: string, held: Pick<HeldChange, 'above' | 'since'>, t: TFunction, locale: AppLocale): string =>
  t(heldKey(slug, held), { date: formatDate(held.since, locale) })

/** Fakten zur Veränderung in Worten; null, wenn der Fakt von etwas anderem handelt. */
export function situationText(f: Fact, t: TFunction, locale: AppLocale): string | null {
  const p = f.params
  const num = (v: unknown) => formatNumber(Number(v), locale, 1)
  const change = () => ({ name: pick(getTest(String(p.slug))?.name, locale) ?? String(p.slug), amount: num(p.amount), limit: num(p.limit), unit: p.unit })
  switch (f.key) {
    case 'finding':
      return t('brief.finding.text', change())
    case 'declined':
      return `${t('change.declined', change())} ${t('change.repeat')}`
    case 'changedOf':
      return t('change.counts', p)
    case 'allWithin':
      return t('change.within', p)
    case 'otherWithin':
      return t('change.otherWithin', p)
    case 'heldAbove':
    case 'heldBelow':
      return `${change().name}: ${heldText(String(p.slug), { above: f.key === 'heldAbove', since: String(p.day) }, t, locale)}`
    case 'variationUnknown':
      return t('change.unknown', p)
    case 'noComparison':
      return t('change.incomparable', p)
    case 'noFinding':
      return t('change.noResult')
    default:
      return null
  }
}
