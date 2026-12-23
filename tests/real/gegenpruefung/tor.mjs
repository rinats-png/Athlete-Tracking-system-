// Vor dem zweiten Stapel: /auth und /rest wie Kong, /functions ROH an die Edge Runtime (Voranfrage und Antwortköpfe unverändert).
// Dazu ein nachgestellter Zahlungsanbieter auf Port 443. Störungen über /__stoerung {ziel, status|zu}.
import http from 'node:http'; import https from 'node:https'; import { readFileSync } from 'node:fs'
const Z = JSON.parse(readFileSync('ziele.json')); const GW = process.argv[2]
let stoer = {}, abos = {}, ruf = []
const lies = (r) => new Promise((f) => { const b = []; r.on('data', (d) => b.push(d)); r.on('end', () => f(Buffer.concat(b))) })
const leit = async (q, a) => {
  const body = await lies(q); const u = new URL(q.url, 'http://x')
  if (u.pathname === '/__stand') return a.end(JSON.stringify({ abos, ruf }))
  if (u.pathname === '/__setze') { const s = JSON.parse(body); if (s.stoer) stoer = s.stoer; if (s.abos) abos = s.abos; ruf = []; return a.end('{}') }
  const teil = u.pathname.split('/')[1]; const fn = u.pathname.split('/')[3]
  ruf.push(`${q.method} ${u.pathname}`)
  let ziel, pfad
  if (teil === 'functions') { ziel = Z[`fn ${stoer.stand ?? 'neu'} ${fn}`]; pfad = `/${fn}` } else { ziel = Z[teil]; pfad = u.pathname.replace(/^\/\w+\/v1/, '') + u.search }
  const cors = teil === 'functions' ? {} : { 'access-control-allow-origin': '*', 'access-control-allow-headers': q.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
  if (teil !== 'functions' && q.method === 'OPTIONS') return a.writeHead(200, cors).end()
  const st = Object.entries(stoer).find(([k]) => k !== 'stand' && `${q.method} ${u.pathname}`.includes(k))
  if (st?.[1] === 'abriss') return q.socket.destroy()
  if (st) { a.writeHead(st[1], { ...cors, 'content-type': 'application/json' }); return a.end('{"message":"gestoert","code":"XX000"}') }
  const h = { ...q.headers }; delete h.host; delete h['content-length']; if (teil !== 'functions' && !h.authorization && h.apikey) h.authorization = `Bearer ${h.apikey}`
  const r = http.request({ host: ziel.split(':')[0], port: ziel.split(':')[1], path: pfad, method: q.method, headers: { ...h, 'content-length': body.length } }, (x) => {
    const nachher = Object.entries(stoer).find(([k]) => k.startsWith('danach ') && `${q.method} ${u.pathname}`.includes(k.slice(7)))
    if (nachher) { x.resume(); x.on('end', () => q.socket.destroy()); return }
    const o = { ...x.headers }; for (const k of Object.keys(o)) if (teil !== 'functions' && k.startsWith('access-control')) delete o[k]
    a.writeHead(x.statusCode, { ...o, ...cors }); x.pipe(a) })
  r.on('error', () => a.writeHead(502, cors).end('{"message":"weg"}')); r.end(body)
}
https.createServer({ key: readFileSync('srv.key'), cert: readFileSync('srv.pem') }, leit).listen(54391, '127.0.0.1'); http.createServer(leit).listen(8000, GW); http.createServer(leit).listen(54390, '127.0.0.1')
https.createServer({ key: readFileSync('srv.key'), cert: readFileSync('srv.pem') }, async (q, a) => {
  const body = String(await lies(q)); ruf.push(`STRIPE ${q.method} ${q.url} ${body.slice(0, 300)}`)
  if (stoer.stripe) return a.writeHead(stoer.stripe, { 'content-type': 'application/json' }).end('{"error":{"message":"gestoert"}}')
  // Ein Abo ist ein Status oder ein Gegenstand {status, customer, metadata, preis}.
  const roh = (x) => (typeof abos[x] === 'string' ? { status: abos[x] } : abos[x]); const zeig = (x) => { const o = roh(x); return { id: x, status: o.status, customer: o.customer ?? 'cus_1', metadata: o.metadata ?? {}, items: { data: [{ id: 'si_1', current_period_start: 1766000000, current_period_end: 1797000000, price: { id: o.preis ?? 'price_x', recurring: { interval: 'year' } } }] } } }
  const st = Object.entries(stoer).find(([k]) => k.startsWith('stripe ') && `${q.method} ${q.url}`.includes(k.slice(7)))
  if (st) return a.writeHead(st[1], { 'content-type': 'application/json' }).end('{"error":{"message":"gestoert"}}')
  const kunde = /subscriptions\?customer=([^&]+)/.exec(q.url)?.[1]
  if (kunde) { if (stoer.kundeWeg) return a.writeHead(400, { 'content-type': 'application/json' }).end('{"error":{"code":"resource_missing","param":"customer"}}'); return a.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ data: Object.keys(abos).map(zeig).filter((s) => s.customer === kunde) })) }
  const id = /subscriptions\/([^/?]+)/.exec(q.url)?.[1]
  if (id && !abos[id]) return a.writeHead(404, { 'content-type': 'application/json' }).end('{"error":{"code":"resource_missing"}}')
  if (id && q.method === 'DELETE') { if (typeof abos[id] === 'string') abos[id] = 'canceled'; else abos[id].status = 'canceled' }
  a.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(id ? zeig(id) : { id: 'cs_1', amount_due: 500, url: 'https://nachgestellt.example/kasse' }))
}).listen(443, GW)
