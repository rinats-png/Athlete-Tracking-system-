import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import type { Fact } from '@/domain/askKydon'
import { phraseEnabled, phraseFacts, type PhraseOutcome } from '@/lib/supabase/phrase'
import { PHRASE_KINDS_ENABLED, type PhraseKind } from '../../supabase/functions/_shared/phrase'
import { aiConsentState, onAiConsentChange, retryPendingWithdrawal } from '@/lib/aiConsent'
import { AiConsentPanel } from '@/features/shared/AiConsent'
import { useAppData } from '@/lib/store/AppDataProvider'
import { storedUserId } from '@/lib/supabase/session'

/**
 * «Als Text formulieren»: optionale Umformulierung der Fakten durch ein
 * Sprachmodell. Die App rendert die geordneten Fakten mit ihren eigenen
 * Textvorlagen. Bei einer ungültigen Auswahl bleibt die ursprüngliche Ansicht.
 */
interface PhraseButtonProps {
  kind: PhraseKind
  facts: Fact[]
  renderFact?: (fact: Fact) => string
  /** Statt das Ergebnis hier zu zeigen, den Text weitergeben (Entwurf im Textfeld). */
  onText?: (text: string) => void
}

export function PhraseButton(props: PhraseButtonProps) {
  const { activeAthleteId, role } = useAppData()
  const { i18n } = useTranslation()
  const accountId = useSyncExternalStore(onAiConsentChange, storedUserId)
  // Trainer requests and draft models remain outside the approved profile.
  if (!phraseEnabled() || role === 'coach' || !PHRASE_KINDS_ENABLED.includes(props.kind) || !props.renderFact) return null
  const locale = (i18n.resolvedLanguage ?? i18n.language ?? 'de').slice(0, 2)
  const factScope = JSON.stringify([accountId, activeAthleteId, locale, props.kind, props.facts])
  return <ScopedPhraseButton key={factScope} {...props} renderFact={props.renderFact} locale={locale} accountId={accountId} />
}

function ScopedPhraseButton({ kind, facts, renderFact, onText, locale, accountId }: PhraseButtonProps & {
  renderFact: NonNullable<PhraseButtonProps['renderFact']>
  locale: string
  accountId: string | null
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<PhraseOutcome | null>(null)
  const [asking, setAsking] = useState(false)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    void retryPendingWithdrawal()
    const unsubscribe = onAiConsentChange((state) => { if (state !== 'granted') setOutcome(null) })
    return () => {
      mounted.current = false
      unsubscribe()
    }
  }, [])
  const run = async () => {
    if (!mounted.current || storedUserId() !== accountId) return
    if (aiConsentState() !== 'granted') {
      setAsking(true)
      return
    }
    setBusy(true)
    const result = await phraseFacts(kind, locale, facts, renderFact)
    if (!mounted.current) return
    setBusy(false)
    setOutcome(result)
    if (result.source === 'model') onText?.(result.text)
  }
  return (
    <div className="px-4 pb-3" data-testid="phrase">
      <button type="button" disabled={busy} onClick={() => void run()} data-testid="phrase-run" className="min-h-11 rounded-pill border border-line px-4 text-[13px] hover:bg-surface-sunken disabled:opacity-50">
        {t('phrase.button')}
      </button>
      {asking && (
        <AiConsentPanel
          onDone={(granted) => {
            setAsking(false)
            if (granted) void run()
          }}
        />
      )}
      {outcome?.source === 'model' && !onText && (
        <div className="mt-2 rounded-md border border-line p-3 text-[14px] leading-relaxed" data-testid="phrase-text">
          <p>{outcome.text}</p>
          <p className="mt-2 text-[11px] text-ink-muted">
            {t('phrase.note')}
            {outcome.used != null && outcome.limit != null && ` ${t('phrase.usage', { used: outcome.used, limit: outcome.limit })}`}
          </p>
        </div>
      )}
      {outcome?.source === 'model' && onText && <p className="mt-1 text-[11px] text-ink-muted">{t('phrase.note')}</p>}
      {outcome?.source === 'template' && (
        <p className="mt-2 text-[12px] text-ink-secondary" data-testid="phrase-fallback">
          {t(`phrase.reason.${outcome.reason}`)}
        </p>
      )}
    </div>
  )
}
