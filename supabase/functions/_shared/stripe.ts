/**
 * Das Wenige, das die Edge Functions von Stripe brauchen — ohne SDK.
 *
 * Kein SDK, weil die drei Aufrufe (Kasse anlegen, Portal anlegen, Signatur
 * prüfen) je ein HTTP-Aufruf oder ein HMAC sind. Ein SDK brächte Tausende
 * Zeilen für drei Zeilen Nutzen — und jede davon läuft mit dem geheimen
 * Schlüssel. Diese Datei hat keine Deno-Abhängigkeit, damit ihre reinen
 * Teile (Signatur, Zuordnung) aus den Prüffällen heraus geprüft werden können.
 */

export type Product = 'athlete_plus' | 'athlete_pro' | 'athlete_elite' | 'athlete_termin' | 'coach_start' | 'coach_team' | 'coach_pro' | 'coach_club'
export type Interval = 'yearly' | 'monthly' | 'once'

const PRODUCTS: Product[] = ['athlete_plus', 'athlete_pro', 'athlete_elite', 'athlete_termin', 'coach_start', 'coach_team', 'coach_pro', 'coach_club']

/** Plan-Kennung der App → Produkt. Termin ist ein Einmalkauf, alles andere ein Abo. */
export function productOf(plan: unknown, interval: unknown): { product: Product; interval: Interval } | null {
  const map: Record<string, Product> = { plus: 'athlete_plus', pro: 'athlete_pro', elite: 'athlete_elite', termin: 'athlete_termin', coach_start: 'coach_start', coach_team: 'coach_team', coach_pro: 'coach_pro', coach_club: 'coach_club' }
  if (typeof plan !== 'string' || !Object.hasOwn(map, plan)) return null
  const product = map[plan]
  if (product === 'athlete_termin') return interval === 'once' ? { product, interval: 'once' } : null
  if (interval !== 'yearly' && interval !== 'monthly') return null
  return { product, interval }
}

/** Name der Umgebungsvariablen mit der Stripe-Preis-Kennung. */
export function priceEnvName(product: Product, interval: Interval): string {
  return `STRIPE_PRICE_${product.toUpperCase()}_${interval.toUpperCase()}`
}

export function isProduct(value: unknown): value is Product {
  return typeof value === 'string' && PRODUCTS.includes(value as Product)
}

/** Stripe-Abo-Status → unsere Kennung. Was wir nicht kennen, gilt als abgelaufen. */
export function statusOf(stripeStatus: unknown): 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired' {
  switch (stripeStatus) {
    case 'active':
      return 'active'
    case 'trialing':
      return 'trialing'
    case 'past_due':
      return 'past_due'
    case 'canceled':
      return 'canceled'
    default:
      return 'expired'
  }
}

const enc = new TextEncoder()

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/**
 * Die Signatur eines Webhook-Aufrufs prüfen.
 *
 * Stripe schickt `t=<zeit>,v1=<hmac>`; der HMAC-SHA256 läuft über
 * `<zeit>.<rohen Körper>` mit dem Webhook-Geheimnis. Der Vergleich ist in
 * konstanter Zeit, und ein Zeitstempel älter als fünf Minuten wird
 * abgelehnt — sonst könnte ein einmal mitgelesener Aufruf beliebig oft
 * wiederholt werden.
 */
