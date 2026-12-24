import { levelText } from '@/features/shared/levelText'
import { PersonName } from './PersonName'
import { athleteNames, teamRoster } from '@/domain/athleteName'
import { thinKey } from '@/features/shared/basisLine'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowUpRight, ChevronRight, ClipboardList, FileText, Flag, ScanLine, Users, type LucideIcon } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { SportHero } from '@/components/ui/SportHero'
import { InfoNote } from '@/components/ui/InfoNote'
import { readAccount } from '@/features/auth/account'
import { cn } from '@/lib/utils'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { coachToday, type CoachToday as CoachTodayView, type PriorityAthlete } from '@/domain/coachToday'
import { axisLabel } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import type { AppLocale } from '@/i18n/locales'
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

  const open = (id: string) => {
    switchAthlete(id)
    navigate('/verlauf')
  }
  const now = new Date()
  const date = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long' }).format(now)
  const testDay = today.testDay
  const hour = now.getHours()
  const greeting = hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening'
  // Begrüsst wird das Konto (der Trainer), nie die gerade betrachtete Person.
  const coachName = readAccount()?.name.trim().split(/\s+/)[0] ?? ''
  const longDay = (day: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00:00Z`))
  const isToday = testDay?.plannedOn === localDay(now)
  // Alle mit einem Grund, nicht nur die gezeigten.
  const flagged = status.total - status.current
  // Farbe UND Zahl mit Wort: die Legende steht in derselben Reihenfolge wie der Balken.
  const segments = [
    ['current', status.current, 'var(--k-progress)'],
    ['review', status.review, 'var(--ink-muted)'],
    ['overdue', status.overdue, 'color-mix(in oklab, var(--k-signal-note) 72%, var(--ink))'],
  ] as const

  return (
    <div data-testid="coach-today">
      <header className="mb-4">
        <p className="eyebrow">{data.branding.organisation || t('coachToday.area')} / {date}</p>
        <h1 className="mt-1 font-display text-[32px] leading-[1.12] font-bold tracking-[-0.035em] [overflow-wrap:anywhere] hyphens-auto sm:text-[40px]">{t('coachToday.heading')}</h1>
        {coachName && <p className="mt-1 text-[15px] text-ink-secondary" data-testid="today-greeting">{t(`athleteToday.greeting.${greeting}`, { name: `, ${coachName}` })}</p>}
      </header>

      <div className="grid grid-cols-1 gap-4 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          {/*
            Blickfang: der nächste Testtag mit einer Taste. Die Vorlage zeigt hier ein
            Trainer- und Mannschaftsfoto; ohne eigenes, freigegebenes Motiv steht ein
            neutraler Platzhalter (kein Sportbild, das eine Sportart behauptet).
          */}
          <div className="relative isolate">
            <SportHero
              testId="today-testday"
              disciplineId={null}
              categoryId={null}
              chip={testDay && isToday ? `${t('coachToday.title')} · ${longDay(testDay.plannedOn)}` : t('coachToday.testDay.title')}
              title={testDay ? testDay.title || t('testDay.plural') : t('coachToday.testDay.none')}
              sub={testDay ? (
                <>
                  {!isToday && <span className="block font-semibold">{d(testDay.plannedOn)}</span>}
                  {t('coachToday.status.athletes', { count: testDay.athletes })} · {t('coachToday.testDay.stations', { count: testDay.stations })}
                </>
              ) : undefined}
              to={testDay ? `/trainer/testtag/${testDay.id}` : '/trainer/testtag'}
              go={t(testDay ? 'coachToday.testDay.open' : 'coachToday.actions.testDay')}
            />
            <Users aria-hidden strokeWidth={1} className="pointer-events-none absolute top-3 right-3 size-[120px] text-white/10" data-testid="today-hero-placeholder" />
          </div>

          {/* Messstand: ein Balken, drei beschriftete Zahlen. */}
          <section data-testid="today-status" className="panel px-[18px] pt-1.5 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <div className="flex items-center gap-4">
                <h2 className="text-[17px] leading-snug font-bold tracking-[-0.015em] [overflow-wrap:anywhere]">{t('coachToday.status.heading')}</h2>
                <InfoNote text={t('coachToday.status.note')} title={t('coachToday.status.heading')} testId="today-status-info" />
              </div>
              <p className="text-[13px] text-ink-secondary">{t('coachToday.status.athletes', { count: status.total })}</p>
            </div>
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-pill bg-[var(--k-progress-track)]" aria-hidden>
              {segments.map(([key, n, color]) => (n > 0 ? <i key={key} data-segment={key} className="block h-full min-w-1.5" style={{ flex: `${n} 1 0%`, background: color }} /> : null))}
            </div>
            {/* Umbricht als Ganzes: kein Wort wird in einer Drittelspalte getrennt. */}
            <ul className="mt-2.5 flex flex-wrap justify-between gap-x-4 gap-y-1">
              {segments.map(([key, n]) => (
                <li key={key} data-testid={`status-${key}`} className={cn('text-[15px] whitespace-nowrap', n > 0 ? 'font-bold text-ink' : 'text-ink-secondary')}>
                  <span className="readout">{n}</span> <span className="lowercase">{t(`coachToday.status.${key}`)}</span>
                </li>
              ))}
            </ul>
            {/* Der Vorbehalt steht sichtbar; die Erklärung liegt hinter dem ⓘ. */}
            <p className="mt-1.5 text-[12px] text-ink-secondary" data-testid="today-status-caveat">{t('coachToday.status.caveat')}</p>
          </section>

          <section data-testid="today-priority">
            <div className="flex flex-wrap items-center justify-between gap-x-3 px-1">
              <h2 className="section-title">{t('coachToday.priority.title')}</h2>
              <Link to="/trainer" className="inline-flex min-h-11 min-w-11 items-center justify-end text-[14px] font-semibold text-accent-text underline-offset-4 hover:underline">
                {t('coachToday.priority.all')}
              </Link>
            </div>
            {today.priority.length === 0 ? (
              <p className="px-1 text-[14px] text-ink-secondary">{t('coachToday.priority.none')}</p>
            ) : (
              <>
                <ul className="panel divide-y divide-line px-3">
                  {today.priority.map((p, i) => (
                    // Am niedrigen Schirm steht nur der dringendste Fall vorn; Gruppentest und Messstation bleiben ohne Scrollen erreichbar.
                    <li key={p.id} className={cn(i > 0 && 'max-lg:[@media(max-height:999px)]:hidden')}>
                      <button type="button" onClick={() => open(p.id)} className="flex min-h-16 w-full items-center gap-3 py-2 text-left">
                        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet font-display text-[14px] font-semibold text-accent-text">
                          {initials(p.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-semibold [overflow-wrap:anywhere]"><PersonName name={p.name || t('coach.unnamed')} /></span>
                          <span className="block text-[13px] text-ink-secondary">{reasonText(p, t, locale)}</span>
                        </span>
                        <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-muted" />
                      </button>
                    </li>
                  ))}
                </ul>
                {flagged > 1 && (
                  <p className={cn('mt-1.5 px-1 text-[13px] text-ink-secondary', flagged <= today.priority.length && 'lg:hidden [@media(min-height:1000px)]:hidden')} data-testid="today-priority-count">{t('coachToday.priority.flagged', { count: flagged })}</p>
                )}
              </>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section data-testid="today-actions">
            <h2 className="section-title mb-2 px-1">{t('coachToday.actions.title')}</h2>
            <div className="grid grid-cols-2 gap-3">
              <ActionTile to="/trainer/gruppentest" icon={Users} label={t('coachToday.actions.group')} />
              <ActionTile to="/trainer/kiosk" icon={ScanLine} label={t('coachToday.actions.station')} />
            </div>
            <RowGroup flat className="mt-2">
              {(
                [
                  ['/profil#betreute-athleten', Users, 'team'] as const,
                  // Ohne Testtag trägt schon die Bildkarte «Testtag planen».
                  ...(testDay ? [['/trainer/testtag', ClipboardList, 'testDay'] as const] : []),
                  ['/trainer', Flag, 'review'] as const,
                  ['/trainer/gruppenbericht', FileText, 'report'] as const,
                ]
              ).map(([to, Icon, key]) => (
                <Row key={key} to={to} lead={<RowThumb><Icon aria-hidden /></RowThumb>} title={t(`coachToday.actions.${key}`)} />
              ))}
            </RowGroup>
          </section>

          <p className="px-1 text-[13px] text-ink-secondary">{t('coachToday.week', { from: d(today.week.from), to: d(today.week.to) })}</p>

          <section data-testid="today-pattern" className="px-1">
            <h2 className="text-[17px] font-bold tracking-[-0.015em]">{t('coachToday.pattern.title')}</h2>
            {today.pattern && mixed && <p className="mt-1 text-[12px] text-ink-secondary">{sportName(today.pattern.disciplineId)}</p>}
            {today.pattern ? (
              <p className="mt-1.5 text-[14px] leading-relaxed">
                {t(today.pattern.orientation ? 'coachToday.pattern.orientation' : 'coachToday.pattern.body', {
                  open: today.pattern.openCount,
                  covered: today.pattern.covered,
                  axis: axisLabel(today.pattern.axisId, t, locale),
                })}
              </p>
            ) : (
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">{today.patternKnown ? t('coachToday.pattern.none') : today.patternUnrated > 0 ? t('overview.unrated', { count: today.patternUnrated }) : today.matrix ? t('coachToday.pattern.noNorm') : t('coachToday.pattern.unknown')}</p>
            )}
          </section>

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
                                aria-label={score == null ? t('coachToday.matrix.noData') : `${axisLabel(axis, t, locale)}: ${levelText(score, t)}`}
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

          <CheckinsCard />

          <CopilotCard today={today} />
        </div>
      </div>
    </div>
  )
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?'

/**
 * Bildkachel im Schnellzugriff. Die Vorlage zeigt Sportfotos; ohne eigenes,
 * freigegebenes Motiv trägt Tannengrün mit dem Zeichen der Handlung.
 */
function ActionTile({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link to={to} className="k-testbild-grund relative flex min-h-[112px] min-w-0 items-end rounded-[var(--radius-card)] p-3 text-white">
      <Icon aria-hidden strokeWidth={1.25} className="absolute top-3 left-3 size-12 text-white/30" />
      <ArrowUpRight size={18} aria-hidden className="absolute top-3 right-3" />
      <span className="min-w-0 text-[16px] leading-tight font-bold hyphens-auto [overflow-wrap:anywhere]">{label}</span>
    </Link>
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
      <p className="border-t border-line px-4 py-2 text-[12px] leading-relaxed text-ink-muted">{t('coachToday.checkins.note')}</p>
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
          <li key={f.key}>{t(`coachToday.copilot.${f.key}`, f.key === 'testDay' ? { ...f.params, count: Number(f.params.athletes), on: formatDate(`${f.params.on}T12:00:00Z`, locale) } : f.params)}</li>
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
