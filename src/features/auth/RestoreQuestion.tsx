import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { BrandMark } from '@/components/kydon/BrandMark'
import { answeredFirst } from '@/lib/supabase/askFirst'
import { dropServerCopy } from '@/lib/supabase/serverCopy'
import { setSyncEnabled } from '@/lib/supabase/syncPreference'
import { readSyncState, writeSyncState } from '@/lib/supabase/syncState'
import { Atmosphere } from './Atmosphere'

/**
 * Nach «Alle Daten löschen»: Was soll mit der Kopie im Konto geschehen (`askFirst.ts`)? Steht vor der App, denn sonst
 * begänne sie mit einem leeren Bestand, und niemand sähe die Frage. Hier liegt nichts mehr, was sie versperren könnte;
 * «leer weitermachen» geht auch ohne Netz.
 */
export function RestoreQuestion() {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  const [failed, setFailed] = useState<'team' | 'failed' | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])

  const erase = async () => {
    setBusy(true)
    setFailed(null)
    // Schaltet den Abgleich danach selbst aus.
    const outcome = await dropServerCopy().catch(() => 'failed' as const)
    setBusy(false)
    if (outcome === 'ok') return answeredFirst()
    setSure(false)
    setFailed(outcome)
  }

  const fetchBack = () => {
    // Dieses Gerät hat nichts mehr abgeglichen: Daran erkennt der Einstieg, dass er zuerst holen soll (`ResumeSync`).
    writeSyncState({ ...readSyncState(), lastSyncedAt: null })
    answeredFirst()
  }

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip text-ink">
      <Atmosphere />
      <main data-testid="restore-question" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5 py-10">
        <BrandMark />
        <div className="space-y-3">
          <h1 ref={title} tabIndex={-1} className="text-[22px] font-semibold outline-none!">{t('askFirst.restore.title')}</h1>
          <p className="text-[15px] text-ink-secondary">{t('askFirst.restore.body')}</p>
        </div>
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={busy}
            aria-describedby="restore-empty"
            data-testid="restore-empty"
            onClick={() => {
              setSyncEnabled(false)
              answeredFirst()
            }}
          >
            {t('askFirst.restore.empty')}
          </Button>
          <p id="restore-empty" className="text-[13px] text-ink-secondary">{t('askFirst.restore.emptyHint')}</p>
        </div>
        <div className="space-y-2">
          <Button type="button" variant="outline" className="w-full" disabled={busy} aria-describedby="restore-erase" data-testid={sure ? 'restore-erase-yes' : 'restore-erase'} onClick={() => (sure ? void erase() : setSure(true))}>
            {t(sure ? 'askFirst.restore.eraseYes' : 'askFirst.restore.erase')}
          </Button>
          <p id="restore-erase" role={sure ? 'alert' : undefined} className="text-[13px] text-ink-secondary">{t(sure ? 'askFirst.restore.sure' : 'askFirst.restore.eraseHint')}</p>
          {failed && (
            <p role="alert" data-testid="restore-failed" className="text-[14px] font-medium text-critical">{t(failed === 'team' ? 'serverErase.dropTeam' : 'serverErase.dropFailed')}</p>
          )}
        </div>
        <div className="space-y-2">
          <Button type="button" variant="outline" className="w-full" disabled={busy} aria-describedby="restore-fetch" data-testid="restore-fetch" onClick={fetchBack}>
            {t('askFirst.restore.fetch')}
          </Button>
          <p id="restore-fetch" className="text-[13px] text-ink-secondary">{t('askFirst.restore.fetchHint')}</p>
        </div>
      </main>
    </div>
  )
}
