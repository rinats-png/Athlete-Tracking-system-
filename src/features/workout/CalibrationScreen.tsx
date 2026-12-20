import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, X } from 'lucide-react'
import { BLOCKING_ISSUES, calibrate, CALIBRATION_WINDOW_S, calibrationIssues, pushCalibrationFrame, startCalibration, summarizeCalibration, type CalibrationIssue, type CalibrationRecordV1 } from '@/domain/biomech'
import type { Landmark } from '@/domain/repCounter'
import { fallBackToCpu, GL_LOST, loadPoseDetector, type PoseDetector } from '@/lib/pose'
import { shouldFallBackToCpu } from '@/lib/camera/adaptive'
import { useWakeLock } from '@/lib/useWakeLock'
import { formatNumber } from '@/lib/format'
import { useLocale } from '@/features/shared/useLocale'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useCalibrations } from './useCalibrations'

/**
 * Kalibrierung der Kamera (R12.7) — freiwillig, überspringbar, wiederholbar.
 *
 * Ablauf: Ansicht wählen (seitlich / von vorn) → Kamera → einige Sekunden
 * ruhig stehen, die Qualitätsprüfung läuft live und nennt das Problem →
 * Ergebnis mit Qualität → speichern oder verwerfen. Gerechnet wird in
 * `domain/biomech/calibration.ts`; hier nur Kamera, Anzeige und Ablage.
 *
 * Keine Idealwinkel: erfasst wird die EIGENE Ausgangsstellung und die eigenen
 * Proportionen im Bild (docs/r12/kalibrierung.md). Kein Bild und keine
 * Punktfolge wird gespeichert; der Puffer (8 s) lebt nur im Speicher dieses
 * Bildschirms. Abgelegt wird nur der Datensatz `CalibrationRecordV1`, dauerhaft
 * über die Ablage aus R12.9 (`useCalibrations`, Schema 49).
 *
 * Zeitbasis (R12.R): neue Kamerabilder über `requestVideoFrameCallback`
 * (Aufnahmezeitpunkt, wo der Browser ihn nennt, sonst Zeitpunkt des Rückrufs —
 * je Lauf eine Quelle), sonst jede Bildwiederholung (`requestAnimationFrame`),
 * wie beim Kamerazähler. So wird jedes Kamerabild genau einmal erkannt. Beim
 * Verlassen werden Rückruf und Bildwiederholung abgemeldet.
 *
 * Referenzwiederholungen (eigener Umfang, Tempo) kann die Domäne schon
 * (`calibrate(summary, { rule, reps })`); angeboten werden sie hier noch
 * nicht — sie gehören an das Ende eines Kamerasatzes (Vorschlag im Bericht).
 */

type Stage = 'intro' | 'loading' | 'denied' | 'unsupported' | 'stand' | 'done'
type View = 'side' | 'front'

/** Reihenfolge der Hinweise: das Wichtigste zuerst, immer nur einer. */
const ISSUE_ORDER: CalibrationIssue[] = ['lowVisibility', 'tooClose', 'tooFar', 'wrongView', 'notStill', 'fewFrames']

