import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Download, Image as ImageIcon } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { SportHero } from '@/components/ui/SportHero'
import { StatTile } from '@/components/ui/StatTile'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { axisLabel } from '@/data/profileAxes'
import { radarProfile } from '@/lib/scoring'
import { situationHeadline } from '@/domain/changeSituation'
import { heldText } from '@/features/shared/situationText'
import { yearOf, yearReview } from '@/domain/yearReview'
import { CARD_HEIGHT, CARD_WIDTH, drawPerformanceCard } from '@/lib/performanceCard'
import { formatChange } from '@/lib/resultView'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { ratingContextOf } from '@/domain/referenceSelection'

/**
 * Der Jahresrückblick und die Karte zum Weitergeben.
 *
 * Das ist die eine Ansicht, die jemand freiwillig öffnet und weiterschickt.
 * Genau deshalb ist sie beim Zählen streng: ein «grösster Fortschritt», der
 * aus einer Tagesschwankung stammt, stünde als Bild in einem Gruppenchat.
 */
const CARD_SENTENCE = {
  all_within: 'year.cardSentenceNone',
  judged_within: 'year.cardSentenceJudged',
  open: 'year.cardSentenceOpen',
  no_comparison: 'year.cardSentenceNoComparison',
  no_result: 'year.cardSentenceNoComparison',
} as const

