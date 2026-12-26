import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { SportHero } from '@/components/ui/SportHero'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { disciplineById } from '@/data/sportProfiles'
import { getTest } from '@/data/testCatalog'
import { assessmentProgress, resultsForAssessment } from '@/domain/assessment'
import type { StartFocus } from '@/domain/startFocus'
import type { StoredResult } from '@/lib/store/localStore'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { resultMark } from '@/domain/resultCaveats'
import { incomparableReason, latestStand } from '@/domain/protocolMatch'
import { pick } from '@/i18n/pick'
import { BigValue } from '@/features/shared/TestHead'
import { ruhtText } from '@/features/shared/StaerkenListe'

type Props = {
  focus: Exclude<StartFocus, { kind: 'first' | 'training' }>
  /** Nächster vorgeschlagener Test, für den Schritt nach der ersten Messung. */
  nextSlug: string | null
}

/**
 * Die Hauptkarte der Startseite: je Lage (`domain/startFocus.ts`) eine Aussage
 * und eine Taste, vor dem Motiv der eigenen Sportart. Die Lage «erster Besuch»
 * steht in `FirstVisit`, «Training geplant» zeichnet der Aufrufer.
 */
export function StartCard({ focus, nextSlug }: Props) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const units = data.profile.unitSystem
  // Ohne den Zusatz in Klammern («Griffkraft (Handdynamometer)»): er steht auf der Testseite.
  const testName = (slug: string) => (pick(getTest(slug)?.name, locale) ?? slug).replace(/\s*\([^)]*\)$/, '')
  const value = (testSlug: string, score: number) => formatResultValue({ testSlug, values: {}, score } as unknown as StoredResult, locale, units)
  // Ohne eigene Farbe: die Karte bestimmt die Schrift, die Fussnote tritt nur zurück.
  const note = (text: ReactNode) => <p className="mt-1.5 text-[12px] leading-snug text-ink-secondary">{text}</p>
  const interval = (slug: string, days: number) => note(t(data.profile.reminderIntervalDays[slug] == null ? 'athleteToday.start.intervalDefault' : 'athleteToday.start.interval', { days }))

  let chip: string
  let title: ReactNode
  let sub: ReactNode
  let to: string
  let go: string
  let children: ReactNode

  if (focus.kind === 'resume') {
    const progress = assessmentProgress(focus.assessment, resultsForAssessment(data, focus.assessment.id))
    chip = t('athleteToday.measure.resume.chip')
    title = t('athleteToday.measure.resume.title')
    sub = [
      focus.assessment.title ?? formatDate(focus.assessment.performedOn, locale),
      progress.planned.length > 0 ? t('athleteToday.measure.resume.progress', { done: progress.completed.length, total: progress.planned.length }) : null,
    ].filter(Boolean).join(' · ')
    to = `/diagnostik/${focus.assessment.id}`
    go = t('athleteToday.measure.resume.go')
  } else if (focus.kind === 'retest') {
    const { slug, lastPerformedAt, intervalDays } = focus.due
    chip = t('athleteToday.measure.retest.chip')
    title = testName(slug)
    const last = latestStand(data.results.filter((r) => r.testSlug === slug && r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt)))!
    // Ein Wert unter Vorbehalt steht nicht allein auf der Hauptkarte.
    sub = resultMark(last)
      ? t('athleteToday.start.comeback.sub', { date: formatDate(lastPerformedAt, locale) })
      : t('athleteToday.start.lastValue', { value: formatResultValue(last, locale, units), date: formatDate(lastPerformedAt, locale) })
    to = `/tests/${slug}`
    go = t('athleteToday.measure.retest.go')
    children = interval(slug, intervalDays)
  } else if (focus.kind === 'repeat') {
    const { result } = focus
    chip = t('athleteToday.start.aborted.chip')
    title = t('athleteToday.start.aborted.title')
    to = `/tests/${result.testSlug}`
    go = t('athleteToday.measure.retest.go')
    children = (
      <>
        <Link to={`/ergebnis/${result.id}`} aria-label={`${t('athleteToday.start.baseline.result')}: ${formatResultValue(result, locale, units)}`} className="mt-3 inline-flex min-h-11 items-center gap-1">
          <BigValue result={result} className="text-[52px]" />
          <ChevronRight size={20} aria-hidden />
        </Link>
        <p className="text-[15px] font-semibold">{testName(result.testSlug)}</p>
        <p className="text-[13px] text-ink-secondary">{formatDate(result.performedAt, locale)} · {t('protocol.abortedShort')}</p>
        {note(t('athleteToday.start.aborted.note'))}
      </>
    )
  } else if (focus.kind === 'baseline') {
    const { result, due } = focus
    const next = !due && nextSlug && nextSlug !== result.testSlug ? nextSlug : null
    // Nie vergleichbar: kein Ausgangswert.
    const fixed = incomparableReason(result) != null
    chip = t(fixed ? 'athleteToday.measure.state.chip' : 'athleteToday.start.baseline.chip')
    title = t('athleteToday.start.baseline.title')
    to = next ? `/tests/${next}` : `/tests/${result.testSlug}`
    go = next ? t('athleteToday.start.baseline.next') : t('athleteToday.measure.retest.go')
    children = (
      <>
        <Link to={`/ergebnis/${result.id}`} aria-label={`${t('athleteToday.start.baseline.result')}: ${formatResultValue(result, locale, units)}`} className="mt-3 inline-flex min-h-11 items-center gap-1">
          <BigValue result={result} className="text-[52px]" />
          <ChevronRight size={20} aria-hidden />
        </Link>
        <p className="text-[15px] font-semibold">{testName(result.testSlug)}</p>
        <p className="text-[13px] text-ink-secondary">{formatDate(result.performedAt, locale)}{resultMark(result) ? ` · ${t(resultMark(result)!)}` : ''}</p>
        {next ? note(t('athleteToday.start.baseline.nextName', { name: testName(next) })) : !fixed && note(t('athleteToday.start.baseline.note'))}
        {due && interval(due.slug, due.intervalDays)}
      </>
    )
  } else if (focus.kind === 'competition') {
    const { event } = focus
    chip = t('athleteToday.event.title')
    title = event.daysLeft === 0 ? t('athleteToday.start.competition.today') : t('athleteToday.start.competition.title', { count: event.daysLeft })
    sub = [event.name, formatDate(event.on, locale)].filter(Boolean).join(' · ')
    to = '/performance'
    go = t('athleteToday.start.competition.go')
  } else if (focus.kind === 'comeback') {
    chip = t('athleteToday.start.comeback.chip')
    title = t('athleteToday.start.comeback.title')
    sub = t('athleteToday.start.comeback.sub', { date: formatDate(focus.result.performedAt, locale) })
    to = `/tests/${focus.result.testSlug}`
    go = t('athleteToday.start.comeback.go')
    children = note(testName(focus.result.testSlug))
  } else if (focus.kind === 'goal') {
    const { slug, progress } = focus
    chip = t('athleteToday.start.goal.chip')
    title = testName(slug)
    sub = t('athleteToday.start.goal.sub', { goal: value(slug, progress.goal), current: value(slug, progress.current) })
    if (focus.ruht) sub = `${sub}. ${ruhtText(focus.ruht, focus.performedAt, t, locale)}`
    to = `/tests/${slug}`
    go = t('athleteToday.start.comeback.go')
  } else {
    const { result } = focus
    chip = t('athleteToday.measure.state.chip')
    title = testName(result.testSlug)
    to = `/ergebnis/${result.id}`
    go = t('athleteToday.measure.state.go')
    children = (
      <>
        <BigValue result={result} className="mt-3 block text-[52px]" />
        <p className="mt-1.5 text-[15px] text-ink-secondary">{formatDate(result.performedAt, locale)}{resultMark(result) ? ` · ${t(resultMark(result)!)}` : ''}</p>
      </>
    )
  }

  const discipline = disciplineById(data.profile.disciplineId)
  // Das Titelbild zeigt den Test, zu dem die Karte führt.
  const motifSlug = focus.kind === 'retest' ? focus.due.slug : focus.kind === 'goal' ? focus.slug : focus.kind === 'repeat' || focus.kind === 'comeback' || focus.kind === 'state' ? focus.result.testSlug : focus.kind === 'baseline' ? nextSlug : null
  const motiv = motifSlug ? motivFuer({ bewegung: motifSlug, ansicht: 'held' }) : null
  const card = { testId: 'today-measure-card', goTestId: 'today-measure-go', chip, title, sub, to, go, children }
  return (
    <div data-testid="today-measure" data-state={focus.kind}>
      {motiv && motiv.art !== 'platzhalter'
        ? <PhotoHero {...card} motiv={motiv} motivName={testName(motifSlug!)} />
        : <SportHero {...card} disciplineId={discipline?.id ?? null} categoryId={discipline?.categoryId ?? null} />}
    </div>
  )
}
