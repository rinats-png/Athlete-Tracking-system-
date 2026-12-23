import type { AppLocale } from '@/i18n/locales'
import { type AthletePlan, type PlanFeature, FREE_CORE, type AthletePlanId, type CoachTierId, type EntitlementProduct, ATHLETE_PLANS, COACH_TIERS, type CoachTier, type InstitutionProfile, type EnquiryDraft } from './pricing'

/** Teil von `pricing.ts`, den der Start nicht braucht. Hier direkt einbinden. */

/**
 * Der Name sagt, WAS gemessen wird, nicht was dabei herauskommt.
 *
 * «Prüfungsvorbereitung» hiesse, ein Ergebnis in Aussicht zu stellen — und die
 * App trifft weder eine Trainings- noch eine Eignungsaussage (§81, §82). Ein
 * Termin ist ein Datum, auf das man misst. Mehr behauptet der Pass nicht, und
 * die Zielwerte erscheinen als amtliche Anforderung mit Quelle, nie als
 * Prognose über das Bestehen.
 */
export const TERMIN_NAMES_NO_OUTCOME = true

/**
 * Was eine Stufe gegenüber der kostenlosen zusätzlich bringt.
 *
 * Die Preisseite zeigt genau das — nicht die Gesamtliste. Eine Tabelle, in der
 * neben «Plus» sechs Häkchen stehen, die der kostenlose Teil auch hat, sieht
 * nach mehr aus und sagt weniger.
 */
export function extraFeatures(plan: AthletePlan): PlanFeature[] {
  return plan.features.filter((feature) => !FREE_CORE.includes(feature))
}

/** Was ein Jahr monatliche Zahlung kostet — der Vergleich gehört sichtbar hin. */
export function yearlyCostOfMonthly(plan: AthletePlan): number | null {
  return plan.monthlyEur == null ? null : plan.monthlyEur * 12
}

/**
 * Der Gründerpreis: dreissig Prozent auf das erste Jahr, für die ersten
 * hundert Trainer.
 *
 * Die Zahl der Einlösungen zählt NICHT diese App, sondern Stripe (der
 * Gutschein trägt `max_redemptions`). Deshalb erscheint der Hinweis nur, wenn
 * der Bau ihn ausdrücklich einschaltet (VITE_FOUNDER_OFFER=on) — ein Angebot
 * zu nennen, das an der Kasse nicht mehr gilt, wäre eine Täuschung.
 */
export const FOUNDER_OFFER = { percentOff: 30, firstCoaches: 100 } as const

/**
 * Ob der Hinweis auf den Gründerpreis erscheint.
 *
 * Beides muss an sein: der Schalter des Baus UND der Bezahlweg. Bis R12 hing
 * der Hinweis nur am Schalter — mit `VITE_FOUNDER_OFFER=on` und ausgeschaltetem
 * Bezahlweg stand ein Rabatt direkt unter «Noch kann nichts gekauft werden».
 * Ein Angebot, das man nicht einlösen kann, ist keins (R12.1a, Z04).
 */
export function founderOfferVisible(flag: string | undefined, billingEnabled: boolean): boolean {
  return flag === 'on' && billingEnabled
}

/** Das Produkt zu einer Stufe — null, wenn sie nichts kostet. */
export function productOfPlan(id: AthletePlanId | CoachTierId): EntitlementProduct | null {
  return ATHLETE_PLANS.find((p) => p.id === id)?.product ?? COACH_TIERS.find((c) => c.id === id)?.product ?? null
}

/** Preis je gemessenem Athleten und Jahr. Null bei der kostenlosen Stufe. */
export function perAthleteYearEur(tier: CoachTier): number | null {
  return tier.yearlyEur == null ? null : tier.yearlyEur / tier.athletesPerYear
}

/** Was zwölf Monatszahlungen kosten — der Aufpreis gehört sichtbar hin. */
export function yearlyCostOfMonthlyCoach(tier: CoachTier): number | null {
  return tier.monthlyEur == null ? null : tier.monthlyEur * 12
}

/**
 * Die kleinste Stufe, die diese Zahl gemessener Athleten trägt.
 *
 * `null` heisst: mehr, als die Stufen abdecken. Dann führt der Weg zur
 * Anfrage, nicht zu einem hochgerechneten Preis, den niemand zugesagt hat.
 */
export function coachTierFor(athletesMeasured: number): CoachTier | null {
  return COACH_TIERS.find((tier) => athletesMeasured <= tier.athletesPerYear) ?? null
}

