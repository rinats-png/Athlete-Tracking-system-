import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarDays, ChevronRight, Dumbbell, Gauge, HeartPulse, ListChecks, Plus, Search, Zap } from 'lucide-react'
import { InfoNote } from '@/components/ui/InfoNote'
import { PhotoCard } from '@/components/ui/PhotoCard'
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

      {/* Ein Blickfang (63461/63462, Coach-Foto): die eigene Sportart als
          breite Fotokarte, Text links unten, runde Pfeiltaste rechts. */}
      <Link to={main ? `/sport/${main.id}` : '/profil'} className="block rounded-[var(--radius-card)]" data-testid="diag-my-sport">
        <PhotoCard image={mainImage} className="min-h-[188px] p-5 pr-16">
          <span className="text-[13px] opacity-85">{main ? t('diag.mySportHint', { sport: pick(main.name, locale) }) : t('diag.noSportHint')}</span>
          <span className="mt-0.5 text-[27px] leading-[1.1] font-semibold tracking-[-0.02em]">{t('diag.mySport')}</span>
          {main && (
            <span className="mt-3 flex items-center gap-3">
              <span className="h-1.5 flex-1 overflow-hidden rounded-pill bg-[var(--k-track)]"><span className="block h-full rounded-pill bg-[var(--k-green)]" style={{ width: `${mainSlugs.length ? (mainMeasured / mainSlugs.length) * 100 : 0}%` }} /></span>
              <span className="readout text-[13px]">{t('diag.measured', { n: mainMeasured, of: mainSlugs.length })}</span>
            </span>
          )}
          <span aria-hidden className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]"><ChevronRight size={20} /></span>
        </PhotoCard>
      </Link>

      {/* Bereiche gerade untereinander statt einer Kachelwand. */}
      <RowGroup className="mt-5">
        {AREAS.map((area) => {
          const Icon = AREA_ICONS[area]
          return (
            <Row
              key={area}
              to={`/diagnostik/bereich/${area}`}
              testId={`diag-area-${area}`}
              lead={<span className="relative shrink-0"><RowThumb image={AREA_IMAGE[area]} /><span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border border-glass-border bg-surface-raised text-ink-secondary"><Icon size={13} aria-hidden /></span></span>}
              title={t(`diag.areas.${area}`)}
              sub={t(`diag.areaHints.${area}`)}
            />
          )
        })}
      </RowGroup>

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
