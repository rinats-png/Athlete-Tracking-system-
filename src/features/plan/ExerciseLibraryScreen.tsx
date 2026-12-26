import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toAppLocale } from '@/i18n/locales'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { MUSCLES, type Muscle } from '@/data/exercises'
import { exerciseThumbUrl, pictureProps } from '@/data/exerciseImages'
import { RowThumb } from '@/components/ui/Row'
import { addCustomExercise, removeCustomExercise, searchLibrary } from '@/domain/exerciseLibrary'
import { cn } from '@/lib/utils'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { LEGACY_TO_REGISTRY } from '@/data/library/legacyExerciseMap'
import { ExerciseDatabase } from '@/features/library/ExerciseDatabase'
import { useLibrary } from '@/features/library/useLibrary'
import { SafetyNote, SafetyTags } from '@/features/library/SafetyNote'

/**
 * Übungsbibliothek: die Übungsdatenbank (132) als erster
 * Reiter; der zweite zeigt, was nur der alte Katalog kennt, und die eigenen
 * Übungen. Alte Einträge, die einer Datenbank-Übung entsprechen
 * (`legacyExerciseMap`), stehen nur noch einmal — in der Datenbank. Logs mit
 * alten Kennungen bleiben gültig.
 */
const field = 'mt-1.5 block min-h-11 w-full rounded-md border border-line bg-surface px-3 text-[16px]'

export function ExerciseLibraryScreen() {
  const { t, i18n } = useTranslation()
  const { customExercises, saveCustomExercises } = useAppData()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const [name, setName] = useState('')
  const [newMuscle, setNewMuscle] = useState<Muscle | ''>('')
  const [message, setMessage] = useState<string | null>(null)
  const lang = toAppLocale(i18n.language)
  const entries = useMemo(() => searchLibrary(query, customExercises, muscle, lang).filter((e) => !e.key || !LEGACY_TO_REGISTRY[e.key]), [query, customExercises, muscle, lang])
  const [tab, setTab] = useState<'db' | 'mine'>('db')
  const { exercises } = useLibrary()

  const add = () => {
    const r = addCustomExercise(customExercises, name, newMuscle || null, newId)
    if (!r.ok) return setMessage(t(`exlib.err.${r.error}`))
    saveCustomExercises(r.list)
    setName('')
    setMessage(null)
  }

  const tabs = (
    <SegmentedControl
        className="mb-3 !w-full"
        label={t('exlib.title')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'db', label: t('lib.tabDb', { n: exercises?.length ?? 132 }) },
          { value: 'mine', label: t('tr17.ownTab') },
        ]}
      />
  )

  return (
    <div data-testid="exercise-library">
      <ScreenHeader eyebrow={t('tr17.train')} title={t('tr17.exLibrary')} intro={t('exlib.intro')} />
      {tab === 'db' ? (
        <>
          {exercises ? <ExerciseDatabase exercises={exercises} tabs={tabs} /> : <p className="text-[14px] text-ink-secondary" data-testid="lib-loading">{t('lib.loading')}</p>}
        </>
      ) : (
      <>
      {tabs}

      <Panel className="mb-4" data-testid="exlib-add">
        <PanelHeader title={t('exlib.addTitle')} />
        <div className="space-y-3 px-4 pb-4">
          <label className="block text-[13px]"><span className="label-tag">{t('exlib.name')}</span><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} data-testid="exlib-name" className={field} /></label>
          <label className="block text-[13px]"><span className="label-tag">{t('exlib.muscle')}</span>
            <select value={newMuscle} onChange={(e) => setNewMuscle(e.target.value as Muscle | '')} data-testid="exlib-muscle" className={field}>
              <option value="">{t('exlib.noMuscle')}</option>
              {MUSCLES.map((m) => <option key={m} value={m}>{t(`training.muscles.names.${m}`)}</option>)}
            </select>
          </label>
          <button type="button" data-testid="exlib-add-button" onClick={add} className="k-action min-h-11 px-5 text-[13px] font-semibold">{t('exlib.add')}</button>
          {message && <p role="alert" className="text-[13px] text-accent-text" data-testid="exlib-message">{message}</p>}
          <p className="text-[12px] text-ink-secondary">{t('exlib.note')}</p>
        </div>
      </Panel>

      <label className="mb-3 block text-[13px]"><span className="label-tag">{t('exlib.search')}</span><input value={query} onChange={(e) => setQuery(e.target.value)} data-testid="exlib-search" className={field} /></label>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('exlib.muscle')}>
        <button type="button" aria-pressed={muscle == null} onClick={() => setMuscle(null)} data-testid="exlib-muscle-all" className={cn('min-h-11 rounded-pill border px-4 text-[13px]', muscle == null ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>{t('tpl.goal.all')}</button>
        {MUSCLES.map((m) => (
          <button key={m} type="button" aria-pressed={muscle === m} onClick={() => setMuscle(m)} data-testid={`exlib-muscle-${m}`} className={cn('min-h-11 rounded-pill border px-4 text-[13px]', muscle === m ? 'border-accent bg-accent-quiet text-accent-text' : 'border-line')}>{t(`training.muscles.names.${m}`)}</button>
        ))}
      </div>

      <section data-testid="exlib-list">
        <h2 className="section-title mb-2">{t('exlib.count', { n: entries.length })}</h2>
        <SafetyNote ids={entries.map((e) => e.key)} className="mb-2" />
        {entries.length === 0 ? (
          <p className="py-3 text-[14px] text-ink-secondary">{t('exlib.none')}</p>
        ) : (
          <ul className="grid lg:grid-cols-2 lg:gap-x-8">
            {entries.map((e) => {
              const img = exerciseThumbUrl(e.key)
              return (
                <li key={e.key ?? e.customId} className="flex min-h-[80px] items-center gap-3.5 border-b border-line py-3" data-testid={e.customId ? `exlib-custom-${e.customId}` : `exlib-item-${e.key}`}>
                  <span className="grid w-[57px] shrink-0 place-items-center [--cutout-glow:radial-gradient(closest-side,light-dark(transparent,rgb(255_255_255/0.34)),light-dark(transparent,rgb(255_255_255/0.14))_72%,transparent)] min-[360px]:w-[66px]">{img ? <img {...pictureProps(img, 66)} alt="" loading="lazy" decoding="async" className="h-[46px] w-[57px] shrink-0 rounded-[14px] bg-surface-sunken object-cover min-[360px]:h-[53px] min-[360px]:w-[66px]" /> : <RowThumb />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere]">{e.name} <SafetyTags id={e.key} /></span>
                    <span className="mt-0.5 block text-[13px] text-ink-secondary">{e.muscle ? t(`training.muscles.names.${e.muscle}`) : t('exlib.noMuscle')}{e.customId ? ` · ${t('exlib.own')}` : ''}</span>
                  </span>
                  {e.customId && <button type="button" data-testid={`exlib-remove-${e.customId}`} onClick={() => saveCustomExercises(removeCustomExercise(customExercises, e.customId!))} className="min-h-11 px-3 text-[13px] text-accent-text underline underline-offset-2">{t('own.delete')}</button>}
                </li>
              )
            })}
          </ul>
        )}
      </section>
      </>
      )}
    </div>
  )
}
