import { PersonName } from './PersonName'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { basisLine, thinKey } from '@/features/shared/basisLine'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Minus, TriangleAlert } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useAthleteNames } from './useAthleteNames'
import { athleteRows, coachSummary, type AthleteRow } from '@/domain/coach'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { AppLocale } from '@/types/domain'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { RosterFilter, ShowMore, useSportName } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { hasMixedDisciplines } from '@/domain/rosterFilter'
import { teamRoster } from '@/domain/athleteName'

/** Zeilen je Seite der Liste. */
const PAGE = 50

/**
 * Übersicht für Trainer (§37, §38).
 *
 * Ein Trainer mit zwölf Kunden liest keine zwölf Profile durch. Er braucht
 * eine Zeile je Person und einen nachvollziehbaren Grund, warum jemand
 * Aufmerksamkeit braucht — kein Ampelgefühl. Deshalb steht neben jeder
 * Markierung, woran es liegt: überfälliger Termin, fallender Trend, zu
 * dünne Datenlage.
 *
 * Sortiert wird nach Aufmerksamkeitsbedarf, nicht alphabetisch: die Liste
 * soll die Arbeit vorgeben, nicht das Alphabet. Ein Tipp auf den Namen
 * wählt die Person und öffnet ihr Profil.
 */
export function CoachDashboard({ locale }: { locale: AppLocale }) {
  const { t } = useTranslation()
  const { athletes, coachMaxAge, activeAthleteId, switchAthlete } = useAppData()
  const navigate = useNavigate()
  const [onlyAttention, setOnlyAttention] = useState(false)

  const [limit, setLimit] = useState(PAGE)

  const rows = useMemo(() => {
    const all = athleteRows(athletes, new Date(), coachMaxAge)
    return [...all].sort((a, b) => {
      if (b.attention.length !== a.attention.length) return b.attention.length - a.attention.length
      return a.name.localeCompare(b.name)
    })
  }, [athletes])

  const summary = useMemo(() => coachSummary(athletes, new Date(), rows), [athletes, rows])
  const roster = useMemo(() => teamRoster(athletes), [athletes])
  const nameOf = useAthleteNames()
  const filter = useRosterFilter(roster, nameOf)
  const sportName = useSportName()
  const mixed = hasMixedDisciplines(roster)
  const disciplineOf = new Map(roster.map((a) => [a.id, a.profile.disciplineId]))
  const inFilter = new Set(filter.filtered.map((a) => a.id))
  const matching = rows.filter((r) => inFilter.has(r.id) && (!onlyAttention || r.attention.length > 0))
  const visible = matching.slice(0, limit)

  if (rows.length === 0) {
    return <EmptyState title={t('coachDash.emptyTitle')} body={t('coachDash.emptyBody')} />
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Am Telefon steht die Liste vor den Kennzahlen: die Personen sollen ohne Wischen sichtbar sein. */}
      <div className="order-1 grid grid-cols-2 gap-3 sm:order-none lg:grid-cols-4">
        <Stat label={t('coachDash.athletes')} value={summary.athletes} />
        <Stat label={t('coachDash.thisMonth')} value={summary.assessmentsThisMonth} />
        <Stat
          label={t('coachDash.needsAttention')}
          value={summary.needsAttention}
          tone={summary.needsAttention > 0 ? 'warn' : 'neutral'}
        />
        <Stat label={t('coachDash.testsImproving')} value={`${summary.improvingTests} / ${summary.judgedTests}`} />
      </div>

      <Panel>
        <PanelHeader
          className="flex-wrap [&>div:first-child]:min-w-[min(10rem,100%)]"
          title={t('coachDash.roster')}
          note={t('coachDash.sortedBy')}
          action={
            <Button
              variant={onlyAttention ? 'primary' : 'ghost'}
              size="sm"
              aria-pressed={onlyAttention}
              onClick={() => setOnlyAttention((v) => !v)}
            >
              {t('coachDash.filterAttention')}
            </Button>
          }
        />
        <RosterFilter filter={filter} className="px-4 py-3" />
        <ScrollRegion label={t('coachDash.title')}>
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-ink-muted">
                <th scope="col" className="px-4 py-2 font-medium">{t('coachDash.name')}</th>
                <th scope="col" className="px-4 py-2 font-medium">{t('analysis.trend')}</th>
                <th scope="col" className="px-4 py-2 font-medium">{t('staerken.moeglichkeiten')}</th>
                <th scope="col" className="px-4 py-2 font-medium">{t('coachDash.lastAssessment')}</th>
                <th scope="col" className="px-4 py-2 font-medium">{t('focus.title')}</th>
                <th scope="col" className="px-4 py-2 font-medium">{t('coachDash.attention')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <Row
                  key={row.id}
                  row={row}
                  locale={locale}
                  sport={mixed ? sportName(disciplineOf.get(row.id) ?? null) : null}
                  active={row.id === activeAthleteId}
                  onSelect={() => {
                    switchAthlete(row.id)
                    navigate('/profil')
                  }}
                />
              ))}
            </tbody>
          </table>
        </ScrollRegion>
        {visible.length === 0 && onlyAttention && (
          <p className="px-4 py-6 text-[14px] text-ink-secondary">{t('coachDash.noneFlagged')}</p>
        )}
        <div className="px-4">
          <ShowMore rest={matching.length - visible.length} onMore={() => setLimit((n) => n + PAGE)} />
        </div>
      </Panel>

      <p className="order-2 mt-1 max-w-[70ch] text-[12px] leading-relaxed text-ink-muted sm:order-none">
        {t('coachDash.method')}
      </p>
    </div>
  )
}

