import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'
import { answeredFirst } from '@/lib/supabase/askFirst'

/**
 * Die Daten im Konto sind gelöscht, hier liegen sie noch (`askFirst.ts`): hochladen oder auch hier löschen. Wer nicht
 * antwortet, lässt alles, wie es ist; der Abgleich ruht so lange.
 */
export function UploadQuestion({ onUpload }: { onUpload: () => void }) {
  const { t } = useTranslation()
  const { removeHere } = useAppData()
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  /** Erst die Sicherung, dann das Entfernen (`removeHere`): Die Frage kann irren, und hier liegt womöglich die einzige Kopie. */
  const drop = async () => {
    setBusy(true)
    setFailed(!(await removeHere()))
    setBusy(false)
  }
  return (
    <div role="alert" data-testid="upload-question" className="space-y-2 rounded-[var(--radius-sm)] border border-warning/35 bg-warning/10 px-3 py-2">
      <p className="font-semibold">{t('askFirst.upload.title')}</p>
      <p className="text-ink-secondary">{t(sure ? 'askFirst.upload.sure' : 'askFirst.upload.body')}</p>
      {failed && <p role="alert" className="text-critical" data-testid="upload-drop-failed">{t('syncAttention.storageFull')}</p>}
      <div className="flex flex-wrap gap-2">
        {sure ? (
          <>
            <Button type="button" size="sm" variant="outline" data-testid="upload-drop-yes" disabled={busy} onClick={() => void drop()}>
              {t('askFirst.upload.dropYes')}
            </Button>
            <Button autoFocus type="button" size="sm" variant="ghost" onClick={() => setSure(false)}>
              {t('actions.cancel')}
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="upload-yes"
              onClick={() => {
                answeredFirst()
                onUpload()
              }}
            >
              {t('askFirst.upload.yes')}
            </Button>
            <Button type="button" size="sm" variant="ghost" data-testid="upload-drop" onClick={() => setSure(true)}>
              {t('askFirst.upload.drop')}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
