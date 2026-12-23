import { expect, test, type Page } from '@playwright/test'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { openDemo } from './helpers'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { materializePlan } from '../src/domain/library'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * Klärung der offenen Fälle aus dem ersten Lauf in Firefox und WebKit:
 * dieselben Fragen ohne die Hilfsmittel, die dort im Verdacht stehen
 * (nachgestellte Uhr, Netzsperre des Prüfwerkzeugs).
 */

const lib = new URL('../src/data/library/', import.meta.url)
const lies = <T,>(name: string) => JSON.parse(readFileSync(new URL(name, lib), 'utf8')) as T

/** Ein laufender Block; Adresse der nächsten Einheit mit Übungen. */
async function seedBlock(page: Page) {
  const index = lies<ProgramIndex>('programIndex.json')
  const heute = new Date()
  const montag = new Date(Date.UTC(heute.getUTCFullYear(), heute.getUTCMonth(), heute.getUTCDate() - ((heute.getUTCDay() + 6) % 7))).toISOString().slice(0, 10)
  const p = index.plans.find((x) => x.plan_id === 'PLN_HYROX_PERF_12W')!
  const block = materializePlan(p, lies<PlanWeek[]>(`plans/${p.plan_id}.json`), index, lies<LibraryExercise[]>('exerciseRegistry.json'), { id: 'b-klaerung', startDay: montag, now: heute.toISOString(), disciplineId: null })
  const tag = heute.toISOString().slice(0, 10)
  const o = occurrences(block, tag).find((x) => x.date >= tag && x.session.blocks.some((b) => b.type === 'library_exercise'))!
  await page.evaluate((b) => {
    localStorage.removeItem('kydon.workout.active.v1')
    localStorage.setItem('kydon.workout.startCard', 'on')
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { ...block, completions: [] })
  return `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`
}

test.describe('Angefangene Einheit nach dem Neuladen, echte Uhr', () => {
  for (const [name, pause] of [['sofort nach dem Haken', 0], ['nach 1,5 s', 1500]] as const)
    test(name, async ({ page }) => {
      await openDemo(page)
      await page.goto(await seedBlock(page), { waitUntil: 'domcontentloaded' })
      await page.getByTestId('setlog-tick-0-0').click()
      await page.waitForTimeout(pause)
      const vorher = await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))
      await page.reload({ waitUntil: 'domcontentloaded' })
      const nachher = await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))
      console.log(`[${test.info().project.name}] ${name}: gespeichert vorher ${vorher?.length ?? 'nichts'}, nachher ${nachher?.length ?? 'nichts'} Zeichen; Adresse ${page.url()}`)
      await expect(page.getByTestId('setlog-count')).toContainText('1', { timeout: 15_000 })
    })
})

/* Ohne Netz heisst hier: Der Server ist wirklich weg. */
const DIST = process.env.KYDON_DIST ?? 'dist'
const ART: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }

test('Ohne Netz: Der Server ist abgeschaltet, die App startet neu und behält den Bestand', async ({ browser }) => {
  test.setTimeout(120_000)
  const server: Server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
    const file = path.join(DIST, name)
    const da = existsSync(file) && statSync(file).isFile()
    if (!da && path.extname(name)) return void res.writeHead(404).end()
    const ziel = da ? file : path.join(DIST, 'index.html')
    res.writeHead(200, { 'content-type': ART[path.extname(ziel)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    createReadStream(ziel).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok))
  const url = `http://localhost:${(server.address() as AddressInfo).port}`
  const ctx = await browser.newContext({ serviceWorkers: 'allow', baseURL: url, viewport: { width: 390, height: 844 } })
  try {
    const page = await ctx.newPage()
    await openDemo(page)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await page.waitForTimeout(2_000)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller != null), { timeout: 20_000 }).toBe(true)
    const vorher = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.length)
    // Erst nichts Neues annehmen, dann trennen: umgekehrt verbindet sich der Browser dazwischen neu.
    server.close()
    server.closeAllConnections()
    for (const pfad of ['/', '/tests', '/diagnostik', '/verlauf']) {
      console.log(`[${test.info().project.name}] ohne Server: ${pfad}`)
      await page.goto(pfad, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('#main h1, #main h2').first(), pfad).toBeVisible({ timeout: 15_000 })
    }
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.length)).toBe(vorher)
  } finally {
    console.log(`[${test.info().project.name}] ohne Server: Schritte beendet, schliessen`)
    await ctx.close()
    server.closeAllConnections()
    server.close()
  }
})
