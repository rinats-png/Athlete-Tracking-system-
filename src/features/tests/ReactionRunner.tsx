import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  deviceLabel,
  MAX_FALSE_STARTS,
  parseAgent,
  planStimuli,
  refreshHz,
  REACTION_PROTOCOL,
  summarizeTrials,
  TIMEOUT_MS,
  type ReactionMode,
  type ReactionSummary,
  type Trial,
} from '@/domain/reactionTime'
import { sameDevice } from '@/domain/sameDevice'
import type { StoredResult } from '@/lib/store/localStore'
import { cn } from '@/lib/utils'

/**
 * Reaktionstest am Bildschirm (Einfach- oder Wahlreaktion).
 *
 * Zeitmessung: Der Reiz gilt ab dem Bild, in dem er gezeichnet wird
 * (Zeitstempel von requestAnimationFrame); das Tippen ab dem Zeitstempel des
 * Pointer-Ereignisses (`event.timeStamp`, dieselbe Uhr wie performance.now).
 * Anzeige- und Touch-Verzögerung des Geräts bleiben in der Zahl — darum wird
 * die Geräteangabe mitgespeichert und nur auf demselben Gerät verglichen.
 * Auswertung: `domain/reactionTime.ts`.
 */
type Phase = 'idle' | 'measuring' | 'wait' | 'stimulus' | 'done' | 'aborted'

export interface ReactionOutcome {
  values: Record<string, number>
  device: string
  summary: ReactionSummary
}

function currentDevice(hz: number | null): string {
  const { platform, browser } = parseAgent(navigator.userAgent)
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  return deviceLabel({ platform, browser, screen: [screen.width, screen.height], hz, pointer: coarse ? 'touch' : 'mouse' })
}