export async function verifyStripeSignature(rawBody: string, header: string | null, secret: string, now: number = Date.now(), toleranceSeconds = 300): Promise<boolean> {
  if (!header || !secret) return false
  let t = ''
  const v1: string[] = []
  for (const part of header.split(',')) {
    const [k, v] = part.trim().split('=')
    if (k === 't') t = v ?? ''
    if (k === 'v1' && v) v1.push(v)
  }
  if (!/^\d+$/.test(t) || v1.length === 0) return false
  if (Math.abs(now / 1000 - Number(t)) > toleranceSeconds) return false
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${rawBody}`)))
  return v1.some((sig) => timingSafeEqual(sig, expected))
}

/** Zum Erzeugen einer Signatur in Prüffällen — dieselbe Rechnung, andere Richtung. */
export async function signForTest(rawBody: string, secret: string, t: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return `t=${t},v1=${hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${rawBody}`)))}`
}

/** Ein Aufruf gegen die Stripe-API, form-kodiert wie Stripe es will. */
export async function stripePost(path: string, secretKey: string, fields: Record<string, string>, headers: Record<string, string> = {}): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  const body = new URLSearchParams(fields)
  const res = await reach(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    body,
  })
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  return { ok: res.ok, status: res.status, body: json }
}

/** Stripe nicht erreichbar oder zu langsam zählt als Fehlerantwort, nicht als Absturz. */
async function reach(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) })
  } catch {
    return new Response('{}', { status: 503 })
  }
}

/** Ein lesender Aufruf gegen die Stripe-API. */
export async function stripeGet(path: string, secretKey: string): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  const res = await reach(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${secretKey}` } })
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  return { ok: res.ok, status: res.status, body: json }
}

/** Ein Abo bei Stripe sofort beenden (DELETE). */
export async function stripeDelete(path: string, secretKey: string, fields?: Record<string, string>): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  const res = await reach(`https://api.stripe.com/v1/${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${secretKey}`, ...(fields ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    ...(fields ? { body: new URLSearchParams(fields) } : {}),
  })
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  return { ok: res.ok, status: res.status, body: json }
}

// =============================================================================
// Kontolöschung (delete-account)
// =============================================================================

/**
 * Welche Stripe-Abos aus den Freischaltungen vor dem Löschen eines Kontos
 * enden müssen — als Anwärter; ob sie bei Stripe noch leben, sagt Stripe.
 *
 * Die Freischaltungszeile fällt mit dem Konto (Fremdschlüssel auf
 * auth.users, on delete cascade) — das Abo bei Stripe aber nicht. Ohne diesen
 * Schritt buchte Stripe weiter ab, und der Mensch käme nicht einmal mehr ins
 * Kundenportal, um zu kündigen: die Verbindung Konto → Stripe-Kunde stand nur
 * in der gelöschten Zeile. Nur «canceled» ist sicher beendet: «expired» steht
 * auch für unpaid, paused und incomplete, und die können wieder abbuchen.
 * Ein Einmalkauf hat kein Abo.
 */
export function subscriptionsToCancel(rows: readonly { status?: unknown; stripe_subscription_id?: unknown }[]): string[] {
  const out = new Set<string>()
  for (const r of rows) {
    if (r.status === 'canceled') continue
    if (typeof r.stripe_subscription_id === 'string' && r.stripe_subscription_id) out.add(r.stripe_subscription_id)
  }
  return [...out]
}

/** Die Kennzeichnung, die create-checkout an Kasse und Abo schreibt. */
export const APP_MARK = 'kydon'

/**
 * Gehört ein Abo oder eine Kasse nachweislich zu KYDON? Eigene Kennzeichnung
 * oder ein Preis aus unserer Preisliste (STRIPE_PRICE_…). Was das nicht
 * belegt, wird nie beendet: im selben Stripe-Konto kann Fremdes laufen.
 */
export function isOurs(object: Record<string, unknown>, env: (name: string) => string): boolean {
  if ((object.metadata as { app?: unknown } | undefined)?.app === APP_MARK) return true
  const price = (object.items as { data?: { price?: { id?: unknown } }[] } | undefined)?.data?.[0]?.price?.id
  if (typeof price !== 'string' || !price) return false
  return PRODUCTS.some((p) => (['yearly', 'monthly', 'once'] as const).some((i) => env(priceEnvName(p, i)) === price))
}

/** Der Vermerk «dieses Konto wurde hier gelöscht» führt nur den Fingerabdruck der Kennung. */
export async function accountMark(userId: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(userId)))
}

