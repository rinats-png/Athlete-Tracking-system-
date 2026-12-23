import { ratingContextOf } from '@/domain/referenceSelection'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { meaningLines } from '@/domain/meaning'
import { compareOnTest, coverageOnTest } from '@/domain/groupCompare'
import { incomparableReason } from '@/domain/protocolMatch'
import { ExclusionLines } from '@/features/shared/ExclusionLines'
import { Currency, PeriodSelect } from '@/features/shared/RankPeriod'
import { useAthleteNames } from '@/features/coach/useAthleteNames'
import { teamRoster } from '@/domain/athleteName'
import { getTest } from '@/data/testCatalog'
import { formatDate, formatMeasurement } from '@/lib/format'
import type { Rating } from '@/domain/rating'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Was ein Messwert bedeutet, in Sätzen.
 *
 * Steht bewusst ÜBER der Referenztabelle und nicht darunter: wer eine Zahl
 * sieht, die er nicht einordnen kann, liest keine Tabelle mehr. Der Satz
 * muss vor der Tabelle kommen, nicht als ihre Fussnote.
 */
export function MeaningPanel({ result, rating }: { result: StoredResult; rating: Rating }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const profile = data.profile

  const lines = useMemo(
    () =>
      meaningLines({
        result,
        rating,
        results: data.results,
        locale,
        context: ratingContextOf(profile),
        nextInput: {
          disciplineId: profile.disciplineId,
          additionalDisciplineIds: profile.additionalDisciplineIds,
          goalKey: profile.goalKey,
          sex: profile.sex,
          birthDate: profile.birthDate,
          reminderIntervalDays: profile.reminderIntervalDays,
          results: data.results,
        },
        // Ohne jede Vergleichsgruppe nennt der Ergebnisbildschirm den Grund schon einmal.
      }).filter((line) => rating.comparison || (line.key !== 'noReference' && line.key !== 'noLevel')),
    [result, rating, data.results, locale, profile],
  )

  if (lines.length === 0) return null

  return (
    <Panel className="lg:col-span-2">
      <PanelHeader title={t('meaning.title')} subtitle={t('meaning.hint')} />
      <ol className="divide-y divide-line">
        {lines.map((line) => (
          <li key={line.key} className="px-4 py-3">
            <p className="text-[13px] leading-relaxed">
              {t(line.fullKey ?? `meaning.${line.key}`, { ...line.params, text: line.text ?? '' })}
            </p>
            {line.to && (
              <Button asChild variant="outline" size="sm" className="mt-2">
                <Link to={line.to}>{t('meaning.nextGo')}</Link>
              </Button>
            )}
          </li>
        ))}
      </ol>
    </Panel>
  )
}

/**
 * Die Einordnung im eigenen Kader.
 *
 * DER GRUND, WARUM ES DAS GIBT: 68 der 82 Tests haben keine publizierte
 * Referenz. Gegen eine Norm lässt sich dort nichts sagen — gegen die eigenen
 * zwölf Kadermitglieder sehr wohl. Das ist keine Wissenschaft und darf auch
 * nicht so aussehen; es ist aber ehrlich, und für den, der danebensteht, ist
 * es die nähere Frage.
 *
 * Nur im Trainermodus: im Einzelmodus gibt es keine Gruppe, und ein «Rang 1
 * von 1» wäre eine Auszeichnung für Alleinsein.
 */
export function GroupStandingPanel({ result }: { result: StoredResult }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { role, athletes, activeAthleteId } = useAppData()

  const roster = useMemo(() => teamRoster(athletes), [athletes])
  const nameOf = useAthleteNames()
  const [sinceDays, setSinceDays] = useState<number | null>(null)
  const { comparison, coverage } = useMemo(() => {
    // Ist die angezeigte Messung selbst mit nichts vergleichbar, gilt das häufigste Verfahren wie im Athletenvergleich.
    const like = incomparableReason(result) == null ? result : undefined
    return {
      comparison: compareOnTest(result.testSlug, roster, like, { sinceDays }),
      coverage: coverageOnTest(result.testSlug, roster, like, { sinceDays }),
    }
  }, [roster, result, sinceDays])

  // Das Eigenprofil des Trainers gehört nicht zur Gruppe — weder im Rang noch als Leser.
  if (role !== 'coach' || roster.length < 2 || !roster.some((a) => a.id === activeAthleteId)) return null
  const test = getTest(result.testSlug)
  if (!test) return null

  const mine = comparison?.entries.find((e) => e.athleteId === activeAthleteId) ?? null
  const values = comparison?.entries.map((e) => e.value) ?? []
  const sorted = [...values].sort((a, b) => a - b)
  const median =
    sorted.length === 0
      ? null
      : sorted.length % 2 === 1
        ? sorted[(sorted.length - 1) / 2]
        : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2

  const ranked = mine != null && comparison != null && comparison.covered >= 2
  const { excluded, outside } = coverage
  const unexplained = outside + excluded.noValue + excluded.incomparable + excluded.outdated + excluded.method === 0
  const shownValue = (value: number) => {
    const shown = formatMeasurement(value, test.primaryUnit, locale)
    return `${shown.value}${shown.unit ? ` ${shown.unit}` : ''}`
  }

  return (
    <Panel className="lg:col-span-2" data-testid="group-standing">
      <PanelHeader title={t('meaning.group.title')} subtitle={t('meaning.group.hint')} />
      <div className="space-y-2 px-4 py-3">
        <PeriodSelect value={sinceDays} onChange={setSinceDays} />
        {ranked ? (
          <>
            <p className="readout text-[20px]">{t('meaning.group.rank', { rank: mine.rank, count: comparison.covered })}</p>
            {median != null && <p className="text-[13px] text-ink-secondary">{t('meaning.group.median', { median: shownValue(median) })}</p>}
            {mine.performedAt !== result.performedAt && (
              <p className="text-[13px] text-ink-secondary">{t('compare.period.rankDate', { date: formatDate(mine.performedAt, locale) })}</p>
            )}
          </>
        ) : (
          unexplained && <p className="text-[13px] text-ink-secondary">{t('meaning.group.alone')}</p>
        )}
        {comparison != null && comparison.entries.length > 0 && (
          <ol className="divide-y divide-line text-[13px]">
            {comparison.entries.map((entry) => (
              <li key={entry.athleteId} className="py-1">
                <span className="readout mr-2">{entry.rank}</span>
                {nameOf(entry.athleteId)} · <span className="readout">{shownValue(entry.value)}</span> · {formatDate(entry.performedAt, locale)}
                <Currency entry={entry} />
              </li>
            ))}
          </ol>
        )}
        <div className="text-[12px] text-ink-muted">
          {outside > 0 && <p>{t('compare.period.outside', { count: outside })}</p>}
          <ExclusionLines excluded={excluded} reasons={['noValue', 'incomparable', 'outdated']} />
          {excluded.method > 0 && <p>{t('compare.gaps.method', { count: excluded.method })}</p>}
          {comparison?.gaps.filter((gap) => gap !== 'method').map((gap) => (
            <p key={gap}>{t(`compare.gaps.${gap}`, { days: comparison.spreadDays })}</p>
          ))}
        </div>
      </div>
    </Panel>
  )
}
