// Eigener Nachbau des Zahlungsanbieters für die Fremdprüfung KL-1 (Port 12111). Verhält sich dort wie das Original, wo es zählt:
// Kundensuche über Metadaten, Kassen und Abos nach Kunde gefiltert, eine offene Kasse mit customer_email hat noch keinen Kunden.
import http from 'node:http'
let z = {}
const leer = () => (z = { customers: {}, subs: {}, sessions: {}, log: [], fail: {}, delay: {} })
leer()
const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
http.createServer((req, res) => {
  let b = ''
  req.on('data', (c) => (b += c))
  req.on('end', async () => {
    const u = new URL(req.url, 'http://x'), p = u.pathname, c = u.searchParams.get('customer')
    if (p === '/_set') { const j = JSON.parse(b); if (j.reset) leer(); for (const k of ['customers', 'subs', 'sessions', 'fail', 'delay']) Object.assign(z[k], j[k] ?? {}); return send(res, 200, {}) }
    if (p === '/_log') return send(res, 200, z)
    const f = Object.fromEntries(new URLSearchParams(b)), wer = `${req.method} ${p}`
    z.log.push(wer)
    const d = Object.entries(z.delay).find(([k]) => wer.startsWith(k)); if (d) await new Promise((r) => setTimeout(r, d[1]))
    const x = Object.entries(z.fail).find(([k]) => wer.startsWith(k)); if (x) return send(res, x[1], { error: { code: 'nachgestellt' } })
    if (p === '/v1/customers/search') { const m = [...u.searchParams.get('query').matchAll(/metadata\['(\w+)'\]:'([^']*)'/g)]; return send(res, 200, { data: Object.values(z.customers).filter((k) => m.every(([, n, v]) => k.metadata?.[n] === v)) }) }
    if (p === '/v1/customers' && req.method === 'POST') { const k = req.headers['idempotency-key'], da = Object.values(z.customers).find((x) => k && x.idem === k); if (da) return send(res, 200, da)
      const id = `cus_n${Object.keys(z.customers).length + 1}`, metadata = {}; for (const [n, v] of Object.entries(f)) { const m = n.match(/^metadata\[(\w+)\]$/); if (m) metadata[m[1]] = v }
      z.customers[id] = { id, metadata, idem: k }; return send(res, 200, z.customers[id]) }
    if (p === '/v1/checkout/sessions' && req.method === 'POST') {
      const id = `cs_${Object.keys(z.sessions).length + 1}`, metadata = {}
      for (const [k, v] of Object.entries(f)) { const m = k.match(/^metadata\[(\w+)\]$/); if (m) metadata[m[1]] = v }
      z.sessions[id] = { id, status: 'open', mode: f.mode, customer: f.customer ?? null, customer_email: f.customer_email ?? null, created: Math.floor(Date.now() / 1000), subscription: null, metadata, price: f['line_items[0][price]'] }
      return send(res, 200, { id, url: `https://kasse.example/${id}` })
    }
    if (p === '/v1/checkout/sessions') {
      // Wie das Original: neueste zuerst, höchstens `limit` je Seite, weiter mit `starting_after`, Zeitraum über `created[gte]`.
      const seit = Number(u.searchParams.get('created[gte]') ?? 0), st = u.searchParams.get('status'), nach = u.searchParams.get('starting_after')
      const alle = Object.values(z.sessions).filter((s) => (!c || s.customer === c) && (!st || s.status === st) && (s.created ?? Infinity) >= seit).reverse()
      const ab = nach ? alle.findIndex((s) => s.id === nach) + 1 : 0, n = Number(u.searchParams.get('limit') ?? 10)
      return send(res, 200, { data: alle.slice(ab, ab + n), has_more: alle.length > ab + n })
    }
    let m = p.match(/^\/v1\/checkout\/sessions\/([^/]+)\/expire$/)
    if (m) { const s = z.sessions[m[1]]; if (!s) return send(res, 404, {}); if (s.status !== 'open') return send(res, 400, { error: {} }); s.status = 'expired'; return send(res, 200, s) }
    if (p === '/v1/subscriptions') return send(res, 200, { data: Object.values(z.subs).filter((s) => s.customer === c) })
    m = p.match(/^\/v1\/subscriptions\/([^/]+)$/)
    if (m) { const s = z.subs[m[1]]; if (!s) return send(res, 404, { error: { code: 'resource_missing' } }); if (req.method === 'DELETE') { if (s.status === 'canceled') return send(res, 404, { error: { code: 'resource_missing' } }); s.status = 'canceled' } return send(res, 200, s) }
    send(res, 404, {})
  })
}).listen(12111, '0.0.0.0')
