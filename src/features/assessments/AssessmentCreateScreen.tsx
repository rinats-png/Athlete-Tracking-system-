import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, ChevronDown, Clock, Layers, TriangleAlert } from 'lucide-react'
import { SearchField, TextFieldCard } from '@/components/ui/FieldCard'
import { TestThumb } from '@/features/shared/TestRows'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { InfoNote } from '@/components/ui/InfoNote'
import { splitLead } from '@/features/tests/preparation'
import { Button } from '@/components/ui/Button'
import { TEST_BATTERIES, batteryDimensions, disciplineBattery } from '@/data/testBatteries'
import { provenanceOf, additionReason } from '@/data/documentCoverage'
import { TEST_CATALOG, getTest, type TestDefinition } from '@/data/testCatalog'
import { disciplineById, coreSlugs, optionalSlugs } from '@/data/sportProfiles'
import { useRationale } from '@/features/shared/useRationale'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PERFORMANCE_DIMENSIONS } from '@/types/domain'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { defaultAssessmentTitle } from '@/domain/assessment'
import { cn } from '@/lib/utils'
import type { PerformanceDimension, TestCategory } from '@/types/domain'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { isDay } from '@/domain/inputValidation'
import { localDay } from '@/domain/diary'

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
 * Diagnostik anlegen.
 *
 * Der Bildschirm beantwortet vor dem Start die Frage, die nach dem Test
 * niemand mehr beantworten kann: welche Achsen deckt dieser Termin ab? Eine
 * fehlende Achse ist danach nicht nachtragbar, ohne den Vergleich zu
 * verzerren — deshalb steht die Lücke hier und nicht im Ergebnis.
 *
 * REIHENFOLGE ALS AUSSAGE: erst die Tests der eigenen Sportart mit ihrer
 * Begründung, dann die ergänzenden derselben Sportart, dann der übrige
 * Katalog, zuletzt die allgemeinen Batterien. Vorher standen die allgemeinen
 * Batterien und die Fähigkeitsgliederung ganz oben — damit sah der Bildschirm
 * aus wie eine Auswahl aus einem Fitnesskatalog, und der Zusammenhang zur
 * Sportart war nirgends sichtbar.
 *
 * Der allgemeine Weg bleibt vollwertig und ist erreichbar, ohne die
 * Sportartauswahl rückgängig zu machen.
 */
