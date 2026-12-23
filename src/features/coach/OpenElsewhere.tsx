import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { getTest } from '@/data/testCatalog'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate, formatNumber } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredTestDay } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'
import { draftKeys, readDraft, readMeta, writeDraft, writeMeta, type DraftMeta } from './groupDraft'
import { useAthleteNames } from './useAthleteNames'
import { useDeviceText } from './useDeviceText'
import { NO_DAY } from './useStationDay'

type Entries = Record<string, number | null>

/** Offene Werte als Text, je Person eine Zeile (auch für eine anderswo gelöschte Person). */
export function useOpenText() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes, gone } = useAppData()
  const nameOf = useAthleteNames()
  return (slug: string, values: Entries) => {
    const test = getTest(slug)
    if (!test) return []
    return [...athletes, ...gone.people.filter((p) => !athletes.some((a) => a.id === p.id))].flatMap((a) => {
      const mine = Object.entries(values).filter(([key, v]) => v != null && key.split('|')[0] === a.id)
      const text = mine.map(([key, v]) => {
        const field = key.split('|')[1]
        const unit = field ? (test.fields.find((f) => f.key === field)?.unit ?? '') : test.primaryUnit
        const value = `${formatNumber(v!, locale, 2)} ${unit}`.trim()
        return field ? t('group.labelled', { label: t(`fields.${field}`), value, interpolation: { escapeValue: false } }) : value
      }).join(', ')
      return mine.length ? [{ id: a.id, name: nameOf(a.id), text }] : []
    })
  }
}

export const sameMeta = (a: DraftMeta, b: DraftMeta) =>
  a.method === b.method && Object.keys({ ...a.variant, ...b.variant }).every((k) => (a.variant[k] ?? null) === (b.variant[k] ?? null))
const unset = (m: DraftMeta) => m.method == null && Object.values(m.variant).every((v) => v == null)

/**
 * Hinweiszeile: was für diese Station anderswo (Testtag, Datum, «ohne Testtag») noch
 * ungespeichert liegt. Gruppentest und Testtag-Seite, dieselben Tasten: «dorthin» und,
 * wo nichts überschrieben und kein Gerät gewechselt wird, «hierher übernehmen».
 */
export function OpenElsewhere({
  slug,
  day,
  draftKey,
  entries,
  meta,
  dayPlan,
  people,
  onGo,
  onTaken,
  className,
}: {
  slug: string
  day: string
  draftKey: string
  /** Was hier schon getippt ist, mit Verfahren und Variante. */
  entries: Entries
  meta: DraftMeta
  dayPlan: StoredTestDay | undefined
  /** Wer hier in der Liste steht: nur für diese wird übernommen. */
  people: ReadonlySet<string>
  onGo: (other: { on: string; id: string }) => void
  /** Fehlt, wenn hier gerade nichts eingetragen werden kann. */
  onTaken?: (values: Entries, meta: DraftMeta) => void
  className?: string
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes, testDays, gone, discardUnsaved } = useAppData()
  const deviceText = useDeviceText()
  const openText = useOpenText()
  const date = (value: string) => formatDate(`${value}T12:00:00Z`, locale)

  const elsewhere = (slug ? draftKeys(slug) : [])
    .flatMap((key) => {
      if (key === draftKey) return []
      const [, on, id] = key.split('|')
      const plan = testDays.find((d) => d.id === id)
      const typed = new Set(Object.keys(readDraft(key)).map((entry) => entry.split('|')[0]))
      const count = [...typed].filter((person) => [...gone.people, ...athletes].some((a) => a.id === person)).length
      if (count === 0) return []
      const nth = testDays.filter((d) => d.plannedOn === on && d.testSlugs.includes(slug)).findIndex((d) => d.id === id) + 1
      const name = plan ? plan.title || `${date(on)} (${nth || 1})` : id ? t('group.deletedDay') : t('group.withoutDay')
      return [{ key, on, id: id ?? NO_DAY, count, title: on === day || name.includes(date(on)) ? name : `${name}, ${date(on)}` }]
    })
    // Erst was an diesem Datum liegt, dann das jüngste.
    .sort((a, b) => Number(b.on === day) - Number(a.on === day) || b.on.localeCompare(a.on))
  const newest = elsewhere[0]
  if (!newest) return null

  const source = onTaken ? { values: readDraft(newest.key), meta: readMeta(newest.key) } : null
  const movable =
    source && (sameMeta(meta, source.meta) || (unset(meta) && Object.values(entries).every((v) => v == null)))
      ? Object.entries(source.values).filter(([key, v]) => v != null && people.has(key.split('|')[0]))
      : []
  const clash = movable.some(([key]) => Object.keys(entries).some((own) => entries[own] != null && own.split('|')[0] === key.split('|')[0]))
  const takeHere = () => {
    if (!source || !onTaken) return
    const moving = Object.fromEntries(movable)
    const ask = t('group.takeHereAsk', {
      values: openText(slug, moving).map((row) => `${row.name} ${row.text}`).join('; '),
      device: deviceText(slug, source.meta) || t('protocol.methodUnstated'),
      surface: dayPlan?.conditions.surface || t('group.surfaceUnstated'),
      interpolation: { escapeValue: false },
    })
    if (!window.confirm(ask)) return
    // Nicht Gesichertes gehört zum neuen Platz, nicht mehr zum alten.
    for (const key of Object.keys(moving)) discardUnsaved(key.split('|')[0], slug, newest.on)
    const values = { ...entries, ...moving }
    writeMeta(draftKey, source.meta)
    writeDraft(draftKey, values)
    writeDraft(newest.key, Object.fromEntries(Object.entries(source.values).filter(([key]) => !(key in moving))))
    onTaken(values, source.meta)
  }

  return (
    <div role="status" className={cn('flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[13px] text-ink-secondary', className)}>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {t('group.openElsewhere', { count: newest.count, day: newest.title })}
        {elsewhere.length > 1 && ` ${t('group.openElsewhereMore', { count: elsewhere.length - 1 })}`}
      </span>
      <Button variant="outline" size="sm" className="min-h-11 max-w-full whitespace-normal [overflow-wrap:anywhere]" onClick={() => onGo(newest)}>
        {t('group.openElsewhereGo', { day: newest.title })}
      </Button>
      {movable.length > 0 && !clash && (
        <Button variant="outline" size="sm" className="min-h-11 max-w-full whitespace-normal" onClick={takeHere} data-testid="group-take-here">
          {t('group.takeHere')}
        </Button>
      )}
    </div>
  )
}
