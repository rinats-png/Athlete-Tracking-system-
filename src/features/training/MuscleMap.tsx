import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Muscle } from '@/data/exercises'
import { BODY_PATHS } from '@/data/bodyMapPaths'
import { BODY_ONLY, REGIONS_OF_MUSCLE } from '@/data/bodyMapRegions'
import { muscleHeat, type HeatLevel } from '@/domain/muscleMap'
import { cn } from '@/lib/utils'

/**
 * Muskelkarte: Arbeitssätze dieser Woche auf dem Körper, vorn und hinten.
 * Ergänzt die Balken (`MuscleBars.tsx`), ersetzt sie nicht: die Zahl steht
 * in den Balken und beim Antippen einer Fläche, nie nur als Farbe.
 *
 * Färbung relativ zur Woche (`domain/muscleMap.ts`), ohne Zielbereich.
 * Umrisse: MuscleMap (MIT), `data/bodyMapPaths.ts`. Wird nachgeladen.
 */
const FILL: Record<HeatLevel, string> = {
  0: 'fill-surface-sunken',
  1: 'fill-accent/30',
  2: 'fill-accent/60',
  3: 'fill-accent',
}

export default function MuscleMap({ sets, sex }: { sets: Record<Muscle, number>; sex: 'male' | 'female' | 'other' | null }) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<Muscle | null>(null)
  const heat = muscleHeat(sets)
  const body = BODY_PATHS[sex === 'female' ? 'female' : 'male']
  const muscleOf = new Map<string, Muscle>()
  for (const [m, regions] of Object.entries(REGIONS_OF_MUSCLE) as [Muscle, string[]][]) for (const r of regions) muscleOf.set(r, m)

  const view = (side: 'front' | 'back') => (
    <svg viewBox={body[side].viewBox} role="group" aria-label={t(`training.map.${side}`)} className="h-auto w-full max-w-[160px]" data-testid={`muscle-map-${side}`}>
      {Object.entries(body[side].parts).map(([slug, paths]) => {
        const m = muscleOf.get(slug)
        if (BODY_ONLY.has(slug) || !m) {
          return (
            <g key={slug} className={BODY_ONLY.has(slug) ? 'fill-line' : 'fill-surface-sunken'} aria-hidden>
              {paths.map((d, i) => <path key={i} d={d} />)}
            </g>
          )
        }
        const label = t('training.map.region', { name: t(`training.muscles.names.${m}`), count: sets[m] ?? 0 })
        return (
          <g
            key={slug}
            role="button"
            tabIndex={0}
            aria-label={label}
            data-testid={`muscle-map-${side}-${slug}`}
            data-level={heat[m]}
            onClick={() => setPicked(m)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setPicked(m)}
            className={cn('cursor-pointer stroke-plane outline-none transition-[fill] focus-visible:stroke-accent', FILL[heat[m]], picked === m && 'stroke-ink')}
            strokeWidth={picked === m ? 4 : 1.5}
          >
            {paths.map((d, i) => <path key={i} d={d} />)}
          </g>
        )
      })}
    </svg>
  )

  return (
    <div className="border-t border-line px-4 py-3" data-testid="muscle-map">
      <div className="flex justify-center gap-4">
        {view('front')}
        {view('back')}
      </div>
      <p className="mt-2 min-h-5 text-center text-[13px]" role="status" data-testid="muscle-map-picked">
        {picked ? t('training.map.region', { name: t(`training.muscles.names.${picked}`), count: sets[picked] ?? 0 }) : t('training.map.hint')}
      </p>
      <div className="mt-2 flex items-center justify-center gap-2 text-[11px] text-ink-muted" aria-hidden>
        <span>{t('training.map.less')}</span>
        {([0, 1, 2, 3] as HeatLevel[]).map((l) => (
          <svg key={l} viewBox="0 0 10 10" className="size-3"><rect width="10" height="10" rx="2" className={FILL[l]} /></svg>
        ))}
        <span>{t('training.map.more')}</span>
      </div>
      <p className="mt-1 text-center text-[11px] text-ink-muted">{t('training.map.relative')}</p>
    </div>
  )
}
