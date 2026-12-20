import { useTranslation } from 'react-i18next'
import type { Macros } from '@/domain/nutrition'

/** Farben der drei Anteile — Grün und Amber der Vorlage, Fett neutral (keine Ampel). */
export const MACRO_COLORS = {
  protein: 'var(--k-green)',
  carbs: 'var(--k-signal-note)',
  fat: 'color-mix(in oklab, var(--ink) 38%, transparent)',
} as const

/**
 * Die Energie eines Tages als Ring in drei Teilen (Ernährungsmuster der
 * Vorlage 63461): Protein, Kohlenhydrate, Fett — als Anteil an den Kalorien
 * (4 / 4 / 9). Die Zahl in der Mitte stellt der Aufrufer im HTML bereit.
 *
 * Kein Ziel, kein «Soll»: der Ring ist immer geschlossen, er zeigt nur,
 * woraus die Energie bestand — nicht, wie viel noch fehlt. Ohne Eintrag
 * bleibt nur die Spur.
 */
export function MacroRing({ macros }: { macros: Macros }) {
  const { t } = useTranslation()
  const p = macros.protein * 4
  const c = macros.carbs * 4
  const f = macros.fat * 9
  const total = p + c + f
  const pct = (v: number) => Math.round((v / total) * 100)
  const label =
    total > 0
      ? `${t('nutrition.macros.protein')} ${pct(p)} %, ${t('nutrition.macros.carbs')} ${pct(c)} %, ${t('nutrition.macros.fat')} ${pct(f)} %`
      : undefined
  // Segmente mit kleiner Fuge; sehr kleine Anteile behalten eine sichtbare Mindestlänge nicht — sie fehlen dann ehrlich.
  const gap = 0.018
  const parts = total > 0 ? ([['protein', p], ['carbs', c], ['fat', f]] as const).filter(([, v]) => v > 0) : []
  let start = 0
  return (
    <svg className="k-ring" viewBox="0 0 100 100" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      <circle cx="50" cy="50" r="44" fill="none" stroke="var(--k-track)" strokeWidth="7" />
      {parts.map(([key, v]) => {
        const len = v / total
        const dash = Math.max(0, len - (parts.length > 1 ? gap : 0))
        const el = (
          <circle
            key={key}
            cx="50"
            cy="50"
            r="44"
            fill="none"
            pathLength={1}
            stroke={MACRO_COLORS[key]}
            strokeWidth="7"
            strokeLinecap={parts.length > 1 ? 'butt' : 'round'}
            strokeDasharray={`${dash} ${1 - dash}`}
            strokeDashoffset={-start}
            transform="rotate(-90 50 50)"
          />
        )
        start += len
        return el
      })}
    </svg>
  )
}
