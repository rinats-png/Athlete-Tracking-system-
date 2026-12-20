import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { MP } from '@/domain/gait'
import { eventsInOrder, manualEvent, replaceEvent, type JumpClip, type JumpEvent } from '@/domain/jump'
import type { VideoHandle } from '@/lib/videoFrames'
import { jumpFrame, type JumpRead } from './jumpRun'

/**
 * Bild-für-Bild-Korrektur von Absprung und Landung (R12.12). Ein Ereignis
 * wählen, mit ±1/±10 Bildern das richtige Bild suchen, «Hier setzen». Absprung
 * = erstes Bild ohne Bodenkontakt, Landung = erstes Bild mit Bodenkontakt.
 * Die automatischen Vorschläge bleiben abrufbar; das Protokoll hält beide fest.
 *
 * Über dem Bild: Fußpunkte und Bodenlinie aus der Auswertung (falls
 * vorhanden), darunter die Höhe des tiefsten Fußpunkts über die Zeit.
 */
export function JumpFrameEditor({
  handle,
  read,
  clip,
  events,
  autoEvents,
  onChange,
}: {
  handle: VideoHandle
  read: JumpRead
  clip: JumpClip
  events: JumpEvent[]
  autoEvents: JumpEvent[] | null
  onChange: (events: JumpEvent[]) => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const n = read.t.length
  const [sel, setSel] = useState(0)
  const [cur, setCur] = useState(() => events[0]?.i ?? 0)
  const [orderError, setOrderError] = useState(false)
  // Gezeigtes Bild mit seiner Nummer: Anzeige, Fußpunkte und «Hier setzen» richten sich danach,
  // nicht nach dem zuletzt verlangten Bild (R12.16 V2).
  const [shown, setShown] = useState<{ k: number; image: ImageData | null } | null>(null)
  const scale = Math.min(1, 480 / Math.max(handle.width, handle.height))
  const sw = Math.max(1, Math.round(handle.width * scale))
  const sh = Math.max(1, Math.round(handle.height * scale))
  const fileStep = clip.timing.stepS * clip.timing.slowFactor

  // Bild laden: immer nur das zuletzt verlangte (Suchen ist langsamer als Tippen). Eine einzige
  // Ladeschleife; jedes Tippen ändert nur den Wunsch, die Schleife holt so lange nach, bis das
  // geladene Bild das zuletzt verlangte ist. Vorher blieb bei schnellem Tippen das Bild auf
  // einem älteren stehen, während Nummer und Marke schon weiter waren.
  const wanted = useRef<{ k: number; handle: VideoHandle; at: number; fileStep: number; sw: number; sh: number } | null>(null)
  const loading = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    wanted.current = { k: cur, handle, at: read.t[cur], fileStep, sw, sh }
    if (loading.current) return
    loading.current = true
    void (async () => {
      try {
        for (;;) {
          const w = wanted.current
          if (!w || !mounted.current) break
          let img: ImageData | null = null
          try {
            img = await jumpFrame(w.handle, w.at, w.fileStep, w.sw, w.sh)
          } catch {
            // Ein Bild, das sich nicht suchen lässt, bleibt leer; die Marken gehen trotzdem.
          }
          if (!mounted.current) break
          if (wanted.current === w) {
            setShown({ k: w.k, image: img })
            break
          }
        }
      } finally {
        loading.current = false
      }
    })()
  }, [cur, handle, read.t, fileStep, sw, sh])

  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !shown) return
    if (shown.image) ctx.putImageData(shown.image, 0, 0)
    else ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  }, [shown])
  // Noch nicht das verlangte Bild: abgedunkelt, und gesetzt wird erst, wenn es da ist.
  const ready = shown?.k === cur

  const go = (k: number) => {
    setOrderError(false)
    setCur(Math.max(0, Math.min(n - 1, k)))
  }
  const choose = (k: number) => {
    setSel(k)
    setOrderError(false)
    setCur(events[k].i)
  }
  const setHere = () => {
    if (!ready) return
    const next = replaceEvent(clip, events, sel, cur)
    if (!next) setOrderError(true)
    else onChange(next)
  }
  const restore = () => {
    if (!autoEvents || autoEvents.length !== events.length) return
    const next = events.map((e, k) => (k === sel ? autoEvents[k] : e))
    if (eventsInOrder(clip.test, next)) {
      onChange(next)
      setCur(autoEvents[sel].i)
    } else setOrderError(true)
  }
  const addJump = () => {
    const last = events[events.length - 1]
    const a = Math.min(n - 2, last.i + 10)
    const b = Math.min(n - 1, a + 10)
    onChange([...events, manualEvent(clip, 'takeoff', a), manualEvent(clip, 'landing', b)])
  }

  const ev = events[sel]
  const label = (e: JumpEvent, k: number) => {
    const nr = events.slice(0, k + 1).filter((x) => x.kind === e.kind).length
    return t(`jump.editor.${e.kind}`, { n: nr })
  }

  // Überlagerung: Fußpunkte des gezeigten Bildes und Bodenlinie in Anzeigepixeln
  const pts = shown ? read.frames[shown.k] : null
  const feet = pts
    ? [MP.heel.L, MP.toe.L, MP.ankle.L, MP.heel.R, MP.toe.R, MP.ankle.R]
        .map((j) => pts[j])
        .filter((p) => p && p.v >= 0.5)
        .map((p) => ({ x: p.x * scale, y: p.y * scale }))
    : []
  const floor = clip.signals?.floor
  const r = Math.max(2.5, Math.min(sw, sh) / 90)

  return (
    <Panel className="overflow-hidden" data-testid="jump-editor">
      <PanelHeader title={t('jump.editor.title')} note={t('jump.editor.note')} />
      <div className="flex flex-wrap gap-2 px-4 pb-3" role="group" aria-label={t('jump.editor.events')}>
        {events.map((e, k) => (
          <button
            key={k}
            type="button"
            onClick={() => choose(k)}
            aria-pressed={k === sel}
            data-testid={`jump-event-${k}`}
            data-source={e.source}
            className={cn('min-h-11 rounded-pill border px-3 text-[13px]', k === sel ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line text-ink-secondary')}
          >
            {label(e, k)} · {e.source === 'auto' ? t('jump.editor.auto') : t('jump.editor.manual')}
          </button>
        ))}
        {clip.test === 'rj' && <button type="button" onClick={addJump} className="min-h-11 px-2 text-[13px] text-accent-text underline underline-offset-2" data-testid="jump-add-jump">{t('jump.editor.addJump')}</button>}
      </div>

      <div className="relative mx-auto w-fit max-w-full" data-testid="jump-editor-frame" data-frame={cur} data-shown={shown?.k ?? ''} aria-busy={!ready}>
        <canvas ref={canvas} width={sw} height={sh} className={cn('block h-auto max-h-[55vh] w-auto max-w-full bg-surface-raised transition-opacity', !ready && 'opacity-60')} />
        <svg viewBox={`0 0 ${sw} ${sh}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden>
          {floor && <line x1={0} y1={floor.a * scale} x2={sw} y2={(floor.a + floor.b * handle.width) * scale} stroke="var(--accent)" strokeWidth={1} strokeDasharray="4 3" />}
          {feet.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={r} fill="var(--accent)" fillOpacity={0.85} />)}
        </svg>
      </div>

      <p className="px-4 pt-2 text-center text-[13px] tabular-nums text-ink-secondary" data-testid="jump-frame-info">
        {t('jump.editor.frame', { n: cur + 1, total: n, ms: formatNumber(clip.t[cur] * 1000, locale, 1) })}
      </p>

      <Timeline clip={clip} events={events} cur={cur} sel={sel} onPick={go} label={t('jump.editor.timeline')} />

      <div className="grid grid-cols-4 gap-2 px-4 pt-3">
        <Button variant="outline" onClick={() => go(cur - 10)} aria-label={t('jump.editor.prev10')} data-testid="jump-prev10"><ChevronsLeft size={18} aria-hidden /></Button>
        <Button variant="outline" onClick={() => go(cur - 1)} aria-label={t('jump.editor.prev')} data-testid="jump-prev"><ChevronLeft size={18} aria-hidden /></Button>
        <Button variant="outline" onClick={() => go(cur + 1)} aria-label={t('jump.editor.next')} data-testid="jump-next"><ChevronRight size={18} aria-hidden /></Button>
        <Button variant="outline" onClick={() => go(cur + 10)} aria-label={t('jump.editor.next10')} data-testid="jump-next10"><ChevronsRight size={18} aria-hidden /></Button>
      </div>
      <div className="flex flex-wrap gap-3 px-4 py-3">
        <Button variant="primary" onClick={setHere} disabled={!ev || !ready} data-testid="jump-set">{t('jump.editor.set', { event: ev ? label(ev, sel) : '' })}</Button>
        {autoEvents && autoEvents.length === events.length && ev?.source === 'manual' && <Button variant="ghost" onClick={restore} data-testid="jump-restore">{t('jump.editor.reset')}</Button>}
      </div>
      {ev && (
        <p className="px-4 pb-1 text-[12px] text-ink-muted tabular-nums" data-testid="jump-event-state">
          {t('jump.editor.state', { event: label(ev, sel), n: ev.i + 1, ms: formatNumber(ev.t * 1000, locale, 1), u: formatNumber(ev.u * 1000, locale, 1) })}
        </p>
      )}
      {orderError && <p className="px-4 pb-3 text-[13px] text-warning" role="alert" data-testid="jump-order-error">{t('jump.editor.order')}</p>}
      <div className="pb-3" />
    </Panel>
  )
}

/** Höhe des tiefsten Fußpunkts über dem Boden über die Zeit, mit Ereignissen und aktuellem Bild. */
function Timeline({ clip, events, cur, sel, onPick, label }: { clip: JumpClip; events: JumpEvent[]; cur: number; sel: number; onPick: (k: number) => void; label: string }) {
  const W = 1000
  const H = 120
  const tEnd = clip.t[clip.t.length - 1] || 1
  const x = (tt: number) => (tt / tEnd) * W
  const h = clip.signals?.h ?? []
  let top = 0
  for (const v of h) if (Number.isFinite(v) && v > top) top = v
  const y = (v: number) => H - 8 - (Math.max(0, v) / (top || 1)) * (H - 16)
  let d = ''
  let pen = false
  h.forEach((v, k) => {
    if (!Number.isFinite(v)) {
      pen = false
      return
    }
    d += `${pen ? 'L' : 'M'}${x(clip.t[k]).toFixed(1)},${y(v).toFixed(1)}`
    pen = true
  })
  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const tt = ((e.clientX - box.left) / box.width) * tEnd
    let best = 0
    for (let k = 0; k < clip.t.length; k++) if (Math.abs(clip.t[k] - tt) < Math.abs(clip.t[best] - tt)) best = k
    onPick(best)
  }
  return (
    <div className="px-4 pt-2">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-20 w-full cursor-pointer touch-manipulation rounded-md bg-surface-raised" onPointerUp={onPointer} role="img" aria-label={label} data-testid="jump-timeline">
        {d && <path d={d} fill="none" stroke="var(--ink-secondary)" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
        {clip.signals && <line x1={0} x2={W} y1={y(clip.signals.thrPx)} y2={y(clip.signals.thrPx)} stroke="var(--ink-muted)" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />}
        {events.map((e, k) => (
          <line key={k} x1={x(e.t)} x2={x(e.t)} y1={0} y2={H} stroke={k === sel ? 'var(--accent)' : 'var(--warning)'} strokeWidth={k === sel ? 3 : 2} vectorEffect="non-scaling-stroke" />
        ))}
        <line x1={x(clip.t[cur])} x2={x(clip.t[cur])} y1={0} y2={H} stroke="var(--ink)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="mt-1 text-[11px] text-ink-muted">{label}</p>
    </div>
  )
}
