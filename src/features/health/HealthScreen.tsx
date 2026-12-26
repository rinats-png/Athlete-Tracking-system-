import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardList, FlaskConical, HeartPulse, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Notice } from '@/components/ui/Notice'
import { IconTile, Row, RowGroup } from '@/components/ui/Row'
import { InfoCard } from '@/features/shared/InfoCard'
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
  // Sprung zum Abschnitt; ohne Einwilligung führt er zur Einwilligung dieser Kategorie.
  const goTo = (...ids: string[]) => {
    const el = ids.map((id) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)).find(Boolean)
    if (!el) return
    el.tabIndex = -1
    el.scrollIntoView({ block: 'start' })
    el.focus({ preventScroll: true })
  }

  return (
    <>
      <ScreenHeader eyebrow={t('v17.tb.personalEyebrow')} title={t('health.title')} intro={t('health.intro')} />

      <InfoCard className="mb-3" icon={<LockKeyhole aria-hidden />} title={t('v17.tb.youDecide')}>{t('v17.tb.youDecideBody')}</InfoCard>
      {allowed && (
        <>
          <Button variant="primary" size="lg" className="mb-4 min-h-12 w-full" onClick={() => goTo('health-consent')}>
            {t('v17.tb.checkConsent')}
            <ShieldCheck size={17} aria-hidden />
          </Button>
          <RowGroup title={t('v17.tb.yourAreas')} className="mb-3">
            <Row testId="health-area-data" lead={<IconTile><HeartPulse aria-hidden /></IconTile>} title={t('v17.tb.areaHealth')} onClick={() => goTo('health-consent')} />
            <Row testId="health-area-symptoms" lead={<IconTile><ClipboardList aria-hidden /></IconTile>} title={t('v17.tb.areaSymptoms')} onClick={() => goTo('symptom-panel', 'consent-symptoms')} />
            <Row testId="health-area-lab" lead={<IconTile><FlaskConical aria-hidden /></IconTile>} title={t('v17.tb.areaLab')} onClick={() => goTo('lab-panel', 'consent-lab')} />
          </RowGroup>
        </>
      )}
      {/* Fester Platz für den Grundsatzhinweis: vor allen Eingaben, gleiche Form. */}
      <div role="note" className="mb-4">
        <Notice testId="health-scope">{t('health.scope')}</Notice>
      </div>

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
