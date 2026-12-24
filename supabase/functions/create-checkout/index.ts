/**
 * Eine Kasse bei Stripe anlegen.
 *
 * WER KAUFT, kommt AUSSCHLIESSLICH aus dem geprüften Token — nie aus dem
 * Anfragekörper. Der Körper sagt nur, WAS: `{ plan, interval }`. Die
 * Preis-Kennung dazu liegt in der Umgebung (STRIPE_PRICE_...), nicht im
 * Aufruf: ein Browser, der beliebige Preis-Kennungen schicken dürfte, dürfte
 * auch die falsche schicken.
 *
 * Kartendaten sieht diese Funktion nie. Sie bekommt von Stripe eine Adresse
 * und gibt sie an den Browser weiter; eingegeben wird auf Stripes Seite.
 *
 * Die Freischaltung schreibt NICHT diese Funktion, sondern der Webhook —
 * erst, wenn Stripe die Zahlung bestätigt hat. Eine Kasse anzulegen ist
 * noch kein Kauf.
 */

// @ts-expect-error — Deno-Modulauflösung; diese Datei läuft nicht im Browser-Bau.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { allowedOrigins, APP_MARK, boughtOnce, checkoutConflict, corsFor, customerFields, customerFor, founderCouponFields, isMissing, listFor, liveSubscriptions, newestSession, planFamily, priceEnvName, productOf, RUNNING_STATUSES, stripeGet, stripePost, type StripeObject } from '../_shared/stripe.ts'

// @ts-expect-error — Deno steht nur zur Laufzeit der Edge Function bereit.
const env = (key: string): string => Deno.env.get(key) ?? ''

const ORIGINS = allowedOrigins(env('APP_ORIGIN'))
const json = (req: Request, body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsFor(req, ORIGINS), 'Content-Type': 'application/json' } })

