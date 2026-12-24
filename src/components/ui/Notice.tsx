import type { ReactNode } from 'react'
import { Info, OctagonAlert, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

const TONES = {
  info: { icon: Info, cls: 'bg-[var(--k-tone-ok)] text-[color:var(--k-tone-ok-ink)]' },
  note: { icon: Info, cls: 'bg-[var(--k-tone-note)] text-[color:var(--k-tone-note-ink)]' },
  stop: { icon: OctagonAlert, cls: 'bg-[var(--k-tone-stop)] text-[color:var(--k-tone-stop-ink)]' },
}

/** Hinweisfläche (Kit «note»): Zeichen und kurzer Text. `alert`, wenn sie als Antwort auf eine Handlung erscheint. */
export function Notice({ tone = 'note', title, children, alert = false, className, testId }: { tone?: keyof typeof TONES; title?: ReactNode; children: ReactNode; alert?: boolean; className?: string; testId?: string }) {
  const { icon: Icon, cls } = TONES[tone]
  return (
    <div role={alert ? 'alert' : undefined} data-testid={testId} className={cn('flex gap-2.5 rounded-[var(--radius-card)] p-[17px] text-[13px] leading-[1.37] forced-colors:border', cls, className)}>
      <Icon size={18} aria-hidden className="mt-px shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="mb-1 text-[14px] font-[690]">{title}</p>}
        {children}
      </div>
    </div>
  )
}

/**
 * Sicherheitsblock vor einer Belastung, gegliedert in Abschnitte
 * (Voraussetzungen, Abbruch …). Kritisches steht zuerst; ein wortgleicher Satz
 * erscheint nur einmal.
 *
 * Er ist absichtlich NICHT aufklappbar: Warnungen stehen vor dem Start offen
 * da. Wortlaut und Auswahl kommen unverändert vom Aufrufer.
 */
export function SafetyBlock({ title, sections, children, className, testId = 'safety-block' }: {
  title: string
  sections: { title?: string; critical?: boolean; items: string[] }[]
  children?: ReactNode
  className?: string
  testId?: string
}) {
  const seen = new Set<string>()
  const fresh = (item: string) => {
    const key = item.trim()
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  }
  const shown = [...sections.filter((s) => s.critical), ...sections.filter((s) => !s.critical)]
    .map((s) => ({ ...s, items: s.items.filter(fresh) }))
    .filter((s) => s.items.length > 0)
  if (shown.length === 0 && !children) return null
  return (
    <section aria-label={title} data-testid={testId} className={cn('overflow-hidden rounded-[var(--radius-card)] bg-[var(--k-tone-note)] text-[13px] leading-[1.45] text-[color:var(--k-tone-note-ink)] forced-colors:border', className)}>
      <h2 className="k-h3 flex items-center gap-2.5 px-[17px] pt-[15px] pb-3"><TriangleAlert size={18} aria-hidden className="shrink-0" />{title}</h2>
      {shown.map((s, i) => (
        <div key={i} className={cn('px-[17px] pb-[15px]', s.critical && 'mb-[15px] bg-[var(--k-tone-stop)] py-3 text-[color:var(--k-tone-stop-ink)]')}>
          {s.title && <h3 className="mb-1.5 flex items-center gap-2 text-[14px] font-[690]">{s.critical && <OctagonAlert size={16} aria-hidden className="shrink-0" />}{s.title}</h3>}
          <ul className="list-disc space-y-1 pl-[18px]">
            {s.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ))}
      {children && <div className="px-[17px] pb-[15px]">{children}</div>}
    </section>
  )
}
