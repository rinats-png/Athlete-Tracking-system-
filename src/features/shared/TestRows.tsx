import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Activity, ChevronDown, Dumbbell, Gauge, HeartPulse, Timer as TimerIcon, Zap } from 'lucide-react'
import type { TFunction } from 'i18next'
import { ResultRow, RowGroup, RowThumb } from '@/components/ui/Row'
import { ProgressCard } from '@/components/ui/Progress'
import { getTest } from '@/data/testCatalog'
import { coreSlugs, type Discipline } from '@/data/sportProfiles'
import { useLocale } from './useLocale'
import { OutdatedMark } from './OutdatedMark'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredResult } from '@/lib/store/localStore'
import { NEUTRAL_IMAGE } from '@/data/exerciseImages'
import { testThumbImage } from '@/data/testImages'
import { cn } from '@/lib/utils'
import type { TestCategory } from '@/types/domain'

const ICONS: Record<TestCategory, typeof Activity> = {
  endurance: HeartPulse,
  max_strength: Dumbbell,
  strength_endurance: Dumbbell,
  power: Zap,
  speed: Gauge,
  agility: Activity,
  conditioning: TimerIcon,
}

/** Listenbild eines Tests; ohne eigenes Motiv ein Symbol der Fähigkeit statt eines Platzhalterbilds. */
export function TestThumb({ slug, category }: { slug: string; category: TestCategory }) {
  const image = testThumbImage(slug)
  if (image !== NEUTRAL_IMAGE) return <RowThumb image={image} />
  const Icon = ICONS[category] ?? Activity
  return (
    <span className="flex w-[57px] shrink-0 justify-center min-[360px]:w-[66px]">
      <RowThumb><Icon aria-hidden /></RowThumb>
    </span>
  )
}

/** Wertzeile des Entwurfs: Bild oder Zeichen, Testname, Datum, Wert; die Zeile ist der Link. */
export function TestValueRow({ slug, result, to, detail, testId }: { slug: string; result?: StoredResult | null; to?: string; detail?: ReactNode; testId?: string }) {
  const locale = useLocale()
  const { t } = useTranslation()
  const { data } = useAppData()
  const test = getTest(slug)
  if (!test) return null
  const image = testThumbImage(slug)
  const Icon = ICONS[test.category] ?? Activity
  return (
    <ResultRow
      to={to ?? (result ? `/ergebnis/${result.id}` : `/tests/${slug}`)}
      name={pick(test.name, locale)}
      detail={<>{detail ?? (result ? formatDate(result.performedAt, locale) : t('testCard.noValue'))}{result && <OutdatedMark result={result} />}</>}
      value={result ? <span className="readout">{formatResultValue(result, locale, data.profile.unitSystem)}</span> : null}
      image={image === NEUTRAL_IMAGE ? null : image}
      icon={<Icon aria-hidden />}
      testId={testId}
    />
  )
}

/** «Kerntests im Judo 5 / 6», darunter, was noch offen ist. */
export function CoreProgress({ sport, results, testId, className }: { sport: Discipline; results: StoredResult[]; testId?: string; className?: string }) {
  const locale = useLocale()
  const { t } = useTranslation()
  const core = coreSlugs(sport).map(getTest).filter((x): x is NonNullable<typeof x> => x != null)
  if (core.length === 0) return null
  const done = new Set(results.map((r) => r.testSlug))
  const open = core.filter((test) => !done.has(test.slug))
  return (
    <ProgressCard
      testId={testId}
      className={className}
      title={t('messen.coreTitle', { sport: pick(sport.name, locale) })}
      done={core.length - open.length}
      total={core.length}
      // Ohne eine einzige Messung steht alles offen: die Liste darunter nennt die Tests bereits.
      note={!open.length ? t('messen.coreDone') : open.length < core.length ? t('messen.coreOpen', { names: open.map((test) => pick(test.name, locale)).join(', ') }) : undefined}
    />
  )
}

/** «Kraft und Ausdauer»: die Fähigkeiten einer Testauswahl in der Sprache der Oberfläche. */
export function abilityList(slugs: string[], t: TFunction, locale: string): string {
  const names = [...new Set(slugs.map((slug) => getTest(slug)?.dimension).filter((d) => d != null))]
    .slice(0, 2)
    .map((d) => t(`dimensions.${d}`))
  return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names)
}

/**
 * Flache Bildliste, die lange Reihen kürzt: die ersten `limit` Zeilen stehen
 * da, der Rest hinter «… weitere anzeigen».
 */
export function MoreList<T>({ items, limit, render, title, action, testId, className, grid = false }: {
  /** Karten mit eigener Linie, ab Tablet zweispaltig. */
  grid?: boolean
  items: T[]
  limit: number
  render: (item: T) => ReactNode
  title?: string
  action?: ReactNode
  testId?: string
  className?: string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  // Eine einzelne Zeile hinter einer Taste zu verstecken lohnt nicht.
  const cut = items.length > limit + 1
  const shown = cut && !open ? items.slice(0, limit) : items
  return (
    <div className={className}>
      {grid ? (
        <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">{shown.map(render)}</div>
      ) : (
        <RowGroup flat title={title} action={action} testId={testId}>
          {shown.map(render)}
        </RowGroup>
      )}
      {cut && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-center gap-1.5 text-[14px] font-semibold text-accent-text"
        >
          {open ? t('tests.showLess') : t('tests.showMore', { count: items.length - limit })}
          <ChevronDown size={17} aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
        </button>
      )}
    </div>
  )
}
