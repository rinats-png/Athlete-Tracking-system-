import type { ReactNode } from 'react'
import { ScanLine } from 'lucide-react'
import { IconTile } from '@/components/ui/Row'
import { Panel } from '@/components/ui/Panel'
import { cn } from '@/lib/utils'

/** Hinweiskarte des Entwurfs 17B: Zeichen links, Titel und kurzer Text. */
export function InfoCard({ title, icon, children, className, testId }: { title: ReactNode; icon?: ReactNode; children?: ReactNode; className?: string; testId?: string }) {
  return (
    <Panel className={cn('flex flex-wrap items-start gap-3 px-[18px] py-3.5', className)} data-testid={testId}>
      <IconTile>{icon ?? <ScanLine aria-hidden />}</IconTile>
      <div className="min-w-[8rem] flex-1 hyphens-auto [overflow-wrap:anywhere]">
        <h2 className="text-[0.9375rem] leading-snug font-bold">{title}</h2>
        {children && <div className="mt-1 text-[0.8125rem] leading-snug text-ink-secondary">{children}</div>}
      </div>
    </Panel>
  )
}
