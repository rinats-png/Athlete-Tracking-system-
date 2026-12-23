import { useTranslation } from 'react-i18next'
import { painRecently } from '@/domain/adaptation'
import { localDay } from '@/domain/diary'
import { hasConsent } from '@/domain/healthConsent'
import { readSensitiveConsent } from '@/lib/sensitiveConsent'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLockBlocks } from './useLockBlocks'

/** Schmerzmarken kommen nur mit Einwilligung von anderen Geräten an. */
export const painKnownHere = (): boolean => readSensitiveConsent().state === 'granted'

/**
 * Hinweis vor jeder Steigerung, solange das nicht so ist (KYDON-Regel, nicht
 * wissenschaftlich geprüft), und ohne Einwilligung «Symptome», gleich warum sie
 * fehlt. Gesteigert wird ohnehin nie von selbst; hier steht, dass KYDON dazu
 * nichts weiss. Pausiert die Steigerung schon wegen Beschwerden, stimmte das nicht.
 */
export function PainUnknownNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const { health } = useAppData()
  const lockBlocks = useLockBlocks()
  const told = [
    ...(hasConsent(health, 'symptoms') || painRecently(lockBlocks, localDay()) ? [] : [{ id: 'pain-no-consent', text: t('adapt.painNoConsent') }]),
    ...(painKnownHere() ? [] : [{ id: 'pain-unknown', text: t('adapt.painUnknown') }]),
  ]
  return told.map(({ id, text }) => (
    <p key={id} className={`text-[12px] leading-relaxed text-accent-text ${className}`} data-testid={id}>
      {text}
    </p>
  ))
}
