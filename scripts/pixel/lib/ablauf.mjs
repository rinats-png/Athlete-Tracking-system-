// Messabschnitte der Pixel-Messung (R13.22-P): steuern die vorhandene Prüfmodus-Oberfläche der App
// (geführter Ablauf, Kameraleistung, Kamerazähler) über Playwright. Dieselben Abschnitte laufen
//   - am Telefon: Playwright verbindet sich über Chrome Remote Debugging (adb forward) mit Chrome,
//   - in der Simulation: Chromium mit künstlicher Kamera (kein Gerät, im Bericht so gekennzeichnet).
//
// Die App wird nur bedient, nicht verändert. Gemessen wird, was die App selbst anzeigt und speichert
// (Leistungstest, Telemetrie, Protokoll im lokalen Speicher), dazu von außen: JS-Heap nach
// Speicherbereinigung (DevTools-Protokoll), CPU-Druck (PressureObserver) und — nur am Gerät — adb.
//
// Jeder Abschnitt liefert { status: 'fertig' | 'fehlgeschlagen' | 'übersprungen', anmerkung, … } und wirft nie:
// ein Fehler in einem Abschnitt beendet den Lauf nicht.

import { bewerteOffline, beschleunigungAus, dauerlaufKennzahlen, drosselungAus, energieAus, median, stabilitaetAus } from './bericht.mjs'
import { parseAkku, parseBatterystats, parseFlugmodus, parsePssMb, parseStrom, parseThermalStatus, parseWlan, uidName } from './adb.mjs'

const warte = (ms) => new Promise((r) => setTimeout(r, ms))
const jetzt = () => new Date().toISOString()

/** Hosts, die als «lokal» gelten: die Seite läuft über adb reverse bzw. den eigenen Auslieferungsserver. */
const LOKAL = ['127.0.0.1', 'localhost', '[::1]']

/**
 * Netzwächter (Netz-aus-Protokoll): jede Anfrage der Seite nach außen wird abgewiesen und nur mit Hostnamen gezählt.
 * `netz` wird verändert und zurückgegeben. `aktiv: false`, wenn der Browser das Abfangen nicht zulässt.
 */
export const NETZ_LISTE_MAX = 300

/**
 * Je abgewiesener Anfrage: Methode, Host, Pfad (ohne Abfrage, ohne Körper) und Zeit seit dem Start des Wächters.
 * Mehr braucht das Netzprotokoll (docs/r13/netz-audit-supabase.md) nicht, und keine Zugangsdaten.
 */
export async function installiereNetzwaechter(context, netz = {}) {
  Object.assign(netz, { aktiv: false, versuche: 0, blockiert: 0, lokal: 0, hosts: netz.hosts ?? [], anfragen: netz.anfragen ?? [] })
  const t0 = Date.now()
  try {
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.protocol === 'data:' || url.protocol === 'blob:' || LOKAL.includes(url.hostname)) {
        netz.lokal++
        return route.continue()
      }
      netz.versuche++
      netz.blockiert++
      if (!netz.hosts.includes(url.hostname) && netz.hosts.length < 20) netz.hosts.push(url.hostname)
      if (netz.anfragen.length < NETZ_LISTE_MAX) {
        const anfrage = route.request()
        const methode = typeof anfrage.method === 'function' ? anfrage.method() : String(anfrage.method ?? '')
        netz.anfragen.push({ zeit_ms: Date.now() - t0, methode, host: url.hostname, pfad: url.pathname })
      }
      return route.abort()
    })
    netz.aktiv = true
  } catch {
    netz.aktiv = false
  }
  return netz
}

/** Installierte App (Standalone-Fenster) unter den Seiten des Browsers suchen. Gibt null zurück, wenn keine kommt. */
export async function findeInstallierteSeite(context, ms = 120_000) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    for (const pg of context.pages()) {
      const alleinstehend = await pg.evaluate(() => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true).catch(() => false)
      if (alleinstehend) return pg
    }
    await warte(2000)
  }
  return null
}

/** Läuft in jeder Seite vor dem App-Code: Downloads abfangen, CPU-Druck mitschreiben, WebGL-Kontexte merken. */
export const INIT_SKRIPT = `(() => {
  if (window.__kydonPixel) return
  const S = (window.__kydonPixel = { downloads: [], druck: [], druckStatus: 'nicht verfügbar', gl: [] })
  try {
    const blobs = new Map()
    const create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (o) => { const u = create(o); if (o instanceof Blob) blobs.set(u, o); return u }
    const click = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () {
      if (this.download && blobs.has(this.href)) {
        const name = this.download
        blobs.get(this.href).text().then((text) => S.downloads.push({ name, text, zeit: Date.now() }))
      }
      return click.apply(this, arguments)
    }
  } catch {}
  // WebGL-Kontexte merken (nur lesen): die GPU-Ausfall-Probe verliert sie gezielt, wie bei einem Treiberfehler.
  S.gl = []
  try {
    const merke = (proto) => { if (!proto) return; const f = proto.getContext; proto.getContext = function (t, ...r) { const c = f.call(this, t, ...r); if (c && /webgl/i.test(String(t)) && !S.gl.includes(c)) S.gl.push(c); return c } }
    merke(window.HTMLCanvasElement && HTMLCanvasElement.prototype)
    merke(window.OffscreenCanvas && OffscreenCanvas.prototype)
  } catch {}
  try {
    if ('PressureObserver' in window) {
      const o = new PressureObserver((rs) => { for (const r of rs) S.druck.push({ t: Date.now(), state: r.state }) })
      o.observe('cpu', { sampleInterval: 1000 }).then(() => (S.druckStatus = 'ok')).catch((e) => (S.druckStatus = 'Fehler: ' + (e && e.name)))
    }
  } catch (e) { S.druckStatus = 'Fehler: ' + (e && e.name) }
})()`

