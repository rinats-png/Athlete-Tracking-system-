import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FORMED_SECONDS, ParticleGate, type GatePhase } from '@/components/signature/ParticleGate'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import {
  MIN_PASSWORD_LENGTH,
  requestPasswordReset,
  signIn,
  signUp,
  type AuthOutcome,
} from '@/lib/supabase/auth'
import { plansForRole, writeAccount, type Account, type AccountRole } from './account'
import { roleFromServer } from './roleSync'
import { Atmosphere } from './Atmosphere'
import { BrandMark } from '@/components/kydon/BrandMark'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatNumber } from '@/lib/format'
import { loadExtra } from '@/i18n'

/*
 * Die Einwilligung in den Abgleich gesundheitsnaher Angaben (Art. 9) wird
 * nachgeladen — samt ihrer Texte aus dem Zusatzwörterbuch. Sie erscheint erst
 * im letzten Registrierungsschritt, und das Startpaket bleibt unter seiner
 * Grenze (tests/loading.spec.ts).
 */
const SensitiveConsentField = lazy(() =>
  Promise.all([import('@/features/shared/SensitiveConsent'), loadExtra()]).then(([m]) => ({ default: m.SensitiveConsentField })),
)

/**
 * Das Tor.
 *
 * DER ABLAUF, DEN DIESER BILDSCHIRM TRÄGT:
 *
 *   Partikel als Kugel  →  sie wandern auf den Umriss der Fläche  →  die
 *   Anmeldung steht  →  nach dem Absenden zerfällt der Umriss wieder in
 *   Partikel  →  danach übernimmt die Sequenz.
 *
 * OHNE KONTO KEIN ZUGANG. Die Anmeldung läuft gegen den Dienst; ein Konto
 * nur auf dem Gerät gibt es nicht mehr. Ist kein Dienst hinterlegt (ein Bau
 * ohne `VITE_SUPABASE_*`), sagt die Fläche das und lässt niemanden durch —
 * eine Anmeldung, die nichts prüft, wäre eine Sperre ohne Zweck und
 * zugleich eine Einladung, ein Passwort einzutippen, das anderswo etwas
 * bewacht.
 *
 * Die Partikel zeichnen nur den Rahmen. Das Formular darüber ist gewöhnliches
 * DOM mit Beschriftungen und Tastaturbedienung — Eingabefelder aus Partikeln
 * wären weder bedienbar noch vorlesbar.
 */

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

type Pane = 'signin' | 'register'
type Step = 'role' | 'plan' | 'details'