export function ReactionRunner({ mode, results, slug, onResult }: { mode: ReactionMode; results: StoredResult[]; slug: string; onResult: (o: ReactionOutcome) => void }) {
  const { t } = useTranslation()
  const proto = REACTION_PROTOCOL[mode]
  const [phase, setPhase] = useState<Phase>('idle')
  const [index, setIndex] = useState(0)
  const [target, setTarget] = useState(0)
  const [note, setNote] = useState<'early' | 'wrong' | 'slow' | null>(null)
  const [summary, setSummary] = useState<ReactionSummary | null>(null)
  const [device, setDevice] = useState(() => currentDevice(null))
  const run = useRef({ stimuli: planStimuli(mode, 1), trials: [] as { trial: Trial; practice: boolean }[], shownAt: 0, falseRow: 0, hz: null as number | null, timer: 0 as number, frame: 0 as number })

  useEffect(() => () => {
    window.clearTimeout(run.current.timer)
    cancelAnimationFrame(run.current.frame)
  }, [])

  const finish = () => {
    const r = run.current
    const scored = r.trials.filter((x) => !x.practice).map((x) => x.trial)
    const s = summarizeTrials(scored, proto.trials)
    setSummary(s)
    setPhase('done')
    if (!s.ok || s.medianMs == null) return
    const values: Record<string, number> = { rtMedianMs: s.medianMs, rtValidTrials: s.valid, rtFalseStarts: s.falseStarts }
    if (s.sdMs != null) values.rtSdMs = s.sdMs
    if (mode === 'choice') values.rtErrors = s.errors
    if (r.hz != null) values.refreshHz = r.hz
    onResult({ values, device: currentDevice(r.hz), summary: s })
  }

  const schedule = (i: number) => {
    const r = run.current
    if (i >= r.stimuli.length) return finish()
    setIndex(i)
    setPhase('wait')
    window.clearTimeout(r.timer)
    r.timer = window.setTimeout(() => {
      setTarget(r.stimuli[i].target)
      setPhase('stimulus')
      r.shownAt = 0
      // Der Reiz gilt ab dem Bild, in dem er gezeichnet wird.
      r.frame = requestAnimationFrame((ts) => {
        r.shownAt = ts
      })
      r.timer = window.setTimeout(() => {
        r.trials.push({ trial: { rtMs: null, falseStart: false, correct: false }, practice: r.stimuli[i].practice })
        setNote('slow')
        schedule(i + 1)
      }, TIMEOUT_MS)
    }, r.stimuli[i].isiMs)
  }

  const start = () => {
    const r = run.current
    r.stimuli = planStimuli(mode, Math.floor(Math.random() * 2 ** 31))
    r.trials = []
    r.falseRow = 0
    setSummary(null)
    setNote(null)
    setPhase('measuring')
    // Bildwiederholrate: 40 Bildabstände messen, dann beginnen.
    const stamps: number[] = []
    const tick = (ts: number) => {
      stamps.push(ts)
      if (stamps.length < 41) {
        r.frame = requestAnimationFrame(tick)
        return
      }
      r.hz = refreshHz(stamps.slice(1).map((x, k) => x - stamps[k]))
      setDevice(currentDevice(r.hz))
      schedule(0)
    }
    r.frame = requestAnimationFrame(tick)
  }

  const tap = (box: number, e: React.PointerEvent) => {
    const r = run.current
    if (phase === 'wait') {
      // Fehlstart: zählt, der Durchgang beginnt neu.
      window.clearTimeout(r.timer)
      r.trials.push({ trial: { rtMs: null, falseStart: true, correct: false }, practice: r.stimuli[index].practice })
      r.falseRow++
      setNote('early')
      if (r.falseRow >= MAX_FALSE_STARTS) {
        setPhase('aborted')
        return
      }
      // Der Fehlstart steht in der Liste; der Durchgang wird wiederholt, nicht verbraucht.
      schedule(index)
      return
    }
    if (phase !== 'stimulus') return
    const now = performance.now()
    // Zeitstempel des Ereignisses, wenn er zur selben Uhr gehört; sonst «jetzt».
    const at = Math.abs(e.timeStamp - now) < 1000 ? e.timeStamp : now
    const shown = r.shownAt || now
    window.clearTimeout(r.timer)
    cancelAnimationFrame(r.frame)
    r.falseRow = 0
    const correct = mode === 'simple' || box === target
    r.trials.push({ trial: { rtMs: Math.max(0, Math.round(at - shown)), falseStart: false, correct }, practice: r.stimuli[index].practice })
    setNote(correct ? null : 'wrong')
    schedule(index + 1)
  }

  const practice = index < proto.practice
  const shownNo = practice ? index + 1 : index - proto.practice + 1
  const earlier = results.filter((r) => r.testSlug === slug && r.score != null)
  const sameCount = earlier.filter((r) => sameDevice(r.context?.equipment, device)).length
  const running = phase === 'wait' || phase === 'stimulus' || phase === 'measuring'
  const boxes = mode === 'simple' ? [0] : [0, 1, 2, 3]

  return (
    <div className="border-t border-line px-4 py-4" data-testid="reaction-runner" data-phase={phase}>
      <p className="text-[12px] text-ink-secondary" data-testid="reaction-device">{t('reaction.device', { device })}</p>
      <p className="mt-1 text-[12px] text-ink-secondary" data-testid="reaction-same">{t('reaction.sameDevice', { n: sameCount, all: earlier.length })}</p>

      {!running && (
        <button type="button" onClick={start} data-testid="reaction-start" className="mt-3 min-h-11 rounded-pill bg-accent px-5 text-[13px] font-semibold text-accent-ink">
          {phase === 'idle' ? t('reaction.start', { n: proto.trials, p: proto.practice }) : t('reaction.again')}
        </button>
      )}

      {running && (
        <>
          <p className="mt-3 text-[13px]" data-testid="reaction-progress">
            {phase === 'measuring' ? t('reaction.measuring') : practice ? t('reaction.practice', { n: shownNo, of: proto.practice }) : t('reaction.trial', { n: shownNo, of: proto.trials })}
          </p>
          <div className={cn('mt-2 grid gap-2 select-none', mode === 'choice' ? 'grid-cols-4' : 'grid-cols-1')} style={{ touchAction: 'manipulation' }}>
            {boxes.map((b) => (
              <button
                key={b}
                type="button"
                data-testid={`reaction-box-${b}`}
                data-lit={phase === 'stimulus' && target === b}
                onPointerDown={(e) => tap(b, e)}
                aria-label={t('reaction.box', { n: b + 1 })}
                className={cn('flex h-28 items-center justify-center rounded-md border-2 text-[28px] font-semibold', phase === 'stimulus' && target === b ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface-sunken')}
              >
                {phase === 'stimulus' && target === b ? '×' : ''}
              </button>
            ))}
          </div>
          <p className="mt-2 min-h-5 text-[12px] text-warning" role="status" data-testid="reaction-note">{note ? t(`reaction.note.${note}`) : ''}</p>
        </>
      )}

      {phase === 'aborted' && <p className="mt-3 text-[13px]" data-testid="reaction-aborted">{t('reaction.aborted', { n: MAX_FALSE_STARTS })}</p>}
      {phase === 'done' && summary && (
        <div className="mt-3 text-[13px]" data-testid="reaction-summary" data-ok={summary.ok}>
          {summary.ok ? (
            <p>{t('reaction.result', { median: summary.medianMs ?? 0, sd: summary.sdMs ?? 0, valid: summary.valid, of: summary.planned })}</p>
          ) : (
            <p>{t('reaction.tooFew', { valid: summary.valid, of: summary.planned })}</p>
          )}
          <p className="mt-1 text-[12px] text-ink-secondary">{t('reaction.discarded', { early: summary.falseStarts, fast: summary.anticipations, slow: summary.timeouts, wrong: summary.errors, out: summary.outliers })}</p>
        </div>
      )}
      <p className="mt-3 text-[12px] text-ink-muted">{t('reaction.noNorms')}</p>
    </div>
  )
}
