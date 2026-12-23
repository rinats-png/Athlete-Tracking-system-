import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from './helpers'
import { errorBandForVideo } from '../src/domain/gaitSynthetic'
import type { BandJob } from '../src/lib/gaitBandJob'

/**
 * R12.19e (V1): Fehlerband der Laufanalyse im Worker (docs/r12/performance.md §12.5).
 *
 *  1. Unter der Content-Security-Policy der Auslieferung (`public/_headers`,
 *     `worker-src 'self'`) läuft das Band im Worker: Worker angelegt, kein
 *     Verstoß, kein Rückfall in den Hauptfaden, Worker danach beendet.
 *  2. Ergebnisgleichheit: Das Band aus dem Worker ist Zahl für Zahl das, was
 *     `errorBandForVideo` mit denselben Eingaben in Node rechnet; und die
 *     Anzeige ist dieselbe wie ohne Worker (Rückfall im Hauptfaden).
 *  3. «Abbrechen» während des Bandes beendet den Worker.
 *
 * Der Prüfserver liefert `_headers` nicht aus; die Kopfzeile wird hier an die
 * Dokumente gehängt (wie in der CSP-Probe zu T2-3).
 */
const CSP = /^\s*Content-Security-Policy:\s*(.+)$/m.exec(readFileSync('public/_headers', 'utf8'))?.[1]?.trim() ?? ''

/** Worker beobachten: angelegt, Aufträge, Ergebnisse, Fehler, beendet. CSP-Verstöße sammeln. */
const BEOBACHTER = () => {
  const w = window as unknown as Record<string, unknown>
  const log = { angelegt: 0, beendet: 0, fehler: 0, auftraege: [] as unknown[], ergebnisse: [] as unknown[], verstoesse: [] as string[] }
  w.__worker = log
  document.addEventListener('securitypolicyviolation', (e) => log.verstoesse.push(`${e.violatedDirective} ${e.blockedURI}`))
  if (w.__ohneWorker) {
    ;(w as { Worker?: unknown }).Worker = undefined
    return
  }
  const W = window.Worker
  window.Worker = class extends W {
    constructor(url: string | URL, opts?: WorkerOptions) {
      super(url, opts)
      log.angelegt++
      this.addEventListener('message', (e: MessageEvent) => {
        if (e.data?.type === 'done') log.ergebnisse.push(e.data.band)
      })
      this.addEventListener('error', () => log.fehler++)
    }
    postMessage(m: unknown, ...rest: unknown[]) {
      log.auftraege.push(m)
      return (super.postMessage as (...a: unknown[]) => void)(m, ...rest)
    }
    terminate() {
      log.beendet++
      super.terminate()
    }
  } as typeof Worker
}

/**
 * Verstöße, die den Worker betreffen. «script-src eval» kommt nicht vom Band: zod prüft einmal
 * mit `new Function("")`, ob es Code erzeugen darf (`allowsEval`, abgefangen) — mit und ohne Worker.
 */
const workerVerstoesse = (v: string[]) => v.filter((x) => !/^script-src(-elem)? eval\b/.test(x) && !anPlatzhalter(x))

/**
 * Der Prüfbau (`scripts/cloud/bau.sh`) kennt nur einen Platzhalter-Server. Die CSP der Auslieferung
 * nennt ihn zu Recht nicht, also meldet sie dessen Anfragen. Ausgenommen ist genau diese Herkunft
 * und nur `connect-src`; jede andere Adresse und jede andere Regel bleibt ein Verstoß.
 */
const PLATZHALTER = 'https://kydon-pruefung-platzhalter.supabase.co'
const anPlatzhalter = (x: string) => {
  const [regel, uri] = x.split(' ')
  return regel === 'connect-src' && URL.canParse(uri) && new URL(uri).origin === PLATZHALTER
}

type Log = { angelegt: number; beendet: number; fehler: number; auftraege: BandJob[]; ergebnisse: unknown[]; verstoesse: string[] }
const log = (page: Page) => page.evaluate(() => (window as unknown as { __worker: Log }).__worker)

async function mitCsp(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const res = await route.fetch()
    await route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } })
  })
}

async function demoBand(page: Page): Promise<string> {
  await page.goto('/training/laufanalyse')
  await page.getByTestId('gait-demo').click()
  await expect(page.getByTestId('gait-result')).toBeVisible({ timeout: 600_000 })
  return ((await page.getByTestId('gait-result').textContent()) ?? '').replace(/\s+/g, ' ')
}

