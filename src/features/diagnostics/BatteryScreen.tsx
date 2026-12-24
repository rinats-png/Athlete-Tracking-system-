import { latestStand } from '@/domain/protocolMatch'
import { useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Circle, CircleCheck, Play } from 'lucide-react'
import { Panel } from '@/components/ui/Panel'
import { TestThumb } from '@/features/shared/TestRows'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { BATTERY_BY_SLUG, disciplineBattery } from '@/data/testBatteries'
import { useRationale } from '@/features/shared/useRationale'
import { getTest } from '@/data/testCatalog'
import { DEFAULT_RETEST_DAYS } from '@/domain/nextTest'
import { formatDate } from '@/lib/format'
import { formatResultValue } from '@/lib/resultView'
import { OutdatedMark } from '@/features/shared/OutdatedMark'
import { pick } from '@/i18n/pick'
import { localDay } from '@/domain/diary'
import { retestDue } from '@/domain/reminders'
import { reminderSettingsOf } from '@/features/shared/profileContext'

/**
 * Eine Testbatterie (Konzept §10) als Checkliste.
 *
 * «Gemessen» heisst: die Wiederholung ist noch nicht fällig, nach demselben
 * Abstand wie Testkarte und Erinnerung. Ein Wert von vor einem Jahr ist kein Abschluss dieser Batterie — er ist ein alter
 * Wert. «Batterie starten» legt einen Termin an, in dem jeder Test einzeln
 * gestartet wird; der Zwischenstand bleibt über Tage erhalten.
 */
export function BatteryScreen() {
  const { slug = '' } = useParams()
  const { t } = useTranslation()
  const locale = useLocale()
  const rationale = useRationale()
  const navigate = useNavigate()
  const { data, saveAssessment } = useAppData()
  // Sofortsperre: zwei Tipps vor dem nächsten Rendern legten zwei Termine an.
  const startedRef = useRef(false)
  const decoded = decodeURIComponent(slug)
  const battery =
    BATTERY_BY_SLUG.get(decoded) ??
    (decoded.startsWith('discipline:') ? disciplineBattery(decoded.slice('discipline:'.length)) : null)

  if (!battery) {
    return (
      <Panel className="p-6">
        <h1 className="section-title">{t('battery.notFound')}</h1>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link to="/diagnostik">{t('diag.eyebrow')}</Link>
        </Button>
      </Panel>
    )
  }

  const reminders = reminderSettingsOf(data.profile)
  const rows = battery.testSlugs.map((testSlug) => {
    const latest = latestStand(data.results.filter((r) => r.testSlug === testSlug && r.score != null)) ?? null
    const done = latest != null && !retestDue(latest, reminders)
    return { testSlug, latest, done }
  })
  const doneCount = rows.filter((r) => r.done).length

  const start = () => {
    if (startedRef.current) return
    startedRef.current = true
    const id = newId()
    const today = localDay()
    saveAssessment({
      id,
      title: pick(battery.name, locale),
      batterySlug: battery.slug,
      performedOn: today,
      status: 'in_progress',
      plannedTestSlugs: battery.testSlugs,
      readiness: null,
      nextAssessmentOn: null,
      createdAt: new Date().toISOString(),
      completedAt: null,
    })
    navigate(`/diagnostik/${id}`)
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/diagnostik">
          <ArrowLeft size={14} aria-hidden />
          {t('diag.eyebrow')}
        </Link>
      </Button>
      <ScreenHeader eyebrow={t('battery.eyebrow')} title={pick(battery.name, locale)} intro={pick(battery.description, locale) ?? rationale(battery.slug.replace(/^discipline:/, ''))} />

      <div className="max-w-2xl">
        <Panel className="p-[18px]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className="text-[17px] font-bold">{t('battery.progress', { done: doneCount, total: rows.length })}</h2>
            <span className="text-[13px] text-ink-secondary">{t('battery.duration', { minutes: battery.durationMinutes })}</span>
          </div>
          <div role="progressbar" aria-label={t('battery.progress', { done: doneCount, total: rows.length })} aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={rows.length} className="mt-3 h-2 overflow-hidden rounded-pill bg-[var(--k-progress-track)]">
            <div className="h-full rounded-pill bg-[var(--k-progress)]" style={{ width: `${(doneCount / Math.max(1, rows.length)) * 100}%` }} />
          </div>
          <p className="mt-3 text-[13px] text-ink-secondary">{t('battery.startHint')} {t('battery.summary')}</p>
          <p className="mt-1 text-[12px] text-ink-muted">{t('battery.doneWithin', { days: DEFAULT_RETEST_DAYS })}</p>
          <Button variant="primary" size="lg" className="mt-4 min-h-[52px] w-full" onClick={start}>
            <Play size={16} strokeWidth={2.5} aria-hidden />
            {t('battery.start')}
          </Button>
        </Panel>

        <ul className="mt-3 divide-y divide-line border-b border-line">
          {rows.map(({ testSlug, latest, done }) => {
            const test = getTest(testSlug)
            if (!test) return null
            return (
              <li key={testSlug} className="flex items-center gap-3 py-3">
                <TestThumb slug={testSlug} category={test.category} />
                <Link to={`/tests/${testSlug}/details`} className="block min-h-11 min-w-0 flex-1">
                  <span className="block text-[16px] leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere]">{pick(test.name, locale)}</span>
                  <span className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
                    {done ? (
                      <CircleCheck size={15} className="shrink-0 text-good" aria-label={t('battery.done')} />
                    ) : (
                      <Circle size={15} className="shrink-0 text-ink-muted" aria-label={t('battery.open')} />
                    )}
                    {latest ? `${formatResultValue(latest, locale)} · ${formatDate(latest.performedAt, locale)}` : t('testCard.noValue')}
                  </span>
                  {latest && <OutdatedMark result={latest} />}
                </Link>
                <Link
                  to={`/tests/${testSlug}`}
                  aria-label={`${t('testCard.run')}: ${pick(test.name, locale)}`}
                  title={t('testCard.run')}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-pill bg-accent-quiet text-accent-text"
                >
                  <Play size={17} strokeWidth={2.5} aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
