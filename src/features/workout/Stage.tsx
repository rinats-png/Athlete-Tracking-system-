import { cloneElement, useEffect, useRef, useState, type HTMLAttributes, type ReactElement, type ReactNode, type Ref } from 'react'
import { isCutoutUrl, NEUTRAL_IMAGE } from '@/data/exerciseImages'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Lock, Unlock, X } from 'lucide-react'
import { formatClock } from '@/domain/workoutClock'
import { KydonArc } from '@/components/kydon/KydonFormen'
import { cn } from '@/lib/utils'
import { pictureProps } from '@/data/exerciseImages'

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
 *
 * VOLLBILD ÜBER PORTAL: Jede Bühne hängt über `StagePortal` direkt an
 * `document.body`. So kann kein Vorfahr mit `backdrop-filter`, `transform`
 * oder `filter` (Glaskarte, Panel) den Bezugsrahmen von `position: fixed`
 * verschieben — die Bühne deckt immer den ganzen Schirm. React-Ereignisse,
 * Kontext und Zustand laufen durch das Portal wie zuvor.
 *
 * Material und Formen der Bühnen stehen in `src/styles/training.css` (kt-*).
 */

/** Hängt eine Vollbild-Bühne an `document.body` (siehe oben). */
export function StagePortal({ children, label, onEscape }: { children: ReactElement<HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> }>; /** Name für Vorleser. */ label?: string; /** Esc: derselbe Weg wie die Zurück-Taste; fehlt bei gesperrtem Schirm. */ onEscape?: () => void }) {
  if (typeof document === 'undefined') return <>{children}</>
  return createPortal(<ModalLayer label={label} onEscape={onEscape}>{children}</ModalLayer>, document.body)
}

/** Offene Vollbild-Ebenen; solange eine offen ist, ruht die Seite dahinter. */
let layers = 0

/**
 * Hält Tastatur und Vorleser in der Ebene: die Seite dahinter ist `inert`, der
 * Fokus kommt beim Öffnen herein und geht beim Schliessen zurück. Vorher
 * sprang der erste Tab hinter Blatt und Bühne, und Enter setzte dort
 * verdeckt eine Belastung.
 */
function ModalLayer({ children, label, onEscape }: { children: ReactElement<HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> }>; label?: string; onEscape?: () => void }) {
  const ref = useRef<HTMLElement>(null)
  // Schon beim ersten Zeichnen gemerkt: Kinder setzen ihren Fokus vor diesem Effekt.
  const [before] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))
  useEffect(() => {
    const root = document.getElementById('root')
    layers += 1
    if (root) root.inert = true
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true })
    return () => {
      layers -= 1
      if (layers > 0) return
      if (root) root.inert = false
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [before])
  // Ohne eigene Hülle: die Bühne hängt weiter unmittelbar an `document.body`.
  return cloneElement(children, {
    ref,
    tabIndex: -1,
    ...(label ? { role: 'dialog', 'aria-modal': true, 'aria-label': label } : {}),
    onKeyDown: (e) => {
      if (e.key !== 'Escape' || !onEscape) return
      e.stopPropagation()
      onEscape()
    },
  })
}

/** Vollbildfläche jeder Bühne: Sand bzw. Graphit des Modus (`.k-scene`), dazu Lichtquelle und Welle (`.kt-scene`). */
export const STAGE_SCENE = 'k-scene kt-scene outline-none fixed inset-0 z-[60] isolate flex flex-col overflow-y-auto overscroll-contain px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]'
/** Runde Glastaste der Bühne (Pause, Weiter, +10 s, Runde) — Größe setzt der Aufrufer; Material `.kt-btn`. */
export const STAGE_BTN = 'kt-btn grid place-items-center rounded-full text-ink disabled:opacity-40'
/** «Beenden – gedrückt halten»: ruhige Glaskante, abgesetzt von der Aktion. */
export const STAGE_HOLD = 'kt-hold mt-4 min-h-12 w-full rounded-pill text-[15px] font-medium text-ink-secondary'