/** Bei Stripe endgültig beendet: bucht nie wieder ab und lässt sich nicht mehr kündigen. */
export function isEnded(stripeStatus: unknown): boolean {
  return stripeStatus === 'canceled' || stripeStatus === 'incomplete_expired'
}

/** «Gibt es bei Stripe nicht» (404, oder 400 bei einem unbekannten Kunden). */
export function isMissing(res: { status: number; body: Record<string, unknown> }): boolean {
  return res.status === 404 || (res.body.error as { code?: unknown } | undefined)?.code === 'resource_missing'
}

// =============================================================================
// Ein Kunde je Konto, eine offene Kasse je Familie, kein zweites Abo (ZK-1)
// =============================================================================

export type StripeObject = { id: string; status?: unknown; created?: unknown; mode?: unknown; metadata?: { user_id?: unknown; product?: unknown; app?: unknown } }

/** Kunden dieses Kontos bei Stripe. Die Suche hinkt wenige Minuten nach; eine Zahl = nicht lesbar, der Status (401: falscher Schlüssel). */
export async function findCustomers(userId: string, secretKey: string): Promise<string[] | number> {
  const query = `metadata['user_id']:'${userId.replace(/[^A-Za-z0-9-]/g, '')}' AND metadata['app']:'${APP_MARK}'`
  const res = await stripeGet(`customers/search?limit=100&query=${encodeURIComponent(query)}`, secretKey)
  return res.ok ? ((res.body.data ?? []) as { id: string }[]).map((c) => c.id) : res.status
}

/**
 * Der feste Kunde eines Kontos: der aus einem früheren Kauf, sonst der schon
 * angelegte, sonst ein neuer. Der Idempotenzschlüssel sorgt dafür, dass zwei
 * gleichzeitige Aufrufe denselben bekommen, solange die Suche ihn noch nicht kennt.
 */
export async function customerFor(userId: string, email: string | undefined, known: readonly unknown[], secretKey: string): Promise<{ all: string[] } | null> {
  const ids = known.filter((c): c is string => typeof c === 'string' && c.startsWith('cus_'))
  const found = await findCustomers(userId, secretKey)
  if (typeof found === 'number') return null
  const all = [...new Set([...ids, ...found.sort()])]
  if (all.length > 0) return { all }
  const res = await stripePost('customers', secretKey, { 'metadata[user_id]': userId, 'metadata[app]': APP_MARK, ...(email ? { email } : {}) }, { 'Idempotency-Key': `kydon-customer-${await accountMark(`${userId} ${email ?? ''}`)}` })
  return res.ok && typeof res.body.id === 'string' ? { all: [res.body.id] } : null
}

/**
 * Kassen dieses Kontos OHNE den Umweg über den Kunden: nicht jede Fassung der Kasse legt einen an, jede schreibt
 * aber die Konto-Kennung. Bezahlte nur aus den letzten vier Tagen — länger stellt Stripe keine Meldung neu zu.
 * null = nicht vollständig lesbar.
 */
export async function sessionsOf(userId: string, status: 'open' | 'complete', secretKey: string): Promise<StripeObject[] | null> {
  const since = status === 'complete' ? `&created[gte]=${Math.floor(Date.now() / 1000) - 4 * 86_400}` : ''
  const out: StripeObject[] = []
  let after = ''
  for (let page = 0; page < 20; page++) {
    const res = await stripeGet(`checkout/sessions?status=${status}&limit=100${since}${after}`, secretKey)
    if (!res.ok) return null
    const data = (res.body.data ?? []) as StripeObject[]
    out.push(...data.filter((s) => s.metadata?.user_id === userId))
    if (res.body.has_more !== true || data.length === 0) return out
    after = `&starting_after=${encodeURIComponent(data[data.length - 1].id)}`
  }
  return null
}

/**
 * Alle Abos dieses Kontos über die Konto-Kennung, gleich welcher Kunde oder welche Zeile: zwei Käufe derselben
 * Stufe teilen sich eine Zeile. Die Suche hinkt etwa eine Minute nach; das Jüngste steht in `sessionsOf`.
 * null = nicht vollständig lesbar.
 */
