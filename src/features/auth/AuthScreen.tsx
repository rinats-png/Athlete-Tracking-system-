import { Suspense, lazy, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, Eye, EyeOff, Activity } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import {
  MIN_PASSWORD_LENGTH,
  requestPasswordReset,
  signIn,
  signUp,
  type AuthOutcome,
} from '@/lib/supabase/auth'
import { plansForRole, writeAccount, type Account, type AccountRole } from './account'
import { loadExtra } from '@/i18n'
import { TrainingPhoto } from '@/components/signature/TrainingPhoto'

/*
 * Die Einwilligung in den Abgleich gesundheitsnaher Angaben (Art. 9) wird
 * nachgeladen — samt ihrer Texte aus dem Zusatzwörterbuch. Sie erscheint erst
 * im letzten Registrierungsschritt, und das Startpaket bleibt unter seiner
 * Grenze (tests/loading.spec.ts).
 */
const SensitiveConsentField = lazy(() =>
  Promise.all([import('@/features/shared/SensitiveConsent'), loadExtra()]).then(([m]) => ({ default: m.SensitiveConsentField })),
)

type Pane = 'signin' | 'register'
type Step = 'role' | 'plan' | 'details'

export function AuthScreen({ onSignedIn }: { onSignedIn: (account: Account) => void }) {
  const { t } = useTranslation()
  const [pane, setPane] = useState<Pane>('signin')
  const configured = isSupabaseConfigured()

  const leave = (account: Account) => {
    writeAccount(account)
    onSignedIn(account)
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl content-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[1fr_1.2fr] lg:items-center lg:gap-16">
      <header className="flex items-start gap-3 lg:flex-col lg:gap-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent-quiet text-accent-text lg:size-16">
          <Activity aria-hidden />
        </span>
        <div>
          <p className="label-tag">{t('auth.eyebrow')}</p>
          <h1 className="mt-1 text-[36px] leading-none font-semibold tracking-[-0.06em] lg:text-[70px]">KYDON</h1>
          <p className="mt-2 max-w-[32ch] text-sm leading-relaxed text-ink-secondary lg:mt-4 lg:text-base">{t('auth.claim')}</p>
        </div>
        <TrainingPhoto className="hidden aspect-[3/2] w-full rounded-[var(--radius)] object-cover lg:block" />
      </header>

      <section data-state="formed" className="mineral-surface rounded-[var(--radius)] border border-line bg-surface px-5 py-5 sm:px-8 sm:py-7">
        <div className="grid grid-cols-2 gap-2 rounded-md bg-surface-sunken p-1" role="tablist" aria-label={t('auth.eyebrow')}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const next = event.key === 'Home' ? 'signin' : event.key === 'End' ? 'register' : (pane === 'signin' ? 'register' : 'signin')
            setPane(next)
            event.currentTarget.querySelector<HTMLButtonElement>(`#auth-${next}-tab`)?.focus()
          }}>
          <Button type="button" className="min-w-0" role="tab" id="auth-signin-tab" tabIndex={pane === 'signin' ? 0 : -1} aria-controls="auth-pane" variant={pane === 'signin' ? 'primary' : 'ghost'} aria-selected={pane === 'signin'} onClick={() => setPane('signin')}>
            {t('auth.signIn')}
          </Button>
          <Button type="button" className="min-w-0" role="tab" id="auth-register-tab" tabIndex={pane === 'register' ? 0 : -1} aria-controls="auth-pane" variant={pane === 'register' ? 'primary' : 'ghost'} aria-selected={pane === 'register'} onClick={() => setPane('register')}>
            {t('auth.register')}
          </Button>
        </div>

        <p role="status" className={`mt-4 rounded-md px-3 py-2 text-sm leading-relaxed text-ink-secondary ${configured ? 'bg-accent-quiet' : 'bg-warning/10'}`}>
          {configured ? t('auth.backendNote') : t('auth.noBackend')}
        </p>

        <div id="auth-pane" role="tabpanel" aria-labelledby={pane === 'signin' ? 'auth-signin-tab' : 'auth-register-tab'}>
          {pane === 'signin' ? <SignInPane onDone={leave} /> : <RegisterPane onDone={leave} />}
        </div>
      </section>
    </main>
  )
}

const field = 'w-full min-h-12 rounded-md border border-line-strong bg-surface-sunken px-3 py-2 text-[16px]'

