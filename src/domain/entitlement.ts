import {
  ATHLETE_PLANS,
  COACH_RANK,
  COACH_TIERS,
  FREE_CORE,
  athletePlan,
  coachTier,
  type AthletePlanId,
  type CoachTierId,
  type EntitlementProduct,
  type PlanFeature,
} from '@/data/pricing'

/**
 * Wer darf was — die Rechnung hinter jeder Schranke.
 *
 * EINE QUELLE: die Freischaltungen (`entitlements`) des Kontos, wie sie der
 * Server nach einer Zahlung eingetragen hat. Die App liest sie, sie schreibt
 * sie nie. Was hier herauskommt, ist eine Stufe je Rolle und daraus eine
 * Antwort auf «darf ich dieses Merkmal benutzen».
 *
 * DIE REGELN, DIE SICH DARAUS ERGEBEN:
 *
 *   - Der kostenlose Kern (FREE_CORE) ist IMMER erlaubt, ohne Stufe und
 *     ohne Server. Kein Pfad in dieser Datei kann ihn sperren — der Prüffall
 *     dazu steht in tests/billing.spec.ts.
 *   - Ein Athlet, den ein zahlender Trainer betreut, bekommt Plus über ihn
 *     (COACH_INCLUDES_ATHLETE_PLUS). Das ist der «Trainer-Zuschuss».
 *   - Ein Trainer mit bezahlter Stufe hat die volle Datentiefe für seine
 *     Athleten — die Trainerstufen trennt die Anzahl, nicht die Tiefe.
 *   - Mehrere Freischaltungen: die höchste zählt. Wer Pro hat und noch ein
 *     altes Plus, ist Pro.
 *
 * Ohne Bezahlweg (billingEnabled() === false) fragt niemand diese Datei —
 * dann ist alles offen, wie vor Etappe 4. Sperren ohne Kaufmöglichkeit
 * nähmen allen etwas weg und gäben niemandem einen Weg zurück.
 */

export interface Entitlement {
  product: EntitlementProduct
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired'
  /** null = unbefristet (Einmalkauf). */
  currentPeriodEnd: string | null
  /** Beginn der laufenden Periode; bei gescheiterter Verlängerung der Tag des Scheiterns. */
  currentPeriodStart?: string | null
}

/**
 * VORSCHLAG, ausgeschaltet: so viele Tage trägt eine Stufe nach gescheiterter
 * Zahlung weiter. Eingeschaltet wird beim Bau (`lib/billing.ts`); die
 * serverseitigen Schranken kennen diese Frist nicht.
 */
export const PAYMENT_GRACE_DAYS = 7

/** Ende der Frist, oder null: keine Frist, kein Beginn bekannt. */
export function paymentGraceEnd(e: Entitlement, graceDays: number): Date | null {
  const start = e.currentPeriodStart ? Date.parse(e.currentPeriodStart) : Number.NaN
  return e.status === 'past_due' && graceDays > 0 && Number.isFinite(start) ? new Date(start + graceDays * 86_400_000) : null
}

/**
 * Wie lange ein Abo nach seinem Laufzeitende auf diesem Gerät weiter trägt,
 * wenn das Gerät den Server SEIT DIESEM ENDE NICHT MEHR GEFRAGT HAT.
 *
 * Der Normalfall am Laufzeitende ist die Verlängerung — nur weiss das Gerät
 * davon erst beim nächsten Abgleich. Ohne diese Frist sperrte die App am
 * Verlängerungstag jedes Gerät, das gerade in einer Halle ohne Empfang liegt:
 * genau das, was «ein Funkloch ist keine Kündigung» (lib/billing.ts) und
 * Regel 8 (nie mitten am Testtag sperren) ausschliessen. Hat das Gerät NACH
 * dem Laufzeitende mit dem Server gesprochen, gilt dessen Stand ohne Frist.
 *
 * Die Länge ist eine Betreiberentscheidung (docs/r11/monetarisierung.md); die
 * serverseitigen Schranken (Reports, Umformulierung) prüfen ohnehin die
 * Tabelle, nicht das Gerät.
 */
