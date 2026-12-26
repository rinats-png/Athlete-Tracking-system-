import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bell, CalendarArrowDown, CalendarPlus } from 'lucide-react'
import { PhotoHero } from '@/components/ui/PhotoHero'
import { RowGroup } from '@/components/ui/Row'
import { TestValueRow } from '@/features/shared/TestRows'
import { motivFuer } from '@/data/motive'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { dueTests, plannedRetests, suggestedIntervalDays } from '@/domain/reminders'
import { DEFAULT_RETEST_DAYS } from '@/domain/nextTest'
import { getTest } from '@/data/testCatalog'
import { formatDate } from '@/lib/format'
import { downloadFile } from '@/lib/export/csv'
import { buildIcs } from '@/lib/export/ics'
import { notifyPermission, requestNotifyPermission } from '@/lib/notify'
import { PushPanel } from '@/features/push/PushPanel'
import { PlanRetest } from './PlanRetest'
import type { NotifyPermission } from '@/lib/notify'
import { pick } from '@/i18n/pick'

/** Erinnerungen (Konzept §24): einschalten, fällige Tests, Abstände je Test. */
export function RemindersScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, saveProfile } = useAppData()
  const settings = reminderSettingsOf(data.profile)
  const due = useMemo(() => dueTests(data.results, settings), [data.results, settings])
  const overdue = due.filter((d) => d.overdueDays >= 0)
  const planned = useMemo(() => plannedRetests(data.results, settings), [data.results, settings])
  // Planen geht auch hier: der verlangte Test (`?test=`), sonst der zuletzt gemessene.
  const [params] = useSearchParams()
  const planSlug = params.get('test') ?? due.reduce<(typeof due)[number] | null>((a, d) => (a == null || d.lastPerformedAt > a.lastPerformedAt ? d : a), null)?.slug
  const [permission, setPermission] = useState<NotifyPermission>(() => notifyPermission())

  // Bildkarte: der am längsten fällige Test; darunter die übrigen zuletzt gemessenen.
  const top = [...overdue].sort((a, b) => b.overdueDays - a.overdueDays)[0] ?? null
  const others = [...due].filter((d) => d.slug !== top?.slug).sort((a, b) => b.lastPerformedAt.localeCompare(a.lastPerformedAt)).slice(0, 3)
  const latestOf = (slug: string) => data.results.filter((r) => r.testSlug === slug).reduce<(typeof data.results)[number] | null>((a, r) => (a == null || r.performedAt > a.performedAt ? r : a), null)

  const loadCalendar = () => {
    downloadFile('kydon-nachmessungen.ics', buildIcs(due, locale), 'text/calendar')
  }

  const setInterval = (slug: string, days: number | null) => {
    const next = { ...data.profile.reminderIntervalDays }
    if (days == null) delete next[slug]
    else next[slug] = days
    saveProfile({ reminderIntervalDays: next })
  }

  return (
    <>
      <ScreenHeader eyebrow={t('reminders.eyebrow')} title={t('reminders.title')} />

      {top && (
        <PhotoHero short className="mb-3" motiv={motivFuer({ bewegung: top.slug, ansicht: 'held' })} chip={t('v17.dueChip')} title={pick(getTest(top.slug)?.name, locale) ?? top.slug} sub={t('v17.lastOn', { date: formatDate(top.lastPerformedAt, locale) })} to={`/verlauf/test/${top.slug}`} />
      )}
      {planSlug && (
        <Button asChild variant="primary" size="lg" className="mb-4 w-full">
          <a href="#plan">
            {t('v17.planRepeat')}
            <CalendarPlus size={18} aria-hidden />
          </a>
        </Button>
      )}
      {others.length > 0 && (
        <RowGroup title={t('v17.moreTests')} className="mb-3">
          {others.map((d) => <TestValueRow key={d.slug} slug={d.slug} result={latestOf(d.slug)} />)}
        </RowGroup>
      )}
      <p className="mb-4 px-px text-[13px] text-ink-secondary">{t('v17.ownIntervals')}</p>

      {planSlug && <div id="plan" className="scroll-mt-20"><PlanRetest slug={planSlug} className="mb-4" /></div>}

      <Panel className="mb-4" data-testid="retest-list">
        <PanelHeader title={t('retest.listTitle')} subtitle={settings.remindersEnabled ? undefined : t('retest.off')} />
        {planned.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-ink-secondary">{t('retest.listEmpty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {planned.map((d) => {
              const name = pick(getTest(d.slug)?.name, locale) ?? d.slug
              return (
                <li key={d.slug} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5" data-testid={`retest-item-${d.slug}`}>
                  <span className="min-w-0">
                    <Link to={`/verlauf/test/${d.slug}`} className="inline-flex min-h-6 items-center text-[14px] font-medium">{name}</Link>
                    <span className="block text-[12px] text-ink-secondary">{t(d.overdueDays >= 0 ? 'retest.due' : 'retest.planned', { date: formatDate(d.dueOn, locale) })}</span>
                  </span>
                  <Button variant="ghost" size="sm" aria-label={t('retest.removeNamed', { test: name })} onClick={() => setInterval(d.slug, null)}>
                    {t('retest.remove')}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      <p className="mb-4 text-[13px] text-ink-secondary">{t('reminders.intro')}</p>
      <div className="grid gap-4 lg:grid-cols-2 hyphens-auto [overflow-wrap:anywhere] [&>*]:min-w-0">
        <Panel>
          <PanelHeader title={settings.remindersEnabled ? t('reminders.enabled') : t('reminders.disabled')} />
          <div className="px-4 py-3">
            <label className="flex min-h-11 items-center gap-3 text-[14px]">
              <input
                type="checkbox"
                className="size-5"
                checked={settings.remindersEnabled}
                onChange={(e) => saveProfile({ remindersEnabled: e.target.checked })}
              />
              {t('reminders.enable')}
            </label>
            <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{t('reminders.noPush')}</p>
          </div>

          {/* Der zuverlässige Weg zuerst: ein Kalendereintrag erreicht
              jemanden auch dann, wenn er die App monatelang nicht öffnet. */}
          <div className="border-t border-line px-4 py-3">
            <span className="label-tag">{t('reminders.calendar')}</span>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
              {t('reminders.calendarHint')}
            </p>
            {due.length === 0 ? (
              <p className="mt-2 text-[12px] text-ink-muted">{t('reminders.calendarEmpty')}</p>
            ) : (
              <Button variant="outline" size="sm" className="mt-2" onClick={loadCalendar}>
                <CalendarArrowDown size={14} aria-hidden />
                {t('reminders.calendar')}
              </Button>
            )}
          </div>

          {/* Und danach die Zugabe — mit der Grenze daneben, nicht darunter. */}
          <div className="border-t border-line px-4 py-3">
            <span className="label-tag">{t('reminders.notify')}</span>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
              {t('reminders.notifyLimit')}
            </p>
            {permission === 'granted' ? (
              <p className="mt-2 text-[12px] text-ink-muted">{t('reminders.notifyOn')}</p>
            ) : permission === 'denied' ? (
              <p className="mt-2 text-[12px] text-ink-muted">{t('reminders.notifyDenied')}</p>
            ) : permission === 'unsupported' ? (
              <p className="mt-2 text-[12px] text-ink-muted">{t('reminders.notifyUnsupported')}</p>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 h-auto min-h-11 min-w-0 hyphens-auto py-2 [overflow-wrap:anywhere]"
                onClick={() => void requestNotifyPermission().then(setPermission)}
              >
                <Bell size={14} aria-hidden />
                {t('reminders.notify')}
              </Button>
            )}
          </div>
          <PushPanel />
          <PanelHeader title={t('reminders.overdue')} className="border-t" />
          {!settings.remindersEnabled || overdue.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-ink-secondary">{t('reminders.overdueEmpty')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {overdue.map((d) => (
                <li key={d.slug} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5">
                  <span className="min-w-0 flex-1 basis-40 text-[13px] hyphens-auto [overflow-wrap:anywhere]">
                    {t('reminders.overdueLine', {
                      test: pick(getTest(d.slug)?.name, locale) ?? d.slug,
                      weeks: Math.floor((d.overdueDays + d.intervalDays) / 7),
                    })}
                  </span>
                  <Button asChild variant="outline" size="sm" className="shrink-0 whitespace-nowrap">
                    <Link to={`/tests/${d.slug}`} aria-label={`${t('testCard.run')}: ${pick(getTest(d.slug)?.name, locale) ?? d.slug}`}>{t('testCard.run')}</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader title={t('reminders.intervals')} subtitle={t('reminders.intervalsHint', { days: DEFAULT_RETEST_DAYS })} />
          <ul className="divide-y divide-line">
            {due.map((d) => {
              const suggestion = suggestedIntervalDays(data.results, d.slug)
              const own = data.profile.reminderIntervalDays[d.slug] ?? null
              return (
                <li key={d.slug} className="px-4 py-3">
                  <p className="text-[14px] font-medium">{pick(getTest(d.slug)?.name, locale) ?? d.slug}</p>
                  <p className="text-[12px] text-ink-muted">{t('reminders.dueOn', { date: formatDate(d.dueOn, locale) })}</p>
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <NumberField
                      label={`${t('reminders.interval')} (${own == null ? t('reminders.default') : ''})`}
                      unit="d"
                      value={own}
                      onChange={(v) => setInterval(d.slug, v)}
                      min={1}
                      max={730}
                      step={1}
                      className="w-40"
                    />
                    {suggestion != null ? (
                      <Button variant="ghost" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={() => setInterval(d.slug, suggestion)}>
                        {t('reminders.suggest', { days: suggestion })} · {t('reminders.apply')}
                      </Button>
                    ) : (
                      <span className="pb-3 text-[12px] text-ink-muted">{t('reminders.noSuggestion')}</span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>
    </>
  )
}