function PasswordField({ value, onChange, register = false }: {
  value: string
  onChange: (value: string) => void
  register?: boolean
}) {
  const { t } = useTranslation()
  const id = useId()
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <div>
      <label htmlFor={id} className="label-tag">{t('auth.password')}</label>
      <div className="relative">
        <input id={id} className={`${field} pr-12`} type={visible ? 'text' : 'password'}
          autoComplete={register ? 'new-password' : 'current-password'} required
          minLength={register ? MIN_PASSWORD_LENGTH : undefined}
          aria-describedby={`${id}-hint`} value={value} onChange={(event) => onChange(event.target.value)} />
        <button type="button" className="absolute inset-y-0 right-0 grid min-w-12 place-items-center rounded-md text-ink-secondary hover:bg-accent-quiet"
          aria-label={t(visible ? 'terraAuth.hidePassword' : 'terraAuth.showPassword')}
          onClick={() => setVisible((previous) => !previous)}>
          <Icon size={19} aria-hidden />
        </button>
      </div>
      <p id={`${id}-hint`} className="mt-1 text-xs leading-relaxed text-ink-muted">
        {register && <>{t('auth.passwordRule', { count: MIN_PASSWORD_LENGTH })}{' '}</>}
        {t('auth.passwordNotStored')}
      </p>
    </div>
  )
}

/**
 * Fehler des Anmeldedienstes in einen Satz übersetzen.
 *
 * Die Kennung kommt aus der Datenschicht, die Formulierung aus der
 * Sprachdatei — ein fertiger Satz im Netzwerkcode wäre in der zweiten Sprache
 * nicht zu übersetzen.
 */
function useAuthError() {
  const { t } = useTranslation()
  return (reason: AuthOutcome['reason']) => (reason ? t(`auth.error.${reason}`) : null)
}

function SignInPane({ onDone }: { onDone: (account: Account) => void }) {
  const { t } = useTranslation()
  const message = useAuthError()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setNotice(null)

    if (!isSupabaseConfigured()) {
      setError(message('not_configured'))
      return
    }

    setBusy(true)
    const outcome = await signIn(email, password)
    setBusy(false)
    if (!outcome.ok) {
      setError(message(outcome.reason))
      return
    }
    onDone({
      name: email.split('@')[0] || t('auth.defaultName'),
      email,
      role: 'athlete',
      planId: null,
      createdAt: new Date().toISOString(),
      dpaAcceptedAt: null,
      dpaVersion: null,
    })
  }

  return (
    <form className="mt-5 space-y-3" onSubmit={submit}>
      <label className="block">
        <span className="label-tag">{t('auth.email')}</span>
        <input
          className={field}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <PasswordField value={password} onChange={setPassword} />

      {error && (
        <p role="alert" className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-[12px] leading-relaxed text-ink-secondary">
          {notice}
        </p>
      )}

      <Button type="submit" size="lg" variant="primary" className="w-full justify-center" disabled={busy}>
        {busy ? t('auth.working') : t('auth.signIn')}
        {!busy && <ArrowRight size={15} aria-hidden />}
      </Button>

      {isSupabaseConfigured() && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="w-full justify-center"
          onClick={async () => {
            setError(null)
            // Immer dieselbe Antwort, ob es das Konto gibt oder nicht: sonst
            // liesse sich über dieses Formular herausfinden, wer registriert ist.
            await requestPasswordReset(email)
            setNotice(t('auth.resetSent'))
          }}
        >
          {t('auth.forgotPassword')}
        </Button>
      )}
    </form>
  )
}

/**
 * Die Registrierung in drei Schritten: Rolle, Stufe, Zugang.
 *
 * Die Stufe wird gemerkt und prägt, was die App anbietet — abgerechnet wird
 * nichts, und der Hinweis dazu steht am Schritt selbst. Wer keine Stufe
 * wählen will, überspringt sie: eine erzwungene Kaufentscheidung vor dem
 * ersten Messwert wäre eine Zumutung.
 */
function RegisterPane({ onDone }: { onDone: (account: Account) => void }) {
  const { t } = useTranslation()
  const [step, setStep] = useState<Step>('role')
  const [role, setRole] = useState<AccountRole>('athlete')
  const [planId, setPlanId] = useState<string | null>(null)

  if (step === 'role') {
    return (
      <div className="mt-5 space-y-3">
        <p className="text-[13px] leading-relaxed text-ink-secondary">{t('auth.roleQuestion')}</p>
        {(['athlete', 'coach'] as const).map((option) => (
          <button
            key={option}
            type="button"
            className="block w-full border border-line px-4 py-3 text-left hover:border-accent hover:bg-accent-quiet"
            onClick={() => {
              setRole(option)
              // Eine Stufe der anderen Rolle darf nicht stehen bleiben.
              setPlanId(null)
              setStep('plan')
            }}
          >
            <span className="text-[15px] font-medium">{t(`auth.role.${option}`)}</span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-secondary">
              {t(`auth.roleHint.${option}`)}
            </span>
          </button>
        ))}
      </div>
    )
  }

  if (step === 'plan') {
    return (
      <div className="mt-5 space-y-3">
        <p className="text-[13px] leading-relaxed text-ink-secondary">{t('auth.planQuestion')}</p>
        {plansForRole(role).map((plan) => (
          <button
            key={plan.id}
            type="button"
            aria-pressed={planId === plan.id}
            className={`flex w-full items-center justify-between gap-3 border px-4 py-3 text-left ${
              planId === plan.id ? 'border-accent bg-accent-quiet' : 'border-line hover:border-accent'
            }`}
            onClick={() => setPlanId(plan.id)}
          >
            <span>
              <span className="text-[15px] font-medium">{plan.label}</span>
              <span className="readout mt-0.5 block text-[12px] tabular-nums text-ink-secondary">
                {plan.price}
              </span>
            </span>
            {planId === plan.id && <Check size={16} className="shrink-0 text-accent-text" aria-hidden />}
          </button>
        ))}
        <p className="text-[11px] leading-relaxed text-ink-muted">{t('auth.planNotYet')}</p>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="primary" onClick={() => setStep('details')}>
            {t('auth.next')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setPlanId(null)
              setStep('details')
            }}
          >
            {t('auth.planSkip')}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setStep('role')}>
            {t('auth.back')}
          </Button>
        </div>
      </div>
    )
  }

  return <RegisterDetails role={role} planId={planId} onBack={() => setStep('plan')} onDone={onDone} />
}

