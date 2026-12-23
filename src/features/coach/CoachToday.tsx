import { KydonCurve } from '@/components/kydon/KydonFormen'
import { PersonName } from './PersonName'
import { athleteNames, teamRoster } from '@/domain/athleteName'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CalendarClock, CheckCircle2, ChevronRight, ClipboardList, Eye, FileText, Flag } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { MeasureHero } from '@/features/today/TodayHero'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { coachToday, type CoachToday as CoachTodayView, type PriorityAthlete } from '@/domain/coachToday'
import { axisLabel } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/i18n/locales'
import { testThumbImage } from '@/data/testImages'
import { formatDate, formatNumber } from '@/lib/format'
import { checkinsOf, teamCheckins } from '@/domain/checkin'
import { coachCopilot, type DraftSpec } from '@/domain/coachCopilot'
import { PhraseButton } from '@/components/PhraseButton'
import { checkinShareEnabled } from '@/lib/checkinShare'
import { fetchLinkedCheckins, type LinkedCheckins } from '@/lib/supabase/checkinShare'
import { localDay, shiftDay } from '@/domain/diary'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { AddAthleteButton } from './AddAthleteButton'
import { useSportName } from './RosterFilter'
import { hasMixedDisciplines } from '@/domain/rosterFilter'

/**
 * Heute — die Startseite des Trainers (Produktdoktrin §36).
 *
 * Ein Blick, eine Minute: wer ist aktuell, wer sollte geprüft werden, wer ist
 * überfällig. Die Karten beschreiben Daten und nennen ihren Grund; kein
 * «bereit», kein Risiko, keine Freigabe. Alles rechnet `domain/coachToday.ts`.
 */
