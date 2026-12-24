import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarDays, ArrowUpRight, Dumbbell, Gauge, HeartPulse, ListChecks, MapPin, PackageOpen, Plus, Search, SlidersHorizontal, Users, Zap, Bike } from 'lucide-react'
import { InfoNote } from '@/components/ui/InfoNote'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { MoreList } from '@/features/shared/TestRows'
import { SportHero } from '@/components/ui/SportHero'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { testImageUrl } from '@/data/testImages'
import { NEUTRAL_IMAGE, pictureProps } from '@/data/exerciseImages'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useWide } from '@/features/shared/useWide'
import { disciplineIdsOf } from '@/features/shared/profileContext'
import { durationLabel, equipmentLabel } from '@/features/shared/testMeta'
import { useAppData } from '@/lib/store/AppDataProvider'
import { coreSlugs, disciplineById, type Discipline } from '@/data/sportProfiles'
import { TEST_CATALOG, getTest, type TestDefinition } from '@/data/testCatalog'
import { TEST_BATTERIES, disciplineBattery } from '@/data/testBatteries'
import { AREAS, testsForArea, type Area } from '@/domain/areas'
import { UNIVERSAL_TEST_SLUGS } from '@/domain/diagnosticProfile'
import { GEAR_FILTERS, matchesQuick } from '@/domain/testFilter'
import { formatDate } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { loadExtra } from '@/i18n'

const AREA_ICONS: Record<Area, typeof Dumbbell> = {
  strength: Dumbbell,
  endurance: HeartPulse,
  power: Zap,
  speed: Gauge,
}

const GEAR_ICONS: Record<(typeof GEAR_FILTERS)[number], typeof Dumbbell> = {
  noGear: PackageOpen,
  weights: Dumbbell,
  erg: Bike,
  track: MapPin,
  partner: Users,
}

/** Kachelbild je Fähigkeit: das erste Testbild, das die Einstiegskarten nicht schon zeigen. */
const AREA_PICS: Record<Area, readonly string[]> = {
  strength: ['back_squat_1rm', 'chin_up_max_reps'],
  endurance: ['cooper_12min', 'run_10k', 'row_2000m'],
  power: ['countermovement_jump', 'standing_broad_jump', 'squat_jump'],
  speed: ['sprint_30m', 'sprint_20m', 'sprint_10m'],
}

const NOTHING = { sportSlugs: new Set<string>(), doneSlugs: new Set<string>(), dueSlugs: new Set<string>() }

/**
 * Der Einstieg in die Diagnostik (Konzept §7): «Was kann ich heute messen?»
 *
 * Eine Bibliothek statt einer Liste: die eigene Sportart, ein paar
 * Einstiegstests mit Dauer und Gerät, dann der Weg über die Ausrüstung und
 * über die Fähigkeit. Sportarten, Batterien und Termine stehen dahinter,
 * ab 1024 px in einer Seitenspalte.
 */
