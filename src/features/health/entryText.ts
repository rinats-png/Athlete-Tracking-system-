import type { TFunction } from 'i18next'
import { labMarkerByKey } from '@/data/labMarkers'
import { formatDate, formatNumber } from '@/lib/format'
import type { LIST_OF } from '@/domain/health'
import type { HealthCategory } from '@/lib/store/schema'
import type { StoredHealth } from '@/lib/store/localStore'
import type { AppLocale } from '@/i18n/locales'

type EntryOf<C extends HealthCategory> = StoredHealth[(typeof LIST_OF)[C]][number]
export type AnyHealthEntry = EntryOf<HealthCategory>

/** Was in einem Eintrag steht, in einer Zeile, ohne Tag und Notiz: hier unter «Einträge» und in der Frage nach fehlenden. */
export function entryText(category: HealthCategory, entry: AnyHealthEntry, t: TFunction, locale: AppLocale): string[] {
  const as = <C extends HealthCategory>() => entry as EntryOf<C>
  switch (category) {
    case 'lab': {
      const e = as<'lab'>()
      return [labMarkerByKey(e.marker) ? t(`health.markers.${e.marker}`) : e.marker, `${formatNumber(e.value, locale, 2)} ${e.unit}`, e.lab]
    }
    case 'symptoms':
      return as<'symptoms'>().items.map((i) => `${t(`health.symptomNames.${i.key}`)} ${i.severity}`)
    case 'cycle': {
      const e = as<'cycle'>()
      return [t(`health.cyclePhases.${e.phase}`), e.bleeding != null ? t('health.cycle.bleedingShort', { value: e.bleeding }) : '']
    }
    case 'selfImage': {
      const e = as<'selfImage'>()
      return [t('health.selfImage.row', { body: e.bodyImage ?? '—', libido: e.libido ?? '—' })]
    }
    case 'meds': {
      const e = as<'meds'>()
      return [e.name, e.dose, e.to ? `– ${formatDate(e.to, locale)}` : '']
    }
    case 'photos':
      return [t(`health.poses.${as<'photos'>().pose}`)]
  }
}
