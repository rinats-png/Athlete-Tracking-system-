const assert = require('node:assert/strict')
const http = require('node:http')
const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { gzipSync } = require('node:zlib')
const { chromium } = require('playwright')

const dist = path.resolve(process.argv[2] || 'dist')
const mime = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff',
}
const compressible = new Set(['.html', '.js', '.css', '.json', '.svg', '.webmanifest'])
const cache = new Map()
const requests = []

async function asset(url) {
  const relative = url === '/' ? 'index.html' : url.slice(1)
  if (cache.has(relative)) return cache.get(relative)
  const extension = path.extname(relative)
  const bytes = await fs.readFile(path.join(dist, relative))
  const item = { bytes, gzip: compressible.has(extension) ? gzipSync(bytes) : null, extension }
  cache.set(relative, item)
  return item
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost').pathname
    // Listen only on loopback and serve only names inside the built directory.
    if (!/^\/[A-Za-z0-9._/-]*$/.test(url) || url.includes('..')) {
      res.writeHead(400).end()
      return
    }
    const { bytes, gzip, extension } = await asset(url)
    const encoded = gzip && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')
    const body = encoded ? gzip : bytes
    res.writeHead(200, {
      'content-type': mime[extension] ?? 'application/octet-stream',
      'content-length': body.length,
      'cache-control': 'public, max-age=600',
      'content-security-policy': "connect-src 'self' blob: data:",
      vary: 'Accept-Encoding',
      ...(encoded && { 'content-encoding': 'gzip' }),
    })
    if (req.method === 'HEAD') return res.end()
    requests.push({ url, transferred: body.length, uncompressed: bytes.length })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
const total = (records) => ({
  responses: records.length,
  uniqueUrls: new Set(records.map(({ url }) => url)).size,
  transmittedBodyBytes: records.reduce((sum, item) => sum + item.transferred, 0),
  uncompressedBodyBytes: records.reduce((sum, item) => sum + item.uncompressed, 0),
})

async function main() {
  const sw = (await fs.readFile(path.join(dist, 'sw.js'))).toString()
  const precache = [...sw.matchAll(/\{url:"([^"]+)",revision:(?:null|"[^"]+")\}/g)].map((match) => match[1])
  assert(precache.length > 0, 'Workbox-Manifest fehlt')
  const offlineFiles = await Promise.all(precache.map(async (url) => {
    const { bytes, gzip } = await asset('/' + url)
    return { url, transferred: (gzip ?? bytes).length, uncompressed: bytes.length }
  }))
  const index = await fs.readFile(path.join(dist, 'index.html'), 'utf8')
  const entry = index.match(/src="\/(assets\/index-[^"]+\.js)"/)?.[1]
  assert(entry, 'Einstiegsbundle fehlt')

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + server.address().port
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  try {
    const results = {}
    for (const [label, mode, serviceWorkers] of [
      ['loginVisible', null, 'block'],
      ['todayVisible', 'demo', 'block'],
      ['loginAndOfflineCache', null, 'allow'],
    ]) {
      const start = requests.length
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-DE', serviceWorkers,
      })
      const page = await context.newPage()
      if (mode) await page.addInitScript(() => {
        localStorage.setItem('kydon.account.v1', JSON.stringify({
          name: 'Synthetische Messung', email: 'preview@example.test', role: 'athlete',
          planId: null, createdAt: '2026-01-01T00:00:00Z', dpaAcceptedAt: null, dpaVersion: null,
        }))
        localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'synthetic-only' }))
        localStorage.setItem('kydon.mode', 'demo')
        localStorage.setItem('kydon.locale', 'de')
        localStorage.setItem('kydon.intro', 'off')
        localStorage.setItem('kydon.sync.enabled', 'off')
        localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
      })
      await page.goto(origin)
      await (mode ? page.getByTestId('athlete-today') : page.getByRole('button', { name: 'Anmelden', exact: true }).last()).waitFor()
      if (serviceWorkers === 'allow') {
        await page.evaluate(async () => { await navigator.serviceWorker.ready })
      }
      await page.evaluate(async () => { await document.fonts.ready })
      await page.waitForLoadState('networkidle')
      results[label] = total(requests.slice(start))
      await context.close()
    }
    const entryAsset = await asset('/' + entry)
    console.log(JSON.stringify({
      engine: browser.version(),
      viewport: '390×844, DPR 2, de-DE',
      compression: 'gzip for text; binary assets as stored; body bytes without headers or TLS',
      entry,
      entrySha256: createHash('sha256').update(entryAsset.bytes).digest('hex'),
      entryBytes: { transmitted: entryAsset.gzip.length, uncompressed: entryAsset.bytes.length },
      offlineManifest: total(offlineFiles),
      results,
    }, null, 2))
  } finally { await browser.close() }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
  .finally(() => server.close())
