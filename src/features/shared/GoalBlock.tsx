import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Target, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { NumberField } from '@/components/ui/NumberField'
import { DurationField } from '@/components/ui/DurationField'
import { useLocale } from './useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { getTest } from '@/data/testCatalog'
import { incomparableReason } from '@/domain/protocolMatch'
import { evaluateResult } from '@/domain/evaluation'
import { goalLooksReversed, goalOtherCount } from '@/domain/testGoal'
import { ratingContextOf } from '@/features/shared/profileContext'
import { formatGoalValue } from '@/lib/resultView'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Das eigene Ziel für einen Test, mit dem Weg dorthin.
 *
 * Der Fortschritt zählt ab der ersten Messung, nicht ab null — sonst stünde
 * bei einer Sprintzeit immer über 90 % und der Balken sagte nichts. Gerechnet
 * wird über die gemeinsame Auswertung (`domain/evaluation.ts`): Stand der
 * angezeigten Messung in ihrer Variante. Darunter getrennt, ob der Weg und der
 * Abstand mehr sind als Schwankung.
 */
export function GoalBlock({ result }: { result: StoredResult }) {
  const testSlug = result.testSlug
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, saveProfile, coachMaxAge } = useAppData()
  const test = getTest(testSlug)
  const goal = data.profile.testGoals[testSlug]
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<number | null>(goal ?? null)

  if (!test) return null
  const evaluation = evaluateResult(data.results, result, { context: ratingContextOf(data.profile), goal, maxAge: coachMaxAge }).goal
  const progress = evaluation.available ? evaluation.progress : null
  // Ziel je Test, Messung je Variante: bei mehreren Varianten kein «erreicht».
  const unclear = evaluation.available && evaluation.variantUnclear
  const hideReached = progress?.reached === true && (progress.metAtStart || unclear)
  const shown = (v: number) => formatGoalValue(testSlug, v, goal ?? v, locale)
  const others = goalOtherCount(data.results, result)
  // Zeiten wie beim Erfassen in Minuten und Sekunden.
  const duration = test.fields.find((f) => f.key === test.primaryMetric)?.type === 'duration'
  const unfit = data.results.some((r) => r.testSlug === testSlug && r.score != null && incomparableReason(r) != null)

  const save = () => {
    const next = { ...data.profile.testGoals }
    if (draft == null) delete next[testSlug]
    else next[testSlug] = draft
    saveProfile({ testGoals: next })
    setEditing(false)
  }

  const clear = () => {
    const next = { ...data.profile.testGoals }
    delete next[testSlug]
    saveProfile({ testGoals: next })
    setDraft(null)
    setEditing(false)
  }

  if (editing || goal == null) {
    return (
      <div className="border-t border-line px-4 py-3">
        <span className="label-tag">{t('goal.title')}</span>
        {editing ? (
          <div className="mt-2 space-y-2">
            {duration ? (
              <DurationField label={t('outlook.goal.time')} value={draft} onChange={setDraft} />
            ) : (
              <NumberField
                label={t('goal.field', { unit: test.primaryUnit })}
                unit={test.primaryUnit}
                value={draft}
                onChange={setDraft}
                step={0.01}
              />
            )}
            {draft != null && goalLooksReversed(data.results, testSlug, draft) && (
              <p className="text-[12px] text-warning">{t('goal.reversed')}</p>
            )}
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={draft == null}>
                {t('actions.save')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                {t('actions.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-1">
            <p className="text-[13px] text-ink-secondary">{t('goal.none')}</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => setEditing(true)}>
              <Target size={14} aria-hidden />
              {t('goal.set')}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="border-t border-line px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="label-tag">{t('goal.title')}</span>
        <Button variant="ghost" size="sm" onClick={clear} aria-label={t('goal.remove')}>
          <X size={14} aria-hidden />
        </Button>
      </div>
      <p className="mt-1 flex items-baseline gap-2 text-[13px]">
        <span className="readout text-[20px] tabular-nums">{shown(goal)}</span>
        {/* Schon beim Ausgangswert erfüllt ist kein Erfolg: dort steht nur der Satz darunter. */}
        {progress && !hideReached && (
          <span className="text-ink-muted" data-testid="goal-state">
            {progress.reached ? t('goal.reached') : progress.remaining === 0 ? t('outlook.goal.almost') : t('outlook.goal.remaining', { amount: shown(progress.remaining) })}
          </span>
        )}
      </p>
      {!progress && unfit && <p className="mt-1 text-[12px] text-ink-muted">{t('goal.notComparable')}</p>}
      {progress?.percent != null && !(unclear && progress.reached) && (
        <>
          <div className="mt-2 h-1.5 overflow-hidden rounded-pill bg-surface-sunken" aria-hidden>
            <div
              className={progress.reached ? 'h-full bg-good' : 'h-full bg-accent'}
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <p className="mt-1 text-[12px] text-ink-muted">
            {t('goal.fromStart', { percent: progress.percent, start: shown(progress.start) })}
          </p>
        </>
      )}
      {others > 0 && (
        <p className="mt-1 text-[12px] leading-relaxed text-ink-muted" data-testid="goal-other">
          {t('outlook.goal.other', { count: others })}
        </p>
      )}
      {unclear && (
        <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary" data-testid="goal-variant">
          {t('outlook.goal.variant')}
        </p>
      )}
      {progress && !(unclear && progress.reached) && (
        <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary" data-testid="goal-certainty">
          {progress.metAtStart && progress.reached
            ? t('outlook.goal.metAtStart')
            : progress.count < 2
              ? t('outlook.goal.one')
              : t(`outlook.goal.since.${progress.sinceStart}`)}
          {evaluation.available && evaluation.certainty === 'within_noise' && ` ${t('outlook.goal.close')}`}
        </p>
      )}
      <Button variant="ghost" size="sm" className="mt-1 -ml-2" onClick={() => setEditing(true)}>
        {t('goal.change')}
      </Button>
    </div>
  )
}
