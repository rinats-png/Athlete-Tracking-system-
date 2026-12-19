import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Lock, Unlock, X } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'

/**
 * Bausteine der Vollbild-Bühne (docs/vollbild-workout.md, Ansatz A): die Uhr
 * füllt den Schirm, Kontext steht klein oben, drei Knöpfe unten, Beenden ist
 * abgesetzt und gegen Fehltipp geschützt.
 *
 * QUERFORMAT: Handy quer an der Wand — dann nur Phase und Zahl. Was im
 * Querformat verschwinden soll, trägt `LAND_HIDE`; die große Zahl `LAND_BIG`.
 *
 * SPERRE: «Bildschirm sperren» legt eine unsichtbare Fläche über alles; nur
 * Gedrückthalten des Hinweises entsperrt. Gegen Tippen mit Schweiß, Handschuh
 * oder Kreide. Die Uhr läuft dahinter weiter.
 */

/** Vollbildfläche jeder Bühne: Sand bzw. Graphit des Modus (`.k-scene`), nicht mehr immer dunkel. */
export const STAGE_SCENE = 'k-scene fixed inset-0 z-[60] isolate flex flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]'
/** Runde Glastaste der Bühne (Pause, Weiter, +10 s, Runde) — Größe setzt der Aufrufer. */
export const STAGE_BTN = 'grid place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)] disabled:opacity-40'
/** «Beenden – gedrückt halten»: ruhige Glaskante, abgesetzt von der Aktion. */
export const STAGE_HOLD = 'mt-4 min-h-12 w-full rounded-pill border border-glass-border bg-glass text-[15px] font-medium text-ink-secondary'

/** Im Querformat auf flachen Schirmen (Telefon quer) ausblenden. */
export const LAND_HIDE = '[@media(orientation:landscape)_and_(max-height:540px)]:hidden'
/** Die große Zahl im Querformat: nach der Höhe bemessen. */
export const LAND_BIG = '[@media(orientation:landscape)_and_(max-height:540px)]:text-[min(62vh,40vw)]'

/**
 * Knopf, der erst nach Gedrückthalten auslöst (Beenden, Entsperren). Ein
 * Fortschrittsbalken füllt sich. Mit Tastatur oder Vorlesehilfe (Klick ohne
 * Zeiger) löst er sofort aus — dort gibt es keinen Fehltipp mit Schweiß.
 */
export function HoldButton({ onDone, children, className, testId, ms = 900, fillClass = 'bg-[color-mix(in_oklab,var(--ink)_14%,transparent)]' }: {
  onDone: () => void
  children: ReactNode
  className?: string
  testId?: string
  ms?: number
  fillClass?: string
}) {
  const [progress, setProgress] = useState(0)
  const timer = useRef<number | null>(null)
  const startAt = useRef(0)
  const stop = () => {
    if (timer.current != null) cancelAnimationFrame(timer.current)
    timer.current = null
    setProgress(0)
  }
  const tick = () => {
    const p = Math.min(1, (performance.now() - startAt.current) / ms)
    setProgress(p)
    if (p >= 1) {
      stop()
      onDone()
      return
    }
    timer.current = requestAnimationFrame(tick)
  }
  useEffect(() => stop, [])
  return (
    <button
      type="button"
      data-testid={testId}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        startAt.current = performance.now()
        timer.current = requestAnimationFrame(tick)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // detail 0: Tastatur, Vorlesehilfe oder Schalter — sofort auslösen.
        if (e.detail === 0) onDone()
      }}
      className={cn('relative overflow-hidden select-none [-webkit-touch-callout:none]', className)}
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0', fillClass)} style={{ width: `${progress * 100}%` }} />
      <span className="relative">{children}</span>
    </button>
  )
}

/** Sperrfläche: fängt jeden Tipp ab, entsperrt nur durch Gedrückthalten. */
export function LockLayer({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]" data-testid="stage-lock" onPointerDown={(e) => e.stopPropagation()}>
      <HoldButton onDone={onUnlock} testId="stage-unlock" className="flex min-h-13 w-full max-w-md items-center justify-center rounded-pill border border-glass-border bg-glass-strong px-5 text-[15px] font-semibold text-ink shadow-[var(--elev-2)] backdrop-blur">
        <span className="inline-flex items-center gap-2"><Lock size={16} aria-hidden />{t('stage.locked')}</span>
      </HoldButton>
    </div>
  )
}

