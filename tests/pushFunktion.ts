import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'

/**
 * Die Edge Function `push` im Prüflauf: derselbe Quelltext, aber mit einem Versand, der nur mitschreibt, und mit einer
 * Datenbank nach Wahl. Kein Prüffall. Es geht nie etwas hinaus.
 */

export type Row = Record<string, unknown>
export interface Sendung { endpoint: string; title: string }
const GEHEIM = 'cron-geheimnis-im-prueflauf'

export async function pushFunktion(fetchDb: typeof fetch, url = 'http://127.0.0.1:1', key = 'dienst') {
  const dir = mkdtempSync(join(tmpdir(), 'push-'))
  const out = join(dir, 'push.cjs')
  await build({
    entryPoints: [resolve('supabase/functions/push/index.ts')], outfile: out, bundle: true, platform: 'node', format: 'cjs', logLevel: 'silent',
    plugins: [{
      name: 'deno',
      setup(b) {
        b.onResolve({ filter: /^https:\/\/esm\.sh\/@supabase/ }, () => ({ path: createRequire(resolve('package.json')).resolve('@supabase/supabase-js') }))
        b.onResolve({ filter: /^npm:web-push/ }, () => ({ path: 'web-push', namespace: 'stumm' }))
        b.onLoad({ filter: /.*/, namespace: 'stumm' }, () => ({ contents: 'module.exports = { setVapidDetails() {}, sendNotification: (...a) => globalThis.__senden(...a) }' }))
      },
    }],
  })
  const gesendet: Sendung[] = []
  /** Mehr Sendungen schafft der Lauf nicht: dann bleibt er stehen, wie eine Function, deren Zeit um ist. */
  const grenze = { sendungen: Infinity }
  let handler: (req: Request) => Promise<Response>
  const env: Record<string, string> = { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SUPABASE_ANON_KEY: key }
  const Deno = { env: { get: (k: string) => env[k] }, serve: (h: typeof handler) => { handler = h } }
  const senden = (sub: { endpoint: string }, body: string) => {
    if (gesendet.length >= grenze.sendungen) return new Promise(() => {})
    gesendet.push({ endpoint: sub.endpoint, title: (JSON.parse(body) as { title: string }).title })
    return Promise.resolve()
  }
  const netz: typeof fetch = async (input, init) => {
    const u = String(input instanceof Request ? input.url : input)
    if (!u.startsWith(url)) throw new TypeError('nichts geht hinaus')
    if (u.endsWith('/rpc/push_config')) return Response.json({ vapid_public: 'x', vapid_private: 'x', cron_secret: GEHEIM })
    if (u.endsWith('/rpc/is_analytics_admin')) return Response.json(true)
    if (u.endsWith('/auth/v1/user')) return Response.json({ id: '00000000-0000-4000-8000-0000000000ad', aud: 'authenticated' })
    return fetchDb(input, init)
  }
  new Function('module', 'exports', 'require', 'Deno', 'fetch', 'globalThis', readFileSync(out, 'utf-8'))(
    { exports: {} }, {}, createRequire(resolve('package.json')), Deno, netz, Object.assign(Object.create(globalThis) as object, { __senden: senden, fetch: netz }),
  )
  rmSync(dir, { recursive: true })
  const ruf = async (action: string, mehr: Row = {}) => {
    const r = await handler(new Request('http://x/push', { method: 'POST', headers: { 'x-cron-secret': GEHEIM, Authorization: 'Bearer t' }, body: JSON.stringify({ action, ...mehr }) }))
    return { status: r.status, body: (await r.json()) as Row }
  }
  return { ruf, gesendet, grenze }
}
