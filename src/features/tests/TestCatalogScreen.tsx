import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { nextTests, recommendFieldTests } from '@/domain/nextTest'
import { updateTestGear } from '@/domain/trainingContext'
import { readGear } from '@/features/plan/gear'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TEST_CATALOG, getTest, type TestDefinition } from '@/data/testCatalog'
import { disciplineById, coreSlugs, optionalSlugs } from '@/data/sportProfiles'
import { rationaleFor } from '@/data/sportRationale'
import { provenanceOf } from '@/data/documentCoverage'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'
import { SportSelector } from './SportSelector'
import { EquipmentFilter, readOwnedEquipment } from './EquipmentFilter'
import { TestRecommendationEmpty, TestRecommendationNotes } from './TestRecommendationNotes'
import { EQUIPMENT_BY_ID, canPerform, missingFor, type EquipmentId } from '@/data/equipment'
import type { TestCategory } from '@/types/domain'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Segments, Thumb } from '@/components/ui/PhotoCard'
import { testImageUrl } from '@/data/testImages'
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
  const { hash } = useLocation()
  const [searchParams] = useSearchParams()
  // Aus einer laufenden Diagnostik heraus geöffnet: der Termin wird an den
  // Test weitergereicht, sonst landet das Ergebnis ausserhalb des Termins.
  const assessmentId = searchParams.get('diagnostik')
  const assessmentQuery = assessmentId ? `?diagnostik=${encodeURIComponent(assessmentId)}` : ''

  const { t } = useTranslation()
  const locale = useLocale()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [initialEquipment] = useState(() => [...readOwnedEquipment()])
  const { data, trainingContext, saveTrainingContext } = useAppData()
  const testGear = trainingContext ? trainingContext.testGear : initialEquipment.length ? initialEquipment : null
  const owned = useMemo(() => new Set(testGear), [testGear])
  const setOwned = (next: Set<EquipmentId>) => saveTrainingContext(updateTestGear([...next], trainingContext ? trainingContext.trainingGear ?? [] : readGear()))

  const discipline = data.profile.disciplineId
    ? disciplineById(data.profile.disciplineId)
    : undefined

  /** Letzte Durchführung je Test — zeigt sofort, was noch aussteht. */
  const lastByTest = useMemo(() => {
    const map = new Map<string, string>()
    for (const result of data.results) {
      if (result.score == null) continue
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
        .filter((test) => !disciplineSlugs.has(test.slug))
        // Der allgemeine Katalog richtet sich nach der Ausstattung. Die
        // Tests der eigenen Sportart bleiben dagegen stehen: sie zu
        // verstecken hiesse, jemandem seine Kernbatterie vorzuenthalten,
        // weil ihm heute ein Gerät fehlt.
        .filter((test) => canPerform(test.equipmentIds, owned, testGear != null))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [filter, disciplineSlugs, owned, testGear],
  )

  const normalize = (value: string) => value.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean)
  const matches = (test: TestDefinition) => {
    if (terms.length === 0) return true
    const text = normalize([
      pick(test.name, locale), test.name.de, test.name.en, pick(test.summary, locale),
      pick(test.equipment, locale), t(`dimensions.${test.dimension}`), test.slug,
    ].join(' '))
    return terms.every((term) => text.includes(term))
  }
  const visibleCore = core.filter(matches)
  const visibleOptional = optional.filter(matches)
  const visibleRest = rest.filter(matches)
  const matchCount = visibleCore.length + visibleOptional.length + visibleRest.length
  const minutes = trainingContext?.minutes ?? null
  const recommendationContext = useMemo(() => ({ testGear, minutes }), [testGear, minutes])
  const recommendation = useMemo(() => {
    if (!discipline || assessmentId) return null
    return recommendFieldTests(nextTests({ ...data.profile, results: data.results }), recommendationContext)
  }, [assessmentId, discipline, data.profile, data.results, recommendationContext])
  const suggestion = recommendation?.options[0]
  const suggestedTest = suggestion ? getTest(suggestion.slug) : null

  const row = (test: TestDefinition) => {
    const last = lastByTest.get(test.slug)
    const origin = discipline ? provenanceOf(discipline.id, test.slug) : 'unknown'
    const missing = missingFor(test.equipmentIds, owned, testGear != null)
    return (
      <li key={test.slug}>
        <Link
          to={`/tests/${test.slug}/details${assessmentQuery}`}
          // min-h-16 hält die Zeile über der 44-px-Grenze, auch wenn der Name
          // nur einzeilig ist.
          className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent-quiet"
        >
          <Thumb src={testImageUrl(test.slug)} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{pick(test.name, locale)}</p>
            <p className="mt-0.5 text-sm text-ink-secondary">{pick(test.summary, locale)}</p>
            <p className="mt-1 text-[12px] text-ink-muted">
              {t(`dimensions.${test.dimension}`)}
              {origin === 'document' && ` · ${t('assessments.fromDocument')}`}
              {origin === 'addition' && ` · ${t('assessments.addedForDiscipline')}`}
              {test.setting === 'lab' && ` · ${t('tests.labSetting')}`}
              {last && ` · ${t('tests.lastRun', { date: formatDate(last, locale) })}`}
              {!last && ` · ${t('tests.neverRun')}`}
            </p>
            {missing.length > 0 && (
              <p className="mt-0.5 text-[12px] text-ink-muted">
                {t('tests.equipmentMissing', {
                  items: missing
                    .map((group) =>
                      group.map((id) => pick(EQUIPMENT_BY_ID.get(id)?.name, locale) ?? id).join(' / '),
                    )
                    .join(', '),
                })}
              </p>
            )}
          </div>
          <ChevronRight size={16} className="shrink-0 text-ink-muted" aria-hidden />
        </Link>

        <div className="-mt-1 px-4 pb-2">
          <Link
            to={`/tests/${test.slug}${assessmentQuery}`}
            className="inline-flex min-h-11 items-center text-[12px] text-ink-muted underline-offset-2 hover:text-ink hover:underline"
          >
            {t('testInfo.run')}
          </Link>
        </div>
      </li>
    )
  }

  return (
    <>
      <ScreenHeader eyebrow={t('nav.tests')} title={t('tests.title')} intro={t('tests.intro')} />

      {discipline && core.length > 0 && (
        <section className="mineral-surface mb-4 rounded-[var(--radius)] border border-line bg-surface p-5 sm:p-6" data-testid="tests-hero">
          <h2 className="text-xl font-semibold">{pick(discipline.name, locale)}</h2>
          <p className="mt-2 text-sm text-ink-secondary">{t('look.tests.measured', { measured: core.filter((c) => lastByTest.has(c.slug)).length, total: core.length })}</p>
          <Segments total={core.length} done={core.filter((c) => lastByTest.has(c.slug)).length} className="mt-3" />
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="min-w-[14rem] flex-1">
          <span className="mb-1.5 block text-sm font-medium">{t('terraDiagnostics.catalogSearch')}</span>
          <span className="relative block">
            <Search size={17} aria-hidden className="pointer-events-none absolute top-3.5 left-3 text-ink-muted" />
            <input type="search" className="min-h-12 w-full rounded-md border border-line-strong bg-surface py-2 pr-3 pl-10 text-base"
              value={query} onChange={(event) => setQuery(event.target.value)} />
          </span>
        </label>
        <SearchEntry testId="tests-search" />
      </div>
      {terms.length > 0 && (
        <p role="status" className="mb-4 text-sm text-ink-secondary">
          {matchCount > 0 ? t('tests.count', { count: matchCount }) : t('terraDiagnostics.catalogNoResults')}
        </p>
      )}

      <div className="mb-4">
        <SportSelector />
      </div>

      <EquipmentFilter owned={owned} onChange={setOwned} onUnspecify={() => saveTrainingContext({ testGear: null, trainingGear: null })} known={testGear != null} locale={locale} expanded={hash === '#test-equipment'} />

      {recommendation && terms.length === 0 && (
        <section className="mineral-surface my-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-accent/40 bg-surface p-4 sm:p-5">
          <div className="min-w-0">
            <h2 className="label-tag">{t('performance.cards.next')}</h2>
            {suggestion && suggestedTest ? (
              <>
                <h3 className="mt-1 text-xl leading-tight font-semibold">{pick(suggestedTest.name, locale)}</h3>
                <div className="mt-2">
                  <TestRecommendationNotes test={suggestedTest} suggestion={suggestion} context={recommendationContext} goalKey={data.profile.goalKey} />
                </div>
              </>
            ) : <div className="mt-2"><TestRecommendationEmpty constraints={recommendation.constraints} /></div>}
          </div>
          {suggestedTest && (
            <Button asChild size="sm">
              <Link to={`/tests/${suggestedTest.slug}/details`}>{t('testDetail.open')}</Link>
            </Button>
          )}
        </section>
      )}

      {discipline && (
        <>
          {(visibleCore.length > 0 || terms.length === 0) && (
          <Panel className="mineral-surface mb-4">
            <PanelHeader
              title={t('tests.coreFor', { sport: pick(discipline.name, locale) })}
              subtitle={pick(rationaleFor(discipline.id), locale) ?? ''}
            />
            <ul className="divide-y divide-line">{visibleCore.map(row)}</ul>
          </Panel>
          )}

          {visibleOptional.length > 0 && (
            <Panel className="mb-4">
              <PanelHeader
                title={t('tests.optionalFor', { sport: pick(discipline.name, locale) })}
                note={t('tests.optionalHint')}
              />
              <ul className="divide-y divide-line">{visibleOptional.map(row)}</ul>
            </Panel>
          )}
        </>
      )}

      <Panel>
        <PanelHeader
          title={discipline ? t('tests.otherTests') : t('tests.catalog')}
          subtitle={
            testGear != null
              ? t('tests.equipmentDoable', { count: visibleRest.length })
              : t('tests.count', { count: visibleRest.length })
          }
        />
        <div className="-mx-px overflow-x-auto border-b border-line px-4 py-3">
          <SegmentedControl<Filter>
            label={t('tests.filter')}
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((key) => ({
              value: key,
              // Kurzform: die volle Kategoriebezeichnung bricht im Chip um.
              label: key === 'all' ? t('tests.all') : t(`categoriesShort.${key}`),
            }))}
          />
        </div>
        {visibleRest.length === 0 ? (
          <p className="px-4 py-6 text-[13px] text-ink-secondary">
            {terms.length > 0 ? t('terraDiagnostics.catalogNoResults') : t('tests.equipmentNoneDoable')}
          </p>
        ) : (
          <ul className="divide-y divide-line">{visibleRest.map(row)}</ul>
        )}
      </Panel>
    </>
  )
}
