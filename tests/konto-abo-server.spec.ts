import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { signForTest } from '../supabase/functions/_shared/stripe'

/**
 * Kein Abo darf ohne Konto weiterlaufen: beim Löschen und bei einer Kasse, die
 * erst danach bezahlt wird. Die Funktionen laufen hier mit nachgestellter
 * Datenbank und nachgestelltem Zahlungsanbieter.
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
async function run(name: string, { subs = [] as Sub[], rows = [] as Row[], userGone = false, deletedHere = undefined as boolean | undefined, down = '', offline = false, markFails = false, key = 'sk', authErrors = 0, authGone = false, teamOthers = 0, noTeamTable = false, customers = [] as string[], dataErrors = [] as string[], downStatus = 500 }) {
  const stripe = new Map(subs.map((s) => [s.id, { ...s }]))
  const calls: string[] = []
  const logged: Record<string, unknown>[] = []
  const state = { deleted: false, accountGone: false }
  const flags: unknown[] = []
  const rpcs: string[] = []
  const order: string[] = []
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
        remove: async (paths: string[]) => { order.push('dateien'); removedFiles.push(...paths.map((p) => `${bucket}/${p}`)); return { error: null } },
      }),
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'log_security_event' && !markFails) logged.push(args)
      rpcs.push(fn)
      order.push(fn)
      if (fn === 'delete_account_data' && dataErrors.length) return { data: null, error: { code: dataErrors.shift(), message: 'abgebrochen' } }
      if (fn === 'delete_account_data') state.deleted = true
      return { data: {}, error: null }
    },
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }),
      admin: {
        updateUserById: async (_: string, change: unknown) => { flags.push(change); order.push('vermerk'); return { error: null } },
        deleteUser: async () => {
          if (authGone || authErrors-- > 0) return { error: { message: 'auth' } }
          state.accountGone = true
          return { error: null }
        },
        getUserById: async () => (authGone ? { data: { user: null }, error: { code: 'user_not_found' } } : { data: { user: { id: 'u1' } }, error: null }),
      },
    },
  })
  const env: Record<string, string> = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'a', STRIPE_WEBHOOK_SECRET: 'wh', STRIPE_SECRET_KEY: key, STRIPE_PRICE_ATHLETE_PLUS_YEARLY: 'price_unser', STRIPE_PRICE_ATHLETE_TERMIN_ONCE: 'price_termin' }
  let serve: ((req: Request) => Promise<Response>) | null = null
  const make = await load(name, ['Deno', 'fetch', '__client', 'console'])
  make({ env: { get: (k: string) => env[k] }, serve: (h: typeof serve) => { serve = h } }, fetch, client, { ...console, error: () => {} })
  const online = () => { offline = false; down = '' }
  return { online, stripe, serve: serve!, calls, logged, state, flags, rpcs, db, sessions, customers, removedFiles, order, status: () => Object.fromEntries([...stripe].map(([id, s]) => [id, s.status])) }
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
    expect(f.logged, 'der Betreiber sieht den Fall, mit Status').toEqual([{ p_event: 'account_deletion_blocked', p_detail: expect.objectContaining({ status: 500 }) }])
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
      expect(f.logged).toEqual([{ p_event: 'billing_without_account', p_detail: { product: 'athlete_plus', customer: 'cus_1', subscription: 'sub_1', proven: true } }])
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
    expect((await hook(f.serve, { mode: 'payment', payment_status: 'paid', payment_intent: 'pi_1', metadata: { user_id: 'u1', product: 'athlete_termin', interval: 'once', app: 'kydon' } })).status).toBe(200)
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

test.describe('Fremdes im selben Stripe-Konto', () => {
  const event = { mode: 'subscription', subscription: 'sub_1' }

  test('fremdes Abo im selben Stripe-Konto bleibt unberührt (Webhook)', async () => {
    for (const deletedHere of [false, true]) {
      const f = await run('stripe-webhook', { subs: [foreign('sub_1')], userGone: true, deletedHere })
      expect((await hook(f.serve, event)).status).toBe(200)
      expect(f.status(), `hier gelöscht: ${deletedHere}`).toEqual({ sub_1: 'active' })
      expect(f.logged).toHaveLength(1)
    }
  })

  test('ein Konto, das hier nie gelöscht wurde (anderes Projekt): nichts beenden', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_1', 'active')], userGone: true, deletedHere: false })
    expect((await hook(f.serve, event)).status).toBe(200)
    expect(f.status()).toEqual({ sub_1: 'active' })
  })

  test('am Preis erkennbar und hier gelöscht: beendet', async () => {
    const f = await run('stripe-webhook', { subs: [byPrice('sub_1')], userGone: true })
    await hook(f.serve, event)
    expect(f.status()).toEqual({ sub_1: 'canceled' })
  })

  test('fremder Einmalkauf wird bei Stripe nicht angefasst', async () => {
    const f = await run('stripe-webhook', { userGone: true })
    expect((await hook(f.serve, { mode: 'payment', payment_status: 'paid', payment_intent: 'pi_1', metadata: { user_id: 'u1', product: 'athlete_termin' } })).status).toBe(200)
    expect(f.calls).toEqual([])
  })

  test('Kontolöschen: fremdes Abo am selben Kunden bleibt, eigenes ohne Zeile endet', async () => {
    const f = await run('delete-account', { subs: [foreign('sub_fremd'), byPrice('sub_alt'), sub('sub_neu', 'active')], rows: [row('sub_neu', 'active')] })
    expect((await remove(f.serve)).status).toBe(200)
    expect(f.status()).toEqual({ sub_fremd: 'active', sub_alt: 'canceled', sub_neu: 'canceled' })
    expect(f.logged.map((l) => l.p_event)).toEqual(['account_deleted'])
    expect(JSON.stringify(f.logged), 'nur der Fingerabdruck').not.toContain('"u1"')
  })
})

test.describe('Teaminhaber', () => {
  test('mit weiteren Mitgliedern wird nichts angefasst, auch kein Abo', async () => {
    const f = await run('delete-account', { teamOthers: 1, subs: [sub('sub_1', 'active')], rows: [row('sub_1', 'active')] })
    const answer = await remove(f.serve)
    expect([answer.status, await answer.json()]).toEqual([409, { error: 'team_has_members' }])
    expect([f.state.deleted, f.status()]).toEqual([false, { sub_1: 'active' }])
  })

  test('ohne Teamtabellen wird wie bisher gelöscht', async () => {
    expect((await remove((await run('delete-account', { noTeamTable: true })).serve)).status).toBe(200)
  })
})

test.describe('Anmeldekonto löschen', () => {
  test('der Vermerk steht, bevor die erste Datei entfernt wird', async () => {
    const f = await run('delete-account', {})
    await remove(f.serve)
    expect(f.order.filter((n) => ['delete_account_data', 'vermerk', 'dateien'].includes(n)).slice(0, 3)).toEqual(['delete_account_data', 'vermerk', 'dateien'])
  })

  test('ein einzelner Fehler des Anmeldedienstes wird wiederholt', async () => {
    const f = await run('delete-account', { authErrors: 1 })
    expect((await remove(f.serve)).status).toBe(200)
  })

  test('gibt es den Eintrag schon nicht mehr (zweites Fenster), ist es erledigt und kein Fehler', async () => {
    const f = await run('delete-account', { authGone: true })
    expect((await remove(f.serve)).status).toBe(200)
  })

  test('bleibt er bestehen, heisst es nicht «erledigt», und ein zweiter Anlauf gelingt', async () => {
    const f = await run('delete-account', { authErrors: 3 })
    const first = await remove(f.serve)
    expect([first.status, (await first.json()).error]).toEqual([500, 'auth_delete_failed'])
    expect(f.flags, 'andere Geräte erfahren, dass die Daten weg sind').toEqual([{ app_metadata: { data_deleted: true } }])
    expect((await remove(f.serve)).status).toBe(200)
  })
})

test.describe('Löschvermerk', () => {
  test('lässt er sich nicht schreiben, wird bei eingerichtetem Bezahlen nichts gelöscht', async () => {
    const f = await run('delete-account', { markFails: true })
    const answer = await remove(f.serve)
    expect([answer.status, await answer.json()]).toEqual([500, { error: 'delete_failed' }])
    expect(f.state.deleted).toBe(false)
  })

  test('ohne Bezahlen hängt das Löschen nicht an ihm', async () => {
    const f = await run('delete-account', { markFails: true, key: '' })
    expect((await remove(f.serve)).status).toBe(200)
    expect(f.state.deleted).toBe(true)
  })
})

test.describe('Stripe gestört beim Löschen', () => {
  for (const [label, fault] of [['antwortet mit Fehler', { down: 'GET' }], ['nicht erreichbar', { offline: true }]] as const) {
    test(`${label}: ehrliche Antwort, nichts gelöscht, der zweite Versuch genügt`, async () => {
      const f = await run('delete-account', { subs: [sub('sub_1', 'active')], rows: [row('sub_1', 'active')], ...fault })
      const first = await remove(f.serve)
      expect([first.status, await first.json()]).toEqual([502, { error: 'billing_cancel_failed' }])
      expect(f.state.deleted).toBe(false)
      expect(f.logged.map((l) => l.p_event), 'nur der Hinweis an den Betreiber').toEqual(['account_deletion_blocked'])
      f.online()
      expect((await remove(f.serve)).status).toBe(200)
      expect(f.status()).toEqual({ sub_1: 'canceled' })
    })
  }

  test('bricht es zwischen zwei Abos ab, bleibt das Anmeldekonto, die Antwort sagt es, und der zweite Versuch beendet den Rest', async () => {
    const f = await run('delete-account', { subs: [sub('sub_1', 'active'), sub('sub_2', 'active')], rows: [row('sub_1', 'active'), row('sub_2', 'active')], down: 'DELETE subscriptions/sub_2' })
    // Seit dem Serverschutz gehen die Daten vor dem Abo (docs/sprint/SERVERSCHUTZ.md): Was bleibt, ist der Weg zum zweiten Anlauf.
    const erste = await remove(f.serve)
    expect([erste.status, await erste.json()]).toEqual([502, { error: 'auth_delete_failed', billing: 'cancel_failed', data_deleted: true, subscriptions_ended: true }])
    expect(f.state).toEqual({ deleted: true, accountGone: false })
    expect(f.status()).toEqual({ sub_1: 'canceled', sub_2: 'active' })
    f.online()
    expect((await remove(f.serve)).status).toBe(200)
    expect(f.state.accountGone).toBe(true)
    expect(f.status()).toEqual({ sub_1: 'canceled', sub_2: 'canceled' })
  })
})

const kasse = (serve: (req: Request) => Promise<Response>, body: unknown) => serve(new Request('http://f/create-checkout', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify(body) }))
const plus = { plan: 'plus', interval: 'yearly' }
const offen = (sessions: Map<string, { id: string; status: string }>) => [...sessions.values()].filter((s) => s.status === 'open').map((s) => s.id)

test.describe('Ein Kunde, eine offene Kasse, kein zweites Abo (ZK-1)', () => {
  test('die zweite Kasse schliesst die erste, beide für denselben Kunden', async () => {
    const f = await run('create-checkout', {})
    expect((await kasse(f.serve, plus)).status).toBe(200)
    expect((await kasse(f.serve, { plan: 'plus', interval: 'yearly' })).status).toBe(200)
    expect(offen(f.sessions)).toEqual(['cs_2'])
    expect(new Set([...f.sessions.values()].map((s) => s.customer)).size).toBe(1)
  })

  test('zwei gleichzeitige Aufrufe: genau eine Kasse bleibt offen', async () => {
    const f = await run('create-checkout', {})
    const both = await Promise.all([kasse(f.serve, plus), kasse(f.serve, plus)])
    expect(offen(f.sessions)).toHaveLength(1)
    expect(both.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(1)
  })

  test('bezahlt, aber noch ohne Zeile: keine neue Kasse', async () => {
    const f = await run('create-checkout', { subs: [sub('sub_1', 'active')], customers: ['cus_1'] })
    const res = await kasse(f.serve, plus)
    expect([res.status, (await res.json()).error]).toEqual([409, 'already_owned'])
    expect(f.sessions.size).toBe(0)
  })

  test('Anbieter lässt sich nicht lesen: keine Kasse', async () => {
    const f = await run('create-checkout', { down: 'GET' })
    expect((await kasse(f.serve, plus)).status).toBe(502)
    expect(f.sessions.size).toBe(0)
  })

  test('der Webhook hält ein zweites laufendes Abo fest und beendet nichts', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_1', 'active'), sub('sub_2', 'active')] })
    expect((await hook(f.serve, { mode: 'subscription', subscription: 'sub_2' })).status).toBe(200)
    expect(f.logged).toEqual([{ p_event: 'billing_duplicate_subscription', p_detail: { subscriptions: 'sub_1,sub_2', customers: 'cus_1' } }])
    expect(f.status()).toEqual({ sub_1: 'active', sub_2: 'active' })
  })

  test('Konto löschen: offene Kassen zu, auch ein Kunde ohne Zeile; Dateien weg, fremde bleiben', async () => {
    const f = await run('delete-account', { subs: [sub('sub_1', 'active')], customers: ['cus_1'] })
    f.sessions.set('cs_1', { id: 'cs_1', status: 'open', created: 1, customer: 'cus_1', metadata: { user_id: 'u1', product: 'athlete_plus' } })
    expect((await remove(f.serve)).status).toBe(200)
    expect([offen(f.sessions), f.status()]).toEqual([[], { sub_1: 'canceled' }])
    expect(f.removedFiles).toEqual(['avatars/u1.png', 'branding/u1/u1.datei', 'reports/ath1/ath1.datei'])
  })
})

test.describe('Ungültige Angaben an der Kasse (ZK-2)', () => {
  for (const body of [null, 5, { plan: '__proto__', interval: 'yearly' }, { plan: 'constructor', interval: 'yearly' }]) {
    test(JSON.stringify(body), async () => {
      const f = await run('create-checkout', {})
      expect((await kasse(f.serve, body)).status).toBe(400)
    })
  }
})

// Seit dem Serverschutz sperrt `delete_account_data` das Konto selbst, in derselben Transaktion (Migration 20261224140000).
test.describe('Löschschutz: Sperre und Löschen in einem Schritt', () => {
  test('die Datenbank sperrt vor dem Löschen, die Function braucht keine eigene Anfrage', async () => {
    const sql = readFileSync('supabase/migrations/20261224140000_account_deletion_guard.sql', 'utf8')
    const rumpf = sql.slice(sql.indexOf('function public.delete_account_data(')).split('$function$')[1]
    expect(rumpf.indexOf('perform public.begin_account_deletion(p_user_id)')).toBeGreaterThan(0)
    expect(rumpf.indexOf('perform public.begin_account_deletion(p_user_id)')).toBeLessThan(rumpf.indexOf('delete from'))
    const f = await run('delete-account', {})
    expect((await remove(f.serve)).status).toBe(200)
    expect(f.rpcs.filter((n) => n !== 'log_security_event')).toEqual(['delete_account_data'])
    expect(f.state).toEqual({ deleted: true, accountGone: true })
  })

  test('Verklemmung oder abgelaufene Frist: der nächste Anlauf löscht vollständig', async () => {
    const f = await run('delete-account', { dataErrors: ['40P01', '57014'] })
    expect((await remove(f.serve)).status).toBe(200)
    expect(f.state).toEqual({ deleted: true, accountGone: true })
  })

  for (const [label, dataErrors] of [['die Verklemmung bleibt', ['40P01', '40P01', '40P01', '40P01']], ['ein anderer Fehler', ['42501']]] as const) {
    test(`${label}: nichts löschen, das Abo läuft weiter`, async () => {
      const f = await run('delete-account', { subs: [sub('sub_1', 'active')], rows: [row('sub_1', 'active')], dataErrors: [...dataErrors] })
      const res = await remove(f.serve)
      expect([res.status, (await res.json()).error]).toEqual([500, 'delete_failed'])
      expect([f.state, f.removedFiles, f.status()]).toEqual([{ deleted: false, accountGone: false }, [], { sub_1: 'active' }])
    })
  }

  test('Abo nicht beendet: das Anmeldekonto bleibt, und der zweite Versuch genügt', async () => {
    const f = await run('delete-account', { subs: [sub('sub_1', 'active')], rows: [row('sub_1', 'active')], down: 'DELETE' })
    expect((await remove(f.serve)).status).toBe(502)
    expect([f.state.accountGone, f.status()]).toEqual([false, { sub_1: 'active' }])
    f.online()
    expect((await remove(f.serve)).status).toBe(200)
    expect([f.state.accountGone, f.status()]).toEqual([true, { sub_1: 'canceled' }])
  })
})

const ereignis = async (serve: (req: Request) => Promise<Response>, type: string, id: string) => {
  const raw = JSON.stringify({ type, data: { object: { id, customer: 'cus_1', metadata: { user_id: 'u1', product: 'athlete_plus' } } } })
  const t = Math.floor(Date.now() / 1000)
  return serve(new Request('http://f/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': await signForTest(raw, 'wh', t) }, body: raw }))
}

test.describe('Befunde der Gegenprüfung an der Kasse', () => {
  test('M1: lässt sich die alte Kasse nicht schliessen, gibt es keine neue', async () => {
    const f = await run('create-checkout', { down: 'POST checkout/sessions/cs_1/expire' })
    expect((await kasse(f.serve, plus)).status).toBe(200)
    const second = await kasse(f.serve, plus)
    expect([second.status, await second.json()]).toEqual([409, { error: 'checkout_failed' }])
    expect(offen(f.sessions)).toEqual(['cs_1'])
  })

  test('M2: endet das eingetragene Abo, geht die Zeile auf das weiter bezahlte über', async () => {
    const f = await run('stripe-webhook', { subs: [sub('sub_a', 'active'), sub('sub_b', 'active')], rows: [row('sub_a', 'active')] })
    await ereignis(f.serve, 'customer.subscription.updated', 'sub_b')
    expect(f.db.map((r) => r.stripe_subscription_id)).toEqual(['sub_a'])
    f.stripe.get('sub_a')!.status = 'canceled'
    expect((await ereignis(f.serve, 'customer.subscription.deleted', 'sub_a')).status).toBe(200)
    expect(f.db.map((r) => [r.stripe_subscription_id, r.status])).toEqual([['sub_b', 'active']])
    expect(f.status().sub_b).toBe('active')
  })

  const termin = { plan: 'termin', interval: 'once' }
  const bezahlt = (intent: string, refunded = false) => ({ id: 'cs_1', status: 'complete', created: 1, customer: 'cus_1', mode: 'payment', metadata: { user_id: 'u1', product: 'athlete_termin' }, payment_intent: { status: intent, latest_charge: { refunded } } })
  for (const [label, intent, refunded, status] of [['bezahlt', 'succeeded', false, 409], ['Lastschrift läuft', 'processing', false, 409], ['Lastschrift gescheitert', 'requires_payment_method', false, 200], ['erstattet', 'succeeded', true, 200]] as const) {
    test(`M3: Termin ${label}, noch ohne Zeile: ${status}`, async () => {
      const f = await run('create-checkout', { customers: ['cus_1'] })
      f.sessions.set('cs_1', bezahlt(intent, refunded))
      expect((await kasse(f.serve, termin)).status).toBe(status)
    })
  }

  test('429 beim Schliessen einer offenen Kasse: das Anmeldekonto bleibt, die Antwort sagt es', async () => {
    const f = await run('delete-account', { customers: ['cus_1'], down: 'POST checkout/sessions/cs_1/expire', downStatus: 429 })
    f.sessions.set('cs_1', { id: 'cs_1', status: 'open', created: 1, customer: 'cus_1', metadata: { user_id: 'u1', product: 'athlete_plus' } })
    const res = await remove(f.serve)
    expect([res.status, await res.json()]).toEqual([502, { error: 'auth_delete_failed', billing: 'cancel_failed', data_deleted: true }])
    expect(f.state.accountGone).toBe(false)
  })
})