export async function subscriptionsOf(userId: string, secretKey: string): Promise<(StripeObject & { status?: unknown })[] | null> {
  const query = encodeURIComponent(`metadata['user_id']:'${userId.replace(/[^A-Za-z0-9-]/g, '')}'`)
  const out: (StripeObject & { status?: unknown })[] = []
  let next = ''
  for (let page = 0; page < 20; page++) {
    const res = await stripeGet(`subscriptions/search?limit=100&query=${query}${next}`, secretKey)
    if (!res.ok) return null
    out.push(...((res.body.data ?? []) as (StripeObject & { status?: unknown })[]).filter((s) => s.metadata?.user_id === userId))
    if (res.body.has_more !== true || typeof res.body.next_page !== 'string') return out
    next = `&page=${encodeURIComponent(res.body.next_page)}`
  }
  return null
}

/** Alle Einträge einer Liste bei diesen Kunden (bis 100 je Kunde); null = nicht lesbar. */
export async function listFor(path: 'subscriptions?status=all' | 'checkout/sessions?status=open', customers: readonly string[], secretKey: string): Promise<StripeObject[] | null> {
  const out: StripeObject[] = []
  for (const customer of customers) {
    const res = await stripeGet(`${path}&limit=100&customer=${encodeURIComponent(customer)}`, secretKey)
    if (!res.ok && !isMissing(res)) return null
    out.push(...((res.body.data ?? []) as StripeObject[]))
  }
  return out
}

/** Die laufenden Abos von KYDON für dieses Konto in dieser Familie — auch unbezahlte und pausierte. */
export function liveSubscriptions(subs: readonly StripeObject[], userId: string, family: 'athlete' | 'coach', env: (name: string) => string): StripeObject[] {
  return subs.filter((s) => !isEnded(s.status) && s.metadata?.user_id === userId && planFamily(s.metadata?.product) === family && isOurs(s as unknown as Record<string, unknown>, env))
}

/**
 * Ein Einmalkauf, der bei Stripe schon läuft oder bezahlt ist, aber vielleicht noch nicht eingetragen (Webhook
 * verspätet, Lastschrift über Tage). Gescheitert oder erstattet zählt nicht. null = nicht lesbar.
 */
export async function boughtOnce(customers: readonly string[], userId: string, product: Product, secretKey: string): Promise<boolean | null> {
  for (const customer of customers) {
    const res = await stripeGet(`checkout/sessions?status=complete&limit=100&expand[]=data.payment_intent.latest_charge&customer=${encodeURIComponent(customer)}`, secretKey)
    if (!res.ok && !isMissing(res)) return null
    for (const s of (res.body.data ?? []) as (StripeObject & { payment_intent?: { status?: unknown; latest_charge?: { refunded?: unknown } | null } | null })[]) {
      const intent = s.payment_intent
      if (s.metadata?.user_id !== userId || s.metadata?.product !== product || !intent) continue
      if ((intent.status === 'processing' || intent.status === 'succeeded') && intent.latest_charge?.refunded !== true) return true
    }
  }
  return false
}

/** Von mehreren offenen Kassen gilt die jüngste; bei gleicher Sekunde entscheidet die Kennung. */
export function newestSession(sessions: readonly StripeObject[]): StripeObject | undefined {
  return [...sessions].sort((a, b) => Number(b.created ?? 0) - Number(a.created ?? 0) || b.id.localeCompare(a.id))[0]
}

// =============================================================================
// Stufenwechsel der Trainer (change-plan)
// =============================================================================

/** Die Trainerstufen in ihrer Rangfolge — dieselbe wie COACH_RANK in pricing.ts. */
export const COACH_PRODUCTS: Product[] = ['coach_start', 'coach_team', 'coach_pro', 'coach_club']

