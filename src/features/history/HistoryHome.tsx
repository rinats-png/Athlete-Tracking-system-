import { testTrend } from '@/domain/analytics'
import { incomparableReason } from '@/domain/protocolMatch'
import { ratingContextOf } from '@/domain/referenceSelection'
import { judgedBetween } from '@/domain/performanceAssessment'
import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Activity, Bell, CalendarDays, ListOrdered } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { TrendChart } from '@/components/charts/TrendChart'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { Thumb } from '@/components/ui/PhotoCard'
import { testThumbImage } from '@/data/testImages'
import { ExcludedNote } from '@/features/shared/ExcludedNote'
import { WithoutValueList } from '@/features/shared/WithoutValueList'
import { useLocale } from '@/features/shared/useLocale'
import { PlanRetest } from './PlanRetest'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest, testOf } from '@/data/testCatalog'
import { journey } from '@/domain/journey'
import { comparableDevice, comparableResults, heldChange } from '@/domain/change'
import { DevelopmentBlock } from '@/features/shared/DevelopmentBlock'
import { DirectionNote } from '@/features/shared/DirectionNote'
import { sameDevice } from '@/domain/sameDevice'
import { rateRenamed } from '@/domain/reactionTime'
import { PerformanceJourney } from '@/components/signature/PerformanceJourney'
import { formatDate, formatMeasurement } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { formatChange, formatDifference, formatLimit } from '@/lib/resultView'
import { cn } from '@/lib/utils'
import { pick } from '@/i18n/pick'
import { OutdatedMark } from '@/features/shared/OutdatedMark'

type Range = '1m' | '3m' | '6m' | '1y' | 'all'
const RANGES: Range[] = ['1m', '3m', '6m', '1y', 'all']
const RANGE_DAYS: Record<Range, number | null> = { '1m': 31, '3m': 92, '6m': 183, '1y': 366, all: null }

/**
 * Der Verlauf (Konzept §21): jeder Test über die Zeit, mit Zeitraum.
 *
 * «Verbessert» heisst: der letzte Wert im Zeitraum ist in Richtung des Tests
 * besser als der erste — und zwar um mehr als den eigenen Messfehler
 * (`judgeChange` in `domain/change.ts`, Regel 7). Die Richtung kommt aus dem
 * Test — eine schnellere Zeit ist eine Verbesserung, obwohl die Zahl kleiner
 * wird. Innerhalb des Messfehlers: «keine belegte Veränderung»; ist er noch
 * unbekannt: «keine Aussage». Unter zwei Messungen im Zeitraum gibt es keine
 * Entwicklung, sondern den Satz dazu.
 *
 * Gerätegebundene Tests (Reaktionszeit am Bildschirm): Kurve, Veränderung und
 * Messfehler nur aus den Messungen auf dem Gerät der jüngsten Messung.
 */
