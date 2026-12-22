import { useTranslation } from 'react-i18next'
import { readSensitiveConsent } from '@/lib/sensitiveConsent'

/** Schmerzmarken kommen nur mit Einwilligung von anderen Geräten an. */
export const painKnownHere = (): boolean => readSensitiveConsent().state === 'granted'

/** Hinweis vor jeder Steigerung, solange das nicht so ist (KYDON-Regel, nicht wissenschaftlich geprüft). */
export function PainUnknownNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  if (painKnownHere()) return null
  return (
    <p className={`text-[12px] leading-relaxed text-accent-text ${className}`} data-testid="pain-unknown">
      {t('adapt.painUnknown')}
    </p>
  )
}
