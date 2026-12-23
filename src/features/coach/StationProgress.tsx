import { useTranslation } from 'react-i18next'

/** Bis so viele Personen steht je Person ein Segment, darüber drei Anteile. */
const SEGMENTS = 40

/**
 * Fortschritt einer Station: gemessen grün, offen orange, ausgelassen und
 * abwesend grau. Die Zahlen stehen immer als Text darunter — die Farbe ist
 * nie die einzige Angabe.
 */
export function StationProgress({ measured, open, skipped, absent }: { measured: number; open: number; skipped: number; absent: number }) {
  const { t } = useTranslation()
  const total = measured + open + skipped + absent
  const parts = [
    [measured, 'var(--k-progress)'],
    [open, 'var(--k-signal-note)'],
    [skipped + absent, 'var(--k-progress-track)'],
  ] as const
  return (
    <div data-testid="station-progress">
      {total > 0 && (
        <div aria-hidden className="flex gap-[3px]">
          {total <= SEGMENTS
            ? parts.flatMap(([count, color], p) => Array.from({ length: count }, (_, i) => <i key={`${p}-${i}`} className="h-2.5 min-w-0 flex-1 rounded-pill" style={{ background: color }} />))
            : parts.map(([count, color], p) => count > 0 && <i key={p} className="h-2.5 rounded-pill" style={{ background: color, flexGrow: count, flexBasis: 0, minWidth: 6 }} />)}
        </div>
      )}
      <p className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[14px] tabular-nums">
        <strong className="mr-auto font-bold">{t('testDay.countMeasured', { count: measured })}</strong>
        <span>{t('testDay.countOpen', { count: open })}</span>
        {skipped > 0 && <span>{t('testDay.countSkipped', { count: skipped })}</span>}
        {absent > 0 && <span>{t('testDay.countAbsent', { count: absent })}</span>}
      </p>
    </div>
  )
}
