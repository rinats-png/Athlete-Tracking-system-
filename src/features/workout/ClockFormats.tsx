import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { DecimalInput } from '@/components/ui/DecimalInput'
import { CLOCK_FORMATS, clockFormat, type ClockFormatGroup } from '@/data/clockFormats'
import { MASS_LIMITS, type FightSetup } from '@/domain/fightLog'
import { planMode } from '@/domain/planMode'
import { cn } from '@/lib/utils'

const chip = (on: boolean) => cn('min-h-11 rounded-pill border px-4 text-[14px]', on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface')
const GROUPS: ClockFormatGroup[] = ['intervals', 'circuit', 'combat']

/**
 * «Weitere Formate» der Rundenuhr, zugeklappt: sieben Vorlagen genügen den
 * meisten. Unter dem gewählten Format steht in einem Satz, was es ist; die
 * Quelle nur in der Vorschau, solange sie niemand fachlich freigegeben hat.
 */
export function ClockFormats({ preset, onPick }: { preset: string; onPick: (id: string) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const picked = clockFormat(preset)
  const preview = planMode(import.meta.env?.VITE_TRAINING_PLAN) === 'preview'
  return (
    <div className="mt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="clock-more" className="inline-flex min-h-11 items-center gap-1 text-[14px] text-accent-text">
        {t('workout.clock.more')}<ChevronDown size={16} aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      {open && GROUPS.map((g) => {
        const list = CLOCK_FORMATS.filter((f) => f.group === g)
        return list.length === 0 ? null : (
          <div key={g} className="mb-3">
            <p className="label-tag mb-1.5">{t(`workout.clock.group.${g}`)}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t(`workout.clock.group.${g}`)}>
              {list.map((f) => <button key={f.id} type="button" aria-pressed={f.id === preset} onClick={() => onPick(f.id)} data-testid={`clock-preset-${f.id}`} className={chip(f.id === preset)}>{t(`workout.clock.preset.${f.id}`)}</button>)}
            </div>
          </div>
        )
      })}
      {picked && (
        <p className="text-[13px] text-ink-secondary" data-testid="clock-format-about">
          {picked.basis === 'rules' ? t('workout.clock.about.rules', { name: picked.source?.label ?? '' }) : picked.basis === 'own' ? t('workout.clock.about.own') : t(`workout.clock.about.${picked.id}`)}
          {picked.basis === 'practice' && ` ${t('workout.clock.about.practice')}`}
          {preview && picked.basis === 'study' && picked.source && <> <a href={picked.source.url} target="_blank" rel="noopener noreferrer" className="text-accent-text underline underline-offset-2" data-testid="clock-format-source">{t('workout.clock.source', { name: picked.source.label })}</a></>}
        </p>
      )}
    </div>
  )
}

/** Freiwillige Kampfsport-Angaben: Seite oder Auslage, Partner oder Puppe mit Masse. */
export function FightFields({ value, onChange }: { value: FightSetup; onChange: (v: FightSetup) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="clock-fight" className="inline-flex min-h-11 items-center gap-1 text-[14px] text-accent-text">
        {t('workout.clock.fight.title')}<ChevronDown size={16} aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 rounded-2xl bg-surface p-4">
          <div role="group" aria-label={t('workout.clock.fight.sideLabel')}>
            <p className="label-tag mb-1.5">{t('workout.clock.fight.sideLabel')}</p>
            <div className="flex flex-wrap gap-2">
              {(['left', 'right', 'alternate'] as const).map((k) => <button key={k} type="button" aria-pressed={value.side === k} onClick={() => onChange({ ...value, side: value.side === k ? null : k })} data-testid={`clock-side-${k}`} className={chip(value.side === k)}>{t(`workout.clock.fight.side.${k}`)}</button>)}
            </div>
          </div>
          <div role="group" aria-label={t('workout.clock.fight.opponentLabel')}>
            <p className="label-tag mb-1.5">{t('workout.clock.fight.opponentLabel')}</p>
            <div className="flex flex-wrap items-center gap-2">
              {(['partner', 'dummy'] as const).map((k) => <button key={k} type="button" aria-pressed={value.opponent === k} onClick={() => onChange({ ...value, opponent: value.opponent === k ? null : k, massKg: value.opponent === k ? null : value.massKg })} data-testid={`clock-opponent-${k}`} className={chip(value.opponent === k)}>{t(`workout.clock.fight.opponent.${k}`)}</button>)}
              {value.opponent && (
                <label className="flex items-center gap-1.5 text-[14px]">
                  <span className="sr-only">{t('workout.clock.fight.mass')}</span>
                  <DecimalInput value={value.massKg} onValue={(x) => onChange({ ...value, massKg: x })} min={MASS_LIMITS.min} max={MASS_LIMITS.max} data-testid="clock-mass" className="min-h-11 w-20 rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />kg
                </label>
              )}
            </div>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-[14px]">
            <input type="checkbox" checked={value.count} onChange={(e) => onChange({ ...value, count: e.target.checked })} className="size-5" data-testid="clock-count-actions" />
            {t('workout.clock.fight.count')}
          </label>
        </div>
      )}
    </div>
  )
}