export function isCoachProduct(value: unknown): value is Product {
  return typeof value === 'string' && (COACH_PRODUCTS as string[]).includes(value)
}

/**
 * Der Gründerpreis an der Kasse (Z04): ein Gutschein bei Stripe, NUR für
 * Trainerstufen. Gibt die Felder mit Gutschein zurück — oder null, wenn keiner
 * gilt (kein Gutschein hinterlegt, oder eine Athletenstufe).
 *
 * Wie oft und wie lange er gilt, steht im Gutschein selbst (`max_redemptions`,
 * `duration`), nicht hier. Der Text der Preisseite verspricht «das erste Jahr»;
 * bei monatlicher Zahlung trägt das nur ein Gutschein mit
 * `duration=repeating` und `duration_in_months=12` (Einrichtung A4).
 */
export function founderCouponFields(fields: Record<string, string>, product: unknown, coupon: string | undefined | null): Record<string, string> | null {
  if (!coupon || !isCoachProduct(product)) return null
  return { ...fields, 'discounts[0][coupon]': coupon }
}

/** Rang einer Trainerstufe; −1 für alles andere. */
export function coachRank(product: unknown): number {
  return COACH_PRODUCTS.indexOf(product as Product)
}

/** Plätze je Stufe — dieselben wie coach_seats() in der Datenbank. */
export function coachSeats(product: Product | null): number {
  return product === 'coach_club' ? 5 : product === 'coach_pro' ? 3 : product === 'coach_team' ? 2 : 1
}

/**
 * Die Felder einer HOCHSTUFUNG: Preis tauschen, sofort anteilig abrechnen und
 * nur wechseln, wenn die Zahlung durchgeht. `always_invoice` stellt die
 * Differenz für den Rest des Zeitraums sofort in Rechnung;
 * `error_if_incomplete` lässt den ganzen Wechsel scheitern, wenn die Karte
 * ablehnt — eine höhere Stufe ohne Zahlung gibt es nicht.
 */
export function upgradeFields(itemId: string, price: string, product: Product): Record<string, string> {
  return {
    'items[0][id]': itemId,
    'items[0][price]': price,
    proration_behavior: 'always_invoice',
    payment_behavior: 'error_if_incomplete',
    'metadata[product]': product,
  }
}

/** Die Vorschau derselben Hochstufung — ohne sie auszuführen. */
export function previewFields(customer: string, subscription: string, itemId: string, price: string, at: number): Record<string, string> {
  return {
    customer,
    subscription,
    'subscription_details[items][0][id]': itemId,
    'subscription_details[items][0][price]': price,
    'subscription_details[proration_behavior]': 'always_invoice',
    'subscription_details[proration_date]': String(at),
  }
}

/**
 * Die Felder einer HERABSTUFUNG als Abo-Plan: Phase 1 läuft mit dem alten
 * Preis bis zum Ende des bezahlten Zeitraums, Phase 2 beginnt mit dem neuen.
 * Keine Anteilsrechnung (`none`) — Herabstufen erstattet nichts. Danach gibt
 * der Plan das Abo wieder frei (`release`); es läuft normal weiter.
 */
export function downgradePhaseFields(
  currentPrice: string,
  phaseStart: number,
  phaseEnd: number,
  newPrice: string,
  newProduct: Product,
  userId: string,
): Record<string, string> {
  return {
    end_behavior: 'release',
    proration_behavior: 'none',
    'phases[0][items][0][price]': currentPrice,
    'phases[0][items][0][quantity]': '1',
    'phases[0][start_date]': String(phaseStart),
    'phases[0][end_date]': String(phaseEnd),
    'phases[1][items][0][price]': newPrice,
    'phases[1][items][0][quantity]': '1',
    'phases[1][metadata][product]': newProduct,
    'phases[1][metadata][user_id]': userId,
  }
}

// =============================================================================
// Stufenwechsel für Athleten und Trainer (change-plan, create-checkout)
// =============================================================================

