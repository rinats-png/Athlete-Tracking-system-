import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useAthleteNames } from '@/features/coach/useAthleteNames'
import { ReportMapping } from '@/features/shared/ReportMapping'
import { useAppData } from '@/lib/store/AppDataProvider'
import { PersonMove } from './PersonMove'
import { onSyncPreferenceChange, setSyncEnabled, syncEnabled } from '@/lib/supabase/syncPreference'

/**
 * Eine Person steht im falschen Konto: den Umzug mit beiden Konten beantragen (`PersonMove`), oder melden und den Abgleich dieses
 * Geräts anhalten. Umgehängt wird hier nichts, das tut nur der Betreiber nach seiner Prüfung. Angehalten ist nicht gelöscht: Die Kopie im Konto bleibt.
 */
export function WrongPersonPanel() {
  const { t } = useTranslation()
  const { athletes } = useAppData()
  const nameOf = useAthleteNames()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState('')
  const [on, setOn] = useState(syncEnabled)
  useEffect(() => onSyncPreferenceChange(() => setOn(syncEnabled())), [])
  const person = athletes.length === 1 ? athletes[0] : athletes.find((a) => a.id === picked)
  return (
    <Panel data-testid="wrong-person">
      <PanelHeader title={t('wrongPerson.title')} />
      <div className="space-y-3 px-4 py-3 text-[13px] leading-relaxed">
        <p className="text-ink-secondary">{t('wrongPerson.intro')}</p>
        <PersonMove />
        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>{t('wrongPerson.open')}</Button>
        {open && (
          <div className="space-y-3 border-t border-line pt-3">
            {on ? (
              <>
                <p>{t('wrongPerson.pauseHint')}</p>
                <Button size="sm" variant="outline" onClick={() => setSyncEnabled(false)}>{t('wrongPerson.pause')}</Button>
              </>
            ) : (
              <p role="status" data-testid="wrong-person-paused">{t('wrongPerson.paused')}</p>
            )}
            {athletes.length > 1 && (
              <select className="min-h-11 w-full border border-line bg-surface-sunken px-3 text-[16px]" aria-label={t('wrongPerson.pick')} value={person ? picked : ''} onChange={(e) => setPicked(e.target.value)}>
                <option value="">{t('wrongPerson.pick')}</option>
                {athletes.map((a) => <option key={a.id} value={a.id}>{nameOf(a.id)}</option>)}
              </select>
            )}
            {person && <ReportMapping personUid={person.uid ?? null} />}
          </div>
        )}
      </div>
    </Panel>
  )
}
