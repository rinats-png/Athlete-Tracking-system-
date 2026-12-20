import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { AppLocale } from '@/i18n/locales'
import {
  PROTOCOL_STEPS,
  VERDICTS,
  cycleSummary,
  facingsSeen,
  protocolProgress,
  repsSummary,
  setNote,
  setVerdict,
  stepDef,
  type DeviceProtocol,
  type ProtocolStepDef,
  type ProtocolStepId,
  type ProtocolStepResult,
  type Verdict,
} from '@/domain/deviceProtocol'
import type { CountableExercise } from '@/features/workout/CameraExerciseList'
import { MetricLine, useMetricFormat } from './DeviceCheckParts'

/**
 * Geführter Testablauf (R12.19d) für das Pixel 10 Pro XL: vierzehn Schritte
 * mit Anleitung, Ergebnis (bestanden / Mangel / nicht geprüft), Notiz und
 * den Messwerten, die die App selbst erfasst. Nur Anzeige und Eingabe;
 * Kamera, Durchgänge, Leistungstest und Akku laufen über die bestehenden
 * Bausteine des Prüfmodus (DeviceCheckScreen, MeasurePanels, EnergyParts).
 * Fachlogik: `domain/deviceProtocol.ts`.
 */

const VERDICT_TONE: Record<Verdict, string> = {
  passed: 'text-accent-text',
  defect: 'text-[var(--warning)]',
  not_tested: 'text-ink-muted',
}

export interface GuidedProtocolProps {
  protocol: DeviceProtocol
  selected: ProtocolStepId
  onSelect: (id: ProtocolStepId) => void
  locale: AppLocale
  /** Zählbare Übungen (null, solange sie laden). */
  countable: CountableExercise[] | null
  onChange: (fn: (p: DeviceProtocol) => DeviceProtocol) => void
  /** Durchgang für einen Schritt vorbereiten (vorhandener Ablauf «Durchgang starten»). */
  onStartRun: (id: ProtocolStepId, ex: CountableExercise, target: number | null) => void
  /** Ein Zyklus «Kamera öffnen und schließen». */
  onStartCycle: (id: ProtocolStepId, ex: CountableExercise) => void
  /** Schritt 14: Angebot des Browsers prüfen und letzte Messung übernehmen. */
  onCheckEnergy: (id: ProtocolStepId) => void
  energyBusy: boolean
  onExportJson: () => void
  onExportCsv: () => void
  onReset: () => void
}

