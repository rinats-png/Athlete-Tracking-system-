import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarDays, ChevronRight, Dumbbell, Gauge, HeartPulse, ListChecks, Plus, Search, Zap } from 'lucide-react'
import { InfoNote } from '@/components/ui/InfoNote'
import { PhotoCard } from '@/components/ui/PhotoCard'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { testImageUrl, testThumbImage } from '@/data/testImages'
import { NEUTRAL_IMAGE } from '@/data/visuals'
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
  const mainImage = mainSlugs.map((slug) => testImageUrl(slug)).find((src) => src && src !== NEUTRAL_IMAGE) ?? testImageUrl(AREA_TEST.power)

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
        <PhotoCard image={mainImage} className="min-h-[188px] p-5">
          <span className="text-[13px] opacity-85">{main ? t('diag.mySportHint', { sport: pick(main.name, locale) }) : t('diag.noSportHint')}</span>
          <span className="mt-0.5 text-[27px] leading-[1.1] font-semibold tracking-[-0.02em]">{t('diag.mySport')}</span>
          {main && (
            <span className="mt-3 flex items-center gap-3">
              <span className="h-1.5 flex-1 overflow-hidden rounded-pill bg-[var(--k-track)]"><span className="block h-full rounded-pill bg-[var(--k-green)]" style={{ width: `${mainSlugs.length ? (mainMeasured / mainSlugs.length) * 100 : 0}%` }} /></span>
              <span className="readout text-[13px]">{t('diag.measured', { n: mainMeasured, of: mainSlugs.length })}</span>
            </span>
          )}
          <span aria-hidden className="absolute top-4 right-4 grid size-11 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]"><ChevronRight size={20} /></span>
        </PhotoCard>
      </Link>

      {/* Bereiche gerade untereinander statt einer Kachelwand. */}
      <RowGroup flat className="mt-3">
        {AREAS.map((area) => {
          const Icon = AREA_ICONS[area]
          const image = testThumbImage(AREA_TEST[area])
          return (
            <Row
              key={area}
              to={`/diagnostik/bereich/${area}`}
              testId={`diag-area-${area}`}
              lead={image === NEUTRAL_IMAGE ? <IconThumb><Icon aria-hidden /></IconThumb> : <RowThumb image={image} />}
              title={t(`diag.areas.${area}`)}
              sub={t(`diag.areaHints.${area}`)}
            />
          )
        })}
        <Row to="/tests" lead={<IconThumb><ListChecks aria-hidden /></IconThumb>} title={t('diag.pick')} sub={t('diag.pickHint')} />
      </RowGroup>

      <RowGroup flat className="mt-7" title={t('diag.sports')}>
        {sports.map((sport) => <SportCard key={sport.id} sport={sport} isMain={sport.id === main?.id} />)}
        <Row to="/profil" lead={<IconThumb><Plus aria-hidden /></IconThumb>} title={t('diag.addSport')} />
      </RowGroup>

      <RowGroup flat className="mt-7" title={t('diag.batteries')} action={<InfoNote text={t('diag.batteriesHint')} title={t('diag.batteries')} />}>
        {batteries.map((battery) => (
          <Row
            key={battery.slug}
            to={`/batterie/${encodeURIComponent(battery.slug)}`}
            title={pick(battery.name, locale)}
            sub={`${t('diag.testCount', { count: battery.testSlugs.length })} · ${battery.durationMinutes} min`}
          />
        ))}
      </RowGroup>

      <RowGroup flat className="mt-7" title={t('diag.sessions')} action={<InfoNote text={t('diag.sessionsHint')} title={t('diag.sessions')} />}>
        <Row to="/diagnostik/termine" lead={<IconThumb><CalendarDays aria-hidden /></IconThumb>} title={t('assessments.all')} />
      </RowGroup>
    </>
  )
}

/** Symbol in der Breite eines Listenbilds: Titel mit und ohne Bild stehen bündig. */
function IconThumb({ children }: { children: ReactNode }) {
  return (
    <span className="flex w-[57px] shrink-0 justify-center min-[360px]:w-[66px]">
      <RowThumb>{children}</RowThumb>
    </span>
  )
}

/** Testbild, das einen Leistungsbereich in der Liste vertritt. */
const AREA_TEST: Record<Area, string> = {
  strength: 'back_squat_1rm',
  endurance: 'cooper_12min',
  power: 'countermovement_jump',
  speed: 'sprint_30m',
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
      lead={<IconThumb><ListChecks aria-hidden /></IconThumb>}
      title={pick(sport.name, locale)}
      sub={`${isMain ? t('sport.isMain') : t('sport.isAdditional')} · ${t('diag.testCount', { count: slugs.length })} · ${t('diag.resultCount', { count: resultCount })} · ${t('diag.openCount', { count: slugs.length - measured.size })}`}
    />
  )
}
