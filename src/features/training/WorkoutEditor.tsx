import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Minus, Plus, Trash2 } from 'lucide-react'
import { CheckedNumberInput } from '@/components/ui/CheckedNumberInput'
import { Button } from '@/components/ui/Button'
import { TapScale } from '@/components/ui/TapScale'
import { RangeField } from '@/components/ui/RangeField'
import { useLocale } from '@/features/shared/useLocale'
import { CUSTOM_EXERCISE, exerciseByKey } from '@/data/exercises'
import { searchExercises } from '@/data/exerciseSearch'
import { exerciseImageUrl } from '@/data/exerciseImages'
import { e1rm, e1rmReliable, setVolume } from '@/domain/training'
import { newId } from '@/lib/store/localStore'
import type { StoredWorkout, StoredWorkoutExercise, StoredWorkoutSet } from '@/lib/store/localStore'
import { formatNumber } from '@/lib/format'
import { pick } from '@/i18n/pick'
import { cn } from '@/lib/utils'
import { localDay } from '@/domain/diary'
import { withoutMotion } from '@/domain/motionRecord'
import { MAX_SET_REPS } from '@/domain/setLog'
import { MAX_SETS_PER_EXERCISE } from '@/domain/setLog'

/**
 * Eine Einheit erfassen — ohne Tabelle.
 *
 * DAS ZIEL: eintippen zwischen zwei Sätzen, mit Kreide an den Fingern. Jeder
 * Satz ist eine Zeile aus drei Bedienelementen: Gewicht (Ziffernblock),
 * Wiederholungen (Plus/Minus, weil man selten mehr als ±2 ändert) und RIR
 * als Tipp-Skala 0–5. Daneben steht der e1RM, sofort — er ist das, worauf
 * man beim Training schaut.
 *
 * «Satz wiederholen» kopiert den letzten: der zweite und dritte Satz sind
 * fast immer wie der erste. Das spart die Hälfte der Eingaben.
 *
 * Was hier NICHT steht: Vorgaben. Kein «3 × 8», kein «nächste Woche +2,5
 * kg». Der Editor hält fest, was war (§81).
 */
const emptyAsNull = (v: number | null | undefined) => (v === 0 ? null : v)

type SetMode = 'reps' | 'time' | 'distance'

