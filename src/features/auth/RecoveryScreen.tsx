import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { BrandMark } from '@/components/kydon/BrandMark'
import { MIN_PASSWORD_LENGTH, setNewPassword, startRecovery } from '@/lib/supabase/auth'
import type { RecoveryLink } from '@/lib/supabase/session'
import { readAccount, writeAccount, type Account } from './account'
import { roleFromServer } from './roleSync'
import { Atmosphere } from './Atmosphere'

/**
 * Neues Passwort setzen — der Rücksprung aus der Mail «Passwort vergessen».
 *
 * Steht VOR dem Tor (App.tsx), weil der Mensch, der hier ankommt, sich gerade
 * nicht anmelden kann: genau dafür hat er die Mail angefordert. Der Link
 * trägt eine Wiederherstellungssitzung; mit ihr darf das Konto ein neues
 * Passwort setzen und ist danach angemeldet.
 *
 * Abgelaufener oder schon benutzter Link: kein Formular, sondern der Weg
 * zurück zur Anmeldung, wo sich eine neue Mail anfordern lässt.
 */
export function RecoveryScreen({ link, onDone }: { link: Exclude<RecoveryLink, null>; onDone: (account: Account | null) => void }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'checking' | 'form' | 'expired'>(link === 'error' ? 'expired' : 'checking')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const clearAnchor = () => {
      // Der Anker trägt ein Token. Er soll weder im Verlauf noch in einem
      // Lesezeichen stehen bleiben.
      try {
        window.history.replaceState(null, '', window.location.pathname)
      } catch {
        /* ohne Verlauf: nichts zu räumen */
      }
    }
    if (link === 'error') {
      clearAnchor()
      return
    }
    void startRecovery().then((r) => {
      clearAnchor()
      if (!alive) return
      if (r.ok) {
        setEmail(r.email)
        setState('form')
      } else {
        setState('expired')
        if (r.reason === 'offline') setError(t('auth.error.offline'))
      }
    })
    return () => {
      alive = false
    }
  }, [link, t])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setBusy(true)
    const r = await setNewPassword(password)
    setBusy(false)
    if (!r.ok) {
      if (r.reason === 'expired') {
        setState('expired')
        return
      }
      setError(r.reason === 'same_password' ? t('auth.recovery.samePassword') : t(`auth.error.${r.reason}`))
      return
    }
    // Wie nach der Anmeldung: das Gerät merkt sich das Konto. Ein schon
    // bekanntes Konto behält Name, Rolle und Stufe.
    const known = readAccount()
    const account: Account =
      known && known.email === email
        ? known
        : { name: email.split('@')[0] || t('auth.defaultName'), email, ...(await roleFromServer()), planId: null, createdAt: new Date().toISOString(), dpaAcceptedAt: null, dpaVersion: null }
    writeAccount(account)
    onDone(account)
  }

  const field = 'mt-1.5 min-h-12 w-full rounded-[var(--radius-sm)] border border-line bg-surface-raised px-3.5 py-2 text-[16px] outline-none focus:border-[var(--focus)]'

  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-[var(--k-gutter)] py-10">
      <Atmosphere />
      <div className="relative w-full max-w-[26rem]" data-testid="recovery-screen">
        <BrandMark className="mb-6 px-1" />
        <div className="k-glass px-[22px] py-7 sm:px-8" data-depth="hero">
          <h1 className="font-display text-[26px] leading-[1.15] font-semibold text-ink">{t('auth.recovery.title')}</h1>
          {state === 'checking' && <p className="mt-3 text-[15px] text-ink-secondary">{t('auth.working')}</p>}
          {state === 'expired' && (
            <>
              <p role="alert" className="mt-3 text-[15px] leading-relaxed text-ink-secondary">
                {error ?? t('auth.recovery.expired')}
              </p>
              <Button type="button" size="lg" variant="primary" className="mt-5 w-full justify-center" onClick={() => onDone(null)}>
                {t('auth.backToSignIn')}
              </Button>
            </>
          )}
          {state === 'form' && (
            <form className="mt-3 space-y-3" onSubmit={submit}>
              <p className="text-[15px] leading-relaxed text-ink-secondary">{t('auth.recovery.intro', { email })}</p>
              <label className="block">
                <span className="label-tag">{t('auth.recovery.newPassword')}</span>
                <input
                  className={field}
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <span className="mt-1 block text-[12px] text-ink-muted">{t('auth.passwordRule', { count: MIN_PASSWORD_LENGTH })}</span>
              </label>
              {error && (
                <p role="alert" className="text-[13px] text-critical">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" variant="primary" className="w-full justify-center" disabled={busy}>
                {busy ? t('auth.working') : t('auth.recovery.save')}
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  )
}
