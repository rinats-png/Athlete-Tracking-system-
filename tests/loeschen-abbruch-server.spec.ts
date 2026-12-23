import { expect, test } from '@playwright/test'
import { build } from 'vite'

/**
 * KL-1: Bricht die Löschung nach den Daten ab (`auth_delete_failed`), darf nichts weiterwirken, was nur mit dem
 * Anmeldekonto fiele — Kalender-Abo unter geheimer Adresse, Push, Gesundheitsverbindungen, ein leeres Team.
 * Nachgebauter Server, nichts geht nach aussen.
 */
type Row = Record<string, unknown>
const WIRKT = ['calendar_feeds', 'push_subscriptions', 'push_due', 'push_agenda', 'push_training', 'push_prefs', 'health_connections']

async function run({ authFails = false, joins = false, missing = [] as string[], paid = false, dataFails = false, checkout = false, listFails = false, oldSub = false, searchFails = false } = {}) {
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, minify: false, ssr: 'supabase/functions/delete-account/index.ts', rollupOptions: { output: { format: 'cjs' } } },
    ssr: { noExternal: true },
    plugins: [{ name: 'fern', enforce: 'pre', resolveId: (id) => (/^(https:|npm:)/.test(id) ? '\0fern' : null), load: (id) => (id === '\0fern' ? 'export const createClient = (...a) => __client(...a)' : null) }],
  }) as { output: { code?: string }[] }
  const db: Record<string, Row[]> = { teams: [{ id: 't1', owner_id: 'u1' }], team_members: [{ team_id: 't1', user_id: 'u1' }], team_invites: [{ team_id: 't1' }] }
  const env: Record<string, string> = { SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'a' }
  if (paid) {
    db.entitlements = [{ user_id: 'u1', status: 'active', stripe_subscription_id: 'sub_1', stripe_customer_id: 'cus_1' }]
    env.STRIPE_SECRET_KEY = 'sk_test_nachbau'
  }
  // Die Kasse dieses Stands legt keinen Kunden an: offene und eben bezahlte Kassen tragen nur die Konto-Kennung.
  if (checkout || oldSub) env.STRIPE_SECRET_KEY = 'sk_test_nachbau'
  const sessions = {
    open: [{ id: 'cs_offen', metadata: { user_id: 'u1' } }, { id: 'cs_fremd', metadata: { user_id: 'u2' } }],
    complete: [{ id: 'cs_bezahlt', subscription: 'sub_neu', metadata: { user_id: 'u1' } }, { id: 'cs_anderer', subscription: 'sub_fremd', metadata: { user_id: 'u2' } }],
  }
  const expired: string[] = []
  const marks: string[] = []
  const ended: string[] = []
  const stripe = async (url: string, init?: { method?: string }) => {
    if (init?.method === 'DELETE') ended.push(url)
    if (init?.method === 'POST') expired.push(url.split('/').at(-2)!)
    // Ein älteres Abo, das weder eine Zeile noch eine junge Kasse noch einen gekennzeichneten Kunden hat.
    if (url.includes('/subscriptions/search')) {
      if (searchFails) return new Response('{}', { status: 500 })
      const second = url.includes('page=zwei')
      const data = !oldSub ? [] : second ? [{ id: 'sub_alt', status: 'active', metadata: { user_id: 'u1' } }] : [{ id: 'sub_fremd', status: 'active', metadata: { user_id: 'u2' } }]
      return new Response(JSON.stringify({ data, has_more: oldSub && !second, next_page: 'zwei' }), { status: 200 })
    }
    const list = /checkout\/sessions\?status=(open|complete)/.exec(url)?.[1] as 'open' | 'complete' | undefined
    if (checkout && list && !url.includes('customer=')) {
      if (listFails) return new Response('{}', { status: 500 })
      return new Response(JSON.stringify({ data: sessions[list], has_more: false }), { status: 200 })
    }
    if (checkout && url.includes('/subscriptions/sub_neu')) return new Response(JSON.stringify({ id: 'sub_neu', status: 'active', metadata: { user_id: 'u1' } }), { status: 200 })
    return new Response(JSON.stringify(url.includes('/subscriptions/') ? { id: 'sub_1', status: 'active' } : { data: [] }), { status: 200 })
  }
  for (const t of WIRKT) db[t] = [{ user_id: 'u1' }, { user_id: 'u2' }]
  const state = { dataDeleted: false }
  const client = () => ({
    from: (table: string) => {
      const where: [string, unknown, boolean][] = []
      let remove = false
      let single = false
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'limit', 'is', 'in', 'order']) chain[m] = () => chain
      chain.eq = (k: string, v: unknown) => (where.push([k, v, false]), chain)
      chain.neq = (k: string, v: unknown) => (where.push([k, v, true]), chain)
      chain.delete = () => ((remove = true), chain)
      chain.maybeSingle = () => ((single = true), chain)
      chain.then = (done: (v: unknown) => unknown) => {
        if (missing.includes(table)) return done({ data: null, error: { code: 'PGRST205', message: 'fehlt' } })
        const rows = db[table] ?? []
        const hit = rows.filter((r) => where.every(([k, v, not]) => (r[k] === v) !== not))
        // Der Vermerk wird zurückgelesen; welchen Fingerabdruck er trägt, ist hier gleich.
        if (table === 'security_events') return done({ data: [{ id: 1 }], error: null })
        if (remove) db[table] = rows.filter((r) => !hit.includes(r))
        // Jemand nimmt die Einladung an, während die Funktion bei den Abos ist.
        if (joins && table === 'entitlements') db.team_members.push({ team_id: 't1', user_id: 'u3' })
        return done({ data: single ? (hit[0] ?? null) : hit, error: null })
      }
      return chain
    },
    storage: { from: () => ({ list: async () => ({ data: [], error: null }), remove: async () => ({ error: null }) }) },
    rpc: async (fn: string, args?: { p_event?: string }) => (args?.p_event && marks.push(args.p_event), fn === 'delete_account_data' && dataFails ? { data: null, error: { message: 'weg' } } : fn === 'delete_account_data' ? ((state.dataDeleted = true), { data: {}, error: null }) : { data: {}, error: null }),
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }),
      admin: {
        updateUserById: async () => ({ error: null }),
        deleteUser: async () => ({ error: authFails ? { message: 'weg' } : null }),
        getUserById: async () => ({ error: null }),
      },
    },
  })
  let serve!: (req: Request) => Promise<Response>
  new Function('__client', 'Deno', 'console', 'fetch', out.output[0].code!)(client, { env: { get: (k: string) => env[k] }, serve: (f: typeof serve) => (serve = f) }, { log() {}, error() {}, warn() {} }, stripe)
  const res = await serve(new Request('http://f/delete-account', { method: 'POST', headers: { Authorization: 'Bearer t' } }))
  return { status: res.status, body: (await res.json()) as { error?: string; subscriptions_ended?: boolean }, db, state, ended, expired, marks }
}

