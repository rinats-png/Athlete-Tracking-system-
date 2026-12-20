import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { Disclosure } from '@/components/ui/Row'
import type { AppLocale } from '@/i18n/locales'
import { energySessionRunning, startEnergySession, stopEnergySession, type EnergyRecord, type EnergySession } from '@/lib/camera/energy'
import { MetricLine, useMetricFormat } from './DeviceCheckParts'

/**
 * «Akku und Wärme» im Prüfmodus (R12.16 Teil 2): Anzeige eines Mitschnitts
 * (Durchgang oder freie Messung) und die freie Messung selbst. Gerechnet und
 * gelesen wird in `lib/camera/energy.ts`; hier nur Anzeige. Was der Browser
 * nicht anbietet, steht als «nicht verfügbar» da — nie geschätzt.
 */

/** Höchstens so viele Werte einer Reihe in der Anzeige (der Export hat alle). */
const SHOW = 12

export function EnergyLines({ record, locale }: { record: EnergyRecord; locale: AppLocale }) {
  const { t } = useTranslation()
  const f = useMetricFormat(locale)
  const na = t('deviceCheck.energy.unavailable')
  const b = record.battery
  const pct = (v: number | null | undefined) => (v == null ? f.none : f.pct(v))
  const charging = (c: boolean | null | undefined) => (c == null ? null : c ? t('deviceCheck.energy.charging') : t('deviceCheck.energy.notCharging'))
  const battery =
    b.status !== 'ok'
      ? na
      : [t('deviceCheck.energy.batteryValue', { start: pct(b.start?.level), end: pct(b.end?.level) }), charging(b.end?.charging ?? b.start?.charging)].filter(Boolean).join(' · ')
  const p = record.pressure
  const pressure =
    p.status !== 'ok'
      ? na
      : p.states.length === 0
        ? f.none
        : p.states
            .slice(0, SHOW)
            .map((s) => t('deviceCheck.energy.stateAt', { s: f.num(s.t, 0), state: t(`deviceCheck.energy.state.${s.state}`) }))
            .join(' · ') + (p.states.length > SHOW || p.truncated ? ' …' : '')
  const bins = record.timeline.bins
  const series = (pick: (k: number) => number | null, digits: number) =>
    bins.length === 0
      ? f.none
      : bins
          .slice(0, SHOW)
          .map((_, k) => f.num(pick(k), digits))
          .join(' · ') + (bins.length > SHOW || record.timeline.truncated ? ' …' : '')
  return (
    <div data-testid="devicecheck-energy-lines">
      <MetricLine label={t('deviceCheck.energy.duration')} value={f.s(record.durationS)} />
      <MetricLine label={t('deviceCheck.energy.battery')} value={battery} testId="devicecheck-energy-battery" />
      <MetricLine label={t('deviceCheck.energy.pressure')} value={<span className="inline-block max-w-[55vw] break-words">{pressure}</span>} testId="devicecheck-energy-pressure" />
      <MetricLine label={t('deviceCheck.energy.fps', { s: record.timeline.binS })} value={<span className="inline-block max-w-[55vw] break-words">{series((k) => bins[k].fps, 1)}</span>} testId="devicecheck-energy-fps" />
      <MetricLine label={t('deviceCheck.energy.proc', { s: record.timeline.binS })} value={<span className="inline-block max-w-[55vw] break-words">{series((k) => bins[k].procMsMean, 0)}</span>} />
    </div>
  )
}

const timeOf = (iso: string, locale: AppLocale) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/**
 * Freie Messung über Bildschirme hinweg: starten, dann z. B. fünf
 * Videoanalysen oder zehn Minuten Kamera, zurückkommen, beenden. Die Messung
 * läuft im Arbeitsspeicher der Seite weiter, auch wenn dieser Bildschirm zu ist.
 */
export function EnergyPanel({ locale, sessions, onAdd }: { locale: AppLocale; sessions: readonly EnergySession[]; onAdd: (s: EnergySession) => void }) {
  const { t } = useTranslation()
  const [running, setRunning] = useState(() => energySessionRunning())
  // Beim Zurückkommen (anderer Bildschirm dazwischen) den Stand neu lesen.
  useEffect(() => setRunning(energySessionRunning()), [])
  return (
    <Panel data-testid="devicecheck-energy">
      <PanelHeader title={t('deviceCheck.energy.title')} subtitle={t('deviceCheck.energy.intro')} />
      <div className="px-4 pb-4">
        {running ? (
          <>
            <p className="text-[14px]" data-testid="devicecheck-energy-running" aria-live="polite">{t('deviceCheck.energy.running', { time: timeOf(running.startedAt, locale) })}</p>
            <Button
              className="mt-3"
              variant="primary"
              data-testid="devicecheck-energy-stop"
              onClick={() => {
                const s = stopEnergySession(typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '')
                setRunning(null)
                if (s) onAdd(s)
              }}
            >
              {t('deviceCheck.energy.stop')}
            </Button>
          </>
        ) : (
          <Button variant="primary" data-testid="devicecheck-energy-start" onClick={() => setRunning(startEnergySession())}>{t('deviceCheck.energy.start')}</Button>
        )}
        {sessions.length > 0 && (
          <div className="mt-3 divide-y divide-line" data-testid="devicecheck-energy-sessions">
            {[...sessions].reverse().map((s) => (
              <Disclosure key={s.id} testId={`devicecheck-energysession-${s.id}`} title={t('deviceCheck.energy.session', { time: timeOf(s.startedAt, locale) })}>
                <EnergyLines record={s.record} locale={locale} />
              </Disclosure>
            ))}
          </div>
        )}
      </div>
    </Panel>
  )
}
