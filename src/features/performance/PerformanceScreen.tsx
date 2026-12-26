import { useEmpfohlen } from '@/features/today/useEmpfohlen'
import { levelText } from '@/features/shared/levelText'
import { AussagenListe } from '@/features/shared/StaerkenListe'
import { useStaerken } from '@/features/shared/useStaerken'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { InfoNote } from '@/components/ui/InfoNote'
import { Row as UiRow, RowGroup } from '@/components/ui/Row'
import { BezugsProfil } from '@/features/profil/BezugsProfil'
import { Schwerpunkte } from '@/features/profil/Schwerpunkte'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { LatestTrend, trendOf } from './LatestTrend'
import { TestValues } from './TestValues'
import { Fold } from '@/features/profil/Zeilen'
import { useLocale } from '@/features/shared/useLocale'
import { basisLine } from '@/features/shared/basisLine'
import { useAppData } from '@/lib/store/AppDataProvider'
import { athleteToday } from '@/domain/performanceView'
import { axisLabel, isPendingAxis } from '@/data/profileAxes'
import { getTest } from '@/data/testCatalog'
import { ruhtText } from '@/features/shared/useStaerken'
import { heldText } from '@/features/shared/situationText'
import { disciplineById } from '@/data/sportProfiles'
import { pick } from '@/i18n/pick'
import type { AxisBasis } from '@/types/domain'
import { formatNumber } from '@/lib/format'

/**
 * Performance — das Leistungsprofil des Athleten (Produktdoktrin §8–§10, §14).
 *
 * Kein Gesamtwert: er würde fehlende Dimensionen verdecken. Oben drei Reiter
 * mit je einer Bezugsgrösse (`BezugsProfil`); unter «Vergleich» steht jede
 * Dimension mit Referenz, Alter der Messung und — wo es keine gibt — dem
 * Hinweis «ohne Einstufung» oder «keine Daten». Die Datenbasis liegt
 * aufklappbar am Ende.
 */
