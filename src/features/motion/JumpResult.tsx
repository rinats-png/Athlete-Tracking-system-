import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { NumberField } from '@/components/ui/NumberField'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import { downloadFile } from '@/lib/export/csv'
import { jumpProtocol, referenceCheck, sideDifference, type Banded, type JumpClip, type JumpEvent, type JumpReport, type JumpValue } from '@/domain/jump'
import type { Side } from '@/domain/gait'
import type { JumpRead } from './jumpRun'
import { ScrollRegion } from '@/components/ui/ScrollRegion'

/**
 * Ergebnis der Sprungauswertung: jeder Wert mit Band, zurückgehaltene Werte
 * mit Grund, Hinweise, Bildwinkel (getrennt und ohne Urteil), Seitenversatz
 * der Füße nur gegen den Messfehler, Abgleich mit einem Messgerät und
 * Prüfprotokoll zum Herunterladen.
 */
export function JumpResult({
  clip,
  events,
  report,
  read,
  dropHeightCm,
  slowFactor,
  onSlowFactor,
  sides,
  onKeepSide,
}: {
  clip: JumpClip
  events: JumpEvent[]
  report: JumpReport
  read: JumpRead
  dropHeightCm: number | null
  slowFactor: number
  onSlowFactor: (f: number) => void
  sides: Partial<Record<Side, Banded>>
  onKeepSide: (side: Side, v: Banded) => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const num = (v: number, d: number) => formatNumber(v, locale, d)
  const timing = report.timing
  const first = report.reps[0]
  const unit = { flightMs: 'ms', heightCm: 'cm', contactMs: 'ms', rsi: 'm/s' } as const
  const digits = { flightMs: 0, heightCm: 1, contactMs: 0, rsi: 2 } as const

  const cell = (key: keyof typeof unit, v: JumpValue | null, testId?: string): ReactNode => {
    if (!v) return null
    if (!v.shown) {
      const reason = report.test === 'slj' && key === 'heightCm' ? t('jump.result.sljHeight') : t(`jump.result.omit.${v.reason}`)
      return <ValueBox label={t(`jump.result.${key}`)} value="–" sub={reason} testId={testId} omitted={v.reason} />
    }
    return <ValueBox label={t(`jump.result.${key}`)} value={`${num(v.value, digits[key])} ${unit[key]}`} sub={t('jump.result.band', { lo: num(v.lo, digits[key]), hi: num(v.hi, digits[key]) })} testId={testId} />
  }

  // Abgleich mit einem Messgerät (nur im Speicher, bis zum Herunterladen)
  const [device, setDevice] = useState('')
  const [refFlight, setRefFlight] = useState<number | null>(null)
  const [refContact, setRefContact] = useState<number | null>(null)
  const flightCheck = referenceCheck(first?.flightMs ?? null, refFlight)
  const contactCheck = referenceCheck(first?.contactMs ?? null, refContact)

  const download = () => {
    const protocol = jumpProtocol(clip, events, report, {
      now: new Date().toISOString(),
      dropHeightCm,
      reference: refFlight != null || refContact != null ? { flightMs: refFlight, contactMs: refContact, device: device.trim() } : null,
    })
    const stamp = protocol.createdAt.slice(0, 16).replace(/[:T]/g, '-')
    downloadFile(`kydon-sprung-${report.test}-${stamp}.json`, JSON.stringify(protocol, null, 2), 'application/json')
  }

  const fileStepMs = (timing.stepS * timing.slowFactor) * 1000
  const singleHeight = report.test === 'single' && first?.heightCm.shown ? (first.heightCm as Banded) : null
  const pair = sides.L && sides.R ? sideDifference(sides.L, sides.R) : null

  return (
    <div className="space-y-4" data-testid="jump-result">
      <Panel data-testid="jump-timing">
        <PanelHeader title={t('jump.timing.title')} note={t('jump.timing.note')} />
        <ul className="space-y-1 px-4 pb-4 text-[13px]">
          <li data-testid="jump-fps">{t('jump.timing.fps', { fps: num(timing.realFps, 0) })}</li>
          <li className="text-ink-secondary">{t('jump.timing.frames', { count: timing.frames, ms: num(timing.stepS * 1000, 1) })}</li>
          {timing.slowFactor > 1 && <li className="text-ink-secondary">{t('jump.timing.file', { fps: num(timing.fileFps, 0), ms: num(fileStepMs, 1), n: timing.slowFactor })}</li>}
          {read.dropped > 0 && <li className="text-warning">{t('jump.timing.dropped', { count: read.dropped })}</li>}
          {read.truncated && <li className="text-warning">{t('jump.timing.truncated', { count: read.t.length })}</li>}
          {timing.issue && <li className="text-warning" role="alert" data-testid="jump-timing-issue" data-issue={timing.issue}>{t(`jump.timing.issue.${timing.issue}`, { fps: num(timing.realFps, 0) })}</li>}
          {report.timebase.state === 'consistent' && <li className="text-ink-secondary" data-testid="jump-timebase" data-state="consistent">{t('jump.timebase.consistent')}</li>}
          {report.timebase.state === 'inconsistent' && (
            <li className="space-y-2 text-warning" data-testid="jump-timebase" data-state="inconsistent">
              <span className="block">{t('jump.timebase.inconsistent')}</span>
              {report.timebase.suggestedFactor != null && report.timebase.suggestedFactor !== slowFactor && [1, 2, 4, 8].includes(report.timebase.suggestedFactor) && (
                <Button variant="outline" onClick={() => onSlowFactor(report.timebase.suggestedFactor as number)} data-testid="jump-timebase-suggest">
                  {t('jump.timebase.suggest', { n: report.timebase.suggestedFactor })}
                </Button>
              )}
            </li>
          )}
        </ul>
      </Panel>

      <Panel data-testid="jump-values">
        <PanelHeader title={t(`jump.testName.${report.test}`)} subtitle={report.manual ? t('jump.result.manual') : t('jump.unvalidated')} note={t('jump.unvalidatedNote')} />
        {report.test === 'rj' ? (
          <div className="px-4 pb-4">
            {report.summary && (
              <div className="grid grid-cols-2 gap-3 pb-3">
                {cell('heightCm', report.summary.heightCm, 'jump-rj-height')}
                {cell('contactMs', report.summary.contactMs, 'jump-rj-contact')}
                {cell('rsi', report.summary.rsi, 'jump-rj-rsi')}
                <ValueBox label={t('jump.result.count')} value={String(report.summary.n)} sub={report.summary.best != null ? t('jump.result.best', { n: report.summary.best }) : ''} testId="jump-rj-count" />
              </div>
            )}
            <p className="pb-2 text-[12px] text-ink-muted">{t('jump.result.meanNote')}</p>
            <ScrollRegion label={t('jump.result.count')}>
              <table className="w-full text-[13px] tabular-nums">
                <thead>
                  <tr className="text-left text-ink-secondary">
                    <th className="py-1 pr-2 font-normal">#</th>
                    <th className="py-1 pr-2 font-normal">{t('jump.result.flightMs')}</th>
                    <th className="py-1 pr-2 font-normal">{t('jump.result.heightCm')}</th>
                    <th className="py-1 pr-2 font-normal">{t('jump.result.contactMs')}</th>
                    <th className="py-1 font-normal">{t('jump.result.rsi')}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.reps.map((r) => (
                    <tr key={r.n} className="border-t border-line" data-testid={`jump-rep-${r.n}`}>
                      <td className="py-1.5 pr-2">{r.n}</td>
                      <td className="py-1.5 pr-2">{short(r.flightMs, 0, num)}</td>
                      <td className="py-1.5 pr-2">{short(r.heightCm, 1, num)}</td>
                      <td className="py-1.5 pr-2">{short(r.contactMs, 0, num)}</td>
                      <td className="py-1.5">{short(r.rsi, 2, num)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </div>
        ) : first ? (
          <div className="grid grid-cols-2 gap-3 px-4 pb-4">
            {cell('flightMs', first.flightMs, 'jump-flight')}
            {cell('heightCm', first.heightCm, 'jump-height')}
            {first.contactMs && cell('contactMs', first.contactMs, 'jump-contact')}
            {first.rsi && cell('rsi', first.rsi, 'jump-rsi')}
            {report.test === 'slj' &&
              (report.distanceCm ? (
                report.distanceCm.shown ? (
                  <ValueBox label={t('jump.result.distance')} value={`${num(report.distanceCm.value, 0)} cm`} sub={t('jump.result.band', { lo: num(report.distanceCm.lo, 0), hi: num(report.distanceCm.hi, 0) })} testId="jump-distance" />
                ) : (
                  <ValueBox label={t('jump.result.distance')} value="–" sub={t(`jump.result.omit.${report.distanceCm.reason}`)} testId="jump-distance" omitted={report.distanceCm.reason} />
                )
              ) : (
                <ValueBox label={t('jump.result.distance')} value="–" sub={t('jump.calib.missing')} testId="jump-distance" omitted="calibration" />
              ))}
          </div>
        ) : (
          <p className="px-4 pb-4 text-[14px]" data-testid="jump-incomplete">{t('jump.result.incomplete')}</p>
        )}
        <p className="px-4 pb-4 text-[12px] text-ink-muted">{t('jump.result.formula')}</p>
      </Panel>

      {report.warnings.length > 0 && (
        <ul className="space-y-2" data-testid="jump-warnings">
          {report.warnings.map((w) => <li key={w} data-warning={w} className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[13px]">{t(`jump.warn.${w}`)}</li>)}
        </ul>
      )}

      {report.test === 'single' && (
        <Panel data-testid="jump-sides">
          <PanelHeader title={t('jump.sides.title')} note={t('jump.sides.note')} />
          <div className="space-y-2 px-4 pb-4 text-[13px]">
            <p data-testid="jump-side">{report.jumpSide ? t('jump.sides.leg', { side: t(`jump.side.${report.jumpSide}`) }) : t('jump.sides.unknown')}</p>
            {singleHeight && report.jumpSide && (
              <Button variant="outline" onClick={() => onKeepSide(report.jumpSide as Side, singleHeight)} data-testid="jump-keep-side">
                {t('jump.sides.keep', { side: t(`jump.side.${report.jumpSide}`) })}
              </Button>
            )}
            {(['L', 'R'] as const).map((s) => sides[s] && (
              <p key={s} className="tabular-nums text-ink-secondary">{t('jump.sides.kept', { side: t(`jump.side.${s}`), value: num((sides[s] as Banded).value, 1), lo: num((sides[s] as Banded).lo, 1), hi: num((sides[s] as Banded).hi, 1) })}</p>
            ))}
            {pair && <p data-testid="jump-side-diff" data-within={pair.withinError ? 'yes' : 'no'}>{pair.withinError ? t('jump.sides.within') : t('jump.sides.outside', { diff: num(Math.abs(pair.diff), 1), side: t(`jump.side.${pair.diff > 0 ? 'L' : 'R'}`) })}</p>}
          </div>
        </Panel>
      )}

      {report.feet && (
        <Panel data-testid="jump-feet">
          <PanelHeader title={t('jump.feet.title')} note={t('jump.feet.note')} />
          <ul className="space-y-1 px-4 pb-4 text-[13px]">
            {(['takeoff', 'landing'] as const).map((k) => {
              const d = k === 'takeoff' ? (report.feet as NonNullable<JumpReport['feet']>).takeoffDiffMs : (report.feet as NonNullable<JumpReport['feet']>).landingDiffMs
              const u = (report.feet as NonNullable<JumpReport['feet']>).uMs
              const within = Math.abs(d) <= u
              return (
                <li key={k} data-testid={`jump-feet-${k}`} data-within={within ? 'yes' : 'no'}>
                  {within
                    ? t(`jump.feet.${k}Within`, { u: num(u, 0) })
                    : t(`jump.feet.${k}`, { side: t(`jump.side.${d > 0 ? 'L' : 'R'}`), ms: num(Math.abs(d), 0), u: num(u, 0) })}
                </li>
              )
            })}
          </ul>
        </Panel>
      )}

      {report.kinematics && (
        <Panel data-testid="jump-kinematics">
          <PanelHeader title={t('jump.kin.title')} subtitle={t('jump.kin.side', { side: t(`jump.side.${report.kinematics.nearSide}`) })} note={t('jump.kin.note')} />
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 pb-4 text-[13px]">
            {report.kinematics.depthRel != null && <KinRow label={t('jump.kin.depth')} value={t('jump.kin.depthValue', { pct: num(report.kinematics.depthRel * 100, 0) })} />}
            {report.kinematics.kneeMinDeg != null && <KinRow label={t('jump.kin.knee')} value={`${report.kinematics.kneeMinDeg}°`} />}
            {report.kinematics.hipMinDeg != null && <KinRow label={t('jump.kin.hip')} value={`${report.kinematics.hipMinDeg}°`} />}
            {report.kinematics.landingKneeMinDeg != null && <KinRow label={t('jump.kin.landingKnee')} value={`${report.kinematics.landingKneeMinDeg}°`} />}
          </dl>
        </Panel>
      )}

      <Panel data-testid="jump-reference">
        <PanelHeader title={t('jump.ref.title')} note={t('jump.ref.note')} />
        <div className="space-y-3 px-4 pb-4">
          <label className="block text-[13px]">
            <span className="label-tag">{t('jump.ref.device')}</span>
            <input
              type="text"
              value={device}
              maxLength={60}
              onChange={(e) => setDevice(e.target.value)}
              placeholder={t('jump.ref.devicePlaceholder')}
              className="mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]"
              data-testid="jump-ref-device"
            />
          </label>
          <NumberField label={t('jump.ref.flight')} unit="ms" value={refFlight} onChange={setRefFlight} min={50} max={1500} />
          {flightCheck && <p className="text-[13px]" data-testid="jump-ref-flight" data-in-band={flightCheck.inBand ? 'yes' : 'no'}>{t(flightCheck.inBand ? 'jump.ref.inBand' : 'jump.ref.outBand', { diff: num(flightCheck.diff, 0) })}</p>}
          {first?.contactMs && (
            <>
              <NumberField label={t('jump.ref.contact')} unit="ms" value={refContact} onChange={setRefContact} min={30} max={2000} />
              {contactCheck && <p className="text-[13px]" data-testid="jump-ref-contact" data-in-band={contactCheck.inBand ? 'yes' : 'no'}>{t(contactCheck.inBand ? 'jump.ref.inBand' : 'jump.ref.outBand', { diff: num(contactCheck.diff, 0) })}</p>}
            </>
          )}
          <Button variant="outline" onClick={download} data-testid="jump-protocol"><Download size={16} aria-hidden />{t('jump.ref.download')}</Button>
          <p className="text-[12px] text-ink-muted">{t('jump.ref.downloadNote')}</p>
        </div>
      </Panel>
    </div>
  )
}

const short = (v: JumpValue | null, d: number, num: (v: number, d: number) => string) => (!v ? '–' : v.shown ? `${num(v.value, d)} ±${num((v.hi - v.lo) / 2, d)}` : '–')

function ValueBox({ label, value, sub, testId, omitted }: { label: string; value: string; sub: string; testId?: string; omitted?: string }) {
  return (
    <div className="panel min-w-0 px-3.5 py-3" data-testid={testId} data-omitted={omitted}>
      <span className="block font-display text-[24px] leading-none font-semibold tabular-nums text-ink">{value}</span>
      <span className="mt-1 block text-[12px] text-ink-secondary">{label}</span>
      {sub && <span className="mt-0.5 block text-[12px] text-ink-muted tabular-nums">{sub}</span>}
    </div>
  )
}

function KinRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </>
  )
}
