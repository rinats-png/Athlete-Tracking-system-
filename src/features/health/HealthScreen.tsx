import { RowThumb } from '@/components/ui/Row'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowRight, Info, Lock, ShieldCheck } from 'lucide-react'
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
import { EnergyPanel } from './EnergyPanel'

/**
 * Die Gesundheitsschicht (S5).
 *
 * DREI TORE STEHEN VOR DIESEM BILDSCHIRM, und jedes hat einen anderen Grund:
 *
 *   1. DIE STUFE (Elite) — eine Bezahlschranke wie jede andere, gesetzt an
 *      der Route.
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

      {/* Fester Platz für den Grundsatzhinweis: immer oben, gleiche Form. */}
      <p role="note" className="mb-4 flex gap-3 rounded-[20px] bg-[var(--k-tone-ok)] px-[18px] py-4 text-[14px] leading-snug text-ink" data-testid="health-scope">
        <Info size={18} aria-hidden className="mt-0.5 shrink-0 text-accent-text" />
        <span>{t('health.scope')}</span>
      </p>

      {!allowed ? (
        <Panel data-testid="health-age-gate">
          <PanelHeader title={t('health.age.title')} subtitle={t('health.age.subtitle', { age: HEALTH_MIN_AGE })} />
          <div className="px-4 py-3 text-[13px] leading-relaxed">
            <p className="max-w-[62ch] text-ink-secondary">{data.profile.birthDate ? t('health.age.tooYoung', { age: HEALTH_MIN_AGE }) : t('health.age.noBirthDate')}</p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link to="/profil">{t('nav.profile')}</Link>
            </Button>
          </div>
        </Panel>
      ) : (
        <div className="space-y-4">
          <section className="panel mb-4 p-[18px]" data-testid="health-choice">
            <RowThumb><Lock aria-hidden /></RowThumb>
            <h2 className="mt-3 text-[19px] leading-snug font-bold">{t('health.choice.title')}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{t('health.choice.body')}</p>
            <Button variant="primary" size="md" className="mt-3 w-full" onClick={() => document.getElementById('health-consent')?.scrollIntoView({ block: 'start' })}>
              {t('health.choice.go')}
              <ShieldCheck size={16} aria-hidden />
            </Button>
          </section>
          <div id="health-consent" className="scroll-mt-20"><ConsentPanel /></div>
          <KeyPanel />
          {hasConsent(health, 'lab') && <LabPanel />}
          {hasConsent(health, 'symptoms') && <SymptomPanel />}
          {hasConsent(health, 'cycle') && <CyclePanel />}
          {hasConsent(health, 'selfImage') && <SelfImagePanel />}
          {hasConsent(health, 'meds') && <MedsPanel />}
          {hasConsent(health, 'photos') && <PhotoPanel />}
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
