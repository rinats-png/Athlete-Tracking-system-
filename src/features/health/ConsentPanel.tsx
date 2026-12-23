import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, CircleHelp, Lock } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { painMarks, painRecently } from '@/domain/adaptation'
import { localDay } from '@/domain/diary'
import { useBilling } from '@/features/billing/BillingProvider'
import { painKnownHere } from '@/features/plan/PainUnknownNote'
import { useLockBlocks } from '@/features/plan/useLockBlocks'
import { allConsents, answerConsent, entryCount, grantConsent, openConsents, withdrawConsent } from '@/domain/health'
import { HEALTH_CONSENT_VERSION, type HealthCategory } from '@/lib/store/schema'
import { cn } from '@/lib/utils'
import { useMissing } from './useMissing'

/**
 * Einwilligung je Kategorie — der Eingang zur Gesundheitsschicht.
 *
 * DREI DINGE, DIE HIER ANDERS SIND als bei jedem anderen Schalter der App:
 *
 *   1. OHNE HAKEN IST DIE KATEGORIE NICHT DA, nicht ausgegraut. Der
 *      Bildschirm dahinter erscheint gar nicht erst — eine gesperrte
 *      Eingabemaske wäre eine Einladung, die Einwilligung als Formalie zu
 *      behandeln.
 *   2. DER WIDERRUF LÖSCHT SOFORT. Er sagt vorher, wie viele Einträge
 *      verschwinden, und danach sind sie weg. Nicht ausgeblendet: weg.
 *   3. DIE FASSUNG ZÄHLT MIT. Ändert sich der Text, gilt die alte Zustimmung
 *      nicht weiter — die App fragt erneut.
 *
 * UND EINE FRAGE: gab es einen Widerruf, von dem eine Einwilligung nichts
 * wusste, kann nur der Mensch sagen, was gilt (`domain/healthConsent.ts`). Bis
 * dahin sind ihre Einträge auf keinem Bildschirm; hier steht, wie viele es sind.
 *
 * `withdrawOnly`: der Bereich ist zu (Stufe, Alter). Widerrufen lässt sich, was
 * erteilt ist, neu erteilen nichts.
 */
