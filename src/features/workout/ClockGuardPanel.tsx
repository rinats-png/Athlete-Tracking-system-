import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { ClockBlock, ClockGuard } from '@/domain/clockGuard'
import { cn } from '@/lib/utils'

/** Antworten vor dem Start einer Vorlage mit Startsperre; nur im Bildschirm, nie gespeichert. */
export interface GuardAnswers {
  saidPain: boolean | null
  confirmed: boolean
}
export const NO_ANSWERS: GuardAnswers = { saidPain: null, confirmed: false }

/** Abbruchzeichen, Rückfrage und Bestätigung vor dem Start (`domain/clockGuard.ts`). Die Sperre selbst sitzt in `start()`. */
export function ClockGuardPanel({ guard, block, painKnown, value, onChange, id, ref }: { guard: ClockGuard; block: ClockBlock | null; painKnown: boolean; value: GuardAnswers; onChange: (v: GuardAnswers) => void; id: string; ref: Ref<HTMLDivElement> }) {
  const { t } = useTranslation()
  const closed = block === 'birthDate' || block === 'minor'
  return (
    <div ref={ref} id={id} tabIndex={-1} data-testid="clock-guard" className="mt-4 scroll-mt-4 space-y-3 rounded-2xl border border-warning/60 bg-surface p-4 text-[13px] text-ink-secondary [overflow-wrap:anywhere]">
      <p>{t('prep.warningSigns')} {t('workout.clock.guard.alsoPain')}</p>
      <p>{t('workout.clock.guard.notToday')}</p>
      {!closed && !painKnown && (
        <div role="group" aria-label={t('workout.clock.guard.ask')}>
          <p className="text-ink">{t('workout.clock.guard.ask')}</p>
          <div className="mt-2 flex gap-2">
            {[true, false].map((x) => (
              <button key={String(x)} type="button" aria-pressed={value.saidPain === x} onClick={() => onChange({ ...value, saidPain: x })} data-testid={`clock-guard-pain-${x ? 'yes' : 'no'}`} className={cn('min-h-11 rounded-pill border px-5 text-[14px]', value.saidPain === x ? 'border-accent bg-accent text-accent-ink' : 'border-line')}>
                {t(x ? 'actions.yes' : 'actions.no')}
              </button>
            ))}
          </div>
        </div>
      )}
      {!closed && block !== 'pain' && (
        <label className="flex min-h-11 items-start gap-3 text-[14px] text-ink">
          <input type="checkbox" checked={value.confirmed} onChange={(e) => onChange({ ...value, confirmed: e.target.checked })} data-testid="clock-guard-confirm" className="mt-0.5 size-5 shrink-0" />
          <span>{t(`workout.clock.guard.confirm.${guard}`)}</span>
        </label>
      )}
      <p role="status" className="font-semibold text-ink empty:hidden" data-testid="clock-guard-block">
        {block && t(`workout.clock.guard.block.${block}`)}
      </p>
      {block === 'birthDate' && <Link to="/profil" className="inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">{t('nav.profile')}</Link>}
    </div>
  )
}
