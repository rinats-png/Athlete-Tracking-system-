import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { signForTest } from '../supabase/functions/_shared/stripe'

/**
 * Fremdprüfung der Kasse an `02971b1f`: eigene Gegenbeispiele. Die Nachbildung von Datenbank und Anbieter stammt aus
 * `konto-abo-server.spec.ts`, erweitert um Kunden, die es beim Anbieter nicht mehr gibt (`weg`). Nichts geht nach aussen.
 *
 * Aus einem Arbeitsordner auf dem geprüften Stand starten: Geprüft werden die Funktionen, die dort liegen. K1 bis K5 sind
 * offene Befunde und schlagen dort fehl (Bericht `docs/sprint/FREMDPRUEFUNG-P0.md`).
 */

type Sub = { id: string; status: string; customer: string; metadata: { user_id: string; product: string; app?: string }; items?: { data: { price: { id: string } }[] } }
type Row = { status: string; stripe_subscription_id: string | null; stripe_customer_id: string | null }

const sub = (id: string, status: string, user = 'u1'): Sub => ({ id, status, customer: 'cus_1', metadata: { user_id: user, product: 'athlete_plus', app: 'kydon' } })
/** Im selben Stripe-Konto, aber nicht von uns: keine Kennzeichnung, fremder Preis. */
const foreign = (id: string): Sub => ({ id, status: 'active', customer: 'cus_1', metadata: { user_id: 'u1', product: 'athlete_plus' }, items: { data: [{ price: { id: 'price_fremd' } }] } })
/** Von vor der Kennzeichnung: erkennbar am Preis aus der Preisliste. */
const byPrice = (id: string): Sub => ({ ...foreign(id), items: { data: [{ price: { id: 'price_unser' } }] } })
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
async function run(name: string, { subs = [] as Sub[], rows = [] as Row[], userGone = false, deletedHere = undefined as boolean | undefined, down = '', offline = false, markFails = false, key = 'sk', authErrors = 0, authGone = false, teamOthers = 0, noTeamTable = false, customers = [] as string[], downStatus = 500, weg = [] as string[] }) {
  const stripe = new Map(subs.map((s) => [s.id, { ...s }]))
  const calls: string[] = []
  const logged: Record<string, unknown>[] = []
  const state = { deleted: false }
  const flags: unknown[] = []
  const db: Record<string, unknown>[] = rows.map((r) => ({ user_id: 'u1', product: 'athlete_plus', ...r }))
  /** Die Tabelle `entitlements`: Filter und Schreiben wirken wirklich. */
  const entitlements = () => {
    const where: [string, unknown, boolean][] = []
    let op: 'select' | 'update' | 'upsert' | 'delete' = 'select'
    let value: Record<string, unknown> = {}
    let single = false
    const match = (r: Record<string, unknown>) => where.every(([k, v, not]) => (r[k] === v) !== not)
    const chain: Record<string, unknown> = {}
    for (const m of ['select', 'limit', 'is', 'in', 'not', 'order']) chain[m] = () => chain
    chain.eq = (k: string, v: unknown) => { where.push([k, v, false]); return chain }
    chain.neq = (k: string, v: unknown) => { where.push([k, v, true]); return chain }
    chain.update = (v: Record<string, unknown>) => { op = 'update'; value = v; return chain }
    chain.upsert = (v: Record<string, unknown>) => { op = 'upsert'; value = v; return chain }
    chain.delete = () => { op = 'delete'; return chain }
    chain.maybeSingle = () => { single = true; return chain }
    chain.then = (done: (v: unknown) => unknown) => {
      if (op === 'upsert') {
        if (userGone) return done({ error: { code: '23503', message: 'fk' } })
        const at = db.findIndex((r) => r.user_id === value.user_id && r.product === value.product)
        if (at < 0) db.push({ id: `row${db.length}`, ...value }); else Object.assign(db[at], value)
        return done({ error: null })
      }
      const hit = db.filter(match)
      if (op === 'update') hit.forEach((r) => Object.assign(r, value))
      if (op === 'delete') hit.forEach((r) => db.splice(db.indexOf(r), 1))
      return done({ data: single ? (hit[0] ?? null) : hit, error: null })
    }
    return chain
  }
  const sessions = new Map<string, { id: string; status: string; created: number; customer: string; metadata: { user_id: string; product: string }; mode?: string; payment_intent?: unknown }>()
  const idempotent = new Map<string, string>()
  const removedFiles: string[] = []
  const fetch = async (input: string, init: { method?: string; body?: unknown } = {}) => {
    const url = new URL(input)
    const method = init.method ?? 'GET'
    const path = url.pathname.replace('/v1/', '')
    calls.push(`${method} ${path}`)
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
    if (offline) throw new TypeError('fetch failed')
    if (down && `${method} ${path}`.startsWith(down)) return json({ error: { code: 'x' } }, downStatus)
    if (path === 'customers/search') return json({ data: customers.map((id) => ({ id })) })
    if (path === 'customers') {
      const key = String(new Headers((init as { headers?: HeadersInit }).headers).get('Idempotency-Key'))
      if (!idempotent.has(key)) { idempotent.set(key, `cus_neu${idempotent.size + 1}`); }
      return json({ id: idempotent.get(key) })
    }
    if (path === 'checkout/sessions' && method === 'GET') return json({ data: [...sessions.values()].filter((s) => s.status === url.searchParams.get('status') && s.customer === url.searchParams.get('customer')) })
    if (path === 'checkout/sessions') {
      const f = init.body as URLSearchParams
      if (weg.includes(f.get('customer') ?? '')) return json({ error: { code: 'resource_missing' } }, 400)
      const s = { id: `cs_${sessions.size + 1}`, status: 'open', created: sessions.size + 1, customer: f.get('customer')!, metadata: { user_id: f.get('metadata[user_id]')!, product: f.get('metadata[product]')! } }
      sessions.set(s.id, s)
      return json({ id: s.id, url: `https://kasse/${s.id}` })
    }
    if (path.startsWith('checkout/sessions/')) {
      const s = sessions.get(path.split('/')[2])
      if (!s || s.status !== 'open') return json({ error: { code: 'x' } }, 400)
      s.status = 'expired'
      return json(s)
    }
    if (path === 'subscriptions') return json({ data: [...stripe.values()].filter((s) => s.customer === url.searchParams.get('customer')) })
    if (path.startsWith('payment_intents/')) return json({})
    const found = stripe.get(path.split('/')[1])
    if (!found) return json({ error: { code: 'resource_missing' } }, 404)
    if (method === 'DELETE' && ['canceled', 'incomplete_expired'].includes(found.status)) return json({ error: { code: 'ended' } }, 400)
    if (method === 'DELETE') found.status = 'canceled'
    return json(found)
  }
  const foreignKey = { code: '23503', message: 'fk' }
  const query = (table: string) => {
    let write: string | null = null
    let single = false
    const chain: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'neq', 'limit', 'is', 'in', 'not', 'order']) chain[m] = () => chain
    for (const m of ['update', 'upsert', 'delete']) chain[m] = () => { write = m; return chain }
    chain.maybeSingle = () => { single = true; return chain }
    chain.then = (done: (v: unknown) => unknown) => done(
      table === 'teams' ? (noTeamTable ? { data: null, error: { code: 'PGRST205', message: 'fehlt' } } : { data: teamOthers ? { id: 't1' } : null, error: null })
        : table === 'team_members' ? { data: Array.from({ length: teamOthers }, (_, i) => ({ user_id: `m${i}` })), error: null }
        : table === 'athletes' ? { data: [{ id: 'ath1' }], error: null }
        : table === 'coach_athlete_links' ? { data: [], error: null }
        : table === 'security_events' ? { data: (name === 'delete-account' ? logged.length > 0 : deletedHere ?? userGone) ? [{ id: 1 }] : [], error: null }
        : write === 'upsert' ? { error: userGone ? foreignKey : null }
        : write ? { data: [], error: null }
          : { data: single ? null : rows, error: null })
    return chain
  }
  const client = () => ({
    from: (table: string) => (table === 'entitlements' ? entitlements() : query(table)),
    storage: {
      from: (bucket: string) => ({
        list: async (folder: string) => ({ data: bucket === 'avatars' ? [{ name: 'u1.png' }, { name: 'u12.png' }] : [{ name: `${folder}.datei` }], error: null }),
        remove: async (paths: string[]) => { removedFiles.push(...paths.map((p) => `${bucket}/${p}`)); return { error: null } },
      }),
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'log_security_event' && !markFails) logged.push(args)
      if (fn === 'delete_account_data') state.deleted = true
      return { data: {}, error: null }
    },
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }),
      admin: {
        updateUserById: async (_: string, change: unknown) => { flags.push(change); return { error: null } },
        deleteUser: async () => ({ error: authGone || authErrors-- > 0 ? { message: 'auth' } : null }),
        getUserById: async () => (authGone ? { data: { user: null }, error: { code: 'user_not_found' } } : { data: { user: { id: 'u1' } }, error: null }),
      },
    },
  })
  const env: Record<string, string> = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'a', STRIPE_WEBHOOK_SECRET: 'wh', STRIPE_SECRET_KEY: key, STRIPE_PRICE_ATHLETE_PLUS_YEARLY: 'price_unser', STRIPE_PRICE_ATHLETE_PRO_YEARLY: 'price_pro', STRIPE_PRICE_ATHLETE_TERMIN_ONCE: 'price_termin' }
  let serve: ((req: Request) => Promise<Response>) | null = null
  const make = await load(name, ['Deno', 'fetch', '__client', 'console'])
  make({ env: { get: (k: string) => env[k] }, serve: (h: typeof serve) => { serve = h } }, fetch, client, { ...console, error: () => {} })
  const online = () => { offline = false; down = '' }
  return { online, stripe, serve: serve!, calls, logged, state, flags, db, sessions, customers, removedFiles, status: () => Object.fromEntries([...stripe].map(([id, s]) => [id, s.status])) }
}