export function AuthScreen({ onSignedIn }: { onSignedIn: (account: Account) => void }) {
  const { t } = useTranslation()
  const cardRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<GatePhase>('gather')
  const [pane, setPane] = useState<Pane>('signin')
  // Von der Bestätigungsseite zurück: die E-Mail steht schon da.
  const [signInEmail, setSignInEmail] = useState('')
  /*
   * Der Inhalt erscheint ERST, wenn die Punkte den Umriss erreicht haben.
   *
   * Stünde das Formular schon da, während die Punkte noch fliegen, sammelten
   * sie sich nur um etwas Fertiges herum — die Anmeldung setzt sich dann
   * nicht aus ihnen zusammen, sie bekommt einen Rahmen dazu. Der Unterschied
   * ist der ganze Entwurf.
   *
   * Bei reduzierter Bewegung steht beides sofort: dort gibt es keine
   * Wanderung, auf die zu warten wäre.
   */
  const [formed, setFormed] = useState(() => prefersReducedMotion())
  useEffect(() => {
    if (formed) return
    const timer = window.setTimeout(() => setFormed(true), FORMED_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [formed])

  /**
   * Erst zerfallen, dann weitergeben. Die Auflösung ist kein Schmuck nach der
   * Anmeldung, sondern der Übergang in die Sequenz — deshalb wartet der
   * Aufrufer sie ab.
   */
  const leave = (account: Account) => {
    writeAccount(account)
    setPhase('scatter')
    try {
      sessionStorage.removeItem('kydon.auth.email.v1')
    } catch {
      // Ohne Sitzungsspeicher gibt es nichts zu räumen.
    }
    window.setTimeout(() => onSignedIn(account), 1150)
  }

  const leaving = phase === 'scatter'

  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-[var(--k-gutter)] py-10">
      <Atmosphere />
      {/* Die Partikel tragen den Übergang (Sammeln, Zerfall). Steht die
          Fläche, übernimmt das Glas der Karte die Kontur — die Punkte
          blenden aus und kehren für den Zerfall zurück. */}
      <div aria-hidden className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${formed && !leaving ? 'opacity-0' : 'opacity-100'}`}>
        <ParticleGate phase={phase} targetRef={cardRef} />
      </div>

      <div
        ref={cardRef}
        // Der Inhalt verschwindet beim Zerfall etwas früher als die Punkte:
        // sonst stünde Schrift in einem Rahmen, den es nicht mehr gibt.
        className={`relative w-full max-w-[26rem] transition-opacity duration-700 ${
          leaving || !formed ? 'opacity-0' : 'opacity-100'
        } ${formed ? '' : 'invisible'}`}
        // Solange die Fläche unsichtbar ist, ist sie auch nicht bedienbar:
        // ein Feld, in das man tippen kann, ohne es zu sehen, wäre eine Falle.
        // Durchsichtig allein gilt Hilfsmitteln als sichtbar; was sie dort eintrügen, ginge verloren.
        inert={!formed || leaving}
        // Für Prüfungen und Aufnahmen: der Zustand des Übergangs ist von
        // aussen ablesbar, ohne auf eine Zeitspanne zu wetten.
        data-state={leaving ? 'leaving' : formed ? 'formed' : 'forming'}
      >
        <BrandMark className="mb-6 px-1" />
        <div className="k-glass px-[22px] py-7 sm:px-8" data-depth="hero">
          <p className="eyebrow">{t('auth.eyebrow')}</p>
          <h1 className="font-display mt-1.5 text-[32px] leading-[1.12] font-bold text-ink">
            KYDON
          </h1>
          <p className="mt-1.5 max-w-[36ch] text-[15px] leading-relaxed text-ink-secondary">
            {t('auth.claim')}
          </p>

          <div
            role="status"
            className={`mt-4 rounded-[14px] px-3.5 py-3 text-[13px] leading-snug ${
              isSupabaseConfigured() ? 'bg-[var(--k-tone-ok)] text-ink-secondary' : 'bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)]'
            }`}
          >
            {isSupabaseConfigured() ? t('auth.backendNote') : t('auth.noBackend')}
          </div>

          <div
            className="mt-5 grid grid-cols-2 gap-1 rounded-pill bg-[var(--segment-track)] p-1"
            role="tablist"
            aria-label={t('auth.eyebrow')}
          >
            {(['signin', 'register'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={pane === id}
                onClick={() => setPane(id)}
                className={`min-h-11 rounded-pill px-3 text-[15px] font-medium transition-colors ${
                  pane === id
                    ? 'bg-surface-raised text-ink shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-1)]'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {id === 'signin' ? t('auth.signIn') : t('auth.register')}
              </button>
            ))}
          </div>

          {pane === 'signin' ? (
            <SignInPane onDone={leave} initialEmail={signInEmail} />
          ) : (
            <RegisterPane
              onDone={leave}
              onSignIn={(email) => {
                setSignInEmail(email)
                setPane('signin')
              }}
            />
          )}
        </div>
      </div>
    </main>
  )
}

const field = 'mt-1.5 min-h-12 w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 py-2 text-[16px] shadow-[inset_0_1px_2px_rgb(0_0_0/0.04)] outline-none focus:border-[var(--focus)]'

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

/**
 * Die getippte E-Mail übersteht ein Neuladen (App-Update, nachgeladener
 * Baustein fehlt). Nur sie, nur in diesem Tab, und nach der Anmeldung weg.
 */
const KEPT_EMAIL = 'kydon.auth.email.v1'
function useKeptEmail(initial: string) {
  const [email, setEmail] = useState(() => {
    try {
      return initial || sessionStorage.getItem(KEPT_EMAIL) || ''
    } catch {
      return initial
    }
  })
  const keep = (value: string) => {
    setEmail(value)
    try {
      sessionStorage.setItem(KEPT_EMAIL, value)
    } catch {
      // Ohne Sitzungsspeicher bleibt sie nur bis zum Neuladen.
    }
  }
  return [email, keep] as const
}

