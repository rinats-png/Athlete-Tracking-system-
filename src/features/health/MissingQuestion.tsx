import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { wantBack } from '@/lib/supabase/healthRun'
import { useMissing } from './useMissing'

/**
 * «Auf diesem Gerät fehlen n Einträge, die im Konto noch liegen»
 * (`lib/supabase/healthMissing.ts`). Gefragt wird nach Zahl und Art, nicht nach
 * dem Inhalt: den hat dieses Gerät nicht geholt.
 *
 * `answered`: die Antwort steht auf dem Gerät und gilt; der Abgleich danach führt
 * sie aus, jetzt oder beim nächsten Mal.
 */
export function MissingQuestion({ busy, answered }: { busy: boolean; answered: () => void }) {
  const { t } = useTranslation()
  const { activeAthleteId, dropMissingEntries } = useAppData()
  const { ask } = useMissing()
  if (ask.length === 0) return null
  const kinds = [...new Set(ask.map((m) => m.category))].map((category) => `${category ? t(`health.categories.${category}`) : t('peak.title')}: ${ask.filter((m) => m.category === category).length}`)

  return (
    <div className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed" role="alert" data-testid="health-missing">
      <p className="max-w-[62ch] text-[13px] text-ink">{t('health.missing.title', { count: ask.length })}</p>
      <p className="mt-1">{kinds.join(' · ')}</p>
      <p className="mt-1 max-w-[62ch]">{t('health.missing.why')}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="primary" size="sm" disabled={busy} data-testid="health-missing-restore" onClick={() => { wantBack(activeAthleteId, ask.map((m) => m.row)); answered() }}>
          {t('health.missing.restore')}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} data-testid="health-missing-drop" onClick={() => { dropMissingEntries(ask.map((m) => m.entryId)); answered() }}>
          {t('health.missing.drop')}
        </Button>
      </div>
    </div>
  )
}
