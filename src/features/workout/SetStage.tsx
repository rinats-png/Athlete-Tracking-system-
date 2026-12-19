import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronLeft, Layers, Minus, Plus, Repeat, Weight } from 'lucide-react'
import { KydonArc } from '@/components/kydon/KydonFormen'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { LAND_BIG, LAND_HIDE, LockButton, LockLayer, StageTotal } from './Stage'

type Field = 'weightKg' | 'reps' | 'durationS' | 'distanceM' | 'rir' | 'rpe'

/**
 * Kraft im Vollbild (Ansatz A, «Satz läuft»): oben das Bild der Übung, in
 * der Mitte riesig die Wiederholungen (oder Zeit, Strecke), darunter das
 * Gewicht. «Satz fertig» startet die Pause (`RestRing`). Zurück zur Karte
 * (Ansatz C) mit ✕ — beide zeigen denselben Satz.
 *
 * REDUZIERT (docs/training-starten.md, A5/A6): Gesamtzeit oben mittig, eine
 * Hauptzahl, eine Nebenzahl, höchstens sechs Bedienelemente (✕, Sperre, −,
 * +, Nebenzahl, «Satz fertig»). Ein Tipp auf die Nebenzahl lässt −/+ sie
 * statt der Hauptzahl verstellen. Kamera, Scheibenrechner und Verlauf stehen
 * in der Karte. Name höchstens zwei Zeilen; im Supersatz nur die aktuelle Übung.
 *
 * Die Bühne rechnet nichts: Werte, Ziel und «letztes Mal» kommen aus dem
 * Satz-Log (`SetLogger`), Änderungen gehen dorthin zurück.
 */