function SignInPane({ onDone, initialEmail }: { onDone: (account: Account) => void; initialEmail: string }) {
  const { t } = useTranslation()
  const message = useAuthError()
  const [email, setEmail] = useKeptEmail(initialEmail)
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
    if (!outcome.ok) {
      setBusy(false)
      setError(message(outcome.reason))
      return
    }
    // Die Rolle gehört zum Konto, nicht zum Gerät: ein weiteres Gerät holt sie hier.
    const role = await roleFromServer()
    setBusy(false)
    onDone({
      name: email.split('@')[0] || t('auth.defaultName'),
      email,
      ...role,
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
      <label className="block">
        <span className="label-tag">{t('auth.password')}</span>
        <input
          className={field}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <span className="mt-1 block text-[13px] leading-snug text-ink-muted">
          {t('auth.passwordNotStored')}
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[14px] leading-snug">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-[14px] leading-snug text-ink-secondary">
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
          disabled={busy}
          onClick={async () => {
            setError(null)
            setNotice(null)
            // Immer dieselbe Antwort, ob es das Konto gibt oder nicht: sonst
            // liesse sich über dieses Formular herausfinden, wer registriert ist.
            // Unterschieden wird nur, was nichts über ein Konto sagt (R12.1a).
            setBusy(true)
            const outcome = await requestPasswordReset(email)
            setBusy(false)
            if (outcome.ok) setNotice(t('auth.resetSent'))
            else if (outcome.reason === 'invalid_email') setError(t('auth.resetNeedsEmail'))
            else if (outcome.reason === 'too_many_requests') setError(t('auth.resetTooMany'))
            else setError(message(outcome.reason))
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
function RegisterPane({ onDone, onSignIn }: { onDone: (account: Account) => void; onSignIn: (email: string) => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  // Hier statt im letzten Schritt: «Zurück» und wieder «Weiter» leerte sonst das Formular.
  const [draft, setDraft] = useState<RegisterDraft>({ name: '', email: '', sensitive: { granted: false, ageConfirmed: false } })
  const [step, setStep] = useState<Step>('role')
  const [role, setRole] = useState<AccountRole>('athlete')
  const [both, setBoth] = useState(false)
  const [planId, setPlanId] = useState<string | null>(null)

  if (step === 'role') {
    return (
      <div className="mt-5 space-y-3">
        <p className="text-[15px] leading-snug text-ink-secondary">{t('auth.roleQuestion')}</p>
        {(['athlete', 'coach', 'both'] as const).map((option) => (
          <button
            key={option}
            type="button"
            className="block min-h-12 w-full rounded-[var(--radius-md)] border border-glass-border bg-surface-raised px-4 py-3 text-left shadow-[inset_0_1px_0_var(--glass-edge)] hover:border-accent hover:bg-accent-quiet"
            onClick={() => {
              setRole(option === 'athlete' ? 'athlete' : 'coach')
              setBoth(option === 'both')
              // Eine Stufe der anderen Rolle darf nicht stehen bleiben.
              setPlanId(null)
              // Die Einwilligung gilt für den Wortlaut der gewählten Rolle — nie für eine andere mitnehmen.
              setDraft({ ...draft, sensitive: { granted: false, ageConfirmed: false } })
              setStep('plan')
            }}
          >
            <span className="text-[16px] font-semibold tracking-[-0.01em]">{t(`auth.role.${option}`)}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">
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
        <p className="text-[15px] leading-snug text-ink-secondary">{t('auth.planQuestion')}</p>
        {plansForRole(role).map((plan) => (
          <button
            key={plan.id}
            type="button"
            aria-pressed={planId === plan.id}
            className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-left ${
              planId === plan.id ? 'border-accent bg-accent-quiet' : 'border-glass-border bg-surface-raised hover:border-accent'
            }`}
            onClick={() => setPlanId(plan.id)}
          >
            <span>
              <span className="text-[16px] font-semibold tracking-[-0.01em]">{pick(plan.name, locale)}</span>
              <span className="readout mt-0.5 block text-[12px] tabular-nums text-ink-secondary">
                {t(`auth.planPrice.${plan.price.key}`, {
                  amount: plan.price.amount == null ? '' : formatNumber(plan.price.amount, locale, 0),
                  count: plan.price.count ?? 0,
                })}
              </span>
            </span>
            {planId === plan.id && <Check size={16} className="shrink-0 text-accent-text" aria-hidden />}
          </button>
        ))}
        <p className="text-[13px] leading-snug text-ink-muted">{t('auth.planNotYet')}</p>
        <Button type="button" size="lg" variant="primary" className="w-full" onClick={() => setStep('details')}>
          {t('auth.next')}
          <ArrowRight size={15} aria-hidden />
        </Button>
        <div className="flex flex-wrap justify-between gap-2">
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

  return <RegisterDetails draft={draft} onDraft={setDraft} role={role} both={both} planId={planId} onBack={() => setStep('plan')} onDone={onDone} onSignIn={onSignIn} />
}

/**
 * Der letzte Schritt: Zugang anlegen.
 *
 * Bei hinterlegtem Projekt legt er ein echtes Konto an. Supabase schickt dann
 * eine Bestätigungsmail und gibt KEINE Sitzung zurück — das ist kein Fehler,
 * sondern der richtige Weg, und der Bildschirm sagt es, statt jemanden vor
 * einem Formular warten zu lassen, das schon alles getan hat.
 */
/** Angaben, die «Zurück» überstehen. Das Passwort gehört nicht dazu. */
interface RegisterDraft {
  name: string
  email: string
  sensitive: { granted: boolean; ageConfirmed: boolean }
}

function RegisterDetails({
  draft,
  onDraft,
  role,
  both,
  planId,
  onBack,
  onDone,
  onSignIn,
}: {
  draft: RegisterDraft
  onDraft: (next: RegisterDraft) => void
  both: boolean
  onSignIn: (email: string) => void
  role: AccountRole
  planId: string | null
  onBack: () => void
  onDone: (account: Account) => void
}) {
  const { t } = useTranslation()
  const message = useAuthError()
  const { name, sensitive } = draft
  const setName = (v: string) => onDraft({ ...draft, name: v })
  const setSensitive = (v: RegisterDraft['sensitive']) => onDraft({ ...draft, sensitive: v })
  // Die Adresse übersteht zusätzlich das Neuladen (Sitzungsspeicher), der Entwurf nur den Schritt zurück.
  const [email, keepEmail] = useKeptEmail(draft.email)
  const setEmail = (v: string) => {
    keepEmail(v)
    onDraft({ ...draft, email: v })
  }
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmFor, setConfirmFor] = useState<string | null>(null)

  if (confirmFor) {
    return (
      <div className="mt-5 space-y-3">
        <h2 className="font-display text-[21px] font-bold">{t('auth.confirmTitle')}</h2>
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          {t('auth.confirmBody', { email: confirmFor })}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => onSignIn(confirmFor)}>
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
      ...(both ? { tests: true } : {}),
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
    // gilt «nicht eingewilligt». Was andere Konten an diesem Gerät gewählt
    // haben, bleibt ihres.
    // (Nachgeladen wie das Feld selbst — das Startpaket trägt es nicht.)
    const consent = await import('@/lib/sensitiveConsent')
    if (sensitive.granted && sensitive.ageConfirmed) {
      consent.chooseSensitiveConsent({ granted: true, kind: role === 'coach' ? 'coach' : 'self', ageConfirmed: true, email })
    } else {
      consent.dropRegistrationConsent()
    }

    setBusy(true)
    const outcome = await signUp({
      email,
      password,
      displayName: account.name,
      role,
      selfTesting: both,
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
      <label className="block">
        <span className="label-tag">{t('auth.password')}</span>
        <input
          className={field}
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <span className="mt-1 block text-[13px] leading-snug text-ink-muted">
          {t('auth.passwordRule', { count: MIN_PASSWORD_LENGTH })} {t('auth.passwordNotStored')}
        </span>
      </label>

      <Suspense fallback={null}>
        <SensitiveConsentField role={role} value={sensitive} onChange={setSensitive} />
      </Suspense>

      {error && (
        <p role="alert" className="rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[14px] leading-snug">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-1">
        <Button type="submit" size="lg" variant="primary" className="w-full justify-center" disabled={busy || (sensitive.granted && !sensitive.ageConfirmed)}>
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
