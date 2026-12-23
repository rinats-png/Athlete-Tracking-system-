import { expect, type Browser, type BrowserContext, type Page, type Request } from '@playwright/test'
import { emptyData } from '../../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../../src/lib/store/localStore'
import type { Conflict } from '../../src/domain/syncMerge'
import { API, APP, type Konto } from './stack'

/**
 * Ein Gerät: eigener Browserkontext, eigener Speicher, eigene Sitzung am echten
 * Anmeldedienst. Bedient wird die Oberfläche; gelesen wird der Gerätespeicher.
 *
 * Das Netz zum Dienst ist AUS, bis ein Fall es einschaltet. So bestimmt der Fall
 * die Reihenfolge und nicht der Zeitgeber des automatischen Abgleichs.
 */

type Stoerung = {
  trifft: (method: string, path: string) => boolean
  /** `vor`: die Anfrage erreicht den Server nie. `nach`: geschrieben, Antwort verloren. `fehler`: der Dienst antwortet 500. */
  art: 'vor' | 'nach' | 'fehler'
  /** Bleibt bestehen, bis der Fall sie entfernt; sonst gilt sie für genau eine Anfrage. */
  dauernd?: boolean
}

/**
 * Arbeitsbaum der alten App, nur zusammen mit REAL_FASSUNGEN=1. Allein gesetzt gilt er nicht: sonst bekäme
 * auch ein Gerät mit der neuen App den Stand des vorigen hineinkopiert (`zurPersonMitDaten`), und der Fall prüfte nichts.
 */
const ALT_BAUM = process.env.REAL_FASSUNGEN === '1' ? process.env.REAL_ALT_BAUM : undefined

export interface Geraet {
  name: string
  context: BrowserContext
  page: Page
  netz: boolean
  stoerungen: Stoerung[]
  /** Jede Anfrage an den Dienst, die hinausging. Status 0: der Browser bekam keine lesbare Antwort (etwa 414 ohne Freigabekopf). */
  anfragen: { um: number; was: string; status: number | null; zeichen: number }[]
  /** Versuche zu Adressen ausser 127.0.0.1 (abgewiesen). */
  fremd: string[]
}

export async function geraet(browser: Browser, name: string, options: { uhrMs?: number; serviceWorker?: boolean; altBaum?: string } = {}): Promise<Geraet> {
  const context = await browser.newContext({ baseURL: APP, ignoreHTTPSErrors: true, serviceWorkers: options.serviceWorker ? 'allow' : 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin', viewport: { width: 412, height: 915 }, reducedMotion: 'reduce', acceptDownloads: true })
  const g: Geraet = { name, context, page: null as unknown as Page, netz: false, stoerungen: [], anfragen: [], fremd: [] }
  await context.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue()
    if (url.hostname !== '127.0.0.1') {
      g.fremd.push(url.hostname)
      return route.abort()
    }
    if (url.origin !== API) return route.continue()
    if (!g.netz) return route.abort('internetdisconnected')
    const was = `${req.method()} ${url.pathname}${url.pathname.endsWith('/token') ? url.search : ''}`
    const at = g.stoerungen.findIndex((s) => s.trifft(req.method(), url.pathname))
    const eintrag = { um: Date.now(), was, status: null as number | null, zeichen: req.url().length }
    if (at >= 0) {
      const { art, dauernd } = g.stoerungen[at]
      if (!dauernd) g.stoerungen.splice(at, 1)
      eintrag.was += { vor: ' [vorher abgebrochen]', nach: ' [Antwort verloren]', fehler: ' [Fehler 500]' }[art]
      g.anfragen.push(eintrag)
      if (art === 'fehler') return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, json: { message: 'Prüfung' } })
      if (art === 'nach') await route.fetch().catch(() => null)
      return route.abort('connectionreset')
    }
    g.anfragen.push(eintrag)
    return route.continue()
  })
  const antwort = (req: Request, status: number) => {
    if (!req.url().startsWith(API)) return
    const e = [...g.anfragen].reverse().find((x) => x.status == null && x.zeichen === req.url().length && x.was.startsWith(`${req.method()} ${new URL(req.url()).pathname}`))
    if (e) e.status = status
  }
  context.on('response', (res) => antwort(res.request(), res.status()))
  context.on('requestfailed', (req) => antwort(req, 0))
  // Die Geräteuhr: ein Versatz, der sich zwischen zwei Seitenaufrufen ändern lässt.
  await context.addInitScript(() => {
    let off = 0
    try { off = Number(localStorage.getItem('pruef.uhr') ?? 0) } catch { return }
    if (!off) return
    const D = Date
    window.Date = new Proxy(D, {
      construct: (target, args, self) => (args.length ? Reflect.construct(target, args, self) : new target(target.now() + off)),
      apply: () => new D(D.now() + off).toString(),
      get: (target, key) => (key === 'now' ? () => D.now() + off : Reflect.get(target, key)),
    })
  })
  g.page = await context.newPage()
  // Ein eingerichtetes, leeres Gerät ohne Konto; angemeldet wird über die Oberfläche.
  // Mit einer alten App daneben beginnt jedes Gerät mit einem Bestand, den auch sie kennt; die neue hebt ihn an.
  // REAL_ALT_BAUM: Arbeitsbaum der alten App, dann kommt der leere Bestand aus ihrem eigenen Schema.
  const altBaum = options.altBaum ?? ALT_BAUM
  const leer = altBaum ? ((await import(`${altBaum}/src/lib/store/schema.ts`)) as { emptyData: typeof emptyData }).emptyData() : emptyData()
  const store = { ...leer, ...(process.env.REAL_FASSUNGEN === '1' && !altBaum ? { version: 51 } : {}) }
  store.athletes[0].profile.onboardingCompletedAt = new Date(Date.now() + (options.uhrMs ?? 0)).toISOString()
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(({ store, uhr, modus }) => {
    localStorage.setItem('pruef.uhr', String(uhr))
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.mode', modus)
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, { store, uhr: options.uhrMs ?? 0, modus: altBaum ? 'guest' : 'own' })
  return g
}

