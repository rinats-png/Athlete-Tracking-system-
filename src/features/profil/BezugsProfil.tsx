import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { Panel } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ratingContextOf } from '@/domain/referenceSelection'
import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { useLocale } from '@/features/shared/useLocale'
import { radarProfile } from '@/lib/scoring'
import { useAppData } from '@/lib/store/AppDataProvider'
import { EntwicklungsAnsicht } from './EntwicklungsAnsicht'
import { ZielAnsicht } from './ZielAnsicht'
import { Fold } from './Zeilen'

export type Bezug = 'population' | 'personal_best' | 'development' | 'goal'

type Reiter = 'entwicklung' | 'ziele' | 'vergleich'
const REITER: Reiter[] = ['entwicklung', 'ziele', 'vergleich']

/**
 * Das Leistungsprofil mit drei Reitern, je einer Bezugsgrösse: die eigenen
 * früheren Messungen, die eigenen Ziele, ein Vergleich (belegte Gruppe oder
 * eigene Bestleistung). Der Reiter steht in der Adresse, damit «Zurück» ihn
 * wiederfindet. `head` und `side` füllen die Entwicklung, `compare` die
 * Einordnung je Leistungsbereich.
 */
export function BezugsProfil({ head, side, compare }: { head: ReactNode; side: ReactNode; compare: (mode: 'population' | 'personal_best') => ReactNode }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const { profile } = data
  const results = data.results.filter((r) => r.score != null)
  const context = ratingContextOf(profile)
  const [params, setParams] = useSearchParams()
  const reiter = REITER.find((r) => r === params.get('ansicht')) ?? 'entwicklung'
  const mode = params.get('gegen') === 'bestleistung' ? 'personal_best' : 'population'
  const choose = (next: Reiter, gegen: typeof mode = mode) =>
    setParams({ ...(next !== 'entwicklung' && { ansicht: next }), ...(gegen === 'personal_best' && { gegen: 'bestleistung' }) }, { replace: true })
  // Bei höchstens einem gemessenen Test ist die Aufschlüsselung der nächste Schritt und steht offen.
  const few = new Set(results.map((r) => r.testSlug)).size <= 1
  const development = () => <EntwicklungsAnsicht results={results} disciplineId={profile.disciplineId} units={profile.unitSystem} context={context} />

  return (
    <div className="min-w-0" data-testid="bezugs-profil">
      <SegmentedControl<Reiter>
        label={t('profilBezug.choose')}
        className="max-[359px]:[&>button]:px-1"
        value={reiter}
        onChange={(next) => choose(next)}
        options={[
          { value: 'entwicklung', label: t('profilBezug.option.development') },
          { value: 'ziele', label: t('profilBezug.option.goal') },
          { value: 'vergleich', label: t('profilBezug.option.population') },
        ]}
      />
      {reiter === 'entwicklung' ? (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-8">
          <div className="min-w-0 empty:hidden lg:col-start-1 lg:row-start-1">{results.length === 0 ? <Panel>{development()}</Panel> : head}</div>
          <div className="min-w-0 space-y-3 lg:col-start-2 lg:space-y-6 lg:row-span-2 lg:row-start-1">{side}</div>
          {results.length > 0 && (
            <div className="min-w-0 lg:col-start-1 lg:row-start-2">
              <Fold key={String(few)} title={t('performance.areas')} sub={t('profilBezug.against.development')} defaultOpen={few} testId="perf-areas">{development()}</Fold>
            </div>
          )}
        </div>
      ) : reiter === 'ziele' ? (
        <div className="mt-4 max-w-[760px]">
          <p className="mb-3 px-1 text-[13px] font-semibold text-ink-secondary">{t('profilBezug.against.goal')}</p>
          <ZielAnsicht lead results={results} goals={profile.testGoals} disciplineId={profile.disciplineId} context={context} />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-8">
          <Panel className="p-4">
            <SegmentedControl<typeof mode>
              label={t('performance.whom')}
              value={mode}
              onChange={(next) => choose('vergleich', next)}
              options={[
                { value: 'population', label: t('performance.others') },
                { value: 'personal_best', label: t('radar.personalBest') },
              ]}
            />
            <p className="mt-3 text-[15px] font-semibold" data-testid="bezug-basis">{mode === 'personal_best' ? t('radar.modePersonalBest') : t('profilBezug.against.population')}</p>
            <div className="-mx-2" style={{ ['--accent' as string]: 'var(--series-1)' }}>
              <RadarProfile axes={radarProfile(results, mode, new Date(), profile.disciplineId, context)} mode={mode} locale={locale} />
            </div>
          </Panel>
          <div className="min-w-0 space-y-4">{compare(mode)}</div>
        </div>
      )}
      <div className="mt-2 px-1 empty:hidden"><OutdatedNote results={data.results} /></div>
    </div>
  )
}
