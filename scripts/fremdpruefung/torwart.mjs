// torwart.mjs <arbeitsbaum> <port>: führt die Edge Functions eines Stands in Node aus, wenn die Edge-Laufzeit lokal fehlt.
// Davor der lokale Stapel (127.0.0.1:54321), ZUGANG=<zugang.env>, Zahlungsanbieter nachgestellt auf 12111. Aus dem Ordner starten, der node_modules hat.
import { build } from 'esbuild'; import { createServer } from 'node:http'; import { createHmac } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url'
const [baum, port] = process.argv.slice(2), API = 'http://127.0.0.1:54321'
const secret = execFileSync('docker', ['exec', 'supabase_auth_projekt', 'printenv', 'GOTRUE_JWT_SECRET'], { encoding: 'utf8' }).trim()
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), kopf = `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ role: 'service_role', iss: 'supabase-demo', iat: 1, exp: 4102444800 })}`
const service = `${kopf}.${createHmac('sha256', secret).update(kopf).digest('base64url')}`
import { readFileSync } from 'node:fs'
const zug = Object.fromEntries(readFileSync(process.env.ZUGANG, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)))
const E = { SUPABASE_URL: API, SUPABASE_ANON_KEY: zug.ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: service, STRIPE_SECRET_KEY: 'sk_test_nachgestellt', STRIPE_WEBHOOK_SECRET: 'whsec_nachgestellt', STRIPE_PRICE_ATHLETE_TERMIN_ONCE: 'price_termin' }
for (const p of ['ATHLETE_PLUS', 'ATHLETE_PRO', 'COACH_START', 'COACH_TEAM', 'COACH_PRO']) E[`STRIPE_PRICE_${p}_YEARLY`] = `price_${p.toLowerCase()}_y`
const H = {}
const echt = globalThis.fetch
globalThis.fetch = (u, o) => { const s = String(u?.url ?? u); if (!/^http:\/\/127\.0\.0\.1:/.test(s)) throw new Error('nur lokal: ' + s); return echt(u, o) }
for (const n of ['create-checkout', 'change-plan', 'stripe-webhook', 'billing-portal', 'delete-account']) {
  globalThis.Deno = { env: { get: (k) => E[k] }, serve: (h) => { H[n] = h } }
  const out = `${process.cwd()}/bau-${port}/${n}.mjs`
  await build({ entryPoints: [`${baum}/supabase/functions/${n}/index.ts`], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', nodePaths: [`${baum}/node_modules`],
    plugins: [{ name: 'um', setup(x) { x.onResolve({ filter: /^https:\/\/esm\.sh\/@supabase/ }, () => x.resolve('@supabase/supabase-js', { resolveDir: baum, kind: 'import-statement' })); x.onLoad({ filter: /_shared\/stripe\.ts$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replaceAll('https://api.stripe.com/v1/', 'http://127.0.0.1:12111/v1/'), loader: 'ts' })) } }] })
  await import(pathToFileURL(out).href)
}
createServer(async (q, r) => {
  const teile = []; for await (const c of q) teile.push(c); const body = teile.length ? Buffer.concat(teile) : undefined
  const headers = { ...q.headers }; for (const k of ['host', 'connection', 'content-length', 'transfer-encoding']) delete headers[k]
  const fn = q.url.match(/^\/functions\/v1\/([\w-]+)/)?.[1]
  try {
    const a = fn ? await H[fn](new Request(`http://127.0.0.1:${port}${q.url}`, { method: q.method, headers, body })) : await echt(API + q.url, { method: q.method, headers, body })
    const h = Object.fromEntries([...a.headers].filter(([k]) => !/^(content-encoding|content-length|transfer-encoding|connection)$/.test(k)))
    r.writeHead(a.status, h); r.end(Buffer.from(await a.arrayBuffer()))
  } catch (e) { console.error(fn, e); r.writeHead(500); r.end('{}') }
}).listen(Number(port), '127.0.0.1', () => console.log('steht', baum))