export const uhrStellen = (g: Geraet, ms: number) => g.page.evaluate((v) => localStorage.setItem('pruef.uhr', String(v)), ms)

/** Anmelden über das Formular, gegen den echten Dienst. */
export async function anmelden(g: Geraet, k: Konto): Promise<void> {
  g.netz = true
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.locator('input[type=email]').fill(k.email)
  await g.page.locator('input[type=password]').fill(k.passwort)
  await g.page.locator('form button[type=submit]').click()
  await expect.poll(() => g.page.evaluate(() => localStorage.getItem('kydon.auth') != null), { timeout: 20_000 }).toBe(true)
  await expect(g.page.locator('input[type=password]')).toHaveCount(0, { timeout: 20_000 })
}

/** Abmelden über den gewöhnlichen Knopf: der Bestand bleibt auf dem Gerät. */
export async function abmelden(g: Geraet): Promise<void> {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 20_000 })
}

/** Ruhe auf der Leitung: seit `ms` keine Anfrage mehr. `false` nach `max`. */
export async function ruhe(g: Geraet, ms = 2_500, max = 20_000): Promise<boolean> {
  const bis = Date.now() + max
  while (Date.now() < bis) {
    const letzte = g.anfragen.at(-1)?.um ?? 0
    if (Date.now() - letzte > ms) return true
    await g.page.waitForTimeout(200)
  }
  return false
}

export interface SyncStand { lastSyncedAt: string | null; conflicts: string[] }
export const syncStand = (g: Geraet): Promise<SyncStand> =>
  g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{"lastSyncedAt":null,"conflicts":[]}') as { lastSyncedAt: string | null; conflicts: string[] })

/**
 * «Jetzt abgleichen» im Profil, mit Netz. Danach ist das Netz wieder aus
 * (ausser `online`), damit nichts nebenher läuft.
 */