export const OFFLINE_GRACE_DAYS = 7

/**
 * Welche Produkte gerade tragen: aktiv oder in Probe, und nicht abgelaufen.
 *
 * `checkedAt` ist der Zeitpunkt, zu dem das Gerät die Freischaltungen zuletzt
 * vom Server gelesen hat. Liegt er VOR dem Laufzeitende, ist das Ende nicht
 * bestätigt, und die Frist {@link OFFLINE_GRACE_DAYS} gilt. Ohne `checkedAt`
 * (Prüffälle, Altstand) gibt es keine Frist.
 */
export function activeProducts(entitlements: readonly Entitlement[], now: Date = new Date(), checkedAt: string | null = null, graceDays = 0): Set<EntitlementProduct> {
  const out = new Set<EntitlementProduct>()
  const checked = checkedAt ? Date.parse(checkedAt) : Number.NaN
  for (const e of entitlements) {
    if (now.getTime() < (paymentGraceEnd(e, graceDays)?.getTime() ?? 0)) out.add(e.product)
    if (e.status !== 'active' && e.status !== 'trialing') continue
    if (e.currentPeriodEnd) {
      const end = Date.parse(e.currentPeriodEnd)
      if (end <= now.getTime()) {
        const unconfirmed = Number.isFinite(checked) && checked < end
        if (!unconfirmed || now.getTime() >= end + OFFLINE_GRACE_DAYS * 86_400_000) continue
      }
    }
    out.add(e.product)
  }
  return out
}

/**
 * Darf das Gerät «kostenlos» sagen? Nur, wenn es den Tarif je gelesen hat und
 * beim letzten Lesen nichts Bezahltes mehr lief. Sonst hiesse ein langer
 * Aufenthalt ohne Netz für Zahlende «kostenlos».
 */
export function freeConfirmed(entitlements: readonly Entitlement[], checkedAt: string | null): boolean {
  const read = checkedAt ? Date.parse(checkedAt) : Number.NaN
  if (!Number.isFinite(read)) return false
  return !entitlements.some((e) => (e.status === 'active' || e.status === 'trialing' || e.status === 'past_due') && (!e.currentPeriodEnd || Date.parse(e.currentPeriodEnd) > read))
}

/**
 * Ob der Bezahlweg auf diesem Gerät scharf ist.
 *
 * Der Bau entscheidet (`VITE_BILLING=on`). Der Schalter im Gerätespeicher
 * (`kydon.billing.mode`) darf die Schranken nur EINschalten — für Prüffälle
 * und um sie vor dem Start anzusehen. Ausschalten darf er sie nicht: sonst
 * nähme ein einziger Eintrag in den Entwicklerwerkzeugen jede Schranke einer
 * Auslieferung mit Bezahlweg dauerhaft weg, und kein Abgleich setzte ihn je
 * zurück.
 */
export function billingModeFrom(stored: string | null, buildOn: boolean): boolean {
  if (buildOn) return true
  return stored === 'on'
}

/** Rangfolge der Athletenstufen — die höchste vorhandene zählt. */
const ATHLETE_RANK: AthletePlanId[] = ['free', 'plus', 'termin', 'pro', 'elite']

export function athletePlanOf(products: ReadonlySet<EntitlementProduct>, coachGrant = false): AthletePlanId {
  let best: AthletePlanId = coachGrant ? 'plus' : 'free'
  for (const plan of ATHLETE_PLANS) {
    if (plan.product && products.has(plan.product) && ATHLETE_RANK.indexOf(plan.id) > ATHLETE_RANK.indexOf(best)) best = plan.id
  }
  return best
}

/**
 * Die Trainerstufe aus den eigenen Freischaltungen — oder aus dem Team.
 *
 * Wer als Trainer in einem Team arbeitet, hat selbst keine Freischaltung:
 * die gehört dem Inhaber, der zahlt. Die Stufe des Teams kommt vom Server
 * (`my_team_context`), und die höhere von beiden zählt.
 */
