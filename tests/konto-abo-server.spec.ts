import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { signForTest } from '../supabase/functions/_shared/stripe'

/**
 * Kein Abo darf ohne Konto weiterlaufen: beim Löschen und bei einer Kasse, die
 * erst danach bezahlt wird. Die Funktionen laufen hier mit nachgestellter
 * Datenbank und nachgestelltem Zahlungsanbieter.
 */

type Sub = { id: string; status: string; customer: string; metadata: { user_id: string; product: string } }
type Row = { status: string; stripe_subscription_id: string | null; stripe_customer_id: string | null }

const sub = (id: string, status: string, user = 'u1'): Sub => ({ id, status, customer: 'cus_1', metadata: { user_id: user, product: 'athlete_plus' } })
const row = (id: string | null, status: string): Row => ({ status, stripe_subscription_id: id, stripe_customer_id: 'cus_1' })

async function load(name: string, params: string[]) {
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, minify: false, ssr: `supabase/functions/${name}/index.ts`, rollupOptions: { output: { format: 'cjs' } } },
    ssr: { noExternal: true },
    plugins: [{
      name: 'fern',
      enforce: 'pre',
      resolveId: (id) => (/^(https:|npm:)/.test(id) ? '\0fern' : null),
      load: (id) => (id === '\0fern' ? 'export const createClient = (...a) => __client(...a)' : null),
    }],
  }) as { output: { code?: string }[] }
  return new Function(...params, out.output[0].code!)
}

/** Eine Function mit Bestand beim Anbieter und in der Datenbank. */
async function run(name: string, { subs = [] as Sub[], rows = [] as Row[], userGone = false, down = '', key = 'sk' }) {
  const stripe = new Map(subs.map((s) => [s.id, { ...s }]))
  const calls: string[] = []
  const logged: Record<string, unknown>[] = []
  const state = { deleted: false }
  const fetch = async (input: string, init: { method?: string; body?: unknown } = {}) => {
    const url = new URL(input)
    const method = init.method ?? 'GET'
    const path = url.pathname.replace('/v1/', '')
    calls.push(`${method} ${path}`)
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
    if (down && `${method} ${path}`.startsWith(down)) return json({ error: { code: 'x' } }, 500)
    if (path === 'subscriptions') return json({ data: [...stripe.values()].filter((s) => s.customer === url.searchParams.get('customer')) })
    if (path.startsWith('payment_intents/')) return json({})
    const found = stripe.get(path.split('/')[1])
    if (!found) return json({ error: { code: 'resource_missing' } }, 404)
    if (method === 'DELETE' && ['canceled', 'incomplete_expired'].includes(found.status)) return json({ error: { code: 'ended' } }, 400)
    if (method === 'DELETE') found.status = 'canceled'
    return json(found)
  }
  const foreignKey = { code: '23503', message: 'fk' }
  const query = () => {
    let write: string | null = null
    let single = false
    const chain: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'neq']) chain[m] = () => chain
    for (const m of ['update', 'upsert', 'delete']) chain[m] = () => { write = m; return chain }
    chain.maybeSingle = () => { single = true; return chain }
    chain.then = (done: (v: unknown) => unknown) => done(
      write === 'upsert' ? { error: userGone ? foreignKey : null }
        : write ? { data: [], error: null }
          : { data: single ? null : rows, error: null })
    return chain
  }
  const client = () => ({
    from: query,
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'log_security_event') logged.push(args)
      if (fn === 'delete_account_data') state.deleted = true
      return { data: {}, error: null }
    },
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }), admin: { deleteUser: async () => ({ error: null }) } },
  })
  const env: Record<string, string> = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'a', STRIPE_WEBHOOK_SECRET: 'wh', STRIPE_SECRET_KEY: key }
  let serve: ((req: Request) => Promise<Response>) | null = null
  const make = await load(name, ['Deno', 'fetch', '__client', 'console'])
  make({ env: { get: (k: string) => env[k] }, serve: (h: typeof serve) => { serve = h } }, fetch, client, { ...console, error: () => {} })
  return { serve: serve!, calls, logged, state, status: () => Object.fromEntries([...stripe].map(([id, s]) => [id, s.status])) }
}

const remove = (serve: (req: Request) => Promise<Response>) => serve(new Request('http://f/delete-account', { method: 'POST', headers: { Authorization: 'Bearer t' } }))

