// Nachgestellter Zahlungsanbieter für kasse-echt.mjs: Kunden, Kassen (offen, geschlossen, bezahlt) und Abos. Nur lokal.
import http from 'node:http'
let subs = {}, sessions = {}, customers = {}, idem = {}, fail = {}, log = [], n = 0
const send = (res, c, b) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(b)) }
http.createServer((req, res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
  const url = new URL(req.url, 'http://x'), path = url.pathname, m = req.method, cu = url.searchParams.get('customer')
  if (path === '/_set') { const j = JSON.parse(b); if (j.reset) { subs = {}; sessions = {}; customers = {}; idem = {}; fail = {}; log = [] } Object.assign(subs, j.subs || {}); Object.assign(sessions, j.sessions || {}); Object.assign(customers, j.customers || {}); if (j.fail) fail = j.fail; return send(res, 200, {}) }
  if (path === '/_log') return send(res, 200, { subs, sessions, customers, log })
  const f = Object.fromEntries(new URLSearchParams(b)); log.push(`${m} ${path}${path.includes("billing_portal") ? ` ${f.customer}` : ""}`)
  const bad = Object.entries(fail).find(([k]) => `${m} ${path}`.startsWith(k)); if (bad) return send(res, bad[1], { error: { code: 'x' } })
  if (path === '/v1/customers/search') { const u = /user_id'\]:'([^']+)/.exec(url.searchParams.get('query'))?.[1]; return send(res, 200, { data: Object.values(customers).filter((c) => c.user === u) }) }
  if (path === '/v1/customers') { const k = req.headers['idempotency-key']; idem[k] ??= `cus_n${++n}`; customers[idem[k]] = { id: idem[k], user: f['metadata[user_id]'] }; return send(res, 200, customers[idem[k]]) }
  if (path === '/v1/checkout/sessions' && m === 'GET') return send(res, 200, { data: Object.values(sessions).filter((s) => s.customer === cu && s.status === url.searchParams.get('status')) })
  if (path === '/v1/checkout/sessions') { if (!customers[f.customer]) return send(res, 400, { error: { code: 'resource_missing' } }); const id = `cs_${++n}`; sessions[id] = { id, status: 'open', created: Math.floor(Date.now() / 1000), customer: f.customer, metadata: { user_id: f['metadata[user_id]'], product: f['metadata[product]'], app: 'kydon' } }; return send(res, 200, { id, url: `https://kasse.example/${id}` }) }
  let x = path.match(/^\/v1\/checkout\/sessions\/([^/]+)\/expire$/); if (x) { const s = sessions[x[1]]; if (s?.status !== 'open') return send(res, 400, { error: {} }); s.status = 'expired'; return send(res, 200, s) }
  if (path === '/v1/subscriptions') return send(res, 200, { data: Object.values(subs).filter((s) => s.customer === cu) })
  if (path === '/v1/billing_portal/sessions') return send(res, 200, { url: 'https://portal.example' })
  x = path.match(/^\/v1\/subscriptions\/([^/]+)$/); if (x) { const s = subs[x[1]]; if (!s) return send(res, 404, { error: { code: 'resource_missing' } }); if (m === 'DELETE') s.status = 'canceled'; return send(res, 200, s) }
  send(res, 404, {}) }) }).listen(12111, '0.0.0.0')
