/**
 * Formbausteine des Redesigns (docs/redesign.md, Referenzen 63461/63462).
 *
 * Reine Gestalt: Kontur, Ring und Welle sind dekoratives SVG. Lesbare Zeit,
 * Werte, Beschriftung und Bedienung stellt immer der Aufrufer im HTML bereit
 * — nie als Bild. Die Dekoration fängt keine Berührung ab (pointer-events
 * none) und bleibt bei erzwungenen Farben und im Druck aus (theme.css).
 */
import { useId, type CSSProperties, type ReactNode } from 'react'

/** Geometrie in relativen Koordinaten. IDs müssen für mehrere Karten eindeutig sein. */
function useKey() {
  return 'kd-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
}

/** Reine Grafik. Die sprechende Zeit, Einheit und die Pausentaste gehören ins HTML.
 * fraction ist der Anteil des sichtbaren Bogens, bei einer Satzpause left / total.
 * Bei unbekanntem Ziel keine Fortschrittsaussage und kein erfundener Nenner.
 */
export function KydonArc({ fraction, variant = 'timer', dot = false }: {
  fraction: number | null
  variant?: 'timer' | 'activity' | 'nutrition'
  dot?: boolean
}) {
  const id = useKey()
  if (fraction == null || !Number.isFinite(fraction)) return null
  const p = Math.min(1, Math.max(0, fraction))
  const width = variant === 'timer' ? 5.6 : 7
  const angle = 2 * Math.PI * p
  const yellow = variant === 'nutrition'
  const green = variant === 'activity'
  const first = yellow ? 'var(--k-signal-note)' : green ? 'var(--k-green)' : 'var(--k-ring-1)'
  const middle = yellow ? 'var(--k-signal-note)' : green ? 'var(--k-halo)' : 'var(--k-ring-2)'
  const last = green || yellow ? 'var(--k-green)' : 'var(--k-ring-3)'
  return (
    <svg className="k-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="86" y1="8" x2="22" y2="84">
          <stop stopColor={first} />
          <stop offset=".45" stopColor={middle} />
          <stop offset="1" stopColor={last} />
        </linearGradient>
        <radialGradient id={id+'-end'} cx=".35" cy=".2" r=".85">
          <stop stopColor="white" />
          <stop offset=".58" stopColor="var(--k-halo)" />
          <stop offset="1" stopColor={last} />
        </radialGradient>
      </defs>
      <circle data-track="" cx="50" cy="50" r="45" fill="none" stroke="var(--k-track)" strokeWidth={width} />
      {p > 0 && <path data-arc="" d="M50 5 A45 45 0 1 1 50 95 A45 45 0 1 1 50 5" pathLength="1"
        fill="none" stroke={'url(#'+id+')'} strokeWidth={width} strokeDasharray="1 1" strokeDashoffset={1-p}
        strokeLinecap="round" />}
      {dot && p>0 && p<1 && <circle cx={50+45*Math.sin(angle)} cy={50-45*Math.cos(angle)}
        r="4.65" fill={'url(#'+id+'-end)'} stroke="var(--glass-edge)" strokeWidth=".42" />}
    </svg>
  )
}

/** Die Welle ist Dekoration. Für echte Verläufe die vorhandenen Diagramme benutzen. */
export function KydonCurve({ type }: {type: 'focus' | 'week' | 'exercise'}) {
  const id = useKey()
  const wave = type === 'focus'
    ? 'M0 97 C19 103 41 98 57 77 S81 21 91 19 Q98 18 100 34'
    : type === 'week'
    ? 'M0 90 C12 103 18 69 31 77 S44 92 54 79 S64 68 75 70 C87 72 88 39 100 29'
    : 'M0 96 C29 101 45 99 58 89 S78 68 88 77 Q97 84 100 74'
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false" aria-hidden="true" className="k-curve">
    <defs>
      <linearGradient id={id} x1="0" x2="1" y1=".8" y2=".3">
        <stop stopColor="var(--k-halo)" stopOpacity=".25" />
        <stop offset=".7" stopColor="var(--k-wave)" />
        <stop offset="1" stopColor="var(--k-halo)" stopOpacity=".85" />
      </linearGradient>
    </defs>
    <path d={wave+' L100 105 H0 Z'} fill={'url(#'+id+')'} style={{ opacity:'var(--k-opacity)' }} />
    <path d={wave} fill="none" stroke="var(--glass-edge)" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
  </svg>
}

/** Wahlweise Innenwelle (Hell) oder fallende Oberkante (Dunkel).
 * Hintergrund beschnitten, Inhalt und Fokusring bleiben unbeschnitten.
 * Aktion rechts unten separat und kontrastfest anordnen.
 */
export function KydonFocus({ dark, children, className = '' }: {dark: boolean, children: ReactNode, className?: string}) {
  const id = useKey()
  const outline = dark
    ? 'M0 .42 Q0 0 .19 0 C.4 0 .51 .13 .73 .22 C.96 .31 1 .35 1 .63 V.82 Q1 1 .89 1 H.14 Q0 1 0 .74 Z'
    : 'M0 .27 Q0 0 .16 0 H.34 C.55 0 .66 .22 .87 .15 Q1 .12 1 .42 V.77 Q1 1 .89 1 H.14 Q0 1 0 .74 Z'
  const bottom = dark ? 'M0 99 C26 99 35 103 49 95 S65 80 77 88 S91 103 100 97' : null
  return <div className={'k-sculpt '+className} style={{'--k-clip':'url(#'+id+')'} as CSSProperties}>
    <svg width="0" height="0" style={{position:'absolute'}} aria-hidden="true" focusable="false">
      <defs><clipPath id={id} clipPathUnits="objectBoundingBox"><path d={outline}/></clipPath></defs>
    </svg>
    <svg className="k-curve" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={outline} stroke="var(--glass-edge)" strokeWidth="1.1" vectorEffect="non-scaling-stroke" fill="none"/>
    </svg>
    {bottom ? <svg className="k-curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><linearGradient id={id+'-field'} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="var(--k-halo)" stopOpacity=".84"/><stop offset="1" stopColor="var(--k-wave)" stopOpacity=".13"/>
      </linearGradient></defs>
      <path d={bottom+' V104 H0 Z'} fill={'url(#'+id+'-field)'} />
    </svg> : <KydonCurve type="focus" />}
    {children}
  </div>
}
