import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import { useLocale } from '@/features/shared/useLocale'
import { Button } from '@/components/ui/Button'
import { Disclosure, Row, RowGroup, Stat } from '@/components/ui/Row'
import { NumberField } from '@/components/ui/NumberField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { formatNumber } from '@/lib/format'
import type { VideoPoses } from '@/lib/videoPose'
import type { GaitAnalysis, GaitErrorBand, GaitReport } from '@/domain/gait'
import type { FrontalAnalysis } from '@/domain/gaitFrontal'
import { CYCLE_METRICS, type CycleCurveKey, type Kinematics } from '@/domain/gaitKinematics'
import { compareProfiles, METRIC_REQUIREMENTS, shownCurves, type GaitProfile, type ProMetric, type ProUnit, type ProValue } from '@/domain/gaitProfile'
import type { FrontalErrorBand } from '@/domain/gaitSynthetic'
import type { Timebase } from '@/domain/gaitTimebase'
import type { CameraView, ViewInfo } from '@/domain/gaitView'
import type { Mp4Timing } from '@/domain/mp4Timing'
import type { AppLocale } from '@/i18n/locales'
import { MotionSaveButton } from './MotionEntryList'
import { GaitCycleChart } from './GaitCycleChart'

/** Ergebnis einer Auswertung, wie es der Bildschirm hält (nur im Speicher). */
export interface Evaluated {
  source: 'video' | 'synthetic'
  poses: VideoPoses
  meta: Mp4Timing | null
  timebase: Timebase
  detected: ViewInfo
  view: CameraView
  side: { analysis: GaitAnalysis; band: GaitErrorBand; kin: Kinematics | null } | null
  frontal: { analysis: FrontalAnalysis; band: FrontalErrorBand } | null
}

export type RunSetting = 'treadmill' | 'outdoor'

const TITLE: Record<ProMetric, string> = {
  cadence: 'gait.cadence.title',
  stepLength: 'gait.step.title',
  contactTime: 'gait.contact.title',
  flightTime: 'gait.flight.title',
  footStrike: 'gait.strike.title',
  kneeContact: 'gait.kin.kneeContact',
  kneeStanceMax: 'gait.kin.kneeStanceMax',
  kneeSwingMax: 'gait.kin.kneeSwingMax',
  thighForwardMax: 'gait.kin.thighForwardMax',
  thighBackMax: 'gait.kin.thighBackMax',
  trunkMean: 'gait.kin.trunkMean',
  pelvisRangeRel: 'gait.kin.pelvisRangeRel',
  armRange: 'gait.kin.armRange',
  elbowMean: 'gait.kin.elbowMean',
  stepAsym: 'gait.sides.asym',
  stepSd: 'gait.sd.title',
  pelvicObliquity: 'gait.pelvic.title',
}

const DIGITS: Record<ProUnit, number> = { spm: 0, m: 2, ms: 0, deg: 1, pctLeg: 1, pct: 1 }
const SUFFIX: Record<ProUnit, string> = { spm: '/min', m: ' m', ms: ' ms', deg: '°', pctLeg: ' %', pct: ' %' }