export async function abgleichen(g: Geraet, options: { online?: boolean; warten?: boolean; geduldMs?: number } = {}): Promise<void> {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  // Die alte Fassung hat an diesem Feld noch keine Kennung.
  const panel = ALT_BAUM ? g.page.locator('main') : g.page.getByTestId('sync-panel')
  // Die Fassungen vor Schema 43 fragen erst, ob überhaupt abgeglichen werden soll.
  if (ALT_BAUM) {
    const ein = panel.getByRole('button', { name: 'Synchronisierung einschalten' })
    await expect(ein.or(panel.getByRole('button', { name: 'Jetzt abgleichen' })).first()).toBeVisible({ timeout: 20_000 })
    if (await ein.isVisible()) {
      await ein.click()
      await expect(panel.getByRole('button', { name: 'Jetzt abgleichen' })).toBeEnabled({ timeout: 30_000 })
      await ruhe(g)
    }
  }
  const vorher = (await syncStand(g)).lastSyncedAt
  await panel.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  if (options.warten !== false) {
    await expect.poll(async () => (await syncStand(g)).lastSyncedAt, { timeout: options.geduldMs ?? 40_000, message: `${g.name}: Abgleich abgeschlossen` }).not.toBe(vorher)
    await expect(panel.getByRole('button', { name: 'Jetzt abgleichen' })).toBeEnabled({ timeout: options.geduldMs ?? 30_000 })
  }
  await ruhe(g, 2_500, options.geduldMs)
  if (!options.online) g.netz = false
  if (ALT_BAUM) await zurPersonMitDaten(g)
}

/** Was das letzte abgeglichene Gerät eines Kontos trug, nur für die alte Fassung. */
const abschriften = new Map<string, { data: string; sync: string }>()
/**
 * Ein zweites Gerät mit der alten Fassung holt den Kontostand nicht: seine leere erste Person hat dieselbe
 * Kennung wie die im Konto, also meldet es einen abweichenden Stand. Damit beide alten Geräte denselben Stand
 * tragen, bekommt das zweite hier Bestand und Merkstand des ersten in den Speicher. Die neue App (höheres
 * Schema) bekommt das nie, sie muss den Stand selbst holen.
 */
async function zurPersonMitDaten(g: Geraet): Promise<void> {
  const d = await bestand(g)
  const leer = d.athletes.every((x) => x.results.length + x.health.labs.length === 0)
  const [sync, konto] = await g.page.evaluate(() => [localStorage.getItem('kydon.sync.v1'), (JSON.parse(localStorage.getItem('kydon.auth') ?? '{}') as { user?: { id?: string } }).user?.id])
  if (!konto || !sync) return
  if (!leer) return void abschriften.set(konto, { data: JSON.stringify(d), sync })
  const von = abschriften.get(konto)
  if (!von || (JSON.parse(von.data) as StoredData).version !== d.version) return
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((v) => {
    localStorage.setItem('kydon.data.v1', v.data)
    localStorage.setItem('kydon.sync.v1', v.sync)
  }, von)
}

// --- Stand auf dem Gerät --------------------------------------------------------------

export const bestand = (g: Geraet): Promise<StoredData> => g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!)) as Promise<StoredData>
export const aktiver = async (g: Geraet): Promise<StoredAthlete> => {
  const b = await bestand(g)
  return b.athletes.find((a) => a.id === b.activeAthleteId)!
}
export const werte = async (g: Geraet) => (await aktiver(g)).results.map((r) => r.score).sort((a, b) => Number(a) - Number(b))
export const konflikte = (g: Geraet): Promise<Conflict[]> => g.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.sync.base.v1') ?? '{"conflicts":[]}').conflicts)

export async function geraetKurz(g: Geraet) {
  // Nach einer Räumung kann der Bestand fehlen, bis der erste Eintrag entsteht.
  const b = (await bestand(g)) ?? ({ athletes: [] } as unknown as StoredData)
  return {
    geraet: g.name,
    athleten: b.athletes.map((a) => ({
      athlet: a.id,
      name: a.name,
      messungen: a.results.map((r) => `${r.id.slice(0, 8)}=${r.score}`),
      tagebuch: a.diary.length > 20 ? `${a.diary.length} Einträge` : a.diary.map((d) => `${d.day} ${d.weightKg ?? '-'}kg${d.sleepHours != null ? ` Schlaf ${d.sleepHours}` : ''}${d.stress != null ? ` Stress ${d.stress}` : ''}${d.note ? ` «${d.note}»` : ''}`),
      koerper: { ruhepuls: a.profile.restingHr, werte: a.biometrics.map((m) => `${m.measuredOn} ${m.bodyWeightKg ?? '-'}kg ${m.bodyFatPercent ?? '-'}%`) },
      plaene: a.trainingBlocks.map((p) => `${p.name}:${p.status}`),
    })),
    konflikte: (await konflikte(g)).map((c) => ({ bereich: c.area, felder: c.fields, dort: c.theirs ? (c.theirs.score ?? c.theirs.weightKg ?? c.theirs.name ?? 'ja') : 'gelöscht', hierGeloescht: c.mineGone })),
    abgeglichen: (await syncStand(g)).lastSyncedAt != null,
    hinweis: await g.page.getByTestId('sync-attention').getAttribute('data-kind', { timeout: 500 }).catch(() => null),
    fremdeAdressen: [...new Set(g.fremd)],
    anfragen: g.anfragen.length,
  }
}