export function HistoryHome() {
  const { slug: routeSlug } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const [range, setRange] = useState<Range>('all')
  const [selected, setSelected] = useState<string | null>(routeSlug ?? null)
  const nodes = useMemo(
    () => journey(data.results, data.assessments),
    [data.results, data.assessments],
  )

  const measured = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of data.results) if (r.score != null) counts.set(r.testSlug, (counts.get(r.testSlug) ?? 0) + 1)
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([slug]) => getTest(slug))
      .filter((x): x is NonNullable<typeof x> => x != null)
  }, [data.results])

  const activeSlug = selected ?? measured[0]?.slug ?? null
  const device = activeSlug ? comparableDevice(data.results, activeSlug) : null
  const shown = useMemo(() => {
    if (!activeSlug) return []
    const days = RANGE_DAYS[range]
    const cutoff = days == null ? 0 : Date.now() - days * 86_400_000
    return comparableResults(data.results, activeSlug, device).filter((r) => new Date(r.performedAt).getTime() >= cutoff)
  }, [data.results, activeSlug, range, device])
  // Die Einheit der gezeigten Messungen; alte und neue Fassung stehen nie zusammen in einer Kurve.
  const test = activeSlug ? testOf(activeSlug, shown[0]?.values) : null
  const points = useMemo(() => shown.map((r) => ({ performedAt: r.performedAt, value: r.score as number, testSlug: r.testSlug, protocol: r.protocol, values: r.values })), [shown])
  const line = useMemo(() => (activeSlug ? testTrend(shown, activeSlug).line : null), [shown, activeSlug])
  // Andere Geräte nennt schon der Gerätehinweis; hier zählt nur, was am selben Gerät anders gemessen ist.
  const onDevice = device ? data.results.filter((r) => sameDevice(r.context?.equipment, device)) : data.results
  const comparable = activeSlug ? comparableResults(data.results, activeSlug, device) : []
  const rate = device ? rateRenamed(device, data.results.filter((r) => r.testSlug === activeSlug).map((r) => r.context?.equipment)) : null
  // «Keine Messung» nur, wenn im Zeitraum auch keine ohne Wert oder ohne Vergleich liegt.
  const unrankedInRange = data.results.filter(
    (r) => r.testSlug === activeSlug && (r.score == null || incomparableReason(r) != null) && (RANGE_DAYS[range] == null || Date.parse(r.performedAt) >= Date.now() - RANGE_DAYS[range]! * 86_400_000),
  )

  if (measured.length === 0) {
    // Ergebnisse ohne Wert sind trotzdem da: zeigen statt «Noch kein Verlauf».
    if (data.results.length > 0)
      return (
        <>
          <ScreenHeader eyebrow={t('historyHome.eyebrow')} title={t('historyHome.title')} intro={t('historyHome.intro')} />
          <Panel>
            <WithoutValueList results={data.results} profile={data.profile} />
          </Panel>
        </>
      )
    return <EmptyState title={t('historyHome.emptyTitle')} body={t('historyHome.emptyBody')} />
  }

  const first = points[0] ?? null
  const last = points[points.length - 1] ?? null
  // Erste gegen letzte Messung im Zeitraum, geurteilt nach der einen Regel aus change.ts.
  const judged = shown.length >= 2 ? judgedBetween(data.results, shown[shown.length - 1], [shown[0]], ratingContextOf(data.profile)) : null
  const held = judged ? heldChange(data.results, shown[shown.length - 1]) : null
  const change = judged && test ? formatChange(test.slug, judged, locale) : null
  const improved =
    judged == null ? null : judged.verdict === 'better' ? 'improved' : judged.verdict === 'worse' ? 'declined' : judged.verdict === 'within_noise' ? 'withinNoise' : 'noVerdict'
  const fmt = (v: number) => {
    if (!test) return String(v)
    const m = formatMeasurement(v, test.primaryUnit, locale, data.profile.unitSystem)
    return `${m.value}${m.unit ? ` ${m.unit}` : ''}`
  }

  return (
    <>
      <ScreenHeader eyebrow={t('historyHome.eyebrow')} title={t('historyHome.title')} intro={t('historyHome.intro')} />

      {/* Die gemessenen Tests als Bildreihe: antippen wählt die Kurve. */}
      {measured.length > 1 && (
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t('historyHome.chooseTest')} data-testid="history-thumbs">
          {measured.slice(0, 12).map((m) => (
            <button
              key={m.slug}
              type="button"
              aria-pressed={m.slug === activeSlug}
              onClick={() => setSelected(m.slug)}
              className={cn('flex min-h-11 w-20 shrink-0 flex-col items-center gap-1 rounded-[var(--radius-md)] border p-1.5 text-center text-[11px] leading-tight', m.slug === activeSlug ? 'border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]' : 'border-transparent text-ink-secondary')}
            >
              <Thumb src={testThumbImage(m.slug)} className="size-14" />
              <span className="line-clamp-2">{pick(m.name, locale)}</span>
            </button>
          ))}
        </div>
      )}

      <Panel float className="k-glass" data-testid="history-trend">
        <PanelHeader
          // Lange Testnamen: die Auswahl rückt darunter, statt den Titel zu zerdrücken.
          className="flex-wrap"
          title={pick(test?.name, locale) ?? ''}
          subtitle={test?.primaryUnit}
          action={
            measured.length > 1 ? (
              <select
                aria-label={t('historyHome.chooseTest')}
                value={activeSlug ?? ''}
                onChange={(e) => setSelected(e.target.value)}
                className="h-11 max-w-[200px] rounded-[var(--radius-sm)] border border-line bg-surface-sunken px-2 text-[16px]"
              >
                {measured.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {pick(m.name, locale)}
                  </option>
                ))}
              </select>
            ) : undefined
          }
        />
        <div tabIndex={0} className="overflow-x-auto px-4 pt-3">
          <SegmentedControl<Range>
            label={t('historyHome.range.all')}
            value={range}
            onChange={setRange}
            options={RANGES.map((key) => ({ value: key, label: t(`historyHome.range.${key}`) }))}
          />
        </div>
        {points.length === 0 && unrankedInRange.length > 0 ? (
          <WithoutValueList results={unrankedInRange} profile={data.profile} unranked />
        ) : points.length === 0 ? (
          <p className="px-4 py-6 text-[13px] text-ink-secondary">{t('historyHome.noneInRange')}</p>
        ) : (
          <>
            {/* Leitwert und Zeitraum wie im Analyse-Muster der Vorlage: die
                Veränderung im gewählten Zeitraum; grün nur, wenn sie über dem
                eigenen Messfehler liegt (Regel 7). */}
            <div className="px-4 pt-4">
              <p className="text-[14px] text-ink-secondary">{change ? t('historyHome.change') : t('historyHome.latest')}</p>
              <p className={cn('readout mt-0.5 text-[34px] leading-none font-semibold tracking-[-0.02em] text-ink', improved === 'improved' && 'text-delta-up', improved === 'declined' && 'text-delta-down')}>
                {change ?? (last ? fmt(last.value) : '—')}
              </p>
              <p className="mt-1 text-[13px] text-ink-muted">{change && `${t('change.firstToLast')} · `}{t(`historyHome.range.${range}`)}</p>
              {test && held && <p className="mt-1 text-[13px] text-ink-secondary" data-testid="history-held">{heldText(test.slug, held, t, locale)}</p>}
              {test && <DirectionNote slug={test.slug} />}
              {last && <OutdatedMark result={last} className="mt-1" />}
            </div>
            {test && (
              // Die Kurve trägt die Datenfarbe (Reihe 1), nicht die Aktionsfarbe.
              <div className="px-2 py-3" style={{ ['--accent' as string]: 'var(--series-1)' }}>
                <TrendChart points={points} unit={test.primaryUnit} locale={locale} label={pick(test.name, locale)} height={220} line={line} />
              </div>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line px-4 py-3 text-[13px] sm:grid-cols-4">
              <div>
                <dt className="label-tag">{t('historyHome.first')}</dt>
                <dd className="readout mt-0.5">{first ? fmt(first.value) : '—'}</dd>
                <dd className="text-[11px] text-ink-muted">{first ? formatDate(first.performedAt, locale) : ''}</dd>
              </div>
              <div>
                <dt className="label-tag">{t('historyHome.latest')}</dt>
                <dd className="readout mt-0.5">{last ? fmt(last.value) : '—'}</dd>
                <dd className="text-[11px] text-ink-muted">{last ? formatDate(last.performedAt, locale) : ''}</dd>
              </div>
              <div>
                <dt className="label-tag">{t('historyHome.change')}</dt>
                <dd className="readout mt-0.5">
                  {!judged || !test ? '—' : formatDifference(test.slug, judged.difference, locale, { near: first!.value, units: data.profile.unitSystem })}
                  {judged?.changePercent != null && <span className="ml-1 text-ink-muted">({change})</span>}
                </dd>
              </div>
              <div>
                <dt className="label-tag">{t('historyHome.development')}</dt>
                <dd className={cn('mt-0.5 font-semibold', improved === 'improved' && 'text-delta-up', improved === 'declined' && 'text-delta-down')} data-testid="history-verdict" data-verdict={improved ?? 'insufficient'}>
                  {improved ? t(`historyHome.${improved}`) : t('historyHome.insufficient')}
                </dd>
                {improved && (
                  <dd className="text-[11px] text-ink-muted" data-testid="history-error">
                    {judged?.detectable == null || !test ? t(judged?.reason === 'too_few' ? 'historyHome.errorUnknown' : 'historyHome.noBasis') : t('historyHome.errorBasis', { limit: formatLimit(test.slug, judged, locale) })}
                  </dd>
                )}
              </div>
            </dl>
            <ExcludedNote results={onDevice} comparable={comparable} className="border-t border-line px-4 py-2 text-[11px] text-ink-muted" />
            {device && (
              <p className="border-t border-line px-4 py-2 text-[11px] text-ink-muted" data-testid="history-device">
                {t('historyHome.deviceOnly', { device })}
              </p>
            )}
            {rate && (
              <p className="border-t border-line px-4 py-2 text-[11px] text-ink-muted" data-testid="history-rate">
                {t('historyHome.rateRenamed', rate)}
              </p>
            )}
          </>
        )}
      </Panel>

      {data.results.some((r) => r.score == null) && (
        <Panel className="mt-4">
          <WithoutValueList results={data.results} profile={data.profile} />
        </Panel>
      )}

      {/* Die jüngste Messung im Einzelnen: jeder Vergleich, umschaltbar. Die Kurve steht schon darüber. */}
      {comparable.length > 0 && (
        <Panel className="mt-4 px-4 py-4">
          <DevelopmentBlock key={activeSlug} results={data.results} result={comparable[comparable.length - 1]} chart={false} />
        </Panel>
      )}

      {activeSlug && <PlanRetest slug={activeSlug} className="mt-4" />}

      {/* Die Journey ergänzt die Kurve: sie beantwortet «was ist passiert». */}
      {nodes.length >= 2 && (
        <Panel className="mt-4">
          <PanelHeader title={t('journey.title')} note={t('journey.hint')} />
          {/* Datenfarbe (Reihe 1) statt Aktionsfarbe. */}
          <div style={{ ['--accent' as string]: 'var(--series-1)' }}>
            <PerformanceJourney nodes={nodes} className="px-4 pt-4 pb-5" />
          </div>
        </Panel>
      )}

      <RowGroup className="mt-4">
        <Row to="/verlauf/werte" lead={<RowThumb><ListOrdered aria-hidden /></RowThumb>} title={t('historyHome.values')} sub={t('historyHome.valuesHint')} />
        <Row to="/verlauf/kalender" lead={<RowThumb><CalendarDays aria-hidden /></RowThumb>} title={t('historyHome.calendar')} sub={t('historyHome.calendarHint')} />
        <Row to="/verlauf/erinnerungen" lead={<RowThumb><Bell aria-hidden /></RowThumb>} title={t('historyHome.reminders')} sub={t('historyHome.remindersHint')} />
        <Row to="/beobachtung" lead={<RowThumb><Activity aria-hidden /></RowThumb>} title={t('historyHome.observations')} sub={t('historyHome.observationsHint')} />
      </RowGroup>
    </>
  )
}