/** Die Athletenstufen mit Abo in ihrer Rangfolge. Termin ist ein Einmalkauf und wechselt nicht. */
export const ATHLETE_SUBSCRIPTION_PRODUCTS: Product[] = ['athlete_plus', 'athlete_pro', 'athlete_elite']

/**
 * Zu welcher Familie eine Stufe gehört. Innerhalb einer Familie wird
 * gewechselt, nie ein zweites Abo gekauft; Athlet und Trainer sind zwei
 * Familien (ein Konto darf beides haben). Termin gehört zu keiner: ein
 * Einmalkauf ohne Abo.
 */
export function planFamily(product: unknown): 'athlete' | 'coach' | null {
  if (isCoachProduct(product)) return 'coach'
  return typeof product === 'string' && (ATHLETE_SUBSCRIPTION_PRODUCTS as string[]).includes(product) ? 'athlete' : null
}

/** Rang innerhalb der Familie; −1 für alles andere. */
export function planRank(product: unknown): number {
  const family = planFamily(product)
  if (family === 'coach') return coachRank(product)
  if (family === 'athlete') return ATHLETE_SUBSCRIPTION_PRODUCTS.indexOf(product as Product)
  return -1
}

/** Familie einer Plan-Kennung der App (ohne Intervall) — für change-plan, das das Intervall erst am Abo liest. */
export function planFamilyOfPlan(plan: unknown): 'athlete' | 'coach' | null {
  const choice = productOf(plan, 'yearly')
  return choice ? planFamily(choice.product) : null
}

/** Ein Status, in dem ein Abo noch läuft (auch in Probe und in Zahlungsverzug). */
export const RUNNING_STATUSES = ['active', 'trialing', 'past_due'] as const

export function isRunning(status: unknown): boolean {
  return typeof status === 'string' && (RUNNING_STATUSES as readonly string[]).includes(status)
}

/**
 * Darf diese Kasse angelegt werden? (M-06)
 *
 *   already_owned    Dieselbe Stufe läuft schon — Doppelklick, zweites Gerät,
 *                    zweiter Tab. Ein zweites Abo derselben Stufe gäbe es
 *                    sonst bis zur Kündigung im Portal doppelt bezahlt.
 *   use_change_plan  Ein Abo derselben Familie läuft schon (Plus → Pro,
 *                    Coach Start → Team). Der Weg ist der Wechsel: anteilig
 *                    hoch, zur Verlängerung runter — nie zwei Abos
 *                    nebeneinander.
 *
 * Ein Einmalkauf (Termin) trägt kein Abo und sperrt keinen Abo-Kauf; nur
 * Zeilen mit Abo-Kennung gelten als «laufendes Abo».
 */
export function checkoutConflict(
  owned: readonly { product?: unknown; status?: unknown; stripe_subscription_id?: unknown }[],
  choice: { product: Product; interval: Interval },
): 'already_owned' | 'use_change_plan' | null {
  const running = owned.filter((r) => isRunning(r.status))
  if (running.some((r) => r.product === choice.product)) return 'already_owned'
  if (choice.interval === 'once') return null
  const family = planFamily(choice.product)
  if (!family) return null
  const hasSubscription = running.some((r) => planFamily(r.product) === family && typeof r.stripe_subscription_id === 'string' && r.stripe_subscription_id !== '')
  return hasSubscription ? 'use_change_plan' : null
}

/**
 * Wer an der Kasse zahlt (M-13). Hat der Nutzer schon einen Stripe-Kunden
 * (aus einem früheren Kauf), zahlt derselbe Kunde wieder — sonst legte jede
 * Kasse einen neuen an, und Portal und Rechnungen zeigten nur den jüngsten.
 * `customer` und `customer_email` schliessen sich bei Stripe aus. Mit
 * bestehendem Kunden übernimmt Stripe die an der Kasse erfasste Adresse und
 * den Namen in den Kunden (`customer_update`): ohne gespeicherte Adresse
 * lehnte Stripe sonst die automatische Steuer ab.
 *
 * `known` sind die bekannten Kundenkennungen des Nutzers, neueste zuerst.
 */
