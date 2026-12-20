import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronLeft } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { requiredPoints } from '@/domain/repCounter'
import { EVAL_METHODS, STANDARD_METHOD, type EvalMethod } from '@/domain/motionPipeline'
import type { MotionSetSummaryV1 } from '@/domain/motionRecord'
import { downloadFile } from '@/lib/export/csv'
import { readDeviceInfo, type DeviceInfo } from '@/lib/camera/device'
import { benchEntries, buildExport, countError, exportFileName, protocolToCsv, runDevice, runLink, runsToCsv, totals, type DeviceCheckRun, type LightCondition } from '@/lib/camera/deviceCheck'
import { addEnergy, addRun, addStill, clearEnergy, clearProtocol, clearRuns, clearStills, loadEnergy, loadProtocol, loadRuns, loadStills, removeRun, saveProtocol } from '@/lib/camera/deviceCheckStore'
import { energyCapabilities, energyProbe, heapMb, startEnergyRecorder, type EnergyRecorder, type EnergySession } from '@/lib/camera/energy'
import { addCycle, linkRun, newProtocol, nextOpenStep, setBench, setEnergyProbe, stepDef, type DeviceProtocol, type ProtocolStepId } from '@/domain/deviceProtocol'
import { loadCameraSettings } from '@/lib/camera/settings'
import type { StillRun } from '@/lib/camera/deviceCheck'
import { createTelemetry, type CameraTelemetry } from '@/lib/camera/telemetry'
import { useLocale } from '@/features/shared/useLocale'
import { CameraExerciseList, useCountableExercises, type CountableExercise } from '@/features/workout/CameraExerciseList'
import { DevicePanelBody, MetricLine, RunDetails } from './DeviceCheckParts'
import { CameraBenchmarkPanel, StillCheckPanel } from './MeasurePanels'
import { EnergyPanel } from './EnergyParts'
import { GuidedProtocol } from './GuidedProtocol'

// Die Kameraerkennung (MediaPipe) wird erst geladen, wenn ein Durchgang startet.
const CameraCounter = lazy(() => import('@/features/workout/CameraCounter'))

/**
 * Echtgeräte-Prüfmodus (R12.17) — nur für Entwicklung und Abnahme.
 *
 * Erreichbar über einen unauffälligen Verweis ganz unten im Profil und über
 * die Route `/profil/pruefmodus`; nicht in der Navigation.
 *
 * Ablauf eines Durchgangs: Übung wählen → vorgegebene Wiederholungen und
 * Bedingungen eintragen → Kamera zählt mit (derselbe Zähler wie im Training,
 * mit Telemetrie) → «Satz fertig» → tatsächlich gemachte Zahl bestätigen oder
 * korrigieren → technische Messdaten ansehen. Mehrere Durchgänge sammeln und
 * gemeinsam als JSON und CSV exportieren (Format: docs/r12/echtgeraete-pruefmodus.md).
 *
 * DATENSCHUTZ: nichts wird von selbst übertragen, kein Video gespeichert.
 * Durchgänge liegen nur auf diesem Gerät (eigener Schlüssel, nicht im
 * Datenbestand, nicht im Abgleich). Rohdaten (Körperpunkte je Bild) nur auf
 * ausdrücklichen Wunsch, begrenzt auf 60 s, nur im Arbeitsspeicher.
 */

type Step =
  | { kind: 'idle' }
  | { kind: 'pick' }
  | { kind: 'prepare'; ex: CountableExercise }
  | { kind: 'running'; ex: CountableExercise; tel: CameraTelemetry; energy: EnergyRecorder | null; startedAt: string }
  | { kind: 'confirm'; run: DeviceCheckRun }
  /** Geführter Ablauf, Schritt 12: Kamera öffnen und wieder schließen (ein Zyklus). */
  | { kind: 'cycle'; stepId: ProtocolStepId; ex: CountableExercise; tel: CameraTelemetry }

