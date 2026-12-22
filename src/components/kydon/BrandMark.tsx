import signetSvg from '@/assets/brand/signet.svg?raw'
import wortmarkeSvg from '@/assets/brand/wortmarke.svg?raw'
import { cn } from '@/lib/utils'

/** Zerlegt ein Markenoriginal in Ausschnitt und Zeichnung; die Geometrie bleibt unberührt. */
function teile(svg: string) {
  const [, viewBox, inhalt] = /viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/.exec(svg)!
  const [, , breite, hoehe] = viewBox.split(' ').map(Number)
  return { viewBox, inhalt, verhaeltnis: breite / hoehe }
}

const SIGNET = teile(signetSvg)
const WORTMARKE = teile(wortmarkeSvg)
/** Der Schriftzug folgt dem Erscheinungsbild (`--k-logo`), das Signet bleibt im Markengrün. */
const SCHRIFTZUG = WORTMARKE.inhalt.replaceAll('#2A2E35', 'var(--k-logo, #2A2E35)')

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
  const hoehe = Math.round(size * 0.87)
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-[7px]', className)} data-marke="17b">
      <svg width={hoehe * SIGNET.verhaeltnis} height={hoehe} viewBox={SIGNET.viewBox} aria-hidden focusable="false" className="shrink-0" dangerouslySetInnerHTML={{ __html: SIGNET.inhalt }} />
      {label && (
        <>
          <svg width={hoehe * WORTMARKE.verhaeltnis} height={hoehe} viewBox={WORTMARKE.viewBox} aria-hidden focusable="false" className={cn('shrink-0', eng && 'max-[359px]:hidden')} dangerouslySetInnerHTML={{ __html: SCHRIFTZUG }} />
          <span className="sr-only">KYDON</span>
        </>
      )}
    </span>
  )
}