/** Kontext, den messung.mjs aufbaut: page, cdp, adb (oder null), Aufforderungen, Protokoll. */
export function baueKontext(opt) {
  const handlungen = []
  const protokoll = []
  const ctx = {
    ...opt, // page, cdp, basis, simulation, adb, kurz, ohneFragen, frage, parameter
    handlungen,
    protokoll,
    log(stufe, text) {
      protokoll.push({ zeit: jetzt(), stufe, text })
      const marke = { info: '·', ok: '✔', warn: '⚠', fehler: '✘' }[stufe] ?? '·'
      console.log(`  ${marke} ${text}`)
    },
    /** Aufforderung an den Betreiber: nummeriert, mit Zeitmarke, gut sichtbar. */
    aufforderung(text) {
      const nr = handlungen.length + 1
      handlungen.push({ nr, zeit: jetzt(), text })
      console.log(`\n\x07  ┌─ AUFGABE ${nr} ${'─'.repeat(50)}\n  │ ${text}\n  └${'─'.repeat(60)}\n`)
      return nr
    },
    async countdown(s, text) {
      for (let i = s; i > 0; i -= Math.min(i, 5)) {
        console.log(`    … ${text} in ${i} s`)
        await warte(Math.min(i, 5) * 1000)
      }
    },
  }
  return ctx
}

// ---------------------------------------------------------------------------
// Bedienung der App

async function sichtbar(loc, ms) {
  try {
    await loc.waitFor({ state: 'visible', timeout: ms })
    return true
  } catch {
    return false
  }
}

/** Frischer Zustand auf `localhost:<Port>`: Sprache Deutsch, ohne Intro, ohne Statistikfrage, Demo-Bestand. */
export async function vorbereiten(ctx) {
  const { page, basis } = ctx
  await page.goto(`${basis}/`, { waitUntil: 'domcontentloaded' })
  // Erst wenn die App steht, ist die Sprache erkannt und gemerkt. Vorher gesetzt, überschrieb
  // der Start «de» wieder mit der Browsersprache, und der Demo-Knopf hieß anders.
  await page.getByRole('button').first().waitFor({ timeout: 60_000 })
  await page.evaluate(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.sync.enabled', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    // Testkonto nur auf diesem Gerät (Tor der App), kein echtes Konto, kein Abgleich.
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Pixel-Messung', email: 'pixel@messung.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }))
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-4000-8000-000000000002', email: 'pixel@messung.test' } }))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Demo ansehen/ }).click({ timeout: 60_000 })
  await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 60_000 })
}

export async function oeffneProtokoll(ctx) {
  const { page, basis } = ctx
  await page.goto(`${basis}/profil`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('profile-devicecheck').click({ timeout: 60_000 })
  await page.getByTestId('guided').waitFor({ timeout: 60_000 })
}

const waehleSchritt = async (page, id) => {
  await page.getByTestId(`guided-step-${id}`).click()
  await page.locator(`[data-testid="guided-detail"][data-step="${id}"]`).waitFor()
}

/** Nach «Starten»: Kamera und Erkennung laden lassen, bis die Aufstellhilfe steht. Liefert null oder einen Fehlertext. */
async function warteAufAufstellhilfe(ctx, ms = 240_000) {
  const { page } = ctx
  await page.getByTestId('camera-counter').waitFor({ timeout: 60_000 })
  const t0 = Date.now()
  let hinweisGezeigt = false
  while (Date.now() - t0 < ms) {
    if (await page.getByTestId('camera-setup').isVisible()) return null
    if (await page.getByTestId('camera-unavailable').isVisible()) return (await page.getByTestId('camera-unavailable').innerText()).replace(/\s+/g, ' ').slice(0, 200)
    if (!hinweisGezeigt && Date.now() - t0 > 10_000 && !ctx.simulation) {
      hinweisGezeigt = true
      ctx.aufforderung('Am Telefon erscheint «Kamera zulassen?» – bitte «Bei Nutzung der App zulassen» (nur beim ersten Mal; bleibt für localhost gespeichert).')
    }
    await warte(500)
  }
  return 'Zeitüberschreitung beim Laden von Kamera und Erkennung'
}

const schliesseKamera = async (page) => {
  await page.getByRole('button', { name: 'Kamera schließen' }).click({ timeout: 20_000 })
}

/** Aus dem lokalen Speicher der App lesen (Protokoll, Durchgänge). */
export const leseSpeicher = (page, key) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }, key)

async function sendeCdp(ctx, methode, params = {}) {
  try {
    return await ctx.cdp.send(methode, params)
  } catch (e) {
    return null
  }
}

// ---------------------------------------------------------------------------
// Gerätekennung

export async function geraetKennung(ctx) {
  const { page, adb } = ctx
  const seite = await page.evaluate(async () => {
    const ua = navigator.userAgent
    const hi = navigator.userAgentData ? await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion', 'fullVersionList']).catch(() => ({})) : {}
    let gpu = null
    try {
      const c = document.createElement('canvas')
      const gl = c.getContext('webgl2') || c.getContext('webgl')
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
      gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl ? 'WebGL ohne Kennung' : null
    } catch {}
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
    return { standalone, ua, model: hi.model || null, platformVersion: hi.platformVersion || null, chrome: (hi.fullVersionList || []).find((b) => /Chrome|Chromium/.test(b.brand) && !/Not/.test(b.brand))?.version ?? (/Chrome\/([\d.]+)/.exec(ua) ?? [])[1] ?? null, kerne: navigator.hardwareConcurrency ?? null, speicherGb: navigator.deviceMemory ?? null, gpu, bildschirm: `${screen.width}x${screen.height}`, dpr: window.devicePixelRatio }
  })
  const k = {
    modell: seite.model || (ctx.simulation ? 'Simulation (Chromium ohne Gerät)' : null),
    android: seite.platformVersion,
    chrome: seite.chrome,
    user_agent: seite.ua,
    cpu_kerne: seite.kerne,
    speicher_gb: seite.speicherGb,
    gpu: seite.gpu,
    bildschirm: seite.bildschirm,
    dpr: seite.dpr,
    // Getrennt ausweisen: Browser-Tab und installierte App (Standalone-Fenster) werden nie vermischt.
    anzeige: seite.standalone ? 'installierte PWA' : 'Browser-Tab',
  }
  if (adb && !ctx.simulation) {
    const prop = (p) => adb.shell(`getprop ${p}`).out.trim() || null
    k.modell = prop('ro.product.model') ?? k.modell
    k.hersteller = prop('ro.product.manufacturer')
    k.android = prop('ro.build.version.release') ?? k.android
    k.sdk = prop('ro.build.version.sdk')
    k.build_id = prop('ro.build.id')
    k.sicherheitspatch = prop('ro.build.version.security_patch')
    k.soc = prop('ro.soc.model') ?? prop('ro.board.platform')
  }
  return k
}

