import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronLeft, Layers, Minus, Plus, Repeat, Weight } from 'lucide-react'
import { useTheme } from '@/lib/theme'
import { formatAmount } from '@/lib/format'
import { pictureProps } from '@/data/exerciseImages'
import { useLocale } from '@/features/shared/useLocale'
import { cn } from '@/lib/utils'
import { LAND_BIG, LAND_HIDE, LockButton, LockLayer, STAGE_BTN, STAGE_COL, STAGE_ICON, STAGE_SCENE, StageNext, StagePortal, StageRing, StageTotal } from './Stage'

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
 *
 * GESTALT (R6, 63461/63462): Ring mit Glasscheibe; − und + sitzen in den
 * freien unteren Ecken des Ringfelds. Darunter die Übungskarte mit
 * geschwungener Unterkante und Lichtlinie (`.kt-card`): dunkel Bild, Name,
 * Ziel und Gewicht (Vorlage rechts), hell Bild und die Dreierzeile Wdh. ·
 * Gewicht · Satz (Vorlage links). Dann «Als Nächstes» als kleine Bildkarte.
 * Keine Kürzung mit Auslassungspunkten: Namen umbrechen auf höchstens zwei
 * Zeilen, der volle Name steht im `title`.
 */
export function SetStage({ safety = null, name, order, ofParts, setN, setOf, doneSets, target, kindLabel, image, big, small, step, last, nextName, nextImage = null, elapsedS, onValue, onDone, onClose }: {
  /** Kurzschilder der Sicherheitshinweise; der volle Text steht in der Karte. */
  safety?: string | null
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
  /** `raw`: Unlesbares wörtlich («90kg»), statt einer Zahl. */
  big: { field: Field; value: number | null; raw?: string }
  small: { field: Field; value: number | null; raw?: string } | null
  step: Record<Field, number>
  last: string | null
  nextName: string | null
  /** Bild der nächsten Übung (eigenes oder neutrales Sportbild). */
  nextImage?: string | null
  elapsedS: number | null
  onValue: (field: Field, value: number) => void
  onDone: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  // Werte im Format der Sprache (102,5 statt 102.5).
  const num = (v: number) => formatAmount(v, locale)
  const { resolved } = useTheme()
  const [locked, setLocked] = useState(false)
  const [onSmall, setOnSmall] = useState(false)
  const unit = (f: Field) => (f === 'weightKg' ? 'kg' : f === 'durationS' ? 's' : f === 'distanceM' ? 'm' : '')
  const active = onSmall && small ? small : big
  // Ring: der echte Satzfortschritt der Übung (erledigte Sätze / Sätze) — kein Countdown im Wiederholungsmodus.
  const fraction = setOf > 0 ? doneSets / setOf : null
  const dark = resolved === 'dark'
  const smallButton = small && (
    <button type="button" onClick={() => setOnSmall(!onSmall)} aria-pressed={onSmall} aria-label={t('workout.focus.adjust', { field: t(`setlog.f.${small.field}`) })} data-testid={`setlog-stage-${small.field}`} className={cn('readout inline-flex min-h-12 min-w-12 items-baseline justify-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[22px] leading-none font-semibold tabular-nums text-ink', onSmall ? 'kt-picked' : 'bg-transparent')}>
      {small.raw ?? (small.value != null ? num(small.value) : '–')}
      <span className="text-[13px] font-normal text-ink-secondary">{unit(small.field) || t(`setlog.f.${small.field}`)}</span>
    </button>
  )
  const step1 = (sign: 1 | -1) => onValue(active.field, sign < 0 ? Math.max(0, (active.value ?? 0) - step[active.field]) : (active.value ?? 0) + step[active.field])
  const detail = [target && t('workout.focus.target', { target }), kindLabel].filter(Boolean).join(' · ')
  return (
    <StagePortal>
    <div data-testid="setlog-stage" className={STAGE_SCENE}>
      {/* Kopf (Vorlage): Rückweg, Übung mit Laufzeit, Sperre. */}
      <div className={cn('grid shrink-0 grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2', STAGE_COL)}>
        <button type="button" onClick={onClose} aria-label={t('stage.toCard')} data-testid="setlog-stage-close" className={STAGE_ICON}><ChevronLeft size={22} aria-hidden /></button>
        <div className="min-w-0 text-center">
          <p className="line-clamp-2 text-[clamp(16px,4.6vw,19px)] leading-tight font-semibold text-ink hyphens-auto [overflow-wrap:break-word]" data-testid="setlog-stage-name" title={name}>{name}</p>
          <p className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1.5 text-[13px] text-ink-secondary">
            <span>{t('workout.focus.exercise', { n: order, of: ofParts })}</span>
            {elapsedS != null && <><span aria-hidden>·</span><StageTotal seconds={elapsedS} testId="setlog-stage-elapsed" compact /></>}
          </p>
          {safety && <aside aria-label={t('lib.safetyTitle')} className="mt-0.5 text-[12px] leading-tight text-warning" data-testid="setlog-stage-safety">⚠ {safety}</aside>}
        </div>
        <LockButton onLock={() => setLocked(true)} />
      </div>

      {/* Ring mit Glasscheibe; − und + in den freien Ecken des Ringfelds. */}
      <StageRing
        fraction={fraction}
        className="my-auto shrink-0"
        controls={<>
          <button type="button" aria-label={t('workout.focus.less', { field: t(`setlog.f.${active.field}`) })} onClick={() => step1(-1)} data-testid={`setlog-stage-minus-${active.field}`} className={cn(STAGE_BTN, 'kt-at-start size-14', LAND_HIDE)}><Minus size={24} aria-hidden /></button>
          <button type="button" aria-label={t('workout.focus.more', { field: t(`setlog.f.${active.field}`) })} onClick={() => step1(1)} data-testid={`setlog-stage-plus-${active.field}`} className={cn(STAGE_BTN, 'kt-at-end size-14', LAND_HIDE)}><Plus size={24} aria-hidden /></button>
        </>}
      >
        <p className="text-[15px] leading-snug text-ink-secondary" data-testid="setlog-stage-set">
          {t('workout.focus.set', { n: setN, of: setOf })}
          {kindLabel && <span className={LAND_HIDE}>{` · ${kindLabel}`}</span>}
        </p>
        <p className={cn('k-value mt-1 min-w-[1.2em] text-ink', onSmall && small && 'opacity-55', LAND_BIG)} data-testid={`setlog-stage-${big.field}`}>
          {big.raw ?? (big.value != null ? num(big.value) : '–')}
          {unit(big.field) && <span className="ml-1 text-[0.32em] text-ink-secondary">{unit(big.field)}</span>}
        </p>
        <p className="mt-1 text-[15px] font-medium text-ink-secondary">{t(`setlog.f.${big.field}`)}</p>
      </StageRing>

      {/* Unter dem Ring: Übungskarte mit geschwungener Unterkante (beide Modi, eigene Gliederung je Vorlage). */}
      <div className={cn('mt-4 shrink-0', STAGE_COL, LAND_HIDE)}>
        <div className="kt-card" data-testid="setlog-stage-card">
          <div className="kt-card-body">
            {dark ? (
              <div className="flex items-center gap-3">
                <span className="relative shrink-0">
                  <img {...pictureProps(image, 92)} alt="" decoding="async" className="kt-photo kt-card-img" data-testid="setlog-stage-image" />
                  {/* Erledigt-Marke der Vorlage: am Bild, damit der Name Platz behält. */}
                  {doneSets > 0 && <span aria-hidden className="kt-done absolute -top-1.5 -right-1.5 grid size-7 place-items-center rounded-full"><Check size={15} /></span>}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[16.5px] leading-snug font-semibold text-ink hyphens-auto [overflow-wrap:break-word]" title={name}>{name}</p>
                  {detail && <p className="mt-0.5 text-[13.5px] leading-snug text-ink-secondary">{detail}</p>}
                </div>
                {smallButton}
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <img {...pictureProps(image, 92)} alt="" decoding="async" className="kt-photo kt-card-img" data-testid="setlog-stage-image" />
                <div className={cn('grid min-w-0 flex-1 items-center', small ? 'grid-cols-3' : 'grid-cols-2')}>
                  <div className="kt-stat">
                    <span className="kt-stat-label"><Repeat size={13} aria-hidden />{t(`setlog.f.${big.field}`)}</span>
                    <span className="kt-stat-value">{target ? target.split(' · ')[0] : (big.raw ?? (big.value != null ? num(big.value) : '–'))}</span>
                  </div>
                  {small && (
                    <div className="kt-stat">
                      <span className="kt-stat-label"><Weight size={13} aria-hidden />{small.field === 'weightKg' ? t('setlog.stage.weight') : t(`setlog.f.${small.field}`)}</span>
                      {smallButton}
                    </div>
                  )}
                  <div className="kt-stat">
                    <span className="kt-stat-label"><Layers size={13} aria-hidden />{t('setlog.stage.set')}</span>
                    <span className="kt-stat-value">{setN} / {setOf}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
          <CardEdge />
        </div>
        {last && <p className="mt-1.5 text-center text-[13.5px] text-ink-secondary">{last}</p>}
        {nextName && <StageNext label={t('workout.rest.next')} name={nextName} image={nextImage} testId="setlog-stage-next" className="kt-next-opt mt-3" />}
      </div>

      <button type="button" onClick={() => { setOnSmall(false); onDone() }} data-testid="setlog-stage-done" className={cn('k-action mt-4 flex min-h-16 shrink-0 items-center justify-center gap-2 text-[18px] font-semibold', STAGE_COL)}>
        <Check size={22} aria-hidden />{t('workout.focus.done')}
      </button>
      {locked && <LockLayer onUnlock={() => setLocked(false)} />}
    </div>
    </StagePortal>
  )
}

/**
 * Geschwungene Unterkante der Übungskarte: die Karte selbst ist per Maske
 * ausgeschnitten (`.kt-card-body`), diese Linie legt das Licht auf die Kante
 * — dunkel grün, hell blattgrün, zum Rand hin auslaufend. Reine Dekoration.
 */
export function CardEdge() {
  const id = 'kt-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg className="kt-card-edge" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + '-line'} x1="0" x2="1" y1="0" y2="0">
          <stop offset=".22" stopColor="var(--kt-line)" stopOpacity="0" />
          <stop offset=".6" stopColor="var(--kt-line)" />
          <stop offset=".86" stopColor="var(--kt-line)" stopOpacity=".7" />
          <stop offset="1" stopColor="var(--kt-line)" stopOpacity=".15" />
        </linearGradient>
        <linearGradient id={id + '-glow'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--kt-line)" stopOpacity="var(--kt-line-glow)" />
          <stop offset="1" stopColor="var(--kt-line)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M30 30 C48 30 56 17.6 69 14.6 C80 12 86 16 95 15.6 L95 30 Z" fill={'url(#' + id + '-glow)'} />
      <path d="M22 29.8 C48 29.8 56 17.6 69 14.6 C80 12 86 16 95 15.6 C98 15.5 100 13 100 9" fill="none" stroke={'url(#' + id + '-line)'} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
