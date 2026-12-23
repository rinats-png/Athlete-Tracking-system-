import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RadarProfile } from '@/components/charts/RadarProfile'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ratingContextOf } from '@/domain/referenceSelection'
import { OutdatedNote } from '@/features/shared/OutdatedNote'
import { useLocale } from '@/features/shared/useLocale'
import { radarProfile } from '@/lib/scoring'
import { useAppData } from '@/lib/store/AppDataProvider'
import { EntwicklungsAnsicht } from './EntwicklungsAnsicht'
import { ZielAnsicht } from './ZielAnsicht'

export type Bezug = 'population' | 'personal_best' | 'development' | 'goal'

/**
 * Das Leistungsprofil mit wählbarer Bezugsgrösse. Immer nur EINE im Bild, und
 * welche, steht darüber. Ergibt der Fremdvergleich keine Achse, beginnt die
 * Ansicht bei der Entwicklung; die Wahl bleibt beim Nutzer.
 */
export function BezugsProfil({ className }: { className?: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { data } = useAppData()
  const { profile } = data
  const results = data.results.filter((r) => r.score != null)
  const compare = radarProfile(results, 'population', new Date(), profile.disciplineId, ratingContextOf(profile))
  const [chosen, setChosen] = useState<Bezug | null>(null)
  const bezug = chosen ?? (compare.some((a) => a.score != null) ? 'population' : 'development')

  return (
    <Panel className={className} data-testid="bezugs-profil">
      <PanelHeader title={t('profilBezug.title')} subtitle={bezug === 'personal_best' ? t('radar.modePersonalBest') : t(`profilBezug.against.${bezug}`)} />
      <div className="px-4 pt-3">
        <SegmentedControl<Bezug>
          label={t('profilBezug.choose')}
          value={bezug}
          onChange={setChosen}
          // Vier Wörter passen auf dem Telefon nicht in eine Zeile: zwei mal zwei statt drei und eins, bei großer Schrift untereinander.
          className="[&>button]:basis-[40%] sm:[&>button]:basis-0"
          options={[
            { value: 'population', label: t('profilBezug.option.population') },
            { value: 'development', label: t('profilBezug.option.development') },
            { value: 'goal', label: t('profilBezug.option.goal') },
            { value: 'personal_best', label: t('radar.personalBest') },
          ]}
        />
      </div>
      {bezug === 'development' ? (
        <EntwicklungsAnsicht results={results} disciplineId={profile.disciplineId} units={profile.unitSystem} context={ratingContextOf(profile)} />
      ) : bezug === 'goal' ? (
        <ZielAnsicht results={results} goals={profile.testGoals} disciplineId={profile.disciplineId} context={ratingContextOf(profile)} />
      ) : (
        <div className="px-2 pb-2" style={{ ['--accent' as string]: 'var(--series-1)' }}>
          <RadarProfile
            axes={bezug === 'population' ? compare : radarProfile(results, 'personal_best', new Date(), profile.disciplineId, ratingContextOf(profile))}
            mode={bezug}
            locale={locale}
          />
        </div>
      )}
      <div className="px-4 pb-2"><OutdatedNote results={data.results} /></div>
    </Panel>
  )
}