// ---------------------------------------------------------------------------
// Abschnitt: Leistungstest (Bildrate je Modell/Rechenweg/Auflösung)

async function benchLauf(ctx, ms = 360_000) {
  const { page } = ctx
  await page.getByTestId('devicecheck-bench-run').click()
  await page.getByTestId('devicecheck-bench-running').waitFor({ timeout: 60_000 })
  const fehler = await sichtbar(page.getByTestId('devicecheck-bench-failed'), 1)
  if (fehler) throw new Error(await page.getByTestId('devicecheck-bench-failed').innerText())
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await page.getByTestId('devicecheck-bench-result').isVisible()) break
    if (await page.getByTestId('devicecheck-bench-failed').isVisible()) throw new Error((await page.getByTestId('devicecheck-bench-failed').innerText()).slice(0, 200))
    await warte(1000)
  }
  if (!(await page.getByTestId('devicecheck-bench-result').isVisible())) throw new Error('Leistungstest nicht rechtzeitig fertig')
  const vorschlag = (await page.getByTestId('devicecheck-bench-result').locator('p').first().innerText()).trim()
  // Der Vorschlag wird verworfen, nicht übernommen: die Einstellung der App bleibt wie sie war.
  await page.getByTestId('devicecheck-bench-discard').click()
  const proto = await leseSpeicher(page, 'kydon.pruefmodus.ablauf.v1')
  return { vorschlag, eintraege: proto?.steps?.model_compare?.bench ?? [] }
}

export async function abschnittLeistungstest(ctx) {
  try {
    await oeffneProtokoll(ctx)
    ctx.aufforderung('Telefon fest hinstellen (Kamera zeigt auf einen ruhigen Raum, am besten steht eine Person still im Bild). Der Leistungstest misst 5 Einstellungen nacheinander, etwa 1 bis 2 Minuten.')
    await ctx.countdown(ctx.kurz ? 3 : 10, 'Start')
    const r = await benchLauf(ctx)
    ctx.log('ok', `Leistungstest: ${r.eintraege.length} Einstellungen gemessen (${r.vorschlag})`)
    return { status: r.eintraege.length ? 'fertig' : 'fehlgeschlagen', anmerkung: r.vorschlag, ergebnisse: r.eintraege }
  } catch (e) {
    ctx.log('fehler', `Leistungstest: ${e.message}`)
    return { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 300), ergebnisse: [] }
  }
}

// ---------------------------------------------------------------------------
// Abschnitt: GPU-Ausfall nachbilden — die App muss während der Zählung auf die CPU zurückfallen.
// Die WebGL-Kontexte der Erkennung werden mit `WEBGL_lose_context` verloren (wie bei einem Treiberfehler);
// der Rückfall steht danach in der Telemetrie des (abgebrochenen) Durchgangs. Kein echter GPU-Reset.

export async function abschnittGpuAusfall(ctx) {
  const { page } = ctx
  const lesen = async () => {
    const t = await page.getByTestId('camera-stats').innerText().catch(() => '')
    const m = /([\d.,]+)\s*[^\d·]*·/.exec(t)
    return m ? Number(m[1].replace(',', '.')) : null
  }
  try {
    await oeffneProtokoll(ctx)
    await waehleSchritt(page, 'tracking_loss')
    await page.getByTestId('guided-action').click()
    await page.getByTestId('devicecheck-go').click()
    const fehler = await warteAufAufstellhilfe(ctx)
    if (fehler) throw new Error(fehler)
    await page.getByTestId('camera-start-anyway').click()
    await page.getByTestId('camera-count').waitFor({ timeout: 30_000 })
    await warte(ctx.kurz ? 4000 : 8000)
    const fpsVor = await lesen()
    const verloren = await page.evaluate(() => {
      let n = 0
      for (const g of window.__kydonPixel?.gl ?? []) {
        try { if (!g.isContextLost()) { const e = g.getExtension('WEBGL_lose_context'); if (e) { e.loseContext(); n++ } } } catch {}
      }
      return n
    })
    ctx.log('info', `GPU-Ausfall: ${verloren} WebGL-Kontext(e) verloren; warte auf den Rückfall auf die CPU`)
    let fpsNach = null
    const t0 = Date.now()
    while (Date.now() - t0 < (ctx.kurz ? 15_000 : 45_000)) {
      await warte(2000)
      fpsNach = await lesen()
      if (Date.now() - t0 > 8000 && fpsNach != null && fpsNach > 0) break
    }
    await schliesseKamera(page)
    await page.getByTestId('guided-detail').waitFor()
    const lauf = await leseSpeicher(page, 'kydon.pruefmodus.v1')
    const durchgang = (lauf?.runs ?? []).at(-1) ?? null
    const fehlerListe = durchgang?.telemetry?.errors ?? []
    const rueckfallGemeldet = fehlerListe.some((e) => e.code === 'fallback')
    const delegateEnde = durchgang?.pipeline?.pose?.delegate ?? null
    const rueckfall = verloren > 0 && rueckfallGemeldet && delegateEnde === 'CPU'
    ctx.log(rueckfall ? 'ok' : 'warn', `GPU-Ausfall: Rückfall auf CPU ${rueckfall ? 'ja' : 'NICHT bestätigt'} (Rechenweg am Ende: ${delegateEnde ?? '?'}, Bildrate ${fpsVor ?? '–'} → ${fpsNach ?? '–'})`)
    return {
      status: 'fertig',
      anmerkung: `Nachbildung: WebGL-Kontexte gezielt verloren (${verloren}); kein echter GPU-Reset. Durchgang unter Schritt «Trackingverlust» abgelegt, ohne Urteil.`,
      ergebnis: { kontexteVerloren: verloren, rueckfallGemeldet, delegateEnde, fpsVor, fpsNach, rueckfallAufCpu: rueckfall, fehler: fehlerListe.slice(-5) },
    }
  } catch (e) {
    ctx.log('fehler', `GPU-Ausfall-Probe: ${e.message}`)
    await page.getByRole('button', { name: 'Kamera schließen' }).click({ timeout: 3000 }).catch(() => {})
    return { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 300) }
  }
}