export function SetStage({ name, order, ofParts, setN, setOf, doneSets, target, kindLabel, image, big, small, step, last, nextName, elapsedS, onValue, onDone, onClose }: {
  name: string
  order: number
  ofParts: number
  setN: number
  setOf: number
  doneSets: number
  target: string | null
  kindLabel: string | null
  /** Bild der aktuellen Übung oder ein neutrales Sportbild — nie eine andere Übung (A7). */
  image: string
  big: { field: Field; value: number | null }
  small: { field: Field; value: number | null } | null
  step: Record<Field, number>
  last: string | null
  nextName: string | null
  elapsedS: number | null
  onValue: (field: Field, value: number) => void
  onDone: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { resolved } = useTheme()
  const [locked, setLocked] = useState(false)
  const [onSmall, setOnSmall] = useState(false)
  const unit = (f: Field) => (f === 'weightKg' ? 'kg' : f === 'durationS' ? 's' : f === 'distanceM' ? 'm' : '')
  const active = onSmall && small ? small : big
  // Ring: der echte Satzfortschritt der Übung (erledigte Sätze / Sätze) — kein Countdown im Wiederholungsmodus.
  const fraction = setOf > 0 ? doneSets / setOf : null
  const smallButton = small && (
    <button type="button" onClick={() => setOnSmall(!onSmall)} aria-pressed={onSmall} aria-label={t('workout.focus.adjust', { field: t(`setlog.f.${small.field}`) })} data-testid={`setlog-stage-${small.field}`} className={cn('readout inline-flex min-h-12 items-baseline justify-center gap-1 rounded-[var(--radius-sm)] px-3 text-[24px] leading-none font-semibold tabular-nums text-ink', onSmall ? 'bg-surface-raised ring-2 ring-[var(--focus)]' : 'bg-transparent')}>
      {small.value != null ? small.value : '–'}
      <span className="text-[14px] font-normal text-ink-secondary">{unit(small.field) || t(`setlog.f.${small.field}`)}</span>
    </button>
  )
  return (
    <div data-testid="setlog-stage" className="k-scene fixed inset-0 z-[60] flex flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      {/* Kopf (Vorlage): Rückweg, Übung mit Laufzeit, Sperre. */}
      <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2">
        <button type="button" onClick={onClose} aria-label={t('stage.toCard')} data-testid="setlog-stage-close" className="grid size-11 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge)]"><ChevronLeft size={22} aria-hidden /></button>
        <div className="min-w-0 text-center">
          <p className="line-clamp-2 text-[18px] leading-tight font-semibold text-ink" data-testid="setlog-stage-name">{name}</p>
          <p className="mt-0.5 flex items-center justify-center gap-1.5 text-[13px] text-ink-secondary">
            {t('workout.focus.exercise', { n: order, of: ofParts })}
            {elapsedS != null && <><span aria-hidden>·</span><StageTotal seconds={elapsedS} testId="setlog-stage-elapsed" /></>}
          </p>
        </div>
        <LockButton onLock={() => setLocked(true)} />
      </div>

      {/* Freier Ring, Zahl dominant; −/+ verstellen die gewählte Zahl. */}
      <div className="k-stage-ring my-auto">
        <KydonArc fraction={fraction} variant="timer" dot />
        {fraction == null && <span aria-hidden className="absolute inset-[2.8%] rounded-full border-[5px] border-[var(--k-track)]" />}
        <div className="flex flex-col items-center text-center">
          <p className="text-[15px] text-ink-secondary" data-testid="setlog-stage-set">
            {t('workout.focus.set', { n: setN, of: setOf })}
            {kindLabel && ` · ${kindLabel}`}
            {target && ` · ${t('workout.focus.target', { target })}`}
          </p>
          <p className={cn('k-value mt-1 min-w-[1.2em] text-ink', onSmall && small && 'opacity-55', LAND_BIG)} data-testid={`setlog-stage-${big.field}`}>
            {big.value ?? '–'}
            {unit(big.field) && <span className="ml-1 text-[0.32em] text-ink-secondary">{unit(big.field)}</span>}
          </p>
          <p className="mt-1 text-[15px] text-ink-secondary">{t(`setlog.f.${big.field}`)}</p>
          <div className={cn('mt-3 flex gap-4', LAND_HIDE)}>
            <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${active.field}`) })} onClick={() => onValue(active.field, Math.max(0, (active.value ?? 0) - step[active.field]))} data-testid={`setlog-stage-minus-${active.field}`} className="grid size-14 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]"><Minus size={24} aria-hidden /></button>
            <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${active.field}`) })} onClick={() => onValue(active.field, (active.value ?? 0) + step[active.field])} data-testid={`setlog-stage-plus-${active.field}`} className="grid size-14 place-items-center rounded-full border border-glass-border bg-glass-strong text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]"><Plus size={24} aria-hidden /></button>
          </div>
        </div>
      </div>

      {/* Unter dem Ring: hell die kurze Dreierzeile, dunkel die breite Übungsfläche (Vorlage). */}
      <div className={cn('mb-3', LAND_HIDE)}>
        {resolved === 'dark' ? (
          <div className="k-glass k-exercise relative flex items-center gap-3 overflow-hidden p-3">
            <img src={image} alt="" decoding="async" className="size-[72px] shrink-0 rounded-[var(--radius-sm)] object-cover" data-testid="setlog-stage-image" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold text-ink">{name}</p>
              <p className="text-[14px] text-ink-secondary">{[target && t('workout.focus.target', { target }), t('workout.focus.set', { n: setN, of: setOf })].filter(Boolean).join(' · ')}</p>
            </div>
            {smallButton}
            {doneSets > 0 && <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--k-green)_22%,transparent)] text-[var(--good)]"><Check size={18} /></span>}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <div className="k-glass flex flex-col items-center justify-center rounded-[var(--radius-md)] px-2 py-2.5">
              <span className="flex items-center gap-1 text-[13px] text-ink-secondary"><Repeat size={14} aria-hidden />{t(`setlog.f.${big.field}`)}</span>
              <span className="mt-0.5 text-[22px] leading-tight font-semibold tabular-nums text-ink">{target ? target.split(' · ')[0] : big.value ?? '–'}</span>
            </div>
            <div className="k-glass flex flex-col items-center justify-center rounded-[var(--radius-md)] px-1 py-1.5">
              {small ? <><span className="flex items-center gap-1 text-[13px] text-ink-secondary"><Weight size={14} aria-hidden />{small.field === 'weightKg' ? t('setlog.stage.weight') : t(`setlog.f.${small.field}`)}</span>{smallButton}</> : <img src={image} alt="" decoding="async" className="size-12 rounded-[var(--radius-sm)] object-cover" data-testid="setlog-stage-image" />}
            </div>
            <div className="k-glass flex flex-col items-center justify-center rounded-[var(--radius-md)] px-2 py-2.5">
              <span className="flex items-center gap-1 text-[13px] text-ink-secondary"><Layers size={14} aria-hidden />{t('setlog.stage.set')}</span>
              <span className="mt-0.5 text-[22px] leading-tight font-semibold tabular-nums text-ink">{setN} / {setOf}</span>
            </div>
            {small && <img src={image} alt="" decoding="async" className="hidden" data-testid="setlog-stage-image" />}
          </div>
        )}
        {last && <p className="mt-2 text-center text-[14px] text-ink-secondary">{last}</p>}
      </div>

      <button type="button" onClick={() => { setOnSmall(false); onDone() }} data-testid="setlog-stage-done" className="k-action flex min-h-16 w-full items-center justify-center gap-2 text-[18px] font-semibold">
        <Check size={22} aria-hidden />{t('workout.focus.done')}
      </button>
      {nextName && <p className={cn('mt-3 truncate text-center text-[14px] text-ink-secondary', LAND_HIDE)} data-testid="setlog-stage-next">{t('stage.nextExercise', { name: nextName })}</p>}
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
  )
}