function Row({
  row,
  locale,
  sport,
  active,
  onSelect,
}: {
  row: AthleteRow
  locale: AppLocale
  /** Nur bei gemischten Gruppen, sonst `null`. */
  sport: string | null
  active: boolean
  onSelect: () => void
}) {
  const { t } = useTranslation()
  const { improving, declining, judged, open } = row.trend

  return (
    <tr className={cn('border-b border-line last:border-b-0', active && 'bg-accent/8')}>
      <th scope="row" className="px-4 py-2.5 text-left font-normal">
        <button
          type="button"
          onClick={onSelect}
          className="min-h-11 min-w-11 text-left underline underline-offset-2"
        >
          <PersonName name={row.name || t('coach.unnamed')} />
        </button>
        {sport && <span className="block text-[12px] text-ink-secondary">{sport}</span>}
        <span className="block text-[12px] text-ink-muted">
          {t('coachDash.results', { count: row.resultCount })}
        </span>
        <span className="block text-[12px] text-ink-muted">{basisLine(t, row.basis)}</span>
      </th>
      <td className="px-4 py-2.5">
        {/* Richtung über Symbol UND Text — nie über Farbe allein. */}
        <div className="space-y-0.5" data-testid="coach-trend">
          {improving > 0 && (
            <span className="flex items-center gap-1 text-accent-text">
              <ArrowUp size={13} strokeWidth={2.4} aria-hidden />
              {t('coachDash.trendBetter', { n: improving, count: judged })}
            </span>
          )}
          {declining > 0 && (
            <span className="flex items-center gap-1 text-critical">
              <ArrowDown size={13} strokeWidth={2.4} aria-hidden />
              {t('coachDash.trendWorse', { n: declining, count: judged })}
            </span>
          )}
          {improving + declining === 0 && (
            <span className="flex items-center gap-1">
              <Minus size={13} strokeWidth={2.4} aria-hidden />
              {judged > 0 ? t('coachDash.trendNone', { count: judged }) : t(open > 0 ? 'analysis.trendLabel.unclear' : 'coachDash.tooFew')}
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-2.5">
        {row.moeglichkeiten.map((m) => `${pick(getTest(m.testSlug)?.name, locale)} (${t(`staerken.kurz.${m.grundlage}`)})`).join(', ') || '—'}
      </td>
      <td className="px-4 py-2.5 tabular-nums">
        {row.lastAssessmentOn ? formatDate(row.lastAssessmentOn, locale) : '—'}
      </td>
      <td className="px-4 py-2.5">
        {row.openFocuses === 0 ? (
          <span className="text-[12px] text-ink-muted">—</span>
        ) : (
          <span className="text-[12px] text-ink-secondary">
            {t('coachDash.focusCount', { count: row.openFocuses })}
            {row.nextFocusReviewOn &&
              ` · ${t('focus.reviewOn', { date: formatDate(row.nextFocusReviewOn, locale) })}`}
          </span>
        )}
      </td>
      <td className="px-4 py-2.5">
        {row.attention.length === 0 ? (
          <span className="text-[12px] text-ink-muted">—</span>
        ) : (
          <ul className="space-y-0.5">
            {row.attention.map((reason) => (
              <li key={reason} className="flex items-start gap-1.5 text-[12px] text-warning">
                <TriangleAlert size={12} className="mt-0.5 shrink-0" aria-hidden />
                {reason === 'thin_data' && row.basis.thinGap ? t(thinKey(row.basis.thinGap, row.basis.sport)) : t(`coachDash.reason.${reason}`)}
              </li>
            ))}
          </ul>
        )}
      </td>
    </tr>
  )
}

function Stat({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: number | string
  tone?: 'neutral' | 'warn'
}) {
  return (
    <div className="panel min-w-0 px-[18px] py-3">
      <span className="label-tag block hyphens-auto [overflow-wrap:anywhere]">{label}</span>
      <p
        className={cn(
          'readout mt-1 font-display text-[26px] leading-none font-semibold tabular-nums',
          tone === 'warn' && 'text-warning',
        )}
      >
        {value}
      </p>
    </div>
  )
}
