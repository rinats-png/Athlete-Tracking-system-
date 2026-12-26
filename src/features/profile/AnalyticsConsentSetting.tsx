import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { consentState, onConsentChange, setConsent, type ConsentState } from '@/lib/analytics'
import { isSupabaseConfigured } from '@/lib/supabase/client'

/**
 * Derselbe Schalter im Profil — dauerhaft, damit man die Antwort ändern
 * kann. Ein Widerruf muss so leicht sein wie die Einwilligung.
 */
export function AnalyticsConsentSetting() {
  const { t } = useTranslation()
  const [state, setState] = useState<ConsentState>(() => consentState())
  useEffect(() => onConsentChange(setState), [])
  if (!isSupabaseConfigured()) return null

  return (
    <div className="text-[13px] leading-relaxed" data-testid="analytics-setting">
      <p className="font-medium">{t('analytics.setting.title')}</p>
      <p className="mt-1 max-w-[62ch] text-ink-secondary">{t('analytics.consent.body')}</p>
      <p className="mt-2 text-ink-muted">
        {state === 'granted' ? t('analytics.setting.on') : state === 'denied' ? t('analytics.setting.off') : t('analytics.setting.unset')}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={state === 'granted'} onClick={() => setConsent('granted')}>
          {t('analytics.consent.yes')}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={state === 'denied'} onClick={() => setConsent('denied')}>
          {t('analytics.consent.no')}
        </Button>
      </div>
    </div>
  )
}
