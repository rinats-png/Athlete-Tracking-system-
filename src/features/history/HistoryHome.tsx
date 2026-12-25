import { testTrend } from '@/domain/analytics'
import { incomparableReason } from '@/domain/protocolMatch'
import { ratingContextOf } from '@/domain/referenceSelection'
import { judgedBetween, judgedChange } from '@/domain/performanceAssessment'
import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Activity, Bell, CalendarDays, ListOrdered } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { IconTile, Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { ChangePill } from '@/components/charts/ChangePill'
import { InfoCard } from '@/features/shared/InfoCard'
import { CardHead, LastPill, verdictSentence } from '@/features/shared/LastChange'
import { MoreList } from '@/features/shared/TestRows'
import { DeepChart } from '@/components/charts/DeepChart'
import { scatterLine } from '@/features/shared/scatterLine'
import { scatterOf } from '@/domain/scatter'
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
import { rateRenamed, sameDevice } from '@/domain/reactionTime'
import { PerformanceJourney } from '@/components/signature/PerformanceJourney'
import { chartScale, formatDate, formatMeasurement } from '@/lib/format'
import { heldText } from '@/features/shared/situationText'
import { formatChange, formatDifference, formatLimit, isFineDistance } from '@/lib/resultView'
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
  const latestShown = shown[shown.length - 1] ?? null
  // Erste gegen letzte Messung im Zeitraum, geurteilt nach der einen Regel aus change.ts.
  const context = ratingContextOf(data.profile)
  const judged = shown.length >= 2 ? judgedBetween(data.results, latestShown!, [shown[0]], context) : null
  const held = judged ? heldChange(data.results, latestShown!) : null
  // Schwankung: dieselbe Quelle wie das Urteil über die jüngste Messung.
  const latestVerdict = latestShown ? judgedChange(data.results, latestShown, context).verdict : null
  const scatter = scatterOf(data.results, latestShown, context)
  // Die Achse steht in derselben Einheit wie der Wert darüber (Zollsystem).
  const scale = test ? chartScale(test.primaryUnit, data.profile.unitSystem, last?.value ?? 0, isFineDistance(test.slug)) : { factor: 1, unit: '' }
  // Farbe nur, wenn auch die belastbare Einordnung der jüngsten Messung ein Urteil hat.
  const coloured = shown.length >= 2 && (latestVerdict === 'better' || latestVerdict === 'worse' || latestVerdict === 'within_noise')
  const change = judged && test ? formatChange(test.slug, judged, locale, { units: data.profile.unitSystem }) : null
  const improved =
    judged == null ? null : judged.verdict === 'better' ? 'improved' : judged.verdict === 'worse' ? 'declined' : judged.verdict === 'within_noise' ? 'withinNoise' : 'noVerdict'
  // «zuletzt»: gegen die vergleichbare Messung davor; die Zahl ist neutral, das Urteil kommt aus `domain`.
  const previousShown = shown.length >= 2 ? shown[shown.length - 2] : null
  const lastJudged = previousShown ? judgedChange(data.results, latestShown!, context) : null
  const name = test ? pick(test.name, locale) : ''
  const fmt = (v: number) => {
    if (!test) return String(v)
    const m = formatMeasurement(v, test.primaryUnit, locale, data.profile.unitSystem, isFineDistance(test.slug))
    return `${m.value}${m.unit ? ` ${m.unit}` : ''}`
  }

  return (
    <>
      {routeSlug && test ? (
        <ScreenHeader eyebrow={t('v17.historyEyebrow', { area: t(`dimensions.${test.dimension}`) })} title={t(`performance.shortName.${test.slug}`, { defaultValue: (name ?? test.slug).replace(/\s*\([^)]*\)$/, '') })} />
      ) : (
        <ScreenHeader eyebrow={t('performance.title')} title={t('historyHome.title')} />
      )}

      <div tabIndex={0} className="mb-3 overflow-x-auto">
        <SegmentedControl<Range>
          label={t('historyHome.range.all')}
          value={range}
          onChange={setRange}
          className="[&>button]:px-2 [&>button]:text-[13px]"
          options={RANGES.map((key) => ({ value: key, label: t(`historyHome.range.${key}`) }))}
        />
      </div>

      <div className="space-y-3" data-testid="history-trend">
        {/* Wertkarte: die jüngste Messung im Zeitraum mit ihrer Kurve. Liegt nur eine
            ohne Wert oder ohne Vergleich vor, steht diese da statt «keine Messung». */}
        {points.length === 0 && unrankedInRange.length > 0 ? (
          <Panel>
            <WithoutValueList results={unrankedInRange} profile={data.profile} unranked />
          </Panel>
        ) : (
        <div className="deep-card min-w-0 px-[18px] pt-4 pb-3">
          <CardHead name={name ?? ''} heading />
          {points.length === 0 ? (
            <p className="mt-3 text-[14px] text-[var(--k-deep-soft)]">{t('historyHome.noneInRange')}</p>
          ) : (
            <>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <span className="font-display text-[clamp(40px,11.5vw,52px)] leading-none font-bold tracking-[-0.03em] tabular-nums">{fmt(last!.value).replace(/\u00a0/g, ' ')}</span>
                {lastJudged && test && previousShown && <LastPill neutral={lastJudged.verdict !== 'better'} slug={test.slug} diff={(latestShown!.score as number) - (previousShown.score as number)} near={previousShown.score as number} units={data.profile.unitSystem} />}
              </div>
              {last && <OutdatedMark result={last} className="mt-1 text-[var(--k-deep-soft)]" />}
              {test && <DeepChart points={points.map((p) => ({ ...p, value: p.value * scale.factor }))} unit={scale.unit} locale={locale} label={name!} height={150} line={line?.map((p) => ({ ...p, value: p.value * scale.factor }))} errorPercent={scatter.percent} errorAbsolute={scatter.absolute == null ? null : scatter.absolute * scale.factor} />}
              <p className="mt-2 text-[12px] leading-snug text-[var(--k-deep-soft)]">
                {test && !(scale.unit === 's' && points.some((p) => p.value >= 60)) && scale.unit && `${scale.unit} · `}
                {test && `${t(`testDetail.${test.direction}`)} · `}
                {scatterLine(t, locale, scatter, latestShown, data.profile.unitSystem)}
              </p>
            </>
          )}
        </div>
        )}
        {test && (
          <section data-testid="history-list">
            <div className="mb-[11px] flex flex-wrap items-baseline justify-between gap-x-3 px-px">
              <h2 className="section-title">{t('v17.measurements', { count: points.length })}</h2>
              {measured.length > 1 && (
                // Sichtbar «Test wechseln», darunter die unveränderte Auswahlliste: Tastatur und Vorlesehilfe bekommen dieselbe.
                <span className="relative inline-flex min-h-11 items-center rounded-pill text-[14px] font-bold text-accent-text focus-within:outline-2 focus-within:outline-accent">
                  <span aria-hidden>{t('v17.changeTest')}</span>
                  <select
                    aria-label={t('historyHome.chooseTest')}
                    value={activeSlug ?? ''}
                    onChange={(e) => setSelected(e.target.value)}
                    className="absolute inset-0 w-full text-[16px] text-ink opacity-0"
                  >
                    {measured.map((m) => (
                      <option key={m.slug} value={m.slug}>
                        {pick(m.name, locale)}
                      </option>
                    ))}
                  </select>
                </span>
              )}
            </div>
            <MoreList
              limit={3}
              items={[...shown].reverse().map((r, i) => ({ r, no: shown.length - i }))}
              render={({ r, no }) => (
                <Row key={r.id} to={`/ergebnis/${r.id}`} lead={<IconTile>{String(no).padStart(2, '0')}</IconTile>} title={formatDate(r.performedAt, locale)} value={<span className="readout">{fmt(r.score as number)}</span>} />
              )}
            />
          </section>
        )}
        {routeSlug && lastJudged && (
          <InfoCard title={t('result.differenceMeans')} testId="history-meaning">
            {verdictSentence(t, { verdict: lastJudged.verdict, reason: lastJudged.reason } as Parameters<typeof verdictSentence>[1], lastJudged.comparedTo === 'average' ? t('result.vsAverage', { count: lastJudged.base!.count }) : t('result.vsPrevious'))}
          </InfoCard>
        )}
        {points.length > 0 && (
          <Panel className="p-[18px]">
            {/* Veränderung im gewählten Zeitraum; grün nur, wenn sie über dem
                eigenen Messfehler liegt (Regel 7). */}
            <p className="text-[14px] text-ink-secondary">{change ? t('historyHome.change') : t('historyHome.latest')}</p>
            <p className={cn('readout mt-0.5 text-[34px] leading-none font-semibold tracking-[-0.02em] break-words text-ink', coloured && improved === 'improved' && 'text-delta-up', coloured && improved === 'declined' && 'text-delta-down')}>
              {(change ?? (last ? fmt(last.value) : '—')).replace(/\u00a0/g, ' ')}
            </p>
            <p className="mt-1 text-[13px] text-ink-muted">{change && `${t('change.firstToLast')} · `}{t(`historyHome.range.${range}`)}</p>
            {judged && test && <p className="mt-1"><ChangePill slug={test.slug} diff={judged.difference} near={first!.value} locale={locale} units={data.profile.unitSystem} reference={t('result.refFirst')} /></p>}
            {test && held && <p className="mt-1 text-[13px] text-ink-secondary" data-testid="history-held">{heldText(test.slug, held, t, locale)}</p>}
            {test && <DirectionNote slug={test.slug} />}
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-3 text-[13px] sm:grid-cols-4 [&>div]:min-w-0 [&>div]:[overflow-wrap:anywhere]">
              <div>
                <dt className="label-tag">{t('historyHome.first')}</dt>
                <dd className="readout mt-0.5">{first ? fmt(first.value) : '—'}</dd>
                <dd className="text-[12px] text-ink-muted">{first ? formatDate(first.performedAt, locale) : ''}</dd>
              </div>
              <div>
                <dt className="label-tag">{t('historyHome.latest')}</dt>
                <dd className="readout mt-0.5">{last ? fmt(last.value) : '—'}</dd>
                <dd className="text-[12px] text-ink-muted">{last ? formatDate(last.performedAt, locale) : ''}</dd>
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
                <dd className={cn('mt-0.5 font-semibold', coloured && improved === 'improved' && 'text-delta-up', coloured && improved === 'declined' && 'text-delta-down')} data-testid="history-verdict" data-verdict={improved ?? 'insufficient'}>
                  {improved ? t(`historyHome.${improved}`) : t('historyHome.insufficient')}
                </dd>
                {improved && (
                  <dd className="text-[12px] text-ink-muted" data-testid="history-error">
                    {judged?.detectable == null || !test ? t(judged?.reason === 'too_few' ? 'historyHome.errorUnknown' : 'historyHome.noBasis') : t('historyHome.errorBasis', { limit: formatLimit(test.slug, judged, locale, data.profile.unitSystem) })}
                  </dd>
                )}
              </div>
            </dl>
            <ExcludedNote results={onDevice} comparable={comparable} className="mt-3 border-t border-line pt-2 text-[12px] text-ink-muted" />
            {device && (
              <p className="mt-3 border-t border-line pt-2 text-[12px] text-ink-muted" data-testid="history-device">
                {t('historyHome.deviceOnly', { device })}
              </p>
            )}
            {rate && (
              <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted" data-testid="history-rate">
                {t('historyHome.rateRenamed', rate)}
              </p>
            )}
          </Panel>
        )}
      </div>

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

      <RowGroup className="mt-4 hyphens-auto [overflow-wrap:anywhere]">
        <Row to="/verlauf/werte" lead={<RowThumb><ListOrdered aria-hidden /></RowThumb>} title={t('historyHome.values')} sub={t('historyHome.valuesHint')} />
        <Row to="/verlauf/kalender" lead={<RowThumb><CalendarDays aria-hidden /></RowThumb>} title={t('historyHome.calendar')} sub={t('historyHome.calendarHint')} />
        <Row to="/verlauf/erinnerungen" lead={<RowThumb><Bell aria-hidden /></RowThumb>} title={t('historyHome.reminders')} sub={t('historyHome.remindersHint')} />
        <Row to="/beobachtung" lead={<RowThumb><Activity aria-hidden /></RowThumb>} title={t('historyHome.observations')} sub={t('historyHome.observationsHint')} />
      </RowGroup>
    </>
  )
}
