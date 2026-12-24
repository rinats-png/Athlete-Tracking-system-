import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { getTest } from '@/data/testCatalog'
import { focusWithoutComparison } from '@/domain/profilBezug'
import { heldText } from '@/features/shared/situationText'
import { useStaerken } from '@/features/shared/StaerkenListe'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import { formatChange } from '@/lib/resultView'
import { useAppData } from '@/lib/store/AppDataProvider'
import { TestLink } from './Zeilen'
import { GoalLine } from './ZielAnsicht'

/** So viele Einträge je Liste in der knappen Fassung. */
const COMPACT = 2
/** Im Leistungsprofil: so viele fällige Tests offen, die übrigen aufklappbar. */
const FOLDED = 3

/**
 * Schwächenanalyse ohne Fremdvergleich: drei getrennte Listen, keine
 * gemeinsame Rangfolge. Was sich daraus NICHT sagen lässt, steht dabei.
 *
 * `neben`: auf derselben Ansicht steht schon die Liste der Entwicklungsmöglichkeiten
 * (`staerken.ts`). Rückschritt und offenes Ziel stehen dann nur dort.
 */
export function Schwerpunkte({ compact = false, fold = false, neben = false, className }: { compact?: boolean; fold?: boolean; neben?: boolean; className?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const { profile, results } = data
  const profil = useStaerken()
  const focus = focusWithoutComparison(results, profile.testGoals, profile.disciplineId, reminderSettingsOf(profile), new Date(), profil)
  const regressions = neben ? [] : focus.regressions
  const goals = [...(neben ? [] : focus.openGoals), ...focus.goalsWithoutMeasurement]
  const cut = <T,>(list: T[]) => (compact ? list.slice(0, COMPACT) : list)
  const name = (slug: string) => pick(getTest(slug)?.name, locale) ?? slug
  const link = (slug: string) => <TestLink slug={slug} name={name(slug)} />
  const dueRow = (d: (typeof focus.due)[number]) => (
    <li key={d.slug} className="text-[13px] leading-relaxed text-ink-secondary">
      {link(d.slug)}
      <p>{t(data.profile.reminderIntervalDays[d.slug] != null ? 'profilBezug.focus.dueLine' : 'profilBezug.focus.dueLinePreset', { date: formatDate(d.lastPerformedAt, locale), days: d.intervalDays })}</p>
    </li>
  )

  return (
    <Panel className={className} data-testid="schwerpunkte">
      <PanelHeader title={t(neben ? 'profilBezug.focus.due' : 'profilBezug.focus.title')} subtitle={neben ? undefined : t('profilBezug.focus.sub')} />
      {(!neben || focus.held.length > 0) && (
        <Block testId="fokus-rueckschritt" title={t('profilBezug.focus.regression')} empty={t('profilBezug.focus.regressionNone')} count={regressions.length + focus.held.length} shown={compact ? COMPACT : undefined}>
          {cut(regressions).map((r) => (
            <li key={r.testSlug} className="text-[13px] leading-relaxed text-ink-secondary">
              {link(r.testSlug)}
              <p>
                {formatChange(r.testSlug, r.report, locale)} · {t(`athleteToday.changes.sub_${r.report.comparedTo}`)} · {formatDate(r.result.performedAt, locale)}
              </p>
            </li>
          ))}
          {cut(focus.held).slice(0, compact ? Math.max(0, COMPACT - regressions.length) : undefined).map((h) => (
            <li key={h.testSlug} className="text-[13px] leading-relaxed text-ink-secondary">
              {link(h.testSlug)}
              <p>{heldText(h.testSlug, h.held, t, locale)}</p>
            </li>
          ))}
        </Block>
      )}
      {(!neben || goals.length > 0) && (
        <Block testId="fokus-ziele" title={t('profilBezug.focus.goals')} empty={t('profilBezug.focus.goalsNone')} count={goals.length} shown={compact ? COMPACT : undefined}>
          {cut(goals).map((row) => <li key={row.testSlug}><GoalLine row={row} /></li>)}
        </Block>
      )}
      <Block testId="fokus-faellig" title={neben && !focus.held.length && !goals.length ? undefined : t('profilBezug.focus.due')} empty={t('profilBezug.focus.dueNone')} count={focus.due.length} shown={compact ? COMPACT : undefined}>
        {cut(fold ? focus.due.slice(0, FOLDED) : focus.due).map(dueRow)}
        {fold && focus.due.length > FOLDED && (
          <li>
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-accent-text">{t('profilBezug.focus.more', { count: focus.due.length - FOLDED })}</summary>
              <ul className="[&>li+li]:mt-2">{focus.due.slice(FOLDED).map(dueRow)}</ul>
            </details>
          </li>
        )}
      </Block>
      {!neben && <p className="border-t border-line px-4 py-2 text-[12px] leading-relaxed text-ink-secondary" data-testid="fokus-grenzen">{t('profilBezug.focus.limits')}</p>}
      {compact && (
        <Link to="/performance" className="flex min-h-11 items-center border-t border-line px-4 text-[13px] text-accent-text underline underline-offset-2">{t('profilBezug.focus.all')}</Link>
      )}
    </Panel>
  )
}

function Block({ title, empty, count, shown, testId, children }: { title?: string; empty: string; count: number; shown?: number; testId: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="border-t border-line px-4 py-3 first-of-type:border-t-0" data-testid={testId}>
      {title && <h3 className="label-tag">{title}</h3>}
      {count === 0 ? <p className="py-1 text-[13px] text-ink-secondary">{empty}</p> : <ul className="[&>li+li]:mt-2">{children}</ul>}
      {shown != null && count > shown && <p className="text-[12px] text-ink-secondary">{t('profilBezug.focus.more', { count: count - shown })}</p>}
    </div>
  )
}
