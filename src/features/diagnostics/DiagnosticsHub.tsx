import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarDays, Dumbbell, Gauge, HeartPulse, ListChecks, Plus, Search, Zap } from 'lucide-react'
import { InfoNote } from '@/components/ui/InfoNote'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { testImageUrl } from '@/data/testImages'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { disciplineIdsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById, type Discipline } from '@/data/sportProfiles'
import { TEST_CATALOG } from '@/data/testCatalog'
import { TEST_BATTERIES, disciplineBattery } from '@/data/testBatteries'
import { AREAS, type Area } from '@/domain/areas'
import { pick } from '@/i18n/pick'

const AREA_ICONS: Record<Area, typeof Dumbbell> = {
  strength: Dumbbell,
  endurance: HeartPulse,
  power: Zap,
  speed: Gauge,
}

/**
 * Der Einstieg in die Diagnostik (Konzept §7): «Was möchtest du testen?»
 *
 * Keine Liste beim Öffnen. Sechs Wege: die eigene Sportart, vier
 * Leistungsbereiche, die ganze Datenbank. Darunter die Sportkarten (§8) und
 * die Batterien (§10) — alles, was jemand hier anfangen kann, ohne vorher
 * zu wissen, wie ein Test heisst.
 */
export function DiagnosticsHub() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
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

  // Ruhiges Design (27.10.): Suche, die eigene Sportart als Bildkarte mit
  // Stand, vier Bereiche als Bildkacheln, der Rest als Zeilen.
  const mainSlugs = main ? main.tests.map((e) => e.slug) : []
  const mainMeasured = new Set(data.results.filter((r) => mainSlugs.includes(r.testSlug) && r.score != null).map((r) => r.testSlug)).size
  const mainImage = mainSlugs.map((slug) => testImageUrl(slug)).find(Boolean) ?? AREA_IMAGE.power

  return (
    <>
      <ScreenHeader
        eyebrow={t('diag.eyebrow')}
        title={t('diag.title')}
        intro={t('diag.intro', { count: TEST_CATALOG.length })}
      />

      <Link to="/tests" className="mb-4 flex min-h-12 items-center gap-2.5 rounded-2xl bg-surface-raised px-4 text-[15px] text-ink-secondary" data-testid="diag-search">
        <Search size={18} aria-hidden />
        {t('diag.search')}
      </Link>

      <Link
        to={main ? `/sport/${main.id}` : '/profil'}
        className="scope-stone group grid min-h-44 overflow-hidden rounded-[var(--radius)] border border-line bg-surface sm:grid-cols-[1.2fr_0.8fr]"
        data-testid="diag-my-sport"
      >
        <span className="flex flex-col justify-center p-5 sm:p-7">
          <span className="text-sm text-accent-text">{main ? t('diag.mySportHint', { sport: pick(main.name, locale) }) : t('diag.noSportHint')}</span>
          <span className="mt-1 text-[30px] leading-tight font-semibold tracking-[-0.045em] group-hover:underline">{t('diag.mySport')}</span>
          {main && (
            <span className="mt-4 flex flex-wrap items-center gap-3">
              <progress max={Math.max(1, mainSlugs.length)} value={mainMeasured} aria-label={t('diag.measured', { n: mainMeasured, of: mainSlugs.length })} className="h-1.5 min-w-20 flex-1 accent-[var(--accent)]" />
              <span className="text-xs text-ink-secondary">{t('diag.measured', { n: mainMeasured, of: mainSlugs.length })}</span>
            </span>
          )}
        </span>
        <span className="relative hidden min-h-44 bg-surface-sunken sm:block">
          <img src={mainImage} alt="" decoding="async" className="absolute inset-0 size-full object-cover" />
        </span>
      </Link>

      <ul className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {AREAS.map((area) => {
          const Icon = AREA_ICONS[area]
          return (
            <li key={area}>
              <Link to={`/diagnostik/bereich/${area}`} className="group flex h-full flex-col items-start rounded-[var(--radius)] border border-line bg-surface p-4 hover:border-line-strong" data-testid={`diag-area-${area}`}>
                <span className="grid size-10 place-items-center rounded-md bg-accent-quiet text-accent-text"><Icon size={20} aria-hidden /></span>
                <span className="mt-3 text-[15px] font-semibold group-hover:underline">{t(`diag.areas.${area}`)}</span>
                <span className="mt-1 text-sm leading-snug text-ink-secondary">{t(`diag.areaHints.${area}`)}</span>
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="mt-3 panel px-4">
        <Row to="/tests" lead={<RowThumb><ListChecks aria-hidden /></RowThumb>} title={t('diag.pick')} sub={t('diag.pickHint')} />
      </div>

      <RowGroup className="mt-6" title={t('diag.sports')}>
        {sports.map((sport) => <SportCard key={sport.id} sport={sport} isMain={sport.id === main?.id} />)}
        <Row to="/profil" lead={<RowThumb><Plus aria-hidden /></RowThumb>} title={t('diag.addSport')} />
      </RowGroup>

      <RowGroup className="mt-6" title={t('diag.batteries')} action={<InfoNote text={t('diag.batteriesHint')} title={t('diag.batteries')} />}>
        {batteries.map((battery) => (
          <Row
            key={battery.slug}
            to={`/batterie/${encodeURIComponent(battery.slug)}`}
            title={pick(battery.name, locale)}
            sub={`${t('diag.testCount', { count: battery.testSlugs.length })} · ${battery.durationMinutes} min`}
          />
        ))}
      </RowGroup>

      <RowGroup className="mt-6" title={t('diag.sessions')} action={<InfoNote text={t('diag.sessionsHint')} title={t('diag.sessions')} />}>
        <Row to="/diagnostik/termine" lead={<RowThumb><CalendarDays aria-hidden /></RowThumb>} title={t('assessments.all')} />
      </RowGroup>
    </>
  )
}

/** Bild je Leistungsbereich (Kachel im Diagnostik-Einstieg). */
const AREA_IMAGE: Record<Area, string> = {
  strength: '/testbilder/U_deadlift.jpg',
  endurance: '/testbilder/S_run_5k.webp',
  power: '/testbilder/S_repeated_jump_15s.webp',
  speed: '/testbilder/S_shuttle_5_10_5.webp',
}

/** Sportkarte (Konzept §8): Name, Zahl der Tests, eigene Ergebnisse, offene Tests. */
export function SportCard({ sport, isMain }: { sport: Discipline; isMain: boolean }) {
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
