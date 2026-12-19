import { cn } from '@/lib/utils'

/** Geometrie der Vier-Kachel-Marke (R7-Tafeln, in R8 verbindlich): vier
 *  gerundete, schräg gestellte Kacheln im 32er-Raster; die rechte obere
 *  trägt den Akzent. Dieselben Maße in `public/favicon.svg`,
 *  `landing/index.html` und `scripts/appIcons.mjs`. */
export const KACHELN: ReadonlyArray<{ x: number; y: number; akzent?: boolean }> = [
  { x: 7.6, y: 6 },
  { x: 19.1, y: 6, akzent: true },
  { x: 7.6, y: 17.1 },
  { x: 19.1, y: 17.1 },
]

/**
 * Bild- und Wortmarke für Kopf der App und die Flächen davor (Anmeldung,
 * Sequenz, Bestandswahl). Vier-Kachel-Marke: hell Graphit mit grüner,
 * dunkel Silber mit Champagner-Akzentkachel — die Farben kommen aus
 * `--k-logo`/`--k-logo-accent` (theme.css), die Form bleibt gleich
 * (docs/redesign.md «Logo»). Die frühere Puls-Kachel liegt in der
 * Git-Geschichte (Commit 3235336) als Rückfall.
 */
export function BrandMark({ size = 30, className, label = true }: { size?: number; className?: string; label?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0" data-marke="vier-kachel">
        <g transform="translate(2.65 0) skewX(-17)">
          {KACHELN.map((k) => (
            <rect
              key={`${k.x}-${k.y}`}
              x={k.x}
              y={k.y}
              width="10"
              height="9.6"
              rx="3.4"
              fill={k.akzent ? 'var(--k-logo-accent, #16A34A)' : 'var(--k-logo, #2A2E35)'}
            />
          ))}
        </g>
      </svg>
      {label && (
        <span className="font-semibold tracking-[0.2em] text-ink" style={{ fontSize: Math.round(size * 0.63) }}>
          KYDON
        </span>
      )}
    </span>
  )
}
