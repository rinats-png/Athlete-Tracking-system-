import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type BrowserContext, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import { stubSession } from './helpers'

/**
 * Helfer für die Prüfung unter Auslieferungsbedingungen (R12.19h,
 * `playwright.auslieferung.config.ts`).
 *
 * Bewusst OHNE `page.route`/`context.route`: jede Abfangregel schaltet in
 * Chromium den HTTP-Zwischenspeicher ab, und Anfragen, die der Service Worker
 * beantwortet, sähe sie ohnehin nicht. Fremde Herkünfte sperrt stattdessen der
 * Browser selbst (`--host-resolver-rules`, siehe Konfiguration): kein Name
 * außer 127.0.0.1 löst auf, das produktive Supabase-Projekt ist also
 * unerreichbar. Hier wird nur mitgeschrieben, wer es versucht hat.
 */

export const ORIGIN_PORT = Number(process.env.KYDON_AUSLIEFERUNG_PORT ?? 4340)
export const ORIGIN = `http://127.0.0.1:${ORIGIN_PORT}`

export interface Protokoll {
  /** CSP-Verstöße aus `securitypolicyviolation` (Seite) und aus der Konsole (Seite, Service Worker). */
  csp: string[]
  /** Verstöße gegen die Permissions-Policy (Konsole). */
  permissions: string[]
  /** Anfragen an fremde Herkünfte (scheitern am Namensauflöser, werden hier nur gezählt). */
  fremd: string[]
  /** Nicht abgefangene Fehler der Seite. */
  fehler: string[]
}

const SEEDED_ACCOUNT = {
  name: 'Prueflauf',
  email: 'pruef@baseline.test',
  role: 'athlete',
  planId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  dpaAcceptedAt: null,
  dpaVersion: null,
}

/** Mitschreiben einrichten — vor dem ersten `goto`. */
export async function beobachte(context: BrowserContext, page: Page): Promise<Protokoll> {
  const p: Protokoll = { csp: [], permissions: [], fremd: [], fehler: [] }
  const konsole = (wo: string) => (text: string) => {
    if (/Content Security Policy|Refused to (load|execute|connect|create|apply|frame|compile|evaluate)/i.test(text)) p.csp.push(`${wo}: ${text}`)
    if (/Permissions policy violation|permissions policy/i.test(text)) p.permissions.push(`${wo}: ${text}`)
  }
  await context.addInitScript(() => {
    const w = window as unknown as { __kydonCsp?: string[] }
    w.__kydonCsp = []
    document.addEventListener('securitypolicyviolation', (e) => {
      w.__kydonCsp!.push(`${e.effectiveDirective} ${e.blockedURI || '(inline)'} @ ${e.sourceFile || location.pathname}:${e.lineNumber}`)
    })
  })
  page.on('console', (m) => konsole('Seite')(m.text()))
  page.on('pageerror', (e) => p.fehler.push(String(e)))
  const sw = (w: { url(): string; on(e: 'console', f: (m: { text(): string }) => void): unknown }) => w.on('console', (m) => konsole(`SW ${w.url()}`)(m.text()))
  context.on('serviceworker', sw)
  for (const w of context.serviceWorkers()) sw(w)
  context.on('request', (r) => {
    const u = new URL(r.url())
    if (u.protocol === 'blob:' || u.protocol === 'data:') return
    if (u.origin !== ORIGIN) p.fremd.push(`${r.method()} ${u.origin}${u.pathname}`)
  })
  return p
}

/** CSP-Verstöße aus der Seite einsammeln und zum Protokoll legen. */
export async function sammle(page: Page, p: Protokoll) {
  const aus = await page.evaluate(() => {
    const w = window as unknown as { __kydonCsp?: string[] }
    const a = w.__kydonCsp ?? []
    w.__kydonCsp = []
    return a
  }).catch(() => [] as string[])
  p.csp.push(...aus.map((t) => `Ereignis: ${t}`))
}

/** Kein CSP- und kein Permissions-Policy-Verstoß, kein Kontakt zu fremden Herkünften außer den erlaubten Namen. */
export async function erwarteSauber(page: Page, p: Protokoll, erlaubtFremd: RegExp[] = []) {
  await sammle(page, p)
  expect(p.csp, 'CSP-Verstöße').toEqual([])
  expect(p.permissions, 'Permissions-Policy-Verstöße').toEqual([])
  const unerlaubt = p.fremd.filter((f) => !erlaubtFremd.some((re) => re.test(f)))
  expect(unerlaubt, 'Anfragen an fremde Herkünfte').toEqual([])
}

/**
 * Eingerichteter, angemeldeter Bestand wie `resetState` in helpers.ts — aber ohne
 * Abfangregeln (siehe oben). Der Abgleich bleibt aus; die Anmeldung ist ein Stub.
 */
export async function oeffne(page: Page, opts: { demo?: boolean } = {}) {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const seeded = emptyData()
  seeded.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  await page.evaluate(({ store, account, session }) => {
    localStorage.clear()
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.account.v1', JSON.stringify(account))
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    localStorage.setItem('kydon.sync.enabled', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, { store: seeded, account: SEEDED_ACCOUNT, session: stubSession() })
  await page.reload({ waitUntil: 'domcontentloaded' })
  const knopf = page.getByRole('button', { name: opts.demo ? /Demo ansehen/ : /Eigenen Bestand anlegen/ })
  await knopf.click()
  await knopf.waitFor({ state: 'detached' })
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

/** Wartet, bis der Service Worker die Seite steuert (nach der ersten Registrierung: ein Neuladen). */
export async function swAktiv(page: Page) {
  await page.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true), null, { timeout: 60_000 })
  await expect.poll(async () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? null), { timeout: 60_000 }).toBe('activated')
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true)
}

/**
 * Prüfvideos mit ffmpeg (Testbild ohne Person). Abgelegt unter test-results, nicht im Repo.
 * WebM/VP8 kann jeder Chromium-Bau; MP4/H.264 nur Bauten mit den lizenzpflichtigen Codecs.
 */
export function pruefvideo(art: 'webm' | 'mp4'): Buffer {
  const dir = path.resolve('test-results/auslieferung-videos')
  const ziel = path.join(dir, `testbild.${art}`)
  if (!existsSync(ziel)) {
    mkdirSync(dir, { recursive: true })
    const codec = art === 'webm' ? ['-c:v', 'libvpx', '-b:v', '1M'] : ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=360x640:rate=30', '-t', '3', ...codec, ziel])
  }
  return readFileSync(ziel)
}

/** Video wie aus der Dateiauswahl in ein Eingabefeld legen. */
export async function waehleVideo(page: Page, testId: string, art: 'webm' | 'mp4') {
  await page.getByTestId(testId).setInputFiles({ name: `testbild.${art}`, mimeType: `video/${art}`, buffer: pruefvideo(art) })
}