export function customerFields(known: readonly unknown[], email: string | undefined): Record<string, string> {
  const customer = known.find((c): c is string => typeof c === 'string' && c.startsWith('cus_'))
  if (customer) return { customer, 'customer_update[address]': 'auto', 'customer_update[name]': 'auto' }
  return email ? { customer_email: email } : {}
}

// =============================================================================
// Webhook (stripe-webhook)
// =============================================================================

export interface WebhookEvent {
  type?: unknown
  data?: { object?: Record<string, unknown> }
}

/**
 * Was ein Webhook-Ereignis bedeutet — ohne es auszuführen.
 *
 *   once          Einmalkauf, bezahlt: Zeile schreiben (unbefristet).
 *   subscription  Irgendetwas an einem Abo: das Abo FRISCH bei Stripe lesen
 *                 und diesen Stand schreiben (M-07). Nie den Stand aus dem
 *                 Ereignis selbst — Stripe garantiert keine Reihenfolge, und
 *                 ein verspätetes älteres Ereignis darf einen neueren Stand
 *                 nicht überschreiben (ein spätes `completed` würde ein
 *                 gekündigtes Abo sonst wieder auf «aktiv» setzen).
 *   ignore        Bestätigen, nichts schreiben.
 *
 * Verzögerte Zahlarten (SEPA …): Beim Einmalkauf kommt `completed` mit
 * `payment_status = unpaid` — noch nichts freischalten; die Freischaltung
 * kommt mit `async_payment_succeeded`. `async_payment_failed` schaltet nie
 * frei. Im Abo-Modus entscheidet der Status des Abos, nicht die Kasse.
 */
export type WebhookPlan =
  | { kind: 'ignore'; reason: string }
  | { kind: 'once'; userId: string; product: Product; customer: string | null; interval: Interval | null }
  | { kind: 'subscription'; subscriptionId: string; userId: string | null; product: Product | null; customer: string | null; deleted: boolean }

const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const idOf = (v: unknown): string | null => strOrNull(v) ?? strOrNull((v as { id?: unknown } | null)?.id)

export function planWebhook(event: WebhookEvent): WebhookPlan {
  const type = typeof event.type === 'string' ? event.type : ''
  const obj = event.data?.object ?? {}
  const meta = (obj.metadata ?? {}) as Record<string, unknown>
  const userId = strOrNull(meta.user_id)
  const product = isProduct(meta.product) ? meta.product : null

  if (type === 'checkout.session.async_payment_failed') return { kind: 'ignore', reason: 'payment_failed' }

  if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
    if (obj.mode === 'subscription') {
      const subscriptionId = idOf(obj.subscription)
      if (!subscriptionId) return { kind: 'ignore', reason: 'no_subscription' }
      return { kind: 'subscription', subscriptionId, userId, product, customer: idOf(obj.customer), deleted: false }
    }
    if (obj.payment_status !== 'paid') return { kind: 'ignore', reason: 'unpaid' }
    if (!userId || !product) return { kind: 'ignore', reason: 'no_metadata' }
    const interval = meta.interval === 'monthly' || meta.interval === 'yearly' || meta.interval === 'once' ? meta.interval : null
    return { kind: 'once', userId, product, customer: idOf(obj.customer), interval }
  }

  if (type === 'customer.subscription.updated' || type === 'customer.subscription.deleted') {
    const subscriptionId = strOrNull(obj.id)
    if (!subscriptionId) return { kind: 'ignore', reason: 'no_id' }
    return { kind: 'subscription', subscriptionId, userId, product, customer: idOf(obj.customer), deleted: type === 'customer.subscription.deleted' }
  }

  return { kind: 'ignore', reason: type || 'unknown' }
}

const isoOf = (seconds: unknown): string | null => (typeof seconds === 'number' ? new Date(seconds * 1000).toISOString() : null)

