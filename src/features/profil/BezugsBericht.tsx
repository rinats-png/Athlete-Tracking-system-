import { useTranslation } from 'react-i18next'
import { ratingContextOf } from '@/domain/referenceSelection'
import { useAppData } from '@/lib/store/AppDataProvider'
import { EntwicklungsAnsicht } from './EntwicklungsAnsicht'
import { ZielAnsicht } from './ZielAnsicht'

/** Entwicklung und Ziele im Bericht: zwei getrennte Abschnitte mit eigener Überschrift. */
export function BezugsBericht() {
  const { t } = useTranslation()
  const { data } = useAppData()
  const { profile } = data
  const results = data.results.filter((r) => r.score != null)
  if (results.length === 0) return null
  return (
    <>
      <section className="report-section mt-7" data-testid="bericht-entwicklung">
        <h2 className="font-display text-[12px] font-semibold">{t('profilBezug.against.development')}</h2>
        <EntwicklungsAnsicht results={results} disciplineId={profile.disciplineId} units={profile.unitSystem} context={ratingContextOf(profile)} />
      </section>
      {Object.keys(profile.testGoals).length > 0 && (
        <section className="report-section mt-7" data-testid="bericht-ziele">
          <h2 className="font-display text-[12px] font-semibold">{t('profilBezug.against.goal')}</h2>
          <ZielAnsicht results={results} goals={profile.testGoals} disciplineId={profile.disciplineId} context={ratingContextOf(profile)} />
        </section>
      )}
    </>
  )
}