// ---------------------------------------------------------------------------
// Abschnitt: Dauerlauf (Bildrate und Speicher über mehrere Minuten, Telefon unbewegt)

async function probeSpeicher(ctx, t, nr = 0) {
  const { page } = ctx
  await sendeCdp(ctx, 'HeapProfiler.collectGarbage')
  const h = await sendeCdp(ctx, 'Runtime.getHeapUsage')
  const dom = await sendeCdp(ctx, 'Memory.getDOMCounters')
  const live = await page.evaluate(() => {
    const txt = (id) => document.querySelector(`[data-testid="${id}"]`)?.textContent ?? ''
    const druck = window.__kydonPixel?.druck ?? []
    return { stats: txt('camera-stats'), zaehlung: txt('camera-count'), druck: druck.length ? druck[druck.length - 1].state : null, druckN: druck.length }
  })
  const m = /([\d.,]+)\s*[^\d·]*·\s*([\d.,]+)\s*ms/.exec(live.stats)
  const zahl = (s) => (s == null ? null : Number(String(s).replace(',', '.')))
  // Werte von außen (nur am Gerät): Strom und Spannung je Probe; PSS alle 30 s, Temperatur und Thermalstatus alle 60 s.
  let pss = null
  let strom = { stromMa: null, spannungV: null }
  let thermal = null
  let tempC = null
  if (ctx.adb && !ctx.simulation) {
    const alle = (sek) => Math.max(1, Math.round(sek / ctx.probeS))
    strom = parseStrom(ctx.adb.shell('cat /sys/class/power_supply/battery/current_now /sys/class/power_supply/battery/voltage_now 2>/dev/null').out)
    if (nr % alle(30) === 0) pss = parsePssMb(ctx.adb.shell('dumpsys meminfo com.android.chrome', { timeout: 20_000 }).out)
    if (nr % alle(60) === 0) {
      thermal = parseThermalStatus(ctx.adb.shell('dumpsys thermalservice', { timeout: 20_000 }).out)
      tempC = parseAkku(ctx.adb.shell('dumpsys battery').out).tempC
    }
  }
  return {
    t,
    heapMb: h ? Math.round((h.usedSize / 1_048_576) * 100) / 100 : null,
    heapGesamtMb: h ? Math.round((h.totalSize / 1_048_576) * 100) / 100 : null,
    knoten: dom?.nodes ?? null,
    hoerer: dom?.jsEventListeners ?? null,
    fps: m ? zahl(m[1]) : null,
    ms: m ? zahl(m[2]) : null,
    zaehlung: live.zaehlung === '' ? null : Number(live.zaehlung),
    druck: live.druck,
    pssMb: pss,
    stromMa: strom.stromMa,
    spannungV: strom.spannungV,
    thermal,
    tempC,
  }
}

