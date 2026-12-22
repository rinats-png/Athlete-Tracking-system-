import { expect, test } from '@playwright/test'
import { ATHLETE_PLANS, COACH_TIERS, FREE_CORE, athletePlan } from '../src/data/pricing'
import { accessFor, canUse, type Entitlement } from '../src/domain/entitlement'
import { checkoutConflict } from '../supabase/functions/_shared/stripe'
import { PHRASE_PRODUCTS } from '../supabase/functions/_shared/phrase'

/** Eine bezahlte Trainerstufe enthält Pro für ihren Inhaber (Nachsteuerung Ziffer 5). */

const NOW = new Date('2026-12-22T12:00:00Z')
const ent = (product: Entitlement['product'], status: Entitlement['status'] = 'active', end: string | null = '2027-06-01T00:00:00Z'): Entitlement => ({ product, status, currentPeriodEnd: end })
const own = (e: Entitlement[], team: Parameters<typeof accessFor>[4] = null) => accessFor('athlete', e, false, NOW, team, NOW.toISOString())
const PAID = COACH_TIERS.flatMap((t) => (t.product ? [t.product] : []))

test.describe('Trainerstufe trägt das eigene Profil', () => {
  test('jede bezahlte Stufe gibt im Athletenbereich genau Pro', () => {
    expect(PAID).toHaveLength(4)
    for (const product of PAID) {
      const access = own([ent(product)])
      expect(access.athletePlan, product).toBe('pro')
      expect(access.proViaCoachPlan).toBe(true)
      for (const f of athletePlan('pro').features) expect(canUse(f, access), `${product} ${f}`).toBe(true)
      for (const f of athletePlan('elite').features.filter((f) => !athletePlan('pro').features.includes(f))) expect(canUse(f, access), `${product} ${f}`).toBe(false)
    }
  })

  test('Coach Free, abgelaufen, gekündigt oder überfällig: kein Pro', () => {
    const cases: Entitlement[][] = [[], [ent('coach_pro', 'canceled')], [ent('coach_pro', 'expired')], [ent('coach_pro', 'past_due')], [ent('coach_pro', 'active', '2026-12-01T00:00:00Z')]]
    for (const e of cases) {
      expect(own(e).athletePlan).toBe('free')
      expect(own(e).proViaCoachPlan).toBe(false)
      for (const f of FREE_CORE) expect(canUse(f, own(e))).toBe(true)
    }
  })

  test('Teammitglieder erhalten über die Stufe des Inhabers nichts für sich', () => {
    const member = own([], 'coach_club')
    expect(member.athletePlan).toBe('free')
    expect(member.proViaCoachPlan).toBe(false)
  })

  test('Elite und Termin bleiben daneben erhalten', () => {
    expect(own([ent('coach_start'), ent('athlete_elite')]).athletePlan).toBe('elite')
    expect(canUse('targetStandards', own([ent('coach_start'), ent('athlete_termin')]))).toBe(true)
  })

  test('die Serverschranke der Texte folgt derselben Regel', () => {
    for (const product of PAID) expect(PHRASE_PRODUCTS).toContain(product)
    expect(PHRASE_PRODUCTS).not.toContain('athlete_plus')
  })

  test('die Kasse verkauft Plus und Pro nicht neben einer laufenden Trainerstufe', () => {
    const coach = { product: 'coach_start', status: 'active', stripe_subscription_id: 'sub_1', current_period_end: '2027-06-01T00:00:00Z' }
    const at = NOW.getTime()
    expect(checkoutConflict([coach], { product: 'athlete_plus', interval: 'yearly' }, at)).toBe('already_owned')
    expect(checkoutConflict([coach], { product: 'athlete_pro', interval: 'monthly' }, at)).toBe('already_owned')
    expect(checkoutConflict([coach], { product: 'athlete_elite', interval: 'yearly' }, at)).toBeNull()
    // Trägt die Stufe nicht, ist der Kauf kein doppelter.
    expect(checkoutConflict([{ ...coach, status: 'past_due' }], { product: 'athlete_pro', interval: 'yearly' }, at)).toBeNull()
    expect(checkoutConflict([{ ...coach, current_period_end: '2026-12-01T00:00:00Z' }], { product: 'athlete_pro', interval: 'yearly' }, at)).toBeNull()
  })

  test('Preise und Produkte sind unverändert', () => {
    expect(ATHLETE_PLANS.map((p) => [p.id, p.yearlyEur, p.monthlyEur, p.onceEur])).toEqual([
      ['free', null, null, null],
      ['plus', 49, athletePlan('plus').monthlyEur, null],
      ['pro', 99, athletePlan('pro').monthlyEur, null],
      ['elite', 199, 19.9, null],
      ['termin', null, null, 69],
    ])
    expect(COACH_TIERS.map((t) => t.yearlyEur)).toEqual([null, 149, 349, 649, 999])
  })
})