// --- Handlungen über die Oberfläche ------------------------------------------------------

/** Ein Cooper-Test: 12 Minuten, Distanz in Metern. Gibt die Kennung zurück. */
export async function messen(g: Geraet, distanz: number): Promise<string> {
  await g.page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await g.page.getByLabel(/^Distanz/).fill(String(distanz))
  await g.page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await g.page.waitForURL('**/ergebnis/**')
  const id = g.page.url().split('/ergebnis/')[1].split(/[?#]/)[0]
  await expect.poll(async () => (await aktiver(g)).results.find((r) => r.id === id)?.score).toBe(distanz)
  return id
}

export async function korrigieren(g: Geraet, id: string, distanz: number): Promise<void> {
  await g.page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await g.page.getByLabel(/^Distanz/).fill(String(distanz))
  await g.page.getByRole('button', { name: 'Korrektur speichern' }).click()
  await expect.poll(async () => (await aktiver(g)).results.find((r) => r.id === id)?.score).toBe(distanz)
}

export async function loeschen(g: Geraet, id: string): Promise<void> {
  await g.page.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
  const at = (await aktiver(g)).results.findIndex((r) => r.id === id)
  await g.page.getByRole('button', { name: /Cooper.* löschen/ }).nth(at).click()
  await expect.poll(async () => (await aktiver(g)).results.some((r) => r.id === id)).toBe(false)
}

/** Tagebuch: Gewicht und/oder Notiz am Tag, den das Gerät `tageZurueck` Tage vor seinem Heute sieht. */
export async function tagebuch(g: Geraet, eintrag: { gewicht?: number; notiz?: string }, tageZurueck = 0): Promise<void> {
  await g.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  for (let i = 0; i < tageZurueck; i++) await g.page.getByRole('button', { name: 'Vortag' }).click()
  if (eintrag.gewicht != null) {
    const feld = g.page.getByLabel(/^Gewicht/).first()
    await feld.fill(String(eintrag.gewicht))
    await feld.blur()
    await expect.poll(async () => (await aktiver(g)).diary.some((d) => d.weightKg === eintrag.gewicht)).toBe(true)
  }
  if (eintrag.notiz != null) {
    await felderMitNotiz(g)
    const feld = g.page.getByLabel('Notiz').first()
    await feld.fill(eintrag.notiz)
    await feld.blur()
    await expect.poll(async () => (await aktiver(g)).diary.some((d) => d.note === eintrag.notiz)).toBe(true)
  }
}

/** Die Notiz ist ein wählbares Tagebuchfeld: einschalten, falls sie hier noch fehlt. */
async function felderMitNotiz(g: Geraet): Promise<void> {
  await feldEinschalten(g, 'Notiz')
}
async function feldEinschalten(g: Geraet, name: string): Promise<void> {
  const schalter = g.page.getByRole('button', { name, exact: true })
  if ((await schalter.getAttribute('aria-pressed')) !== 'true') await schalter.click()
}

// --- Gesundheitsnahe Angaben (Art. 9) -----------------------------------------------------

/** Einwilligen wie im Profil: fragen, Alter bestätigen, zustimmen. Der Abgleich danach läuft mit. */
export async function einwilligen(g: Geraet): Promise<void> {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('sensitive-ask').click()
  await g.page.getByTestId('sensitive-setting-age').check()
  await g.page.getByTestId('sensitive-grant').click()
  await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'granted', { timeout: 30_000 })
  await ruhe(g)
  g.netz = false
}
export async function widerrufen(g: Geraet): Promise<void> {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('sensitive-withdraw').click()
  await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'withdrawn', { timeout: 30_000 })
  await ruhe(g)
  g.netz = false
}