export async function abschnittDauerlauf(ctx) {
  const { page } = ctx
  const dauerS = ctx.dauerS
  const proben = []
  try {
    await oeffneProtokoll(ctx)
    const akkuVor = ctx.adb && !ctx.simulation ? parseAkku(ctx.adb.shell('dumpsys battery').out) : null
    // Batteriestatistik ab hier zählen lassen (Android: dumpsys batterystats --reset; ohne Root).
    if (ctx.adb && !ctx.simulation) {
      const r = ctx.adb.shell('dumpsys batterystats --reset', { timeout: 30_000 })
      if (r.code !== 0) ctx.log('warn', 'Batteriestatistik ließ sich nicht zurücksetzen: Energie wird nicht aus der Statistik gelesen')
    }
    ctx.aufforderung(`Telefon FEST hinstellen (Stativ oder angelehnt), Kamera auf einen ruhigen Raum, NIEMAND im Bild, Telefon nicht berühren. Dauerlauf ${Math.round(dauerS / 60 * 10) / 10} Minuten – hier gibt es nichts zu tun außer warten.`)
    await ctx.countdown(ctx.kurz ? 3 : 15, 'Start')
    await waehleSchritt(page, 'camera_basic')
    await page.getByTestId('guided-action').click()
    await page.getByTestId('devicecheck-go').click()
    const fehler = await warteAufAufstellhilfe(ctx)
    if (fehler) throw new Error(fehler)
    await page.getByTestId('camera-start-anyway').click()
    await page.getByTestId('camera-count').waitFor({ timeout: 30_000 })
    const t0 = Date.now()
    let n = 0
    while ((Date.now() - t0) / 1000 < dauerS) {
      const t = (Date.now() - t0) / 1000
      proben.push(await probeSpeicher(ctx, t, n))
      n++
      if (n % 12 === 0) console.log(`    … Dauerlauf ${Math.round(t)} von ${dauerS} s · Heap ${proben.at(-1).heapMb} MB · ${proben.at(-1).fps ?? '–'} B/s`)
      const rest = ctx.probeS * 1000 - ((Date.now() - t0) % (ctx.probeS * 1000))
      await warte(Math.min(rest, Math.max(0, dauerS * 1000 - (Date.now() - t0))))
    }
    proben.push(await probeSpeicher(ctx, (Date.now() - t0) / 1000, n))
    await schliesseKamera(page)
    await page.getByTestId('guided-detail').waitFor()
    const akkuNach = ctx.adb && !ctx.simulation ? parseAkku(ctx.adb.shell('dumpsys battery').out) : null
    const bsBenutzer = ctx.adb && !ctx.simulation ? uidName(ctx.adb.shell('dumpsys package com.android.chrome', { timeout: 30_000 }).out) : null
    const bs = ctx.adb && !ctx.simulation ? parseBatterystats(ctx.adb.shell('dumpsys batterystats', { timeout: 60_000 }).out, bsBenutzer) : null
    const k = dauerlaufKennzahlen(proben, ctx.einlaufS)
    ctx.log('ok', `Dauerlauf: ${k.dauerS} s, Median ${k.fps.median ?? '–'} B/s, Heap-Steigung ${k.heap.mbJeMin ?? '–'} MB/min (${k.heap.n} Proben)`)
    // Telemetrie des gespeicherten (abgebrochenen) Durchgangs
    const lauf = await leseSpeicher(page, 'kydon.pruefmodus.v1')
    const durchgang = (lauf?.runs ?? lauf ?? []).at?.(-1) ?? null
    const ladend = akkuNach?.ladend ?? akkuVor?.ladend ?? null
    const tm = durchgang?.telemetry ?? {}
    const temps = proben.map((p) => p.tempC).filter((v) => typeof v === 'number')
    const fehlerCodes = (tm.errors ?? []).map((e) => e.code)
    const zusatz = {
      latenz: { median: tm.latencyMs?.median ?? null, p95: tm.latencyMs?.p95 ?? null },
      verarbeitungMedian: tm.procMs?.median ?? null,
      verarbeitungMax: tm.procMs?.max ?? null,
      temperatur: { min: temps.length ? Math.min(...temps) : null, max: temps.length ? Math.max(...temps) : null },
      drosselung: drosselungAus(proben, ctx.einlaufS),
      stabilitaet: stabilitaetAus(proben, ctx.einlaufS, fehlerCodes),
      energie: energieAus(proben, bs, ladend),
      beschleunigung: beschleunigungAus({ delegate: durchgang?.pipeline?.pose?.delegate ?? null, gpuError: durchgang?.pipeline?.pose?.gpuError ?? null, rueckfaelle: fehlerCodes.filter((c) => c === 'fallback').length }),
      benutzer: bsBenutzer,
    }
    ctx.log('info', `Zusatz: Drosselung ${zusatz.drosselung.anzeichen}; Lücken ${zusatz.stabilitaet.luecken}; Rechenweg ${zusatz.beschleunigung.tatsaechlich ?? '?'}`)
    return {
      status: 'fertig',
      anmerkung: `Aufstellhilfe übersprungen («trotzdem starten»), Zählung ohne Person; ${proben.length} Proben alle ${ctx.probeS} s`,
      kennzahlen: { ...k, drosselung: zusatz.drosselung, stabilitaet: zusatz.stabilitaet, latenz: zusatz.latenz, temperatur: zusatz.temperatur, thermalMax: zusatz.drosselung.thermalMax },
      zusatz,
      proben,
      akku: { vor: akkuVor, nach: akkuNach },
      durchgang: durchgang && { id: durchgang.id, modell: durchgang.pipeline?.pose?.model ?? null, rechenweg: durchgang.pipeline?.pose?.delegate ?? null, inferenz_fps: durchgang.telemetry?.inferenceFps ?? null, kamera_fps: durchgang.telemetry?.cameraFps ?? null, verworfen_anteil: durchgang.telemetry?.droppedShare ?? null, verarbeitet_ms: durchgang.telemetry?.procMs ?? null },
    }
  } catch (e) {
    ctx.log('fehler', `Dauerlauf: ${e.message}`)
    const k = proben.length ? dauerlaufKennzahlen(proben, ctx.einlaufS) : null
    return { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 300), kennzahlen: k, proben }
  }
}

// ---------------------------------------------------------------------------
// Abschnitt: Kamera öffnen und schließen (Schritt 12 des geführten Ablaufs)

export async function abschnittZyklen(ctx) {
  const { page } = ctx
  try {
    await oeffneProtokoll(ctx)
    await waehleSchritt(page, 'open_close')
    ctx.aufforderung(`Kamera ${ctx.zyklen}-mal automatisch öffnen und schließen – nichts tun.`)
    for (let i = 1; i <= ctx.zyklen; i++) {
      await page.getByTestId('guided-cycle').click()
      const fehler = await warteAufAufstellhilfe(ctx, 180_000)
      if (fehler) ctx.log('warn', `Zyklus ${i}: ${fehler}`)
      await schliesseKamera(page).catch(async () => { await page.keyboard.press('Escape') })
      await page.locator('[data-testid="guided-detail"][data-step="open_close"]').waitFor({ timeout: 30_000 })
    }
    const proto = await leseSpeicher(page, 'kydon.pruefmodus.ablauf.v1')
    const zyklen = proto?.steps?.open_close?.cycles ?? []
    const live = zyklen.filter((c) => c.cameraLive && c.modelLoaded && !c.error).length
    ctx.log('ok', `Öffnen/Schließen: ${live} von ${zyklen.length} Zyklen mit Kamera und Erkennung`)
    return { status: 'fertig', anmerkung: `${live} von ${zyklen.length} Zyklen vollständig`, zyklen }
  } catch (e) {
    ctx.log('fehler', `Zyklen: ${e.message}`)
    return { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 300), zyklen: [] }
  }
}

