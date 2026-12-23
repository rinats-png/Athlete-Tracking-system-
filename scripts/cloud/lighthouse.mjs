#!/usr/bin/env node
/**
 * Lighthouse über die zentralen Ansichten, auf Wunsch Vorher gegen Nachher.
 *
 *   mkdir -p /tmp/lh && (cd /tmp/lh && npm init -y && npm i --ignore-scripts lighthouse@13.9.1)
 *   LIGHTHOUSE=/tmp/lh [SCHEMA_AUS=<Quelltext vorher>] node scripts/cloud/lighthouse.mjs <ausgabe.json> <Bau> [<Bau vorher>]
 *
 * Lighthouse ist bewusst keine Abhängigkeit des Projekts. Der Bau kommt über
 * den auslieferungsnahen Server, der Bestand ist erfunden und liegt nur im
 * Browserprofil. Vor jedem Lauf werden Service Worker und Zwischenspeicher
 * geleert (Kaltstart), der Bestand bleibt. Je Seite LAUF Läufe (Vorgabe 3), gewertet wird der Median;
 * Vorher und Nachher wechseln sich ab, damit beide dieselbe Last sehen.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [ausgabe, ...baue] = process.argv.slice(2)
if (!ausgabe || baue.length === 0 || !process.env.LIGHTHOUSE) {
  console.error('LIGHTHOUSE=<Ordner> node scripts/cloud/lighthouse.mjs <ausgabe.json> <Bau> [<Bau vorher>]')
  process.exit(2)
}
// Beim Vergleich mit einem älteren Bau: Bestand aus dessen Code, die neue Fassung hebt ihn beim Öffnen an.
const QUELLE = resolve(process.env.SCHEMA_AUS ?? '.')
const LAUF = Number(process.env.LAUF ?? 3)
const { default: lighthouse } = await import(pathToFileURL(resolve(process.env.LIGHTHOUSE, 'node_modules/lighthouse/core/index.js')).href)
const { chromium } = createRequire(resolve('package.json'))('@playwright/test')
const fest = '/opt/pw-browsers/chromium'
const pfade = JSON.parse(readFileSync(new URL('./lighthouse-seiten.json', import.meta.url), 'utf8'))
const warte = (ms) => new Promise((r) => setTimeout(r, ms))
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const tag = (n) => new Date(Date.now() - n * 864e5).toISOString()

const mess = (slug, key, wert, n) => ({
  id: `${slug}-${n}`, testSlug: slug, performedAt: tag(n), createdAt: tag(n), values: { [key]: wert }, metrics: {}, score: wert, bodyWeightKg: 75, ageYears: 26, sex: 'male',
  assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null,
  protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
})
const RESULTS = [4, 3, 2, 1, 0].flatMap((i) => [mess('pull_up_max_reps', 'reps', 12 - i, 5 + i * 28), mess('plank_hold', 'durationSeconds', 150 - i * 5, 6 + i * 28)])

/** Leerer Bestand aus dem Code selbst, damit die Fassung stimmt, und die erfundenen Messungen dazu. */
const { build } = createRequire(resolve('package.json'))('esbuild')
const paket = join(mkdtempSync(join(tmpdir(), 'lh-code-')), 'schema.mjs')
await build({ stdin: { contents: "export { emptyData } from './src/lib/store/schema'", resolveDir: QUELLE }, bundle: true, format: 'esm', platform: 'node', outfile: paket, alias: { '@': join(QUELLE, 'src') }, define: { 'import.meta.env': '{}' }, logLevel: 'error' })
const { emptyData } = await import(pathToFileURL(paket).href)
async function saeen(page, adresse) {
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: tag(200), sex: 'male', birthDate: '2000-03-01', disciplineId: 'judo' })
  d.athletes[0].results = RESULTS
  await page.goto(`${adresse}/`)
  await page.evaluate((x) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', 'de') }, d)
}

const staende = []
/** Kaltstart: Service Worker, Cache und Netzspeicher weg, localStorage bleibt. */
async function kalt(s) {
  const page = await s.kontext.newPage()
  const c = await s.kontext.newCDPSession(page)
  await c.send('Storage.clearDataForOrigin', { origin: s.adresse, storageTypes: 'service_workers,cache_storage,shader_cache' })
  await c.send('Network.clearBrowserCache')
  await page.close()
}
try {
  for (const [i, bau] of baue.entries()) {
    if (!existsSync(join(bau, 'index.html'))) throw new Error(`${bau}: kein Bau`)
    const port = 4370 + i
    const server = spawn('node', ['scripts/auslieferungsServer.mjs', '--dir', bau, '--port', String(port)], { stdio: 'ignore' })
    const profil = mkdtempSync(join(tmpdir(), 'lh-'))
    const cdp = 9370 + i
    staende.push({ name: i === 0 ? 'nachher' : 'vorher', adresse: `http://127.0.0.1:${port}`, server, profil, cdp, werte: {} })
    await warte(1000)
    const s = staende.at(-1)
    s.kontext = await chromium.launchPersistentContext(profil, { headless: true, ...(existsSync(fest) ? { executablePath: fest } : {}), args: [`--remote-debugging-port=${cdp}`] })
    const page = await s.kontext.newPage()
    await saeen(page, s.adresse)
    await page.close()
  }
  for (const pfad of pfade) for (let n = 0; n < LAUF; n++) for (const s of staende) {
    await kalt(s)
    const r = await lighthouse(s.adresse + pfad, { port: s.cdp, disableStorageReset: true, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices'] })
    const l = r.lhr
    if (l.runtimeError) throw new Error(`${pfad}: ${l.runtimeError.message}`)
    // Nur werten, wenn wirklich diese Seite offen war und nicht Anmeldung oder Einrichtung.
    if (new URL(l.finalDisplayedUrl).pathname !== pfad) throw new Error(`${pfad} landete auf ${l.finalDisplayedUrl}`)
    ;(s.werte[pfad] ??= []).push({
      leistung: l.categories.performance.score, zugaenglich: l.categories.accessibility.score, praxis: l.categories['best-practices'].score,
      lcp: l.audits['largest-contentful-paint'].numericValue, tbt: l.audits['total-blocking-time'].numericValue, cls: l.audits['cumulative-layout-shift'].numericValue,
      a11y: l.categories.accessibility.auditRefs.filter((a) => l.audits[a.id].score === 0).map((a) => a.id),
    })
  }
} finally {
  for (const s of staende) { await s.kontext?.close(); s.server.kill(); rmSync(s.profil, { recursive: true, force: true }) }
}
const erg = Object.fromEntries(staende.map((s) => [s.name, Object.fromEntries(Object.entries(s.werte).map(([p, xs]) => [p, {
  ...Object.fromEntries(['leistung', 'zugaenglich', 'praxis', 'lcp', 'tbt', 'cls'].map((k) => [k, Math.round(median(xs.map((x) => x[k])) * (k === 'cls' || k.length > 3 ? 1000 : 1)) / (k === 'cls' || k.length > 3 ? 1000 : 1)])),
  a11y: [...new Set(xs.flatMap((x) => x.a11y))],
}]))]))
writeFileSync(ausgabe, JSON.stringify(erg, null, 2))
for (const [name, seiten] of Object.entries(erg)) for (const [p, w] of Object.entries(seiten))
  console.log(`${name}\t${p}\tLeistung ${Math.round(w.leistung * 100)}\tZugänglichkeit ${Math.round(w.zugaenglich * 100)}\tPraxis ${Math.round(w.praxis * 100)}\tLCP ${w.lcp} ms\tTBT ${w.tbt} ms\tCLS ${w.cls}\t${w.a11y.join(', ')}`)
