import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Lock, Unlock, X } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { cn } from '@/lib/utils'
import './workout-terra.css'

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

/** Im Querformat auf flachen Schirmen (Telefon quer) ausblenden. */
export const LAND_HIDE = '[@media(orientation:landscape)_and_(max-height:540px)]:hidden'
/** Die große Zahl im Querformat: nach der Höhe bemessen. */
export const LAND_BIG = '[@media(orientation:landscape)_and_(max-height:540px)]:text-[min(62vh,40vw)]'
export const STAGE_FRAME = 'scope-dark terra-workout-stage'
export const STAGE_READOUT = 'readout terra-stage-readout'
export const STAGE_CONTROL = 'terra-stage-control'
export const STAGE_PRIMARY = 'terra-stage-primary'
export const STAGE_END = 'terra-stage-end'

/**
 * Knopf, der erst nach Gedrückthalten auslöst (Beenden, Entsperren). Ein
 * Fortschrittsbalken füllt sich. Mit Tastatur oder Vorlesehilfe (Klick ohne
 * Zeiger) löst er sofort aus — dort gibt es keinen Fehltipp mit Schweiß.
 */
export function HoldButton({ onDone, children, className, testId, ms = 900, fillClass = 'bg-energy/30', buttonRef }: {
  onDone: () => void
  children: ReactNode
  className?: string
  testId?: string
  ms?: number
  fillClass?: string
  buttonRef?: Ref<HTMLButtonElement>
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
      ref={buttonRef}
      type="button"
      data-testid={testId}
      onPointerDown={(e) => {
        if (e.button !== 0 || timer.current != null) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        startAt.current = performance.now()
        timer.current = requestAnimationFrame(tick)
      }}
      onPointerMove={(e) => {
        if (timer.current == null) return
        const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect()
        if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) stop()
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
      <span aria-hidden className={cn('pointer-events-none absolute inset-0 origin-left', fillClass)} style={{ transform: `scaleX(${progress})` }} />
      <span className="relative">{children}</span>
    </button>
  )
}

/** Sperrfläche: fängt jeden Tipp ab, entsperrt nur durch Gedrückthalten. */
export function LockLayer({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useTranslation()
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    button.current?.focus({ preventScroll: true })
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }) }
  }, [])
  return (
    <div className="terra-stage-lock" data-testid="stage-lock" role="dialog" aria-modal="true" aria-label={t('stage.locked')} onKeyDown={(e) => { if (e.key === 'Tab') e.preventDefault() }} onPointerDown={(e) => e.stopPropagation()}>
      <HoldButton onDone={onUnlock} buttonRef={button} testId="stage-unlock" className="terra-stage-end terra-stage-unlock">
        <span className="inline-flex items-center gap-2"><Lock size={16} aria-hidden />{t('stage.locked')}</span>
      </HoldButton>
    </div>
  )
}

/** Knopf «Bildschirm sperren» für die Kopfzeile der Bühne. */
export function LockButton({ onLock }: { onLock: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" onClick={onLock} aria-label={t('stage.lock')} data-testid="stage-lock-btn" className={STAGE_CONTROL}>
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
        <span key={i} className={cn('h-1.5 flex-1 rounded-pill', i < done ? 'bg-accent' : i === current ? 'bg-energy' : 'bg-line')} />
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
    <p data-testid={testId} className="readout terra-stage-total">
      <span className="sr-only">{t('stage.total')} </span>
      {formatClock(seconds)}
    </p>
  )
}

/** Kopfzeile jeder Bühne: links ✕, mittig die Gesamtzeit, rechts die Sperre. */
export function StageHeader({ onClose, closeLabel, closeTestId, elapsedS, onLock, totalTestId, locked = false }: { onClose: (() => void) | string; closeLabel: string; closeTestId?: string; elapsedS: number | null; onLock: () => void; totalTestId?: string; locked?: boolean }) {
  return (
    <div className="terra-stage-header" inert={locked}>
      {typeof onClose === 'string' ? (
        <Link to={onClose} aria-label={closeLabel} data-testid={closeTestId} className={STAGE_CONTROL}><X size={20} aria-hidden /></Link>
      ) : (
        <button type="button" onClick={onClose} aria-label={closeLabel} data-testid={closeTestId} className={STAGE_CONTROL}><X size={20} aria-hidden /></button>
      )}
      <div className="flex justify-center">{elapsedS != null && <StageTotal seconds={elapsedS} testId={totalTestId} />}</div>
      <LockButton onLock={onLock} />
    </div>
  )
}

/** Kleine Kennzahl unter der großen Uhr. */
export function StageChip({ value, label, testId }: { value: string; label: string; testId?: string }) {
  return (
    <div className="terra-stage-chip" data-testid={testId}>
      <p className="readout text-[22px] leading-none font-medium">{value}</p>
      <p className="mt-1 text-[12px] text-ink-secondary">{label}</p>
    </div>
  )
}

/** Abgedunkeltes Bild hinter der Uhr; die Phasenfarbe liegt darüber. */
export function StageBackdrop({ image }: { image: string | null }) {
  return (
    <div aria-hidden className="terra-stage-backdrop">
      {image && <img src={image} alt="" decoding="async" className="size-full object-cover" />}
    </div>
  )
}