// ---------------------------------------------------------------------------
// Abschnitt: Front- und Rückkamera (Schritt 2)

export async function abschnittKameraWechsel(ctx) {
  const { page } = ctx
  const facing = () => page.evaluate(() => { const v = document.querySelector('video'); const t = v?.srcObject?.getVideoTracks?.()[0]; return t ? (t.getSettings().facingMode ?? null) : null })
  try {
    await oeffneProtokoll(ctx)
    await waehleSchritt(page, 'camera_switch')
    await page.getByTestId('guided-action').click()
    await page.getByTestId('devicecheck-go').click()
    const fehler = await warteAufAufstellhilfe(ctx)
    if (fehler) throw new Error(fehler)
    const erste = await facing()
    let zweite = null
    let gewechselt = false
    if (await page.getByTestId('camera-flip').isVisible()) {
      await page.getByTestId('camera-flip').click()
      await warte(1500)
      const f2 = await warteAufAufstellhilfe(ctx, 60_000)
      if (!f2) { zweite = await facing(); gewechselt = true }
    }
    await schliesseKamera(page)
    ctx.log(gewechselt ? 'ok' : 'warn', `Kamerawechsel: ${erste ?? '?'} → ${zweite ?? 'kein Wechsel möglich'}`)
    return { status: 'fertig', anmerkung: gewechselt ? '' : 'nur eine Kamera angeboten oder Wechsel nicht möglich', erste, zweite, gewechselt }
  } catch (e) {
    ctx.log('fehler', `Kamerawechsel: ${e.message}`)
    return { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 300) }
  }
}

// ---------------------------------------------------------------------------
// Abschnitt: Bewegung vor der Kamera (Kniebeugen u. a.) — automatisiert bis zur Aufforderung

export const BEWEGUNGEN = [
  { id: 'squat', name: 'Kniebeugen', ort: 'seitlich zur Kamera, ganzer Körper im Bild, Telefon in Hüfthöhe 2–3 m entfernt', ziel: 10 },
  { id: 'push_up', name: 'Liegestütze', ort: 'seitlich, Telefon auf dem Boden 2 m entfernt', ziel: 10 },
  { id: 'biceps_curl', name: 'Bizepscurls', ort: 'frontal oder leicht seitlich, Oberkörper im Bild', ziel: 10 },
  { id: 'lunge', name: 'Ausfallschritte', ort: 'seitlich, ganzer Körper im Bild', ziel: 10 },
  { id: 'shoulder_press', name: 'Schulterdrücken', ort: 'frontal, Oberkörper und Arme im Bild', ziel: 10 },
]

async function frageZahl(ctx, text, vorgabe) {
  if (ctx.ohneFragen || !ctx.frage) return { wert: vorgabe, quelle: 'Vorgabe, nicht bestätigt' }
  const antwort = await ctx.frage(`${text} [${vorgabe}] `, 120_000)
  const z = Number(String(antwort ?? '').trim())
  return Number.isInteger(z) && z >= 0 && z < 1000 && String(antwort).trim() !== '' ? { wert: z, quelle: 'Betreiber genannt' } : { wert: vorgabe, quelle: 'Vorgabe, nicht bestätigt' }
}

async function bewegungsschritt(ctx, def, erstes) {
  const { page } = ctx
  const t = { id: def.id, name: def.name, vorgabe: def.ziel, start: null, ende: null, erkannt: null, tatsaechlich: null, referenzQuelle: null, status: 'fertig' }
  try {
    await oeffneProtokoll(ctx)
    await waehleSchritt(page, def.id)
    await page.getByTestId('guided-action').click()
    await page.getByTestId('devicecheck-go').click()
    const fehler = await warteAufAufstellhilfe(ctx)
    if (fehler) throw new Error(fehler)
    const vorlauf = ctx.kurz ? 2 : 20
    ctx.aufforderung(`Gleich ${def.ziel} ${def.name}: ${def.ort}. Stell dich jetzt hin. Los geht es in ${vorlauf} s – dann ${def.ziel} saubere Wiederholungen in normalem Tempo, danach ruhig stehen bleiben.`)
    await ctx.countdown(vorlauf, 'Start')
    if (await page.getByTestId('camera-setup').isVisible()) await page.getByTestId('camera-start-anyway').click()
    await page.getByTestId('camera-count').waitFor({ timeout: 30_000 })
    t.start = jetzt()
    console.log('\n  ▶ LOS – jetzt die Wiederholungen!\n')
    const fenster = ctx.kurz ? 3 : ctx.fensterS
    const t0 = Date.now()
    let erreichtSeit = null
    while ((Date.now() - t0) / 1000 < fenster) {
      const c = Number(await page.getByTestId('camera-count').innerText().catch(() => '0')) || 0
      if (c >= def.ziel) erreichtSeit ??= Date.now()
      else erreichtSeit = null
      if (erreichtSeit && Date.now() - erreichtSeit > 6000) break // Ziel erreicht, 6 s Nachlauf für Zuviel-Zählung
      await warte(500)
    }
    t.ende = jetzt()
    console.log('\n  ■ STOPP – ruhig stehen bleiben.\n')
    t.erkannt = Number(await page.getByTestId('camera-count').innerText().catch(() => '0')) || 0
    const referenz = ctx.simulation ? { wert: null, quelle: 'Simulation: keine Person im Bild' } : await frageZahl(ctx, `Wie viele ${def.name} hast du wirklich gemacht?`, def.ziel)
    t.tatsaechlich = referenz.wert
    t.referenzQuelle = referenz.quelle
    // Durchgang abschließen: ab einer gezählten Wiederholung geht «Satz fertig»; die Simulation nutzt +1, um den Weg zu prüfen.
    if (t.erkannt > 0 || (ctx.simulation && erstes)) {
      if (t.erkannt === 0) await page.getByRole('button', { name: '+1' }).click()
      await page.getByTestId('camera-done').click()
      await page.getByTestId('feedback-summary-done').click({ timeout: 20_000 }).catch(() => {})
      const feld = page.getByTestId('devicecheck-confirm').getByLabel('Tatsächlich gemacht')
      if (await sichtbar(feld, 20_000)) {
        if (t.tatsaechlich != null) await feld.fill(String(t.tatsaechlich))
        await page.getByTestId('devicecheck-save').click()
      }
    } else {
      // Nichts gezählt: kein «Satz fertig» möglich. Der Durchgang bleibt als abgebrochen im Protokoll, die Zahl 0 steht hier.
      await schliesseKamera(page)
      t.anmerkung = 'nichts gezählt (App erlaubt «Satz fertig» erst ab 1 Wiederholung); Durchgang abgebrochen gespeichert'
    }
    ctx.log(t.erkannt === t.tatsaechlich ? 'ok' : 'warn', `${def.name}: erkannt ${t.erkannt}, tatsächlich ${t.tatsaechlich ?? '–'} (${t.referenzQuelle})`)
  } catch (e) {
    t.status = 'fehlgeschlagen'
    t.anmerkung = String(e.message).slice(0, 300)
    ctx.log('fehler', `${def.name}: ${t.anmerkung}`)
    await page.getByRole('button', { name: 'Kamera schließen' }).click({ timeout: 3000 }).catch(() => {})
  }
  return t
}