export function WorkoutEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: StoredWorkout
  onSave: (workout: StoredWorkout) => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const [workout, setWorkout] = useState<StoredWorkout>(initial)
  const [query, setQuery] = useState('')
  const [customName, setCustomName] = useState('')
  const hits = useMemo(() => searchExercises(query), [query])

  const update = (patch: Partial<StoredWorkout>) => setWorkout((w) => ({ ...w, ...patch }))
  const updateExercise = (id: string, fn: (ex: StoredWorkoutExercise) => StoredWorkoutExercise) =>
    update({ exercises: workout.exercises.map((ex) => (ex.id === id ? fn(ex) : ex)) })

  const addExercise = (exerciseKey: string, name = '') => {
    const first: StoredWorkoutSet = { id: newId(), weightKg: null, reps: 8, rir: null }
    update({
      exercises: [...workout.exercises, { id: newId(), exerciseKey, customName: name, sets: [first] }],
    })
    setQuery('')
    setCustomName('')
  }

  const addSet = (ex: StoredWorkoutExercise, copyLast: boolean) => {
    const last = ex.sets[ex.sets.length - 1]
    // Die Kopie übernimmt die Zahlen, nicht die Bewegungsdaten: die gehören zum gemessenen Satz.
    const next: StoredWorkoutSet = copyLast && last ? { ...withoutMotion(last), id: newId() } : { id: newId(), weightKg: null, reps: 8, rir: null }
    updateExercise(ex.id, (e) => ({ ...e, sets: [...e.sets, next] }))
  }
  const patchSet = (exId: string, setId: string, p: Partial<StoredWorkoutSet>) =>
    updateExercise(exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...p } : s)) }))
  const removeSet = (exId: string, setId: string) =>
    updateExercise(exId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }))

  // Zeit und Strecke sind ganze Zahlen ab 1; was nicht passt, steht gemeldet im Feld und hält das Speichern auf.
  const countOk = (v: number | null | undefined, max: number) => v == null || (Number.isInteger(v) && v >= 1 && v <= max)
  const countsOk = workout.exercises.every((e) => e.sets.every((s) => s.reps != null || (countOk(s.durationS, 36000) && countOk(s.distanceM, 100000))))
  const weightsOk = workout.exercises.every((e) => e.sets.every((s) => s.weightKg == null || (s.weightKg >= 0 && s.weightKg <= 1000)))
  const canSave = countsOk && weightsOk && workout.exercises.some((e) => e.sets.some((s) => (s.weightKg != null && s.weightKg > 0) || (s.reps ?? 0) > 0 || (s.durationS ?? 0) > 0 || (s.distanceM ?? 0) > 0))
  // Wiederholungen, Zeit oder Strecke: genau eins trägt den Satz.
  const modeOf = (set: StoredWorkoutSet): SetMode => (set.reps != null ? 'reps' : set.durationS != null ? 'time' : 'distance')
  const switchMode = (exId: string, set: StoredWorkoutSet, mode: SetMode) =>
    patchSet(exId, set.id, mode === 'reps' ? { reps: 8, durationS: null, distanceM: null } : mode === 'time' ? { reps: null, durationS: set.durationS ?? 30, distanceM: null } : { reps: null, durationS: null, distanceM: set.distanceM ?? 20 })

  return (
    <div className="space-y-4" data-testid="workout-editor">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[13px]">
          <span className="label-tag">{t('training.editor.title')}</span>
          <input
            type="text"
            maxLength={60}
            aria-label={t('training.editor.title')}
            placeholder={t('training.editor.titlePlaceholder')}
            value={workout.title}
            onChange={(e) => update({ title: e.target.value })}
            className="mt-1.5 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
          />
        </label>
        <label className="text-[13px]">
          <span className="label-tag">{t('training.editor.day')}</span>
          <input
            type="date"
            aria-label={t('training.editor.day')}
            value={workout.day}
            max={localDay()}
            onChange={(e) => e.target.value && update({ day: e.target.value })}
            className="mt-1.5 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
          />
        </label>
      </div>

      {/* --- Übungen --------------------------------------------------- */}
      {workout.exercises.map((ex, index) => {
        const def = exerciseByKey(ex.exerciseKey)
        const name = def ? pick(def.name, locale) : ex.customName || t('training.editor.custom')
        return (
          <section key={ex.id} className="border border-line bg-surface-sunken" aria-label={name}>
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-display text-[15px] leading-snug hyphens-auto [overflow-wrap:anywhere] font-semibold">
                  {index + 1}. {name}
                </p>
                {def && <p className="text-[12px] text-ink-muted">{t(`training.muscles.names.${def.muscle}`)}</p>}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${t('training.editor.removeExercise')}: ${name}`}
                onClick={() => update({ exercises: workout.exercises.filter((e) => e.id !== ex.id) })}
              >
                <Trash2 size={14} aria-hidden />
              </Button>
            </div>
            {exerciseImageUrl(ex.exerciseKey) && (
              <img
                src={exerciseImageUrl(ex.exerciseKey) ?? undefined}
                alt=""
                loading="lazy"
                decoding="async"
                data-testid="exercise-image"
                className="aspect-[3/2] max-h-48 w-full border-b border-line object-cover"
              />
            )}

            <ol className="divide-y divide-line">
              {ex.sets.map((set, i) => {
                const est = e1rm(set)
                return (
                  <li key={set.id} className="grid gap-2 px-3 py-2 sm:grid-cols-[2rem_6.5rem_7.5rem_1fr_auto] sm:items-end">
                    {/* Satzart: Antippen wechselt Arbeitssatz → Aufwärmen → Drop. Aufwärmen zählt nicht ins Volumen und nicht in den e1RM. */}
                    <button
                      type="button"
                      onClick={() => patchSet(ex.id, set.id, { kind: set.kind == null ? 'warmup' : set.kind === 'warmup' ? 'drop' : undefined })}
                      aria-label={t('training.editor.kind', { n: i + 1, kind: t(`setlog.kind.${set.kind ?? 'work'}`) })}
                      data-testid={`workout-kind-${i}`}
                      className="readout min-h-11 min-w-11 self-start rounded-md border border-line px-1 pt-1 text-[12px] text-ink-muted"
                    >
                      {set.kind ? t(`setlog.kindShort.${set.kind}`) : i + 1}
                    </button>
                    <label className="text-[12px]">
                      <span className="label-tag">kg</span>
                      <CheckedNumberInput
                        aria-label={`${t('training.editor.set')} ${i + 1}: ${t('training.editor.weight')}`}
                        limits
                        min={0}
                        max={1000}
                        unit="kg"
                        value={set.weightKg}
                        onValue={(x) => patchSet(ex.id, set.id, { weightKg: x })}
                        className="readout mt-1 min-h-11 w-full rounded-[12px] border border-line-strong bg-surface-raised px-2 text-[16px]"
                      />
                    </label>
                    <div className="text-[12px]">
                      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={`${t('training.editor.set')} ${i + 1}: ${t('training.editor.modeLabel')}`}>
                        {(['reps', 'time', 'distance'] as const).map((m) => (
                          <button key={m} type="button" role="radio" aria-checked={modeOf(set) === m} data-testid={`set-mode-${m}`} onClick={() => modeOf(set) !== m && switchMode(ex.id, set, m)} className={cn('min-h-11 min-w-0 rounded-pill border px-2.5 text-[12px]', modeOf(set) === m ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line text-ink-secondary')}>
                            {t(`training.editor.mode.${m}`)}
                          </button>
                        ))}
                      </div>
                      {set.reps != null ? (
                      <div className="mt-1 flex items-stretch overflow-hidden rounded-[12px] border border-line-strong bg-surface-raised">
                        <button
                          type="button"
                          aria-label={`${t('training.editor.set')} ${i + 1}: ${t('training.editor.fewerReps')}`}
                          onClick={() => patchSet(ex.id, set.id, { reps: Math.max(1, (set.reps ?? 1) - 1) })}
                          className="min-h-11 w-11 shrink-0 text-ink-secondary hover:bg-accent-quiet"
                        >
                          <Minus size={14} aria-hidden className="mx-auto" />
                        </button>
                        <span className="readout flex flex-1 items-center justify-center text-[16px]" aria-live="polite">
                          {set.reps}
                        </span>
                        <button
                          type="button"
                          aria-label={`${t('training.editor.set')} ${i + 1}: ${t('training.editor.moreReps')}`}
                          onClick={() => patchSet(ex.id, set.id, { reps: Math.min(MAX_SET_REPS, (set.reps ?? 0) + 1) })}
                          className="min-h-11 w-11 shrink-0 text-ink-secondary hover:bg-accent-quiet"
                        >
                          <Plus size={14} aria-hidden className="mx-auto" />
                        </button>
                      </div>
                      ) : (
                        <CheckedNumberInput
                          whole
                          required
                          limits
                          min={1}
                          max={modeOf(set) === 'time' ? 36000 : 100000}
                          aria-label={`${t('training.editor.set')} ${i + 1}: ${t(modeOf(set) === 'time' ? 'training.editor.seconds' : 'training.editor.meters')}`}
                          data-testid={`set-${modeOf(set)}`}
                          // Leer steht im Entwurf als 0, damit der Satz auf Zeit oder Strecke bleibt; gespeichert wird 0 nicht.
                          value={emptyAsNull(modeOf(set) === 'time' ? set.durationS : set.distanceM)}
                          onValue={(v) => patchSet(ex.id, set.id, modeOf(set) === 'time' ? { durationS: v ?? 0 } : { distanceM: v ?? 0 })}
                          className="readout mt-1 min-h-11 w-full rounded-[12px] border border-line-strong bg-surface-raised px-2 text-[16px]"
                        />
                      )}
                    </div>
                    <TapScale
                      label={`${t('training.editor.set')} ${i + 1}: RIR`}
                      value={set.rir}
                      onChange={(v) => patchSet(ex.id, set.id, { rir: v })}
                      min={0}
                      max={5}
                    />
                    <div className="flex items-end justify-between gap-2 sm:flex-col sm:items-end">
                      <p className="readout text-[12px] text-ink-secondary" data-testid="set-e1rm">
                        {set.rirOver5 && set.rir == null ? (
                          <span className="text-ink-muted">{t('training.editor.rirOver5')}</span>
                        ) : set.weightKg != null && set.weightKg > 0 && set.reps != null ? (
                          <>
                            e1RM {formatNumber(est, locale, 1)} kg
                            {!e1rmReliable(set) && <span className="ml-1 text-ink-muted">{t('training.editor.e1rmUnsure')}</span>}
                            {set.rir == null && !set.rirOver5 && <span className="ml-1 text-ink-muted" data-testid="set-no-reserve">{t('training.editor.noReserve')}</span>}
                            <span className="ml-2 text-ink-muted">{formatNumber(setVolume(set), locale, 0)} kg·Wdh</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label={`${t('training.editor.removeSet')} ${i + 1}`}
                        onClick={() => removeSet(ex.id, set.id)}
                      >
                        <Trash2 size={13} aria-hidden />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ol>
            <div className="flex flex-wrap gap-2 border-t border-line px-3 py-2">
              <Button variant="outline" size="sm" onClick={() => addSet(ex, true)} disabled={ex.sets.length >= MAX_SETS_PER_EXERCISE}>
                <Copy size={13} aria-hidden />
                {t('training.editor.repeatSet')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => addSet(ex, false)} disabled={ex.sets.length >= MAX_SETS_PER_EXERCISE}>
                <Plus size={13} aria-hidden />
                {t('training.editor.newSet')}
              </Button>
              {ex.sets.length >= MAX_SETS_PER_EXERCISE && <p className="basis-full text-[12px] text-ink-secondary" data-testid="editor-sets-max">{t('setlog.max.exercise', { max: MAX_SETS_PER_EXERCISE })}</p>}
            </div>
          </section>
        )
      })}

      {/* --- Übung suchen ---------------------------------------------- */}
      {workout.exercises.length < 20 && (
        <div className="border border-dashed border-line-strong p-3">
          <label className="text-[13px]">
            <span className="label-tag">{t('training.editor.addExercise')}</span>
            <input
              type="search"
              aria-label={t('training.editor.addExercise')}
              placeholder={t('training.editor.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2" role="listbox" aria-label={t('training.editor.results')}>
            {hits.map((e) => (
              <button
                key={e.key}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => addExercise(e.key)}
                className={cn(
                  'min-h-11 rounded-pill border border-line px-3 text-[12px] hover:border-accent hover:bg-accent-quiet',
                )}
              >
                {pick(e.name, locale)}
                <span className="ml-1.5 text-[12px] tracking-wide text-ink-muted">{t(`training.muscles.names.${e.muscle}`)}</span>
              </button>
            ))}
          </div>
          {query.trim().length >= 3 && (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 text-[12px]">
                <span className="label-tag">{t('training.editor.customName')}</span>
                <input
                  type="text"
                  maxLength={80}
                  aria-label={t('training.editor.customName')}
                  value={customName || query}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="mt-1 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]"
                />
              </label>
              <Button variant="outline" size="sm" onClick={() => addExercise(CUSTOM_EXERCISE, (customName || query).trim())}>
                {t('training.editor.addCustom')}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* --- Dauer und Anstrengung → Tagebuch --------------------------- */}
      <div className="grid gap-4 border border-line bg-surface-sunken p-2 sm:grid-cols-2 sm:p-3">
        <RangeField
          label={t('training.editor.duration')}
          value={workout.durationMin ?? 0}
          onChange={(v) => update({ durationMin: v === 0 ? null : v })}
          min={0}
          max={240}
          step={5}
          unit="min"
          format={(v) => (v === 0 ? '—' : String(v))}
        />
        <TapScale label={t('training.editor.rpe')} value={workout.rpe} onChange={(v) => update({ rpe: v })} max={10} lowLabel={t('diary.scale.easy')} highLabel={t('diary.scale.maximal')} />
        <p className="text-[12px] text-ink-secondary sm:col-span-2">
          {workout.durationMin && workout.rpe
            ? t('training.editor.toDiary', { load: workout.durationMin * workout.rpe })
            : t('training.editor.toDiaryHint')}
        </p>
      </div>

      <div className="flex gap-2">
        <Button variant="primary" size="md" disabled={!canSave} onClick={() => onSave({ ...workout, updatedAt: new Date().toISOString() })}>
          {t('training.editor.save')}
        </Button>
        <Button variant="ghost" size="md" onClick={onCancel}>
          {t('actions.cancel')}
        </Button>
      </div>
    </div>
  )
}