/** Im Querformat auf flachen Schirmen (Telefon quer) ausblenden. */
export const LAND_HIDE = '[@media(orientation:landscape)_and_(max-height:540px)]:hidden'
/** Die große Zahl im Querformat: nach der Höhe bemessen. */
export const LAND_BIG = '[@media(orientation:landscape)_and_(max-height:540px)]:text-[min(62vh,40vw)]'

/**
 * Knopf, der erst nach Gedrückthalten auslöst (Beenden, Entsperren). Ein
 * Fortschrittsbalken füllt sich. Mit Tastatur oder Vorlesehilfe (Klick ohne
 * Zeiger) löst er sofort aus — dort gibt es keinen Fehltipp mit Schweiß.
 */
export function HoldButton({ onDone, children, className, testId, describedBy, ms = 900, fillClass = 'bg-[color-mix(in_oklab,var(--ink)_14%,transparent)]' }: {
  onDone: () => void
  children: ReactNode
  className?: string
  testId?: string
  /** Kennung eines Hinweises für Vorleser (Weg ohne Halten). */
  describedBy?: string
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
      aria-describedby={describedBy}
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
      <HoldButton onDone={onUnlock} testId="stage-unlock" className="kt-btn flex min-h-13 w-full max-w-md items-center justify-center rounded-pill px-5 text-[15px] font-semibold text-ink">
        <span className="inline-flex items-center gap-2"><Lock size={16} aria-hidden />{t('stage.locked')}</span>
      </HoldButton>
    </div>
  )
}

/** Spalte der Bühne: auf Tablets mittig und lesbar breit statt randvoll. */
export const STAGE_COL = 'mx-auto w-full max-w-md'

/** Runde Kopfzeilentaste der Bühne (Zurück, Sperre) wie in der Vorlage. */
export const STAGE_ICON = 'kt-btn grid size-11 shrink-0 place-items-center rounded-full text-ink'

