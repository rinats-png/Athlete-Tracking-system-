import { athleteNames, teamRoster } from '@/domain/athleteName'
import { thinKey } from '@/features/shared/basisLine'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CalendarClock, CheckCircle2, ChevronRight, ClipboardList, Eye, FileText, Flag } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { KydonCurve } from '@/components/kydon/KydonFormen'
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
import { CoverImage } from '@/components/ui/CoverImage'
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
  const { athletes, coachMaxAge, testDays, data, switchAthlete } = useAppData()
  const today = useMemo(() => coachToday(athletes, testDays, new Date(), coachMaxAge), [athletes, testDays, coachMaxAge])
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
      <header className="mb-4">
        <p className="label-tag">{t('coachToday.eyebrow')}</p>
        <h1 className="mt-1 font-display text-[30px] leading-tight font-semibold sm:text-[36px]">{data.branding.organisation || t('coachToday.title')}</h1>
        <p className="mt-1 text-[14px] text-ink-secondary">{t('coachToday.week', { from: d(today.week.from), to: d(today.week.to) })}</p>
      </header>

      <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
        {/* Blickfang: die nächste Gruppenaufgabe (Testtag) als breite Fotofläche — Text links unten, Pfeil rechts. */}
        <section data-testid="today-testday" className="photo-card min-h-[200px] p-5 lg:col-span-2">
          <CoverImage src={testThumbImage('sprint_30m')} className="photo-card__img" />
          <p className="text-[13.5px] text-white/85">{t('coachToday.testDay.title')}</p>
          {today.testDay ? (
            <>
              <p className="mt-0.5 max-w-[78%] text-[24px] leading-tight font-semibold text-white">{today.testDay.title || t('testDay.plural')}</p>
              <p className="mt-1 max-w-[78%] text-[14px] text-white/85">
                {t('coachToday.testDay.body', { athletes: today.testDay.athletes, stations: today.testDay.stations })} · {d(today.testDay.plannedOn)}
              </p>
              <Link to={`/trainer/testtag/${today.testDay.id}`} className="mt-3 inline-flex min-h-11 w-fit items-center gap-2 rounded-pill bg-white/90 px-4 text-[14px] font-medium text-[var(--k-ink)]">
                {t('coachToday.testDay.open')}
                <ArrowRight size={16} aria-hidden />
              </Link>
            </>
          ) : (
            <>
              <p className="mt-0.5 max-w-[78%] text-[22px] leading-tight font-semibold text-white">{t('coachToday.testDay.none')}</p>
              <Link to="/trainer/testtag" className="mt-3 inline-flex min-h-11 w-fit items-center gap-2 rounded-pill bg-white/90 px-4 text-[14px] font-medium text-[var(--k-ink)]">
                {t('coachToday.actions.testDay')}
                <ArrowRight size={16} aria-hidden />
              </Link>
            </>
          )}
        </section>

        {/* Statuszeilen: drei ruhige Zeilen statt Kachelwand; Anteil als feine Spur. */}
        <section data-testid="today-status" className="k-glass lg:col-span-2">
          <div className="flex items-baseline justify-between gap-3 px-5 pt-4">
            <h2 className="text-[17px] font-semibold text-ink">{t('coachToday.status.title')}</h2>
            <p className="text-[13px] text-ink-secondary">{t('coachToday.status.athletes', { count: status.total })}</p>
          </div>
          <ul className="mt-1 divide-y divide-line px-5">
            {(
              [
                ['current', CheckCircle2, status.current, 'var(--k-green)'],
                ['review', Eye, status.review, 'var(--k-signal-note)'],
                ['overdue', CalendarClock, status.overdue, 'var(--ink-muted)'],
              ] as const
            ).map(([key, Icon, n, color]) => (
              <li key={key} className="flex min-h-14 items-center gap-3 py-2" data-testid={`status-${key}`}>
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border border-glass-border bg-glass-strong shadow-[inset_0_1px_0_var(--glass-edge)]">
                  <Icon size={19} style={{ color }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] text-ink">{t(`coachToday.status.${key}`)}</span>
                  <span className="mt-1.5 block h-1.5 rounded-pill bg-[var(--k-track)]" aria-hidden>
                    <i className="block h-full rounded-pill" style={{ width: share(n), background: color }} />
                  </span>
                </span>
                <span className="readout w-10 text-right text-[24px] leading-none font-semibold text-ink">{n}</span>
              </li>
            ))}
          </ul>
          <p className="px-5 pt-1 pb-4 text-[12px] leading-relaxed text-ink-muted">{t('coachToday.status.note')}</p>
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
            <ul className="px-2 pb-2">
              {today.priority.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => open(p.id)} className="flex min-h-14 w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-surface-sunken">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-accent-quiet font-display text-[14px] font-semibold text-accent-text">
                      {(p.name || '?').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{p.name || t('coach.unnamed')}</span>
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
                      <th scope="row" className="truncate pr-2 text-left font-normal">{a.name || t('coach.unnamed')}</th>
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

        <Panel className="lg:col-span-2" data-testid="today-actions">
          <PanelHeader title={t('coachToday.actions.title')} />
          <div className="grid gap-2 px-4 pb-4 sm:grid-cols-3">
            {(
              [
                ['/trainer/testtag', ClipboardList, 'testDay'],
                ['/trainer', Flag, 'review'],
                ['/trainer/gruppenbericht', FileText, 'report'],
              ] as const
            ).map(([to, Icon, key]) => (
              <Link key={key} to={to} className="flex min-h-12 items-center gap-3 rounded-md border border-line px-3 text-[14px] hover:bg-surface-sunken">
                <Icon size={18} aria-hidden className="text-accent-text" />
                <span className="flex-1">{t(`coachToday.actions.${key}`)}</span>
                <ChevronRight size={16} aria-hidden className="text-ink-muted" />
              </Link>
            ))}
          </div>
        </Panel>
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
  if (p.gap) return t(thinKey(p.gap, !p.noSport))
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
                <p className="text-[14px] font-medium">{r.name || t('coach.unnamed')}</p>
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
          <li key={f.key}>{t(`coachToday.copilot.${f.key}`, f.params)}</li>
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
                  {d.name || t('coach.unnamed')}
                </label>
                <textarea
                  id={`draft-${d.athleteId}-text`}
                  value={value}
                  onChange={(e) => setEdited((m) => ({ ...m, [d.athleteId]: e.target.value }))}
                  rows={3}
                  className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-[14px]"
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
