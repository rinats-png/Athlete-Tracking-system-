import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Info, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { InfoNote } from '@/components/ui/InfoNote'
import { CoreProgress, MoreList, TestThumb } from '@/features/shared/TestRows'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TEST_CATALOG, getTest, type TestDefinition } from '@/data/testCatalog'
import { disciplineById, coreSlugs, optionalSlugs } from '@/data/sportProfiles'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { useRationale } from '@/features/shared/useRationale'
import { provenanceOf } from '@/data/documentCoverage'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'
import { SportSelector } from './SportSelector'
import { readOwnedEquipment, writeOwnedEquipment } from './EquipmentFilter'
import { CatalogFilter } from './CatalogFilter'
import { QUICK_FILTERS, matchesQuick, type QuickFilter } from '@/domain/testFilter'
import { UNIVERSAL_TEST_SLUGS } from '@/domain/diagnosticProfile'
import { dueTests } from '@/domain/reminders'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { durationLabel, equipmentLabel } from '@/features/shared/testMeta'
import { EQUIPMENT_BY_ID, canPerform, missingFor, type EquipmentId } from '@/data/equipment'
import type { TestCategory } from '@/types/domain'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { useWide } from '@/features/shared/useWide'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { SearchEntry } from '@/features/search/SearchEntry'

type Filter = TestCategory | 'all'

const FILTERS: Filter[] = [
  'all',
  'endurance',
  'max_strength',
  'strength_endurance',
  'power',
  'speed',
  'agility',
  'conditioning',
]

/**
 * Testbereich, sportartgeführt.
 *
 * Die Reihenfolge ist die Aussage: erst die Sportart, dann ihre Kerntests,
 * dann die ergänzenden, und erst danach der vollständige Katalog nach
 * Fähigkeiten. Vorher stand die Fähigkeitsgliederung ganz oben — damit sah
 * der Bereich aus wie ein allgemeiner Fitnesskatalog, und die Verbindung
 * zwischen Sportart und Test war nirgends sichtbar.
 *
 * Der vollständige Katalog bleibt erreichbar. Wer einen Test sucht, den seine
 * Disziplin nicht führt, soll ihn finden; er steht nur nicht mehr an erster
 * Stelle.
 */