// @ts-expect-error — Deno-Laufzeit.
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsFor(req, ORIGINS) })
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return json(req, { error: 'unauthorized' }, 401)

  const url = env('SUPABASE_URL')
  const secretKey = env('STRIPE_SECRET_KEY')
  if (!url || !secretKey) {
    console.error('create-checkout: Umgebung unvollständig')
    return json(req, { error: 'server_misconfigured' }, 500)
  }

  const asCaller = createClient(url, env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: userData, error: userError } = await asCaller.auth.getUser()
  const userId: string | undefined = userData?.user?.id
  const email: string | undefined = userData?.user?.email
  if (userError || !userId) return json(req, { error: 'unauthorized' }, 401)

  let body: { plan?: unknown; interval?: unknown } = {}
  try {
    // Auch `null` und Zahlen sind gültiges JSON; gelesen wird nur ein Objekt.
    body = Object(await req.json())
  } catch {
    return json(req, { error: 'bad_request' }, 400)
  }
  const choice = productOf(body.plan, body.interval)
  if (!choice) return json(req, { error: 'bad_request' }, 400)

  // Kein zweites Abo (M-06). Gelesen mit dem Token des Aufrufers — RLS
  // zeigt nur die eigenen Zeilen. Dieselbe Stufe läuft schon: 409
  // already_owned (Doppelklick, zweites Gerät). Ein Abo derselben Familie
  // läuft schon: 409 use_change_plan — der Weg ist change-plan, anteilig
  // statt doppelt. Kann der Bestand nicht gelesen werden, keine Kasse: ein
  // Doppelabo ist teurer als ein zweiter Versuch.
  const { data: owned, error: ownedError } = await asCaller
    .from('entitlements')
    .select('product, status, stripe_subscription_id')
    .eq('user_id', userId)
    .in('status', [...RUNNING_STATUSES])
  if (ownedError) {
    console.error('create-checkout: Bestand', ownedError.message)
    return json(req, { error: 'read_failed' }, 500)
  }
  const conflict = checkoutConflict(owned ?? [], choice)
  if (conflict) return json(req, { error: conflict }, 409)

  // Bekannter Stripe-Kunde aus einem früheren Kauf, auch einem beendeten
  // (M-13). Schlägt das Lesen fehl, zahlt ein neuer Kunde — wie bisher, kein
  // Grund, den Kauf abzulehnen.
  const { data: customers } = await asCaller
    .from('entitlements')
    .select('stripe_customer_id')
    .eq('user_id', userId)
    .not('stripe_customer_id', 'is', null)
    .order('granted_at', { ascending: false })
    .limit(5)

  const price = env(priceEnvName(choice.product, choice.interval))
  // Ein Produkt ohne hinterlegten Preis ist nicht kaufbar — 404, nicht 500:
  // der Server ist nicht kaputt, das Angebot gibt es (noch) nicht.
  if (!price) return json(req, { error: 'unavailable' }, 404)

  // Die Rücksprungadresse ist die Herkunft des Aufrufs, wenn sie erlaubt ist
  // — sonst die Hauptadresse. Nie eine Adresse aus dem Anfragekörper.
  const origin = req.headers.get('Origin') ?? ''
  const back = ORIGINS.has(origin) ? origin : 'https://kydon.app'

  // Ein Kunde je Konto (ZK-1): sonst sähe weder diese Funktion noch das Portal ein zweites Abo. Lässt sich
  // beim Anbieter nicht lesen, gibt es keine Kasse.
  const account = await customerFor(userId, email, (customers ?? []).map((r: { stripe_customer_id?: unknown }) => r.stripe_customer_id), secretKey)
  if (!account) return json(req, { error: 'checkout_failed' }, 502)
  const family = choice.interval === 'once' ? null : planFamily(choice.product)
  // Bezahlt, aber noch nicht eingetragen: der Anbieter weiss es vor der Datenbank.
  const running = async (): Promise<'already_owned' | 'use_change_plan' | 'checkout_failed' | { portal: string } | null> => {
    if (!family) {
      const bought = await boughtOnce(account.all, userId, choice.product, secretKey)
      return bought === null ? 'checkout_failed' : bought ? 'already_owned' : null
    }
    const subs = await listFor('subscriptions?status=all', account.all, secretKey)
    if (!subs) return 'checkout_failed'
    const live = liveSubscriptions(subs, userId, family, env)
    if (live.length === 0) return null
    // Unbezahlt oder pausiert: kein Zugang, und change-plan findet nichts zu wechseln. Eine zweite Kasse buchte bei
    // Nachzahlung doppelt — der Weg ist das Kundenportal beim Anbieter (zahlen oder kündigen).
    const stuck = live.filter((s) => s.status === 'unpaid' || s.status === 'paused')
    if (stuck.length === live.length) {
      const portal = await stripePost('billing_portal/sessions', secretKey, { customer: String((stuck[0] as { customer?: unknown }).customer), return_url: `${back}/profil` })
      return portal.ok && typeof portal.body.url === 'string' ? { portal: portal.body.url } : 'checkout_failed'
    }
    return live.some((s) => s.metadata?.product === choice.product) ? 'already_owned' : 'use_change_plan'
  }
  const before = await running()
  if (before) return typeof before === 'object' ? json(req, { url: before.portal }, 200) : json(req, { error: before }, before === 'checkout_failed' ? 502 : 409)

  const fields: Record<string, string> = {
    mode: choice.interval === 'once' ? 'payment' : 'subscription',
    'line_items[0][price]': price,
    'line_items[0][quantity]': '1',
    client_reference_id: userId,
    success_url: `${back}/preise?checkout=success`,
    cancel_url: `${back}/preise?checkout=cancel`,
    'metadata[user_id]': userId,
    'metadata[product]': choice.product,
    'metadata[interval]': choice.interval,
    // Woran der Webhook erkennt, dass etwas von uns ist (isOurs).
    'metadata[app]': APP_MARK,
    // Rechnungen brauchen eine Adresse; Stripe fragt sie an der Kasse ab.
    billing_address_collection: 'required',
    'automatic_tax[enabled]': env('STRIPE_AUTOMATIC_TAX') === 'on' ? 'true' : 'false',
    locale: 'auto',
  }
  Object.assign(fields, customerFields(account.all, email))
  if (choice.interval !== 'once') {
    fields['subscription_data[metadata][user_id]'] = userId
    fields['subscription_data[metadata][product]'] = choice.product
    fields['subscription_data[metadata][app]'] = APP_MARK
  }

  // Der Gründerpreis: ein Gutschein bei Stripe, nur für Trainerstufen. Wie oft
  // er noch gilt, weiss Stripe (max_redemptions), nicht diese Funktion. Ist
  // er aufgebraucht, lehnt Stripe die Kasse ab — dann ein zweiter Versuch
  // ohne ihn, statt dem Trainer eine Fehlermeldung für ein abgelaufenes
  // Angebot zu zeigen.
  const withFounder = founderCouponFields(fields, choice.product, env('STRIPE_COUPON_FOUNDER'))

  let res = await stripePost('checkout/sessions', secretKey, withFounder ?? fields)
  if (withFounder && !res.ok) res = await stripePost('checkout/sessions', secretKey, fields)
  // Den bekannten Kunden gibt es beim Anbieter nicht mehr: einen anderen nehmen oder neu anlegen, sonst scheiterte
  // jeder weitere Kauf.
  if (!res.ok && fields.customer && isMissing(res)) {
    const dead = fields.customer
    const check = await stripeGet(`customers/${encodeURIComponent(dead)}`, secretKey)
    if (check.body.deleted === true || isMissing(check)) {
      const again = await customerFor(userId, email, [], secretKey, dead)
      if (again) {
        account.all = again.all.filter((c) => c !== dead)
        if (account.all.length > 0) {
          fields.customer = account.all[0]
          res = await stripePost('checkout/sessions', secretKey, fields)
        }
      }
    }
  }
  if (!res.ok || typeof res.body.url !== 'string') {
    console.error('create-checkout: Stripe', res.status, (res.body as { error?: { message?: string } }).error?.message ?? '')
    return json(req, { error: 'checkout_failed' }, 502)
  }
  // Je Familie (beim Einmalkauf je Stufe) bleibt genau EINE Kasse offen. Erst anlegen, dann aufräumen: so sehen
  // zwei gleichzeitige Aufrufe einander, und beide kommen zum selben Ergebnis.
  const own = String(res.body.id)
  const expire = (id: string) => stripePost(`checkout/sessions/${encodeURIComponent(id)}/expire`, secretKey, {})
  const giveUp = async (error: string, status: number) => {
    await expire(own)
    return json(req, { error }, status)
  }
  const open = await listFor('checkout/sessions?status=open', account.all, secretKey)
  if (!open) return giveUp('checkout_failed', 502)
  const sameKind = (list: StripeObject[]) => list.filter((s) => s.metadata?.user_id === userId && (family ? planFamily(s.metadata?.product) === family : s.metadata?.product === choice.product))
  const same = sameKind(open)
  if (newestSession(same) && newestSession(same)!.id !== own) return giveUp('checkout_failed', 409)
  let stuck = false
  for (const s of same) if (s.id !== own && !(await expire(s.id)).ok) stuck = true
  // Liess sich eine nicht schliessen (500, 429, Zeitüberschreitung) und ist sie noch offen, gibt es keine neue.
  if (stuck) {
    const still = await listFor('checkout/sessions?status=open', account.all, secretKey)
    if (!still || sameKind(still).some((s) => s.id !== own)) return giveUp('checkout_failed', 409)
  }
  // Eine Kasse, die nicht mehr offen ist, ist vielleicht eben bezahlt worden.
  const after = await running()
  if (typeof after === 'object' && after) {
    await expire(own)
    return json(req, { url: after.portal }, 200)
  }
  if (after) return giveUp(after, after === 'checkout_failed' ? 502 : 409)
  return json(req, { url: res.body.url }, 200)
})