/** Knopf «Bildschirm sperren» für die Kopfzeile der Bühne. */
export function LockButton({ onLock }: { onLock: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" onClick={onLock} aria-label={t('stage.lock')} data-testid="stage-lock-btn" className={STAGE_ICON}>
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
export function StageTotal({ seconds, testId = 'stage-total', compact = false }: { seconds: number; testId?: string; compact?: boolean }) {
  const { t } = useTranslation()
  // Kompakt: in der Unterzeile der Kopfzeile, ohne eigene Glasfläche.
  if (compact) return (
    <span data-testid={testId} className="readout font-semibold tabular-nums text-ink">
      <span className="sr-only">{t('stage.total')} </span>
      {formatClock(seconds)}
    </span>
  )
  return (
    <p data-testid={testId} className="kt-pill readout inline-flex h-10 min-w-[min(5.5rem,100%)] items-center justify-center gap-1 rounded-pill px-[min(0.875rem,4vw)] text-[20px] leading-none font-semibold tabular-nums text-ink">
      <span className="sr-only">{t('stage.total')} </span>
      {formatClock(seconds)}
    </p>
  )
}

/** Kopfzeile jeder Bühne: links ✕, mittig die Gesamtzeit, rechts die Sperre. */
export function StageHeader({ onClose, closeLabel, closeTestId, elapsedS, onLock, totalTestId, totalLabel }: { onClose: (() => void) | string; closeLabel: string; closeTestId?: string; elapsedS: number | null; onLock: () => void; totalTestId?: string; /** Sichtbare Beschriftung der Zeit in der Mitte. */ totalLabel?: string }) {
  const cls = STAGE_ICON
  return (
    <div className={cn('relative z-10 grid shrink-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2', STAGE_COL)}>
      {typeof onClose === 'string' ? (
        <Link to={onClose} aria-label={closeLabel} data-testid={closeTestId} className={cls}><X size={20} aria-hidden /></Link>
      ) : (
        <button type="button" onClick={onClose} aria-label={closeLabel} data-testid={closeTestId} className={cls}><X size={20} aria-hidden /></button>
      )}
      <div className="flex flex-col items-center">
        {elapsedS != null && totalLabel && <span className="text-[12px] leading-tight font-medium text-ink-secondary" data-testid="stage-total-label">{totalLabel}</span>}
        {elapsedS != null && <StageTotal seconds={elapsedS} testId={totalTestId} />}
      </div>
      <LockButton onLock={onLock} />
    </div>
  )
}

/** Kleine Kennzahl unter der großen Uhr. */
export function StageChip({ value, label, testId }: { value: string; label: string; testId?: string }) {
  return (
    <div className="kt-chip flex-1 px-3 py-2 text-center" data-testid={testId}>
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
export function StageBackdrop({ image: given, phase = null }: { image: string | null; phase?: StagePhase }) {
  // R9: hinter der Bühne nur noch Partikelfreies — Freisteller und neutrales
  // Ersatzbild tragen dort nichts bei, die Bühne bleibt beim Lichtschein.
  const image = given && !isCutoutUrl(given) && given !== NEUTRAL_IMAGE ? given : null
  const glow = phase === 'work' ? 'var(--k-green)' : phase === 'warn' ? 'var(--k-signal-note)' : null
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" data-glow={glow ? phase : undefined}>
      {image && <img src={image} alt="" decoding="async" className="size-full object-cover opacity-[0.09] [mask-image:linear-gradient(180deg,#000,transparent_62%)]" />}
      {glow && <div className="absolute inset-0" style={{ background: `radial-gradient(120% 55% at 50% 104%, color-mix(in oklab, ${glow} 24%, transparent), transparent 72%)` }} />}
    </div>
  )
}

/**
 * Ring der Bühne mit Glasscheibe (`.kt-ring`): Bogen nur mit echtem Anteil
 * (erledigte/gesamte Sätze, verbleibende/gesamte Pause oder Phase). Ohne
 * bekanntes Ganzes (`fraction` null) bleibt allein die runde Glasfläche —
 * keine Spur, kein Bogen, keine Fortschrittsaussage. Bedienelemente legt der
 * Aufrufer über `controls` in die Ecken (`kt-at-start`, `kt-at-end`) oder an
 * den unteren Rand der Scheibe (`kt-at-bottom`).
 */
export function StageRing({ fraction, children, controls, className }: { fraction: number | null; children: ReactNode; controls?: ReactNode; className?: string }) {
  const open = fraction == null || !Number.isFinite(fraction)
  return (
    <div className={cn('k-stage-ring kt-ring', className)} data-open={open ? '' : undefined}>
      <KydonArc fraction={open ? null : fraction} variant="timer" dot />
      <div className="kt-face">{children}</div>
      {controls}
    </div>
  )
}

/**
 * Vorschau «Als Nächstes»: kleine geschwungene Karte mit Bild. Nur Anzeige,
 * keine Taste (die Bühnen haben höchstens sechs Bedienelemente). Der Name
 * (höchstens zwei Zeilen) steht oben; Satz und Last folgen in einer eigenen
 * Zeile, jede Angabe unteilbar (R10.4: «92,5 kg × 5» und «Satz 2 von 3»
 * brechen nie in der Mitte). Der volle Text steht im `title`.
 */
export function StageNext({ label, name, image, testId, nameTestId, className }: { label: string; name: string; image?: string | null; testId?: string; nameTestId?: string; className?: string }) {
  const [head, ...meta] = name.split(' · ')
  return (
    <div className={cn('kt-next flex items-center gap-3', className)} data-testid={testId}>
      {image && <img {...pictureProps(image, 64)} alt="" decoding="async" className="kt-photo kt-next-img" />}
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] leading-tight text-ink-secondary">{label}</p>
        <div title={name} data-testid={nameTestId}>
          <p className="mt-0.5 line-clamp-2 text-[16px] leading-snug font-semibold text-ink hyphens-auto [overflow-wrap:break-word]">{head}</p>
          {meta.length > 0 && (
            <p className="mt-0.5 text-[14px] leading-snug font-medium text-ink-secondary">
              {meta.map((m, i) => <span key={i}>{i > 0 && <span aria-hidden> · </span>}<span className="whitespace-nowrap">{m}</span></span>)}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
