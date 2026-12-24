import { standingOf } from '@/domain/coreStatement'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { axisLabel, isPendingAxis } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { axisDevelopment, developmentRows, periodOf, type AxisDevelopment, type DevelopmentRow } from '@/domain/profilBezug'
import type { RatingContext } from '@/domain/referenceSelection'
import { useLocale } from '@/features/shared/useLocale'
import { GoalBlock } from '@/features/shared/GoalBlock'
import { heldText } from '@/features/shared/situationText'
import { notAborted } from '@/domain/testGoal'
import { PlanRetest } from '@/features/history/PlanRetest'
import { intervalFor, type ReminderSettings } from '@/domain/reminders'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { pick } from '@/i18n/pick'
import { formatDate, type UnitSystem } from '@/lib/format'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { formatChange, formatLimit, formatResultValue } from '@/lib/resultView'
import { axisIdsFor } from '@/lib/scoring'
import type { StoredResult } from '@/lib/store/localStore'
import { Disclosure } from '@/components/ui/Row'
import { AxisHead, TestLink } from './Zeilen'
import { BezugsNetz, type Spoke } from './BezugsNetz'

/** Drei Ringe: innen schlechter, Mitte im Messfehler, aussen besser. Keine Prozentlänge: Prozente verschiedener Tests sind nicht vergleichbar. */
const LEVEL: Record<AxisDevelopment, number | null> = { worse: 1 / 3, within_noise: 2 / 3, mixed: null, partial: null, better: 1, open: null, few: null, missing: null }
const MARK: Record<AxisDevelopment, string | undefined> = { worse: '−', within_noise: '=', mixed: '±', partial: '±', better: '+', open: undefined, few: undefined, missing: undefined }