export function DiagnosticsHub() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  // Die Seite steht ohne den Zusatzteil des Wörterbuchs; er bringt nur die Zeitangaben nach.
  useEffect(() => void loadExtra(), [])
  const main = disciplineById(data.profile.disciplineId)
  const sports = disciplineIdsOf(data.profile)
    .map((id) => disciplineById(id))
    .filter((d): d is Discipline => d != null)

  const batteries = useMemo(() => {
    const own = main ? disciplineBattery(main.id) : null
    const forSports = TEST_BATTERIES.filter(
      (b) => !b.disciplineIds || b.disciplineIds.some((id) => sports.some((s) => s.id === id)),
    )
    return [...(own ? [own] : []), ...forSports]
  }, [main, sports])

  /** Letzte Durchführung je Test. */
  const lastByTest = useMemo(() => {
    const map = new Map<string, string>()
    for (const result of data.results) {
      const seen = map.get(result.testSlug)
      if (!seen || result.performedAt > seen) map.set(result.testSlug, result.performedAt)
    }
    return map
  }, [data.results])

  const mainSlugs = main ? main.tests.map((e) => e.slug) : []
  const mainMeasured = new Set(data.results.filter((r) => mainSlugs.includes(r.testSlug) && r.score != null).map((r) => r.testSlug)).size

  // Einstieg: die ersten Kerntests der Sportart in Katalogreihenfolge, ohne
  // Sportart die vier allgemeinen. Keine Rangfolge aus Vergleichswerten.
  const entry = useMemo(() => {
    const slugs: readonly string[] = main ? coreSlugs(main) : UNIVERSAL_TEST_SLUGS
    return slugs.map(getTest).filter((test): test is TestDefinition => test != null && test.setting !== 'lab').slice(0, 4)
  }, [main])
  // Kein Motiv zweimal auf einem Bildschirm (Gestaltungsregel 8).
  const shownImages = new Set<string | null>(entry.map((test) => testImageUrl(test.slug)).filter((src) => src !== NEUTRAL_IMAGE))
  const areaTiles = AREAS.map((area) => {
    const slug = AREA_PICS[area].find((candidate) => !shownImages.has(testImageUrl(candidate))) ?? AREA_PICS[area][0]
    const image = testImageUrl(slug)
    shownImages.add(image)
    return { area, image, name: t(`diag.areaTitle.${area}`) }
  })
  // Die Spaltenzahl folgt dem längsten Wort der Sprache (und der Textgrösse):
  // passt es nicht in die halbe Breite, steht eine Spalte.
  const longest = Math.max(...areaTiles.map((tile) => tile.name.length))
  const wide = useWide()
  const sportsList = (
    <RowGroup flat className="mt-8 lg:mt-0" title={t('diag.sports')} testId="diag-sports">
      {sports.map((sport) => <SportCard key={sport.id} sport={sport} isMain={sport.id === main?.id} />)}
      <Row to="/profil" lead={<RowThumb><Plus aria-hidden /></RowThumb>} title={t('diag.addSport')} />
    </RowGroup>
  )
  const entryImages = new Set<string | null>()

  return (
    <>
      <ScreenHeader
        eyebrow={t('diag.eyebrow')}
        title={t('diag.title')}
        intro={t('diag.intro', { count: TEST_CATALOG.length })}
        introLink={{ to: '/tests', label: t('tests.catalog') }}
        className="[&_h1]:text-[clamp(24px,7vw,40px)]"
      />

      {/* Ein Feld: Tippen sucht, das Symbol rechts führt zu den Filtern. */}
      <div className="mb-4 flex min-h-[52px] items-center rounded-pill border border-line bg-surface shadow-[var(--elev-1)]">
        <Link to="/tests" className="flex min-h-[50px] min-w-0 flex-1 items-center gap-2.5 rounded-pill pl-5 text-[15px] text-ink-secondary" data-testid="diag-search">
          <Search size={18} aria-hidden className="shrink-0" />
          {t('diag.search')}
        </Link>
        <Link to="/tests?filtern=1" aria-label={t('shelf.filter')} title={t('shelf.filter')} data-testid="diag-filter" className="mr-1 grid size-11 shrink-0 place-items-center rounded-full text-ink-secondary">
          <SlidersHorizontal size={19} aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <SportHero
            testId="diag-hero"
            goTestId="diag-my-sport"
            disciplineId={main?.id ?? null}
            categoryId={main?.categoryId ?? null}
            chip={t(main ? 'tests.yourSport' : 'diag.eyebrow')}
            title={main ? pick(main.name, locale) : t('diag.noSportHint')}
            sub={main ? t('shelf.sportMeasured', { n: mainMeasured, of: mainSlugs.length }) : undefined}
            to={main ? `/sport/${main.id}` : '/profil'}
            go={t(main ? 'shelf.seeTests' : 'tests.chooseSport')}
          />

          <section className="mt-7" data-testid="diag-abilities">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3">
              <h2 className="section-title">{t('shelf.abilities')}</h2>
              <Link to="/tests" data-testid="diag-all-tests" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent-text">{t('tests.catalog')}</Link>
            </div>
            <ul className="grid gap-3 text-[1rem]" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${(longest * 0.58 + 1.6).toFixed(1)}em), 1fr))` }}>
              {areaTiles.map(({ area, image, name }) => (
                <li key={area} className="min-w-0">
                  <Link to={`/diagnostik/bereich/${area}`} data-testid={`diag-area-${area}`} aria-labelledby={`area-name-${area}`} aria-describedby={`area-hint-${area}`} className="block h-full rounded-[var(--radius-card)]">
                    <PhotoCard image={image} className="!flex !min-h-[8.25rem] h-full flex-col justify-end !p-3">
                      <span id={`area-name-${area}`} className="text-[min(1em,6.5vw)] leading-tight font-bold [overflow-wrap:anywhere]">{name}</span>
                      <span id={`area-hint-${area}`} className="mt-1 text-[12px] leading-snug font-medium [overflow-wrap:anywhere]">{t(`diag.areaHints.${area}`)}</span>
                      <ArrowUpRight size={20} aria-hidden className="absolute top-3 right-3" />
                    </PhotoCard>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {!wide && sportsList}

          {entry.length > 0 && (
            <section className="mt-8" data-testid="diag-entry">
              <h2 className="section-title mb-3">{t('shelf.entry')}</h2>
              <ul className="rail-fade -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pt-1 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:[mask-image:none] xl:grid-cols-4">
                {entry.map((test) => {
                  let image = testImageUrl(test.slug)
                  if (entryImages.has(image)) image = NEUTRAL_IMAGE
                  entryImages.add(image)
                  const last = lastByTest.get(test.slug)
                  const Icon = AREA_ICONS[AREAS.find((area) => testsForArea(area).some((x) => x.slug === test.slug)) ?? 'power']
                  const duration = durationLabel(test.slug, t)
                  return (
                    <li key={test.slug} className="w-[15.5rem] max-w-[82%] shrink-0 snap-start sm:w-auto sm:max-w-none">
                      <Link to={`/tests/${test.slug}/details`} data-testid={`diag-entry-${test.slug}`} className="panel flex h-full flex-col overflow-hidden">
                        <span className="k-testbild-grund relative block aspect-[16/10] w-full">
                          {image && image !== NEUTRAL_IMAGE
                            ? <img {...pictureProps(image, 260)} alt="" loading="lazy" decoding="async" className="k-testbild size-full object-cover" />
                            : <span className="grid size-full place-items-center text-[var(--k-image-ink)] [&_svg]:size-10"><Icon aria-hidden strokeWidth={1.5} /></span>}
                        </span>
                        <span className="flex flex-1 flex-col px-4 pt-3 pb-4">
                          <span className="text-[17px] leading-snug font-bold tracking-[-0.01em] hyphens-auto [overflow-wrap:anywhere]">{pick(test.name, locale)}</span>
                          <span className="mt-1 text-[13px] font-semibold text-accent-text">{t(`dimensions.${test.dimension}`)}</span>
                          <span className="mt-1.5 text-[13px] leading-snug text-ink-secondary">
                            {duration && <span className="block">{duration}</span>}
                            <span className="block">{equipmentLabel(test, locale)}</span>
                          </span>
                          <span className="mt-auto pt-2.5 text-[12px] text-ink-muted">
                            {last ? t('tests.lastRun', { date: formatDate(last, locale) }) : t('tests.neverRun')}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <section className="mt-7" data-testid="diag-gear">
            <h2 className="section-title mb-3">{t('shelf.withWhat')}</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3">
              {GEAR_FILTERS.map((key) => {
                const Icon = GEAR_ICONS[key]
                const count = TEST_CATALOG.filter((test) => matchesQuick(test, key, NOTHING)).length
                return (
                  <li key={key}>
                    <Link to={`/tests?filter=${key}`} data-testid={`diag-gear-${key}`} className="panel flex h-full min-h-[116px] flex-col gap-3 p-4">
                      <span className="grid size-11 place-items-center rounded-[14px] bg-accent-quiet text-accent-text"><Icon size={22} aria-hidden /></span>
                      <span>
                        <span className="block text-[15px] leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere]">{t(`shelf.quick.${key}`)}</span>
                        <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('diag.testCount', { count })}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        <aside className="mt-8 min-w-0 lg:mt-0">
          {wide && <div className="mb-7">{sportsList}</div>}
          <MoreList
            title={t('diag.batteries')}
            action={<InfoNote text={t('diag.batteriesHint')} title={t('diag.batteries')} />}
            items={batteries}
            limit={3}
            render={(battery) => (
              <Row
                key={battery.slug}
                to={`/batterie/${encodeURIComponent(battery.slug)}`}
                title={pick(battery.name, locale)}
                sub={`${t('diag.testCount', { count: battery.testSlugs.length })} · ${battery.durationMinutes} min`}
              />
            )}
          />

          <RowGroup flat className="mt-7" title={t('diag.sessions')} action={<InfoNote text={t('diag.sessionsHint')} title={t('diag.sessions')} />}>
            <Row to="/diagnostik/termine" lead={<RowThumb><CalendarDays aria-hidden /></RowThumb>} title={t('assessments.all')} />
          </RowGroup>
        </aside>
      </div>
    </>
  )
}

/** Sportkarte (Konzept §8): Name, Zahl der Tests, eigene Ergebnisse, offene Tests. */
function SportCard({ sport, isMain }: { sport: Discipline; isMain: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const slugs = sport.tests.map((entry) => entry.slug)
  const measured = new Set(data.results.filter((r) => slugs.includes(r.testSlug) && r.score != null).map((r) => r.testSlug))
  const resultCount = data.results.filter((r) => slugs.includes(r.testSlug) && r.score != null).length
  return (
    <Row
      to={`/sport/${sport.id}`}
      lead={<RowThumb><ListChecks aria-hidden /></RowThumb>}
      title={pick(sport.name, locale)}
      sub={`${isMain ? t('sport.isMain') : t('sport.isAdditional')} · ${t('diag.testCount', { count: slugs.length })} · ${t('diag.resultCount', { count: resultCount })} · ${t('diag.openCount', { count: slugs.length - measured.size })}`}
    />
  )
}
