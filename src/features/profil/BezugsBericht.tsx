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
      {/* Im Druck je Achse nur Urteil und Zeitraum; die Werte stehen schon unter «Messwerte» und «Seit Beginn». */}
      <section className="report-section mt-7 print:mt-3 print:[&_ol]:columns-3 print:[&_li]:break-inside-avoid print:[&_[data-testid^=bezug-test-]]:hidden" data-testid="bericht-entwicklung">
        <h2 className="font-display text-[12px] font-semibold">{t('profilBezug.against.development')}</h2>
        <EntwicklungsAnsicht results={results} disciplineId={profile.disciplineId} units={profile.unitSystem} context={ratingContextOf(profile)} />
      </section>
      {Object.keys(profile.testGoals).length > 0 && (
        <section className="report-section mt-7 print:mt-3 print:[&_ol]:columns-3 print:[&_li]:break-inside-avoid" data-testid="bericht-ziele">
          <h2 className="font-display text-[12px] font-semibold">{t('profilBezug.against.goal')}</h2>
          <ZielAnsicht results={results} goals={profile.testGoals} disciplineId={profile.disciplineId} context={ratingContextOf(profile)} />
        </section>
      )}
    </>
  )
}
