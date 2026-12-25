import { basisLineOfFacts } from '@/features/shared/basisLine'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { IconTile, Row, RowGroup } from '@/components/ui/Row'
import { InfoCard } from '@/features/shared/InfoCard'
import { LoadCard } from '@/features/shared/LoadCard'
import { TestValueRow } from '@/features/shared/TestRows'
import { dueTests } from '@/domain/reminders'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { situationText } from '@/features/shared/situationText'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { mondayBrief } from '@/domain/mondayBrief'
import { getTest } from '@/data/testCatalog'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { PhraseButton } from '@/components/PhraseButton'
import { phraseEnabled } from '@/lib/supabase/phrase'

/**
 * Montagsbrief: eine Seite, die Fakten der Woche in der Sprache des Nutzers
 * ausschreibt. Kein Rat, keine Wertung — der nächste Schritt ist eine Messung.
 */
export function BriefScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge, diary, workouts, activities, role } = useAppData()
  const brief = useMemo(
    () => mondayBrief({ athlete: { profile: data.profile, results: data.results, workouts, diary, activities }, reminders: reminderSettingsOf(data.profile), maxAge: coachMaxAge }),
    [data.profile, data.results, workouts, diary, activities, coachMaxAge],
  )
  const name = (slug: unknown) => pick(getTest(String(slug))?.name, locale) ?? String(slug)
  const d = (day: string) => formatDate(`${day}T12:00:00Z`, locale)
  const f = (key: string) => brief.facts.find((x) => x.key === key)
  const num = (v: unknown, digits = 1) => formatNumber(Number(v), locale, digits)

  const form = f('form')!
  const findings = brief.facts.map((x) => situationText(x, t, locale)).filter((x): x is string => !!x)
  const load = f('load') ?? f('loadNoBaseline')!
  const next = f('nextOverdue') ?? f('nextMissing') ?? f('nextNone')!
  const checkins = f('checkins')!
  const plan = f('plan')
  // Die nächsten fälligen Messungen mit ihrem letzten Wert (dieselbe Fälligkeit wie unter «Erinnerungen»).
  const soon = dueTests(data.results, reminderSettingsOf(data.profile)).sort((a, b) => a.dueOn.localeCompare(b.dueOn)).slice(0, 2)
  const latestOf = (slug: string) => data.results.filter((r) => r.testSlug === slug).reduce<(typeof data.results)[number] | null>((a, r) => (a == null || r.performedAt > a.performedAt ? r : a), null)
  const countdown = f('countdown')

  return (
    <div data-testid="monday-brief">
      <ScreenHeader eyebrow={t('v17.weekStart')} title={t('brief.title')} />
      <LoadCard className="mb-3" load={Number(load.params.week)} days={Number(checkins.params.days)} />
      {load.key !== 'load' && <InfoCard className="mb-3" title={t('v17.compareOpen')} icon={<CalendarDays aria-hidden />}>{t('v17.compareOpenBody')}</InfoCard>}
      {soon.length > 0 && (
        <RowGroup className="mb-3" title={t('v17.soonAgain')}>
          {soon.map((o) => <TestValueRow key={o.slug} slug={o.slug} result={latestOf(o.slug)} />)}
        </RowGroup>
      )}
      {countdown && (
        <RowGroup className="mb-5" title={t('v17.competition')}>
          <Row lead={<IconTile><CalendarDays aria-hidden /></IconTile>} title={String(countdown.params.name || t('v17.competition'))} value={t('v17.days', { count: Number(countdown.params.days) })} />
        </RowGroup>
      )}
      <p className="mb-3 text-[13px] text-ink-secondary">{t('brief.range', { from: d(brief.from), to: d(brief.to) })}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel data-testid="brief-form">
          <PanelHeader title={t('brief.form.title')} />
          <p className="px-4 pb-4 text-[14px]">{t('brief.form.text', { line: basisLineOfFacts(t, form.params) })}</p>
        </Panel>
        <Panel data-testid="brief-finding">
          <PanelHeader title={t('brief.finding.title')} />
          <div className="space-y-2 px-4 pb-4 text-[14px]">
            {findings.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </Panel>
        <Panel data-testid="brief-load">
          <PanelHeader title={t('brief.load.title')} />
          <div className="px-4 pb-4 text-[14px]">
            <p>{load.key === 'load' ? t('brief.load.compare', { week: num(load.params.week, 0), mean: num(load.params.mean, 0) }) : t('brief.load.noBaseline', { week: num(load.params.week, 0) })}</p>
            <p className="mt-1 text-ink-secondary">{t('brief.checkins', { count: Number(checkins.params.days) })}</p>
            <p className="mt-2 text-[12px] text-ink-muted">{t('brief.load.note')}</p>
          </div>
        </Panel>
        {(plan || countdown) && (
          <Panel data-testid="brief-plan">
            <PanelHeader title={t('brief.plan.title')} />
            <div className="space-y-1 px-4 pb-4 text-[14px]">
              {countdown && <p>{t(countdown.params.name ? 'brief.plan.countdownNamed' : 'brief.plan.countdown', { days: Number(countdown.params.days), name: String(countdown.params.name) })}</p>}
              {plan && Number(plan.params.sessionsTarget) >= 0 && (
                <p>{t('brief.plan.sessions', { actual: Number(plan.params.sessions), target: Number(plan.params.sessionsTarget) })}</p>
              )}
              {plan && Number(plan.params.loadTarget) >= 0 && (
                <p>{t('brief.plan.load', { actual: num(plan.params.load, 0), target: num(plan.params.loadTarget, 0) })}</p>
              )}
              {plan && <p className="pt-1 text-[12px] text-ink-muted">{t('brief.plan.note')}</p>}
            </div>
          </Panel>
        )}
        <Panel data-testid="brief-next">
          <PanelHeader title={t('brief.next.title')} />
          <div className="px-4 pb-4 text-[14px]">
            <p>
              {next.key === 'nextOverdue' && t('brief.next.overdue', { name: name(next.params.slug), days: Number(next.params.days) })}
              {next.key === 'nextMissing' && t('brief.next.missing', { name: name(next.params.slug) })}
              {next.key === 'nextNone' && t('brief.next.none')}
            </p>
            {next.key !== 'nextNone' && (
              <Link to={`/tests/${String(next.params.slug)}`} className="mt-1 inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">
                {t('brief.next.open')}
              </Link>
            )}
          </div>
        </Panel>
      </div>
      {phraseEnabled() && role !== 'coach' && (
        <Panel className="mt-4 p-4" data-testid="brief-phrase">
          <PhraseButton kind="brief" facts={brief.facts} />
        </Panel>
      )}
      <p className="mt-3 text-[12px] text-ink-muted">{t('brief.note')}</p>
    </div>
  )
}
