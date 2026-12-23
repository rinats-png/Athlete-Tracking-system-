// Nachgestellter Zahlungsanbieter. Zustand über /_set, Aufrufprotokoll über /_log.
import http from 'node:http'
let subs = {}, log = [], fail = {}
const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
http.createServer((req, res) => {
  let b = ''
  req.on('data', (c) => (b += c))
  req.on('end', () => {
    const path = req.url.split('?')[0]
    if (path === '/_set') { const j = JSON.parse(b); if (j.reset) { subs = {}; log = []; fail = {} } Object.assign(subs, j.subs || {}); if (j.fail) fail = j.fail; return send(res, 200, {}) }
    if (path === '/_log') return send(res, 200, { log, subs })
    const fields = Object.fromEntries(new URLSearchParams(b))
    log.push({ m: req.method, path, fields })
    const f = Object.entries(fail).find(([k]) => `${req.method} ${path}`.startsWith(k))
    if (f) return send(res, f[1], { error: { code: f[1] === 402 ? 'card_declined' : 'x', message: 'nachgestellt' } })
    if (path === '/v1/checkout/sessions') return send(res, 200, { id: 'cs_1', url: 'https://checkout.stripe.example/cs_1' })
    if (path === '/v1/billing_portal/sessions') return send(res, 200, { url: 'https://billing.stripe.example/p_1' })
    if (path === '/v1/invoices/create_preview') return send(res, 200, { amount_due: 1234 })
    if (req.method === 'GET' && path === '/v1/subscriptions') { const c = new URL(req.url, 'http://x').searchParams.get('customer'); return send(res, 200, { data: Object.values(subs).filter((s) => s.customer === c), has_more: false }) }
    if (path.startsWith('/v1/payment_intents/')) return send(res, 200, { id: path.split('/')[3] })
    if (req.method === 'GET' && path === '/v1/subscriptions') { const c = new URL(req.url, 'http://x').searchParams.get('customer'); return send(res, 200, { data: Object.values(subs).filter((s) => s.customer === c), has_more: false }) }
    if (path.startsWith('/v1/payment_intents/')) return send(res, 200, { id: path.split('/')[3] })
    let m = path.match(/^\/v1\/subscriptions\/([^/]+)$/)
    if (m) {
      const s = subs[m[1]]
      if (!s) return send(res, 404, { error: { code: 'resource_missing' } })
      if (req.method === 'DELETE' && ['canceled', 'incomplete_expired'].includes(s.status)) return send(res, 400, { error: { code: 'already_ended' } })
      if (req.method === 'DELETE' && ['canceled', 'incomplete_expired'].includes(s.status)) return send(res, 400, { error: { code: 'already_ended' } })
      if (req.method === 'DELETE') s.status = 'canceled'
      if (req.method === 'POST' && fields['items[0][price]']) { s.items.data[0].price.id = fields['items[0][price]']; if (fields['metadata[product]']) s.metadata.product = fields['metadata[product]'] }
      return send(res, 200, s)
    }
    if (path.startsWith('/v1/subscription_schedules')) return send(res, 200, { id: 'sub_sched_1' })
    send(res, 404, {})
  })
}).listen(12111, '0.0.0.0')
