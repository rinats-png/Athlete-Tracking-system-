import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { confirmRepaired, keepRepaired } from '@/lib/store/quarantine'
import type { QuarantineEntry } from '@/lib/store/schema'
import { listOf, type ListArea } from '@/domain/syncRecords'

/** Beschriftung der Angaben, die beim Laden geleert werden können (`SIDE_VALUES` in `schema.ts`). */
const REMOVED_LABEL: Record<string, string> = {
  steps: 'diary.fields.steps',
  sleepHours: 'diary.fields.sleepHours',
  weightKg: 'diary.fields.weightKg',
  carbsG: 'fueling.form.carbs',
  fluidMl: 'fueling.form.fluid',
  massBeforeKg: 'fueling.form.massBefore',
  massAfterKg: 'fueling.form.massAfter',
  posingMin: 'peak.posing',
  refLow: 'health.lab.refLow',
  refHigh: 'health.lab.refHigh',
  elevM: 'runs.role.elev',
  calories: 'runs.role.calories',
  cadence: 'runs.role.cadence',
  photo: 'result.photoAlt',
}

const at = (value: unknown, path: string): unknown => path.split('.').reduce<unknown>((v, key) => (v as Record<string, unknown> | null | undefined)?.[key], value)

/** So viele Einträge werden einzeln genannt, der Rest gezählt. */
export const LISTED = 5

/** Der Bereich ist das erste Glied der Art: «health.labs» gehört zu «health». */
export const areaName = (kind: string, t: TFunction): string => t(`storage.kind.${kind.split('.')[0]}`, { defaultValue: t('storage.kind.other') })

/**
 * Ohne ihre unmögliche Angabe übernommene Einträge. Ist sie nachgetragen oder
 * der Eintrag gelöscht, hat sich die Meldung erledigt.
 */
export function useRepaired(repaired: QuarantineEntry[]) {
  const { t } = useTranslation()
  const { testDays, athletes } = useAppData()
  const idOf = (id: string) => id.slice(id.lastIndexOf('/') + 1)
  const days = repaired.flatMap((e) => {
    const day = e.kind === 'testDays' ? testDays.find((d) => d.id === idOf(e.id)) : undefined
    const value = (e.raw as { conditions?: { temperatureC?: unknown } } | null)?.conditions?.temperatureC
    return day && day.conditions.temperatureC == null ? [{ day, value: String(value) }] : []
  })
  const results = repaired.flatMap((e) => {
    const owner = e.kind === 'results' && e.removed?.includes('context.temperatureC') !== false ? athletes.find((a) => a.id === e.id.slice(0, e.id.lastIndexOf('/'))) : undefined
    const value = (e.raw as { context?: { temperatureC?: unknown } } | null)?.context?.temperatureC
    return owner?.results.some((r) => r.id === idOf(e.id) && r.context.temperatureC == null) ? [String(value)] : []
  })
  const others = repaired.flatMap((e) => {
    if (e.kind === 'testDays' || (e.kind === 'results' && !e.removed?.includes('photo')) || !e.removed?.length) return []
    const owner = athletes.find((a) => a.id === e.id.slice(0, e.id.lastIndexOf('/')))
    const area = e.kind.slice(e.kind.lastIndexOf('.') + 1) as ListArea
    const entry = owner && listOf(owner, area).find((x) => x.id === idOf(e.id))
    if (!entry || e.removed.some((path) => at(entry, path) != null)) return []
    const raw = e.raw as { day?: string; eventDate?: string; performedOn?: string }
    const what = e.removed.map((path) => path === 'photo' ? t(REMOVED_LABEL.photo) : `${t(REMOVED_LABEL[path.slice(path.lastIndexOf('.') + 1)])} ${String(at(e.raw, path))}`).join(', ')
    return [{ key: `${e.kind}|${e.id}`, kind: e.kind, day: raw.day ?? raw.eventDate ?? raw.performedOn ?? '', what }]
  })
  return { days, results, others, any: days.length > 0 || results.length > 0 || others.length > 0 }
}

/**
 * Was beim Laden, Einspielen oder Übernehmen geleert wurde, mit dem alten
 * Wert. Hält den Rohwert fest, falls der Weg das nicht selbst tat (Zweitschrift).
 */
export function RepairedNotice({ entries, onConfirm }: { entries: QuarantineEntry[]; onConfirm: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { days, results, others, any } = useRepaired(entries)
  useEffect(() => {
    if (entries.length > 0) keepRepaired(entries)
  }, [entries])

  if (!any) return null
  return (
    <div data-testid="repaired-notice">
      {days.map(({ day, value }) => (
        <p key={day.id} className="break-words">
          {t('storage.repairedDay', { name: day.title || formatDate(day.plannedOn, locale), value })}
        </p>
      ))}
      {others.slice(0, LISTED).map((o) => (
        <p key={o.key} className="break-words">
          {t('storage.repairedEntry', { area: areaName(o.kind, t), date: formatDate(o.day, locale), what: o.what })}
        </p>
      ))}
      {others.length > LISTED && <p>{t('storage.more', { count: others.length - LISTED })}</p>}
      {results.length > 0 && <p>{t('storage.repairedResults', { count: results.length, value: [...new Set(results)].join(' / ') })}</p>}
      <Button
        className="mt-2"
        variant="ghost"
        size="sm"
        onClick={() => {
          confirmRepaired()
          onConfirm()
        }}
      >
        {t('whatsNew.close')}
      </Button>
    </div>
  )
}