async function hook(serve: (req: Request) => Promise<Response>, object: Record<string, unknown>) {
  const raw = JSON.stringify({ type: 'checkout.session.completed', data: { object: { metadata: { user_id: 'u1', product: 'athlete_plus' }, customer: 'cus_1', ...object } } })
  const t = Math.floor(Date.now() / 1000)
  return serve(new Request('http://f/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': await signForTest(raw, 'wh', t) }, body: raw }))
}

test.describe('Konto löschen beendet jedes Abo, das noch abbuchen kann', () => {
  for (const status of ['unpaid', 'paused', 'incomplete']) {
    test(`Abo ${status}`, async () => {
      const f = await run('delete-account', { subs: [sub('sub_1', status)], rows: [row('sub_1', 'expired')] })
      expect((await remove(f.serve)).status).toBe(200)
      expect(f.status()).toEqual({ sub_1: 'canceled' })
    })
  }

  test('ein abgelaufenes (incomplete_expired) hält das Löschen nicht auf', async () => {
    const f = await run('delete-account', { subs: [sub('sub_1', 'incomplete_expired')], rows: [row('sub_1', 'expired')] })
    expect((await remove(f.serve)).status).toBe(200)
    expect(f.calls.filter((c) => c.startsWith('DELETE'))).toEqual([])
  })

  test('ein altes Abo ohne eigene Zeile wird über den Kunden gefunden, ein fremdes nicht angefasst', async () => {
    const f = await run('delete-account', { subs: [sub('sub_alt', 'unpaid'), sub('sub_neu', 'active'), sub('sub_fremd', 'active', 'u2')], rows: [row('sub_neu', 'active')] })
    expect((await remove(f.serve)).status).toBe(200)
    expect(f.status()).toEqual({ sub_alt: 'canceled', sub_neu: 'canceled', sub_fremd: 'active' })
  })

  test('Anbieter gestört: nichts wird gelöscht', async () => {
    const f = await run('delete-account', { subs: [sub('sub_1', 'unpaid')], rows: [row('sub_1', 'expired')], down: 'GET' })
    expect((await remove(f.serve)).status).toBe(502)
    expect(f.state.deleted).toBe(false)
  })

  test('ohne Schlüssel: ohne Abo wird gelöscht, mit Abo nicht', async () => {
    expect((await remove((await run('delete-account', { key: '' })).serve)).status).toBe(200)
    const f = await run('delete-account', { rows: [row('sub_1', 'expired')], key: '' })
    expect((await remove(f.serve)).status).toBe(500)
    expect(f.state.deleted).toBe(false)
  })
})

test.describe('Kasse, die nach dem Löschen bezahlt wird', () => {
  for (const status of ['active', 'incomplete']) {
    test(`das Abo (${status}) endet und wird festgehalten, ohne Erstattung`, async () => {
      const f = await run('stripe-webhook', { subs: [sub('sub_1', status)], userGone: true })
      expect((await hook(f.serve, { mode: 'subscription', subscription: 'sub_1' })).status).toBe(200)
      expect(f.status()).toEqual({ sub_1: 'canceled' })
      expect(f.logged).toEqual([{ p_event: 'billing_without_account', p_detail: { product: 'athlete_plus', customer: 'cus_1', subscription: 'sub_1' } }])
      expect(f.calls.filter((c) => c.includes('refund'))).toEqual([])
    })
  }

  test('Beenden scheitert: 500, damit Stripe wiederholt', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_1', 'active')], userGone: true, down: 'DELETE' })
    expect((await hook(f.serve, { mode: 'subscription', subscription: 'sub_1' })).status).toBe(500)
  })

  test('ein schon beendetes Abo: nichts zu tun', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_1', 'canceled')], userGone: true })
    expect((await hook(f.serve, { mode: 'subscription', subscription: 'sub_1' })).status).toBe(200)
    expect(f.logged).toEqual([])
  })

  test('Einmalkauf: festgehalten statt tagelang wiederholt', async () => {
    const f = await run('stripe-webhook', { userGone: true })
    expect((await hook(f.serve, { mode: 'payment', payment_status: 'paid', payment_intent: 'pi_1', metadata: { user_id: 'u1', product: 'athlete_termin', interval: 'once' } })).status).toBe(200)
    expect(f.calls).toEqual(['POST payment_intents/pi_1'])
    expect(f.logged).toHaveLength(1)
  })

  test('mit Konto ändert sich nichts', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_1', 'active')] })
    expect((await hook(f.serve, { mode: 'subscription', subscription: 'sub_1' })).status).toBe(200)
    expect(f.status()).toEqual({ sub_1: 'active' })
    expect(f.logged).toEqual([])
  })
})
