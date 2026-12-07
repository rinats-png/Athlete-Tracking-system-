import { useState } from 'react'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { getTest } from '@/data/testCatalog'
import { draftGoal, GOAL_DRAFT_VERSION, goalScope, MAX_GOAL_TEXT, validateGoalDraft, type GoalDraft } from '@/domain/goalDraft'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { useAppData } from '@/lib/store/AppDataProvider'
import { MAX_GOAL_FOCUS, type GoalFocusEntry } from '@/domain/goalFocusModel'

const EMPTY_DRAFT: GoalDraft = { version: GOAL_DRAFT_VERSION, testSlug: null, intent: null }
const inputClass = 'mt-1 block min-h-11 w-full rounded-md border border-line bg-surface px-3 py-2 text-base'

export function GoalFocusEditor() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data: { profile }, trainingContext, saveTrainingContext } = useAppData()
  const [text, setText] = useState('')
  const [edit, setEdit] = useState<GoalDraft | null>(null)
  const [saveError, setSaveError] = useState(false)
  const focus = trainingContext?.goalFocus ?? []
  const scope = goalScope(profile, focus)
  const name = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const draft = validateGoalDraft(edit, scope)
  const update = (entries: GoalFocusEntry[]) => {
    const saved = saveTrainingContext({ goalFocus: entries })
    setSaveError(!saved)
    return saved
  }

  const suggest = () => {
    const candidates = scope.map((testSlug) => {
      const test = getTest(testSlug)
      return { testSlug, labels: [name(testSlug), test?.name.de ?? '', test?.name.en ?? '', pick(test?.shortName, locale) ?? '', testSlug] }
    })
    setEdit(draftGoal(text, candidates, {
      improve: t('goalFocus.words.improve').split('|'),
      maintain: t('goalFocus.words.maintain').split('|'),
    }))
  }

  const move = (from: number, to: number) => {
    const next = [...focus]
    const [entry] = next.splice(from, 1)
    next.splice(to, 0, entry)
    update(next)
  }

  const confirm = () => {
    if (!draft?.testSlug || !draft.intent) return
    const next = { testSlug: draft.testSlug, intent: draft.intent }
    const existing = focus.some(({ testSlug }) => testSlug === next.testSlug)
    if (!existing && focus.length >= MAX_GOAL_FOCUS) return
    if (!update(existing ? focus.map((entry) => entry.testSlug === next.testSlug ? next : entry) : [...focus, next])) return
    setEdit(null)
    setText('')
  }

  return (
    <div className="space-y-3 border-t border-line px-4 py-4" data-testid="goal-focus">
      <header className="space-y-1">
        <h3 className="text-sm font-semibold">{t('goalFocus.title')}</h3>
        <p className="text-sm text-ink-secondary">{t('goalFocus.hint')}</p>
      </header>
      {focus.length > 0 && (
        <ol className="divide-y divide-line border-y border-line">
          {focus.map((entry, index) => (
            <li key={entry.testSlug} className="flex flex-wrap items-center justify-between gap-1 py-1" data-testid={`goal-focus-${entry.testSlug}`}>
              <button type="button" className="min-h-11 text-left text-sm hover:underline"
                onClick={() => setEdit({ version: GOAL_DRAFT_VERSION, ...entry })}>
                <span className="font-medium">{name(entry.testSlug)}</span>
                <span className="block text-ink-secondary">{t(`goalFocus.intent.${entry.intent}`)}</span>
              </button>
              <div className="flex">
                <Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => move(index, index - 1)}
                  aria-label={t('goalFocus.moveUp', { test: name(entry.testSlug) })}><ArrowUp size={16} aria-hidden /></Button>
                <Button type="button" variant="ghost" size="sm" disabled={index === focus.length - 1} onClick={() => move(index, index + 1)}
                  aria-label={t('goalFocus.moveDown', { test: name(entry.testSlug) })}><ArrowDown size={16} aria-hidden /></Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => { if (update(focus.filter((item) => item !== entry))) setEdit(null) }}
                  aria-label={t('goalFocus.remove', { test: name(entry.testSlug) })}><X size={16} aria-hidden /></Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {saveError && <p role="alert" className="text-sm text-critical">{t('goalFocus.saveError')}</p>}
      {!scope.length ? <p className="text-sm text-ink-secondary">{t('goalFocus.noSport')}</p> : (
        <>
          <label className="block text-sm">
            {t('goalFocus.text')}
            <textarea className={inputClass} rows={2} maxLength={MAX_GOAL_TEXT} value={text} onChange={(event) => {
              setText(event.target.value)
              setEdit(null)
            }} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={!text.trim()} onClick={suggest}>{t('goalFocus.suggest')}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(EMPTY_DRAFT)}>{t('goalFocus.choose')}</Button>
          </div>
          {draft && (
            <fieldset className="space-y-3 border-t border-line pt-3" data-testid="goal-focus-draft">
              <legend className="text-sm font-semibold">{t('goalFocus.review')}</legend>
              <label className="block text-sm">
                {t('goalFocus.whichTest')}
                <select className={inputClass} value={draft.testSlug ?? ''} data-testid="goal-focus-test"
                  onChange={(event) => setEdit({ ...draft, testSlug: event.target.value || null })}>
                  <option value="">{t('goalFocus.choose')}</option>
                  {scope.map((slug) => <option value={slug} key={slug}>{name(slug)}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                {t('goalFocus.whichIntent')}
                <select className={inputClass} value={draft.intent ?? ''} data-testid="goal-focus-intent"
                  onChange={(event) => setEdit({ ...draft, intent: event.target.value === 'improve' || event.target.value === 'maintain' ? event.target.value : null })}>
                  <option value="">{t('goalFocus.choose')}</option>
                  {(['improve', 'maintain'] as const).map((intent) => <option value={intent} key={intent}>{t(`goalFocus.intent.${intent}`)}</option>)}
                </select>
              </label>
              <p className="text-sm text-ink-secondary">{t('goalFocus.local')}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" data-testid="goal-focus-save"
                  disabled={!draft.testSlug || !draft.intent || (focus.length >= MAX_GOAL_FOCUS && !focus.some(({ testSlug }) => testSlug === draft.testSlug))}
                  onClick={confirm}>{t('actions.save')}</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(null)}>{t('actions.cancel')}</Button>
              </div>
            </fieldset>
          )}
        </>
      )}
    </div>
  )
}
