import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Info } from 'lucide-react'
import { InfoNote } from '@/components/ui/InfoNote'
import { MoreList, TestThumb } from '@/features/shared/TestRows'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TEST_CATALOG, getTest, type TestDefinition } from '@/data/testCatalog'
import { disciplineById, coreSlugs, optionalSlugs } from '@/data/sportProfiles'
import { useRationale } from '@/features/shared/useRationale'
import { provenanceOf } from '@/data/documentCoverage'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'
import { SportSelector } from './SportSelector'
import { EquipmentFilter, readOwnedEquipment } from './EquipmentFilter'
import { EQUIPMENT_BY_ID, canPerform, missingFor, type EquipmentId } from '@/data/equipment'
import type { TestCategory } from '@/types/domain'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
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
  const [searchParams] = useSearchParams()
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
  }, [filter])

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
        .filter((test) => filter !== 'all' || !disciplineSlugs.has(test.slug))
        // Der allgemeine Katalog richtet sich nach der Ausstattung. Die
        // Tests der eigenen Sportart bleiben dagegen stehen: sie zu
        // verstecken hiesse, jemandem seine Kernbatterie vorzuenthalten,
        // weil ihm heute ein Gerät fehlt.
        .filter((test) => disciplineSlugs.has(test.slug) || canPerform(test.equipmentIds, owned))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [filter, disciplineSlugs, owned],
  )

  const row = (test: TestDefinition) => {
    const last = lastByTest.get(test.slug)
    const origin = discipline ? provenanceOf(discipline.id, test.slug) : 'unknown'
    const missing = missingFor(test.equipmentIds, owned)
    return (
      <div key={test.slug} className="flex items-center gap-1">
        <Link
          to={`/tests/${test.slug}${assessmentQuery}`}
          className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3"
        >
          <TestThumb slug={test.slug} category={test.category} />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] leading-snug font-semibold tracking-[-0.01em] hyphens-auto [overflow-wrap:anywhere]">{pick(test.name, locale)}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">
              {t(`dimensions.${test.dimension}`)}
              {origin === 'document' && ` · ${t('assessments.fromDocument')}`}
              {origin === 'addition' && ` · ${t('assessments.addedForDiscipline')}`}
              {test.setting === 'lab' && ` · ${t('tests.labSetting')}`}
              {last && ` · ${t('tests.lastRun', { date: formatDate(last, locale) })}`}
              {!last && ` · ${t('tests.neverRun')}`}
            </span>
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

  const measuredCore = core.filter((c) => lastByTest.has(c.slug)).length
  // Nach Fähigkeit gegliedert; mit gewähltem Filter steht die Gruppe ganz da.
  const groups = FILTERS.filter((key): key is TestCategory => key !== 'all')
    .map((key) => ({ key, tests: rest.filter((test) => test.category === key) }))
    .filter((group) => group.tests.length > 0)

  return (
    <>
      <ScreenHeader eyebrow={t('nav.tests')} title={t('tests.title')} intro={t('tests.intro')} />

      {/* Sportart, Fortschritt und «Ändern» in einer Karte. */}
      <div className="mb-4">
        <SportSelector
          progress={
            discipline && core.length > 0 ? (
              <div className="w-full" data-testid="tests-hero">
                <p className="text-[14px] font-semibold text-accent-text">{t('look.tests.measured', { measured: measuredCore, total: core.length })}</p>
                <div className="mt-1.5 h-2 overflow-hidden rounded-pill bg-[var(--k-progress-track)]" aria-hidden>
                  <span className="block h-full rounded-pill bg-[var(--k-progress)]" style={{ width: `${(measuredCore / core.length) * 100}%` }} />
                </div>
              </div>
            ) : null
          }
        />
      </div>

      <EquipmentFilter owned={owned} onChange={setOwned} locale={locale} />

      {/* Suche und Fähigkeit bleiben beim Scrollen erreichbar. */}
      <div ref={mark} aria-hidden className="scroll-mt-[calc(env(safe-area-inset-top)+64px)] lg:scroll-mt-[77px]" />
      <div data-testid="tests-filterbar" className={`${stuck ? 'bg-plane' : ''} sticky top-[calc(env(safe-area-inset-top)+64px)] z-10 -mx-5 mb-5 space-y-2 px-5 py-2 sm:-mx-6 sm:px-6 lg:top-[77px] [@media(max-height:560px)]:static`}>
        <SearchEntry testId="tests-search" />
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
      </div>

      {discipline && filter === 'all' && (
        <>
          <MoreList
            className="mb-7"
            title={t('tests.coreFor', { sport: pick(discipline.name, locale) })}
            action={<InfoNote text={rationale(discipline.id)} title={t('tests.coreFor', { sport: pick(discipline.name, locale) })} />}
            items={core}
            limit={8}
            render={row}
          />
          {optional.length > 0 && (
            <MoreList
              className="mb-7"
              title={t('tests.optionalFor', { sport: pick(discipline.name, locale) })}
              action={<InfoNote text={t('tests.optionalHint')} title={t('tests.optionalFor', { sport: pick(discipline.name, locale) })} />}
              items={optional}
              limit={4}
              render={row}
            />
          )}
        </>
      )}

      <section data-testid="catalog-rest">
        <h2 className="section-title">{discipline ? t('tests.otherTests') : t('tests.catalog')}</h2>
        <p className="mt-1 mb-4 text-[13px] text-ink-secondary" data-testid="catalog-count">
          {owned.size > 0
            ? t('tests.equipmentDoable', { count: rest.filter((test) => canPerform(test.equipmentIds, owned)).length })
            : t('tests.count', { count: rest.length })}
        </p>
        {rest.length === 0 ? (
          <p className="panel px-[18px] py-5 text-[14px] text-ink-secondary">
            {t('tests.equipmentNoneDoable')}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.key} className="mb-5">
              <h3 className="eyebrow mb-1">{t(`categories.${group.key}`)}</h3>
              <MoreList items={group.tests} limit={filter === 'all' ? 3 : group.tests.length} render={row} />
            </div>
          ))
        )}
      </section>
    </>
  )
}
