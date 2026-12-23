import { PersonName } from './PersonName'
import { useAthleteNames } from './useAthleteNames'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Printer } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { teamRoster } from '@/domain/athleteName'
import { getTest } from '@/data/testCatalog'
import { coachProof } from '@/domain/coachProof'
import { formatDate } from '@/lib/format'
import { formatChange } from '@/lib/resultView'
import { cn } from '@/lib/utils'
import { pick } from '@/i18n/pick'
import { ScrollRegion } from '@/components/ui/ScrollRegion'

/**
 * Wirksamkeitsnachweis — für den Druck gebaut, wie der Bericht.
 *
 * Die Zahlen oben sind die, die jemand einem Vorstand zeigt. Die Tabellen
 * darunter sind die, die er zeigt, wenn nachgefragt wird. Rückgänge und
 * unbelegte Veränderungen stehen mit derselben Schriftgrösse dabei — ein
 * Nachweis, der nur die Gewinne zeigt, ist Werbung.
 */
export function CoachProofScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { athletes, role, store } = useAppData()
  const proof = useMemo(() => coachProof(athletes), [athletes])
  // Jede Zahl steht neben den beurteilten Vergleichen: Bei vielen zeigt schon der Zufall einzelne.
  const judged = proof.totalGains + proof.totalDrops + proof.totalWithinNoise
  const nothing = proof.athletes.every((a) => a.testsCompared === 0)
  // Der Filter sucht Zeilen; die Zahlen oben und je Test gelten weiter für alle.
  const filter = useRosterFilter(teamRoster(athletes), useAthleteNames())
  const shown = new Set(filter.filtered.map((a) => a.id))

  return (
    <>
      <div className="no-print">
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
          <Link to="/trainer">
            <ArrowLeft size={14} aria-hidden />
            {t('coachDash.title')}
          </Link>
        </Button>
      </div>
      <ScreenHeader
        eyebrow={store.branding.organisation || t('coachDash.title')}
        title={t('coachDash.proof.title')}
        intro={`${t('coachDash.proof.window', { from: formatDate(proof.from, locale), to: formatDate(proof.to, locale) })} · ${t('coachDash.proof.intro')}`}
        action={
          <Button variant="primary" size="sm" onClick={() => window.print()} className="no-print">
            <Printer size={14} aria-hidden />
            {t('coachDash.proof.print')}
          </Button>
        }
      />

      {role !== 'coach' || nothing ? (
        <EmptyState title={t('coachDash.proof.title')} body={t('coachDash.proof.empty')} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="proof-stats">
            <Stat label={t('coachDash.proof.measured')} value={String(proof.athletesMeasured)} />
            <Stat label={t('coachDash.proof.withGain')} value={String(proof.athletesWithGain)} tone="good" />
            <Stat label={t('coachDash.proof.compared')} value={String(proof.totalCompared)} />
            <Stat label={t('coachDash.proof.gains')} value={`${proof.totalGains} / ${judged}`} tone="good" />
            <Stat label={t('coachDash.proof.drops')} value={`${proof.totalDrops} / ${judged}`} tone={proof.totalDrops > 0 ? 'warn' : 'neutral'} />
            <Stat label={t('coachDash.proof.withinNoise')} value={`${proof.totalWithinNoise} / ${judged}`} />
            <Stat label={t('coachDash.proof.unknown')} value={String(proof.totalUnknown)} wide />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Panel>
              <PanelHeader title={t('coachDash.proof.perAthlete')} />
              <RosterFilter filter={filter} className="px-3 pb-2" />
              <ScrollRegion label={t('coachDash.proof.perAthlete')}>
                <table className="w-full min-w-[760px] text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-left text-ink-muted">
                      <th scope="col" className="px-3 py-2 font-medium">{t('coachDash.name')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.compared')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.gains')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.drops')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.withinNoise')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.unknown')}</th>
                      <th scope="col" className="px-3 py-2 font-medium">{t('coachDash.proof.bestGain')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {proof.athletes.filter((a) => !filter.active || shown.has(a.athleteId)).map((a) => (
                      <tr key={a.athleteId} className="border-b border-line last:border-b-0" data-testid="proof-row">
                        <th scope="row" className="min-w-40 px-3 py-2 text-left font-normal"><PersonName name={a.name || t('coach.unnamed')} /></th>
                        <td className="readout px-2 py-2 text-right tabular-nums">{a.testsCompared}</td>
                        <td className="readout px-2 py-2 text-right tabular-nums text-good">{a.gains}</td>
                        <td className={cn('readout px-2 py-2 text-right tabular-nums', a.drops > 0 && 'text-critical')}>{a.drops}</td>
                        <td className="readout px-2 py-2 text-right tabular-nums text-ink-secondary">{a.withinNoise}</td>
                        <td className="readout px-2 py-2 text-right tabular-nums text-ink-secondary">{a.unknown}</td>
                        <td className="px-3 py-2 text-[12px] text-ink-secondary">
                          {a.bestGain
                            ? `${pick(getTest(a.bestGain.testSlug)?.shortName, locale) ?? a.bestGain.testSlug} ${formatChange(a.bestGain.testSlug, a.bestGain, locale)}`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollRegion>
            </Panel>

            <Panel>
              <PanelHeader title={t('coachDash.proof.perTest')} />
              <ScrollRegion label={t('coachDash.proof.perTest')}>
                <table className="w-full min-w-[520px] text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-left text-ink-muted">
                      <th scope="col" className="px-3 py-2 font-medium">{t('tests.title')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.compared')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.gains')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.drops')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.withinNoise')}</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">{t('coachDash.proof.unknown')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {proof.tests.map((row) => (
                      <tr key={row.testSlug} className="border-b border-line last:border-b-0" data-testid="proof-test-row">
                        <th scope="row" className="px-3 py-2 text-left font-normal">{pick(getTest(row.testSlug)?.shortName, locale) ?? row.testSlug}</th>
                        <td className="readout px-2 py-2 text-right tabular-nums">{row.compared}</td>
                        <td className="readout px-2 py-2 text-right tabular-nums text-good">{row.gains}</td>
                        <td className={cn('readout px-2 py-2 text-right tabular-nums', row.drops > 0 && 'text-critical')}>{row.drops}</td>
                        <td className="readout px-2 py-2 text-right tabular-nums text-ink-secondary">{row.withinNoise}</td>
                        <td className="readout px-2 py-2 text-right tabular-nums text-ink-secondary">{row.unknown}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollRegion>
            </Panel>
          </div>
        </>
      )}

      <p className="mt-4 max-w-[70ch] text-[12px] leading-relaxed text-ink-muted">
        {t('coachDash.proof.caveat')} {t('coachDash.proof.unknownNote')}
      </p>
    </>
  )
}

function Stat({ label, value, tone = 'neutral', wide }: { label: string; value: string; tone?: 'neutral' | 'good' | 'warn'; wide?: boolean }) {
  return (
    <div className={cn('panel min-w-0 px-[18px] py-3', wide && 'sm:col-span-2')}>
      <span className="label-tag block hyphens-auto [overflow-wrap:anywhere]">{label}</span>
      <p
        className={cn(
          'readout mt-1 font-display text-[26px] leading-none font-semibold tabular-nums',
          tone === 'good' && 'text-accent-text',
          tone === 'warn' && 'text-warning',
        )}
      >
        {value}
      </p>
    </div>
  )
}
