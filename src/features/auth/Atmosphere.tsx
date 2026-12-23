import landschaftHell from '@/assets/foto/landschaft-hell-b.webp'
import landschaftDunkel from '@/assets/foto/landschaft-dunkel-b.webp'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

/**
 * Hintergrund des Einstiegs (Anmeldung, Bestandswahl, Einrichtung, Sequenz).
 *
 * Redesign R6 nach 63461/63462: eine fotografische Landschaft statt des
 * früher gezeichneten Lichtmotivs — Hell alpines Morgenlicht mit dem Gipfel
 * rechts, Dunkel Gegenlicht am Grat mit dunklem Vordergrund (dieselben Fotos
 * wie «Heute», src/assets/foto/). Das Bild läuft nach unten weich in den
 * Grund der App aus; eine leise Lasur von links hält die Schrift ruhig, wo
 * sie über dem Himmel steht.
 *
 * `lasur="mitte"` (Einführungssequenz): die Schrift steht dort mittig über
 * den Flanken; ein weicher Hof aus dem Grund hinter der Bildmitte hält sie
 * lesbar, ohne das Foto abzudecken.
 *
 * Geladen wird nur das Foto des aktiven Modus (`resolved`), nicht beide.
 *
 * Reine Dekoration: `aria-hidden`, leerer Alternativtext, fängt keine
 * Berührung ab. Der Aufrufer gibt `relative isolate` und schneidet seitlich
 * ab (overflow-x-clip).
 */
export function Atmosphere({ className, lasur = 'seite' }: { className?: string; lasur?: 'seite' | 'mitte' }) {
  const { resolved } = useTheme()
  const dark = resolved === 'dark'
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(74vh,620px)] overflow-hidden',
        '[mask-image:linear-gradient(to_bottom,#000_42%,rgb(0_0_0/0.55)_68%,transparent)]',
        // Breit: das Foto steht rechts (Gipfel rechts wie in der Vorlage) und
        // läuft nach links aus — kein hochskaliertes Vollbild hinter der Schrift.
        'lg:left-auto lg:w-[min(68vw,1100px)] lg:[mask-composite:intersect] lg:[mask-image:linear-gradient(to_bottom,#000_42%,rgb(0_0_0/0.55)_68%,transparent),linear-gradient(to_right,transparent,#000_40%)]',
        className,
      )}
    >
      <img
        src={dark ? landschaftDunkel : landschaftHell}
        alt=""
        decoding="async"
        draggable={false}
        className={cn(
          'size-full object-cover object-[72%_32%] select-none lg:object-[70%_28%]',
          // Hell entsättigt und zurückgenommen: die Marke 17B ist grün-neutral, das
          // Morgenrot des Fotos soll keine zweite Farbe einführen, dunkel voll: der
          // Lichtsaum am Grat trägt die Stimmung.
          dark ? 'opacity-60 saturate-[0.6]' : 'opacity-70 saturate-[0.45]',
        )}
      />
      {/* Lasur: links und oben ein Hauch Grund, damit Kopfzeile und
          Überschrift auf dem Himmel ruhig stehen; rechts bleibt der Gipfel frei. */}
      {lasur === 'seite' ? (
        <div className="absolute inset-0 bg-[linear-gradient(100deg,var(--plane)_0%,color-mix(in_oklab,var(--plane)_62%,transparent)_30%,transparent_62%)] opacity-80" />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(64%_26%_at_50%_50%,color-mix(in_oklab,var(--plane)_88%,transparent)_0%,color-mix(in_oklab,var(--plane)_50%,transparent)_55%,transparent_100%)]" />
      )}
      <div className="absolute inset-x-0 top-0 h-24 bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--plane)_55%,transparent),transparent)]" />
    </div>
  )
}
