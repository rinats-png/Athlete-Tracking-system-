import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { exerciseByKey } from '@/data/exercises'
import { motionOverview, type MotionTrend } from '@/domain/motionRecord'
import type { StoredWorkout } from '@/lib/store/localStore'
import { formatDate, formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { useLocale } from '@/features/shared/useLocale'

/** Höchstens so viele Übungen; die zuletzt mit Kamera gemessenen zuerst. */
const MAX_RULES = 8

/**
 * Bewegung aus der Kamera je Übung (R12.9): Umfang, Dauer je Wiederholung und
 * Schwankung der Dauer des jüngsten Kamerasatzes, mit Band (95 % des Mittels
 * über die Wiederholungen) und Zahl der Sätze. Veränderung gegen den
 * vergleichbaren Satz davor nur über dem Messfehler (`change.ts`, Regel 7),
 * richtungsneutral: «höher», «niedriger», nie «besser». Keine Schwellen,
 * keine Bewertung, keine Empfehlung. Ohne Kamerasätze erscheint nichts.
 */
export function MotionTrendPanel({ workouts }: { workouts: StoredWorkout[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const rows = useMemo(() => motionOverview(workouts).slice(0, MAX_RULES), [workouts])
  if (rows.length === 0) return null
  const n = (v: number, d: number) => formatNumber(v, locale, d)

  const change = (tr: MotionTrend) => {
    if (!tr.previous || tr.changePct == null) return null
    if (tr.direction === 'unknown_error') return t('motionTrend.change.unknown_error')
    const min = n(tr.detectablePct ?? 0, 1)
    if (tr.direction === 'within_noise') return t('motionTrend.change.within_noise', { min })
    return t(`motionTrend.change.${tr.direction}`, { pct: n(Math.abs(tr.changePct), 1), min })
  }
  const line = (label: string, tr: MotionTrend, digits: number, unit: string) => {
    const v = tr.latest
    const value = v ? (v.band != null ? t('motionTrend.valueBand', { value: n(v.value, digits), band: n(v.band, digits), unit }) : t('motionTrend.value', { value: n(v.value, digits), unit })) : t('motionTrend.notMeasured')
    const c = v ? change(tr) : null
    return { label, value, change: c }
  }

  return (
    <Panel>
      <PanelHeader title={t('motionTrend.title')} subtitle={t('motionTrend.why')} />
      <ul className="divide-y divide-line" data-testid="motion-trend">
        {rows.map((r) => {
          const def = exerciseByKey(r.exerciseKey)
          const name = def ? pick(def.name, locale) : r.name || t('motionTrend.unnamed')
          // Einheit mit eigenem Abstand: «95°», aber «1,85 s» und «12 %».
          const unit = r.unit === 'deg' ? '°' : ' %'
          const lines = [line(t('motionTrend.rom'), r.rom, 0, unit), line(t('motionTrend.duration'), r.duration, 2, ' s'), line(t('motionTrend.cv'), r.cvDuration, 1, ' %')]
          return (
            <li key={r.key} className="px-4 py-3" data-testid="motion-trend-row">
              <p className="text-[14px] leading-snug hyphens-auto [overflow-wrap:anywhere]">{name}</p>
              <p className="text-[12px] text-ink-muted">{t('motionTrend.sets', { count: r.n, date: formatDate(r.latestAt, locale) })}</p>
              <dl className="mt-1 space-y-0.5 text-[12px]">
                {lines.map((l) => (
                  <div key={l.label}>
                    <dt className="inline text-ink-secondary">{l.label}: </dt>
                    <dd className="inline readout">{l.value}</dd>
                    {l.change && <dd className="text-ink-muted">{l.change}</dd>}
                  </div>
                ))}
              </dl>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