export function YearReviewScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const years = useMemo(
    () =>
      [...new Set(data.results.map((r) => yearOf(r.performedAt)))].sort(
        (a, b) => b - a,
      ),
    [data.results],
  )
  const [year, setYear] = useState(() => years[0] ?? new Date().getFullYear())



  const review = useMemo(
    () => yearReview(data.results, data.assessments, year, ratingContextOf(data.profile)),
    [data.results, data.assessments, year, data.profile],
  )
  const axes = useMemo(
    // Nur Messungen dieses Jahres: «4 von 5 Achsen gemessen» steht unter der Jahreszahl.
    () => radarProfile(data.results.filter((r) => yearOf(r.performedAt) === year), 'population', new Date(`${year}-12-31T23:59:59Z`), data.profile.disciplineId, ratingContextOf(data.profile)),
    [data.results, year, data.profile],
  )
  const headline = situationHeadline(review.situations)
  const heldChanges = review.changes.flatMap((c) => (c.held ? [{ slug: c.testSlug, held: c.held }] : []))
  const named = ({ slug, held }: (typeof heldChanges)[number]) => `${pick(getTest(slug)?.name, locale) ?? slug}: ${heldText(slug, held, t, locale)}`
  const sport = data.profile.disciplineId ? disciplineById(data.profile.disciplineId) : null

  /**
   * Die Karte wird GEZEICHNET, sobald sie zu sehen ist — nicht erst beim
   * Herunterladen. Vorher stand an der Stelle ein leerer Rahmen, und wer
   * eine Vorschau erwartet, sah einen Fehler. Wer sie weitergibt, soll
   * vorher wissen, was daraufsteht.
   */
  const paint = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return false
    // Fortschritt und Rückgang stehen beide im Satz; «keine Veränderung» nur, wo alle Tests beurteilt sind (Regel 7).
    const belegt = ([['year.cardSentenceGain', review.biggestGain], ['year.cardSentenceDrop', review.biggestDrop]] as const).flatMap(([key, c]) =>
      c ? [t(key, { test: pick(getTest(c.testSlug)?.shortName, locale) ?? c.testSlug, change: formatChange(c.testSlug, c, locale) })] : [],
    )
    const sentence = headline === 'changed' ? belegt.join(' ') : heldChanges[0] ? named(heldChanges[0]) : t(CARD_SENTENCE[headline])
    drawPerformanceCard(canvas, {
      locale,
      title: pick(sport?.name, locale) ?? t('year.generalProfile'),
      subtitle: String(review.year),
      coverage: t('radar.measured', { count: axes.filter((a) => a.hasData).length, total: axes.length }),
      measured: axes.filter((a) => a.hasData).map((a) => axisLabel(a.axisId, t, locale)),
      axes: axes.map((axis) => ({ label: axisLabel(axis.axisId, t, locale), score: axis.score })),
      changes: review.changes.slice(0, 6).map((change) => ({
        label: pick(getTest(change.testSlug)?.shortName, locale) ?? change.testSlug,
        percent: change.changePercent,
        change: formatChange(change.testSlug, change, locale),
        up: change.up,
        proven: change.proven,
      })),
      sentence,
      footer: t('year.cardFooter', { results: review.results, year: review.year }),
      caveat: [...(axes.some((a) => a.score != null) ? [t('year.cardAxesNote')] : []), t('year.cardCaveat')].join(' '),
      labels: {
        proven: t('year.cardProven'),
        withinNoise: t('year.cardWithinNoise'),
        open: t('year.cardOpen'),
        profile: t('year.cardProfile'),
        changes: t('year.development'),
      },
    })
    return true
  }, [axes, headline, locale, review, sport, t])

  useEffect(() => {
    paint()
  }, [paint])

  if (data.results.length === 0) {
    return <EmptyState title={t('year.emptyTitle')} body={t('year.emptyBody')} />
  }

  const download = () => {
    const canvas = canvasRef.current
    if (!paint() || !canvas) return
    const link = document.createElement('a')
    link.download = `kydon-${review.year}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/analyse">
          <ArrowLeft size={14} aria-hidden />
          {t('nav.analysis')}
        </Link>
      </Button>
      <ScreenHeader
        eyebrow={t('nav.analysis')}
        title={t('year.title', { year: review.year })}
        intro={t('year.intro')}
      />

      {years.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {years.map((candidate) => (
            <Button
              key={candidate}
              variant={candidate === year ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setYear(candidate)}
            >
              {candidate}
            </Button>
          ))}
        </div>
      )}

      <SportHero
        testId="year-hero"
        className="mb-3"
        disciplineId={data.profile.disciplineId}
        categoryId={data.profile.sportCategoryId}
        chip={[pick(sport?.name, locale), review.year].filter(Boolean).join(' · ')}
        title={t('year.heroTitle', { count: review.results })}
        sub={`${review.testsUsed} ${t('year.testsUsed')} · ${review.assessments} ${t('year.assessments')}`}
      />
      <div className="mb-3 grid grid-cols-2 gap-3 [&>*]:rounded-[var(--radius-card)] [&>*]:bg-surface-sunken">
        <StatTile label={t('year.personalBests')} value={String(review.personalBests)} />
        <StatTile label={t('year.activeMonths')} value={t('year.ofTwelve', { count: review.activeMonths })} />
      </div>
      <Button variant="primary" size="md" className="mb-4 w-full sm:w-auto" onClick={() => canvasRef.current?.scrollIntoView({ block: 'center' })}>
        {t('year.toCard')}
        <ImageIcon size={16} aria-hidden />
      </Button>

      <div className="grid gap-4">
        <Panel>
          <PanelHeader title={t('year.development')} note={t('year.developmentHint')} />
          <div className="px-4 py-4 text-[14px] leading-relaxed" data-testid="year-development">
            {review.biggestGain && (
              <p className="text-good">
                {t('year.gain', {
                  test: pick(getTest(review.biggestGain.testSlug)?.name, locale),
                  change: formatChange(review.biggestGain.testSlug, review.biggestGain, locale),
                })}
              </p>
            )}
            {headline !== 'changed' && (
              <p className="text-ink-secondary">
                {t(headline === 'all_within' || headline === 'judged_within' ? (heldChanges.length > 0 ? 'year.noGainHeld' : 'year.noGain') : CARD_SENTENCE[headline])}
              </p>
            )}
            {review.biggestDrop && (
              <p className={cn('text-ink', review.biggestGain && 'mt-2')}>
                {t('year.drop', {
                  test: pick(getTest(review.biggestDrop.testSlug)?.name, locale),
                  change: formatChange(review.biggestDrop.testSlug, review.biggestDrop, locale),
                })}{' '}
                {t('change.repeat')}
              </p>
            )}
            {heldChanges.map((h) => (
              <p key={h.slug} className="mt-2 text-ink" data-testid="year-held">{named(h)}</p>
            ))}
            {review.situations.judged > 0 && (
              <p className="mt-2 text-[13px] text-ink-secondary" data-testid="year-counts">
                {t('change.counts', { better: review.situations.gain, worse: review.situations.drop, count: review.situations.judged })}
              </p>
            )}
            {review.situations.within > 0 && (
              <p className="mt-2 text-[13px] text-ink-muted">{t('year.withinNoise', { count: review.situations.within })}</p>
            )}
            {/* Ohne bekannten Messfehler kein Urteil (Regel 7) — gesagt, nicht verschwiegen. */}
            {review.changes.some((c) => c.proven === null) && (
              <p className="mt-2 text-[13px] text-ink-muted" data-testid="year-no-verdict">
                {t('year.noVerdict', {
                  count: review.changes.filter((c) => c.proven === null).length,
                })}
              </p>
            )}
            {review.testsUsed > review.changes.length && (
              <p className="mt-2 text-[13px] text-ink-muted" data-testid="year-not-compared">
                {t('year.notCompared', { count: review.testsUsed - review.changes.length })}
              </p>
            )}
          </div>
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelHeader title={t('year.card')} subtitle={t('year.cardHint')} />
        <div className="px-4 py-4">
          <canvas
            ref={canvasRef}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            className="max-w-full rounded-[var(--radius-md)] border border-line"
            aria-label={t('year.cardAlt')}
          />
          <Button variant="outline" size="sm" className="mt-3" onClick={download}>
            <Download size={14} aria-hidden />
            {t('year.cardDownload')}
          </Button>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{t('year.cardPrivacy')}</p>
        </div>
      </Panel>
    </>
  )
}