/** Pfade, an denen zwei JSON-Werte abweichen; Zahlen mit relativer Toleranz `rel`. */
function abweichungen(a: unknown, b: unknown, rel = 1e-9, pfad = ''): string[] {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Number.isInteger(a) && Number.isInteger(b)) return a === b ? [] : [`${pfad}: ${a} ≠ ${b}`]
    return Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b)) ? [] : [`${pfad}: ${a} ≠ ${b}`]
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).sort()
    const kb = Object.keys(b).sort()
    if (ka.join() !== kb.join()) return [`${pfad}: Schlüssel ${ka.join()} ≠ ${kb.join()}`]
    return ka.flatMap((k) => abweichungen((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], rel, `${pfad}.${k}`))
  }
  return a === b ? [] : [`${pfad}: ${String(a)} ≠ ${String(b)}`]
}

test.describe('R12.19e: Fehlerband im Worker', () => {
  test.use({ serviceWorkers: 'block' })

  test('unter der Auslieferungs-CSP im Worker, ohne Verstoß; Ergebnis = Rechnung in Node = Anzeige ohne Worker', async ({ page, browser }) => {
    test.setTimeout(1_200_000)
    expect(CSP).toContain("worker-src 'self'")
    await mitCsp(page)
    await page.addInitScript(BEOBACHTER)
    await openDemo(page)
    const mitWorker = await demoBand(page)
    const l = await log(page)
    expect(workerVerstoesse(l.verstoesse)).toEqual([])
    expect(l.angelegt).toBe(1)
    expect(l.fehler).toBe(0)
    expect(l.beendet).toBe(1)
    expect(l.ergebnisse).toHaveLength(1)
    // Zahl für Zahl dieselbe Rechnung wie in Node (dieselben Funktionen und
    // Saaten). Node und Chromium haben verschiedene V8-Stände; Math.sin/atan2
    // u. a. weichen in der letzten Stelle ab (gemessen ≤ 1e-13 relativ), daher
    // relative Toleranz 1e-9, alle Schlüssel und Ganzzahlen exakt.
    const job = l.auftraege[0]
    expect(job.kind).toBe('side')
    if (job.kind !== 'side') return
    const node = await errorBandForVideo(job.frameRate, job.noiseRel, job.opts)
    expect(abweichungen(JSON.parse(JSON.stringify(l.ergebnisse[0])), JSON.parse(JSON.stringify(node)))).toEqual([])

    // Ohne Worker: Rückfall im Hauptfaden, dieselbe Anzeige.
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: page.viewportSize() ?? undefined, locale: 'de-DE' })
    const p2 = await ctx.newPage()
    await mitCsp(p2)
    await p2.addInitScript(() => Object.assign(window, { __ohneWorker: true }))
    await p2.addInitScript(BEOBACHTER)
    await openDemo(p2)
    const ohneWorker = await demoBand(p2)
    expect(workerVerstoesse((await log(p2)).verstoesse)).toEqual([])
    expect(ohneWorker).toBe(mitWorker)
    await ctx.close()
  })

  test('Gegenfall: nur die Platzhalter-Adresse des Prüfbaus ist ausgenommen, jeder andere Verstoß bleibt', async ({ page }) => {
    await mitCsp(page)
    await page.addInitScript(BEOBACHTER)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const fremd = [
      'https://kydon-pruefung-platzhalter.supabase.co.fremd.example/a',
      'https://fremd.example/kydon-pruefung-platzhalter.supabase.co',
      'http://kydon-pruefung-platzhalter.supabase.co:81/a',
      'https://anderes-projekt.supabase.co/auth/v1/user',
    ]
    await page.evaluate(async (ziele) => {
      for (const z of ziele) await fetch(z).catch(() => {})
    }, [`${PLATZHALTER}/gegenfall`, ...fremd])
    const alle = async () => (await log(page)).verstoesse
    // Die CSP hat wirklich alle fünf gemeldet, auch den Platzhalter.
    for (const z of [`${PLATZHALTER}/gegenfall`, ...fremd]) await expect.poll(alle).toContain(`connect-src ${z}`)
    expect(workerVerstoesse(await alle()).sort()).toEqual(fremd.map((z) => `connect-src ${z}`).sort())
    // Dieselbe Adresse unter einer anderen Regel zählt weiter.
    expect(workerVerstoesse([`script-src-elem ${PLATZHALTER}/x.js`, 'worker-src blob'])).toHaveLength(2)
  })

  test('«Abbrechen» während des Bandes beendet den Worker', async ({ page }) => {
    test.setTimeout(600_000)
    await page.addInitScript(BEOBACHTER)
    await openDemo(page)
    await page.goto('/training/laufanalyse')
    await page.getByTestId('gait-demo').click()
    await expect.poll(async () => (await log(page)).angelegt, { timeout: 120_000 }).toBe(1)
    await page.getByTestId('gait-progress').getByRole('button').click()
    await expect.poll(async () => (await log(page)).beendet, { timeout: 10_000 }).toBe(1)
    await expect(page.getByTestId('gait-result')).toHaveCount(0)
    expect((await log(page)).ergebnisse).toHaveLength(0)
  })
})
