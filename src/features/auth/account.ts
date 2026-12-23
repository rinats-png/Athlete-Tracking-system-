import { setWithReserve } from '@/lib/supabase/session'
import { COACH_TIERS, verkaufsPlaene, type Localized } from '@/data/pricing'

/**
 * Das Konto auf diesem Gerät.
 *
 * WAS DAS IST: die Gerätekopie des Kontos — Name, Rolle, Stufe, AV-Vertrag —,
 * damit «Heute» auch ohne Netz richtig startet. Die Wahrheit liegt auf dem
 * Server (Supabase Auth und `accounts`); angemeldet ist, wer dort eine
 * Sitzung hat (`lib/supabase/session`). OHNE KONTO KEIN ZUGANG: die App lässt
 * erst herein, wenn beides da ist, diese Kopie und eine Sitzung (App.tsx).
 *
 * KEIN PASSWORT IM GERÄT. Das Passwort geht an Supabase und wird dort als
 * Hash abgelegt; hier landet es nie.
 *
 * Das Konto liegt neben dem Bestand und nicht darin: es ist eine Eigenschaft
 * dieses Geräts, keine Messung. Wer seinen Bestand exportiert, exportiert
 * keine Zugangsdaten (§50).
 */

export type AccountRole = 'athlete' | 'coach'

export interface Account {
  /** Anzeigename. Alles, was KYDON über die Person festhält. */
  name: string
  /**
   * E-Mail der Anmeldung, wie sie das Konto auf dem Server trägt. Hier nur
   * zur Anzeige; geschickt wird sie von hier aus nirgendwohin.
   */
  email: string
  role: AccountRole
  /** Trainerkonto, das auch sich selbst testet («beides»). */
  tests?: boolean
  /**
   * Stand der Rolle gegenüber dem Server (`accounts.role`, `self_testing`):
   * 'pending' = hier gewählt und noch nicht angekommen; 'saved' = so steht er dort.
   */
  roleState?: 'pending' | 'saved'
  /**
   * Gewählte Stufe: eine Kennung aus `data/pricing.ts`, oder null, wenn
   * niemand eine gewählt hat. Freigeschaltet wird nur über den Server
   * (Regel 5); die Wahl hier prägt, was die App anbietet.
   */
  planId: string | null
  createdAt: string
  /**
   * Annahme des Vertrags zur Auftragsverarbeitung (nur Trainerkonten):
   * Zeitpunkt und angenommene Fassung. null = nicht angenommen. Der
   * Serverstand in `accounts` ist die Wahrheit; das hier ist die Kopie
   * für das Gerät, damit der Hinweis auch ohne Netz richtig steht.
   */
  dpaAcceptedAt: string | null
  dpaVersion: string | null
}

const KEY = 'kydon.account.v1'
const CHANGED = 'kydon-account'

/** Trainerkonto mit eigenem Athletenbereich. */
export function isBoth(account: Pick<Account, 'role' | 'tests'> | null): boolean {
  return account?.role === 'coach' && account.tests === true
}

export function onAccountChange(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}

function announce(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGED))
}

/**
 * Alle Stufen, die bei der Registrierung wählbar sind.
 *
 * Die kostenlose Stufe steht mit dabei und zuerst — nicht als Restposten
 * hinter den bezahlten. Wer sich anmeldet, soll sehen dürfen, dass er nichts
 * zahlen muss, statt es erst nach dem Scrollen zu finden. Abgerechnet wird
 * erst über den Bezahlweg; die Wahl hier prägt nur, was die App anbietet.
 */
/**
 * Eine wählbare Stufe. Name und Preiszeile sind KEINE fertigen Sätze: der
 * Name ist zweisprachig (data/pricing.ts), die Preiszeile ein Schlüssel der
 * Sprachdatei (`auth.planPrice.*`) mit Zahlen — formuliert wird am
 * Bildschirm, in der Sprache des Nutzers (Regel 10). Die Zahlen kommen
 * unverändert aus data/pricing.ts.
 */
export interface PlanChoice {
  id: string
  name: Localized
  price: { key: 'free' | 'once' | 'yearly' | 'coachFree' | 'coachPaid'; amount: number | null; count: number | null }
}

export function plansForRole(role: AccountRole): PlanChoice[] {
  if (role === 'coach') {
    return COACH_TIERS.map((tier) => ({
      id: tier.id,
      name: tier.name,
      price:
        tier.yearlyEur == null
          ? { key: 'coachFree', amount: null, count: tier.athletesPerYear }
          : { key: 'coachPaid', amount: tier.yearlyEur, count: tier.athletesPerYear },
    }))
  }
  return verkaufsPlaene().map((plan) => ({
    id: plan.id,
    name: plan.name,
    price:
      plan.billing === 'free'
        ? { key: 'free', amount: null, count: null }
        : plan.billing === 'once'
          ? { key: 'once', amount: plan.onceEur, count: null }
          : { key: 'yearly', amount: plan.yearlyEur, count: null },
  }))
}

/** Gehört diese Kennung zu der Rolle? Schützt vor einem Bestand von Hand. */
export function planBelongsToRole(planId: string | null, role: AccountRole): boolean {
  if (planId == null) return true
  return plansForRole(role).some((plan) => plan.id === planId)
}

export function readAccount(): Account | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Account>
    if (typeof parsed?.name !== 'string' || (parsed.role !== 'athlete' && parsed.role !== 'coach')) {
      return null
    }
    const role = parsed.role
    return {
      name: parsed.name.slice(0, 80),
      email: typeof parsed.email === 'string' ? parsed.email.slice(0, 160) : '',
      role,
      ...(parsed.tests === true ? { tests: true } : {}),
      ...(parsed.roleState === 'pending' || parsed.roleState === 'saved' ? { roleState: parsed.roleState } : {}),
      // Eine Stufe, die nicht zur Rolle gehört, wird verworfen statt
      // angezeigt: sonst stünde beim Athleten eine Trainerstufe.
      planId:
        typeof parsed.planId === 'string' && planBelongsToRole(parsed.planId, role)
          ? parsed.planId
          : null,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      dpaAcceptedAt: typeof parsed.dpaAcceptedAt === 'string' ? parsed.dpaAcceptedAt : null,
      dpaVersion: typeof parsed.dpaVersion === 'string' ? parsed.dpaVersion : null,
    }
  } catch {
    // Ein beschädigter Eintrag führt zur Anmeldung, nicht zu einem Absturz.
    return null
  }
}

export function writeAccount(account: Account): void {
  try {
    setWithReserve(KEY, JSON.stringify(account))
  } catch {
    /* Ohne Speicher gilt die Anmeldung für diese Sitzung. */
  }
  announce()
}

export function clearAccount(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* Nichts zu räumen. */
  }
  announce()
}

/** Die Annahme des AV-Vertrags am Konto festhalten (Gerätekopie). */
export function writeDpaAcceptance(acceptedAt: string | null, version: string | null): void {
  const account = readAccount()
  if (!account) return
  writeAccount({ ...account, dpaAcceptedAt: acceptedAt, dpaVersion: version })
}