/**
 * Der letzte Schritt: Zugang anlegen.
 *
 * Bei hinterlegtem Projekt legt er ein echtes Konto an. Supabase schickt dann
 * eine Bestätigungsmail und gibt KEINE Sitzung zurück — das ist kein Fehler,
 * sondern der richtige Weg, und der Bildschirm sagt es, statt jemanden vor
 * einem Formular warten zu lassen, das schon alles getan hat.
 */
function RegisterDetails({
  role,
  planId,
  onBack,
  onDone,
}: {
  role: AccountRole
  planId: string | null
  onBack: () => void
  onDone: (account: Account) => void
}) {
  const { t } = useTranslation()
  const message = useAuthError()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmFor, setConfirmFor] = useState<string | null>(null)
  const [sensitive, setSensitive] = useState({ granted: false, ageConfirmed: false })

  if (confirmFor) {
    return (
      <div className="mt-5 space-y-3">
        <h2 className="font-display text-[17px] font-bold">{t('auth.confirmTitle')}</h2>
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          {t('auth.confirmBody', { email: confirmFor })}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => setConfirmFor(null)}>
          {t('auth.backToSignIn')}
        </Button>
      </div>
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const account: Account = {
      name: name.trim() || t('auth.defaultName'),
      email,
      role,
      planId,
      createdAt: new Date().toISOString(),
      dpaAcceptedAt: null,
      dpaVersion: null,
    }

    if (!isSupabaseConfigured()) {
      setError(message('not_configured'))
      return
    }

    // Die Wahl gilt für genau dieses Konto. Sie steht zuerst auf dem Gerät und
    // geht mit dem ersten Abgleich auf den Server — oft gibt es jetzt noch
    // keine Sitzung, weil erst die E-Mail bestätigt werden muss. Ohne Haken
    // gilt «nicht eingewilligt»; eine alte Wahl eines anderen Kontos fällt weg.
    // (Nachgeladen wie das Feld selbst — das Startpaket trägt es nicht.)
    const consent = await import('@/lib/sensitiveConsent')
    if (sensitive.granted && sensitive.ageConfirmed) {
      consent.chooseSensitiveConsent({ granted: true, kind: role === 'coach' ? 'coach' : 'self', ageConfirmed: true, email })
    } else if (consent.readSensitiveConsent().state !== 'unset') {
      consent.writeSensitiveConsent({ ...consent.readSensitiveConsent(), state: 'unset', pending: false })
    }

    setBusy(true)
    const outcome = await signUp({
      email,
      password,
      displayName: account.name,
      role,
      planId,
    })
    setBusy(false)

    if (outcome.reason === 'needs_confirmation') {
      setConfirmFor(email)
      return
    }
    if (!outcome.ok) {
      setError(message(outcome.reason))
      return
    }
    onDone(account)
  }

  return (
    <form className="mt-5 space-y-3" onSubmit={submit}>
      <label className="block">
        <span className="label-tag">{t('auth.name')}</span>
        <input
          className={field}
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="block">
        <span className="label-tag">{t('auth.email')}</span>
        <input
          className={field}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <PasswordField value={password} onChange={setPassword} register />

      <Suspense fallback={null}>
        <SensitiveConsentField role={role} value={sensitive} onChange={setSensitive} />
      </Suspense>

      {error && (
        <p role="alert" className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" size="lg" variant="primary" className="justify-center" disabled={busy || (sensitive.granted && !sensitive.ageConfirmed)}>
          {busy ? t('auth.working') : t('auth.createAccount')}
          {!busy && <ArrowRight size={15} aria-hidden />}
        </Button>
        <Button type="button" size="lg" variant="ghost" onClick={onBack}>
          {t('auth.back')}
        </Button>
      </div>
    </form>
  )

}