const fremdOderWeg = (rows: Row[]) => rows.filter((r) => r.user_id !== 'u2')

test('Abbruch beim Anmeldekonto: Kalender-Abo, Push, Verbindungen und das eigene Team wirken nicht weiter', async () => {
  const f = await run({ authFails: true })
  expect([f.status, f.body.error]).toEqual([500, 'auth_delete_failed'])
  for (const t of WIRKT) expect([t, fremdOderWeg(f.db[t]), f.db[t].length]).toEqual([t, [], 1])
  expect([f.db.teams, f.db.team_invites]).toEqual([[], []])
})

test('fehlt eine der Tabellen, läuft die Löschung durch', async () => {
  const f = await run({ missing: ['calendar_feeds', 'push_training', 'teams'] })
  expect(f.status).toBe(200)
})

test('tritt während der Löschung jemand dem Team bei, wird nichts gelöscht', async () => {
  const f = await run({ joins: true })
  expect([f.status, f.body.error, f.state.dataDeleted]).toEqual([409, 'team_has_members', false])
  expect(f.db.calendar_feeds.length).toBe(2)
})

test('spätes 409 nach beendeten Abos: die Antwort sagt es', async () => {
  const f = await run({ joins: true, paid: true })
  expect([f.status, f.ended.length, f.body.subscriptions_ended]).toEqual([409, 1, true])
  expect((await run({ joins: true })).body.subscriptions_ended).toBeUndefined()
})

test('Fehler beim Löschen der Daten nach beendetem Abo: die Antwort sagt es', async () => {
  const f = await run({ dataFails: true, paid: true })
  expect([f.status, f.body.error, f.body.subscriptions_ended]).toEqual([500, 'delete_failed', true])
})

test('offene und eben bezahlte Kasse ohne Kunden: beides endet mit der Löschung, Fremdes bleibt', async () => {
  const f = await run({ checkout: true })
  expect(f.status).toBe(200)
  expect(f.expired).toEqual(['cs_offen'])
  expect(f.ended.map((u) => u.split('/').at(-1))).toEqual(['sub_neu'])
})

test('sind die Kassen nicht lesbar, wird nichts gelöscht', async () => {
  const f = await run({ checkout: true, listFails: true })
  expect([f.status, f.body.error, f.state.dataDeleted]).toEqual([502, 'billing_cancel_failed', false])
})

test('spätes 409: kein Löschvermerk für ein Konto, das weiterlebt', async () => {
  expect((await run({ joins: true })).marks).not.toContain('account_deleted')
})

test('älteres Abo ohne Zeile wird über die Konto-Kennung gefunden und beendet', async () => {
  const f = await run({ oldSub: true })
  expect(f.status).toBe(200)
  expect(f.ended.map((u) => u.split('/').at(-1))).toEqual(['sub_alt'])
})

test('ist die Abo-Suche nicht lesbar, wird nichts gelöscht', async () => {
  const f = await run({ oldSub: true, searchFails: true })
  expect([f.status, f.body.error, f.state.dataDeleted]).toEqual([502, 'billing_cancel_failed', false])
})
