import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Download } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { axisLabel } from '@/data/profileAxes'
import { radarProfile } from '@/lib/scoring'
import { yearOf, yearReview } from '@/domain/yearReview'
import { CARD_HEIGHT, CARD_WIDTH, drawPerformanceCard } from '@/lib/performanceCard'
import { formatChange } from '@/lib/resultView'
import { pick } from '@/i18n/pick'
import { ratingContextOf } from '@/domain/referenceSelection'

/**
 * Der Jahresrückblick und die Karte zum Weitergeben.
 *
 * Das ist die eine Ansicht, die jemand freiwillig öffnet und weiterschickt.
 * Genau deshalb ist sie beim Zählen streng: ein «grösster Fortschritt», der
 * aus einer Tagesschwankung stammt, stünde als Bild in einem Gruppenchat.
 */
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
    const gain = review.biggestGain
    const sentence = gain
      ? t('year.cardSentenceGain', {
          test: pick(getTest(gain.testSlug)?.shortName, locale) ?? gain.testSlug,
          change: formatChange(gain.testSlug, gain, locale),
        })
      : // Ohne bekannte Schwankung ist auch «keine Veränderung» kein Befund (Regel 7).
        t(review.changes.length > 0 && review.changes.every((c) => c.proven === null) ? 'year.cardSentenceOpen' : 'year.cardSentenceNone')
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
  }, [axes, locale, review, sport, t])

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

      <div className="grid gap-4 md:grid-cols-2">
        <Panel>
          <PanelHeader title={t('year.numbers')} />
          <dl className="space-y-1 px-4 py-4 text-[14px]">
            <Row label={t('year.results')} value={String(review.results)} />
            <Row label={t('year.testsUsed')} value={String(review.testsUsed)} />
            <Row label={t('year.assessments')} value={String(review.assessments)} />
            <Row label={t('year.personalBests')} value={String(review.personalBests)} />
            <Row
              label={t('year.activeMonths')}
              value={t('year.ofTwelve', { count: review.activeMonths })}
            />
          </dl>
        </Panel>

        <Panel>
          <PanelHeader title={t('year.development')} note={t('year.developmentHint')} />
          <div className="px-4 py-4 text-[14px] leading-relaxed">
            {review.biggestGain ? (
              <p className="text-good">
                {t('year.gain', {
                  test: pick(getTest(review.biggestGain.testSlug)?.name, locale),
                  change: formatChange(review.biggestGain.testSlug, review.biggestGain, locale),
                })}
              </p>
            ) : (
              <p className="text-ink-secondary">{t('year.noGain')}</p>
            )}
            {review.biggestDrop && (
              <p className="mt-2 text-critical">
                {t('year.drop', {
                  test: pick(getTest(review.biggestDrop.testSlug)?.name, locale),
                  change: formatChange(review.biggestDrop.testSlug, review.biggestDrop, locale),
                })}
              </p>
            )}
            {review.changes.some((c) => c.proven !== null) && (
              <p className="mt-2 text-[13px] text-ink-secondary" data-testid="year-counts">
                {t('change.counts', {
                  better: review.changes.filter((c) => c.proven && c.up).length,
                  worse: review.changes.filter((c) => c.proven && !c.up).length,
                  count: review.changes.filter((c) => c.proven !== null).length,
                })}
              </p>
            )}
            {review.changes.some((c) => c.proven === false) && (
              <p className="mt-2 text-[13px] text-ink-muted">
                {t('year.withinNoise', {
                  count: review.changes.filter((c) => c.proven === false).length,
                })}
              </p>
            )}
            {/* Ohne bekannten Messfehler kein Urteil (Regel 7) — gesagt, nicht verschwiegen. */}
            {review.changes.some((c) => c.proven === null) && (
              <p className="mt-2 text-[13px] text-ink-muted" data-testid="year-no-verdict">
                {t('year.noVerdict', {
                  count: review.changes.filter((c) => c.proven === null).length,
                })}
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="readout text-right tabular-nums">{value}</dd>
    </div>
  )
}
