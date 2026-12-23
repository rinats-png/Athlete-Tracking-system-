import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ListOrdered } from 'lucide-react'
import { SET_FORMATS, setFormat, type SetFormat } from '@/data/setFormats'
import { methodSelectable } from '@/domain/methodClass'
import { planMode, statusVisible } from '@/domain/planMode'
import { adviceMode } from '@/lib/adviceMode'
import { MethodClassInfo } from '@/features/shared/MethodClassInfo'
import { currentFormat, repTotal, type FormatRow } from '@/domain/setFormats'
import { cn } from '@/lib/utils'

/**
 * Satzform einer Übung wählen (`domain/setFormats.ts`): ein Knopf, eine Reihe
 * Auswahl, ein Satz dazu und die Einordnung der gewählten Form. Nur
 * experimentelle Methoden wären an die Vorschau gebunden; eine schon gewählte
 * bleibt in jedem Bau lesbar und aufhebbar.
 */
export function SetFormatPicker({ index, rows, onPick }: { index: number; rows: FormatRow[]; onPick: (f: SetFormat | null) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const picked = setFormat(currentFormat(rows))
  const formats = SET_FORMATS.filter((f) => methodSelectable(f.klass, planMode(import.meta.env?.VITE_TRAINING_PLAN)))
  /** Eine ungeprüfte Form schlägt keine Last vor (Regel 11): die leichteren Stufen gehen ohne Anteil weiter. */
  const pick = (f: SetFormat) => onPick(statusVisible(f.status, adviceMode()) ? f : { ...f, steps: f.steps.map((s) => (s.share != null ? { ...s, share: 0 } : s)) })
  // Der Satz folgt den Zeilen: trägt eine einen Anteil, war die Last ein Vorschlag.
  const suggested = rows.some((r) => !!r.share)
  const chip = (on: boolean) => cn('min-h-11 rounded-pill border px-3 text-[13px]', on ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')
  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid={`setfmt-open-${index}`} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] text-accent-text">
        <ListOrdered size={14} aria-hidden />{picked ? t('setlog.format.current', { name: t(`setlog.format.name.${picked.id}`) }) : t('setlog.format.title')}
      </button>
      {open && (
        <div role="group" aria-label={t('setlog.format.title')} className="mt-1 flex flex-wrap gap-1.5" data-testid={`setfmt-list-${index}`}>
          <button type="button" aria-pressed={!picked} onClick={() => onPick(null)} data-testid={`setfmt-${index}-none`} className={chip(!picked)}>{t('setlog.format.none')}</button>
          {formats.map((f) => (
            <button key={f.id} type="button" aria-pressed={picked?.id === f.id} onClick={() => pick(f)} data-testid={`setfmt-${index}-${f.id}`} className={chip(picked?.id === f.id)}>{t(`setlog.format.name.${f.id}`)}</button>
          ))}
        </div>
      )}
      {picked && (
        <div className="mt-1">
          <p className="text-[12px] text-ink-secondary" data-testid={`setfmt-about-${index}`}>
            {t(`setlog.format.about.${picked.id}${picked.id === 'drop_sets' && !suggested ? '_own' : ''}`)} {t(picked.id === 'gvt_10x10' || picked.id === 'volume_5x10' ? 'setlog.format.ownPlain' : 'setlog.format.own')}
          </p>
          <MethodClassInfo key={picked.id} name={t(`setlog.format.name.${picked.id}`)} method={picked} testId={`setfmt-class-${index}`} className="mt-1" />
        </div>
      )}
    </div>
  )
}

/** «86 von 100 Wiederholungen»: Summe ohne Urteil; erst ab dem ersten erledigten Satz. */
export function RepTotalLine({ index, rows, goal }: { index: number; rows: FormatRow[]; goal: number | null }) {
  const { t } = useTranslation()
  const work = rows.filter((r) => r.kind !== 'warmup')
  if (!work.some((r) => r.done) || !(work.some((r) => r.fmt) || work.length >= 5)) return null
  const sum = repTotal(rows, goal)
  if (sum.done === 0 && sum.open === 0) return null
  return (
    <p className="mt-1 text-[13px]" data-testid={`setlog-total-${index}`}>
      {sum.plan != null ? t('setlog.format.totalOf', { done: sum.done, plan: sum.plan }) : t('setlog.format.total', { done: sum.done })}
      {sum.open > 0 && <span className="ml-2 text-warning">{t('setlog.format.missing', { count: sum.open })}</span>}
    </p>
  )
}