export function CalibrationScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const navigate = useNavigate()
  const { latest: saved, save: saveRecord, clear } = useCalibrations()
  const [view, setView] = useState<View>('side')
  const [stage, setStage] = useState<Stage>('intro')
  const [issue, setIssue] = useState<CalibrationIssue | 'noBody' | null>('noBody')
  const [progress, setProgress] = useState(0)
  const [record, setRecord] = useState<CalibrationRecordV1 | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  useWakeLock(stage === 'stand')

  useEffect(() => {
    if (stage !== 'loading' && stage !== 'stand') return
    let stream: MediaStream | null = null
    let detector: PoseDetector | null = null
    let raf = 0
    let vfc = 0
    let stopped = false
    let frameTime: 'capture' | 'callback' | null = null
    let lastTime = -Infinity
    let goodSince: number | null = null
    let errorsInRow = 0
    let switchingToCpu = false
    let state = startCalibration()

    type FrameVideo = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: { captureTime?: number }) => void) => number
      cancelVideoFrameCallback?: (handle: number) => void
    }
    // Ein Kamerabild genau einmal: mit Bild-Rückruf, sonst je Bildwiederholung.
    const schedule = () => {
      if (stopped) return
      const v = video.current as FrameVideo | null
      if (v?.requestVideoFrameCallback) {
        vfc = v.requestVideoFrameCallback((now, meta) => {
          vfc = 0
          frameTime ??= typeof meta?.captureTime === 'number' ? 'capture' : 'callback'
          loop(frameTime === 'capture' && typeof meta?.captureTime === 'number' ? meta.captureTime : now)
        })
      } else raf = requestAnimationFrame(() => loop(performance.now()))
    }

    const loop = (stamp: number) => {
      if (stopped) return
      const v = video.current
      if (v && detector && v.readyState >= 2) {
        // Die Erkennung braucht streng steigende Zeitpunkte.
        const now = stamp > lastTime ? stamp : lastTime + 0.001
        lastTime = now
        let lm: Landmark[] | null = null
        const active = detector
        try {
          lm = active.detect(v, now)
          errorsInRow = 0
        } catch (e) {
          lm = null
          errorsInRow++
          // Wie im Zähler (R12.19e): GPU ausgefallen → GPU-Erkennung schließen, mit der CPU weiter.
          if (!switchingToCpu && (shouldFallBackToCpu(errorsInRow, active.info.delegate) || (errorsInRow >= 3 && e instanceof Error && e.message === GL_LOST))) {
            switchingToCpu = true
            detector = null
            fallBackToCpu(active, e instanceof Error ? e.message : String(e))
              .then((cpu) => {
                if (!stopped) detector = cpu
              })
              .catch(() => {
                if (!stopped) setStage('unsupported')
              })
          }
        }
        const aspect = (v.videoWidth || 4) / (v.videoHeight || 3)
        const before = state
        state = pushCalibrationFrame(state, now / 1000, lm, aspect)
        // Kein Körper in diesem Bild: der Puffer bleibt gleich — nicht mit alten Bildern weiterzählen.
        const seen = state !== before
        const sum = summarizeCalibration(state)
        const issues = calibrationIssues(sum, view).filter((i) => BLOCKING_ISSUES.includes(i))
        const first = !seen ? 'noBody' : (ISSUE_ORDER.find((i) => issues.includes(i)) ?? null)
        // Ein Problem in der Zeitspanne setzt die Uhr zurück: ausgewertet werden die letzten 3 s, die müssen ganz gut sein.
        if (first && first !== 'fewFrames') goodSince = null
        else goodSince ??= now
        const held = goodSince == null ? 0 : Math.min(1, (now - goodSince) / (CALIBRATION_WINDOW_S * 1000))
        setIssue((x) => (x === first ? x : first))
        setProgress((p) => (Math.abs(p - held) < 0.05 && held < 1 ? p : held))
        if (held >= 1 && !first) {
          const result = calibrate(sum, null, { id: `cal-${view}-${Date.now().toString(36)}`, createdAt: new Date().toISOString(), requireView: view })
          if (result.record) {
            setRecord(result.record)
            setStage('done')
            return
          }
          goodSince = null
        }
      }
      schedule()
    }

    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStage('unsupported')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      } catch {
        if (!stopped) setStage('denied')
        return
      }
      if (stopped) {
        stream.getTracks().forEach((tr) => tr.stop())
        return
      }
      if (video.current) {
        video.current.srcObject = stream
        await video.current.play().catch(() => {})
      }
      try {
        detector = await loadPoseDetector()
      } catch {
        if (!stopped) setStage('unsupported')
        return
      }
      if (stopped) return
      setStage('stand')
      schedule()
    })()

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      const v = video.current as FrameVideo | null
      if (vfc && v?.cancelVideoFrameCallback) v.cancelVideoFrameCallback(vfc)
      stream?.getTracks().forEach((tr) => tr.stop())
    }
    // Nur beim Öffnen der Kamera neu aufsetzen (loading → stand ist derselbe Lauf).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage === 'loading' || stage === 'stand', view])

  const pct = (q: number) => formatNumber(Math.round(q * 100), locale, 0)
  const viewName = (v: View) => t(`calib.viewName.${v}`)
  const toIntro = () => {
    setRecord(null)
    setIssue('noBody')
    setProgress(0)
    setStage('intro')
  }
  const start = () => {
    setRecord(null)
    setIssue('noBody')
    setProgress(0)
    setStage('loading')
  }
  const save = () => {
    if (record) saveRecord(record)
    navigate('/plan/kamera')
  }

  if (stage === 'intro')
    return (
      <div data-testid="calib-screen">
        <Link to="/plan/kamera" className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
        <h1 className="font-display text-[34px] leading-none font-semibold">{t('calib.title')}</h1>
        <p className="mt-2 text-[15px] text-ink-secondary">{t('calib.intro')}</p>
        <p className="mt-2 text-[14px] text-ink-secondary">{t('calib.optional')}</p>
        <p className="label-tag mt-5">{t('calib.viewLabel')}</p>
        <SegmentedControl
          className="mt-1.5"
          label={t('calib.viewLabel')}
          value={view}
          onChange={setView}
          options={[
            { value: 'side', label: t('calib.view.side') },
            { value: 'front', label: t('calib.view.front') },
          ]}
        />
        <div className="mt-5 rounded-2xl bg-surface px-4 py-3" data-testid="calib-saved">
          {saved.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">{t('calib.none')}</p>
          ) : (
            saved.map((r) => (
              <div key={r.view} className="flex min-h-11 items-center justify-between gap-3">
                <span className="text-[14px]">{t('calib.saved', { view: viewName(r.view as View), quality: pct(r.quality) })}</span>
                <Button variant="ghost" size="sm" onClick={() => clear(r.view)} data-testid={`calib-clear-${r.view}`}>{t('calib.clear')}</Button>
              </div>
            ))
          )}
          <p className="mt-1 text-[12px] text-ink-muted">{t('calib.storedNote')}</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button variant="primary" size="lg" onClick={start} data-testid="calib-start">{t('calib.start')}</Button>
          <Button variant="ghost" size="lg" onClick={() => navigate('/plan/kamera')} data-testid="calib-skip">{t('calib.skip')}</Button>
        </div>
        <p className="mt-4 text-[12px] text-ink-muted">{t('workout.camera.privacy')}</p>
      </div>
    )

  return (
    <div role="dialog" aria-modal="true" aria-label={t('calib.title')} data-testid="calib-camera" className="scope-dark fixed inset-0 z-[60] flex flex-col text-ink">
      <video ref={video} playsInline muted className="absolute inset-0 size-full -scale-x-100 object-cover brightness-[.65] saturate-50" />
      <div className="relative flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={toIntro} aria-label={t('calib.close')} data-testid="calib-close" className="grid size-11 place-items-center rounded-full border border-glass-border bg-[var(--k-cover)] text-ink"><X size={20} aria-hidden /></button>
        <span className="rounded-pill bg-[var(--k-cover)] px-3 py-1.5 text-[12.5px] text-ink-secondary">{t('workout.camera.onDevice')}</span>
      </div>

      {stage === 'loading' && (
        <div className="relative m-auto flex flex-col items-center gap-3 px-6 text-center">
          <Loader2 size={28} className="animate-spin" aria-hidden />
          <p className="text-[15px]">{t('workout.camera.loading')}</p>
        </div>
      )}
      {(stage === 'denied' || stage === 'unsupported') && (
        <div className="relative m-auto max-w-sm px-6 text-center" data-testid="calib-unavailable">
          <p className="text-[16px] font-semibold">{t(stage === 'denied' ? 'workout.camera.denied' : 'workout.camera.unsupported')}</p>
          <button type="button" onClick={toIntro} className="k-action mt-4 min-h-12 px-6 font-semibold">{t('workout.camera.back')}</button>
        </div>
      )}
      {stage === 'stand' && (
        <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="calib-stand">
          <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 pt-4 pb-3 shadow-[inset_0_1px_0_var(--glass-edge)]">
            <p className="text-[20px] font-semibold">{t('calib.standTitle')}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{t(`calib.standHint.${view}`)}</p>
            <p className="mt-3 min-h-6 text-[15px]" data-testid="calib-issue" aria-live="polite">
              {issue && issue !== 'fewFrames' ? (issue === 'wrongView' ? t(`calib.issue.wrongView.${view}`) : t(`calib.issue.${issue}`)) : t('calib.holding')}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-pill bg-line" aria-hidden>
              <span className="block h-full rounded-pill bg-[var(--k-green)] transition-[width] duration-200" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <div className="mt-3 flex justify-end">
              <button type="button" onClick={() => navigate('/plan/kamera')} className="min-h-11 rounded-pill border border-line px-4 text-[13px]">{t('calib.skip')}</button>
            </div>
          </div>
        </div>
      )}
      {stage === 'done' && record && (
        <div className="relative mt-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="calib-done">
          <div className="rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 pt-4 pb-3 shadow-[inset_0_1px_0_var(--glass-edge)]">
            <p className="flex items-center gap-2 text-[20px] font-semibold"><Check size={20} className="text-accent-text" aria-hidden />{t('calib.doneTitle')}</p>
            <p className="mt-1 text-[15px]">{t('calib.quality', { quality: pct(record.quality) })}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{t('calib.doneText', { view: viewName(record.view as View) })}</p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={toIntro} data-testid="calib-discard" className="min-h-12 rounded-pill border border-line px-5 text-[15px]">{t('calib.discard')}</button>
              <button type="button" onClick={save} data-testid="calib-save" className="k-action min-h-12 px-6 text-[15px] font-semibold">{t('calib.save')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CalibrationScreen
