import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera } from 'lucide-react'
import { Thumb } from '@/components/ui/PhotoCard'
import { cameraOnlyId, cameraOnlyRules, cameraRuleFor } from '@/domain/repCounter'
import type { CameraExercise } from '@/data/cameraExercises'
import { exerciseThumbImage } from '@/data/visuals'
import { useLibrary } from '@/features/library/useLibrary'

export interface CountableExercise {
  id: string
  name: string
  rule: CameraExercise
}

/**
 * Übungen, für die es eine Zählregel gibt (Regelkatalog
 * `data/cameraExercises.ts`, sonst das Bewegungsmuster der Übungsdatenbank),
 * dazu die Übungen, die nur der Katalog kennt (Sit-up, Crunch, Hampelmann).
 * Gemeinsam für den Schnellstart «Kamera» und den Echtgeräte-Prüfmodus.
 * `null`, solange die Übungsdatenbank lädt.
 */
export function useCountableExercises(): CountableExercise[] | null {
  const { t } = useTranslation()
  const { exercises } = useLibrary()
  return useMemo(() => {
    if (!exercises) return null
    const lib = exercises
      .filter((e) => e.parameters.some((p) => p.startsWith('reps') || p.endsWith('_or_reps')))
      .map((e) => ({ id: e.id, name: e.name, rule: cameraRuleFor(e.id, e.patterns) }))
      .filter((e): e is CountableExercise => e.rule != null)
    const own = cameraOnlyRules().map((r) => ({ id: cameraOnlyId(r.id), name: t(`workout.camera.ex.${r.id}`), rule: r }))
    return [...lib, ...own]
  }, [exercises, t])
}

/** Suchfeld und Liste der zählbaren Übungen; ein Antippen wählt. */
export function CameraExerciseList({ onPick, limit = 40 }: { onPick: (e: CountableExercise) => void; limit?: number }) {
  const { t } = useTranslation()
  const countable = useCountableExercises()
  const [query, setQuery] = useState('')
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = countable ?? []
    return (q.length >= 2 ? list.filter((e) => e.name.toLowerCase().includes(q)) : list).slice(0, limit)
  }, [countable, query, limit])
  const label = (rule: CameraExercise) => (rule.view === 'any' ? t(`workout.camera.pattern.${rule.id.slice('pattern_'.length)}`) : t(`workout.camera.viewLabel.${rule.view}`))
  return (
    <>
      <label className="mt-4 block text-[13px]">
        <span className="label-tag">{t('free.search')}</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="camera-search" className="mt-1.5 block min-h-11 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]" />
      </label>
      {!countable && <p className="mt-3 text-[14px] text-ink-secondary">{t('lib.loading')}</p>}
      <ul className="mt-3 divide-y divide-line rounded-2xl bg-surface">
        {hits.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => onPick(e)} data-testid={`camera-ex-${e.id}`} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
              <Thumb src={exerciseThumbImage(e.id)} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug hyphens-auto [overflow-wrap:anywhere]">{e.name}</span>
                <span className="block text-[12px] text-ink-secondary">{label(e.rule)}</span>
              </span>
              <Camera size={18} aria-hidden className="text-accent-text" />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