export function CoachToday() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { athletes, testDays, data, switchAthlete } = useAppData()
  const today = useMemo(() => coachToday(athletes, testDays), [athletes, testDays])
  const { status } = today
  const sportName = useSportName()
  // Bei gemischten Gruppen gilt Matrix und Muster nur für eine Sportart — sagen, für welche.
  const mixed = useMemo(() => hasMixedDisciplines(teamRoster(athletes)), [athletes])
  const d = (day: string) => formatDate(`${day}T12:00:00Z`, locale)

  if (status.total === 0) {
    return <EmptyState title={t('coachDash.emptyTitle')} body={t('coachDash.emptyBody')} action={<AddAthleteButton />} />
  }

  const share = (n: number) => `${Math.round((n / status.total) * 100)}%`
  const open = (id: string) => {
    switchAthlete(id)
    navigate('/verlauf')
  }

  return (
    <div data-testid="coach-today">
      <header className="mb-5">
        <p className="eyebrow">{t('coachToday.eyebrow')}</p>
        <h1 className="mt-1 font-display text-[32px] leading-[1.12] font-bold [overflow-wrap:anywhere] hyphens-auto sm:text-[40px]">{data.branding.organisation || t('coachToday.title')}</h1>
        <p className="mt-1 text-[14px] text-ink-secondary">{t('coachToday.week', { from: d(today.week.from), to: d(today.week.to) })}</p>
      </header>

      <div className="grid grid-cols-1 gap-3 [overflow-wrap:anywhere] lg:grid-cols-2 lg:gap-4">
        {/* Blickfang: die nächste Gruppenaufgabe (Testtag) als Bildkarte mit einer Taste. */}
        <div className="min-w-0 lg:col-span-2">
          <MeasureHero
            testId="today-testday"
            chip={t('coachToday.testDay.title')}
            title={today.testDay ? today.testDay.title || t('testDay.plural') : t('coachToday.testDay.none')}
            sub={today.testDay ? `${t('coachToday.testDay.body', { athletes: today.testDay.athletes, stations: today.testDay.stations })} · ${d(today.testDay.plannedOn)}` : undefined}
            to={today.testDay ? `/trainer/testtag/${today.testDay.id}` : '/trainer/testtag'}
            go={t(today.testDay ? 'coachToday.testDay.open' : 'coachToday.actions.testDay')}
            image={testThumbImage('sprint_30m')}
          />
        </div>

        {/* Statuszeilen: drei ruhige Zeilen statt Kachelwand; Anteil als feine Spur. */}
        <section data-testid="today-status" className="panel p-[18px] lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className="section-title">{t('coachToday.status.title')}</h2>
            <p className="text-[13px] text-ink-secondary">{t('coachToday.status.athletes', { count: status.total })}</p>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {(
              [
                ['current', CheckCircle2, status.current, 'var(--k-progress)'],
                ['review', Eye, status.review, 'var(--k-signal-note)'],
                ['overdue', CalendarClock, status.overdue, 'var(--ink-muted)'],
              ] as const
            ).map(([key, Icon, n, color]) => (
              <li key={key} className="flex min-h-14 items-center gap-3 py-2" data-testid={`status-${key}`}>
                <RowThumb>
                  <Icon aria-hidden />
                </RowThumb>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-ink">{t(`coachToday.status.${key}`)}</span>
                  <span className="mt-1.5 block h-1.5 rounded-pill bg-[var(--k-progress-track)]" aria-hidden>
                    <i className="block h-full rounded-pill" style={{ width: share(n), background: color }} />
                  </span>
                </span>
                <span className="readout w-10 text-right text-[24px] leading-none font-semibold text-ink">{n}</span>
              </li>
            ))}
          </ul>
          <p className="pt-2 text-[12px] leading-relaxed text-ink-muted">{t('coachToday.status.note')}</p>
        </section>

        <Panel data-testid="today-priority">
          <PanelHeader
            title={t('coachToday.priority.title')}
            subtitle={today.priority.length > 0 ? t('coachToday.priority.flagged', { count: today.priority.length }) : undefined}
            action={
              <Link to="/trainer" className="inline-flex min-h-11 min-w-11 items-center justify-end text-[12px] text-accent-text underline underline-offset-2">
                {t('coachToday.priority.all')}
              </Link>
            }
          />
          {today.priority.length === 0 ? (
            <p className="px-4 pb-4 text-[14px] text-ink-secondary">{t('coachToday.priority.none')}</p>
          ) : (
            <ul className="divide-y divide-line px-4 pb-2">
              {today.priority.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => open(p.id)} className="flex min-h-14 w-full items-center gap-3 rounded-[14px] py-2 text-left hover:bg-surface-sunken">
                    <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet font-display text-[15px] font-semibold text-accent-text">
                      {(p.name || '?').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]"><PersonName name={p.name || t('coach.unnamed')} /></span>
                      <span className="block text-[12px] text-ink-secondary">{reasonText(p, t, locale)}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {today.matrix && (
          <Panel data-testid="today-matrix">
            <PanelHeader
              title={t('coachToday.matrix.title')}
              subtitle={mixed ? `${sportName(today.matrix.disciplineId)} · ${t('coachToday.matrix.sub')}` : t('coachToday.matrix.sub')}
              action={
                <Link to="/trainer/heatmap" className="inline-flex min-h-11 min-w-11 items-center justify-end text-[12px] text-accent-text underline underline-offset-2">
                  {t('coachToday.matrix.open')}
                </Link>
              }
            />
            <ScrollRegion label={t('coachToday.matrix.title')} className="px-4 pb-3">
              <table className="w-full min-w-[280px] border-separate border-spacing-y-1 text-[12px]">
                <thead>
                  <tr className="text-ink-muted">
                    <th scope="col" className="w-[30%] text-left font-normal">
                      <span className="sr-only">{t('coachDash.name')}</span>
                    </th>
                    {today.matrix.axisIds.map((axis) => (
                      <th key={axis} scope="col" className="px-0.5 text-center font-normal">
                        <span className="block truncate">{axisLabel(axis, t, locale)}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {today.matrix.athletes.map((a) => (
                    <tr key={a.id}>
                      <th scope="row" className="max-w-0 pr-2 text-left font-normal"><PersonName name={a.name || t('coach.unnamed')} clip /></th>
                      {today.matrix!.axisIds.map((axis) => {
                        const cell = today.matrix!.cells.find((c) => c.athleteId === a.id && c.axisId === axis)
                        const score = cell?.score ?? null
                        return (
                          <td key={axis} className="px-0.5">
                            <span
                              role="img"
                              aria-label={score == null ? t('coachToday.matrix.noData') : `${axisLabel(axis, t, locale)}: ${Math.round(score)}`}
                              className="block h-7 rounded-[4px]"
                              style={{
                                background:
                                  score == null
                                    ? 'color-mix(in oklab, var(--line) 55%, var(--plane))'
                                    : `color-mix(in oklab, var(--k-green) ${Math.round(18 + score * 0.62)}%, var(--plane))`,
                              }}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </Panel>
        )}

        <section data-testid="today-pattern" className="k-glass relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%]"><KydonCurve type="exercise" /></div>
          <div className="relative px-5 pt-4 pb-10">
            <p className="text-[14px] font-medium text-ink-secondary">{t('coachToday.pattern.title')}</p>
            {today.pattern && mixed && <p className="mt-1 text-[12px] text-ink-secondary">{sportName(today.pattern.disciplineId)}</p>}
            {today.pattern ? (
              <p className="mt-1 text-[14px] leading-relaxed">
                {t('coachToday.pattern.body', {
                  open: today.pattern.openCount,
                  covered: today.pattern.covered,
                  axis: axisLabel(today.pattern.axisId, t, locale),
                })}
              </p>
            ) : (
              <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">{today.patternKnown ? t('coachToday.pattern.none') : today.patternUnrated > 0 ? t('overview.unrated', { count: today.patternUnrated }) : t('coachToday.pattern.unknown')}</p>
            )}
          </div>
        </section>

        <CheckinsCard />

        <CopilotCard today={today} />

        <RowGroup flat title={t('coachToday.actions.title')} testId="today-actions" className="mt-2 lg:col-span-2">
          {(
            [
              ['/trainer/testtag', ClipboardList, 'testDay'],
              ['/trainer', Flag, 'review'],
              ['/trainer/gruppenbericht', FileText, 'report'],
            ] as const
          ).map(([to, Icon, key]) => (
            <Row key={key} to={to} lead={<RowThumb><Icon aria-hidden /></RowThumb>} title={t(`coachToday.actions.${key}`)} />
          ))}
        </RowGroup>
      </div>
    </div>
  )
}

function reasonText(p: PriorityAthlete, t: (k: string, o?: Record<string, unknown>) => string, locale: AppLocale): string {
  // Ein fallender Test wird genannt, mehrere werden gezählt.
  if (p.declining) {
    const test = getTest(p.declining[0])
    return t('coachToday.reason.declining', { count: p.declining.length, test: test ? pick(test.name, locale) : p.declining[0] })
  }
  if (p.reason === 'overdue' && p.daysOverdue != null && p.daysOverdue > 0) return t('coachToday.reason.overdueDays', { days: p.daysOverdue })
  return t(`coachToday.reason.${p.reason}`)
}

/**
 * Check-ins dieser Woche (Produktdoktrin §32): wer hat sich gemeldet, wer
 * weicht von der EIGENEN Baseline ab. Beschreibt, erklärt nichts, empfiehlt
 * nichts. Lokal geführte Athleten zählen immer; verbundene Athleten nur, wenn
 * sie ihre Check-ins zeigen und der Bau-Schalter an ist.
 */
function CheckinsCard() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes } = useAppData()
  const [linked, setLinked] = useState<LinkedCheckins[]>([])
  useEffect(() => {
    if (!checkinShareEnabled()) return
    let alive = true
    void fetchLinkedCheckins(shiftDay(localDay(), -35))
.then((r) => alive && r && setLinked(r))
    return () => {
      alive = false
    }
  }, [])
  const team = useMemo(() => {
    const names = athleteNames(athletes)
    const own = teamRoster(athletes).map((a) => ({ id: a.id, name: names.get(a.id) ?? '', checkins: checkinsOf(a.diary) }))
    const ids = new Set(own.map((p) => p.id))
    return teamCheckins([...own, ...linked.filter((p) => !ids.has(p.id))])
  }, [athletes, linked])
  if (team.total === 0) return null
  const dev = (field: string) => t(`coachToday.checkins.dev.${field}`)
  return (
    <Panel data-testid="today-checkins">
      <PanelHeader title={t('coachToday.checkins.title')} subtitle={t('coachToday.checkins.count', { done: team.withCheckin, total: team.total })} />
      <div className="px-4 pb-3">
        {team.flagged.length === 0 ? (
          <p className="text-[14px] text-ink-secondary" data-testid="checkins-none-flagged">
            {team.withCheckin === 0 ? t('coachToday.checkins.none') : t('coachToday.checkins.noneFlagged')}
          </p>
        ) : (
          <ul>
            {team.flagged.map((r) => (
              <li key={r.id} className="border-t border-line py-2 first:border-t-0" data-testid={`checkin-flag-${r.id}`}>
                <p className="text-[14px] font-medium [overflow-wrap:anywhere]"><PersonName name={r.name || t('coach.unnamed')} /></p>
                {r.deviations.map((d) => (
                  <p key={d.field} className="text-[12px] text-ink-secondary">
                    {dev(d.field)} · {t('coachToday.checkins.values', { recent: formatNumber(d.recent, locale, 1), baseline: formatNumber(d.baseline, locale, 1) })}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="border-t border-line px-4 py-2 text-[11px] leading-relaxed text-ink-muted">{t('coachToday.checkins.note')}</p>
    </Panel>
  )
}

/**
 * Zusammenfassung und Nachrichtenentwürfe (Produktdoktrin §31). Die Entwürfe
 * sind bearbeitbar und gehen nirgends hin: KYDON sendet nichts, der Trainer
 * kopiert und verschickt selbst.
 */
function CopilotCard({ today }: { today: CoachTodayView }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const copilot = useMemo(() => coachCopilot(today), [today])
  const draftOf = (d: DraftSpec) => t(`coachToday.copilot.draft.${d.template}`, { ...d.params, name: d.name || t('coachToday.copilot.noName') })
  const [edited, setEdited] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(id)
    } catch {
      // Ohne Zwischenablage bleibt der Text im Feld markierbar.
    }
  }
  return (
    <Panel className="lg:col-span-2" data-testid="today-copilot">
      <PanelHeader title={t('coachToday.copilot.title')} subtitle={t('coachToday.copilot.sub')} />
      <ul className="space-y-1 px-4 pb-2 text-[14px]" data-testid="copilot-summary">
        {copilot.summary.map((f) => (
          <li key={f.key}>{t(`coachToday.copilot.${f.key}`, f.key === 'testDay' ? { ...f.params, on: formatDate(`${f.params.on}T12:00:00Z`, locale) } : f.params)}</li>
        ))}
      </ul>
      <div className="px-4 pb-4">
        <h3 className="mt-2 text-[13px] font-semibold text-ink-secondary">{t('coachToday.copilot.draftsTitle')}</h3>
        {copilot.drafts.length === 0 ? (
          <p className="mt-1 text-[14px] text-ink-secondary">{t('coachToday.copilot.none')}</p>
        ) : (
          copilot.drafts.map((d) => {
            const value = edited[d.athleteId] ?? draftOf(d)
            return (
              <div key={d.athleteId} className="mt-2" data-testid={`draft-${d.athleteId}`}>
                <label className="block text-[12px] text-ink-secondary" htmlFor={`draft-${d.athleteId}-text`}>
                  <PersonName name={d.name || t('coach.unnamed')} />
                </label>
                <textarea
                  id={`draft-${d.athleteId}-text`}
                  value={value}
                  onChange={(e) => setEdited((m) => ({ ...m, [d.athleteId]: e.target.value }))}
                  rows={3}
                  className="mt-1 w-full rounded-[14px] border border-line bg-surface px-3 py-2 text-[16px]"
                />
                <PhraseButton
                  kind="draft"
                  name={d.name}
                  facts={[{ key: 'draft', params: { template: d.template, days: Number(d.params.days) } }]}
                  onText={(text) => setEdited((m) => ({ ...m, [d.athleteId]: text }))}
                />
                <button type="button" onClick={() => void copy(d.athleteId, value)} className="mt-1 min-h-11 rounded-pill border border-line px-4 text-[13px] hover:bg-surface-sunken">
                  {copied === d.athleteId ? t('coachToday.copilot.copied') : t('coachToday.copilot.copy')}
                </button>
              </div>
            )
          })
        )}
      </div>
    </Panel>
  )
}
