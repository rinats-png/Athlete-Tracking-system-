import { HatchPattern, useHatchId } from '@/components/charts/marks'

/**
 * Das Netz für Entwicklung und Zielerreichung.
 *
 * Wie beim Leistungsprofil verbindet nichts zwei Achsen: es sind getrennte
 * Fähigkeiten, eine Fläche behauptete eine gemeinsame Grösse. Die Achsen
 * tragen nur Nummern; Namen und Werte stehen als Liste darunter und sind
 * damit auch bei 320 px und ohne Bild vollständig lesbar.
 */
export interface Spoke {
  id: string
  /** 0–1 vom Mittelpunkt; null ohne Wert. */
  level: number | null
  /** Zeichen am Ende des Strahls — die Aussage hängt nie nur an Farbe oder Länge. */
  mark?: string
  /** Ungemessen (schraffiert) oder gemessen ohne Aussage (gepunktet). */
  kind: 'value' | 'open' | 'missing'
}

const SIZE = 260
const C = SIZE / 2
const R = 92

export function BezugsNetz({ spokes, rings, label }: { spokes: Spoke[]; rings: number[]; label: string }) {
  const hatch = useHatchId()
  const n = Math.max(1, spokes.length)
  const at = (angle: number, fraction: number) => ({ x: C + Math.cos(angle) * R * fraction, y: C + Math.sin(angle) * R * fraction })

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto block w-full max-w-[320px]" role="img" aria-label={label}>
      <HatchPattern id={hatch} />
      {rings.map((ring) => (
        <circle key={ring} cx={C} cy={C} r={R * ring} fill="none" stroke="var(--line-strong)" strokeWidth={0.8} />
      ))}
      {spokes.map((spoke, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n
        const end = at(angle, 1)
        const num = at(angle, 1.24)
        const a = at(angle - 0.16, 1)
        const b = at(angle + 0.16, 1)
        const point = spoke.kind === 'value' && spoke.level != null ? at(angle, Math.max(0.04, Math.min(1, spoke.level))) : null
        return (
          <g key={spoke.id} data-testid={`netz-${spoke.id}`} data-kind={spoke.kind}>
            {spoke.kind === 'missing' && <path d={`M${C},${C} L${a.x},${a.y} A${R},${R} 0 0 1 ${b.x},${b.y} Z`} fill={`url(#${hatch})`} />}
            <line x1={C} y1={C} x2={end.x} y2={end.y} stroke="var(--line-strong)" strokeWidth={0.8} strokeDasharray={spoke.kind === 'open' ? '2 4' : undefined} />
            {point && (
              <>
                <line x1={C} y1={C} x2={point.x} y2={point.y} stroke="var(--series-1)" strokeWidth={4} strokeLinecap="round" />
                <circle cx={point.x} cy={point.y} r={spoke.mark ? 9 : 4.5} fill="var(--surface)" stroke="var(--series-1)" strokeWidth={2} />
                {spoke.mark && (
                  <text x={point.x} y={point.y + 4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--ink)">{spoke.mark}</text>
                )}
              </>
            )}
            <text x={num.x} y={num.y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--ink-secondary)">{i + 1}</text>
          </g>
        )
      })}
    </svg>
  )
}
