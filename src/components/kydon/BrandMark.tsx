import signetSvg from '@/assets/brand/signet.svg?raw'
import wortmarkeSvg from '@/assets/brand/wortmarke.svg?raw'
import { cn } from '@/lib/utils'

/**
 * Zerlegt ein Markenoriginal in Ausschnitt und Zeichnung; die Geometrie bleibt
 * unberührt. Die Formen werden als React-Elemente gezeichnet, nie als HTML
 * eingesetzt (Regel «kein ungeprüftes HTML»).
 */
function teile(svg: string) {
  const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
  const viewBox = attr(/<svg[^>]*>/.exec(svg)![0], 'viewBox')!
  const gruppe = /<g[^>]*>/.exec(svg)![0]
  const [, , breite, hoehe] = viewBox.split(' ').map(Number)
  return {
    viewBox,
    verhaeltnis: breite / hoehe,
    gruppe: { transform: attr(gruppe, 'transform'), fill: attr(gruppe, 'fill'), color: attr(gruppe, 'color') },
    kreise: [...svg.matchAll(/<circle[^>]*>/g)].map(([t]) => ({ cx: attr(t, 'cx'), cy: attr(t, 'cy'), r: attr(t, 'r'), fill: attr(t, 'fill') })),
    pfade: [...svg.matchAll(/<path[^>]*>/g)].map(([t]) => ({ d: attr(t, 'd'), fill: attr(t, 'fill'), fillRule: attr(t, 'fill-rule') as 'evenodd' | 'nonzero' | undefined })),
  }
}

const SIGNET = teile(signetSvg)
const WORTMARKE = teile(wortmarkeSvg)

/** Der Schriftzug folgt dem Erscheinungsbild (`--k-logo`), das Signet bleibt im Markengrün. */
const logoFarbe = (farbe?: string) => (farbe === '#2A2E35' ? 'var(--k-logo, #2A2E35)' : farbe)

function Zeichnung({ marke, farbe = (f) => f }: { marke: ReturnType<typeof teile>; farbe?: (f?: string) => string | undefined }) {
  return (
    <g transform={marke.gruppe.transform} fill={farbe(marke.gruppe.fill)} color={farbe(marke.gruppe.color)}>
      {marke.kreise.map((k, i) => (
        <circle key={i} {...k} fill={farbe(k.fill)} />
      ))}
      {marke.pfade.map((p, i) => (
        <path key={i} {...p} fill={farbe(p.fill)} />
      ))}
    </g>
  )
}

/**
 * Marke 17B für den Kopf der App und die Flächen davor (Anmeldung, Sequenz,
 * Bestandswahl): Signet und gezeichneter Schriftzug nebeneinander, aus den
 * unveränderten Originalen in `src/assets/brand/`. Der zugängliche Name
 * «KYDON» steht genau einmal als Text.
 *
 * `eng`: unter 360 px bleibt nur das Signet sichtbar (Kopfzeile des Trainers,
 * die daneben den Athletenwechsel braucht).
 */
export function BrandMark({ size = 30, className, label = true, eng = false }: { size?: number; className?: string; label?: boolean; eng?: boolean }) {
  // Verhältnis des Kits: Signet 29 px, Schriftzug 80 px breit (bei size 30).
  const signet = Math.round(size * 0.967)
  const schrift = Math.round(size * 2.667)
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1', className)} data-marke="17b">
      <svg width={signet} height={signet / SIGNET.verhaeltnis} viewBox={SIGNET.viewBox} aria-hidden focusable="false" className="shrink-0 overflow-visible">
        <Zeichnung marke={SIGNET} />
      </svg>
      {label && (
        <>
          <svg width={schrift} height={schrift / WORTMARKE.verhaeltnis} viewBox={WORTMARKE.viewBox} aria-hidden focusable="false" className={cn('shrink-0', eng && 'max-[359px]:hidden')}>
            <Zeichnung marke={WORTMARKE} farbe={logoFarbe} />
          </svg>
          <span className="sr-only">KYDON</span>
        </>
      )}
    </span>
  )
}