export function ConsentPanel({ withdrawOnly = false }: { withdrawOnly?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { health: shown, store, activeAthleteId, updateHealth, trainingBlocks } = useAppData()
  // Mit dem Widerruf gehen die gemerkten Beschwerden. Die an erledigten Einheiten gehen nur mit, wenn der Mensch es
  // wählt; bleiben sie, halten sie die Pause.
  const [dropPain, setDropPain] = useState(false)
  const lockBlocks = useLockBlocks()
  const unitPain = painMarks(trainingBlocks)
  const keepsPause = !dropPain && painRecently(trainingBlocks, localDay())
  const endsPause = !keepsPause && painRecently(lockBlocks, localDay())
  // Mit Abgleich-Einwilligung stehen sie auch im Konto. Dort lesen sie die Trainer des eigenen Teams (`can_use_pool`),
  // ein verbundener Trainer nicht.
  const synced = painKnownHere()
  const { coach } = useBilling()
  const inTeam = coach != null && coach.seats > 1 && (coach.team?.members.length ?? 0) > 1
  const ask = (category: HealthCategory | null) => {
    setDropPain(false)
    setConfirming(category)
  }
  const { all: missing } = useMissing()
  const [confirming, setConfirming] = useState<HealthCategory | null>(null)
  // Der Bestand selbst: `shown` lässt weg, wonach hier gefragt wird.
  const health = store.athletes.find((a) => a.id === activeAthleteId)?.health ?? shown
  const rows = allConsents(health).filter((row) => !withdrawOnly || row.state === 'granted' || row.state === 'open' || entryCount(health, row.category) > 0)
  const unclear = new Map(openConsents(health).map((o) => [o.category, o.count]))
  if (rows.length === 0) return null
  const answer = (category: HealthCategory, keeps: boolean) => updateHealth((h) => answerConsent(h, category, keeps, new Date().toISOString()))

  return (
    <Panel ticked data-testid="health-consent">
      <PanelHeader title={t('health.consent.title')} subtitle={t('health.consent.subtitle', { version: HEALTH_CONSENT_VERSION })} />
      <div className="px-4 py-3">
        <p className="max-w-[62ch] text-[13px] leading-relaxed text-ink-secondary">{t('health.consent.intro')}</p>
        <ul className="mt-3 divide-y divide-line">
          {rows.map((row) => {
            const count = entryCount(health, row.category)
            const granted = row.state === 'granted'
            const waiting = unclear.get(row.category)
            const away = waiting == null ? 0 : missing.filter((m) => m.category === row.category && !m.lost).length
            return (
              <li key={row.category} className="py-3" data-testid={`consent-${row.category}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[14px]">
                      {waiting != null ? <CircleHelp size={15} className="shrink-0 text-warning" aria-hidden /> : granted ? <Check size={15} className="shrink-0 text-accent-text" aria-hidden /> : <Lock size={14} className="shrink-0 text-ink-muted" aria-hidden />}
                      {t(`health.categories.${row.category}`)}
                    </p>
                    <p className="mt-0.5 max-w-[56ch] text-[12px] leading-relaxed text-ink-muted">{t(`health.consentText.${row.category}`)}</p>
                    <p className="mt-1 text-[12px] text-ink-secondary">
                      {row.state === 'granted' && t('health.consent.granted', { date: formatDate(row.grantedAt!, locale) })}
                      {row.state === 'missing' && t('health.consent.missing')}
                      {row.state === 'withdrawn' && t('health.consent.withdrawn')}
                      {row.state === 'outdated' && t('health.consent.outdated')}
                      {row.state === 'open' && t('health.consent.open.state')}
                    </p>
                  </div>
                  {granted || (withdrawOnly && row.state !== 'open') ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => ask(confirming === row.category ? null : row.category)}
                    >
                      {t('health.consent.withdraw')}
                    </Button>
                  ) : row.state === 'open' ? null : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => updateHealth((h) => grantConsent(h, row.category, new Date().toISOString()))}
                    >
                      {t('health.consent.grant')}
                    </Button>
                  )}
                </div>
                {waiting != null && (
                  <div className="mt-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed" role="alert" data-testid={`consent-open-${row.category}`}>
                    <p className="max-w-[62ch]">{t('health.consent.open.question')}</p>
                    {(waiting > 0 || away === 0) && <p className="mt-1">{waiting > 0 ? t('health.consent.open.count', { category: t(`health.categories.${row.category}`), count: waiting }) : t('health.consent.open.none')}</p>}
                    {away > 0 && <p className="mt-1">{t('health.consent.open.missing', { count: away })}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button type="button" variant="primary" size="sm" data-testid="consent-open-keep" onClick={() => answer(row.category, true)}>
                        {t('health.consent.open.keep')}
                      </Button>
                      <Button type="button" variant="outline" size="sm" data-testid="consent-open-drop" onClick={() => answer(row.category, false)}>
                        {t(waiting + away > 0 ? 'health.consent.open.drop' : 'health.consent.open.no')}
                      </Button>
                    </div>
                  </div>
                )}
                {confirming === row.category && (
                  <div className={cn('mt-2 border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed')} role="alert">
                    <p>{t('health.consent.confirm', { count })}</p>
                    {row.category === 'symptoms' && unitPain > 0 && (
                      <label className="mt-2 flex items-start gap-2" data-testid="consent-unit-pain">
                        <input type="checkbox" className="size-5 shrink-0" checked={dropPain} onChange={(e) => setDropPain(e.target.checked)} />
                        <span>{t(synced ? 'health.consent.unitPainSynced' : 'health.consent.unitPain', { count: unitPain })}</span>
                      </label>
                    )}
                    {row.category === 'symptoms' && unitPain > 0 && !dropPain && synced && inTeam && <p className="mt-1" data-testid="consent-pain-team">{t('health.consent.unitPainTeam')}</p>}
                    {row.category === 'symptoms' && keepsPause && <p className="mt-1" data-testid="consent-keeps-pause">{t('health.consent.keepsPause')}</p>}
                    {row.category === 'symptoms' && endsPause && <p className="mt-1" data-testid="consent-ends-pause">{t('health.consent.endsPause')}</p>}
                    <div className="mt-2 flex gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          updateHealth((h) => withdrawConsent(h, row.category, new Date().toISOString()), row.category === 'symptoms' && dropPain)
                          ask(null)
                        }}
                      >
                        {t('health.consent.confirmYes')}
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => ask(null)}>
                        {t('actions.cancel')}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <p className="mt-3 max-w-[62ch] text-[12px] leading-relaxed text-ink-muted">{t('health.consent.local')}</p>
      </div>
    </Panel>
  )
}