export function GuidedProtocol(props: GuidedProtocolProps) {
  const { protocol, selected, onSelect, locale, countable, onChange, onStartRun, onStartCycle, onCheckEnergy, energyBusy, onExportJson, onExportCsv, onReset } = props
  const { t } = useTranslation()
  const [confirmReset, setConfirmReset] = useState(false)
  const prog = protocolProgress(protocol)
  const def = stepDef(selected)
  const res = protocol.steps[selected]
  const idx = PROTOCOL_STEPS.findIndex((s) => s.id === selected)
  const ex = def.ruleId && countable ? (countable.find((e) => e.rule.id === def.ruleId) ?? null) : null
  const now = () => new Date().toISOString()

  return (
    <Panel data-testid="guided">
      <PanelHeader title={t('deviceCheck.guided.title')} subtitle={t('deviceCheck.guided.intro', { device: protocol.device })} />
      <div className="px-4 pb-4">
        <p className="text-[13px] text-ink-secondary" data-testid="guided-progress">
          {t('deviceCheck.guided.progress', { touched: prog.touched, total: prog.total, passed: prog.passed, defect: prog.defect })}
        </p>
        <ol className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3" data-testid="guided-steps">
          {PROTOCOL_STEPS.map((s) => {
            const r = protocol.steps[s.id]
            const active = s.id === selected
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onSelect(s.id)}
                  aria-current={active ? 'step' : undefined}
                  data-testid={`guided-step-${s.id}`}
                  data-verdict={r.verdict}
                  className={`flex min-h-11 w-full items-start gap-2 rounded-md border px-2.5 py-1.5 text-left text-[12.5px] leading-snug ${active ? 'border-[var(--accent)] bg-surface' : 'border-line'}`}
                >
                  <span className="tabular-nums text-ink-secondary">{s.no}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="block">{t(`deviceCheck.guided.step.${s.id}.title`)}</span>
                    <span className={`block text-[11.5px] ${VERDICT_TONE[r.verdict]}`}>{r.updatedAt ? t(`deviceCheck.guided.verdict.${r.verdict}`) : t('deviceCheck.guided.open')}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="mt-4 rounded-2xl border border-line p-3" data-testid="guided-detail" data-step={selected}>
          <p className="label-tag">{t('deviceCheck.guided.stepOf', { no: def.no, total: PROTOCOL_STEPS.length })}</p>
          <p className="mt-1 text-[17px] font-semibold" data-testid="guided-title">{t(`deviceCheck.guided.step.${selected}.title`)}</p>
          <p className="mt-1.5 text-[14px] leading-snug" data-testid="guided-how">{t(`deviceCheck.guided.step.${selected}.how`)}</p>

          <div className="mt-3 flex flex-wrap gap-2">
            {(def.kind === 'run' || def.kind === 'reps') && (
              <Button variant="primary" data-testid="guided-action" disabled={!ex} onClick={() => ex && onStartRun(selected, ex, def.target)}>
                {!ex ? t('deviceCheck.guided.loading') : def.kind === 'reps' ? t('deviceCheck.guided.startReps', { n: def.target ?? 0 }) : t('deviceCheck.guided.openCamera')}
              </Button>
            )}
            {def.kind === 'cycles' && (
              <Button variant="primary" data-testid="guided-cycle" disabled={!ex} onClick={() => ex && onStartCycle(selected, ex)}>
                {!ex ? t('deviceCheck.guided.loading') : t('deviceCheck.guided.cycles.open', { n: (res.cycles.at(-1)?.n ?? 0) + 1 })}
              </Button>
            )}
            {def.kind === 'energy' && (
              <Button variant="primary" data-testid="guided-energy-check" disabled={energyBusy} onClick={() => onCheckEnergy(selected)}>
                {t('deviceCheck.guided.energy.check')}
              </Button>
            )}
          </div>
          {def.kind === 'bench' && <p className="mt-1 text-[13px] text-ink-secondary">{t('deviceCheck.guided.bench.hint')}</p>}

          <div className="mt-3" data-testid="guided-auto">
            <p className="label-tag">{t('deviceCheck.guided.auto')}</p>
            <AutoValues def={def} res={res} locale={locale} />
          </div>

          <p className="label-tag mt-4">{t('deviceCheck.guided.verdict.label')}</p>
          <SegmentedControl
            className="mt-1.5"
            label={t('deviceCheck.guided.verdict.label')}
            value={res.verdict}
            onChange={(v) => onChange((p) => setVerdict(p, selected, v, now()))}
            options={VERDICTS.map((v) => ({ value: v, label: t(`deviceCheck.guided.verdict.${v}`) }))}
          />
          <label className="mt-3 block text-[13px]">
            <span className="label-tag">{t('deviceCheck.guided.note')}</span>
            <textarea
              key={selected}
              defaultValue={res.note}
              maxLength={500}
              rows={2}
              data-testid="guided-note"
              onBlur={(e) => e.target.value !== res.note && onChange((p) => setNote(p, selected, e.target.value, now()))}
              className="mt-1.5 block w-full rounded-md border border-line bg-surface px-3 py-2 text-[16px]"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" data-testid="guided-prev" disabled={idx === 0} onClick={() => onSelect(PROTOCOL_STEPS[idx - 1].id)}>{t('deviceCheck.guided.prev')}</Button>
            <Button size="sm" data-testid="guided-next" disabled={idx === PROTOCOL_STEPS.length - 1} onClick={() => onSelect(PROTOCOL_STEPS[idx + 1].id)}>{t('deviceCheck.guided.next')}</Button>
          </div>
        </div>

        <p className="mt-4 text-[13px] text-ink-secondary">{t('deviceCheck.guided.exportHint')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button data-testid="guided-export-json" onClick={onExportJson}>{t('deviceCheck.guided.exportJson')}</Button>
          <Button data-testid="guided-export-csv" onClick={onExportCsv}>{t('deviceCheck.guided.exportCsv')}</Button>
        </div>
        <div className="mt-3">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px]">{t('deviceCheck.guided.resetConfirm')}</span>
              <Button size="sm" data-testid="guided-reset-yes" onClick={() => { onReset(); setConfirmReset(false) }}>{t('deviceCheck.runs.clearYes')}</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>{t('deviceCheck.run.cancel')}</Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" data-testid="guided-reset" onClick={() => setConfirmReset(true)}>{t('deviceCheck.guided.reset')}</Button>
          )}
        </div>
      </div>
    </Panel>
  )
}

