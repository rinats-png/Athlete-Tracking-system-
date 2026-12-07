import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { answer, askableTests, QUESTIONS, type Fact, type QuestionKey } from '@/domain/askKydon'
import { getTest } from '@/data/testCatalog'
import { pick } from '@/i18n/pick'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PhraseButton } from '@/components/PhraseButton'
import { GoalSignals } from '@/features/shared/GoalSignals'

/**
 * Fragen an KYDON (Produktdoktrin §30): feste Fragen, deterministische
 * Antworten. Die Fakten kommen aus `domain/askKydon`, hier werden sie nur in
 * der Sprache des Nutzers ausgeschrieben.
 */
export function AskScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, workouts, trainingContext } = useAppData()
  const tests = useMemo(() => askableTests(data.results), [data.results])
  const [question, setQuestion] = useState<QuestionKey>('changed')
  const [slug, setSlug] = useState<string | null>(null)
  const needsTest = QUESTIONS.find((q) => q.key === question)?.needsTest ?? false
  const testSlug = slug ?? tests[0] ?? null

  const result = useMemo(
    () => answer(question, { athlete: { profile: data.profile, results: data.results, workouts }, reminders: reminderSettingsOf(data.profile), testSlug }),
    [question, data.profile, data.results, workouts, testSlug],
  )
  const name = (s: string) => pick(getTest(s)?.name, locale) ?? s

  const text = (f: Fact): string => {
    const p: Record<string, unknown> = { ...f.params }
    if (typeof p.slug === 'string') p.name = name(p.slug)
    let key = `ask.fact.${f.key}`
    if (f.key === 'verdict' || f.key === 'changed') key = `ask.fact.${f.key}_${String(p.verdict)}`
    if (f.key === 'goalState') {
      const state = t(`intelligence.state.${String(p.state)}`)
      return typeof p.detectable === 'number'
        ? `${state} ${t('intelligence.threshold', { value: formatNumber(p.detectable, locale, 1) })}`
        : state
    }
    if (f.key === 'level') return t('ask.fact.level', { level: t(`performance.level.${String(p.level)}`) })
    if (f.key === 'component') p.name = t(`ask.comp.${String(p.name)}`)
    return t(key, p)
  }

  return (
    <div data-testid="ask-screen">
      <ScreenHeader eyebrow={t('ask.eyebrow')} title={t('ask.title')} intro={t('ask.intro')} />
      <div className="mb-4 empty:hidden"><GoalSignals profile={data.profile} results={data.results} goalFocus={trainingContext?.goalFocus} /></div>
      <div className="kydon-workbench items-start gap-4">
        <Panel className="min-w-0 overflow-hidden">
          <div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-1" role="group" aria-label={t('ask.title')}>
            {QUESTIONS.map((q) => (
              <button
                key={q.key}
                type="button"
                data-testid={`ask-q-${q.key}`}
                aria-pressed={question === q.key}
                onClick={() => setQuestion(q.key)}
                className={cn(
                  'flex min-h-12 w-full items-center px-3 py-2 text-left text-[14px] last:odd:col-span-2 focus-visible:-outline-offset-2 lg:px-4 lg:last:odd:col-span-1',
                  question === q.key ? 'bg-accent-quiet font-semibold text-accent-text' : 'bg-surface hover:bg-surface-sunken',
                )}
              >
                {t(`ask.q.${q.key}`)}
              </button>
            ))}
          </div>
        </Panel>
        <Panel className="mineral-surface kydon-data min-w-0" data-testid="ask-answer">
          <PanelHeader title={t(`ask.q.${question}`)} />
          {needsTest && (
            <div className="px-4 py-3">
              {tests.length === 0 ? (
                <p className="text-[14px] text-ink-secondary">{t('ask.noTests')}</p>
              ) : (
                <label className="grid max-w-md gap-1 text-[14px]">
                  <span className="text-ink-secondary">{t('ask.chooseTest')}</span>
                  <select data-testid="ask-test" value={testSlug ?? ''} onChange={(e) => setSlug(e.target.value)} className="min-h-11 w-full rounded-md border border-line-strong bg-surface px-3">
                    {tests.map((s) => <option key={s} value={s}>{name(s)}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
          <ul className="space-y-2 px-4 pb-3 text-[15px] leading-relaxed" aria-live="polite">
            {result.facts.map((f, i) => <li key={`${f.key}-${i}`}>{text(f)}</li>)}
          </ul>
          {!result.empty && <PhraseButton key={`${locale}-${question}-${testSlug}`} kind="answer" facts={result.facts} renderFact={text} />}
          {result.link && (
            <p className="px-4 pb-3">
              <Link to={result.link} className="inline-flex min-h-11 items-center text-[14px] text-accent-text underline underline-offset-2">
                {t('ask.details')}
              </Link>
            </p>
          )}
          <p className="border-t border-line px-4 py-3 text-[13px] text-ink-secondary">{t('ask.note')}</p>
        </Panel>
      </div>
    </div>
  )
}