/** Rohdatenmitschnitt: höchstens 60 s bei 30 Bildern/s. */
const RAW_MAX_FRAMES = 1800

const newId = () => `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
const newProtocolId = () => `ablauf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
const trainingPlanFlag = () => String(import.meta.env?.VITE_TRAINING_PLAN ?? 'off')

export function DeviceCheckScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const [device, setDevice] = useState<DeviceInfo | null>(null)
  const [runs, setRuns] = useState<DeviceCheckRun[]>(() => loadRuns())
  const [stills, setStills] = useState<StillRun[]>(() => loadStills())
  const [sessions, setSessions] = useState<EnergySession[]>(() => loadEnergy())
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  // R12.19a: Hauptverfahren des Durchgangs (angezeigte Zahl); gezählt wird im Prüfmodus immer mit allen dreien.
  const [method, setMethod] = useState<EvalMethod>(STANDARD_METHOD)
  const [guide, setGuide] = useState<'android' | 'ios'>('android')
  const [target, setTarget] = useState<number | null>(10)
  const [light, setLight] = useState<LightCondition>('normal')
  const [distance, setDistance] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [raw, setRaw] = useState(false)
  // Akku und Wärme mitschreiben (R12.16 Teil 2): nur, was der Browser anbietet.
  const [energyOn, setEnergyOn] = useState(true)
  const [actual, setActual] = useState<number | null>(null)
  const [storeFailed, setStoreFailed] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const finished = useRef(false)
  // Geführter Ablauf (R12.19d): Protokoll, gewählter Schritt, und für welchen Schritt der laufende Durchgang ist.
  const countable = useCountableExercises()
  const [protocol, setProtocol] = useState<DeviceProtocol>(() => loadProtocol() ?? newProtocol(newProtocolId(), new Date().toISOString()))
  const [guidedStep, setGuidedStep] = useState<ProtocolStepId>(() => nextOpenStep(protocol))
  const [energyBusy, setEnergyBusy] = useState(false)
  const guidedFor = useRef<ProtocolStepId | null>(null)
  const updateProtocol = (fn: (p: DeviceProtocol) => DeviceProtocol) =>
    setProtocol((prev) => {
      const next = fn(prev)
      if (!saveProtocol(next)) setStoreFailed(true)
      return next
    })

  useEffect(() => {
    let alive = true
    readDeviceInfo()
      .then((d) => {
        if (!alive) return
        setDevice(d)
        if (d.platform === 'ios' || d.platform === 'ipados') setGuide('ios')
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const sum = useMemo(() => totals(runs), [runs])
  const hasRaw = runs.some((r) => r.raw) || stills.some((r) => r.raw)
  const nothing = runs.length === 0 && stills.length === 0 && sessions.length === 0

  // Durchgang verlassen ohne Ergebnis (Bildschirm zu): Akku-Mitschnitt abmelden.
  useEffect(() => {
    if (step.kind !== 'running') return
    const rec = step.energy
    return () => rec?.cancel()
  }, [step])

  const save = (run: DeviceCheckRun) => {
    const res = addRun(run)
    setRuns(res.runs)
    setStoreFailed(!res.ok)
    const forStep = guidedFor.current
    guidedFor.current = null
    if (forStep) updateProtocol((p) => linkRun(p, forStep, runLink(run), new Date().toISOString()))
  }

  const startGuidedRun = (id: ProtocolStepId, ex: CountableExercise, stepTarget: number | null) => {
    guidedFor.current = id
    if (stepTarget != null) setTarget(stepTarget)
    setStep({ kind: 'prepare', ex })
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 })
  }

  const startCycle = (id: ProtocolStepId, ex: CountableExercise) => {
    guidedFor.current = null
    setStep({ kind: 'cycle', stepId: id, ex, tel: createTelemetry({ points: requiredPoints(ex.rule), raw: null }) })
  }

  const endCycle = (id: ProtocolStepId, tel: CameraTelemetry) => {
    const summary = tel.summary()
    const pipe = tel.pipeline()
    const lastError = summary.errors.at(-1)
    updateProtocol((p) =>
      addCycle(p, id, { at: new Date().toISOString(), cameraLive: pipe.track != null, modelLoaded: pipe.pose != null, stage: summary.lastStage, loadMs: pipe.pose?.loadMs ?? null, heapMb: heapMb(), error: lastError ? `${lastError.code}: ${lastError.message}` : null }, new Date().toISOString()),
    )
    setStep({ kind: 'idle' })
  }

  /** Schritt 14: Angebot des Browsers prüfen; letzte Messung (freie Messung oder Durchgang) übernehmen. */
  const checkEnergy = async (id: ProtocolStepId) => {
    setEnergyBusy(true)
    try {
      const caps = await energyCapabilities()
      const lastSession = sessions.at(-1) ?? null
      const lastRun = [...runs].reverse().find((r) => r.energy) ?? null
      const sessionNewer = lastSession && (!lastRun || lastSession.endedAt >= lastRun.startedAt)
      const source = sessionNewer && lastSession ? { kind: 'session' as const, id: lastSession.id, record: lastSession.record } : lastRun?.energy ? { kind: 'run' as const, id: lastRun.id, record: lastRun.energy } : null
      updateProtocol((p) => setEnergyProbe(p, id, energyProbe(caps, source, new Date().toISOString()), new Date().toISOString()))
    } finally {
      setEnergyBusy(false)
    }
  }

  const makeRun = (ex: CountableExercise, tel: CameraTelemetry, energy: EnergyRecorder | null, startedAt: string, status: 'completed' | 'aborted', shown: number | null, motion: MotionSetSummaryV1 | null = null): DeviceCheckRun => {
    const summary = tel.summary()
    const pipe = tel.pipeline()
    return {
      id: newId(),
      startedAt,
      origin: 'real',
      appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '',
      build: { trainingPlan: trainingPlanFlag() },
      exercise: { ruleId: ex.rule.id, exerciseId: ex.id, name: ex.name, view: ex.rule.view },
      protocol: { targetReps: target, light, distanceM: distance, note: note.trim().slice(0, 500) },
      reference: { method: 'manual', reps: null },
      result: { status, abortStage: status === 'aborted' ? summary.lastStage : null, autoReps: summary.autoReps, shownReps: shown, countError: null },
      device: runDevice(device),
      camera: pipe.track,
      pipeline: { pose: pipe.pose, loop: pipe.loop, timeBase: pipe.timeBase, worker: pipe.worker, throttled: pipe.throttled },
      telemetry: summary,
      raw: tel.raw(),
      energy: energy ? energy.stop() : null,
      features: motion?.feat?.length ? motion.feat : null,
    }
  }

  const open = (ex: CountableExercise) => {
    finished.current = false
    const tel = createTelemetry({ points: requiredPoints(ex.rule), raw: raw ? { maxFrames: RAW_MAX_FRAMES } : null })
    setStep({ kind: 'running', ex, tel, energy: energyOn ? startEnergyRecorder() : null, startedAt: new Date().toISOString() })
  }

  const exportJson = (kind: 'pruefmodus' | 'pruefablauf' = 'pruefmodus') => {
    const stamp = new Date().toISOString()
    downloadFile(exportFileName(stamp, 'json', kind), JSON.stringify(buildExport(runs, device, stamp, __APP_VERSION__, { camera: loadCameraSettings(), stills, energy: sessions, protocol })), 'application/json')
  }
  const exportProtocolCsv = () => downloadFile(exportFileName(new Date().toISOString(), 'csv', 'pruefablauf'), protocolToCsv(protocol), 'text/csv')
  const exportCsv = () => downloadFile(exportFileName(new Date().toISOString(), 'csv'), runsToCsv(runs), 'text/csv')
  const share = async () => {
    const stamp = new Date().toISOString()
    const files = [
      new File([JSON.stringify(buildExport(runs, device, stamp, __APP_VERSION__, { camera: loadCameraSettings(), stills, energy: sessions, protocol }))], exportFileName(stamp, 'json'), { type: 'application/json' }),
      new File([runsToCsv(runs)], exportFileName(stamp, 'csv'), { type: 'text/csv' }),
      new File([protocolToCsv(protocol)], exportFileName(stamp, 'csv', 'pruefablauf'), { type: 'text/csv' }),
    ]
    try {
      await navigator.share({ files, title: t('deviceCheck.title') })
    } catch {
      // Abgebrochen oder nicht möglich: Herunterladen bleibt.
    }
  }

  if (step.kind === 'cycle') {
    const { ex, tel, stepId } = step
    return (
      <Suspense fallback={null}>
        <CameraCounter rule={ex.rule} name={ex.name} target={null} telemetry={tel} onSet={() => endCycle(stepId, tel)} onClose={() => endCycle(stepId, tel)} />
      </Suspense>
    )
  }

  if (step.kind === 'running') {
    const { ex, tel, energy, startedAt } = step
    return (
      <Suspense fallback={null}>
        <CameraCounter
          rule={ex.rule}
          name={ex.name}
          target={target}
          telemetry={tel}
          method={method}
          onSet={(shown, motion) => {
            finished.current = true
            const run = makeRun(ex, tel, energy, startedAt, 'completed', shown, motion)
            setActual(target ?? run.result.autoReps)
            setStep({ kind: 'confirm', run })
          }}
          onClose={() => {
            if (finished.current) return
            // Ohne «Satz fertig» geschlossen: als abgebrochener Durchgang festhalten.
            save(makeRun(ex, tel, energy, startedAt, 'aborted', null))
            setStep({ kind: 'idle' })
          }}
        />
      </Suspense>
    )
  }

  return (
    <div data-testid="devicecheck" className="pb-10">
      <Link to="/profil" className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><ChevronLeft size={16} aria-hidden />{t('deviceCheck.back')}</Link>
      <h1 className="font-display text-[34px] leading-none font-semibold">{t('deviceCheck.title')}</h1>
      <p className="mt-1 text-[14px] text-ink-secondary">{t('deviceCheck.intro')}</p>
      <p className="mt-2 text-[13px] text-ink-secondary" data-testid="devicecheck-privacy">{t('deviceCheck.privacy')}</p>

      <div className="mt-4 grid gap-3">
        {step.kind === 'confirm' && (
          <Panel data-testid="devicecheck-confirm">
            <PanelHeader title={t('deviceCheck.confirm.title')} subtitle={step.run.exercise.name} />
            <div className="px-4 pb-4">
              <p className="text-[15px]" data-testid="devicecheck-detected">{t('deviceCheck.confirm.detected', { count: step.run.result.autoReps ?? 0 })}</p>
              {step.run.result.shownReps != null && step.run.result.shownReps !== step.run.result.autoReps && (
                <p className="mt-1 text-[13px] text-ink-secondary">{t('deviceCheck.confirm.adjusted', { count: step.run.result.shownReps })}</p>
              )}
              {step.run.telemetry.evaluation && (
                <>
                  <p className="mt-1 text-[13px] text-ink-secondary tabular-nums" data-testid="devicecheck-methods">{t('deviceCheck.confirm.methods', { d2: step.run.telemetry.evaluation.methods['2d'] ?? '–', raeumlich: step.run.telemetry.evaluation.methods.raeumlich ?? '–', adaptiv: step.run.telemetry.evaluation.methods.adaptiv ?? '–' })}</p>
                  <p className="mt-1 text-[13px] text-ink-secondary" data-testid="devicecheck-perspective">{t('deviceCheck.confirm.perspective', { stage: step.run.telemetry.evaluation.stage ? t(`workout.camera.stage.${step.run.telemetry.evaluation.stage}`) : '–', changes: step.run.telemetry.evaluation.viewChanges })}</p>
                </>
              )}
              <NumberField className="mt-3" label={t('deviceCheck.confirm.actual')} value={actual} onChange={setActual} min={0} max={500} step={1} />
              {actual != null && step.run.result.autoReps != null && (
                <MetricLine label={t('deviceCheck.metric.countError')} value={(() => {
                  const e = step.run.result.autoReps - actual
                  return e === 0 ? '±0' : e > 0 ? `+${e}` : `−${-e}`
                })()} testId="devicecheck-confirm-error" />
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="primary" data-testid="devicecheck-save" disabled={actual == null} onClick={() => {
                  const run = step.run
                  save({ ...run, reference: { method: 'manual', reps: actual }, result: { ...run.result, countError: countError(run.result.autoReps, actual) } })
                  setStep({ kind: 'idle' })
                }}>{t('deviceCheck.confirm.save')}</Button>
                <Button data-testid="devicecheck-discard" onClick={() => {
                  guidedFor.current = null
                  setStep({ kind: 'idle' })
                }}>{t('deviceCheck.confirm.discard')}</Button>
              </div>
            </div>
          </Panel>
        )}

        {(step.kind === 'idle' || step.kind === 'pick' || step.kind === 'prepare') && (
          <Panel data-testid="devicecheck-new">
            <PanelHeader title={t('deviceCheck.run.title')} />
            <div className="px-4 pb-4">
              {step.kind === 'idle' && (
                <Button variant="primary" data-testid="devicecheck-start" onClick={() => setStep({ kind: 'pick' })}>{t('deviceCheck.run.start')}</Button>
              )}
              {step.kind === 'pick' && (
                <>
                  <p className="text-[14px] text-ink-secondary">{t('deviceCheck.run.pick')}</p>
                  <CameraExerciseList onPick={(ex) => setStep({ kind: 'prepare', ex })} limit={60} />
                  <Button className="mt-3" onClick={() => {
                    guidedFor.current = null
                    setStep({ kind: 'idle' })
                  }}>{t('deviceCheck.run.cancel')}</Button>
                </>
              )}
              {step.kind === 'prepare' && (
                <div data-testid="devicecheck-prepare">
                  {guidedFor.current && (
                    <p className="mb-1 text-[13px] text-accent-text" data-testid="devicecheck-prepare-guided">
                      {t('deviceCheck.guided.forStep', { no: stepDef(guidedFor.current).no, title: t(`deviceCheck.guided.step.${guidedFor.current}.title`) })}
                    </p>
                  )}
                  <p className="text-[16px] font-semibold">{step.ex.name}</p>
                  <p className="text-[13px] text-ink-secondary">{step.ex.rule.view === 'any' ? t(`workout.camera.pattern.${step.ex.rule.id.slice('pattern_'.length)}`) : t(`workout.camera.viewLabel.${step.ex.rule.view}`)}</p>
                  <NumberField className="mt-3" label={t('deviceCheck.run.target')} value={target} onChange={setTarget} min={1} max={200} step={1} />
                  <p className="label-tag mt-3">{t('deviceCheck.run.light')}</p>
                  <SegmentedControl
                    className="mt-1.5"
                    label={t('deviceCheck.run.light')}
                    value={light}
                    onChange={setLight}
                    options={(['normal', 'dim', 'backlight'] as const).map((v) => ({ value: v, label: t(`deviceCheck.light.${v}`) }))}
                  />
                  <p className="label-tag mt-3">{t('deviceCheck.method.title')}</p>
                  <SegmentedControl
                    className="mt-1.5"
                    label={t('deviceCheck.method.title')}
                    value={method}
                    onChange={setMethod}
                    options={EVAL_METHODS.map((m) => ({ value: m, label: t(`deviceCheck.method.${m}`) }))}
                  />
                  <p className="mt-1 text-[12.5px] text-ink-secondary" data-testid="devicecheck-method-hint">{t('deviceCheck.method.hint')}</p>
                  <NumberField className="mt-3" label={t('deviceCheck.run.distance')} unit="m" value={distance} onChange={setDistance} min={0.5} max={15} step={0.5} />
                  <label className="mt-3 block text-[13px]">
                    <span className="label-tag">{t('deviceCheck.run.note')}</span>
                    <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} data-testid="devicecheck-note" className="mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]" />
                  </label>
                  <label className="mt-3 flex min-h-11 items-start gap-3 text-[14px]">
                    <input type="checkbox" checked={raw} onChange={(e) => setRaw(e.target.checked)} data-testid="devicecheck-raw" className="mt-1 size-5 shrink-0 accent-[var(--accent)]" />
                    <span>
                      <span className="block">{t('deviceCheck.run.raw')}</span>
                      <span className="mt-0.5 block text-[12.5px] text-ink-secondary">{t('deviceCheck.run.rawHint')}</span>
                    </span>
                  </label>
                  <label className="mt-3 flex min-h-11 items-start gap-3 text-[14px]">
                    <input type="checkbox" checked={energyOn} onChange={(e) => setEnergyOn(e.target.checked)} data-testid="devicecheck-energy-record" className="mt-1 size-5 shrink-0 accent-[var(--accent)]" />
                    <span>
                      <span className="block">{t('deviceCheck.energy.record')}</span>
                      <span className="mt-0.5 block text-[12.5px] text-ink-secondary">{t('deviceCheck.energy.recordHint')}</span>
                    </span>
                  </label>
                  <p className="mt-3 text-[13px] text-ink-secondary">{t('deviceCheck.run.noAdjust')}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="primary" data-testid="devicecheck-go" disabled={target == null} onClick={() => open(step.ex)}>{t('deviceCheck.run.go')}</Button>
                    <Button onClick={() => setStep({ kind: 'pick' })}>{t('deviceCheck.run.change')}</Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        )}

        <GuidedProtocol
          protocol={protocol}
          selected={guidedStep}
          onSelect={setGuidedStep}
          locale={locale}
          countable={countable}
          onChange={updateProtocol}
          onStartRun={startGuidedRun}
          onStartCycle={startCycle}
          onCheckEnergy={(id) => void checkEnergy(id)}
          energyBusy={energyBusy}
          onExportJson={() => exportJson('pruefablauf')}
          onExportCsv={exportProtocolCsv}
          onReset={() => {
            clearProtocol()
            const fresh = newProtocol(newProtocolId(), new Date().toISOString())
            setProtocol(fresh)
            setGuidedStep(nextOpenStep(fresh))
          }}
        />

        <Panel data-testid="devicecheck-runs">
          <PanelHeader title={t('deviceCheck.runs.title')} subtitle={runs.length === 0 ? t('deviceCheck.runs.empty') : t('deviceCheck.runs.summary', { runs: sum.runs, exact: sum.exact, withRef: sum.withReference, aborted: sum.aborted })} />
          {runs.length > 0 && (
            <div className="px-4 pb-4">
              {sum.withReference > 0 && (
                <div className="pb-2">
                  <MetricLine label={t('deviceCheck.runs.repsTotal')} value={t('deviceCheck.runs.repsTotalValue', { reference: sum.referenceReps, detected: sum.detectedReps })} testId="devicecheck-totals" />
                  <MetricLine label={t('deviceCheck.runs.overUnder')} value={t('deviceCheck.runs.overUnderValue', { over: sum.overCounted, under: sum.underCounted })} />
                </div>
              )}
              <div className="divide-y divide-line">
                {[...runs].reverse().map((r) => (
                  <RunDetails key={r.id} run={r} locale={locale} onDelete={() => setRuns(removeRun(r.id))} />
                ))}
              </div>
            </div>
          )}
        </Panel>

        <Panel data-testid="devicecheck-export">
          <PanelHeader title={t('deviceCheck.export.title')} subtitle={t('deviceCheck.export.hint')} />
          <div className="px-4 pb-4">
            {storeFailed && <p className="mb-2 text-[13px] text-[var(--warning)]" data-testid="devicecheck-store-failed">{t('deviceCheck.export.failed')}</p>}
            {hasRaw && <p className="mb-2 text-[13px] text-[var(--warning)]">{t('deviceCheck.export.rawWarn')}</p>}
            <div className="flex flex-wrap gap-2">
              <Button data-testid="devicecheck-export-json" disabled={nothing} onClick={() => exportJson()}>{t('deviceCheck.export.json')}</Button>
              <Button data-testid="devicecheck-export-csv" disabled={runs.length === 0} onClick={exportCsv}>{t('deviceCheck.export.csv')}</Button>
              {device?.features.shareFiles && <Button data-testid="devicecheck-share" disabled={nothing} onClick={share}>{t('deviceCheck.export.share')}</Button>}
            </div>
            {!nothing && (
              <div className="mt-3">
                {confirmClear ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px]">{t('deviceCheck.runs.clearConfirm')}</span>
                    <Button size="sm" data-testid="devicecheck-clear-yes" onClick={() => {
                      clearRuns()
                      clearStills()
                      clearEnergy()
                      setRuns([])
                      setStills([])
                      setSessions([])
                      setConfirmClear(false)
                    }}>{t('deviceCheck.runs.clearYes')}</Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>{t('deviceCheck.run.cancel')}</Button>
                  </div>
                ) : (
                  <Button size="sm" variant="ghost" data-testid="devicecheck-clear" onClick={() => setConfirmClear(true)}>{t('deviceCheck.runs.clear')}</Button>
                )}
              </div>
            )}
          </div>
        </Panel>

        <CameraBenchmarkPanel locale={locale} onMeasured={(run) => updateProtocol((p) => setBench(p, 'model_compare', benchEntries(run.results), new Date().toISOString()))} />

        <EnergyPanel
          locale={locale}
          sessions={sessions}
          onAdd={(s) => {
            const res = addEnergy(s)
            setSessions(res.sessions)
            if (!res.ok) setStoreFailed(true)
          }}
        />

        <StillCheckPanel
          locale={locale}
          device={device}
          stills={stills}
          onAdd={(run) => {
            const res = addStill(run)
            setStills(res.stills)
            if (!res.ok) setStoreFailed(true)
          }}
        />

        <Panel data-testid="devicecheck-guide">
          <PanelHeader title={t('deviceCheck.guide.title')} />
          <div className="px-4 pb-4">
            <SegmentedControl label={t('deviceCheck.guide.title')} value={guide} onChange={setGuide} options={[{ value: 'android', label: t('deviceCheck.guide.android') }, { value: 'ios', label: t('deviceCheck.guide.ios') }]} />
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px] leading-snug" data-testid="devicecheck-steps">
              <li>{t(`deviceCheck.guide.open.${guide}`)}</li>
              <li>{t('deviceCheck.guide.place')}</li>
              <li>{t('deviceCheck.guide.choose')}</li>
              <li>{t(`deviceCheck.guide.permission.${guide}`)}</li>
              <li>{t('deviceCheck.guide.run')}</li>
              <li>{t('deviceCheck.guide.confirm')}</li>
              <li>{t(`deviceCheck.guide.export.${guide}`)}</li>
            </ol>
          </div>
        </Panel>

        <Panel data-testid="devicecheck-device-panel">
          <PanelHeader title={t('deviceCheck.device.title')} />
          <div className="px-4 pb-4">
            <DevicePanelBody info={device} locale={locale} />
          </div>
        </Panel>
      </div>
      <p className="mt-3 text-[12px] text-ink-muted">{t('deviceCheck.version', { version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '', plan: trainingPlanFlag() })}</p>
    </div>
  )
}

export default DeviceCheckScreen