/** Knopf «Bildschirm sperren» für die Kopfzeile der Bühne. */
export function LockButton({ onLock }: { onLock: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" onClick={onLock} aria-label={t('stage.lock')} data-testid="stage-lock-btn" className="grid size-11 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]">
      <Unlock size={18} aria-hidden />
    </button>
  )
}

/** Fortschritt in Segmenten: fertig grün, laufend bernstein, offen blass. */
export function Segments({ total, done, current, className }: { total: number; done: number; current: number | null; className?: string }) {
  if (total <= 0 || total > 60) return null
  return (
    <div className={cn('flex gap-1', className)} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn('h-1.5 flex-1 rounded-pill', i < done ? 'bg-[var(--k-ring-3)]' : i === current ? 'bg-[var(--k-ring-1)]' : 'bg-[var(--k-track)]')} />
      ))}
    </div>
  )
}

/**
 * Gesamtzeit der Einheit (docs/training-starten.md, A5): in jedem Vollbild
 * oben mittig, feste Lage und Größe — zwischen ✕ und Sperre der Kopfzeile.
 */
export function StageTotal({ seconds, testId = 'stage-total' }: { seconds: number; testId?: string }) {
  const { t } = useTranslation()
  return (
    <p data-testid={testId} className="readout inline-flex h-10 min-w-[5.5rem] items-center justify-center gap-1 rounded-pill border border-glass-border bg-glass-strong px-3.5 text-[20px] leading-none font-semibold tabular-nums text-ink shadow-[inset_0_1px_0_var(--glass-edge)]">
      <span className="sr-only">{t('stage.total')} </span>
      {formatClock(seconds)}
    </p>
  )
}

/** Kopfzeile jeder Bühne: links ✕, mittig die Gesamtzeit, rechts die Sperre. */
export function StageHeader({ onClose, closeLabel, closeTestId, elapsedS, onLock, totalTestId }: { onClose: (() => void) | string; closeLabel: string; closeTestId?: string; elapsedS: number | null; onLock: () => void; totalTestId?: string }) {
  const cls = 'grid size-11 shrink-0 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]'
  return (
    <div className="relative z-10 grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2">
      {typeof onClose === 'string' ? (
        <Link to={onClose} aria-label={closeLabel} data-testid={closeTestId} className={cls}><X size={20} aria-hidden /></Link>
      ) : (
        <button type="button" onClick={onClose} aria-label={closeLabel} data-testid={closeTestId} className={cls}><X size={20} aria-hidden /></button>
      )}
      <div className="flex justify-center">{elapsedS != null && <StageTotal seconds={elapsedS} testId={totalTestId} />}</div>
      <LockButton onLock={onLock} />
    </div>
  )
}

/** Kleine Kennzahl unter der großen Uhr. */
export function StageChip({ value, label, testId }: { value: string; label: string; testId?: string }) {
  return (
    <div className="k-glass flex-1 rounded-[var(--radius-md)] px-3 py-2 text-center" data-testid={testId}>
      <p className="readout text-[24px] leading-none font-semibold">{value}</p>
      <p className="mt-1 text-[12.5px] text-ink-secondary">{label}</p>
    </div>
  )
}

/** Phase einer Bühne für den Lichtschein am Fuß. */
export type StagePhase = 'work' | 'warn' | 'rest' | 'prep' | 'done' | null

/**
 * Hintergrund der Bühne: das Bild nur als leiser Schleier oben, darüber das
 * Farbfeld des Modus (`.k-scene`). Die Phase zeigt sich als ruhiger
 * Lichtschein am Fuß — grün in der Arbeit, bernstein in den letzten
 * Sekunden, in Pause und Vorlauf keiner. Kein Vollflächen-Grün mehr.
 */
export function StageBackdrop({ image, phase = null }: { image: string | null; phase?: StagePhase }) {
  const glow = phase === 'work' ? 'var(--k-green)' : phase === 'warn' ? 'var(--k-signal-note)' : null
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" data-glow={glow ? phase : undefined}>
      {image && <img src={image} alt="" decoding="async" className="size-full object-cover opacity-[0.09] grayscale [mask-image:linear-gradient(180deg,#000,transparent_62%)]" />}
      {glow && <div className="absolute inset-0" style={{ background: `radial-gradient(120% 55% at 50% 104%, color-mix(in oklab, ${glow} 24%, transparent), transparent 72%)` }} />}
    </div>
  )
}