/** Automatisch erfasste Werte des Schritts. Fehlendes heißt «nicht verfügbar» oder «noch nichts erfasst» — nie geschätzt. */
function AutoValues({ def, res, locale }: { def: ProtocolStepDef; res: ProtocolStepResult; locale: AppLocale }) {
  const { t } = useTranslation()
  const f = useMetricFormat(locale)
  const na = t('deviceCheck.energy.unavailable')
  const facing = (v: string) => t(`deviceCheck.facing.${v === 'user' || v === 'environment' ? v : 'other'}`)

  if (def.kind === 'run' || def.kind === 'reps') {
    if (res.runs.length === 0) return <p className="py-1.5 text-[14px] text-ink-secondary">{t('deviceCheck.guided.autoNone')}</p>
    const last = res.runs[res.runs.length - 1]
    const reps = repsSummary(res.runs)
    const facings = facingsSeen(res.runs)
    return (
      <div>
        <MetricLine label={t('deviceCheck.guided.runs')} value={String(res.runs.length)} testId="guided-runs" />
        {def.id === 'camera_switch' && <MetricLine label={t('deviceCheck.guided.facings')} value={facings.length ? facings.map(facing).join(' · ') : f.none} testId="guided-facings" />}
        {def.kind === 'reps' && (
          <>
            <MetricLine label={t('deviceCheck.guided.reps')} value={reps.runs ? t('deviceCheck.guided.repsValue', { detected: reps.detectedReps, reference: reps.referenceReps }) : f.none} testId="guided-reps" />
            <MetricLine label={t('deviceCheck.guided.exact')} value={reps.runs ? t('deviceCheck.guided.exactValue', { exact: reps.exact, runs: reps.runs }) : f.none} />
            <MetricLine label={t('deviceCheck.runs.overUnder')} value={reps.runs ? t('deviceCheck.runs.overUnderValue', { over: reps.overCounted, under: reps.underCounted }) : f.none} testId="guided-overunder" />
          </>
        )}
        <MetricLine label={t('deviceCheck.metric.inference')} value={f.fps(last.inferenceFps)} />
        <MetricLine label={t('deviceCheck.metric.pose')} value={f.pct(last.poseShare)} />
        <MetricLine label={t('deviceCheck.guided.losses')} value={last.trackingLosses == null ? f.none : `${last.trackingLosses} · ${f.s(last.lostS)}`} testId="guided-losses" />
        <MetricLine label={t('deviceCheck.metric.model')} value={last.model ? `${last.model} · ${last.delegate ?? ''}` : f.none} />
        {last.status === 'aborted' && <p className="py-1 text-[12.5px] text-ink-secondary">{t('deviceCheck.guided.lastAborted')}</p>}
      </div>
    )
  }

  if (def.kind === 'cycles') {
    if (res.cycles.length === 0) return <p className="py-1.5 text-[14px] text-ink-secondary">{t('deviceCheck.guided.autoNone')}</p>
    const c = cycleSummary(res.cycles, def.minCycles ?? 0)
    const mb = (v: number | null) => (v == null ? na : t('deviceCheck.guided.cycles.mb', { v: f.num(v, 1) }))
    return (
      <div>
        <MetricLine label={t('deviceCheck.guided.cycles.count')} value={t('deviceCheck.guided.cycles.countValue', { count: c.count, min: def.minCycles ?? 0 })} testId="guided-cycles-count" />
        <MetricLine label={t('deviceCheck.guided.cycles.live')} value={t('deviceCheck.guided.cycles.liveValue', { live: c.live, count: c.count })} testId="guided-cycles-live" />
        <MetricLine label={t('deviceCheck.guided.cycles.heap')} value={c.heapFirstMb == null ? na : `${mb(c.heapFirstMb)} / ${mb(c.heapLastMb)} / ${mb(c.heapMaxMb)}`} testId="guided-cycles-heap" />
        {c.reachedMin && <p className="py-1 text-[13px] text-accent-text" data-testid="guided-cycles-reached">{t('deviceCheck.guided.cycles.reached')}</p>}
      </div>
    )
  }

  if (def.kind === 'bench') {
    if (!res.bench) return <p className="py-1.5 text-[14px] text-ink-secondary">{t('deviceCheck.guided.autoNone')}</p>
    return (
      <div data-testid="guided-bench">
        {res.bench.map((b, i) => (
          <MetricLine
            key={`${b.model}-${b.delegate}-${b.resolution}-${i}`}
            label={[b.model, b.delegate, b.resolution ? `${b.resolution}p` : null].filter(Boolean).join(' · ')}
            value={
              b.available
                ? t('deviceCheck.bench.value', { median: f.num(b.procMsMedian, 1), p95: f.num(b.procMsP95, 1), fps: f.num(b.inferenceFps, 0), jitter: '–' })
                : b.error === 'not_in_build'
                  ? t('deviceCheck.guided.bench.notInBuild')
                  : t('deviceCheck.bench.unavailable')
            }
            testId={`guided-bench-${b.model}${b.delegate ? `-${b.delegate}` : ''}`}
          />
        ))}
      </div>
    )
  }

  // Akku und Wärme
  const e = res.energy
  if (!e) return <p className="py-1.5 text-[14px] text-ink-secondary">{t('deviceCheck.guided.autoNone')}</p>
  const avail = (v: 'available' | 'unavailable') => (v === 'available' ? t('deviceCheck.guided.energy.available') : na)
  const pctOrNa = (v: number | null) => (v == null ? na : `${v} %`)
  return (
    <div data-testid="guided-energy">
      <MetricLine label={t('deviceCheck.guided.energy.battery')} value={avail(e.battery)} testId="guided-energy-battery" />
      <MetricLine label={t('deviceCheck.guided.energy.pressure')} value={avail(e.pressure)} testId="guided-energy-pressure" />
      <MetricLine label={t('deviceCheck.guided.energy.memory')} value={avail(e.memory)} testId="guided-energy-memory" />
      <MetricLine label={t('deviceCheck.guided.energy.temperature')} value={na} testId="guided-energy-temperature" />
      {e.source ? (
        <>
          <MetricLine label={t('deviceCheck.energy.duration')} value={f.s(e.durationS)} />
          <MetricLine label={t('deviceCheck.energy.battery')} value={e.battery === 'available' || e.batteryStartPct != null ? `${pctOrNa(e.batteryStartPct)} → ${pctOrNa(e.batteryEndPct)}` : na} testId="guided-energy-level" />
          <MetricLine
            label={t('deviceCheck.energy.pressure')}
            value={e.pressureStates == null ? na : t('deviceCheck.guided.energy.pressureValue', { n: e.pressureStates, max: e.pressureMax ? t(`deviceCheck.energy.state.${e.pressureMax}`) : f.none })}
          />
        </>
      ) : (
        <p className="py-1 text-[13px] text-ink-secondary" data-testid="guided-energy-nosource">{t('deviceCheck.guided.energy.none')}</p>
      )}
      <p className="py-1 text-[12.5px] text-ink-secondary">{t('deviceCheck.guided.energy.noTemp')}</p>
    </div>
  )
}
