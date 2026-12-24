import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { getTest } from '@/data/testCatalog'
import { focusWithoutComparison } from '@/domain/profilBezug'
import { heldText } from '@/features/shared/situationText'
import { RuhendZeile, useStaerken } from '@/features/shared/StaerkenListe'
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
 * (`staerken.ts`). Rückschritt und offenes Ziel stehen dann nur dort. Ruhende
 * Hinweise stehen nur hier; der Leersatz erscheint nur ohne sie.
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
  const ruhend = (art: 'rueckschritt' | 'ziel') => focus.ruhend.filter((r) => r.art === art).map((r) => <RuhendZeile key={`ruht-${r.testSlug}`} eintrag={r} />)
  const ruhtRueck = ruhend('rueckschritt')
  const ruhtZiel = ruhend('ziel')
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
      {/* Steht «Wieder zu testen» schon als Zwischentitel da, trägt das Feld die allgemeine Überschrift. */}
      <PanelHeader title={t(neben && !(focus.held.length || goals.length || focus.ruhend.length) ? 'profilBezug.focus.due' : 'profilBezug.focus.title')} subtitle={neben ? undefined : t('profilBezug.focus.sub')} />
      {(!neben || focus.held.length + ruhtRueck.length > 0) && (
        <Block testId="fokus-rueckschritt" title={t('profilBezug.focus.regression')} empty={t('profilBezug.focus.regressionNone')} shown={compact ? COMPACT : undefined}>
          {[
            ...regressions.map((r) => (
              <li key={r.testSlug} className="text-[13px] leading-relaxed text-ink-secondary">
                {link(r.testSlug)}
                <p>
                  {formatChange(r.testSlug, r.report, locale)} · {t(`athleteToday.changes.sub_${r.report.comparedTo}`)} · {formatDate(r.result.performedAt, locale)}
                </p>
              </li>
            )),
            ...focus.held.map((h) => (
              <li key={h.testSlug} className="text-[13px] leading-relaxed text-ink-secondary">
                {link(h.testSlug)}
                <p>{heldText(h.testSlug, h.held, t, locale)}</p>
              </li>
            )),
            ...ruhtRueck,
          ]}
        </Block>
      )}
      {(!neben || goals.length + ruhtZiel.length > 0) && (
        <Block testId="fokus-ziele" title={t('profilBezug.focus.goals')} empty={t('profilBezug.focus.goalsNone')} shown={compact ? COMPACT : undefined}>
          {[...goals.map((row) => <li key={row.testSlug}><GoalLine row={row} /></li>), ...ruhtZiel]}
        </Block>
      )}
      <Block testId="fokus-faellig" title={neben && !focus.held.length && !goals.length && !focus.ruhend.length ? undefined : t('profilBezug.focus.due')} empty={t('profilBezug.focus.dueNone')} count={focus.due.length} shown={compact ? COMPACT : undefined}>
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

/** `count` fehlt, wenn `children` die ganze Liste ist: dann wird hier gekürzt. */
function Block({ title, empty, count, shown, testId, children }: { title?: string; empty: string; count?: number; shown?: number; testId: string; children: ReactNode }) {
  const { t } = useTranslation()
  const list = count == null ? (children as ReactNode[]) : null
  const total = count ?? list!.length
  return (
    <div className="border-t border-line px-4 py-3 first-of-type:border-t-0" data-testid={testId}>
      {title && <h3 className="label-tag">{title}</h3>}
      {total === 0 ? <p className="py-1 text-[13px] text-ink-secondary">{empty}</p> : <ul className="[&>li+li]:mt-2">{list && shown != null ? list.slice(0, shown) : children}</ul>}
      {shown != null && total > shown && <p className="text-[12px] text-ink-secondary">{t('profilBezug.focus.more', { count: total - shown })}</p>}
    </div>
  )
}