export async function abschnittBewegung(ctx) {
  const wahl = BEWEGUNGEN.filter((b) => ctx.bewegungen.includes(b.id))
  const schritte = []
  for (const [i, def] of wahl.entries()) schritte.push(await bewegungsschritt(ctx, def, i === 0))
  const fertig = schritte.filter((s) => s.status === 'fertig').length
  return { status: schritte.length && fertig === schritte.length ? 'fertig' : schritte.length ? 'fehlgeschlagen' : 'übersprungen', anmerkung: `${fertig} von ${schritte.length} Übungen`, schritte }
}

// ---------------------------------------------------------------------------
// Abschnitt: Netz aus (Flugmodus). Die Seite läuft über das Kabel (adb reverse) und braucht kein Netz.
// Ablauf: Betreiber schaltet den Flugmodus ein (Prüfung über adb, nicht über Angaben), die Kamera zählt ein
// Fenster lang, der Netzwächter zählt alle Anfragen nach außen, dann schaltet der Betreiber den Flugmodus aus.

const flugmodusStand = (ctx) => (ctx.adb && !ctx.simulation ? parseFlugmodus(ctx.adb.shell('settings get global airplane_mode_on').out) : null)
const wlanStand = (ctx) => (ctx.adb && !ctx.simulation ? parseWlan(ctx.adb.shell('dumpsys wifi', { timeout: 30_000 }).out) : null)

async function warteAuf(ms, pruefe) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await pruefe()) return true
    await warte(3000)
  }
  return false
}

export async function abschnittOffline(ctx) {
  const { page } = ctx
  const netz = ctx.netz ?? { aktiv: false, versuche: 0, blockiert: 0, hosts: [] }
  if (ctx.simulation || !ctx.adb) return { status: 'übersprungen', anmerkung: 'nur am Gerät: in der Simulation gibt es keinen Flugmodus zu schalten' }
  const vorher = flugmodusStand(ctx)
  if (vorher === true) ctx.log('warn', 'Flugmodus war schon an, bevor der Abschnitt begann')
  try {
    ctx.aufforderung('Flugmodus EINSCHALTEN (oben wischen → Flugmodus antippen). Die Messung läuft danach über das Kabel weiter. Sonst nichts tun.')
    const an = await warteAuf(90_000, async () => flugmodusStand(ctx) === true)
    if (!an) return { status: 'übersprungen', anmerkung: 'Flugmodus nicht eingeschaltet (90 s gewartet)', bewertung: { status: 'übersprungen', grund: 'Flugmodus wurde nicht eingeschaltet' } }
    const wlanNachFlugmodus = wlanStand(ctx)
    const versuchVor = netz.versuche
    const blockVor = netz.blockiert
    await oeffneProtokoll(ctx)
    await waehleSchritt(page, 'camera_basic')
    await page.getByTestId('guided-action').click()
    await page.getByTestId('devicecheck-go').click()
    const fehler = await warteAufAufstellhilfe(ctx)
    if (fehler) throw new Error(fehler)
    await page.getByTestId('camera-start-anyway').click()
    await page.getByTestId('camera-count').waitFor({ timeout: 30_000 })
    const proben = []
    const dauerS = ctx.offlineS ?? 120
    const t0 = Date.now()
    while ((Date.now() - t0) / 1000 < dauerS) {
      proben.push(await probeSpeicher(ctx, (Date.now() - t0) / 1000, proben.length))
      await warte(Math.min(ctx.probeS * 1000, Math.max(0, dauerS * 1000 - (Date.now() - t0))))
    }
    await schliesseKamera(page)
    await page.getByTestId('guided-detail').waitFor()
    const versucheImFenster = netz.versuche - versuchVor
    const blockiertImFenster = netz.blockiert - blockVor
    ctx.aufforderung('Flugmodus wieder AUSSCHALTEN.')
    const aus = await warteAuf(90_000, async () => flugmodusStand(ctx) === false)
    const fps = proben.map((p) => p.fps).filter((v) => typeof v === 'number')
    const bewertung = bewerteOffline({ flugmodusAn: an, flugmodusAus: aus, netzWaechter: netz.aktiv, fpsProben: fps, versucheImFenster, blockiertImFenster })
    ctx.log(bewertung.status === 'fertig' ? 'ok' : 'warn', `Netz aus: ${bewertung.grund}`)
    return {
      status: bewertung.status,
      anmerkung: bewertung.grund,
      bewertung,
      ergebnis: {
        fpsMedian: median(fps),
        proben: fps.length,
        versucheImFenster,
        blockiertImFenster,
        hosts: [...netz.hosts],
        flugmodusVorher: vorher,
        wlanNachFlugmodus,
        flugmodusAus: aus,
      },
    }
  } catch (e) {
    ctx.log('fehler', `Netz aus: ${e.message}`)
    await page.getByRole('button', { name: 'Kamera schließen' }).click({ timeout: 3000 }).catch(() => {})
    if (flugmodusStand(ctx) === true) ctx.aufforderung('Flugmodus wieder AUSSCHALTEN (Abbruch im Netz-aus-Abschnitt).')
    return { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 300), bewertung: { status: 'fehlgeschlagen', grund: String(e.message).slice(0, 200) } }
  }
}

