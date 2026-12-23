import type { CSSProperties, ComponentProps } from 'react'
import { TrendChart } from './TrendChart'

/** Die Verlaufskurve mit den Farbrollen der dunklen Wertkarte. */
const DEEP = {
  '--series-1': 'var(--k-deep-accent)',
  '--line': 'rgb(255 255 255 / 0.18)',
  '--line-strong': 'rgb(255 255 255 / 0.3)',
  '--ink-muted': 'var(--k-deep-soft)',
  '--surface-raised': 'var(--k-deep)',
} as CSSProperties

export function DeepChart({ testId, ...props }: ComponentProps<typeof TrendChart> & { testId?: string }) {
  return (
    <div className="mt-3" style={DEEP} data-testid={testId}>
      <TrendChart {...props} />
    </div>
  )
}
