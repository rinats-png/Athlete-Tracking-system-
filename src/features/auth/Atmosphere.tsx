import { cn } from '@/lib/utils'

/**
 * Hintergrund des Einstiegs (Anmeldung, Bestandswahl, Einrichtung).
 *
 * Redesign nach 63461/63462: ein ruhiges Morgen- (Hell) bzw. Abendlicht
 * (Dunkel) mit Bergsilhouette, das nach unten in den Grund der App ausläuft —
 * dieselbe Lichtstimmung wie die Landschaft auf «Heute». Bewusst kein Foto
 * (kein freigegebenes Landschaftsbild im Bestand, docs/redesign.md
 * «Bildlücke»): gezeichneter Verlauf aus den Farbrollen des Themes, darum in
 * beiden Modi ohne eigenen Code.
 *
 * Reine Dekoration: `aria-hidden`, fängt keine Berührung ab. Der Aufrufer
 * gibt `relative isolate` und schneidet seitlich ab (overflow-x-clip).
 */
export function Atmosphere({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(62vh,520px)] overflow-hidden', className)}
    >
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMid slice" className="size-full">
        <defs>
          <linearGradient id="kd-atmo-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--k-sky-1)" />
            <stop offset="0.62" stopColor="var(--k-sky-2)" />
            <stop offset="1" stopColor="var(--plane)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="kd-atmo-sun" cx="0.8" cy="0.36" r="0.5">
            <stop offset="0" stopColor="var(--k-sun)" stopOpacity="0.85" />
            <stop offset="1" stopColor="var(--k-sun)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="kd-atmo-ridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--k-ridge-1)" />
            <stop offset="1" stopColor="var(--k-ridge-2)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="kd-atmo-lit" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--k-ridge-lit)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--k-ridge-lit)" stopOpacity="0.8" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#kd-atmo-sky)" />
        <rect width="400" height="300" fill="url(#kd-atmo-sun)" />
        {/* ferne Kette, dann der Gipfel rechts mit Licht auf der Flanke */}
        <path d="M0 214 L58 194 L102 202 L150 178 L196 192 L238 170 L276 180 L312 150 L352 170 L400 158 V300 H0 Z" fill="url(#kd-atmo-ridge)" opacity="0.4" />
        <path d="M170 250 L226 204 L254 214 L296 152 L322 116 L340 136 L364 128 L400 168 V300 H170 Z" fill="url(#kd-atmo-ridge)" opacity="0.85" />
        <path d="M322 116 L340 136 L364 128 L400 168 V206 L354 178 L338 158 Z" fill="url(#kd-atmo-lit)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[var(--plane)]" />
    </div>
  )
}