export function PerformanceScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data, coachMaxAge, workouts } = useAppData()
  const { profile, results } = data
  const today = useMemo(() => athleteToday({ profile, results, workouts }, new Date(), coachMaxAge), [profile, results, workouts, coachMaxAge])
  const groupOf = (basis: AxisBasis | null) => (basis ? pick(basis.label, locale) : null)
  const gapBasis = today.dimensions.find((d) => d.axisId === today.gap?.axisId)?.basis ?? null
  const discipline = disciplineById(profile.disciplineId)
  const unrated = today.unrated
  const covered = today.dimensions.filter((d) => d.status === 'referenced').length
  const oldest = today.dimensions.reduce<number | null>((acc, d) => (d.ageDays != null && (acc == null || d.ageDays > acc) ? d.ageDays : acc), null)
  const names = (slugs: string[]) => slugs.map((s) => pick(getTest(s)?.name, locale) ?? s).join(', ')
  // Stärke und Entwicklungsmöglichkeit nur aus `staerken.ts`; Entwicklung und Ziel stehen unter «Schwerpunkte».
  const profil = useStaerken()
  const imVergleich = profil.moeglichkeiten.filter((a) => a.grundlage === 'vergleich')
  const change = today.changes.find((c) => c.report.verdict === 'better' || c.report.verdict === 'worse') ?? null
  const empfohlen = useEmpfohlen(today.nextTest)
  const nextTest = empfohlen ? getTest(empfohlen.slug) : null

  const eyebrow = [pick(discipline?.name, locale) ?? t('performance.eyebrow'), [profile.firstName, profile.lastName].filter(Boolean).join(' ')].filter(Boolean).join(' / ')
  // Ohne jede Einordnung (weder geprüfte Norm noch Orientierung) sagt die Karte, was trotzdem gilt.
  const noNorm = !today.anyRated && today.orientationGaps.length === 0 && results.some((r) => r.score != null)
  const hero = trendOf(results)

  return (
    <div data-testid="performance-screen">
      <ScreenHeader eyebrow={eyebrow} title={t('performance.title')} intro={t('performance.intro')} />

      <BezugsProfil
        head={hero && <LatestTrend results={results} />}
        side={
          <>
            <TestValues results={results} without={hero?.last.testSlug ?? null} />
            {noNorm && (
              <Panel className="flex items-start gap-3 p-4" data-testid="perf-no-norm">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent-quiet text-accent-text"><Info size={20} /></span>
                <div className="min-w-0 hyphens-auto [overflow-wrap:anywhere]">
                  <h2 className="text-[16px] leading-snug font-bold">{t('performance.noNorm')}</h2>
                  <p className="mt-1 text-[14px] text-ink-secondary">{t('performance.noNormBody')}</p>
                </div>
              </Panel>
            )}
            <Panel className="divide-y divide-line px-4">
              <Card title={t('performance.cards.change')} testId="perf-change">
                {change ? (
                  <>
                    <p className="text-[17px] leading-snug font-bold">{pick(getTest(change.slug)?.name, locale) ?? change.slug}</p>
                    <p className="text-[13px] text-ink-secondary">{t(`athleteToday.changes.verdict.${change.report.verdict}`)}</p>
                    {change.ruht && <p className="text-[13px] text-ink-secondary" data-testid="perf-change-ruht">{ruhtText(change.ruht, change.result.performedAt, t, locale)}</p>}
                    <p className="text-[12px] text-ink-muted" data-testid="perf-change-counts">{t('change.counts', { ...today.changeCounts })}</p>
                    <Link to={`/verlauf/test/${change.slug}`} className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('performance.links.history')}</Link>
                  </>
                ) : today.held?.report.held ? (
                  <>
                    <p className="text-[17px] leading-snug font-bold">{pick(getTest(today.held.slug)?.name, locale) ?? today.held.slug}</p>
                    <p className="text-[13px] text-ink-secondary">{heldText(today.held.slug, today.held.report.held, t, locale)}</p>
                    <Link to={`/verlauf/test/${today.held.slug}`} className="inline-flex min-h-11 items-center text-[13px] text-accent-text underline underline-offset-2">{t('performance.links.history')}</Link>
                  </>
                ) : (
                  <p className="text-[13px] text-ink-secondary">{t('performance.cards.changeNone')}</p>
                )}
              </Card>
              <Card title={t('performance.cards.next')} testId="perf-next">
                {nextTest && empfohlen ? (
                  <>
                    <p className="text-[17px] leading-snug font-bold">{pick(nextTest.name, locale)}</p>
                    <p className="text-[13px] text-ink-secondary">{t(`overview.reasons.${empfohlen.reasons[0] ?? 'core'}`)}</p>
                    <Link to={`/tests/${empfohlen.slug}`} className="k-action mt-3 inline-flex min-h-[46px] items-center gap-2.5 rounded-pill px-5 py-2 text-[15px] leading-tight font-bold">
                      {t('actions.startTest')}
                    </Link>
                  </>
                ) : (
                  <p className="text-[13px] text-ink-secondary">{t('performance.cards.none')}</p>
                )}
              </Card>
            </Panel>
          </>
        }
        compare={(mode) => (
          <>
            <Panel data-testid="perf-dimensions">
              <PanelHeader title={t('performance.dimensions.title')} note={mode === 'population' ? t('performance.dimensions.sub') : undefined} />
              <ul className="px-4 pb-3">
                {today.dimensions.map((d) => (
                  <li key={d.axisId} className="border-t border-line py-3 first:border-t-0" data-testid={`dim-${d.axisId}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="min-w-0 text-[15px] font-medium hyphens-auto [overflow-wrap:anywhere]">{axisLabel(d.axisId, t, locale)}</span>
                      {(d.status === 'unmeasured' || (mode === 'population' && d.status !== 'referenced')) ? (
                        <span className="rounded-pill bg-surface-sunken px-2.5 py-0.5 text-[12px] text-ink-secondary">{t(`performance.status.${d.status}`)}</span>
                      ) : mode === 'population' ? (
                        <span className="readout text-[18px]">{levelText(d.score, t)}</span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-muted">
                      {d.status === 'unvalued'
                        ? t('performance.dimensions.unvalued')
                        : d.status === 'unmeasured'
                        ? t(isPendingAxis(d.axisId) ? 'performance.dimensions.pending' : 'performance.dimensions.unmeasured')
                        : [
                            mode === 'personal_best'
                              ? d.personal != null ? t('performance.dimensions.personal', { percent: formatNumber(d.personal, locale, 1) }) : null
                              : d.status === 'noReference' ? t('performance.dimensions.noReference') : (groupOf(d.basis) ?? t('performance.dimensions.reference')),
                            d.ageDays != null ? t('performance.dimensions.age', { count: d.ageDays }) : null,
                            mode === 'population' && d.open ? t('performance.dimensions.open') : null,
                            mode === 'population' && d.orientation ? t('lever.orientation') : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
            {mode === 'population' && (
              <Panel className="divide-y divide-line px-4">
                <Card title={t('overview.strengths')} testId="perf-strongest">
                  {profil.staerken.length ? (
                    <div className="-mx-4"><AussagenListe aussagen={profil.staerken} limit={3} /></div>
                  ) : (
                    <p className="text-[13px] text-ink-secondary">{unrated > 0 ? t('overview.unrated', { count: unrated }) : t('staerken.keine')}</p>
                  )}
                </Card>
                {imVergleich.length > 0 && (
                  <Card title={t('staerken.moeglichkeiten')} testId="perf-potential">
                    <div className="-mx-4"><AussagenListe aussagen={imVergleich} /></div>
                  </Card>
                )}
                <Card title={t('performance.cards.gap')} testId="perf-gap">
                  {today.gap ? (
                    <>
                      <p className="text-[17px] leading-snug font-bold">{axisLabel(today.gap.axisId, t, locale)}</p>
                      <p className="text-[12px] text-ink-secondary">{t('performance.cards.gapNote', { level: levelText(today.gap.score, t) })}</p>
                      {groupOf(gapBasis) && <p className="text-[12px] text-ink-muted">{groupOf(gapBasis)}</p>}
                    </>
                  ) : (
                    <p className="text-[13px] text-ink-secondary">{today.openGaps.length > 1 ? t('athleteToday.gap.several', { axes: today.openGaps.map((g) => axisLabel(g.axisId, t, locale)).join(', ') }) : today.anyRated ? t('performance.cards.gapNone') : unrated > 0 ? t('overview.unrated', { count: unrated }) : t('performance.cards.none')}</p>
                  )}
                  {today.orientationGaps.length > 0 && (
                    <p className="mt-1 text-[13px] text-ink-secondary" data-testid="perf-gap-orientation">
                      {t('lever.orientation')}: {today.orientationGaps.map((g) => axisLabel(g.axisId, t, locale)).join(', ')}
                    </p>
                  )}
                </Card>
              </Panel>
            )}
          </>
        )}
      />

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8">
        <Schwerpunkte fold />

        <div className="min-w-0 space-y-4">
          <Fold testId="perf-basis" defaultOpen={results.every((r) => r.score == null)} title={t('performance.basis.title')} sub={<span data-testid="perf-confidence">{t('performance.confidence', { line: basisLine(t, today.basis) })}</span>}>
            <dl className="px-4 pb-3 text-[14px]">
              {today.coverage && (
                <Row label={t('performance.basis.coverage')} value={t('athleteToday.coverage', { measured: today.coverage.measured, total: today.coverage.total })} testId="perf-coverage" />
              )}
              {oldest != null && <Row label={t('performance.basis.oldest')} value={t('performance.basis.days', { count: oldest })} />}
              <Row label={t('performance.basis.references')} value={t('performance.basis.referencesValue', { covered, total: today.dimensions.length })} />
            </dl>
            {today.coverage && today.coverage.missing.length > 0 && (
              <p className="border-t border-line px-4 py-2 text-[12px] leading-relaxed text-ink-secondary" data-testid="perf-missing">
                {t('performance.basis.missing', { names: names(today.coverage.missing) })}
              </p>
            )}
            {today.coverage && today.coverage.stale.length > 0 && (
              <p className="px-4 pb-2 text-[12px] text-ink-secondary">{t('performance.basis.stale', { count: today.coverage.stale.length })}</p>
            )}
            <InfoNote text={t('performance.basis.noTotal')} className="px-4 pb-2" />
          </Fold>

          <RowGroup title={t('performance.linksTitle')}>
            {(
              [
                ['/verlauf', 'history'],
                ['/verlauf/werte', 'values'],
                ['/verlauf/erinnerungen', 'reminders'],
                ['/analyse', 'analysis'],
                ['/bericht', 'report'],
                ['/uebersicht', 'overview'],
              ] as const
            ).map(([to, key]) => <UiRow key={key} to={to} title={t(`performance.links.${key}`)} />)}
          </RowGroup>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 border-t border-line py-2 first:border-t-0" data-testid={testId}>
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="readout min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
    </div>
  )
}

/** Eine Aussage als ruhige Zeile in der gemeinsamen Karte — keine Karte in der Karte. */
function Card({ title, testId, children }: { title: string; testId: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 py-3.5 hyphens-auto [overflow-wrap:anywhere]" data-testid={testId}>
      <p className="label-tag mb-1">{title}</p>
      {children}
    </div>
  )
}