const remove = (serve: (req: Request) => Promise<Response>) => serve(new Request('http://f/delete-account', { method: 'POST', headers: { Authorization: 'Bearer t' } }))

async function hook(serve: (req: Request) => Promise<Response>, object: Record<string, unknown>) {
  const raw = JSON.stringify({ type: 'checkout.session.completed', data: { object: { metadata: { user_id: 'u1', product: 'athlete_plus' }, customer: 'cus_1', ...object } } })
  const t = Math.floor(Date.now() / 1000)
  return serve(new Request('http://f/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': await signForTest(raw, 'wh', t) }, body: raw }))
}

const kasse = (serve: (req: Request) => Promise<Response>, body: unknown) => serve(new Request('http://f/create-checkout', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify(body) }))
const plus = { plan: 'plus', interval: 'yearly' }
const offen = (sessions: Map<string, { id: string; status: string }>) => [...sessions.values()].filter((s) => s.status === 'open').map((s) => s.id)
const ereignis = async (serve: (req: Request) => Promise<Response>, type: string, id: string) => {
  const raw = JSON.stringify({ type, data: { object: { id, customer: 'cus_1', metadata: { user_id: 'u1', product: 'athlete_plus' } } } })
  const t = Math.floor(Date.now() / 1000)
  return serve(new Request('http://f/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': await signForTest(raw, 'wh', t) }, body: raw }))
}
const fehler = async (r: Response) => [r.status, ((await r.json()) as { error?: string }).error]
const wechsel = (serve: (req: Request) => Promise<Response>, body: unknown) => serve(new Request('http://f/change-plan', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify(body) }))

