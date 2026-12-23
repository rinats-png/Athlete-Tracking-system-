/**
 * Der einzige Ort, an dem Freischaltungen entstehen.
 *
 * Stripe ruft hier an, wenn eine Kasse bezahlt wurde oder ein Abo sich
 * ändert. Die Funktion prüft die SIGNATUR des Aufrufs (Webhook-Geheimnis,
 * HMAC, fünf Minuten Toleranz) und schreibt dann mit dem Dienstschlüssel in
 * `entitlements`. Ohne gültige Signatur passiert nichts — 400, kein Eintrag.
 *
 * Diese Funktion wird OHNE JWT-Prüfung ausgerollt (Stripe hat keins); die
 * Signatur ist ihre Anmeldung. Deshalb steht sie in einer eigenen Datei
 * und teilt keinen Codepfad mit den Funktionen, die ein Token verlangen.
 *
 * Wer kauft, steht in den Metadaten der Kasse bzw. des Abos (user_id,
 * product) — gesetzt von create-checkout, nicht vom Browser. Eine Kasse, die
 * jemand ausserhalb dieses Wegs anlegt, trägt sie nicht und wird hier
 * ignoriert.
 *
 * ABOS WERDEN FRISCH GELESEN (M-07). Was ein Ereignis bedeutet, entscheidet
 * `planWebhook()`; bei jedem Abo-Ereignis holt die Funktion das Abo selbst
 * bei Stripe und schreibt dessen Stand. Stripe garantiert keine Reihenfolge:
 * ein verspätetes älteres `updated` überschreibt so keinen neueren Stand,
 * und ein spätes `checkout.session.completed` setzt ein inzwischen
 * gekündigtes Abo nicht wieder auf «aktiv». Der Status kommt aus dem Abo,
 * nicht aus der Kasse — eine noch unbezahlte Lastschrift schaltet nichts frei.
 */

// @ts-expect-error — Deno-Modulauflösung.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { accountMark, isEnded, isMissing, isOurs, isRunning, listFor, liveSubscriptions, mayTakeOverRow, planFamily, planWebhook, stripeDelete, stripeGet, stripePost, subscriptionState, verifyStripeSignature, type WebhookEvent, findCustomers } from '../_shared/stripe.ts'

// @ts-expect-error — Deno-Laufzeit.
const env = (key: string): string => Deno.env.get(key) ?? ''

const reply = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** Wurde dieses Konto hier gelöscht? Im Zweifel — auch bei Lesefehler — null. */
async function deletedHere(admin: ReturnType<typeof createClient>, userId: string): Promise<boolean | null> {
  const { data, error } = await admin.from('security_events').select('id').eq('event', 'account_deleted').eq('detail->>account', await accountMark(userId)).limit(1)
  if (error) return null
  return (data?.length ?? 0) > 0
}

/**
 * Bezahlt, aber das Konto gibt es nicht mehr. Erstattet wird nicht von selbst:
 * Der Fall wird für den Betreiber festgehalten, hier im Protokoll und als
 * Vermerk bei Stripe. Nur Kennungen von Stripe.
 */
async function noteOrphan(admin: { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }> }, detail: Record<string, unknown>) {
  console.error('stripe-webhook: Zahlung ohne Konto, Erstattung prüfen', JSON.stringify(detail))
  const { error } = await admin.rpc('log_security_event', { p_event: 'billing_without_account', p_detail: detail })
  if (error) console.error('stripe-webhook: Protokoll', error.message)
}
/**
 * Zwei laufende Abos derselben Familie (ZK-1): festhalten, damit der Betreiber es klärt. Beendet und erstattet wird
 * nichts von selbst. Scheitert das Lesen, läuft die Freischaltung trotzdem.
 */
async function noteDuplicate(admin: ReturnType<typeof createClient>, subscription: Record<string, unknown>, userId: string | null | undefined, product: string | null | undefined, customer: unknown, secretKey: string) {
  const family = planFamily(product)
  if (!family || !userId || isEnded(subscription.status)) return
  const { data: rows } = await admin.from('entitlements').select('stripe_customer_id').eq('user_id', userId)
  const customers = [...new Set([customer, ...((rows ?? []) as { stripe_customer_id?: unknown }[]).map((r) => r.stripe_customer_id)].filter((c): c is string => typeof c === 'string' && c !== ''))]
  const subs = await listFor('subscriptions?status=all', customers, secretKey)
  if (!subs) return console.error('stripe-webhook: Abos des Kunden nicht lesbar')
  const ids = liveSubscriptions(subs, userId, family, env).map((s) => s.id).sort()
  if (ids.length < 2) return
  const key = ids.join(',')
  const known = await admin.from('security_events').select('id').eq('event', 'billing_duplicate_subscription').eq('detail->>subscriptions', key).limit(1)
  if (known.data?.length) return
  console.error('stripe-webhook: zweites laufendes Abo, bitte klären', key)
  const { error } = await admin.rpc('log_security_event', { p_event: 'billing_duplicate_subscription', p_detail: { subscriptions: key, customers: customers.join(',') } })
  if (error) console.error('stripe-webhook: Protokoll', error.message)
}