/** Das Profil gegen den eigenen Ausgangswert. */
export function EntwicklungsAnsicht({ results, disciplineId, units, context }: { results: StoredResult[]; disciplineId: string | null; units: UnitSystem; context: RatingContext }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const rows = developmentRows(results, disciplineId, context)
  const axes = axisIdsFor(disciplineId).map((axisId) => ({ axisId, ...axisDevelopment(rows, axisId) }))
  const rest = rows.filter((r) => r.axisIds.length === 0)
  // Jeder Test einmal, auch wenn er auf mehrere Achsen einzahlt.
  // Nur wirklich erste Messungen; anders oder nie vergleichbare sagen das an ihrer Zeile.
  const firsts = rows.filter((r) => r.verdict === 'first' && standingOf(results, r.current) === 'first')
  const { data } = useAppData()
  const reminders = reminderSettingsOf(data.profile)
  const spokes: Spoke[] = axes.map((a) => ({
    id: a.axisId,
    level: LEVEL[a.state],
    mark: MARK[a.state],
    kind: a.state === 'missing' ? 'missing' : LEVEL[a.state] == null ? 'open' : 'value',
  }))

  // Ohne eine einzige Messung wäre das Netz leer: statt dessen der Einstieg.
  if (results.length === 0) {
    return (
      <div className="px-4 py-4" data-testid="bezug-entwicklung">
        <p className="text-[13px] leading-relaxed text-ink-secondary" data-testid="bezug-einstieg">{t('profilBezug.development.start')}</p>
        <NextStep to="/diagnostik" label={t('profilBezug.development.measure')} />
      </div>
    )
  }

  return (
    <div data-testid="bezug-entwicklung">
      <p className="px-4 pt-3 text-[13px] leading-relaxed text-ink-secondary" data-testid="bezug-basis">{t('profilBezug.development.basis')}</p>
      {/* Im Druck steht nur die Liste: sie sagt dasselbe, und der Bericht bleibt kurz. */}
      <div className="print:hidden">
        <BezugsNetz spokes={spokes} rings={[1 / 3, 2 / 3, 1]} label={t('profilBezug.development.chart')} />
        <p className="px-4 text-center text-[12px] text-ink-secondary">{t('profilBezug.development.legend')}</p>
      </div>
      {firsts.length > 0 && (
        <div className="mt-3 border-t border-line px-4 pt-3 print:hidden" data-testid="bezug-erste">
          <p className="label-tag">{t('profilBezug.first.title')}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{t('profilBezug.first.intro')}</p>
          {firsts.map((row) => <FirstMeasurement key={row.testSlug} row={row} settings={reminders} open={firsts.length === 1} />)}
        </div>
      )}
      <ol className="mt-2 px-4 pb-3">
        {axes.map((a, i) => (
          <li key={a.axisId} className="border-t border-line py-3 print:py-1" data-testid={`bezug-achse-${a.axisId}`}>
            <AxisHead
              index={i + 1}
              name={axisLabel(a.axisId, t, locale)}
              state={isPendingAxis(a.axisId) ? t('performance.dimensions.pending') : t(`profilBezug.development.state.${a.state}`, { better: a.better, worse: a.worse, total: a.total })}
            />
            <Period rows={a.rows} />
            {a.rows.map((row) => <DevelopmentLine key={row.testSlug} row={row} units={units} results={results} />)}
            {/* Der nächste Schritt zum ersten Urteil, nur wo noch keines steht. */}
            {(a.state === 'few' || a.state === 'open') && <NextStep to={`/tests/${a.rows[0].testSlug}`} label={t('profilBezug.development.repeat', { test: pick(getTest(a.rows[0].testSlug)?.name, locale) ?? a.rows[0].testSlug })} />}
            {a.state === 'missing' && !isPendingAxis(a.axisId) && <NextStep to="/diagnostik" label={t('profilBezug.development.measure')} />}
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <div className="border-t border-line px-4 py-2">
          <p className="label-tag">{t('profilBezug.noAxis')}</p>
          {rest.map((row) => <DevelopmentLine key={row.testSlug} row={row} units={units} results={results} />)}
        </div>
      )}
    </div>
  )
}

/** Was nach der ersten Messung möglich ist: ein Ziel und ein Termin. Nichts ist vorausgewählt. */
function FirstMeasurement({ row, settings, open }: { row: DevelopmentRow; settings: ReminderSettings; open: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const name = pick(getTest(row.testSlug)?.name, locale) ?? row.testSlug
  // Das Ziel hängt an der jüngsten gültigen Messung, nicht an einem Abbruch danach.
  const { data } = useAppData()
  const goalResult = data.results.filter((r) => r.testSlug === row.testSlug && r.score != null && notAborted(r)).sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0] ?? row.current
  return (
    <Disclosure title={t('profilBezug.first.offer', { test: name })} defaultOpen={open} testId={`bezug-erste-${row.testSlug}`}>
      {/* Der Zielblock bringt seinen Rand mit; so stehen alle Angaben auf einer Kante. */}
      <div className="-mx-4"><GoalBlock result={goalResult} /></div>
      <div className="border-t border-line pt-3">
        <PlanRetest slug={row.testSlug} embedded />
        <p className="text-[12px] leading-relaxed text-ink-secondary" data-testid="bezug-abstand">
          {t(settings.reminderIntervalDays[row.testSlug] == null ? 'profilBezug.first.preset' : 'profilBezug.first.own', { days: intervalFor(row.testSlug, settings) })}
        </p>
      </div>
    </Disclosure>
  )
}

function NextStep({ to, label }: { to: string; label: string }) {
  return <Link to={to} className="flex min-h-11 items-center text-[13px] font-medium text-accent-text underline underline-offset-2 [overflow-wrap:anywhere] print:hidden">{label}</Link>
}

function Period({ rows }: { rows: DevelopmentRow[] }) {
  const locale = useLocale()
  const period = periodOf(rows)
  return period && <p className="text-[12px] text-ink-secondary" data-testid="bezug-zeitraum">{formatDate(period.from, locale)} – {formatDate(period.to, locale)}</p>
}

function DevelopmentLine({ row, units, results }: { row: DevelopmentRow; units: UnitSystem; results: StoredResult[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const name = pick(getTest(row.testSlug)?.name, locale) ?? row.testSlug
  const value = (r: StoredResult) => `${formatResultValue(r, locale, units)} (${formatDate(r.performedAt, locale)})`
  const judged = row.comparison?.judged
  const standing = judged == null ? standingOf(results, row.current) : null
  return (
    <div className="text-[13px] leading-relaxed text-ink-secondary" data-testid={`bezug-test-${row.testSlug}`}>
      <TestLink slug={row.testSlug} name={name} />
      {judged == null ? (
        <p>{t(standing === 'firstConditions' ? 'profilBezug.development.conditions' : standing === 'notComparable' ? 'profilBezug.development.notComparable' : 'profilBezug.development.single', { value: value(row.current) })}</p>
      ) : (
        <>
          <p>{t('profilBezug.development.fromTo', { from: value(row.baseline), to: value(row.current) })}</p>
          <p>
            {formatChange(row.testSlug, judged, locale)} ·{' '}
            {row.verdict === 'unknown_error'
              ? t('analysis.noVerdict')
              : t(row.verdict === 'within_noise' ? 'analysis.withinNoise' : 'analysis.beyondNoise', { limit: formatLimit(row.testSlug, judged, locale) })}
          </p>
          {row.comparison?.held && <p data-testid={`bezug-held-${row.testSlug}`}>{heldText(row.testSlug, row.comparison.held, t, locale)}</p>}
        </>
      )}
      <OutdatedMark result={row.current} />
    </div>
  )
}