/**
 * Der Stand eines frisch gelesenen Abos als Zeile für `entitlements`.
 * Stufe und Konto stehen in den Metadaten des ABOS (gesetzt von
 * create-checkout, nach einem Wechsel von change-plan bzw. der zweiten Phase
 * eines Abo-Plans) — sie gehen vor denen der Kasse, die nach einem Wechsel
 * veraltet sind. Ein gelöschtes Abo ist beendet, was immer es sonst sagt.
 */
export function subscriptionState(
  sub: Record<string, unknown>,
  deleted = false,
): { status: ReturnType<typeof statusOf>; userId: string | null; product: Product | null; customer: string | null; patch: Record<string, unknown> } {
  const meta = (sub.metadata ?? {}) as Record<string, unknown>
  const status = deleted ? 'canceled' : statusOf(sub.status)
  const period = periodOf(sub)
  const items = (sub.items as { data?: { price?: { id?: unknown; recurring?: { interval?: unknown } } }[] } | undefined)?.data
  const price = items?.[0]?.price
  const patch: Record<string, unknown> = {
    status,
    current_period_end: isoOf(period.end),
    current_period_start: isoOf(period.start),
    started_at: isoOf(sub.start_date),
    stripe_price_id: strOrNull(price?.id),
  }
  const interval = intervalOf(price?.recurring?.interval)
  if (interval) patch.billing_interval = interval
  return {
    status,
    userId: strOrNull(meta.user_id),
    product: isProduct(meta.product) ? meta.product : null,
    customer: idOf(sub.customer),
    patch,
  }
}

/**
 * Darf der Webhook die Zeile (user_id, product) mit diesem Abo überschreiben?
 * Nein, wenn dort schon ein ANDERES, noch laufendes Abo steht — sonst würde
 * ein spätes Ereignis eines alten, gekündigten Abos die Zeile eines neuen
 * Abos derselben Stufe auf «gekündigt» setzen.
 */
export function mayTakeOverRow(existing: { status?: unknown; stripe_subscription_id?: unknown } | null | undefined, subscriptionId: string): boolean {
  if (!existing) return true
  const other = typeof existing.stripe_subscription_id === 'string' && existing.stripe_subscription_id !== '' && existing.stripe_subscription_id !== subscriptionId
  return !(other && isRunning(existing.status))
}

/** Stripe-Intervall → unsere Kennung. */
export function intervalOf(stripeInterval: unknown): 'yearly' | 'monthly' | null {
  return stripeInterval === 'year' ? 'yearly' : stripeInterval === 'month' ? 'monthly' : null
}

/**
 * Laufzeit eines Abos lesen. Seit der Stripe-API vom März 2025 steht der
 * Zeitraum am Abo-Posten, nicht mehr am Abo — beides wird gelesen, damit ein
 * Versionswechsel im Stripe-Konto die Freischaltung nicht still ausser Kraft
 * setzt.
 */
export function periodOf(subscription: Record<string, unknown>): { start: number | null; end: number | null } {
  const item = (subscription.items as { data?: Record<string, unknown>[] } | undefined)?.data?.[0] ?? {}
  const num = (v: unknown) => (typeof v === 'number' ? v : null)
  return {
    start: num(subscription.current_period_start) ?? num(item.current_period_start),
    end: num(subscription.current_period_end) ?? num(item.current_period_end),
  }
}

/**
 * Erlaubte Herkünfte für Aufrufe aus dem Browser — dieselbe Liste wie bei
 * der Kontolöschung, aus demselben Grund: keine Wildcard.
 */
export function allowedOrigins(extra: string): Set<string> {
  return new Set(['https://kydon.app', 'https://www.kydon.app', 'https://baseline-diagnostics.netlify.app', extra].filter(Boolean))
}

export function corsFor(req: Request, origins: Set<string>): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  if (origins.has(origin)) headers['Access-Control-Allow-Origin'] = origin
  return headers
}
