import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Schmaler Fortschrittsbalken (6 px). Die Zahl steht immer als Text daneben; ohne `label` ist er Schmuck. */
export function ProgressBar({ done, total, label, className }: { done: number; total: number; label?: string; className?: string }) {
  const share = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0
  return (
    <div
      {...(label ? { role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': done } : { 'aria-hidden': true })}
      className={cn('h-1.5 overflow-hidden rounded-pill bg-[var(--k-progress-track)] forced-colors:border', className)}
    >
      <span className="block h-full rounded-pill bg-[var(--k-progress)] forced-colors:bg-[CanvasText]" style={{ width: `${share * 100}%` }} />
    </div>
  )
}

/** Fortschrittskarte: «Kerntests im Judo 5 / 6», Balken, was noch offen ist. */
export function ProgressCard({ title, done, total, note, className, testId }: { title: string; done: number; total: number; note?: ReactNode; className?: string; testId?: string }) {
  return (
    <div className={cn('panel min-w-0 p-[17px] lg:p-[23px]', note && '!pb-2.5', className)} data-testid={testId}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="k-h3 min-w-0 text-ink">{title}</h3>
        <span className="shrink-0 text-[14px] font-[690] text-ink tabular-nums">{done} / {total}</span>
      </div>
      <ProgressBar done={done} total={total} label={title} className="mt-[13px] mb-2" />
      {note && <p className="k-small">{note}</p>}
    </div>
  )
}

const METER = { ok: 'var(--k-meter-ok)', check: 'var(--k-meter-check)', due: 'var(--k-meter-due)' }

/**
 * Stand einer Gruppe in EINER kompakten Karte (Messstand): Titel, Anzahl,
 * Balken und die drei Zähler (aktuell, zu prüfen, überfällig). Jeder Teil steht
 * mit Zahl und Wort da; der Balken wiederholt es nur fürs Auge.
 */
export function StatusMeter({ title, total, parts, note, noteTestId, className, testId }: {
  title: string
  /** Rechts oben: «5 Athleten». */
  total?: ReactNode
  parts: { tone: keyof typeof METER; count: number; label: string }[]
  /** Vorbehalt in der Karte, unter den Zählern. */
  note?: string
  noteTestId?: string
  className?: string
  testId?: string
}) {
  return (
    <div className={cn('panel min-w-0 p-[17px] lg:p-[23px]', note && '!pb-2.5', className)} data-testid={testId}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="k-h3 text-ink">{title}</h2>
        {total && <span className="k-small">{total}</span>}
      </div>
      <div aria-hidden className="my-3.5 flex h-2 gap-[3px] overflow-hidden rounded-pill bg-[var(--k-progress-track)]">
        {parts.filter((p) => p.count > 0).map((p) => <span key={p.tone} className="min-w-2" style={{ flexGrow: p.count, background: METER[p.tone] }} />)}
      </div>
      <ul className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-[14px] leading-[1.37]">
        {parts.map((p) => (
          <li key={p.tone} className={cn('flex items-center gap-1.5', p.count > 0 ? 'font-[690] text-ink' : 'text-ink-secondary')}>
            <span aria-hidden className="size-2 shrink-0 rounded-full forced-colors:border" style={{ background: METER[p.tone] }} />
            <span>{p.count} {p.label}</span>
          </li>
        ))}
      </ul>
      {note && <p className="mt-1.5 text-[0.6875rem] leading-snug text-ink-secondary" data-testid={noteTestId}>{note}</p>}
    </div>
  )
}