test.describe('Fremdprüfung Kasse', () => {
  for (const status of ['unpaid', 'paused'] as const) {
    test(`K1: das eingetragene Abo bucht nicht mehr (${status}), ein zweites derselben Stufe ist bezahlt: der Zugang bleibt`, async () => {
      const f = await run('stripe-webhook', { subs: [sub('sub_a', status), sub('sub_b', 'active')], rows: [row('sub_a', 'active')] })
      expect((await ereignis(f.serve, 'customer.subscription.updated', 'sub_a')).status).toBe(200)
      expect(f.db.map((r) => [r.stripe_subscription_id, r.status])).toEqual([['sub_b', 'active']])
    })
  }

  test('K2: das zweite, bezahlte Abo hängt an einem früheren Kunden desselben Kontos: der Zugang bleibt', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_a', 'canceled'), { ...sub('sub_b', 'active'), customer: 'cus_2' }], rows: [row('sub_a', 'active')], customers: ['cus_1', 'cus_2'] })
    expect((await ereignis(f.serve, 'customer.subscription.deleted', 'sub_a')).status).toBe(200)
    expect(f.db.map((r) => [r.stripe_subscription_id, r.status])).toEqual([['sub_b', 'active']])
  })

  test('K3: geht die Zeile über, bleibt keine Vormerkung des beendeten Abos stehen', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_a', 'canceled'), sub('sub_b', 'active')], rows: [{ ...row('sub_a', 'active'), scheduled_product: 'athlete_plus', scheduled_at: '2027-01-01T00:00:00Z' } as Row] })
    await ereignis(f.serve, 'customer.subscription.deleted', 'sub_a')
    expect(f.db.map((r) => [r.stripe_subscription_id, r.scheduled_product ?? null])).toEqual([['sub_b', null]])
  })

  test('K4: Abo «unpaid», Zugang abgelaufen: Kasse oder Wechsel, einer von beiden Wegen steht offen', async () => {
    const lage = { subs: [sub('sub_a', 'unpaid')], rows: [row('sub_a', 'expired')], customers: ['cus_1'] }
    const k = await fehler(await kasse((await run('create-checkout', lage)).serve, plus))
    expect(k, 'Kasse für dieselbe Stufe').not.toEqual([409, 'already_owned'])
  })

  test('K5: der bekannte Kunde ist beim Anbieter gelöscht: ein neuer Kauf geht trotzdem', async () => {
    const f = await run('create-checkout', { rows: [row('sub_alt', 'canceled')], weg: ['cus_1'] })
    expect((await kasse(f.serve, plus)).status).toBe(200)
  })

  test('K6: alle Kassen lassen sich nicht schliessen, danach wieder: am Ende genau eine offen', async () => {
    const f = await run('create-checkout', { down: 'POST checkout/sessions/', downStatus: 429 })
    expect((await kasse(f.serve, plus)).status).toBe(200)
    expect((await kasse(f.serve, plus)).status).toBe(409)
    f.online()
    expect((await kasse(f.serve, plus)).status).toBe(200)
    expect(offen(f.sessions)).toHaveLength(1)
  })

  for (const wahl of [plus, { plan: 'termin', interval: 'once' }]) {
    test(`K7: fünf gleichzeitige Kassen (${wahl.plan}): genau eine offen, und jede ausgegebene Adresse höchstens einmal zahlbar`, async () => {
      const f = await run('create-checkout', {})
      const all = await Promise.all(Array.from({ length: 5 }, () => kasse(f.serve, wahl)))
      expect(offen(f.sessions)).toHaveLength(1)
      expect(all.some((r) => r.status === 200)).toBe(true)
    })
  }

  test('K8: Termin an einem zweiten Kunden desselben Kontos bezahlt: keine zweite Kasse; teilweise erstattet zählt als bezahlt', async () => {
    const f = await run('create-checkout', { customers: ['cus_1', 'cus_2'] })
    f.sessions.set('cs_1', { id: 'cs_1', status: 'complete', created: 1, customer: 'cus_2', mode: 'payment', metadata: { user_id: 'u1', product: 'athlete_termin' }, payment_intent: { status: 'succeeded', latest_charge: { refunded: false, amount_refunded: 100 } } })
    expect(await fehler(await kasse(f.serve, { plan: 'termin', interval: 'once' }))).toEqual([409, 'already_owned'])
  })

  test('K9: zwei Webhooks zum Ende treffen zugleich ein, der Anbieter ist erst gestört: nach der Wiederholung zahlt niemand ohne Zugang', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_a', 'canceled'), sub('sub_b', 'active')], rows: [row('sub_a', 'active')], down: 'GET subscriptions' })
    expect((await ereignis(f.serve, 'customer.subscription.deleted', 'sub_a')).status).toBe(500)
    f.online()
    await Promise.all([ereignis(f.serve, 'customer.subscription.updated', 'sub_a'), ereignis(f.serve, 'customer.subscription.deleted', 'sub_a')])
    expect(f.db.map((r) => [r.stripe_subscription_id, r.status])).toEqual([['sub_b', 'active']])
  })

  test('K10: Konto löschen, während zwei Kassen offen sind und die zweite 503 gibt: nichts gelöscht, der zweite Versuch genügt', async () => {
    const f = await run('delete-account', { subs: [sub('sub_1', 'active')], rows: [row('sub_1', 'active')], customers: ['cus_1'], down: 'POST checkout/sessions/cs_2/expire', downStatus: 503 })
    for (const id of ['cs_1', 'cs_2']) f.sessions.set(id, { id, status: 'open', created: 1, customer: 'cus_1', metadata: { user_id: 'u1', product: 'athlete_plus' } })
    expect((await remove(f.serve)).status).toBe(502)
    expect([f.state.deleted, f.status()]).toEqual([false, { sub_1: 'active' }])
    f.online()
    expect((await remove(f.serve)).status).toBe(200)
    expect([f.state.deleted, f.status(), offen(f.sessions)]).toEqual([true, { sub_1: 'canceled' }, []])
  })
})

test('K4b: derselbe Zustand, Wechsel der Stufe: die Kasse verweist auf den Wechsel, und der geht', async () => {
  const lage = { subs: [sub('sub_a', 'unpaid')], rows: [row('sub_a', 'expired')], customers: ['cus_1'] }
  const k = await fehler(await kasse((await run('create-checkout', lage)).serve, { plan: 'pro', interval: 'yearly' }))
  const w = await fehler(await wechsel((await run('change-plan', { ...lage, rows: [] })).serve, { action: 'preview', plan: 'pro' }))
  expect([k, w]).not.toEqual([[409, 'use_change_plan'], [409, 'no_subscription']])
})