export function AssessmentCreateScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const rationale = useRationale()
  const navigate = useNavigate()
  const { data, saveAssessment } = useAppData()

  // Die Batterie zur gewählten Disziplin steht vorn und ist vorausgewählt.
  // Wer keine Disziplin angegeben hat, bekommt wie bisher die allgemeine —
  // die Liste wird nicht kürzer, nur anders sortiert.
  const suggested = useMemo(
    () => disciplineBattery(data.profile.disciplineId),
    [data.profile.disciplineId],
  )
  const batteries = useMemo(
    () => (suggested ? [suggested, ...TEST_BATTERIES] : TEST_BATTERIES),
    [suggested],
  )
  const initialSlug = suggested?.slug ?? 'general_fitness'

  // Herkunft eines Tests bezogen auf die gewählte Disziplin. Ohne Disziplin
  // gibt es keine Herkunft — dann steht bei keinem Test etwas.
  const disciplineId = data.profile.disciplineId
  const origin = (slug: string) =>
    disciplineId ? provenanceOf(disciplineId, slug) : 'unknown'

  const [batterySlug, setBatterySlug] = useState<string | null>(initialSlug)
  const [selected, setSelected] = useState<string[]>(
    () =>
      (suggested ?? TEST_BATTERIES.find((b) => b.slug === 'general_fitness'))?.testSlugs ?? [],
  )
  const discipline = disciplineId ? disciplineById(disciplineId) : undefined
  const coreTests = useMemo(
    () => (discipline ? coreSlugs(discipline) : []).map(getTest).filter((x): x is TestDefinition => x != null),
    [discipline],
  )
  const optionalTests = useMemo(
    () =>
      (discipline ? optionalSlugs(discipline) : []).map(getTest).filter((x): x is TestDefinition => x != null),
    [discipline],
  )
  const disciplineSlugs = useMemo(
    () => new Set([...coreTests, ...optionalTests].map((test) => test.slug)),
    [coreTests, optionalTests],
  )
  const otherTests = useMemo(
    () =>
      TEST_CATALOG.filter((test) => !disciplineSlugs.has(test.slug)).sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
    [disciplineSlugs],
  )
  // Aufgeklappt nur, wenn jemand danach fragt: der übrige Katalog ist lang,
  // und er ist hier nicht die Hauptsache.
  const [showOther, setShowOther] = useState(false)
  const [query, setQuery] = useState('')
  const needle = query.trim().toLocaleLowerCase()
  // Die Suche fügt Tests hinzu: höchstens sechs Treffer, die Liste unten bleibt vollständig.
  const found = needle ? TEST_CATALOG.filter((test) => pick(test.name, locale)?.toLocaleLowerCase().includes(needle)).slice(0, 6) : []
  const [allOptional, setAllOptional] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')

  const [performedOn, setPerformedOn] = useState(() => localDay())
  const [title, setTitle] = useState('')

  const chooseBattery = (slug: string) => {
    const battery = batteries.find((b) => b.slug === slug)
    if (!battery) return
    setBatterySlug(slug)
    setSelected(battery.testSlugs)
  }

  const toggleTest = (slug: string) => {
    setSelected((current) => {
      const next = current.includes(slug)
        ? current.filter((s) => s !== slug)
        : [...current, slug]
      // Sobald von der Vorlage abgewichen wird, ist es keine Batterie mehr.
      const battery = batterySlug ? batteries.find((b) => b.slug === batterySlug) : null
      const matches =
        battery &&
        battery.testSlugs.length === next.length &&
        battery.testSlugs.every((s) => next.includes(s))
      if (!matches) setBatterySlug(null)
      return next
    })
  }

  const covered = useMemo(() => {
    const set = new Set<PerformanceDimension>()
    for (const slug of selected) {
      const test = getTest(slug)
      if (!test) continue
      for (const d of Object.keys(test.dimensionMetrics)) set.add(d as PerformanceDimension)
    }
    return set
  }, [selected])

  const missing = PERFORMANCE_DIMENSIONS.filter((d) => !covered.has(d))

  const estimatedMinutes = useMemo(
    () =>
      batterySlug
        ? (batteries.find((b) => b.slug === batterySlug)?.durationMinutes ?? 0)
        : // Ohne Vorlage grob geschätzt: 20 Minuten je Test inklusive Pause.
          selected.length * 20,
    [batterySlug, batteries, selected.length],
  )

  // Ausgewählte Tests, die nicht schon in den Disziplinlisten stehen.
  const extraSelected = useMemo(
    () =>
      selected
        .filter((slug) => !disciplineSlugs.has(slug))
        .map(getTest)
        .filter((x): x is TestDefinition => x != null)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [selected, disciplineSlugs],
  )

  /**
   * Eine Testzeile mit Kästchen, Begründung und Herkunft.
   *
   * Die Begründung steht direkt an der Zeile und nicht in einem Tooltip: wer
   * entscheiden soll, ob er einen Test mitmacht, muss lesen können, wozu er
   * dient — auf dem Telefon gibt es kein Überfahren mit der Maus.
   */
  const testRow = (test: TestDefinition, isCore: boolean) => {
    const checked = selected.includes(test.slug)
    const why = disciplineId ? additionReason(disciplineId, test.slug) : null
    // Sichtbar ist der erste Satz; der Rest der Begründung steht hinter dem ⓘ.
    const [lead, rest] = splitLead(pick(why ?? test.summary, locale))
    return (
      <li key={test.slug} className="flex items-center gap-1 border-t border-line pr-[15px] first:border-t-0">
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-[11px] py-[11px] pl-[15px]">
          <TestThumb slug={test.slug} category={test.category} />
          <span className="min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">
            <span className="k-h3 block text-ink">{pick(test.name, locale)}</span>
            <span className="k-small mt-[3px] block">
              {t(`dimensions.${test.dimension}`)}
              {isCore && ` · ${t('assessments.core')}`}
              {origin(test.slug) === 'document' && ` · ${t('assessments.fromDocument')}`}
              {origin(test.slug) === 'addition' && ` · ${t('assessments.addedForDiscipline')}`}
              {test.setting === 'lab' && ` · ${t('tests.labSetting')}`}
            </span>
            {why && <span className="k-small mt-[3px] block">{lead}</span>}
          </span>
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggleTest(test.slug)}
            className="size-5 shrink-0 accent-[var(--accent)]"
          />
        </label>
        {(rest || !why) && <InfoNote title={pick(test.name, locale)} text={[lead, rest].filter(Boolean).join(' ')} />}
      </li>
    )
  }

  // Sofortsperre: zwei Tipps vor dem nächsten Rendern legten zwei Termine an.
  const startedRef = useRef(false)
  const start = () => {
    if (selected.length === 0 || startedRef.current) return
    startedRef.current = true
    const id = newId()
    const now = new Date().toISOString()
    saveAssessment({
      id,
      title: title.trim() || defaultAssessmentTitle(batterySlug, performedOn, locale),
      batterySlug,
      performedOn,
      status: 'in_progress',
      plannedTestSlugs: selected,
      readiness: null,
      nextAssessmentOn: null,
      createdAt: now,
      completedAt: null,
    })
    navigate(`/diagnostik/${id}`)
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('assessments.back')}
        </Link>
      </Button>

      <ScreenHeader eyebrow={t('messen.pickEyebrow')} title={t('messen.pickTitle')} intro={[t('assessments.newIntro'), discipline && rationale(discipline.id)].filter(Boolean).join(' ')} />

      <div className="mb-4 max-w-2xl space-y-3">
        <Link to="/tests" className="panel flex min-h-16 items-center gap-3 px-[15px] py-[11px]" data-testid="assessment-sport">
          <span className="min-w-0 flex-1">
            <span className="k-small block">{t('messen.sport')}</span>
            <span className="block text-[16px] font-[690] text-ink [overflow-wrap:anywhere]">{discipline ? pick(discipline.name, locale) : t('tests.chooseSport')}</span>
          </span>
          <ChevronDown size={17} aria-hidden className="shrink-0 text-ink-secondary" />
        </Link>
        <TextFieldCard
          label={t('assessments.date')}
          type="date"
          value={performedOn}
          onChange={(e) => setPerformedOn(e.target.value)}
          message={isDay(performedOn) ? null : t('validation.date')}
        />
        <SearchField label={t('messen.addTest')} value={query} onChange={(e) => setQuery(e.target.value)} />
        {found.length > 0 && <ul className="panel py-[3px]" data-testid="assessment-found">{found.map((test) => testRow(test, false))}</ul>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <div className="min-w-0 space-y-4 md:col-span-2 lg:col-span-3">
          {discipline ? (
            <>
              <section>
                <h2 className="section-title mb-[11px]">{t('messen.suggestions', { sport: pick(discipline.name, locale) })}</h2>
                <ul className="panel py-[3px]">{coreTests.map((test) => testRow(test, true))}</ul>
              </section>

              <Button variant="secondary" size="lg" className="min-h-[48px] w-full" onClick={() => document.getElementById('testreihen')?.scrollIntoView({ block: 'start' })}>
                {t('messen.chooseBattery')}
                <Layers size={17} aria-hidden />
              </Button>

              {optionalTests.length > 0 && (
                <Panel>
                  <PanelHeader
                    title={t('assessments.moreForSport', { sport: pick(discipline.name, locale) })}
                    note={t('assessments.moreForSportHint')}
                  />
                  <ul>
                    {/* Gekürzt: die ersten sechs und alles bereits Angehakte. */}
                    {optionalTests
                      .filter((test, i) => allOptional || i < 6 || selected.includes(test.slug))
                      .map((test) => testRow(test, false))}
                  </ul>
                  {optionalTests.length > 7 && (
                    <button
                      type="button"
                      aria-expanded={allOptional}
                      onClick={() => setAllOptional((v) => !v)}
                      className="flex min-h-12 w-full items-center justify-center border-t border-line text-[14px] font-semibold text-accent-text"
                    >
                      {allOptional
                        ? t('tests.showLess')
                        : t('tests.showMore', { count: optionalTests.filter((test, i) => i >= 6 && !selected.includes(test.slug)).length })}
                    </button>
                  )}
                </Panel>
              )}
            </>
          ) : (
            <Panel>
              <PanelHeader
                title={t('assessments.noSportTitle')}
                note={t('assessments.noSportHint')}
              />
              <div className="px-4 py-3">
                <Button asChild variant="outline" size="sm">
                  <Link to="/tests">{t('tests.chooseSport')}</Link>
                </Button>
              </div>
            </Panel>
          )}

          <Button variant="primary" size="lg" className="min-h-[52px] w-full" disabled={selected.length === 0 || !isDay(performedOn)} onClick={start}>
                <Check size={15} strokeWidth={2.5} aria-hidden />
                {t('assessments.start')}
          </Button>

          {/* Was durch eine Batterie oder aus dem übrigen Katalog dazukam,
              steht hier. Ohne diese Liste wäre nach dem Antippen einer
              allgemeinen Batterie nirgends zu sehen, was der Termin
              tatsächlich enthält — die Häkchen lägen in einem eingeklappten
              Bereich. */}
          {extraSelected.length > 0 && (
            <Panel>
              <PanelHeader
                title={t('assessments.alsoIncluded')}
                note={t('assessments.alsoIncludedHint')}
              />
              <ul>{extraSelected.map((test) => testRow(test, false))}</ul>
            </Panel>
          )}

          {/* Der übrige Katalog: erreichbar, aber nicht die Hauptsache. Erst
              hier taucht die Gliederung nach Fähigkeiten wieder auf. */}
          <Panel>
            <PanelHeader
              title={t('assessments.otherTests')}
              note={t('assessments.otherTestsHint')}
              action={
                <Button variant="ghost" size="sm" onClick={() => setShowOther((v) => !v)}>
                  {showOther ? t('actions.close') : t('assessments.showOther')}
                </Button>
              }
            />
            {showOther && (
              <>
                {/* Die Chip-Reihe ist breiter als ein Telefon. Sie scrollt in
                    sich; ohne min-w-0 an der Rasterspalte darüber hätte sie
                    stattdessen die ganze Seite verbreitert. */}
                <div className="min-w-0 overflow-x-auto border-b border-line px-4 py-3">
                  <SegmentedControl<Filter>
                    label={t('tests.filter')}
                    value={filter}
                    onChange={setFilter}
                    options={FILTERS.map((key) => ({
                      value: key,
                      label: key === 'all' ? t('tests.all') : t(`categoriesShort.${key}`),
                    }))}
                  />
                </div>
                <ul className="max-h-[420px] overflow-y-auto">
                  {otherTests
                    .filter((test) => filter === 'all' || test.category === filter)
                    .map((test) => testRow(test, false))}
                </ul>
              </>
            )}
          </Panel>

          {/* Die allgemeinen Batterien bleiben vollwertig — für alle, die
              ihren Zustand über alle Achsen messen wollen statt für eine
              Disziplin. */}
          <Panel id="testreihen" className="scroll-mt-24">
            <PanelHeader
              title={t('assessments.generalBatteries')}
              note={t('assessments.generalBatteriesHint')}
            />
            <ul className="grid gap-2 px-[18px] pt-1 pb-[18px] sm:grid-cols-2">
              {batteries.map((battery) => (
                <li key={battery.slug}>
                  <button
                    type="button"
                    onClick={() => chooseBattery(battery.slug)}
                    aria-pressed={batterySlug === battery.slug}
                    className={cn(
                      'flex h-full w-full flex-col items-start gap-1 rounded-[14px] p-3.5 text-left transition-colors',
                      batterySlug === battery.slug
                        ? 'bg-accent-quiet ring-2 ring-inset ring-accent'
                        : 'bg-surface-sunken hover:bg-accent-quiet',
                    )}
                  >
                    <span className="text-[14px] font-semibold">
                      {pick(battery.name, locale)}
                      {battery.slug === suggested?.slug ? (
                        <span className="ml-2 align-middle text-[12px] font-medium tracking-wide text-accent">
                          {t('assessments.suggested')}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[12px] leading-snug text-ink-secondary">
                      {pick(battery.description, locale) ?? rationale(battery.slug.replace(/^discipline:/, ''))}
                    </span>
                    <span className="mt-1 flex items-center gap-1 text-[12px] text-ink-muted">
                      <Clock size={12} aria-hidden />
                      {t('assessments.minutes', { count: battery.durationMinutes })} ·{' '}
                      {t('assessments.testCount', { count: battery.testSlugs.length })} ·{' '}
                      {t('assessments.axisCount', { count: batteryDimensions(battery).length })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-2">
          {/* Umfang des Termins. Der Satz darunter sagt, was zusätzliche Tests
              bewirken — und was sie nicht bewirken: eine breitere Grundlage
              macht die EINORDNUNG belastbarer, nicht die einzelne Messung
              genauer. Der Unterschied ist wichtig, sonst verspricht die App
              Präzision, die kein Test liefert. */}
          <Panel>
            <PanelHeader title={t('assessments.scope')} />
            <div className="flex items-baseline gap-4 px-4 pt-3">
              <span>
                <span className="readout font-display text-[30px] leading-none font-semibold">
                  {selected.length}
                </span>
                <span className="ml-1.5 text-[12px] text-ink-muted">
                  {t('assessments.testsWord')}
                </span>
              </span>
              <span>
                <span className="readout font-display text-[30px] leading-none font-semibold">
                  {covered.size}
                  <span className="text-[16px] text-ink-muted">/{PERFORMANCE_DIMENSIONS.length}</span>
                </span>
                <span className="ml-1.5 text-[12px] text-ink-muted">
                  {t('assessments.axesWord')}
                </span>
              </span>
            </div>
            <p className="px-4 py-3 text-[12px] leading-relaxed text-ink-secondary">
              {t('assessments.scopeHint')}
            </p>
          </Panel>

          <Panel>
            <PanelHeader title={t('assessments.coverage')} />
            <ul className="space-y-1.5 px-4 py-4">
              {PERFORMANCE_DIMENSIONS.map((dimension) => (
                <li key={dimension} className="flex items-center gap-2 text-[13px]">
                  <span
                    aria-hidden
                    className={cn(
                      'inline-block h-2 w-2 shrink-0 rounded-full',
                      covered.has(dimension) ? 'bg-accent' : 'bg-line',
                    )}
                  />
                  <span className={covered.has(dimension) ? '' : 'text-ink-muted'}>
                    {t(`dimensions.${dimension}`)}
                  </span>
                </li>
              ))}
            </ul>
            {missing.length > 0 && (
              <p className="flex gap-2 border-t border-line bg-warning/10 px-4 py-3 text-[12px] leading-snug text-ink-secondary">
                <TriangleAlert size={14} className="mt-px shrink-0" aria-hidden />
                <span>{t('assessments.missingAxes', { count: missing.length })}</span>
              </p>
            )}
          </Panel>

          <Panel>
            <PanelHeader title={t('assessments.details')} />
            <div className="space-y-4 px-4 py-4">
              <label className="block">
                <span className="label-tag">{t('assessments.titleField')}</span>
                <input
                  type="text"
                  value={title}
                  maxLength={120}
                  placeholder={isDay(performedOn) ? defaultAssessmentTitle(batterySlug, performedOn, locale) : undefined}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 h-11 w-full field-box rounded-[14px] border bg-surface-raised px-3 text-[16px]"
                />
              </label>
              <p className="text-[12px] text-ink-muted">
                {t('assessments.estimate', { count: estimatedMinutes })}
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
