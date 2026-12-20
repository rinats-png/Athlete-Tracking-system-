import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { SlidersHorizontal } from 'lucide-react'
import { ANGLES, POSE_INDEX, isDegreeMeasure, type BodyPoint, type CameraExercise, type TechniqueCriterion } from '@/data/cameraExercises'
import { MIN_VISIBILITY, bestAngle, type CameraVelocityLoss, type CounterState, type Landmark, type RepState } from '@/domain/repCounter'
import type { PlanMode } from '@/domain/planMode'
import { HINT_DISPLAY_S, MIN_OBSERVATION_QUALITY, inputFromCounter, setStrain, startFeedback, stepFeedback, type FeedbackState, type PlannedHint } from '@/domain/feedback'
import { playTone } from '@/lib/endSignal'
import { speak, unlockCues } from '@/lib/workoutCues'
import { useLocale } from '@/features/shared/useLocale'
import { engineSettings, readFeedbackPrefs, writeFeedbackPrefs, type FeedbackPrefs } from './prefs'
import { hintText } from './hintText'

/**
 * Technik-Rückmeldung im Kamerabild (R12.8, docs/r12/technikfeedback.md).
 *
 * Eine eigene Fläche über dem Bild des Kamerazählers:
 * - Gelenke nach Erkennungsqualität gefärbt (gut erkannt / unsicher / nicht
 *   erkannt — dieselben Grenzen wie Bewegungsmodell und Zähler), die Punkte
 *   des gerade gezeigten Hinweises hervorgehoben;
 * - Bewegungsspur der Punkte der Zählgröße (letzte gut eine Sekunde);
 * - auf Wunsch der Winkel IM BILD (auf 5° gerundet; kein gemessener
 *   Gelenkwinkel, Perspektive und Kameraneigung gehen ein);
 * - der aktuelle Hinweis als kurzer Satz, optional Ton und Sprache.
 *
 * Was wann kommt, entscheidet die Engine (`domain/feedback`): bestätigt,
 * über dem Messfehler, begrenzt, bei schweren Übungen im Satz nur Aufnahme.
 * Ein Schalter blendet die Markierungen aus; Ton und Sprache sind von Haus
 * aus aus. Gespeichert wird nichts außer den Schaltern dieses Geräts.
 *
 * Der Zähler ruft `frame` je Kamerabild (Zeitbasis des Zählers, s).
 */

export interface FeedbackHandle {
  frame: (lm: Landmark[] | null, video: HTMLVideoElement, t: number) => void
}

/** Helligkeit wie die Aufstellhilfe des Zählers (`CameraCounter`, Bestand R11, 0..255). */
const MIN_BRIGHTNESS = 45
/** Helligkeit höchstens zweimal je Sekunde messen; Engine etwa sekündlich (Licht, abgelaufene Sperren). */
const BRIGHTNESS_EVERY_S = 0.5
const TICK_S = 1
/** Länge der Bewegungsspur (s). Gestaltung. */
const TRAIL_S = 1.2
/** Gesprochener Hinweis nach der Zählansage (ms), damit beide nicht übereinander liegen. */
const SPEECH_DELAY_MS = 1200

type Spot = { x: number; y: number; v: number }

/** Punkte der Spur je Zählgröße: die Punkte des Winkels; bei Höhe und Abstand die Hand. */
function trailIndices(count: CameraExercise['count'], side: 0 | 1): number[] {
  const s = ANGLES[count]
  switch (s.kind) {
    case 'joint':
      return s.points.map((p) => POSE_INDEX[p][side])
    case 'incline':
      return [POSE_INDEX[s.from][side], POSE_INDEX[s.to][side]]
    case 'height':
      return [POSE_INDEX[s.point][side]]
    case 'spread':
      return [...POSE_INDEX[s.point]]
  }
}

const POINTS = Object.keys(POSE_INDEX) as BodyPoint[]

