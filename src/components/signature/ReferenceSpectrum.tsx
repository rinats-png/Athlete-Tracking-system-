import { useTranslation } from 'react-i18next'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

/**
 * Das Referenzspektrum: eine Achse, auf der Marken liegen — der eigene Wert
 * darunter hervorgehoben.
 *
 * WARUM KEIN FORTSCHRITTSBALKEN: ein Balken sagt «du bist zu 68 % fertig».
 * Ein Messwert ist aber nicht auf dem Weg zu einem Maximum, sondern liegt
 * zwischen benannten Gruppen. Die Achse zeigt genau das, und die Marken
 * tragen ihre Herkunft mit.
 *
 * DIE RICHTUNG DES TESTS ENTSCHEIDET DIE ACHSE. Bei einer Sprintzeit ist
 * weniger besser: dann steht der Elitewert LINKS und die Achse läuft nach
 * rechts zu den schwächeren Werten. Automatisch «höher = rechts»
 * anzunehmen, würde die Hälfte aller Tests spiegelverkehrt darstellen —
 * und niemand würde es merken, weil die Zahlen stimmen.
 */

export interface SpectrumMark {
  key: string
  label: string
  value: number
  /** Der eigene Wert wird stärker gezeichnet und beschriftet. */
  own?: boolean
}

export function ReferenceSpectrum({
  marks,
  direction,
  digits = 1,
  className,
  ripple = false,
}: {
  marks: SpectrumMark[]
  direction: 'higher_is_better' | 'lower_is_better'
  digits?: number
  className?: string
  /**
   * Wellen um den eigenen Wert.
   *
   * Nur dort einsetzen, wo ein Wert ZUM ERSTEN MAL erscheint — auf dem
   * Ergebnisbildschirm nach einer Messung. Eine Welle ist ein Ereignis; in
   * einer Liste oder im Bericht wäre sie Schmuck und würde sich abnutzen.
   */
  ripple?: boolean
}) {
  const { t } = useTranslation()
  const locale = useLocale()

  const values = marks.map((m) => m.value).filter((v) => Number.isFinite(v))
  if (values.length < 2) return null

  const min = Math.min(...values)
  const max = Math.max(...values)
  // Ein Rand von 12 %, damit die äusserste Marke nicht auf der Kante klebt.
  const span = max - min || 1
  const lo = min - span * 0.12
  const hi = max + span * 0.12

  const ownMark = marks.find((m) => m.own) ?? null

  const position = (value: number) => {
    const raw = ((value - lo) / (hi - lo)) * 100
    // Bei «weniger ist besser» läuft die Achse andersherum: links steht das
    // bessere Ende, damit «weiter links» überall dasselbe bedeutet.
    return direction === 'lower_is_better' ? 100 - raw : raw
  }

  return (
    <div className={cn('relative', className)}>
      <p className="label-tag mb-6">
        {t(direction === 'lower_is_better' ? 'spectrum.lowerBetter' : 'spectrum.higherBetter')}
      </p>
      <div className="relative h-28">
        {/*
          Die Wellen: der Wert schlägt ein und läuft aus. Sie liegen HINTER
          den Marken und tragen keine Information — die Zahl steht daneben.
          Bei reduzierter Bewegung stehen sie still.
        */}
        {ripple && ownMark != null && (
          <span
            aria-hidden
            className="spectrum-ripple pointer-events-none absolute top-[30px] h-9 w-9 -translate-x-1/2"
            style={{ left: `${Math.max(2, Math.min(98, position(ownMark.value)))}%` }}
          />
        )}
        {/*
          Die Achse ist ein Streifenfeld, keine Linie.
          
          Eine durchgezogene Linie las sich wie ein Fortschrittsbalken: ein
          Weg von links nach rechts, an dessen Ende man ankommt. Ein Messwert
          liegt aber zwischen benannten Gruppen, er ist nicht auf dem Weg
          irgendwohin. Die Streifen sind eine Skala und kein Weg — und sie
          gehören zu derselben Familie wie das Profil und der Verlauf.
          
          Sie zeichnet sich von links: die Bewegung führt das Auge in die
          Leserichtung, bevor die Marken erscheinen.
        */}
        <span
          aria-hidden
          className="spectrum-axis absolute top-[42px] right-[2%] left-[2%] h-3 origin-left"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, var(--line-strong) 0 1px, transparent 1px 4px)',
            opacity: 0.75,
          }}
        />
        {marks.map((mark, i) => (
          <span
            key={mark.key}
            className="spectrum-mark absolute top-0 -translate-x-1/2 text-center"
            style={{
              left: `${Math.max(2, Math.min(98, position(mark.value)))}%`,
              animationDelay: `${400 + i * 220}ms`,
            }}
          >
            {/*
              Bei 12 px stehen Beschriftungen nebeneinander nicht mehr sicher frei:
              die Gruppenmitte steht eine Zeile höher als ihre Nachbarn, der eigene
              Wert allein unter den Zahlen. So kreuzt auch kein Strich eine Schrift.
            */}
            <span
              aria-hidden={mark.own || undefined}
              className={cn(
                'block text-[12px] leading-4 whitespace-nowrap text-ink-muted',
                mark.key === 'mean' ? 'pb-4' : 'pt-4',
                mark.own && 'invisible',
              )}
            >
              {mark.label}
            </span>
            <span
              aria-hidden
              className={cn(
                'mx-auto mt-2.5 block h-7',
                // Der eigene Wert ist der eine kräftige Strich im Feld.
                mark.own ? 'w-[3px] bg-accent' : 'w-px bg-ink',
              )}
            />
            <span
              className={cn(
                'readout mt-1 block text-[12px] leading-4 whitespace-nowrap',
                mark.own ? 'pt-4 font-semibold text-accent-text' : 'text-ink-secondary',
              )}
            >
              {mark.own && <span className="mr-1">{mark.label}</span>}
              {formatNumber(mark.value, locale, digits)}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}