export function TestCatalogScreen() {
  const [searchParams, setSearchParams] = useSearchParams()
  // Aus einer laufenden Diagnostik heraus geöffnet: der Termin wird an den
  // Test weitergereicht, sonst landet das Ergebnis ausserhalb des Termins.
  const assessmentId = searchParams.get('diagnostik')
  const assessmentQuery = assessmentId ? `?diagnostik=${assessmentId}` : ''

  const { t } = useTranslation()
  const locale = useLocale()
  const rationale = useRationale()
  const [filter, setFilter] = useState<Filter>('all')
  const [owned, setOwned] = useState<Set<EquipmentId>>(() => readOwnedEquipment())
  const { data } = useAppData()
  const wide = useWide()
  // Das Filtersymbol im Suchfeld der Diagnostik öffnet das Blatt gleich; ab
  // 1024 px stehen die Filter ohnehin daneben.
  const [sheet, setSheet] = useState(() => searchParams.has('filtern') && !wide)
  const [showAll, setShowAll] = useState(false)
  // Umschalter des Entwurfs: «Alle» führt auch die Tests der eigenen Sportart im Katalog nach Fähigkeit.
  const [alle, setAlle] = useState(false)
  // Verbraucht: «Zurück» und Neuladen öffnen das Blatt nicht wieder.
  useEffect(() => {
    if (!searchParams.has('filtern')) return
    const params = new URLSearchParams(searchParams)
    params.delete('filtern')
    setSearchParams(params, { replace: true })
  }, [searchParams, setSearchParams])
  // Die Kurzfilter stehen in der Adresse: die Kacheln der Diagnostik führen
  // direkt dorthin, und «Zurück» zeigt dieselbe Auswahl.
  const param = searchParams.get('filter')
  const quick = useMemo(() => QUICK_FILTERS.filter((key) => param?.split(',').includes(key)), [param])
  const setQuick = (next: readonly QuickFilter[]) => {
    const params = new URLSearchParams(searchParams)
    if (next.length) params.set('filter', next.join(','))
    else params.delete('filter')
    setSearchParams(params, { replace: true })
  }
  const toggleQuick = (key: QuickFilter) => setQuick(quick.includes(key) ? quick.filter((k) => k !== key) : [...quick, key])
  // Gespeichert wird hier: die Auswahl liegt im Blatt, das zugeht.
  const chooseOwned = (next: Set<EquipmentId>) => {
    writeOwnedEquipment(next)
    setOwned(next)
    // Wer seine Ausrüstung angibt, will sehen, was sie im Katalog ändert.
    setShowAll(true)
  }

  // Die Leiste mit Suche und Filter bekommt erst einen Grund, wenn sie klebt;
  // vorher liegt sie frei auf dem Seitenhintergrund.
  const mark = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    if (!mark.current) return
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), { rootMargin: '-72px 0px 0px 0px' })
    observer.observe(mark.current)
    return () => observer.disconnect()
  }, [])

  // Wechselt der Filter in der klebenden Leiste, beginnt die neue Liste oben
  // und nicht irgendwo in der Mitte.
  const toStart = useRef(false)
  const chooseFilter = (next: Filter) => {
    toStart.current = stuck
    setFilter(next)
  }
  useLayoutEffect(() => {
    if (!toStart.current) return
    toStart.current = false
    mark.current?.scrollIntoView({ block: 'start' })
  }, [filter, alle, param])

  const discipline = data.profile.disciplineId
    ? disciplineById(data.profile.disciplineId)
    : undefined

  /** Letzte Durchführung je Test — zeigt sofort, was noch aussteht. */
  const lastByTest = useMemo(() => {
    const map = new Map<string, string>()
    for (const result of data.results) {
      const seen = map.get(result.testSlug)
      if (!seen || result.performedAt > seen) map.set(result.testSlug, result.performedAt)
    }
    return map
  }, [data.results])

  const core = useMemo(
    () => (discipline ? coreSlugs(discipline) : []).map(getTest).filter((x): x is TestDefinition => x != null),
    [discipline],
  )
  const optional = useMemo(
    () =>
      (discipline ? optionalSlugs(discipline) : []).map(getTest).filter((x): x is TestDefinition => x != null),
    [discipline],
  )
  const disciplineSlugs = useMemo(
    () => new Set([...core, ...optional].map((test) => test.slug)),
    [core, optional],
  )

  const rest = useMemo(
    () =>
      TEST_CATALOG.filter((test) => filter === 'all' || test.category === filter)
        .filter((test) => alle || filter !== 'all' || !disciplineSlugs.has(test.slug))
        // Der allgemeine Katalog richtet sich nach der Ausstattung. Die
        // Tests der eigenen Sportart bleiben dagegen stehen: sie zu
        // verstecken hiesse, jemandem seine Kernbatterie vorzuenthalten,
        // weil ihm heute ein Gerät fehlt.
        .filter((test) => disciplineSlugs.has(test.slug) || canPerform(test.equipmentIds, owned))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [filter, disciplineSlugs, owned, alle],
  )

  const context = useMemo(
    () => ({
      sportSlugs: disciplineSlugs,
      doneSlugs: new Set(lastByTest.keys()),
      dueSlugs: new Set(dueTests(data.results, reminderSettingsOf(data.profile)).filter((d) => d.overdueDays >= 0).map((d) => d.slug)),
    }),
    [disciplineSlugs, lastByTest, data.results, data.profile],
  )
  const keys = QUICK_FILTERS.filter((key) => key !== 'sport' || discipline)
  const counts = Object.fromEntries(keys.map((key) => [key, TEST_CATALOG.filter((test) => matchesQuick(test, key, context)).length]))
  const filtered = quick.length > 0
  // Mit Kurzfiltern: ein Ergebnis über den ganzen Katalog, die eigenen Tests eingeschlossen.
  const matches = filtered
    ? TEST_CATALOG.filter((test) => filter === 'all' || test.category === filter)
        .filter((test) => quick.every((key) => matchesQuick(test, key, context)))
        .filter((test) => disciplineSlugs.has(test.slug) || canPerform(test.equipmentIds, owned))
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : rest
  // Wer noch nichts gemessen hat, sieht zuerst eine kurze Auswahl.
  const beginner = data.results.length === 0
  const short = beginner && !showAll && !alle && !filtered && filter === 'all' && owned.size === 0
  const starters = UNIVERSAL_TEST_SLUGS.map(getTest).filter((x): x is TestDefinition => x != null)

  const row = (test: TestDefinition, core = false) => {
    const stand = core ? data.results.filter((r) => r.testSlug === test.slug).sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0] : undefined
    const last = lastByTest.get(test.slug)
    const origin = discipline ? provenanceOf(discipline.id, test.slug) : 'unknown'
    const missing = missingFor(test.equipmentIds, owned)
    const duration = durationLabel(test.slug, t)
    const notes = [
      origin === 'document' && t('assessments.fromDocument'),
      origin === 'addition' && t('assessments.addedForDiscipline'),
      test.setting === 'lab' && t('tests.labSetting'),
    ].filter(Boolean)
    return (
      <div key={test.slug} className={core ? 'flex min-w-0 items-center gap-1' : 'flex min-w-0 items-center gap-1 border-b border-line'}>
        <Link
          to={`/tests/${test.slug}${assessmentQuery}`}
          className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3.5"
        >
          <TestThumb slug={test.slug} category={test.category} />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] leading-snug font-semibold tracking-[-0.01em] hyphens-auto [overflow-wrap:anywhere]">{pick(test.name, locale)}</span>
            {(!core || notes.length > 0) && (
              <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">
                {core ? notes.join(' · ') : [t(`dimensions.${test.dimension}`), duration, ...notes].filter(Boolean).join(' · ')}
              </span>
            )}
            {!core && <span className="block text-[13px] leading-snug text-ink-secondary">{equipmentLabel(test, locale)}</span>}
            <span className={`mt-0.5 block text-[12px] leading-snug ${last ? 'font-semibold text-accent-text' : 'text-ink-muted'}`}>
              {last ? t('tests.lastRun', { date: formatDate(last, locale) }) : t('tests.neverRun')}
            </span>
            {stand && <OutdatedMark result={stand} />}
            {missing.length > 0 && (
              <span className="mt-0.5 block text-[12px] text-ink-muted">
                {t('tests.equipmentMissing', {
                  items: missing
                    .map((group) =>
                      group.map((id) => pick(EQUIPMENT_BY_ID.get(id)?.name, locale) ?? id).join(' / '),
                    )
                    .join(', '),
                })}
              </span>
            )}
          </span>
          {stand && <span className="readout max-w-[40%] shrink-0 text-right text-[14px] font-[690] text-ink">{formatResultValue(stand, locale, data.profile.unitSystem)}</span>}
        </Link>
        {/* Der Weg zur Detailseite liegt neben dem Weg zur Messung und nicht
            dahinter: wer wissen will, wie ein Test geht, will ihn nicht schon
            starten. */}
        <Link
          to={`/tests/${test.slug}/details`}
          aria-label={`${t('testDetail.open')}: ${pick(test.name, locale)}`}
          title={t('testDetail.open')}
          className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-pill text-ink-muted hover:text-accent-text"
        >
          <Info size={19} aria-hidden />
        </Link>
      </div>
    )
  }

  // Nach Fähigkeit gegliedert; mit gewähltem Filter steht die Gruppe ganz da.
  const groups = FILTERS.filter((key): key is TestCategory => key !== 'all')
    .map((key) => ({ key, tests: matches.filter((test) => test.category === key) }))
    .filter((group) => group.tests.length > 0)

  const filterProps = { keys, counts, active: quick, onToggle: toggleQuick, onClear: () => setQuick([]), owned, onOwned: chooseOwned, locale }
  const activeCount = quick.length + (owned.size > 0 ? 1 : 0)
  const list = (items: TestDefinition[], limit: number, core = false) => <MoreList grid={!core} items={items} limit={limit} render={(test) => row(test, core)} />
  const categories = (
    <SegmentedControl<Filter>
      label={t('tests.filter')}
      value={filter}
      onChange={chooseFilter}
      className="rail-fade flex-nowrap overflow-x-auto sm:w-full"
      options={FILTERS.map((key) => ({
        value: key,
        // Kurzform: die volle Kategoriebezeichnung bricht im Chip um.
        label: key === 'all' ? t('tests.all') : t(`categoriesShort.${key}`),
      }))}
    />
  )
  const scope = quick.includes('noGear') ? 'gear' : alle || quick.length > 0 ? 'all' : 'sport'
  const chooseScope = (next: 'sport' | 'all' | 'gear') => {
    toStart.current = stuck
    setAlle(next === 'all')
    setFilter('all')
    setQuick(next === 'gear' ? ['noGear'] : [])
  }
  const heading = (title: string, hint: string) => (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="section-title">{title}</h2>
      <InfoNote text={hint} title={title} />
    </div>
  )

  return (
    <>
      <ScreenHeader eyebrow={t('nav.tests')} title={t('tests.title')} intro={t('tests.intro')} />

      <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-x-10">
        <aside className="min-w-0">
          {/* Ohne Sportart steht die Wahl vorn; danach trägt die Karte den Stand, die Wahl steht am Ende. */}
          {!discipline && <div className="mb-3"><SportSelector /></div>}
          {wide && (
            <div className="mt-5" data-testid="catalog-side">
              <h2 className="section-title mb-3">{t('shelf.filter')}</h2>
              <CatalogFilter {...filterProps} />
            </div>
          )}
        </aside>

        <div className="min-w-0">
          {/* Suche, Filter und Fähigkeit bleiben beim Scrollen erreichbar. */}
          <div ref={mark} aria-hidden className="scroll-mt-[calc(env(safe-area-inset-top)+64px)] lg:scroll-mt-[77px]" />
          <div data-testid="tests-filterbar" className={`${stuck ? 'bg-plane' : ''} sticky top-[calc(env(safe-area-inset-top)+66px)] z-10 -mx-[var(--k-gutter)] mb-5 space-y-2 px-[var(--k-gutter)] py-2 sm:-mx-6 sm:px-6 lg:top-[90px] lg:mx-0 lg:px-0 [@media(max-height:560px)]:static`}>
            <div className="flex items-stretch gap-2">
              <div className="min-w-0 flex-1"><SearchEntry testId="tests-search" /></div>
              <Button variant="outline" className="shrink-0 self-center !px-3.5 lg:hidden" data-testid="catalog-filter-open" aria-haspopup="dialog" aria-label={t('shelf.filter')} onClick={() => setSheet(true)}>
                <SlidersHorizontal size={17} aria-hidden />
                <span className="max-[479px]:sr-only">{t('shelf.filter')}</span>
                {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-accent-quiet text-[12px] text-accent-text tabular-nums">{activeCount}</span>}
              </Button>
            </div>
            {discipline ? (
              <SegmentedControl<'sport' | 'all' | 'gear'>
                label={t('tests.title')}
                value={scope}
                onChange={chooseScope}
                className="sm:w-full"
                options={[
                  { value: 'sport', label: t('messen.forSport', { sport: pick(discipline.name, locale) }) },
                  { value: 'all', label: t('messen.allShort') },
                  { value: 'gear', label: t('messen.withoutGear') },
                ]}
              />
            ) : (
              categories
            )}
          </div>

          {(quick.length > 0 || owned.size > 0) && (
            <div className="-mt-2 mb-5 flex flex-wrap gap-2 lg:hidden" data-testid="catalog-active">
              {quick.map((key) => (
                <button key={key} type="button" onClick={() => toggleQuick(key)} aria-label={t('shelf.remove', { name: t(`shelf.quick.${key}`) })} className="inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-accent-quiet px-4 text-[14px] font-semibold text-accent-text">
                  {t(`shelf.quick.${key}`)}
                  <X size={15} aria-hidden />
                </button>
              ))}
              {owned.size > 0 && (
                <button type="button" onClick={() => setSheet(true)} className="inline-flex min-h-11 items-center rounded-pill bg-accent-quiet px-4 text-[14px] font-semibold text-accent-text">
                  {t('tests.equipmentFilter')}: {owned.size}
                </button>
              )}
            </div>
          )}

          {discipline && !alle && !filtered && filter === 'all' && <CoreProgress sport={discipline} results={data.results} testId="tests-hero" className="mb-5" />}

          {!filtered && !alle && filter === 'all' && (
            <>
              {discipline ? (
                <div className="mb-7">
                  {heading(t('tests.coreFor', { sport: pick(discipline.name, locale) }), rationale(discipline.id))}
                  {list(core, short ? 4 : 8, true)}
                </div>
              ) : short ? (
                <div className="mb-7" data-testid="catalog-starters">
                  <h2 className="section-title">{t('shelf.entry')}</h2>
                  {list(starters, 4)}
                </div>
              ) : null}
              {discipline && !short && optional.length > 0 && (
                <div className="mb-7">
                  {heading(t('tests.optionalFor', { sport: pick(discipline.name, locale) }), t('tests.optionalHint'))}
                  {list(optional, 4)}
                </div>
              )}
            </>
          )}

          {short ? (
            <Button variant="outline" className="w-full" data-testid="catalog-show-all" onClick={() => setShowAll(true)}>
              {t('shelf.showAll', { count: TEST_CATALOG.length })}
            </Button>
          ) : (
            <section data-testid="catalog-rest">
              <h2 className="section-title">{filtered ? t('shelf.matches') : discipline && !alle ? t('tests.otherTests') : t('tests.catalog')}</h2>
              {discipline && <div className="mt-2">{categories}</div>}
              <p className="mt-1 mb-4 text-[13px] text-ink-secondary" data-testid="catalog-count">
                {owned.size > 0
                  ? t('tests.equipmentDoable', { count: matches.filter((test) => canPerform(test.equipmentIds, owned)).length })
                  : t('tests.count', { count: matches.length })}
              </p>
              {matches.length === 0 ? (
                <div className="panel px-[18px] py-5 text-[14px] text-ink-secondary">
                  <p>{filtered ? t('shelf.none') : t('tests.equipmentNoneDoable')}</p>
                  {filtered && <Button variant="outline" size="sm" className="mt-3" onClick={() => setQuick([])}>{t('shelf.clear')}</Button>}
                </div>
              ) : (
                groups.map((group) => (
                  <div key={group.key} className="mb-5">
                    <h3 className="eyebrow mb-1">{t(`categories.${group.key}`)}</h3>
                    {list(group.tests, filter === 'all' && !filtered ? 3 : filtered ? 6 : group.tests.length)}
                  </div>
                ))
              )}
            </section>
          )}
        </div>
      </div>

      {discipline && <div className="mt-6 max-w-2xl"><SportSelector /></div>}

      <Sheet open={sheet} onClose={() => setSheet(false)} title={t('shelf.filter')} testId="catalog-sheet">
        <CatalogFilter {...filterProps} />
        <Button className="mt-4 w-full" data-testid="catalog-sheet-apply" onClick={() => setSheet(false)}>
          {t('shelf.apply')}
        </Button>
      </Sheet>
    </>
  )
}
