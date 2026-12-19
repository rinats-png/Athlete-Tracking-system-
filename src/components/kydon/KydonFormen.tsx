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
  if (variant === 'timer') return <TimerArc id={id} p={p} dot={dot} />
  const width = 7
  const angle = 2 * Math.PI * p
  const yellow = variant === 'nutrition'
  const first = yellow ? 'var(--k-signal-note)' : 'var(--k-green)'
  const middle = yellow ? 'var(--k-signal-note)' : 'var(--k-halo)'
  const last = 'var(--k-green)'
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

/** Punkt auf dem Kreis (Mitte 50/50, Radius r) beim Winkel a, 0 = oben, im Uhrzeigersinn. */
const onCircle = (r: number, a: number) => [50 + r * Math.sin(a), 50 - r * Math.cos(a)] as const
/** Kreisbogen von a0 nach a1 (a1 − a0 < π). */
const arcPath = (r: number, a0: number, a1: number) => {
  const [x0, y0] = onCircle(r, a0)
  const [x1, y1] = onCircle(r, a1)
  return `M${x0.toFixed(3)} ${y0.toFixed(3)}A${r} ${r} 0 0 1 ${x1.toFixed(3)} ${y1.toFixed(3)}`
}
/** Ganzer Bogen als ein Pfad (für Schatten und Glanz), auch über 180°. */
const sweepPath = (r: number, a0: number, a1: number) => {
  const [x0, y0] = onCircle(r, a0)
  const [x1, y1] = onCircle(r, a1)
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M${x0.toFixed(3)} ${y0.toFixed(3)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(3)} ${y1.toFixed(3)}`
}

/**
 * Ring der Trainingsbühnen (63461/63462): vertiefte Spur mit Innen- und
 * Außenkante, darauf der Bogen mit Farbverlauf entlang seiner Länge (vom
 * Anfang zur Endmarke), schmaler Glanz an der lichtzugewandten Seite, ein
 * flacher Schatten darunter und als Endmarke ein kleiner Lichtpunkt.
 * Farben aus den Rollen --k-ring-1…3 (theme.css), Material aus --kt-*
 * (training.css). Kein Weichzeichner, kein Leuchten — nur Verlauf und Kante.
 */
function TimerArc({ id, p, dot }: { id: string; p: number; dot: boolean }) {
  const r = 45
  const w = 5.6
  const end = 2 * Math.PI * p
  // Verlauf entlang des Bogens: kurze Abschnitte, Farbe aus der Lage im Bogen.
  const n = p > 0 ? Math.max(2, Math.ceil(72 * p)) : 0
  const color = (t: number) => t < 0.5
    ? `color-mix(in oklab, var(--k-ring-1) ${Math.round((1 - t * 2) * 100)}%, var(--k-ring-2))`
    : `color-mix(in oklab, var(--k-ring-2) ${Math.round((2 - t * 2) * 100)}%, var(--k-ring-3))`
  const seg = Array.from({ length: n }, (_, i) => {
    const a0 = (end * i) / n
    // Abschnitte überlappen minimal, damit keine Fugen entstehen.
    const a1 = Math.min(end, (end * (i + 1)) / n + (i < n - 1 ? 0.012 : 0))
    return { d: arcPath(r, a0, a1), c: color((i + 0.5) / n) }
  })
  const full = p >= 1
  const [ex, ey] = onCircle(r, end)
  return (
    <svg className="k-ring kt-arc" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        {/* Glanz: oben links hell, nach unten rechts auslaufend (Lichtquelle oben links). */}
        <linearGradient id={id + '-sheen'} gradientUnits="userSpaceOnUse" x1="18" y1="6" x2="82" y2="94">
          <stop stopColor="var(--kt-sheen)" />
          <stop offset=".55" stopColor="var(--kt-sheen)" stopOpacity=".35" />
          <stop offset="1" stopColor="var(--kt-sheen)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id + '-end'} cx=".34" cy=".28" r=".8">
          <stop stopColor="var(--kt-dot-core)" />
          <stop offset=".45" stopColor="var(--kt-dot-mid)" />
          <stop offset="1" stopColor="var(--k-ring-3)" />
        </radialGradient>
      </defs>
      {/* Spur als flache Rinne: Grund, dunkle Innenkante, helle Außenkante. */}
      <circle data-track="" cx="50" cy="50" r={r} fill="none" stroke="var(--kt-track)" strokeWidth={w} />
      <circle data-deco="" cx="50" cy="50" r={r - w / 2 + 0.3} fill="none" stroke="var(--kt-groove-in)" strokeWidth=".6" />
      <circle data-deco="" cx="50" cy="50" r={r + w / 2 - 0.3} fill="none" stroke="var(--kt-groove-out)" strokeWidth=".6" />
      {n > 0 && <>
        {/* Flacher Schatten unter dem Bogen: räumliche Lage ohne Filter. */}
        {full
          ? <circle data-deco="" cx="50" cy="51.2" r={r} fill="none" stroke="var(--kt-arc-shadow)" strokeWidth={w + 1.2} />
          : <path data-deco="" d={sweepPath(r, 0, end)} transform="translate(0 1.2)" fill="none" stroke="var(--kt-arc-shadow)" strokeWidth={w + 1.2} strokeLinecap="round" />}
        {/* Anfangskappe rund, in der Anfangsfarbe. */}
        {!full && <circle data-arc="" cx="50" cy={50 - r} r={w / 2} style={{ fill: 'var(--k-ring-1)' }} />}
        {seg.map((s, i) => <path key={i} data-arc="" d={s.d} fill="none" strokeWidth={w} style={{ stroke: s.c }} />)}
        {/* Glanzkante an der Außenseite. */}
        {end > 0.08 && <path data-deco="" d={sweepPath(r + w * 0.24, 0.04, full ? 2 * Math.PI - 0.002 : end - 0.04)} fill="none" stroke={'url(#' + id + '-sheen)'} strokeWidth={w * 0.26} strokeLinecap="round" style={{ opacity: 'var(--kt-sheen-o)' }} />}
        {!full && !dot && <circle data-arc="" cx={ex} cy={ey} r={w / 2} style={{ fill: 'var(--k-ring-3)' }} />}
        {dot && !full && <>
          {/* Lichtpunkt: kleiner Hof, Kugel mit Glanz oben links, feine Kante. */}
          <circle data-deco="" cx={ex} cy={ey} r={w * 1.02} style={{ fill: 'var(--k-ring-3)', opacity: 'var(--kt-dot-halo)' }} />
          <circle cx={ex} cy={ey} r={w * 0.8} fill={'url(#' + id + '-end)'} stroke="var(--kt-dot-edge)" strokeWidth=".45" />
          <circle data-deco="" cx={ex - w * 0.24} cy={ey - w * 0.26} r={w * 0.2} fill="var(--kt-dot-core)" opacity=".85" />
        </>}
      </>}
    </svg>
  )
}

/** Wellenzüge in einem 100 × 100-Feld (Fläche darunter wird gefüllt). */
const WAVES = {
  focus: 'M0 97 C19 103 41 98 57 77 S81 21 91 19 Q98 18 100 34',
  week: 'M0 90 C12 103 18 69 31 77 S44 92 54 79 S64 68 75 70 C87 72 88 39 100 29',
  exercise: 'M0 96 C29 101 45 99 58 89 S78 68 88 77 Q97 84 100 74',
  // Wochenbilanz (R6/R7): flacher Auslauf links, kräftiger Anstieg rechts;
  // der Kamm liegt vor der Kante und neigt sich zu ihr hin (kein Abriss).
  balance: 'M0 84 C10 90 19 74 30 79 S45 93 56 81 S70 49 80 37 S90 17 96 16 Q99 16 100 20',
} as const

/** Auslauf der hinteren Welle über die rechte Kante hinaus (R8). Die hintere
 *  Schicht ist um 9 Einheiten nach links versetzt; endete sie wie die
 *  vordere bei x=100, stünde bei x=91 eine senkrechte Abschlusskante. Der
 *  Auslauf setzt jede Welle tangentenstetig fort (erster Kontrollpunkt auf
 *  der Endtangente) bis x=114; geschlossen wird die Fläche außerhalb der
 *  Karte, das SVG beschneidet sie an der Kante. */
const WAVE_TAILS: Record<keyof typeof WAVES, string> = {
  focus: ' C102 50 106 58 114 60',
  week: ' C106 24 110 21 114 20',
  exercise: ' C101.5 69 105 62 114 60',
  balance: ' C101 24 105 30 114 32',
}

/** Die Welle ist Dekoration. Für echte Verläufe die vorhandenen Diagramme benutzen.
 * Drei Schichten: eine hintere, versetzte Welle (Tiefe), die Hauptfläche mit
 * Verlauf und innerem Lichtschimmer, darüber die Lichtkante mit wechselnder
 * Stärke (links kaum, am Kamm am hellsten). `clip` beschneidet die Welle auf
 * die Kontur einer umgebenden KydonSculpt-Fläche. `fade` lässt die Welle
 * zur rechten Kante und zum Fuß hin weich auslaufen, statt sie an der
 * Kartenkante abzuschneiden (R7, Wochenbilanz). */
export function KydonCurve({ type, clip = false, fade = false }: { type: keyof typeof WAVES; clip?: boolean; fade?: boolean }) {
  const id = useKey()
  const wave = WAVES[type]
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false" aria-hidden="true" className="k-curve" data-clip={clip || undefined}>
    <defs>
      <linearGradient id={id} x1="0" x2="1" y1=".8" y2=".3">
        <stop stopColor="var(--k-halo)" stopOpacity=".22" />
        <stop offset=".62" stopColor="var(--k-wave)" />
        <stop offset="1" stopColor="var(--k-halo)" stopOpacity=".9" />
      </linearGradient>
      <linearGradient id={id+'-sheen'} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor="var(--k-halo)" stopOpacity=".55" />
        <stop offset=".55" stopColor="var(--k-halo)" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={id+'-rim'} x1="0" x2="1" y1="0" y2="0">
        <stop stopColor="var(--glass-edge)" stopOpacity="0" />
        <stop offset=".55" stopColor="var(--glass-edge)" stopOpacity=".55" />
        <stop offset=".86" stopColor="var(--glass-edge)" />
        <stop offset="1" stopColor="var(--glass-edge)" stopOpacity=".5" />
      </linearGradient>
      {fade && <>
        <linearGradient id={id+'-fx'} x1="0" x2="1" y1="0" y2="0">
          <stop offset=".78" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity=".28" />
        </linearGradient>
        <linearGradient id={id+'-fy'} x1="0" x2="0" y1="0" y2="1">
          <stop offset=".35" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity=".4" />
        </linearGradient>
        <mask id={id+'-mx'} maskUnits="userSpaceOnUse" x="-10" y="0" width="120" height="110"><rect x="-10" y="0" width="120" height="110" fill={'url(#'+id+'-fx)'} /></mask>
        <mask id={id+'-my'} maskUnits="userSpaceOnUse" x="-10" y="0" width="120" height="110"><rect x="-10" y="0" width="120" height="110" fill={'url(#'+id+'-fy)'} /></mask>
      </>}
    </defs>
    <g mask={fade ? 'url(#'+id+'-mx)' : undefined}><g mask={fade ? 'url(#'+id+'-my)' : undefined}>
      <path d={wave+WAVE_TAILS[type]+' L114 105 H0 Z'} transform="translate(-9 7)" fill="var(--k-halo)" style={{ opacity:'calc(var(--k-opacity) * .45)' }} />
      <path d={wave+' L100 105 H0 Z'} fill={'url(#'+id+')'} style={{ opacity:'var(--k-opacity)' }} />
      <path d={wave+' L100 105 H0 Z'} fill={'url(#'+id+'-sheen)'} style={{ opacity:'var(--k-opacity)' }} />
    </g>
    <path d={wave} fill="none" stroke={'url(#'+id+'-rim)'} strokeWidth="1.4" vectorEffect="non-scaling-stroke" /></g>
  </svg>
}

/**
 * Konturen geschwungener Flächen (objectBoundingBox, 0…1). Wiederverwendbar
 * für Karten mit einer geschwungenen Kante:
 *   focus-light — Fokuskarte Hell: Oberkante steigt rechts zu einem Bogen
 *   focus-dark  — Fokuskarte Dunkel: links hoher Rücken, fällt nach rechts
 *   swell       — Oberkante steigt nach rechts an (Bilanz, Kennzahl)
 *   scoop       — Unterkante als Welle (dunkle Übungskarte der Vorlage)
 */
export const KYDON_OUTLINES = {
  'focus-light': 'M0 .27 Q0 0 .16 0 H.34 C.55 0 .66 .22 .87 .15 Q1 .12 1 .42 V.77 Q1 1 .89 1 H.14 Q0 1 0 .74 Z',
  'focus-dark': 'M0 .42 Q0 0 .19 0 C.4 0 .51 .13 .73 .22 C.96 .31 1 .35 1 .63 V.82 Q1 1 .89 1 H.14 Q0 1 0 .74 Z',
  swell: 'M0 .26 Q0 .12 .1 .12 C.34 .12 .52 .11 .7 .05 C.82 .01 .9 0 .95 .02 Q1 .04 1 .16 V.86 Q1 1 .9 1 H.1 Q0 1 0 .86 Z',
  scoop: 'M0 .14 Q0 0 .09 0 H.91 Q1 0 1 .14 V.8 C1 .92 .94 .95 .85 .91 C.68 .84 .52 .97 .33 .98 C.15 .99 0 .96 0 .82 Z',
} as const
export type KydonShape = keyof typeof KYDON_OUTLINES

/**
 * Geschwungene Glasfläche. Die Kontur beschneidet nur den Hintergrund
 * (::before, mit Weichzeichner) und die dekorativen Ebenen; Inhalt und
 * Fokusring bleiben unbeschnitten, das Element selbst trägt keinen Filter
 * (position: fixed im Inhalt bleibt am Viewport). Ebenen von hinten nach
 * vorn: räumlicher Schatten, Glas, Welle bzw. Lichtfeld, Lichtkante.
 */
export function KydonSculpt({ shape, wave, field, children, className = '', style }: {
  shape: KydonShape
  /** Innenwelle (KydonCurve) oder keine. */
  wave?: keyof typeof WAVES | null
  /** Grünes Lichtfeld entlang einer geschwungenen Unterkante (Dunkel). */
  field?: boolean
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  const id = useKey()
  const outline = KYDON_OUTLINES[shape]
  const bottom = 'M0 99 C26 99 35 103 49 95 S65 80 77 88 S91 103 100 97'
  return <div className={'k-sculpt '+className} style={{'--k-clip':'url(#'+id+')', ...style} as CSSProperties}>
    <svg width="0" height="0" style={{position:'absolute'}} aria-hidden="true" focusable="false">
      <defs><clipPath id={id} clipPathUnits="objectBoundingBox"><path d={outline}/></clipPath></defs>
    </svg>
    {/* Schatten nur außerhalb der Kontur (Maske), sonst trübte er das Glas. */}
    <svg className="k-curve" data-shadow="" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><mask id={id+'-out'} maskUnits="userSpaceOnUse" x="-.3" y="-.3" width="1.6" height="1.6">
        <rect x="-.3" y="-.3" width="1.6" height="1.6" fill="white" /><path d={outline} fill="black" />
      </mask></defs>
      <g mask={'url(#'+id+'-out)'}><path d={outline} transform="translate(.025 .075) scale(.95 .96)" fill="var(--k-shade)" /></g>
    </svg>
    {field && <svg className="k-curve" data-clip="" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id+'-field'} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--k-halo)" stopOpacity=".84"/><stop offset="1" stopColor="var(--k-wave)" stopOpacity=".13"/>
        </linearGradient>
        <radialGradient id={id+'-glow'} cx=".62" cy="1" r=".6">
          <stop stopColor="var(--k-wave)" stopOpacity=".34"/><stop offset="1" stopColor="var(--k-wave)" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <rect x="0" y="40" width="100" height="62" fill={'url(#'+id+'-glow)'} />
      <path d={bottom+' V104 H0 Z'} fill={'url(#'+id+'-field)'} />
    </svg>}
    {wave && <KydonCurve type={wave} clip />}
    <svg className="k-curve" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id+'-rim'} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--k-rim-stop-1)" />
          <stop offset=".42" stopColor="var(--k-rim-stop-2)" />
          <stop offset=".8" stopColor="var(--k-rim-stop-2)" />
          <stop offset="1" stopColor="var(--k-rim-stop-1)" stopOpacity=".45" />
        </linearGradient>
      </defs>
      <path d={outline} stroke={'url(#'+id+'-rim)'} strokeWidth="1.2" vectorEffect="non-scaling-stroke" fill="none"/>
    </svg>
    {children}
  </div>
}

/** Fokuskarte: Innenwelle (Hell) oder fallende Oberkante mit Lichtfeld (Dunkel).
 * Hintergrund beschnitten, Inhalt und Fokusring bleiben unbeschnitten.
 * Aktion rechts unten separat und kontrastfest anordnen.
 */
export function KydonFocus({ dark, children, className = '' }: {dark: boolean, children: ReactNode, className?: string}) {
  return dark
    ? <KydonSculpt shape="focus-dark" field className={className}>{children}</KydonSculpt>
    : <KydonSculpt shape="focus-light" wave="focus" className={className}>{children}</KydonSculpt>
}