export function coachTierOf(products: ReadonlySet<EntitlementProduct>, teamTier: CoachTierId | null = null): CoachTierId {
  let best: CoachTierId = teamTier ?? 'coach_free'
  for (const tier of COACH_TIERS) {
    if (tier.product && products.has(tier.product) && COACH_RANK.indexOf(tier.id) > COACH_RANK.indexOf(best)) best = tier.id
  }
  return best
}

export interface Access {
  role: 'athlete' | 'coach'
  /** Die höchste Athletenstufe — für die Anzeige. */
  athletePlan: AthletePlanId
  /**
   * Alle Athletenstufen, die gerade tragen (auch die höchste). Merkmale gelten,
   * wenn IRGENDEINE davon sie enthält: Termin hat Zielwerte und Report, die Pro
   * nicht hat — wer beides hat, darf beides nutzen.
   */
  athleteOwned: AthletePlanId[]
  coachTier: CoachTierId
}

/** Alle Athletenstufen, die aus den aktiven Produkten (und dem Zuschuss) folgen. */
export function athletePlansOwned(products: ReadonlySet<EntitlementProduct>, coachGrant = false): AthletePlanId[] {
  const out: AthletePlanId[] = coachGrant ? ['plus'] : []
  for (const plan of ATHLETE_PLANS) {
    if (plan.product && products.has(plan.product) && !out.includes(plan.id)) out.push(plan.id)
  }
  return out
}

export function accessFor(
  role: Access['role'],
  entitlements: readonly Entitlement[],
  coachGrant = false,
  now: Date = new Date(),
  teamTier: CoachTierId | null = null,
  checkedAt: string | null = null,
  graceDays = 0,
): Access {
  const products = activeProducts(entitlements, now, checkedAt, graceDays)
  return {
    role,
    athletePlan: athletePlanOf(products, coachGrant),
    athleteOwned: athletePlansOwned(products, coachGrant),
    coachTier: coachTierOf(products, teamTier),
  }
}

/**
 * Der Trainer-Zuschuss nach einem Abruf vom Server.
 *
 * Antwortet der Server nicht sauber (Fehler, kein Wert), bleibt der bisherige
 * Stand — sonst verlöre ein Athlet Plus durch einen Funkaussetzer. Nur eine
 * eindeutige Antwort ändert den Zuschuss.
 */
export function coachGrantAfterRead(previous: boolean, result: { data: unknown; error: unknown }): boolean {
  if (result.error) return previous
  return result.data === true
}

/**
 * Was ein zahlender Trainer für seine Athleten mitbringt: die volle
 * Datentiefe — aber NICHT die Gesundheitsschicht. Die ist an eine eigene
 * Einwilligung des Athleten gebunden und an sein Alter; ein Trainerabo kann
 * sie nicht mitkaufen (docs/rechtspruefung-art9-mdr.md §4).
 */
const FULL_DEPTH: readonly PlanFeature[] = athletePlan('pro').features

export function canUse(feature: PlanFeature, access: Access): boolean {
  if (FREE_CORE.includes(feature)) return true
  if (access.role === 'coach') {
    const tier = coachTier(access.coachTier)
    if (tier.features.includes(feature)) return true
    return tier.yearlyEur != null && FULL_DEPTH.includes(feature)
  }
  const owned = access.athleteOwned.length ? access.athleteOwned : [access.athletePlan]
  return owned.some((id) => athletePlan(id).features.includes(feature))
}

/**
 * Die kleinste Stufe, die ein Merkmal enthält — für den Hinweis an der
 * Schranke: «Das ist Teil von Plus», nicht «gesperrt».
 */
export function smallestPlanWith(feature: PlanFeature, role: Access['role']): AthletePlanId | CoachTierId | null {
  if (role === 'coach') {
    for (const id of COACH_RANK) {
      const tier = coachTier(id)
      if (tier.features.includes(feature) || (tier.yearlyEur != null && FULL_DEPTH.includes(feature))) return id
    }
    return null
  }
  for (const id of ATHLETE_RANK) if (athletePlan(id).features.includes(feature)) return id
  return null
}
