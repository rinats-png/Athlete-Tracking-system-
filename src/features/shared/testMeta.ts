import type { TFunction } from 'i18next'
import { EQUIPMENT_BY_ID } from '@/data/equipment'
import type { TestDefinition } from '@/data/testCatalog'
import { timeNeeded } from '@/domain/testPreparation'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/types/domain'

/** Kurze Zeitangabe für Karten; fehlt sie in der Anleitung, steht nichts da. */
export function durationLabel(slug: string, t: TFunction): string | null {
  const time = timeNeeded(slug)
  if (!time?.total) return null
  const { lo, hi, unit } = time.total
  // Kommt noch etwas dazu, ist die Summe nur die Untergrenze.
  const open = time.own != null || time.extra.length > 0 || time.atLeast || time.noWarmup
  if (lo == null) return open ? null : t('prep.time.upTo', { time: `${hi} ${unit}` })
  if (open) return t('prep.time.atLeast', { time: `${lo} ${unit}` })
  return t('prep.time.about', { time: `${lo === hi ? hi : `${lo}–${hi}`} ${unit}` })
}

/** Ausrüstung eines Tests in Worten: «oder» mit Schrägstrich, «und» mit Komma. */
export function equipmentLabel(test: Pick<TestDefinition, 'equipmentIds'>, locale: AppLocale): string {
  return test.equipmentIds
    .map((group) => group.map((id) => pick(EQUIPMENT_BY_ID.get(id)?.name, locale) ?? id).join(' / '))
    .join(', ')
}