export function CameraFeedback({ ref, rule, reps, counter, loss, mode, criteria, weightKg = null }: {
  ref?: Ref<FeedbackHandle>
  rule: CameraExercise
  /** Zusatzlast: Körpergewichtsübung mit Last gilt als schwer (`setStrain`). */
  weightKg?: number | null
  reps: RepState
  counter: { readonly current: CounterState }
  loss: CameraVelocityLoss | null
  mode: PlanMode
  criteria: readonly TechniqueCriterion[]
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const [prefs, setPrefs] = useState<FeedbackPrefs>(readFeedbackPrefs)
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState<PlannedHint | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<FeedbackState>(startFeedback())
  const strain = setStrain({ ruleId: rule.id, weightKg })
  // Aktuelle Werte für den Aufruf aus der Bildschleife (ohne sie neu zu starten).
  const live = useRef({ prefs, loss, criteria, mode, strain, shown, t, locale })
  live.current = { prefs, loss, criteria, mode, strain, shown, t, locale }
  const clock = useRef<{ lastT: number | null; lastTick: number; lastSample: number; darkSince: number | null }>({ lastT: null, lastTick: -Infinity, lastSample: -Infinity, darkSince: null })
  const trail = useRef<{ t: number; pts: (Spot | null)[] }[]>([])
  const timers = useRef<number[]>([])
  const sampler = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  const deliver = (h: PlannedHint) => {
    const L = live.current
    if (h.channels.includes('visual')) {
      setShown(h)
      later(() => setShown((s) => (s === h ? null : s)), HINT_DISPLAY_S * 1000)
    }
    // Zwei tiefe, kurze Töne: anders als der Zählton (660 Hz) und die Satzsignale.
    if (h.channels.includes('tone')) {
      playTone(440, 0.12, 0.15)
      later(() => playTone(440, 0.12, 0.15), 180)
    }
    if (h.channels.includes('speech')) {
      const text = hintText(L.t, h, L.locale)
      later(() => speak(text, L.locale), SPEECH_DELAY_MS)
    }
  }

  const step = (now: number) => {
    const L = live.current
    const c = clock.current
    const input = { ...inputFromCounter(counter.current, L.loss), t: now, lowLightS: c.darkSince != null ? now - c.darkSince : 0, criteria: L.criteria }
    const r = stepFeedback(engine.current, input, { t: now, moment: 'inSet', strain: L.strain, mode: L.mode, settings: engineSettings(L.prefs) })
    engine.current = r.state
    r.emit.forEach(deliver)
  }

  // Neue Wiederholung oder nicht gezählter Zyklus: erkennen und planen.
  useEffect(() => {
    if (reps.reps.length === 0 && reps.skipped.length === 0) return
    step(clock.current.lastT ?? reps.lastT ?? 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reps.reps, reps.skipped])

  const brightness = (v: HTMLVideoElement): number | null => {
    sampler.current ??= Object.assign(document.createElement('canvas'), { width: 32, height: 24 })
    const ctx = sampler.current.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    try {
      ctx.drawImage(v, 0, 0, 32, 24)
      const d = ctx.getImageData(0, 0, 32, 24).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3
      return sum / (d.length / 4)
    } catch {
      return null
    }
  }

  const draw = (lm: Landmark[] | null, v: HTMLVideoElement, now: number) => {
    const c = canvas.current
    if (!c) return
    c.width = v.clientWidth
    c.height = v.clientHeight
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, c.width, c.height)
    // Gleiches Seitenverhältnis wie object-cover; gespiegelt wie das Video (wie `CameraCounter`).
    const vw = v.videoWidth || 1
    const vh = v.videoHeight || 1
    const scale = Math.max(c.width / vw, c.height / vh)
    const ox = (c.width - vw * scale) / 2
    const oy = (c.height - vh * scale) / 2
    const px = (p: { x: number; y: number }) => [c.width - (ox + p.x * vw * scale), oy + p.y * vh * scale] as const
    const css = getComputedStyle(c)
    const color = (name: string) => css.getPropertyValue(name).trim()
    const aspect = vw / vh
    const side = bestAngle(rule.count, lm, aspect)?.side ?? 0

    // Bewegungsspur.
    trail.current = [...trail.current.filter((s) => now - s.t <= TRAIL_S), { t: now, pts: trailIndices(rule.count, side).map((i) => (lm?.[i] && (lm[i].visibility ?? 1) >= MIN_VISIBILITY ? { x: lm[i].x, y: lm[i].y, v: lm[i].visibility ?? 1 } : null)) }]
    ctx.strokeStyle = color('--k-image-ink')
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    const n = trail.current[0]?.pts.length ?? 0
    for (let k = 0; k < n; k++) {
      for (let i = 1; i < trail.current.length; i++) {
        const a = trail.current[i - 1].pts[k]
        const b = trail.current[i].pts[k]
        if (!a || !b) continue
        ctx.globalAlpha = 0.15 + 0.5 * (i / trail.current.length)
        ctx.beginPath()
        ctx.moveTo(...px(a))
        ctx.lineTo(...px(b))
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    if (!lm) return

    // Gelenke nach Erkennungsqualität.
    const ok = color('--k-signal-ok')
    const unsure = color('--warning')
    const lost = color('--ink-muted')
    const seen = new Set<number>()
    for (const p of POINTS) {
      for (const i of POSE_INDEX[p]) {
        if (seen.has(i) || !lm[i]) continue
        seen.add(i)
        const vis = lm[i].visibility ?? 1
        const [x, y] = px(lm[i])
        ctx.beginPath()
        ctx.arc(x, y, 6, 0, Math.PI * 2)
        if (vis >= MIN_VISIBILITY) {
          ctx.fillStyle = vis >= MIN_OBSERVATION_QUALITY ? ok : unsure
          ctx.fill()
        } else {
          ctx.strokeStyle = lost
          ctx.lineWidth = 2
          ctx.stroke()
        }
      }
    }

    // Punkte des gezeigten Hinweises.
    const h = live.current.shown
    if (h && h.points.length) {
      ctx.strokeStyle = color('--k-signal-note')
      ctx.lineWidth = 3
      for (const p of h.points) {
        for (const i of new Set(POSE_INDEX[p])) {
          if (!lm[i]) continue
          const [x, y] = px(lm[i])
          ctx.beginPath()
          ctx.arc(x, y, 14, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
    }

    // Winkel im Bild (nur Gradgrößen), auf 5° gerundet.
    if (live.current.prefs.angles && isDegreeMeasure(rule.count)) {
      const b = bestAngle(rule.count, lm, aspect)
      const s = ANGLES[rule.count]
      const at = s.kind === 'joint' ? lm[POSE_INDEX[s.points[1]][side]] : s.kind === 'incline' ? { x: (lm[POSE_INDEX[s.from][side]].x + lm[POSE_INDEX[s.to][side]].x) / 2, y: (lm[POSE_INDEX[s.from][side]].y + lm[POSE_INDEX[s.to][side]].y) / 2 } : null
      if (b && at) {
        const [x, y] = px(at)
        const label = live.current.t('feedback.angleValue', { deg: Math.round(b.angle / 5) * 5 })
        ctx.font = '600 14px system-ui, sans-serif'
        const w = ctx.measureText(label).width
        ctx.fillStyle = color('--k-cover')
        ctx.fillRect(x + 12, y - 22, w + 12, 22)
        ctx.fillStyle = color('--ink')
        ctx.fillText(label, x + 18, y - 6)
      }
    }
  }

  useImperativeHandle(ref, () => ({
    frame: (lm, v, now) => {
      const c = clock.current
      c.lastT = now
      if (now - c.lastSample >= BRIGHTNESS_EVERY_S) {
        c.lastSample = now
        const b = brightness(v)
        const dark = b != null && b < MIN_BRIGHTNESS
        c.darkSince = dark ? (c.darkSince ?? now) : null
      }
      if (now - c.lastTick >= TICK_S) {
        c.lastTick = now
        step(now)
      }
      if (live.current.prefs.overlay) draw(lm, v, now)
    },
  }))

  const toggle = (k: keyof FeedbackPrefs) => (on: boolean) => {
    const next = { ...prefs, [k]: on }
    setPrefs(next)
    writeFeedbackPrefs(next)
    // Ton und Sprache brauchen auf iOS eine Berührung zum Freischalten.
    if (on && (k === 'tone' || k === 'speech')) unlockCues(locale)
    if (k === 'overlay' && !on) setShown(null)
  }

  const rows: { k: keyof FeedbackPrefs; hint?: string }[] = [
    { k: 'overlay', hint: t('feedback.overlayHint') },
    { k: 'angles', hint: t('feedback.anglesHint') },
    { k: 'tone' },
    { k: 'speech', hint: t('feedback.speechHint') },
    { k: 'summary' },
  ]

  return (
    <>
      {prefs.overlay && <canvas ref={canvas} data-testid="feedback-overlay" className="pointer-events-none absolute inset-0 size-full" aria-hidden />}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={t('feedback.settingsOpen')} aria-expanded={open} data-testid="feedback-settings" className="absolute top-[max(1rem,env(safe-area-inset-top))] left-[4.25rem] z-20 grid size-11 place-items-center rounded-full border border-glass-border bg-[var(--k-cover)] text-ink">
        <SlidersHorizontal size={18} aria-hidden />
      </button>
      {open && (
        <div className="absolute top-[calc(max(1rem,env(safe-area-inset-top))+3.5rem)] left-4 z-20 w-[min(20rem,calc(100%-2rem))] rounded-[var(--radius-card)] border border-glass-border bg-[var(--k-cover)] px-4 py-3 text-ink" data-testid="feedback-panel">
          <p className="text-[15px] font-semibold">{t('feedback.settings')}</p>
          <div className="mt-2 space-y-1.5">
            {rows.map(({ k, hint }) => (
              <label key={k} className="flex min-h-11 items-start gap-3 text-[14px]">
                <input type="checkbox" checked={prefs[k]} onChange={(e) => toggle(k)(e.target.checked)} data-testid={`feedback-toggle-${k}`} className="mt-0.5 size-5 shrink-0" />
                <span>
                  {t(`feedback.${k}`)}
                  {hint && <span className="mt-0.5 block text-[12px] text-ink-secondary">{hint}</span>}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-secondary" aria-hidden>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--k-signal-ok)]" />{t('feedback.legend.ok')}</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--warning)]" />{t('feedback.legend.unsure')}</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border-2 border-[var(--ink-muted)]" />{t('feedback.legend.lost')}</span>
          </div>
          {strain === 'heavy' && <p className="mt-2 text-[12px] text-ink-secondary" data-testid="feedback-heavy">{t('feedback.heavyQuiet')}</p>}
        </div>
      )}
      {shown && prefs.overlay && !open && (
        <div role="status" aria-live="polite" data-testid="feedback-hint" className="pointer-events-none absolute top-[calc(max(1rem,env(safe-area-inset-top))+3.5rem)] left-3 z-10 max-w-[58%] rounded-[var(--radius-card)] border border-glass-border border-l-4 border-l-[var(--k-signal-note)] bg-[var(--k-cover)] px-3 py-2 text-[14px] font-medium text-ink">
          {hintText(t, shown, locale)}
          {shown.unreviewed && <span className="ml-1.5 text-[12px] text-[var(--warning)]">{t('workout.camera.unreviewed')}</span>}
        </div>
      )}
    </>
  )
}
