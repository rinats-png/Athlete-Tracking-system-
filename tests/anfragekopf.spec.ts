import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { build } from 'vite'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import { CLIENT_INFO } from '../src/lib/supabase/client'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/**
 * Der Kopf, an dem der Server die Fassung der App erkennt (`CLIENT_INFO` in
 * `lib/supabase/client.ts`), und ob die Edge Functions die Köpfe der App
 * überhaupt annehmen.
 */

const INFO = `kydon-schema/${CURRENT_SCHEMA_VERSION}`

test('die Schemanummer steht auf jeder Anfrage an Daten, Anmeldung und Functions, sonst nichts', async ({ browser }) => {
  test.setTimeout(90_000)
  const { page, context } = await device(browser, new FakeServer(), filledStore(), { 'kydon.push.v1': JSON.stringify({ user: USER, endpoint: 'https://push.invalid/1' }) })
  await context.route('**/functions/v1/**', (route) => route.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"unauthorized"}' }))
  const sent: { what: string; info: string | undefined }[] = []
  context.on('request', (r) => {
    const url = new URL(r.url())
    if (url.hostname.endsWith('.supabase.co') && r.method() !== 'OPTIONS') sent.push({ what: `${r.method()} ${url.pathname}`, info: r.headers()['x-client-info'] })
  })
  await syncRun(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('delete-account').click()
  await page.getByTestId('delete-account-confirm').click()
  await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible()
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(page.getByLabel('E-Mail')).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => sent.map((s) => s.what)).toContain('POST /auth/v1/logout')

  const seen = sent.map((s) => s.what).join('\n')
  expect(seen).toMatch(/GET \/rest\/v1\//)
  expect(seen).toContain('POST /functions/v1/delete-account')
  expect(seen, 'diese eine geht am Client vorbei').toContain('DELETE /rest/v1/push_subscriptions')
  expect(sent.filter((s) => s.info !== INFO)).toEqual([])
})

/** Der Handler einer Function, wie Deno ihn aufriefe: ohne vorgeschaltete Schnittstelle, die Voranfragen selbst beantwortet. */
async function handler(name: string): Promise<(req: Request) => Promise<Response>> {
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, minify: false, ssr: `supabase/functions/${name}/index.ts`, rollupOptions: { output: { format: 'cjs' } } },
    ssr: { noExternal: true },
    plugins: [{
      name: 'fern',
      enforce: 'pre',
      resolveId: (id) => (/^(https:|npm:)/.test(id) ? '\0fern' : null),
      load: (id) => (id === '\0fern' ? 'export const createClient = () => { throw new Error("hier ohne Datenbank") }; export default {}' : null),
    }],
  }) as { output: { code?: string }[] }
  let serve: ((req: Request) => Promise<Response>) | null = null
  new Function('Deno', out.output[0].code!)({ env: { get: () => undefined }, serve: (h: typeof serve) => { serve = h } })
  return serve!
}

/** Alle Functions, die die App über den Client aufruft. */
function invoked(dir = 'src'): string[] {
  const found = readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return invoked(path)
    return /\.tsx?$/.test(name) ? [...readFileSync(path, 'utf8').matchAll(/functions\s*\.invoke\(\s*['"`]([\w-]+)/g)].map((m) => m[1]) : []
  })
  return [...new Set(found)].sort()
}

test.describe('Jede Function nimmt die Köpfe an, die die App ihr schickt', () => {
  /** Was der Client bei einem Aufruf wirklich mitschickt. */
  async function sentHeaders(): Promise<string[]> {
    let names: string[] = []
    const client = createClient('https://pruefung.supabase.co', 'schluessel', {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: CLIENT_INFO, fetch: async (_url, init) => { names = [...new Headers(init?.headers).keys()]; return new Response('{}') } },
    })
    await client.functions.invoke('irgendeine', { body: { a: 1 } })
    return names.sort()
  }

  test('es sind die bekannten Functions und Köpfe', async () => {
    expect(invoked()).toEqual(['billing-portal', 'change-plan', 'create-checkout', 'delete-account', 'phrase', 'push'])
    expect(await sentHeaders()).toEqual(['apikey', 'authorization', 'content-type', 'x-client-info'])
  })

  for (const name of invoked()) {
    test(`${name}: die Antwort auf die Voranfrage erlaubt sie, und nur der eigenen Herkunft`, async () => {
      const serve = await handler(name)
      const ask = async (origin: string) => {
        const answer = await serve(new Request(`https://pruefung.supabase.co/functions/v1/${name}`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' } }))
        const list = (header: string) => (answer.headers.get(header) ?? '').toLowerCase().split(',').map((h) => h.trim())
        return { ok: answer.ok, origin: answer.headers.get('Access-Control-Allow-Origin'), headers: list('Access-Control-Allow-Headers'), methods: list('Access-Control-Allow-Methods') }
      }
      const own = await ask('https://kydon.app')
      expect([own.ok, own.origin]).toEqual([true, 'https://kydon.app'])
      expect(own.methods).toContain('post')
      expect((await sentHeaders()).filter((h) => !own.headers.includes(h)), 'der Browser bräche den Aufruf ab').toEqual([])
      expect((await ask('https://fremd.example')).origin).toBeNull()
    })
  }
})
