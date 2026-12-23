// Eigener nachgestellter Zahlungsanbieter der Abnahme. Anders als der des Erbauers führt er Kassen
// und Kunden: Jede Kasse ohne bekannten Kunden legt beim Bezahlen einen neuen Kunden an, wie Stripe
// es im Abo-Modus tut. Steuerung: POST /_steuern, Stand: GET /_stand, Bezahlen: POST /_bezahlen.
import http from 'node:http'
const neu = () => ({ kassen: {}, abos: {}, log: [], stoerung: {}, verzug: 0 })
let z = neu()
// Nummern nie doppelt, auch nicht nach dem Zurücksetzen: Die Datenbank behält Zeilen früherer Fälle.
let n = Date.now() % 1e9
const jetzt = () => Math.floor(Date.now() / 1000)
http.createServer((req, res) => {
  let roh = ''
  req.on('data', (c) => (roh += c))
  req.on('end', async () => {
    const url = new URL(req.url, 'http://x'), pfad = url.pathname
    const aus = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
    if (pfad === '/_steuern') { const j = JSON.parse(roh); if (j.neu) z = neu(); Object.assign(z.abos, j.abos ?? {}); if (j.stoerung) z.stoerung = j.stoerung; if ('verzug' in j) z.verzug = j.verzug; return aus(200, {}) }
    if (pfad === '/_stand') return aus(200, z)
    if (pfad === '/_bezahlen') {
      const k = z.kassen[JSON.parse(roh).id], f = k.felder
      n++
      const kunde = f.customer ?? `cus_neu${n}`, id = `sub_neu${n}`
      const meta = Object.fromEntries(Object.entries(f).filter(([a]) => a.startsWith('subscription_data[metadata]')).map(([a, b]) => [a.slice(28, -1), b]))
      z.abos[id] = { id, object: 'subscription', status: 'active', customer: kunde, start_date: jetzt(), metadata: meta, schedule: null, items: { data: [{ id: `si_${n}`, current_period_start: jetzt(), current_period_end: jetzt() + 31536000, price: { id: f['line_items[0][price]'], recurring: { interval: 'year' } } }] } }
      const kopf = Object.fromEntries(Object.entries(f).filter(([a]) => /^metadata\[/.test(a)).map(([a, b]) => [a.slice(9, -1), b]))
      return aus(200, { kasse: { mode: 'subscription', subscription: id, customer: kunde, payment_status: 'paid', metadata: kopf }, abo: z.abos[id] })
    }
    const felder = Object.fromEntries(new URLSearchParams(roh))
    z.log.push({ m: req.method, pfad, felder, idem: req.headers['idempotency-key'] ?? null })
    if (z.verzug) await new Promise((r) => setTimeout(r, z.verzug))
    const st = Object.entries(z.stoerung).find(([k]) => `${req.method} ${pfad}`.startsWith(k))
    if (st) return aus(st[1], { error: { code: 'x', message: 'GEHEIM-anbieterdetail' } })
    if (pfad === '/v1/checkout/sessions') { const id = `cs_${++n}`; z.kassen[id] = { id, felder, status: 'open' }; return aus(200, { id, url: `https://checkout.stripe.example/${id}` }) }
    if (pfad === '/v1/billing_portal/sessions') return aus(200, { url: 'https://billing.stripe.example/p' })
    if (pfad === '/v1/invoices/create_preview') return aus(200, { amount_due: 1234 })
    if (pfad === '/v1/subscriptions' && req.method === 'GET') return aus(200, { data: Object.values(z.abos).filter((a) => a.customer === url.searchParams.get('customer')), has_more: false })
    if (pfad.startsWith('/v1/subscription_schedules')) return aus(200, { id: 'sub_sched_1' })
    if (pfad.startsWith('/v1/payment_intents/')) return aus(200, {})
    const a = z.abos[pfad.split('/')[3]]
    if (!a) return aus(404, { error: { code: 'resource_missing' } })
    if (req.method === 'DELETE') a.status = 'canceled'
    if (req.method === 'POST') { if (felder['items[0][price]']) a.items.data[0].price.id = felder['items[0][price]']; if (felder['metadata[product]']) a.metadata.product = felder['metadata[product]'] }
    aus(200, a)
  })
}).listen(12111, '0.0.0.0')
