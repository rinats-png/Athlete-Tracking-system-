import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ExternalLink, ListOrdered } from 'lucide-react'
import { SET_FORMATS, setFormat, type SetFormat } from '@/data/setFormats'
import { planMode } from '@/domain/planMode'
import { currentFormat, repTotal, type FormatRow } from '@/domain/setFormats'
import { cn } from '@/lib/utils'

/** Satzform einer Übung wählen (`domain/setFormats.ts`): ein Knopf, eine Reihe Auswahl, ein Satz dazu. */
export function SetFormatPicker({ index, rows, onPick }: { index: number; rows: FormatRow[]; onPick: (f: SetFormat | null) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const picked = setFormat(currentFormat(rows))
  const preview = planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview'
  const chip = (on: boolean) => cn('min-h-11 rounded-pill border px-3 text-[13px]', on ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')
  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid={`setfmt-open-${index}`} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] text-accent-text">
        <ListOrdered size={14} aria-hidden />{picked ? t('setlog.format.current', { name: t(`setlog.format.name.${picked.id}`) }) : t('setlog.format.title')}
      </button>
      {open && (
        <div role="group" aria-label={t('setlog.format.title')} className="mt-1 flex flex-wrap gap-1.5" data-testid={`setfmt-list-${index}`}>
          <button type="button" aria-pressed={!picked} onClick={() => onPick(null)} data-testid={`setfmt-${index}-none`} className={chip(!picked)}>{t('setlog.format.none')}</button>
          {SET_FORMATS.map((f) => (
            <button key={f.id} type="button" aria-pressed={picked?.id === f.id} onClick={() => onPick(f)} data-testid={`setfmt-${index}-${f.id}`} className={chip(picked?.id === f.id)}>{t(`setlog.format.name.${f.id}`)}</button>
          ))}
        </div>
      )}
      {picked && (
        <p className="mt-1 text-[12px] text-ink-secondary" data-testid={`setfmt-about-${index}`}>
          {t(`setlog.format.about.${picked.id}`)} {t('setlog.format.own')}
          {preview && (
            <a href={picked.source.url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex min-h-11 items-center gap-1 text-accent-text underline underline-offset-2" data-testid={`setfmt-source-${index}`}>
              {t('setlog.format.source', { name: picked.source.label })}<ExternalLink size={12} aria-hidden />
            </a>
          )}
        </p>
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