const fmt = (v: number, unit: ProUnit, locale: AppLocale) => `${formatNumber(v, locale, DIGITS[unit])}${SUFFIX[unit]}`
const fmtSigned = (v: number, unit: ProUnit, locale: AppLocale) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v), unit, locale)}`
const pm = (v: Extract<ProValue, { shown: true }>, locale: AppLocale) => `${formatNumber(v.value, locale, DIGITS[v.unit])} ± ${fmt(v.band, v.unit, locale)}`

export function GaitResult({ ev, report, profile, previous, speedKmh, onSpeed, setting, onSetting, captureFps, onCaptureFps, onView, onApplyCapture, onAgain, onHow, onSave }: {
  ev: Evaluated
  report: GaitReport
  profile: GaitProfile
  previous: GaitProfile | null
  speedKmh: number | null
  onSpeed: (v: number | null) => void
  setting: RunSetting | null
  onSetting: (s: RunSetting) => void
  captureFps: number | null
  onCaptureFps: (v: number | null) => void
  onView: (v: CameraView) => void
  onApplyCapture: () => void
  onAgain: () => void
  onHow: () => void
  /** null: nicht speicherbar (künstlicher Läufer) */
  onSave: ((report: GaitReport) => void) | null
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const tb = ev.timebase
  const n0 = (v: number) => formatNumber(v, locale, 0)
  const n1 = (v: number) => formatNumber(v, locale, 1)
  const m = profile.metrics
  const omitted = (metric: ProMetric, reason: string) => t(`gait.omit.${reason}`, { fps: n0(profile.fps), min: METRIC_REQUIREMENTS[metric].minFps })
  const valueOf = (metric: ProMetric) => {
    const v = m[metric]
    return v.shown ? pm(v, locale) : '—'
  }
  // Gespeichert gilt für genau diesen Stand; eine neue Geschwindigkeit ergibt einen neuen.
  const [savedFor, setSavedFor] = useState<GaitReport | null>(null)
  const sideView = ev.view === 'side' || ev.view === 'oblique'
  const strike = report.footStrike

  const metricRow = (metric: ProMetric, sub: (v: Extract<ProValue, { shown: true }>) => string, testId?: string) => {
    const v = m[metric]
    return <Row key={metric} testId={testId ?? `gait-row-${metric}`} title={t(TITLE[metric])} sub={v.shown ? sub(v) : omitted(metric, v.reason)} value={valueOf(metric)} />
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2" data-testid="gait-stats">
        <Stat value={m.cadence.shown ? n0(m.cadence.value) : '—'} label={t('gait.cadence.unit')} testId="gait-cadence" />
        <Stat value={n0(profile.fps)} label={t('gait.fpsLabel')} testId="gait-fps" />
      </div>

      {/* Wie in der gespeicherten Liste: das Verfahren ist nicht gegen eine Referenz geprüft. */}
      <p className="-mb-2 flex flex-wrap gap-1.5">
        <span className="rounded-pill bg-[var(--k-tone-note)] px-2 py-0.5 text-[12px] font-semibold text-[var(--k-tone-note-ink)]" data-testid="gait-unvalidated">{t('motionLog.unvalidated')}</span>
        {ev.source === 'synthetic' && (
          <span className="rounded-pill bg-surface-sunken px-2 py-0.5 text-[12px] font-semibold text-ink-secondary" data-testid="gait-synthetic">{t('gait.demo.badge')}</span>
        )}
      </p>

      <RowGroup title={t('gait.view.title')} testId="gait-view">
        <Row title={t('gait.view.detected')} value={t(`gait.view.${ev.detected.view}`)} sub={t(`gait.motion.${ev.detected.motion}`)} />
        <div className="space-y-2 py-3">
          <SegmentedControl<CameraView>
            label={t('gait.view.change')}
            value={ev.view}
            onChange={(v) => v !== ev.view && onView(v)}
            options={(['side', 'front', 'back', 'oblique'] as CameraView[]).map((v) => ({ value: v, label: t(`gait.view.${v}`) }))}
          />
          <p className="text-[12px] text-ink-muted">{t(ev.view === 'oblique' ? 'gait.view.obliqueHint' : 'gait.view.hint')}</p>
        </div>
        <div className="space-y-2 py-3">
          <SegmentedControl<RunSetting | 'none'>
            label={t('gait.setting.label')}
            value={setting ?? 'none'}
            onChange={(v) => v !== 'none' && onSetting(v)}
            options={[
              { value: 'treadmill', label: t('gait.setting.treadmill') },
              { value: 'outdoor', label: t('gait.setting.outdoor') },
            ]}
          />
          <p className="text-[12px] text-ink-muted">{t(setting === 'treadmill' ? 'gait.setting.treadmillHint' : setting === 'outdoor' ? 'gait.setting.outdoorHint' : 'gait.setting.hint')}</p>
        </div>
      </RowGroup>

      <RowGroup title={t('gait.result.title')} testId="gait-result" action={<button type="button" onClick={onHow} className="min-h-11 text-[13px] text-accent-text" data-testid="gait-how-open">{t('gait.how.open')}</button>}>
        {metricRow('cadence', (v) => t('gait.cadence.sub', { band: n1(v.band), n: v.n }), 'gait-row-cadence')}
        {metricRow('contactTime', (v) => t('gait.contact.sub', { n: v.n }), 'gait-row-contact')}
        {metricRow('flightTime', () => t('gait.flight.sub'), 'gait-row-flight')}
        <Row
          testId="gait-row-strike"
          title={t('gait.strike.title')}
          sub={
            strike.shown && m.footStrike.shown
              ? `${strike.cls ? t(`gait.strike.class.${strike.cls}`) : t('gait.strike.between', { a: t(`gait.strike.class.${strike.between?.[0]}`), b: t(`gait.strike.class.${strike.between?.[1]}`) })} · ${t('gait.strike.sub', { step: n0(strike.stepBand), n: strike.n })}`
              : m.footStrike.shown
                ? ''
                : omitted('footStrike', m.footStrike.reason)
          }
          value={valueOf('footStrike')}
        />
        {metricRow('stepLength', () => t('gait.step.sub'), 'gait-row-step')}
      </RowGroup>

      <NumberField label={t(setting === 'treadmill' ? 'gait.speed.labelTreadmill' : 'gait.speed.label')} unit="km/h" value={speedKmh} onChange={onSpeed} min={3} max={40} step={0.1} />

      {sideView ? <KinPanel profile={profile} /> : (
        <RowGroup title={t('gait.kin.title')} testId="gait-kin">
          <Row title={t('gait.kin.frontalNote')} />
        </RowGroup>
      )}

      <RowGroup title={t('gait.sides.title')} testId="gait-sides">
        <Row
          testId="gait-row-stepAsym"
          title={t('gait.sides.asym')}
          value={profile.sides ? t('gait.sides.value', { l: n0(profile.sides.afterMs.L), r: n0(profile.sides.afterMs.R) }) : '—'}
          sub={
            m.stepAsym.shown && profile.sides
              ? `${t('gait.sides.diff', { asym: fmtSigned(profile.sides.asymPct, 'pct', locale), band: fmt(profile.sides.bandPct, 'pct', locale) })} – ${t(profile.sides.beyondError ? 'gait.verdict.beyond' : 'gait.verdict.within')}`
              : m.stepAsym.shown
                ? ''
                : omitted('stepAsym', m.stepAsym.reason)
          }
        />
        <Row
          testId="gait-row-stepSd"
          title={t('gait.sd.title')}
          value={m.stepSd.shown ? (m.stepSd.belowFloor ? t('gait.sd.below', { floor: n0(m.stepSd.band) }) : fmt(m.stepSd.value, 'ms', locale)) : '—'}
          sub={m.stepSd.shown ? t('gait.sd.sub', { n: m.stepSd.n, floor: n0(m.stepSd.band) }) : omitted('stepSd', m.stepSd.reason)}
        />
        {!sideView && metricRow('pelvicObliquity', (v) => t('gait.pelvic.sub', { n: v.n }))}
      </RowGroup>

      {profile.sections.length > 0 && (
        <RowGroup title={t('gait.sections.title')} testId="gait-sections">
          <p className="py-3 text-[12px] text-ink-muted">{t('gait.sections.sub')}</p>
          {profile.sections.map((s) => (
            <Row
              key={s.metric}
              testId={`gait-section-${s.metric}`}
              title={t(TITLE[s.metric])}
              value={`${formatNumber(s.first.mean, locale, DIGITS[s.unit])} → ${fmt(s.second.mean, s.unit, locale)}`}
              sub={`${t('gait.sections.diff', { d: fmtSigned(s.diff, s.unit, locale), thr: fmt(s.threshold, s.unit, locale) })} – ${t(s.beyondError ? 'gait.verdict.beyond' : 'gait.verdict.within')}`}
            />
          ))}
        </RowGroup>
      )}

      {previous && <ComparePanel previous={previous} profile={profile} />}

      {report.warnings.length > 0 && (
        <RowGroup title={t('gait.warn.title')} testId="gait-warnings">
          {report.warnings.map((w) => (
            <Row key={w} title={t(`gait.warn.${w}`)} />
          ))}
        </RowGroup>
      )}

      <RowGroup title={t('gait.video.title')} testId="gait-video">
        <Row testId="gait-time-effective" title={t('gait.time.effective')} value={`${n1(tb.effectiveFps)}`} sub={t('gait.time.effectiveSub', { nominal: n1(tb.nominalFps) })} />
        <Row title={t('gait.video.fps')} value={n1(tb.fileFps)} sub={t(tb.timing === 'frame' ? 'gait.video.timingFrame' : 'gait.video.timingSeek')} />
        <Row
          testId="gait-time-missing"
          title={t('gait.time.missing')}
          value={`${n1(100 * tb.missingShare)} %`}
          sub={t('gait.time.missingSub', { gaps: tb.gaps, missing: tb.missingFrames, noPerson: tb.withoutPerson })}
        />
        <Row title={t('gait.time.intervals')} value={`${n1(100 * tb.jitter)} %`} sub={t(tb.variable ? 'gait.time.variable' : 'gait.time.regular')} />
        {ev.source === 'video' && (
          <Row
            title={t('gait.time.file')}
            value={ev.meta?.video ? t('gait.time.fileValue', { fps: n1(ev.meta.video.fps), frames: ev.meta.video.sampleCount }) : '—'}
            sub={ev.meta?.video ? t(ev.meta.video.variable ? 'gait.time.fileVariable' : 'gait.time.fileRegular') : t('gait.time.fileNone')}
          />
        )}
        <Row
          testId="gait-time-slow"
          title={t('gait.time.slow')}
          value={tb.slowSource === 'none' ? t('gait.time.slowNone') : `×${n1(tb.slowFactor)}`}
          sub={tb.slowSource === 'none' ? t('gait.time.slowNoneSub') : t(`gait.time.slowFrom.${tb.slowSource}`, { capture: n0(tb.captureFps ?? 0) })}
        />
        {ev.source === 'video' && (
          <div className="space-y-2 py-3">
            <NumberField label={t('gait.time.captureLabel')} unit={t('gait.time.fpsUnit')} value={captureFps} onChange={onCaptureFps} min={30} max={1000} step={30} />
            <p className="text-[12px] text-ink-muted">{t('gait.time.captureWhy')}</p>
            <Button variant="outline" size="sm" onClick={onApplyCapture} data-testid="gait-capture-apply">{t('gait.time.apply')}</Button>
          </div>
        )}
        <Row title={t('gait.video.duration')} value={`${n1(tb.durationS)} s`} />
        {ev.side && (
          <>
            <Row title={t('gait.video.contacts')} value={`${ev.side.analysis.steps.length} / ${ev.side.analysis.steps.filter((s) => s.scored).length}`} sub={t('gait.video.contactsSub')} />
            <Row title={t('gait.video.near')} value={t(`gait.video.side.${ev.side.analysis.nearSide}`)} />
            <Disclosure title={t('gait.video.band')} testId="gait-band">
              {Number.isFinite(ev.side.band.noisePx) ? (
                <>
              <p className="text-[13px] leading-relaxed text-ink-secondary">
                {t('gait.video.bandText', { runs: ev.side.band.runs, found: ev.side.band.found, expected: ev.side.band.expected, noise: n1(ev.side.band.noisePx), fps: n0(ev.side.band.frameRate) })}
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">{t('gait.video.bandConditions', { missing: n0(100 * (ev.side.band.conditions?.dropShare ?? 0)), uncertain: n0(100 * (ev.side.band.conditions?.lowVisShare ?? 0)) })}</p>
                </>
              ) : (
                <p className="text-[13px] leading-relaxed text-ink-secondary">{t('gait.video.noBand')}</p>
              )}
            </Disclosure>
          </>
        )}
        {ev.frontal && (
          <Disclosure title={t('gait.video.band')} testId="gait-band">
            <p className="text-[13px] leading-relaxed text-ink-secondary">
              {Number.isFinite(ev.frontal.band.noisePx)
                ? t('gait.video.bandFrontal', { runs: ev.frontal.band.runs, found: ev.frontal.band.found, noise: n1(ev.frontal.band.noisePx), fps: n0(ev.frontal.band.frameRate) })
                : t('gait.video.noBand')}
            </p>
          </Disclosure>
        )}
      </RowGroup>

      {onSave && (
        <MotionSaveButton
          saved={savedFor === report}
          testId="gait-save"
          onSave={() => {
            onSave(report)
            setSavedFor(report)
          }}
        />
      )}
      {onSave && <p className="-mt-3 text-[12px] text-ink-muted">{t('gait.saveScope')}</p>}

      <Button variant="outline" size="md" onClick={onAgain} data-testid="gait-again">
        <RotateCcw size={14} aria-hidden />
        {t('gait.again')}
      </Button>
    </>
  )
}

function KinPanel({ profile }: { profile: GaitProfile }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const curves = shownCurves(profile)
  const [curve, setCurve] = useState<CycleCurveKey>('knee')
  const active = curves.includes(curve) ? curve : curves[0]
  const m = profile.metrics
  const n0 = (v: number) => formatNumber(v, locale, 0)
  const cycles = Math.max(0, ...CYCLE_METRICS.map((k) => (m[k].shown ? m[k].n : 0)))
  return (
    <RowGroup title={t('gait.kin.title')} testId="gait-kin">
      <p className="py-3 text-[12px] text-ink-muted">{cycles > 0 ? t('gait.kin.sub', { n: cycles }) : t('gait.kin.none')}</p>
      {profile.curves && active && (
        <div className="space-y-2 py-3" data-testid="gait-curves">
          <SegmentedControl<CycleCurveKey> label={t('gait.curve.label')} value={active} onChange={setCurve} options={curves.map((k) => ({ value: k, label: t(`gait.curve.${k}`) }))} />
          <GaitCycleChart
            mean={profile.curves[active].mean}
            sd={profile.curves[active].sd}
            n={profile.curves[active].n}
            toeOffPct={profile.toeOffPct}
            name={t(`gait.curve.${active}`)}
            testId="gait-curve-chart"
          />
          <p className="text-[12px] text-ink-muted">{t(`gait.curve.what.${active}`)} {t('gait.curve.legend')}</p>
        </div>
      )}
      {(['thighForwardMax', 'thighBackMax', 'kneeContact', 'kneeStanceMax', 'kneeSwingMax', 'trunkMean', 'pelvisRangeRel', 'armRange', 'elbowMean'] as const).map((k) => {
        const v = m[k]
        return (
          <Row
            key={k}
            testId={`gait-row-${k}`}
            title={t(TITLE[k])}
            value={v.shown ? pm(v, locale) : '—'}
            sub={v.shown ? (k === 'pelvisRangeRel' ? t('gait.kin.pelvisSub') : t(`gait.kin.what.${k}`)) : t(`gait.omit.${v.reason}`, { fps: n0(profile.fps), min: METRIC_REQUIREMENTS[k].minFps })}
          />
        )
      })}
    </RowGroup>
  )
}

function ComparePanel({ previous, profile }: { previous: GaitProfile; profile: GaitProfile }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const rows = compareProfiles(previous, profile)
  return (
    <RowGroup title={t('gait.compare.title')} testId="gait-compare">
      <p className="py-3 text-[12px] text-ink-muted">{t('gait.compare.sub')}</p>
      {rows.length === 0 && <Row title={t('gait.compare.none')} />}
      {rows.map((c) => (
        <Row
          key={c.metric}
          testId={`gait-compare-${c.metric}`}
          title={t(TITLE[c.metric])}
          value={`${formatNumber(c.before, locale, DIGITS[c.unit])} → ${fmt(c.after, c.unit, locale)}`}
          sub={`${t('gait.sections.diff', { d: fmtSigned(c.diff, c.unit, locale), thr: fmt(c.threshold, c.unit, locale) })} – ${t(c.beyondError ? 'gait.verdict.beyond' : 'gait.verdict.within')}`}
        />
      ))}
    </RowGroup>
  )
}
