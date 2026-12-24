import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { BrandMark } from '@/components/kydon/BrandMark'
import { answer } from '@/lib/store/unowned'
import { signOut } from '@/lib/supabase/auth'
import { clearAccount } from './account'
import { Atmosphere } from './Atmosphere'

/**
 * Wem gehört der Bestand, der kein Konto nennt (`lib/store/unowned.ts`)?
 *
 * Steht vor der App, damit bis zur Antwort nichts davon zu sehen ist. Auch hier
 * steht nichts daraus, keine Namen und keine Zahlen: Wer fragt, ist vielleicht
 * nicht gemeint.
 */
export function OwnerQuestion({ id, onAnswered }: { id: string; onAnswered: () => void }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])

  const say = async (mine: boolean) => {
    setBusy(true)
    setFailed(false)
    if (await answer(id, mine).catch(() => false)) return onAnswered()
    setBusy(false)
    setFailed(true)
  }
  const leave = async () => {
    setBusy(true)
    await signOut()
    clearAccount()
    window.location.assign('/')
  }

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip text-ink">
      <Atmosphere />
      <main data-testid="owner-question" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5 py-10">
        <BrandMark />
        <div className="space-y-3">
          <h1 ref={title} tabIndex={-1} className="text-[22px] font-semibold outline-none!">{t('auth.owner.title')}</h1>
          <p className="text-[15px] text-ink-secondary">{t('auth.owner.what')}</p>
          <p className="text-[15px] text-ink-secondary">{t('auth.owner.until')}</p>
        </div>
        <div className="space-y-2">
          <Button type="button" variant="outline" className="w-full" disabled={busy} aria-describedby="owner-yes" data-testid="owner-yes" onClick={() => void say(true)}>
            {t('auth.owner.yes')}
          </Button>
          <p id="owner-yes" className="text-[13px] text-ink-secondary">{t('auth.owner.yesHint')}</p>
        </div>
        <div className="space-y-2">
          <Button type="button" variant="outline" className="w-full" disabled={busy} aria-describedby="owner-no" data-testid="owner-no" onClick={() => void say(false)}>
            {t('auth.owner.no')}
          </Button>
          <p id="owner-no" className="text-[13px] text-ink-secondary">{t('auth.owner.noHint')}</p>
        </div>
        {failed && (
          <p role="alert" className="text-[14px] font-medium text-critical" data-testid="owner-failed">{t('auth.owner.failed')}</p>
        )}
        <Button type="button" variant="ghost" className="self-start" disabled={busy} data-testid="owner-sign-out" onClick={() => void leave()}>
          {t('auth.signOut')}
        </Button>
      </main>
    </div>
  )
}