// ---------------------------------------------------------------------------
// Abschnitt: Akku, CPU-Druck, Speicherangebot (Schritt 14) plus Werte von außen

export async function abschnittEnergie(ctx, dauerlauf) {
  const { page, adb } = ctx
  try {
    await oeffneProtokoll(ctx)
    await waehleSchritt(page, 'energy')
    await page.getByTestId('guided-energy-check').click()
    await page.getByTestId('guided-energy-battery').waitFor({ timeout: 20_000 })
    const text = async (id) => (await page.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
    const angebot = { akku: await text('guided-energy-battery'), druck: await text('guided-energy-pressure'), speicher: await text('guided-energy-memory'), temperatur: await text('guided-energy-temperature') }
    const seite = await page.evaluate(async () => {
      const S = window.__kydonPixel ?? { druck: [], druckStatus: 'unbekannt' }
      let akku = null
      try { const b = await navigator.getBattery(); akku = { level: b.level, charging: b.charging } } catch {}
      return { druckStatus: S.druckStatus, druck: S.druck, akku }
    })
    const rang = { nominal: 0, fair: 1, serious: 2, critical: 3 }
    const maxStufe = seite.druck.length ? Math.max(...seite.druck.map((d) => rang[d.state] ?? 0)) : null
    const proben = dauerlauf?.proben ?? []
    const pss = proben.map((p) => p.pssMb).filter((v) => typeof v === 'number')
    const vor = dauerlauf?.akku?.vor ?? null
    const nach = dauerlauf?.akku?.nach ?? null
    const thermal = adb && !ctx.simulation ? parseThermalStatus(adb.shell('dumpsys thermalservice', { timeout: 20_000 }).out) : null
    const e = {
      status: 'fertig',
      anmerkung: ctx.simulation ? 'Simulation: Schnittstellen des Prüfrechners, nicht des Telefons' : '',
      angebot,
      browserAkku: seite.akku,
      druckStatus: seite.druckStatus,
      druckMeldungen: seite.druck.length,
      druckMaxStufe: maxStufe,
      akkuStartPct: vor?.level ?? (seite.akku ? Math.round(seite.akku.level * 100) : null),
      akkuEndePct: nach?.level ?? null,
      tempStartC: vor?.tempC ?? null,
      tempEndeC: nach?.tempC ?? null,
      ladend: nach?.ladend ?? vor?.ladend ?? seite.akku?.charging ?? null,
      thermalStatus: thermal,
      pssMaxMb: pss.length ? Math.max(...pss) : null,
      pssMedianMb: median(pss),
    }
    ctx.log('ok', `Energie: Akku ${angebot.akku || '?'}; CPU-Druck ${angebot.druck || '?'}; Meldungen ${e.druckMeldungen}`)
    return e
  } catch (err) {
    ctx.log('fehler', `Energie: ${err.message}`)
    return { status: 'fehlgeschlagen', anmerkung: String(err.message).slice(0, 300) }
  }
}

// ---------------------------------------------------------------------------
// Abschnitt: Aufnahme-Export der App (JSON/CSV des Prüfablaufs) — wie ihn der Betreiber sonst von Hand holen müsste

export async function abschnittAppExport(ctx) {
  const { page } = ctx
  try {
    await oeffneProtokoll(ctx)
    await page.evaluate(() => { if (window.__kydonPixel) window.__kydonPixel.downloads.length = 0 })
    await page.getByTestId('guided-export-json').click()
    await page.getByTestId('guided-export-csv').click()
    await page.waitForFunction(() => (window.__kydonPixel?.downloads ?? []).length >= 2, null, { timeout: 20_000 })
    const dl = await page.evaluate(() => window.__kydonPixel.downloads)
    const json = dl.find((d) => /\.json$/.test(d.name))
    const csv = dl.find((d) => /\.csv$/.test(d.name))
    let appExport = null
    try { appExport = JSON.parse(json.text) } catch { /* Datei bleibt trotzdem erhalten */ }
    ctx.log('ok', `App-Export: ${json?.name}, ${csv?.name}`)
    return { status: 'fertig', anmerkung: 'Dateien liegen zusätzlich im Download-Ordner des Browsers', appExport, dateien: { json, csv } }
  } catch (e) {
    // Rückfall: Daten direkt aus dem lokalen Speicher der App
    ctx.log('warn', `App-Export über Schaltflächen nicht möglich (${e.message}); lese lokalen Speicher`)
    const rueck = {
      format: 'kydon.devicecheck',
      quelle: 'lokaler Speicher (Rückfall)',
      runs: await leseSpeicher(page, 'kydon.pruefmodus.v1'),
      protocol: await leseSpeicher(page, 'kydon.pruefmodus.ablauf.v1'),
    }
    return { status: 'fehlgeschlagen', anmerkung: String(e.message).slice(0, 200), appExport: rueck, dateien: {} }
  }
}