/** Ein Jahr in Tagen — der Zeitraum, über den gezählt wird. */
export const BILLING_WINDOW_DAYS = 365

/**
 * Wie viele Athleten im zurückliegenden Jahr gemessen wurden.
 *
 * Bewusst auf die kleinste denkbare Form der Eingabe geschnitten — eine Liste
 * von Athleten mit Zeitpunkten. So hängt die Preislogik nicht am
 * Bestandsschema, und ein Prüffall braucht keine halbe App, um sie zu
 * belegen.
 *
 * Gezählt werden ATHLETEN, nicht Messungen: Wer zehnmal gemessen wurde, zählt
 * einmal. Das ist der Unterschied zwischen «wie viele Menschen betreust du»
 * und «wie fleissig bist du», und nur die erste Frage darf den Preis
 * bestimmen — sonst bestraft die Rechnung gründliches Messen.
 */
export function athletesMeasuredInWindow(
  athletes: readonly { results: readonly { performedAt: string }[] }[],
  asOf: Date = new Date(),
  windowDays: number = BILLING_WINDOW_DAYS,
): number {
  const from = asOf.getTime() - windowDays * 86_400_000
  return athletes.filter((athlete) =>
    athlete.results.some((result) => {
      const at = Date.parse(result.performedAt)
      return Number.isFinite(at) && at >= from && at <= asOf.getTime()
    }),
  ).length
}

/**
 * Athleten in der Betreuung eines zahlenden Trainers brauchen kein eigenes
 * Plus: Sie bekommen es über ihn. Sonst zahlte dieselbe Person zweimal — und
 * für den Trainer ist es das stärkste Argument, das er seinen Klienten machen
 * kann.
 */
export const COACH_INCLUDES_ATHLETE_PLUS = true

export const INSTITUTION_PROFILES: InstitutionProfile[] = [
  {
    track: 'nonprofit',
    name: { de: 'Verein und Verband', en: 'Club and federation' },
    criteria: [
      {
        de: 'Eingetragener Verein oder Verband, als gemeinnützig anerkannt.',
        en: 'Registered club or federation, recognised as non-profit.',
      },
      {
        de: 'Die Betreuung liegt überwiegend bei ehrenamtlichen oder nebenberuflichen Trainern.',
        en: 'Coaching is mostly done by volunteer or part-time coaches.',
      },
      {
        de: 'Die Diagnostik wird nicht als eigene Leistung verkauft — sie gehört zum Training.',
        en: 'Diagnostics is not sold as a service of its own — it belongs to training.',
      },
    ],
  },
  {
    track: 'commercial',
    name: { de: 'Gewerbliche Nutzung', en: 'Commercial use' },
    criteria: [
      {
        de: 'Studio, Leistungszentrum, Praxis oder Agentur mit hauptamtlichem Personal.',
        en: 'Studio, performance centre, practice or agency with full-time staff.',
      },
      {
        de: 'Leistungsdiagnostik wird Kunden gegen Entgelt angeboten.',
        en: 'Performance diagnostics is offered to clients for a fee.',
      },
      {
        de: 'Der Report geht mit eigenem Logo an zahlende Kunden.',
        en: 'The report goes to paying clients under your own branding.',
      },
    ],
  },
]

export const ENQUIRY_EMAIL = 'preise@kydon.app'

/**
 * Aus den Angaben einen Text bauen, den der Anfragende selbst verschickt.
 *
 * Kein Versand aus der App heraus: Der Text wird kopiert oder in die eigene
 * Mail eingefügt — damit sieht der Absender vorher, was er über sich
 * preisgibt.
 */
export function buildEnquiryText(draft: EnquiryDraft, locale: AppLocale): string {
  const profile = INSTITUTION_PROFILES.find((p) => p.track === draft.track)!
  const lines =
    locale === 'de'
      ? [
          'Preisanfrage KYDON',
          '',
          `Art der Nutzung: ${profile.name.de}`,
          `Organisation: ${draft.organisation || '—'}`,
          `Gemessene Athleten im Jahr: ${draft.athletes ?? '—'}`,
          `Trainer: ${draft.coaches ?? '—'}`,
          '',
          draft.note || '',
        ]
      : [
          'KYDON pricing enquiry',
          '',
          `Type of use: ${profile.name.en}`,
          `Organisation: ${draft.organisation || '—'}`,
          `Athletes measured per year: ${draft.athletes ?? '—'}`,
          `Coaches: ${draft.coaches ?? '—'}`,
          '',
          draft.note || '',
        ]
  return lines.join('\n').trim()
}