/** Tagebuch: Schlaf und Stress. */
export async function befinden(g: Geraet, eintrag: { schlaf?: number; stress?: number }, tageZurueck = 0): Promise<void> {
  await g.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  for (let i = 0; i < tageZurueck; i++) await g.page.getByRole('button', { name: 'Vortag' }).click()
  if (eintrag.schlaf != null) {
    const feld = g.page.getByLabel(/^Schlaf/).first()
    await feld.fill(String(eintrag.schlaf))
    await feld.blur()
    await expect.poll(async () => (await aktiver(g)).diary.some((d) => d.sleepHours === eintrag.schlaf)).toBe(true)
  }
  if (eintrag.stress != null) {
    await feldEinschalten(g, 'Stress')
    await g.page.getByRole('radio', { name: `Stress: ${eintrag.stress}` }).click()
    await expect.poll(async () => (await aktiver(g)).diary.some((d) => d.stress === eintrag.stress)).toBe(true)
  }
}

/** Profil: Ruhepuls und ein Körperwert von heute. */
export async function koerper(g: Geraet, eintrag: { ruhepuls?: number; gewicht?: number; fett?: number }): Promise<void> {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  if (eintrag.ruhepuls != null) {
    const feld = g.page.getByLabel(/^Ruhepuls/).first()
    await feld.fill(String(eintrag.ruhepuls))
    await feld.blur()
    await expect.poll(async () => (await aktiver(g)).profile.restingHr).toBe(eintrag.ruhepuls)
  }
  if (eintrag.gewicht != null) {
    await g.page.getByLabel(/^Körpergewicht/).first().fill(String(eintrag.gewicht))
    if (eintrag.fett != null) await g.page.getByLabel(/^Körperfett/).first().fill(String(eintrag.fett))
    await g.page.getByRole('button', { name: 'Gewicht speichern' }).click()
    await expect.poll(async () => (await aktiver(g)).biometrics[0]?.bodyWeightKg).toBe(eintrag.gewicht)
  }
}

/** Alles, was dieses Gerät irgendwo im Speicher an gesundheitsnahen Zahlen hält, auch im gemeinsamen Stand. */
export const gesundheitImSpeicher = (g: Geraet): Promise<string[]> =>
  g.page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith('kydon.')).flatMap((k) =>
      [...(localStorage.getItem(k) ?? '').matchAll(/\\?"(sleepHours|sleepQuality|energy|stress|soreness|restingHr|bodyFatPercent)\\?":\s*(\d[\d.]*)/g)].map((m) => `${k}: ${m[1]}=${m[2]}`)),
  )

/** Die beim Wechsel des Bestands gesicherten, nie übertragenen Einträge. */
export const ungesendet = (g: Geraet): Promise<{ count: number; data: StoredData }[]> =>
  g.page.evaluate(async () => {
    const list = JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string; count: number }[]
    if (list.length === 0) return []
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kydon')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const out = []
    for (const c of list) {
      const data = await new Promise((resolve, reject) => {
        const get = db.transaction('snapshots').objectStore('snapshots').get(`unsent:${c.at}`)
        get.onsuccess = () => resolve(get.result)
        get.onerror = () => reject(get.error)
      })
      out.push({ count: c.count, data })
    }
    db.close()
    return out as { count: number; data: never }[]
  })

/**
 * Den jüngsten, noch nicht gesendeten Tagebucheintrag unter eine bestimmte
 * Kennung stellen. Kennungen sind Zufall, und legen zwei Geräte denselben Tag
 * an, bleibt die kleinere: ohne festen Anfang wäre der Fall mal dieser, mal jener.
 */
export async function tagebuchKennung(g: Geraet, kennung: string): Promise<void> {
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((id) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId).diary[0].id = id
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, kennung)
}

export type Wahl = 'local' | 'server' | 'both'
/** Einen Konflikt im Profil entscheiden; mit Netz, der Abgleich danach läuft gleich mit. */
export async function entscheiden(g: Geraet, wahl: Wahl): Promise<void> {
  g.netz = true
  if (!g.page.url().includes('/profil')) await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId(`conflict-keep-${wahl}`).first().click()
  await expect.poll(async () => (await syncStand(g)).conflicts, { timeout: 30_000 }).toEqual([])
  await ruhe(g)
  g.netz = false
}