const ORPHAN_NOTE = 'KYDON: Konto gelöscht, Erstattung prüfen'

// @ts-expect-error — Deno-Laufzeit.
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405)

  const url = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const secret = env('STRIPE_WEBHOOK_SECRET')
  if (!url || !serviceKey || !secret) {
    console.error('stripe-webhook: Umgebung unvollständig')
    return reply({ error: 'server_misconfigured' }, 500)
  }

  const raw = await req.text()
  if (!(await verifyStripeSignature(raw, req.headers.get('Stripe-Signature'), secret))) return reply({ error: 'bad_signature' }, 400)

  let event: WebhookEvent
  try {
    event = JSON.parse(raw) as WebhookEvent
  } catch {
    return reply({ error: 'bad_request' }, 400)
  }

  const plan = planWebhook(event)
  // Alles andere wird bestätigt und nicht verarbeitet — Stripe soll es
  // nicht wiederholen. Dazu gehören eine noch unbezahlte Kasse (die
  // Freischaltung kommt mit async_payment_succeeded) und eine
  // fehlgeschlagene verzögerte Zahlung (nie freischalten).
  if (plan.kind === 'ignore') return reply({ ok: true, ignored: plan.reason }, 200)

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  // --- Einmalkauf (Termin), bezahlt ----------------------------------------------
  if (plan.kind === 'once') {
    const row = {
      user_id: plan.userId,
      product: plan.product,
      status: 'active',
      source: 'stripe',
      stripe_customer_id: plan.customer,
      stripe_subscription_id: null,
      // Der Einmalkauf ist unbefristet (Laufzeit von Termin: M-03, offen).
      current_period_end: null,
      billing_interval: plan.interval,
    }
    const { error } = await admin.from('entitlements').upsert(row, { onConflict: 'user_id,product' })
    // Fremdschlüssel verletzt: dieses Konto gibt es hier nicht.
    if (error?.code === '23503') {
      const object = (event.data?.object ?? {}) as Record<string, unknown>
      const deleted = await deletedHere(admin, plan.userId)
      if (deleted === null) return reply({ error: 'read_failed' }, 500)
      const proven = deleted && isOurs(object, env)
      const intent = typeof object.payment_intent === 'string' ? object.payment_intent : null
      const secretKey = env('STRIPE_SECRET_KEY')
      if (proven && intent && secretKey) {
        const marked = await stripePost(`payment_intents/${encodeURIComponent(intent)}`, secretKey, { 'metadata[kydon]': ORPHAN_NOTE })
        if (!marked.ok && marked.status !== 404) return reply({ error: 'stripe_unavailable' }, 500)
      }
      await noteOrphan(admin, { product: plan.product, customer: plan.customer, payment_intent: intent, proven })
      return reply({ ok: true, ignored: 'unknown_user' }, 200)
    }
    if (error) {
      console.error('stripe-webhook: upsert', error.message)
      return reply({ error: 'write_failed' }, 500)
    }
    return reply({ ok: true }, 200)
  }

  // --- Abo: frisch lesen, dann schreiben -------------------------------------------
  const secretKey = env('STRIPE_SECRET_KEY')
  if (!secretKey) {
    console.error('stripe-webhook: STRIPE_SECRET_KEY fehlt')
    return reply({ error: 'server_misconfigured' }, 500)
  }
  const fresh = await stripeGet(`subscriptions/${encodeURIComponent(plan.subscriptionId)}`, secretKey)
  if (fresh.status === 404) return reply({ ok: true, ignored: 'unknown_subscription' }, 200)
  // Stripe nicht erreichbar: 500, damit Stripe das Ereignis wiederholt —
  // lieber später den richtigen Stand als jetzt den aus dem Ereignis.
  if (!fresh.ok) {
    console.error('stripe-webhook: Abo lesen', fresh.status)
    return reply({ error: 'stripe_unavailable' }, 500)
  }
  const state = subscriptionState(fresh.body, plan.deleted)
  const userId = state.userId ?? plan.userId
  const product = state.product ?? plan.product
  const customer = state.customer ?? plan.customer
  const patch: Record<string, unknown> = { ...state.patch }

  // Stufenwechsel: Die Stufe steht in den Metadaten des Abos — gesetzt von
  // change-plan (Hochstufung) oder von der zweiten Phase eines Abo-Plans
  // (Herabstufung zur Verlängerung). Ist sie eine andere als die
  // eingetragene, zieht die Zeile mit; eine vorgemerkte Herabstufung, die
  // jetzt gilt, ist damit erledigt.
  if (product && userId) {
    const { data: existing } = await admin.from('entitlements').select('id, product').eq('stripe_subscription_id', plan.subscriptionId).maybeSingle()
    if (existing && existing.product !== product) {
      await admin.from('entitlements').delete().eq('user_id', userId).eq('product', product).neq('id', existing.id)
      patch.product = product
      patch.scheduled_product = null
      patch.scheduled_at = null
    }
  }
  await noteDuplicate(admin, fresh.body, userId, product, customer, secretKey)
  // Bucht das eingetragene Abo nicht mehr (beendet, unbezahlt, pausiert) und läuft ein zweites derselben Stufe weiter
  // (bezahlt), geht die Zeile darauf über.
  if (userId && product && !isRunning(state.status)) {
    const { data: held } = await admin.from('entitlements').select('id').eq('stripe_subscription_id', plan.subscriptionId).maybeSingle()
    const family = planFamily(product)
    if (held && family) {
      // Alle Kunden dieses Kontos: ein älteres zweites Abo hängt womöglich an einem anderen als das beendete.
      const { data: rows, error: rowsError } = await admin.from('entitlements').select('stripe_customer_id').eq('user_id', userId)
      const found = await findCustomers(userId, secretKey)
      if (rowsError || typeof found === 'number') return reply({ error: 'stripe_unavailable' }, 500)
      const customers = [...new Set([customer, ...((rows ?? []) as { stripe_customer_id?: unknown }[]).map((r) => r.stripe_customer_id), ...found].filter((c): c is string => typeof c === 'string' && c !== ''))]
      const subs = await listFor('subscriptions?status=all', customers, secretKey)
      // 500: Stripe wiederholt, sonst stünde jemand, der zahlt, ohne Zugang da.
      if (!subs) return reply({ error: 'stripe_unavailable' }, 500)
      const next = liveSubscriptions(subs, userId, family, env).find((s) => s.id !== plan.subscriptionId && s.metadata?.product === product && isRunning(subscriptionState(s as unknown as Record<string, unknown>).status))
      if (next) {
        const { error } = await admin.from('entitlements').update({ ...subscriptionState(next as unknown as Record<string, unknown>).patch, stripe_subscription_id: next.id, stripe_customer_id: subscriptionState(next as unknown as Record<string, unknown>).customer, scheduled_product: null, scheduled_at: null }).eq('stripe_subscription_id', plan.subscriptionId)
        if (error) return reply({ error: 'write_failed' }, 500)
        return reply({ ok: true, moved: true }, 200)
      }
    }
  }
  // Zuerst über die Abo-Kennung; ein Abo, das der Webhook noch nicht kennt
  // (erstes Ereignis nach der Kasse), über die Metadaten.
  const { data: updated, error } = await admin.from('entitlements').update(patch).eq('stripe_subscription_id', plan.subscriptionId).select('id')
  if (error) {
    console.error('stripe-webhook: update', error.message)
    return reply({ error: 'write_failed' }, 500)
  }
  // Ein beendetes Abo, zu dem es keine Zeile gibt, schaltet nichts frei —
  // nichts anzulegen. Der häufigste Fall: das Konto wurde gelöscht
  // (delete-account beendet das Abo und löscht danach den Nutzer). Ein
  // Upsert scheiterte dann am Fremdschlüssel, die Antwort wäre 500 und
  // Stripe wiederholte das Ereignis tagelang (R11.13).
  if ((updated?.length ?? 0) === 0 && plan.deleted) return reply({ ok: true, ignored: 'no_row' }, 200)
  if ((updated?.length ?? 0) === 0 && userId && product) {
    const { data: occupant } = await admin.from('entitlements').select('status, stripe_subscription_id').eq('user_id', userId).eq('product', product).maybeSingle()
    if (!mayTakeOverRow(occupant, plan.subscriptionId)) return reply({ ok: true, ignored: 'superseded' }, 200)
    const { error: upsertError } = await admin.from('entitlements').upsert(
      { user_id: userId, product, source: 'stripe', stripe_subscription_id: plan.subscriptionId, stripe_customer_id: customer, ...patch },
      { onConflict: 'user_id,product' },
    )
    // Fremdschlüssel verletzt: den Nutzer gibt es hier nicht. Beendet wird nur,
    // was nachweislich von uns ist UND zu einem hier gelöschten Konto gehört —
    // sonst buchte es weiter, ohne dass jemand kündigen könnte. Alles andere
    // wird nur festgehalten.
    if (upsertError?.code === '23503') {
      if (!isEnded(fresh.body.status)) {
        const deleted = await deletedHere(admin, userId)
        if (deleted === null) return reply({ error: 'read_failed' }, 500)
        if (!deleted || !isOurs(fresh.body, env)) {
          await noteOrphan(admin, { product, customer, subscription: plan.subscriptionId, proven: false })
          return reply({ ok: true, ignored: 'unknown_user' }, 200)
        }
        const ended = await stripeDelete(`subscriptions/${encodeURIComponent(plan.subscriptionId)}`, secretKey, { 'cancellation_details[comment]': ORPHAN_NOTE })
        // 500: Stripe wiederholt das Ereignis, und wir versuchen es wieder.
        if (!ended.ok && !isMissing(ended)) return reply({ error: 'stripe_unavailable' }, 500)
        await noteOrphan(admin, { product, customer, subscription: plan.subscriptionId, proven: true })
      }
      return reply({ ok: true, ignored: 'unknown_user' }, 200)
    }
    if (upsertError) {
      console.error('stripe-webhook: upsert', upsertError.message)
      return reply({ error: 'write_failed' }, 500)
    }
  }
  return reply({ ok: true }, 200)
})
