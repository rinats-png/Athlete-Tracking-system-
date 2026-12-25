import { basisLineOfFacts } from '@/features/shared/basisLine'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, CircleHelp } from 'lucide-react'
import { IconTile, RowGroup } from '@/components/ui/Row'
import { useTranslation } from 'react-i18next'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useAppData } from '@/lib/store/AppDataProvider'
import { answer, askableTests, QUESTIONS, type Fact, type QuestionKey } from '@/domain/askKydon'
import { getTest } from '@/data/testCatalog'
import { situationText } from '@/features/shared/situationText'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PhraseButton } from '@/components/PhraseButton'

/**
 * Fragen an KYDON (Produktdoktrin §30): feste Fragen, deterministische
 * Antworten. Die Fakten kommen aus `domain/askKydon`, hier werden sie nur in
 * der Sprache des Nutzers ausgeschrieben.
 */
export function AskScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, workouts } = useAppData()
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

  // Ohne Tausendertrenner, damit eine Zahl als eine Zahl lesbar bleibt. «count» und «n» steuern die Mehrzahl und bleiben Zahlen.
  const shown = (v: unknown): unknown => {
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return formatDate(v, locale)
    return typeof v === 'number' && !Number.isInteger(v) ? new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false }).format(v) : v
  }

  const text = (f: Fact): string => {
    // Die Fakten bleiben roh (der Zahlenwächter prüft gegen sie); nur die Anzeige folgt der Sprache.
    const p: Record<string, unknown> = Object.fromEntries(Object.entries(f.params).map(([k, v]) => [k, shown(v)]))
    if (typeof p.slug === 'string') p.name = name(p.slug)
    let key = `ask.fact.${f.key}`
    if (f.key === 'verdict' || f.key === 'changed') key = `ask.fact.${f.key}_${String(p.verdict)}`
    if (f.key === 'heldAbove' || f.key === 'heldBelow') return situationText(f, t, locale)!
    if (f.key === 'changedOf') return t('change.counts', p)
    if (f.key === 'basis') return basisLineOfFacts(t, p)
    return t(key, p)
  }

  return (
    <div data-testid="ask-screen">
      <ScreenHeader eyebrow={t('v17.fromData')} title={t('ask.title')} />
      <p className="mb-3 w-fit max-w-full rounded-[var(--radius-card)] bg-[var(--k-second)] px-4 py-3 text-[15px] text-[color:var(--k-second-ink)]">{t(`ask.q.${question}`)}</p>

      {needsTest && (
        <div className="mb-4">
          {tests.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">{t('ask.noTests')}</p>
          ) : (
            <label className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-ink-secondary">{t('ask.chooseTest')}</span>
              <select data-testid="ask-test" value={testSlug ?? ''} onChange={(e) => setSlug(e.target.value)} className="min-h-11 rounded-md border border-line bg-surface px-3">
                {tests.map((s) => (
                  <option key={s} value={s}>
                    {name(s)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <section className="deep-card mb-5 min-w-0 p-5" data-testid="ask-answer">
        <h2 className="eyebrow">{t('v17.yourMeasurements')}</h2>
        <ul className="mt-3 space-y-2 text-[15px] leading-relaxed">
          {result.facts.map((f, i) => (
            <li key={`${f.key}-${i}`}>{text(f)}</li>
          ))}
        </ul>
        {!result.empty && <PhraseButton kind="answer" facts={result.facts} />}
        {result.link && (
          <Link to={result.link} className="k-action mt-4 inline-flex min-h-11 items-center gap-2.5 rounded-pill px-5 py-2 text-[14px] font-bold">
            {t('ask.details')}
            <ArrowRight size={18} aria-hidden />
          </Link>
        )}
      </section>

      <RowGroup title={t('v17.moreQuestions')} className="mb-3">
        <div className="divide-y divide-line" role="group" aria-label={t('ask.title')}>
          {QUESTIONS.map((q) => (
            <button
              key={q.key}
              type="button"
              data-testid={`ask-q-${q.key}`}
              aria-pressed={question === q.key}
              onClick={() => setQuestion(q.key)}
              className={cn('flex min-h-14 w-full items-center gap-3 py-2 text-left text-[15px] font-bold', question === q.key && 'text-accent-text')}
            >
              <IconTile><CircleHelp aria-hidden /></IconTile>
              <span className="min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">{t(`ask.q.${q.key}`)}</span>
              <ChevronRight size={17} aria-hidden className="shrink-0 text-ink-muted" />
            </button>
          ))}
        </div>
      </RowGroup>
      <p className="px-px text-[13px] text-ink-secondary">{t('ask.note')}</p>
      <p className="mt-1 px-px text-[13px] text-ink-secondary">{t('ask.intro')}</p>
    </div>
  )
}
