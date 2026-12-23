import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowRight, Info } from 'lucide-react'
import { KydonCurve } from '@/components/kydon/KydonFormen'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { AREA_IMAGES } from '@/data/visuals'
import { ImageCard } from '@/components/ui/ImageCard'
import { useAppData } from '@/lib/store/AppDataProvider'
import { ageAllows, hasConsent } from '@/domain/health'
import { HEALTH_MIN_AGE } from '@/lib/store/schema'
import { ConsentPanel } from './ConsentPanel'
import { KeyPanel } from './KeyPanel'
import { LabPanel } from './LabPanel'
import { CyclePanel, SelfImagePanel, SymptomPanel } from './DailyPanels'
import { MedsPanel } from './MedsPanel'
import { PhotoPanel } from './PhotoPanel'
import { SharePanel } from './SharePanel'
import { EntriesPanel } from './EntriesPanel'
import { OwnHealth } from './OwnHealth'
import { EnergyPanel } from './EnergyPanel'

/**
 * Die Gesundheitsschicht (S5).
 *
 * DREI TORE STEHEN VOR DIESEM BILDSCHIRM, und jedes hat einen anderen Grund:
 *
 *   1. DIE STUFE (Elite) — eine Bezahlschranke wie jede andere, gesetzt an
 *      der Route. Was darunter erreichbar bleibt, steht in `OwnHealth.tsx`.
 *   2. DAS ALTER (ab 18) — hier. Die Einwilligung Erziehungsberechtigter in
 *      Art.-9-Daten ist eine Frage, die diese App nicht beantworten muss,
 *      wenn sie sie vermeidet. Im Nachwuchsbereich braucht niemand
 *      Blutwert-Tracking in einer Sport-App.
 *   3. DIE EINWILLIGUNG JE KATEGORIE — im ConsentPanel. Ohne Haken erscheint
 *      der Abschnitt gar nicht.
 *
 * Und eine Aussage, die über allem steht: Die App speichert und zeigt. Sie
 * erkennt nichts, stuft nichts ein, warnt nicht und sagt nichts voraus.
 */
export function HealthScreen() {
  const { t } = useTranslation()
  const { data, health } = useAppData()
  const allowed = ageAllows(data.profile.birthDate)

  return (
    <>
      <ScreenHeader eyebrow={t('health.eyebrow')} title={t('health.title')} intro={t('health.intro')} image={AREA_IMAGES.health} />

      {/* Fester Platz für den Grundsatzhinweis: immer oben, gleiche Form — mit leisem grünem Verlauf der Recovery-Vorlage. */}
      <p role="note" className="k-glass relative isolate mb-4 flex gap-3 overflow-hidden rounded-[var(--radius-md)] px-4 py-3 text-[13.5px] leading-relaxed text-ink-secondary" data-testid="health-scope">
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[60%]"><KydonCurve type="exercise" /></span>
        <Info size={18} aria-hidden className="mt-0.5 shrink-0 text-[var(--k-green)]" />
        <span>{t('health.scope')}</span>
      </p>

      {!allowed ? (
        <>
        <Panel data-testid="health-age-gate">
          <PanelHeader title={t('health.age.title')} subtitle={t('health.age.subtitle', { age: HEALTH_MIN_AGE })} />
          <div className="px-4 py-3 text-[13px] leading-relaxed">
            <p className="max-w-[62ch] text-ink-secondary">{data.profile.birthDate ? t('health.age.tooYoung', { age: HEALTH_MIN_AGE }) : t('health.age.noBirthDate')}</p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link to="/profil">{t('nav.profile')}</Link>
            </Button>
          </div>
        </Panel>
        <OwnHealth />
        </>
      ) : (
        <div className="space-y-4">
          <ConsentPanel />
          <KeyPanel />
          {hasConsent(health, 'lab') && <LabPanel />}
          {hasConsent(health, 'symptoms') && <SymptomPanel />}
          {hasConsent(health, 'cycle') && <CyclePanel />}
          {hasConsent(health, 'selfImage') && <SelfImagePanel />}
          {hasConsent(health, 'meds') && <MedsPanel />}
          {hasConsent(health, 'photos') && <PhotoPanel />}
          <EntriesPanel only={['symptoms', 'cycle', 'selfImage']} />
          <EnergyPanel />
          <SharePanel />
          <ImageCard image={AREA_IMAGES.peak}>
            <div className="px-4 py-3">
              <p className="max-w-[40ch] text-[13px] leading-relaxed text-ink-secondary">{t('health.toPeak')}</p>
              <Button asChild variant="ghost" size="sm" className="mt-1 -ml-3">
                <Link to="/peakweek">
                  {t('peak.title')}
                  <ArrowRight size={14} aria-hidden />
                </Link>
              </Button>
            </div>
          </ImageCard>
        </div>
      )}
    </>
  )
}
