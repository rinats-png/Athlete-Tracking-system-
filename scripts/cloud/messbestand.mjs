/**
 * Erfundene, angemeldete Person für die Messskripte. Ohne Konto und Sitzung steht auf jeder Adresse
 * die Anmeldung; gemessen würde dann überall derselbe Bildschirm.
 */
import { mkdtempSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { brotliCompressSync, constants } from 'node:zlib'

const KONTO = {
  name: 'Prueflauf',
  email: 'pruef@baseline.test',
  role: 'athlete',
  planId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  dpaAcceptedAt: null,
  dpaVersion: null,
}

const tag = (n) => new Date(Date.now() - n * 864e5).toISOString()
const mess = (slug, key, wert, n) => ({
  id: `${slug}-${n}`, testSlug: slug, performedAt: tag(n), createdAt: tag(n), values: { [key]: wert }, metrics: {}, score: wert, bodyWeightKg: 75, ageYears: 26, sex: 'male',
  assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null,
  protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
})

/** Beide Fassungen kennen den Modus «guest», «own» erst die neue. */
/** Inhalt des lokalen Speichers. Der leere Bestand kommt aus dem Code `quelle`, damit die Fassung stimmt. */
export async function speicher(quelle) {
  const paket = join(mkdtempSync(join(tmpdir(), 'mess-')), 'schema.mjs')
  await createRequire(resolve('package.json'))('esbuild').build({ stdin: { contents: "export { emptyData } from './src/lib/store/schema'", resolveDir: quelle }, bundle: true, format: 'esm', platform: 'node', outfile: paket, alias: { '@': join(quelle, 'src') }, define: { 'import.meta.env': '{}' }, logLevel: 'error' })
  const d = (await import(pathToFileURL(paket).href)).emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: tag(200), sex: 'male', birthDate: '2000-03-01', disciplineId: 'judo' })
  d.athletes[0].results = [4, 3, 2, 1, 0].flatMap((i) => [mess('pull_up_max_reps', 'reps', 12 - i, 5 + i * 28), mess('plank_hold', 'durationSeconds', 150 - i * 5, 6 + i * 28)])
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
  return {
    'kydon.data.v1': JSON.stringify(d), 'kydon.mode': 'guest', 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.sync.enabled': 'off', 'kydon.whatsnew.seen': '9999-12-31',
    'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: tag(200) }),
    'kydon.account.v1': JSON.stringify(KONTO),
    // Weit in der Zukunft, damit die Sitzung während der Messung nicht abläuft.
    'kydon.auth': JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 864000, expires_at: Math.floor(Date.now() / 1000) + 864000, user }),
  }
}

/** Was steht wirklich da? Dieselbe Adresse im selben Profil geöffnet; ein Passwortfeld heisst Anmeldung. */
export async function sichtbar(kontext, url) {
  const page = await kontext.newPage()
  await page.goto(url)
  await page.locator('h1').first().waitFor({ timeout: 20000 })
  await page.waitForTimeout(500)
  const r = { anmeldung: await page.locator('input[type="password"]').count() > 0, h1: (await page.locator('h1').allTextContents()).join(' / ') }
  await page.close()
  return r
}

const STUFE = Number(process.env.BR ?? 5)
/** Vorschaltserver: reicht durch und komprimiert Text wie ein Anbieter. */
const lager = new Map()
export const packend = (ziel) => http.createServer((req, res) => {
  http.get({ port: ziel, path: req.url, headers: { ...req.headers, 'accept-encoding': 'identity' } }, (a) => {
    const teile = []
    a.on('data', (d) => teile.push(d)).on('end', () => {
      let k = Buffer.concat(teile); const h = { ...a.headers }; delete h['transfer-encoding']
      if (a.statusCode === 200 && /text|javascript|json|svg|wasm/.test(h['content-type'] ?? '') && /\bbr\b/.test(req.headers['accept-encoding'] ?? '')) {
        const key = `${ziel}${req.url}`
        if (!lager.has(key)) lager.set(key, brotliCompressSync(k, { params: { [constants.BROTLI_PARAM_QUALITY]: STUFE } }))
        k = lager.get(key); h['content-encoding'] = 'br'
      }
      h['content-length'] = String(k.length); res.writeHead(a.statusCode, h); res.end(k)
    })
  }).on('error', () => { res.writeHead(502); res.end() })
})
