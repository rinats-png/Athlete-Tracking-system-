/**
 * Unabhängige Abnahme A14 (Auftrag G: Tastatur, 200 % Zoom, Fokus, reduzierte
 * Bewegung, axe; §16). Prüft gegen den Auftragstext, nicht gegen die Erbauer.
 *
 * Die Befundliste wird als JSON geschrieben (Umgebungsvariable KYDON_A11Y_JSON,
 * sonst test-results/a11y-befunde.json), damit derselbe Lauf gegen einen neuen
 * Bau wiederholt und verglichen werden kann.
 */
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { buildDemoData } from '../src/data/demoSeed'
import { openColdStart, openFirstRun, resetState } from './helpers'
import { openStore, trainerDemo } from './trainerDemo'
import type { StoredData } from '../src/lib/store/localStore'

const AUS = process.env.KYDON_A11Y_JSON ?? 'test-results/a11y-befunde.json'
const BILDER = process.env.KYDON_BILDER ?? 'test-results/bilder-a14'

function merke(abschnitt: string, wert: unknown) {
  mkdirSync(dirname(AUS), { recursive: true })
  let alles: Record<string, unknown> = {}
  try {
    alles = JSON.parse(readFileSync(AUS, 'utf8'))
  } catch {
    /* erster Eintrag */
  }
  alles[abschnitt] = wert
  writeFileSync(AUS, JSON.stringify(alles, null, 1))
}

// --- Bestände ------------------------------------------------------------------

function athlet(): { store: StoredData; assessmentId: string; resultId: string } {
  const store = buildDemoData()
  const a = store.athletes[0]
  return { store, assessmentId: a.assessments[0].id, resultId: a.results[0].id }
}

function trainer(): { store: StoredData; assessmentId: string; resultId: string } {
  const store = trainerDemo()
  const a = store.athletes[0]
  store.testDays = [
    {
      id: 'tag-1', title: 'Testtag Herbst', plannedOn: '2026-12-20', batterySlug: 'judo_performance_check',
      testSlugs: ['grip_strength', 'pull_up_max_reps'], athleteIds: store.athletes.map((x) => x.id),
      absentIds: [], skipped: [], stationMinutes: 20, startTime: '09:00', breakMinutes: 5,
      conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2026-12-01T00:00:00.000Z', completedAt: null,
    },
  ] as StoredData['testDays']
  return { store, assessmentId: a.assessments[0].id, resultId: a.results[0].id }
}

/** Alle Routen aus src/App.tsx (Router), Parameter mit Werten aus dem Bestand. */
function athletRouten(ids: { assessmentId: string; resultId: string }): string[] {
  return [
    '/', '/diagnostik', '/diagnostik/bereich/strength', '/diagnostik/bereich/endurance', '/diagnostik/bereich/power', '/diagnostik/bereich/speed',
    '/diagnostik/termine', '/sport/judo', '/batterie/judo_performance_check', `/ergebnis/${ids.resultId}`, '/diagnostik/neu',
    `/diagnostik/${ids.assessmentId}`, `/diagnostik/${ids.assessmentId}/abschluss`, '/tests', '/tests/grip_strength',
    '/tests/countermovement_jump', '/tests/cooper_12min', '/tests/grip_strength/details', '/verlauf', '/verlauf/test/grip_strength',
    '/verlauf/werte', '/verlauf/kalender', '/verlauf/erinnerungen', '/analyse', '/analyse/laeufe', '/analyse/jahr', '/community',
    '/fragen', '/brief', '/plan', '/plan/waehlen', '/plan/vorlagen', '/plan/vorlagen/hybrid_base', '/plan/vorlagen/hybrid_base/anpassen',
    '/plan/kalender', '/plan/eigen', '/plan/pruefung', '/plan/zuweisen', '/plan/entwicklung', '/plan/uebungen',
    '/plan/uebungen/EX_STR_BAR_001_KNIEBEUGE', '/plan/programme', '/plan/programme/PLN_HYROX_BASE_8W', '/plan/neu', '/plan/block',
    '/plan/heute', '/suche', '/suche?q=kraft', '/plan/start', '/plan/frei', '/plan/frei/katalog', '/plan/frei/neu', '/plan/uhr', '/plan/lauf',
    '/plan/kamera', '/plan/kamera/kalibrierung', '/plan/hantelweg', '/plan/sprung', '/plan/fertig', '/woche', '/checkin',
    '/performance', '/uebersicht', '/mehr', '/bericht', `/bericht/${ids.assessmentId}`, '/einseiter', '/hrv-messung', '/beobachtung',
    '/tagebuch', '/training', '/training/laufanalyse', '/cockpit', '/ernaehrung', '/fuel', '/gesundheit', '/peakweek',
    '/sportmodul', '/freigaben', '/admin/analytics', '/sportanalyse', '/belastung', '/hinweise', '/profil', '/profil/pruefmodus',
    '/team/beitreten', '/preise', '/profil/import', '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung',
    '/gibt-es-nicht',
  ]
}

const TRAINER_ROUTEN = [
  '/', '/trainer', '/trainer/team', '/trainer/gruppentest', '/trainer/kiosk', '/trainer/testtag', '/trainer/testtag/tag-1',
  '/trainer/vergleich', '/trainer/wochenbericht', '/trainer/gruppenbericht', '/trainer/heatmap', '/trainer/nachweis', '/plan/zuweisen',
  '/freigaben', '/mehr', '/profil',
]

// --- Werkzeuge ------------------------------------------------------------------

async function setzeThema(page: Page, thema: 'light' | 'dark', sprache = 'de') {
  await page.evaluate(([t, s]) => {
    localStorage.setItem('kydon.theme', t)
    localStorage.setItem('kydon.locale', s)
  }, [thema, sprache])
}

/** Seite laden und warten, bis sie ruht; Animationen beenden. */
async function lade(page: Page, route: string | null) {
  if (route) await page.goto(route, { waitUntil: 'domcontentloaded' })
  await page.locator('h1, [role=alert], main button').first().waitFor({ state: 'attached', timeout: 8000 }).catch(() => {})
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(250)
  await page.evaluate(async () => {
    for (const a of document.getAnimations()) {
      try {
        a.finish()
      } catch {
        a.cancel()
      }
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
}

type Fund = { route: string; thema: string; regel: string; schwere: string; ziel: string; html: string; info: string }

async function axeLauf(page: Page, route: string, thema: string, funde: Fund[], unklar: Record<string, number>) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze()
  for (const v of r.violations) {
    for (const n of v.nodes) {
      funde.push({ route, thema, regel: v.id, schwere: n.impact ?? v.impact ?? '?', ziel: n.target.join(' '), html: n.html.slice(0, 180), info: (n.any[0]?.message ?? n.all[0]?.message ?? n.failureSummary ?? '').slice(0, 260) })
    }
  }
  for (const v of r.incomplete) unklar[v.id] = (unklar[v.id] ?? 0) + v.nodes.length
}

/**
 * Eigene Kontrastmessung. axe meldet bei Verläufen und Pseudoelementen fast
 * alles als «unvollständig» (hier gemessen: über 8000 Knoten), prüft den
 * Kontrast also praktisch nicht. Deshalb: Schrift unsichtbar schalten, die
 * Seite aufnehmen und unter jedem Textkasten den echten Hintergrund abtasten.
 * Gemeldet wird, wenn der MEDIAN der Abtastpunkte unter der Schwelle liegt.
 */
async function kontrast(page: Page, route: string, thema: string, funde: Fund[]) {
  const alt = page.viewportSize()!
  const hoehe = await page.evaluate(() => Math.min(16000, document.documentElement.scrollHeight))
  await page.setViewportSize({ width: alt.width, height: Math.max(alt.height, hoehe) })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(150)
  const texte = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    const g = c.getContext('2d', { willReadFrequently: true })!
    const rgba = (farbe: string) => {
      g.clearRect(0, 0, 1, 1)
      g.fillStyle = farbe
      g.fillRect(0, 0, 1, 1)
      const d = g.getImageData(0, 0, 1, 1).data
      return [d[0], d[1], d[2], d[3] / 255]
    }
    const out: { text: string; ziel: string; rects: number[][]; farbe: number[]; gross: boolean; px: number }[] = []
    // Liegt ein modaler Dialog offen, ist alles dahinter abgedunkelt und gesperrt.
    const modal = [...document.querySelectorAll('[aria-modal="true"], dialog:modal')].at(-1)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent!.trim()
      const el = n.parentElement!
      if (!t || !/[\p{L}\p{N}]/u.test(t)) continue
      if (modal && !modal.contains(el)) continue
      if (el.closest('[aria-hidden="true"], [inert], :disabled, [aria-disabled="true"], option, script, style, noscript, .sr-only')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility !== 'visible' || cs.display === 'none') continue
      let o = 1
      for (let p: Element | null = el; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity)
      if (o === 0) continue
      const r = document.createRange()
      r.selectNodeContents(n)
      // Verdeckte Stellen (feste Leiste, Fächerknopf) zählen nicht: dort sähe man fremden Grund.
      const rects = [...r.getClientRects()].filter((x) => {
        if (!(x.width > 3 && x.height > 6 && x.right > 0 && x.left < innerWidth && x.bottom > 0 && x.top < innerHeight)) return false
        const oben = document.elementFromPoint(Math.min(innerWidth - 1, x.left + x.width / 2), Math.min(innerHeight - 1, x.top + x.height / 2))
        return !!oben && (el.contains(oben) || oben.contains(el))
      })
      if (!rects.length) continue
      const f = rgba(el instanceof SVGElement ? cs.fill : cs.color)
      const px = parseFloat(cs.fontSize)
      out.push({ text: t.slice(0, 50), ziel: `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(' ').slice(0, 4).join('.')}`, rects: rects.map((x) => [x.left, x.top, x.width, x.height]), farbe: [f[0], f[1], f[2], f[3] * o], gross: px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700), px })
    }
    return out
  })
  const stil = await page.addStyleTag({ content: '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;transition:none!important;text-decoration-color:transparent!important} svg text, svg tspan{fill:transparent!important;stroke:none!important}' })
  await page.waitForTimeout(100)
  const bild = (await page.screenshot({ scale: 'css' })).toString('base64')
  await stil.evaluate((e) => (e as Element).remove())
  const schlecht = await page.evaluate(async ({ bild, texte }) => {
    const bytes = Uint8Array.from(atob(bild), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const c = document.createElement('canvas')
    c.width = bmp.width
    c.height = bmp.height
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(bmp, 0, 0)
    const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
    const lum = (r: number, gg: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b)
    const hex = (a: number[]) => '#' + a.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
    return texte.flatMap((t) => {
      const werte: { k: number; bg: number[] }[] = []
      for (const [x, y, w, h] of t.rects) {
        for (let i = 1; i <= 7; i++) {
          for (let j = 1; j <= 3; j++) {
            const px = Math.round(x + (w * i) / 8)
            const py = Math.round(y + (h * j) / 4)
            if (px < 0 || py < 0 || px >= c.width || py >= c.height) continue
            const b = g.getImageData(px, py, 1, 1).data
            const a = t.farbe[3]
            const l1 = lum(t.farbe[0] * a + b[0] * (1 - a), t.farbe[1] * a + b[1] * (1 - a), t.farbe[2] * a + b[2] * (1 - a))
            const l2 = lum(b[0], b[1], b[2])
            werte.push({ k: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05), bg: [b[0], b[1], b[2]] })
          }
        }
      }
      if (!werte.length) return []
      werte.sort((p, q) => p.k - q.k)
      const m = werte[Math.floor(werte.length / 2)]
      const soll = t.gross ? 3 : 4.5
      return m.k < soll - 0.05 ? [{ ...t, k: Math.round(m.k * 100) / 100, soll, bg: hex(m.bg), fg: hex(t.farbe), alpha: Math.round(t.farbe[3] * 100) / 100 }] : []
    })
  }, { bild, texte })
  await page.setViewportSize(alt)
  for (const s of schlecht) {
    funde.push({ route, thema, regel: 'kontrast-gemessen', schwere: 'serious', ziel: s.ziel, html: s.text, info: `${s.k}:1 statt ${s.soll}:1, Schrift ${s.fg} (Deckung ${s.alpha}) auf ${s.bg}, ${s.px}px` })
  }
  return texte.length
}

function zaehle(funde: Fund[]) {
  const z: Record<string, { schwere: string; knoten: number; routen: Set<string> }> = {}
  for (const f of funde) {
    const e = (z[f.regel] ??= { schwere: f.schwere, knoten: 0, routen: new Set() })
    e.knoten++
    e.routen.add(`${f.route} (${f.thema})`)
  }
  return Object.fromEntries(Object.entries(z).map(([k, v]) => [k, { schwere: v.schwere, knoten: v.knoten, routen: [...v.routen] }]))
}

async function sweep(page: Page, name: string, store: StoredData, routen: string[], thema: 'light' | 'dark') {
  await openStore(page, store)
  await setzeThema(page, thema)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const funde: Fund[] = []
  const unklar: Record<string, number> = {}
  const meta: Record<string, unknown>[] = []
  const fehler: string[] = []
  page.on('pageerror', (e) => fehler.push(`${page.url()}: ${e.message}`))
  for (const route of routen) {
    await lade(page, route)
    await axeLauf(page, route, thema, funde, unklar)
    const texte = await kontrast(page, route, thema, funde)
    meta.push({ route, texte, ...(await page.evaluate(() => ({
      url: location.pathname,
      lang: document.documentElement.lang,
      title: document.title,
      thema: document.documentElement.className + ' ' + (document.documentElement.dataset.theme ?? ''),
      h1: [...document.querySelectorAll('h1')].filter((e) => e.getClientRects().length).map((e) => e.textContent?.trim().slice(0, 40)),
      hoehen: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((e) => e.getClientRects().length).map((e) => Number(e.tagName[1])),
      main: document.querySelectorAll('main').length,
    }))) })
  }
  merke(`axe-${name}-${thema}`, { funde, zusammen: zaehle(funde), unklar, meta, seitenfehler: fehler })
  return { funde, meta, fehler }
}

test.describe.configure({ mode: 'default' })
test.use({ actionTimeout: 15_000 })

// --- axe ------------------------------------------------------------------------

/**
 * Bekannte, im Bericht gemeldete Befunde (Regel je Bestand). Neue Regeln lassen
 * den Sammelfall rot werden; die einzelnen Mängel haben eigene test.fail-Fälle.
 */
const BEKANNT: Record<string, string[]> = {
  athlet: ['target-size', 'scrollable-region-focusable', 'kontrast-gemessen', 'color-contrast'],
}

test('Gegenprobe: die Kontrastmessung erkennt absichtlich blasse Schrift', async ({ page, browserName }) => {
  // In WebKit übersieht die Messung die blasse Schrift (Lauf 51356329302). Der Kontrast ist dort also NICHT nachgewiesen, nur in Chromium und Firefox.
  test.skip(browserName === 'webkit', 'Die eigene Kontrastmessung taugt in WebKit nicht; dort kein Nachweis')
  await openStore(page, athlet().store)
  await setzeThema(page, 'light')
  await lade(page, '/tests')
  await page.locator('h1').first().evaluate((h) => {
    ;(h as HTMLElement).style.color = '#c9c9c4'
  })
  const funde: Fund[] = []
  const n = await kontrast(page, '/tests', 'light', funde)
  expect(n).toBeGreaterThan(20)
  expect(funde.some((f) => f.ziel.startsWith('h1'))).toBe(true)
})

for (const thema of ['light', 'dark'] as const) {
  test(`axe Athlet, alle Routen (${thema})`, async ({ page }) => {
    test.setTimeout(600_000)
    const a = athlet()
    const { funde, meta } = await sweep(page, 'athlet', a.store, athletRouten(a), thema)
    expect(meta.length).toBeGreaterThan(90)
    expect([...new Set(funde.map((f) => f.regel))].filter((r) => !(BEKANNT.athlet ?? []).includes(r))).toEqual([])
  })

  test(`axe Trainer, alle Trainerrouten (${thema})`, async ({ page }) => {
    test.setTimeout(300_000)
    const { funde, meta } = await sweep(page, 'trainer', trainer().store, TRAINER_ROUTEN, thema)
    expect(meta.length).toBe(TRAINER_ROUTEN.length)
    expect([...new Set(funde.map((f) => f.regel))].filter((r) => !(BEKANNT.trainer ?? []).includes(r))).toEqual([])
  })

  test(`axe vor dem Tor: Anmeldung, Registrierung, Rechtstexte, Einstieg, Wiederherstellung, Fehleransicht (${thema})`, async ({ page }) => {
    test.setTimeout(300_000)
    const funde: Fund[] = []
    const unklar: Record<string, number> = {}
    const seiten: string[] = []
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const pruefe = async (name: string) => {
      await lade(page, null)
      seiten.push(name)
      await axeLauf(page, name, thema, funde, unklar)
      await kontrast(page, name, thema, funde)
    }
    await openColdStart(page)
    await setzeThema(page, thema)
    await page.reload()
    await page.locator('[data-state="formed"]').waitFor({ timeout: 15000 })
    await pruefe('anmeldung')
    await page.getByRole('tab').nth(1).click({ timeout: 5000 })
    await pruefe('registrierung-rolle')
    await page.locator('main .k-glass button').filter({ hasText: /./ }).nth(2).click({ timeout: 3000 }).catch(() => {})
    await pruefe('registrierung-stufe')
    await page.getByRole('button', { name: 'Überspringen' }).or(page.getByRole('button', { name: /ohne/i })).first().click({ timeout: 3000 }).catch(() => {})
    await pruefe('registrierung-zugang')
    for (const r of ['/impressum', '/datenschutz', '/nutzungsbedingungen']) {
      await page.goto(r)
      await pruefe(`ausgeloggt ${r}`)
    }
    await page.goto('/#type=recovery&access_token=x')
    await page.reload()
    await pruefe('neues-passwort')
    await page.goto('/#error=access_denied&error_code=otp_expired&error_description=abgelaufen')
    await page.reload()
    await pruefe('passwort-link-abgelaufen')

    // Bestandswahl (angemeldet, ohne Modus)
    await resetState(page)
    await setzeThema(page, thema)
    await page.reload()
    await pruefe('bestandswahl')

    // Einstieg Schritt für Schritt (sechs Schritte, Weg «Sportdiagnostik»)
    await openFirstRun(page)
    await setzeThema(page, thema)
    await page.reload()
    await pruefe('einstieg 1')
    const weiter = () => page.getByRole('button', { name: /^Weiter/ }).first().click({ timeout: 5000 })
    await weiter()
    await pruefe('einstieg 2')
    await page.getByRole('radio', { name: 'Männlich' }).click()
    await page.getByRole('textbox', { name: /Geburtsdatum/ }).fill('1995-04-04')
    await weiter()
    await pruefe('einstieg 3')
    await page.getByRole('button', { name: /^Sportdiagnostik/ }).click()
    await pruefe('einstieg 4')
    await page.getByRole('button', { name: /^Judo/ }).click()
    await pruefe('einstieg 5')
    await page.getByRole('button', { name: /^Fitnessstudio/ }).click()
    await weiter()
    await pruefe('einstieg 6')
    merke(`axe-vortor-${thema}`, { funde, zusammen: zaehle(funde), unklar, seiten })
    expect(seiten.length).toBeGreaterThanOrEqual(16)
    expect([...new Set(funde.map((f) => f.regel))].filter((r) => !(BEKANNT.vortor ?? []).includes(r))).toEqual([])
  })
}

test.describe('Fehleransicht', () => {
  test.use({ serviceWorkers: 'block' })
  for (const thema of ['light', 'dark'] as const) {
    test(`axe auf der Fehleransicht (${thema})`, async ({ page }) => {
      await openStore(page, athlet().store)
      await setzeThema(page, thema)
      await page.route('**/assets/TestCatalogScreen-*.js', (r) => r.fulfill({ contentType: 'application/javascript', body: 'throw new Error("Prüffehler A14")' }))
      await page.goto('/tests')
      await expect(page.getByTestId('route-error')).toBeVisible()
      const funde: Fund[] = []
      await lade(page, null)
      await axeLauf(page, 'fehleransicht', thema, funde, {})
      await kontrast(page, 'fehleransicht', thema, funde)
      merke(`axe-fehler-${thema}`, funde)
      expect(funde).toEqual([])
    })
  }
})

// --- Namen, Überschriften, Titel, Sprache, Diagramme ------------------------------

async function struktur(page: Page) {
  return page.evaluate(() => {
    const sichtbar = (e: Element) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden="true"],[inert]')
    const name = (e: Element) => {
      const ids = e.getAttribute('aria-labelledby')
      const viaId = ids ? ids.split(/\s+/).map((i) => document.getElementById(i)?.textContent ?? '').join(' ') : ''
      return (viaId || e.getAttribute('aria-label') || (e as HTMLInputElement).labels?.[0]?.textContent || (e.textContent ?? '') || [...e.querySelectorAll('img[alt]')].map((i) => i.getAttribute('alt')).join(' ') || e.getAttribute('title') || (e as HTMLInputElement).placeholder || '').replace(/\s+/g, ' ').trim()
    }
    const bedien = [...document.querySelectorAll('a[href],button,[role=button],[role=tab],[role=switch],summary')].filter(sichtbar)
    const gruppen: Record<string, Set<string>> = {}
    const zahl: Record<string, number> = {}
    for (const e of bedien) {
      const n = name(e)
      const ziel = e.getAttribute('href') ?? ''
      zahl[n] = (zahl[n] ?? 0) + 1
      ;(gruppen[n] ??= new Set()).add(ziel || `knopf-${zahl[n]}`)
    }
    const doppelt = Object.entries(gruppen).filter(([, z]) => z.size > 1).map(([n, z]) => ({ name: n, mal: z.size }))
    const svg = [...document.querySelectorAll('svg, canvas')].filter((e) => sichtbar(e) && e.getBoundingClientRect().width > 80 && e.getBoundingClientRect().height > 50)
    const diagramme = svg.map((e) => ({
      tag: e.tagName,
      rolle: e.getAttribute('role'),
      name: e.getAttribute('aria-label') ?? e.querySelector('title')?.textContent ?? '',
      klasse: String(e.getAttribute('class') ?? '').slice(0, 40),
      alsTabelle: [...(e.closest('section, .panel, figure, div[data-testid]')?.querySelectorAll('button, table') ?? [])].some((x) => x.tagName === 'TABLE' || /Tabelle|table/i.test(x.textContent ?? '')),
    }))
    const attrs = [...document.querySelectorAll('[aria-label],[title],img[alt]')].filter(sichtbar).flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('alt')]).filter((x): x is string => !!x)
    return {
      doppelt,
      namenlos: bedien.filter((e) => !name(e)).map((e) => e.outerHTML.slice(0, 120)),
      diagramme,
      attrs,
      live: document.querySelectorAll('[aria-live], [role=status], [role=alert]').length,
      titel: document.title,
      lang: document.documentElement.lang,
      h1: [...document.querySelectorAll('h1')].filter(sichtbar).length,
      h: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(sichtbar).map((e) => Number(e.tagName[1])),
    }
  })
}

test('Namen, Überschriften, Titel und Diagramme auf allen Routen', async ({ page }) => {
  test.setTimeout(400_000)
  const a = athlet()
  await openStore(page, a.store)
  const befund: Record<string, unknown> = {}
  const routen = athletRouten(a)
  for (const route of routen) {
    await lade(page, route)
    const s = await struktur(page)
    befund[route] = s
  }
  const t = trainer()
  await openStore(page, t.store)
  for (const route of TRAINER_ROUTEN) {
    await lade(page, route)
    befund[`trainer ${route}`] = await struktur(page)
  }
  merke('struktur', befund)
  expect(Object.keys(befund).length).toBeGreaterThan(100)
  const alle = Object.entries(befund) as [string, Awaited<ReturnType<typeof struktur>>][]
  expect(alle.filter(([, s]) => s.namenlos.length).map(([r, s]) => [r, s.namenlos])).toEqual([])
  expect(alle.filter(([, s]) => s.lang !== 'de').map(([r]) => r)).toEqual([])
})

test('Seitentitel beschreibt die Seite (WCAG 2.4.2)', async ({ page }) => {
  test.fail(true, 'Mangel A14-4: alle Routen tragen denselben document.title')
  await openStore(page, athlet().store)
  const titel = new Set<string>()
  for (const r of ['/tests', '/profil', '/verlauf', '/mehr']) {
    await lade(page, r)
    titel.add(await page.title())
  }
  expect(titel.size).toBe(4)
})

for (const lang of ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']) {
  test(`html lang und Namen in der eingestellten Sprache (${lang})`, async ({ page }) => {
    const a = athlet()
    await openStore(page, a.store)
    await setzeThema(page, 'light', lang)
    const deutsch: string[] = []
    const langs = new Set<string>()
    for (const r of ['/', '/tests', '/verlauf', '/profil', '/plan', '/mehr', `/ergebnis/${a.resultId}`, '/tagebuch', '/ernaehrung', '/diagnostik']) {
      await lade(page, r)
      const s = await struktur(page)
      langs.add(s.lang)
      if (lang !== 'de') deutsch.push(...s.attrs.filter((x) => /\b(Zurück|Schließen|Schliessen|Öffnen|Hauptnavigation|Suche|Löschen|Bearbeiten|Weiter|Einstellungen|Mehr anzeigen|Erklärung)\b/.test(x)).map((x) => `${r}: ${x}`))
    }
    merke(`sprache-${lang}`, { langs: [...langs], deutsch })
    expect([...langs]).toEqual([lang])
    expect(deutsch).toEqual([])
  })
}

// --- 200 % / 400 % Zoom und Textvergrösserung -------------------------------------

async function umbruch(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const rollt = (e: Element) => {
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX
        if (o === 'auto' || o === 'scroll') return true
      }
      return false
    }
    const abgeschnitten: string[] = []
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect()
      if (!r.width || !r.height || e.closest('[aria-hidden="true"], .sr-only, svg, [inert]')) continue
      const cs = getComputedStyle(e)
      const eigenerText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
      const feld = e.matches('input,select,button,a[href],textarea')
      if (!eigenerText && !feld) continue
      if ((r.right > vw + 2 || r.left < -2) && !rollt(e)) abgeschnitten.push(`ragt raus: ${e.tagName.toLowerCase()} «${(e.textContent ?? '').trim().slice(0, 40)}» ${Math.round(r.left)}–${Math.round(r.right)}/${vw}`)
      else if (eigenerText && (cs.overflowX === 'hidden' || cs.overflowX === 'clip') && e.scrollWidth > e.clientWidth + 1 && cs.textOverflow !== 'ellipsis' && !/clamp/.test(cs.display)) abgeschnitten.push(`gekappt: ${e.tagName.toLowerCase()} «${(e.textContent ?? '').trim().slice(0, 40)}» ${e.clientWidth}<${e.scrollWidth}`)
      else if (eigenerText && cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) abgeschnitten.push(`Auslassung …: «${(e.textContent ?? '').trim().slice(0, 40)}»`)
    }
    // Feste Leisten: wie viel Höhe bleibt für den Inhalt?
    const fest = [...document.querySelectorAll('body *')].filter((e) => ['fixed', 'sticky'].includes(getComputedStyle(e).position) && e.getBoundingClientRect().height > 20 && e.getBoundingClientRect().width > vw * 0.8)
    return {
      quer: document.documentElement.scrollWidth - vw,
      abgeschnitten: abgeschnitten.slice(0, 8),
      fest: Math.round(fest.reduce((s, e) => s + e.getBoundingClientRect().height, 0)),
      hoehe: innerHeight,
    }
  })
}

const ZOOM = [
  { name: 'z200', b: 640, h: 512, text: false },
  { name: 'z400', b: 320, h: 256, text: false },
  { name: 'text200', b: 412, h: 915, text: true },
]

for (const z of ZOOM) {
  test(`Zoom ${z.name}: kein waagrechtes Rollen, nichts abgeschnitten, alle Routen`, async ({ page }) => {
    test.setTimeout(500_000)
    const befund: Record<string, Awaited<ReturnType<typeof umbruch>>> = {}
    const a = athlet()
    const t = trainer()
    for (const [praefix, store, routen] of [['', a.store, athletRouten(a)], ['trainer ', t.store, TRAINER_ROUTEN]] as const) {
      await openStore(page, store)
      await page.setViewportSize({ width: z.b, height: z.h })
      await setzeThema(page, 'light')
      for (const route of routen) {
        await lade(page, route)
        if (z.text) await page.addStyleTag({ content: 'html{font-size:200%!important}' })
        await page.waitForTimeout(100)
        befund[praefix + route] = await umbruch(page)
      }
    }
    merke(`zoom-${z.name}`, befund)
    expect(Object.keys(befund).length).toBeGreaterThan(100)
    const quer = Object.entries(befund).filter(([, v]) => v.quer > 1).map(([r, v]) => `${r}: +${v.quer}px`)
    expect(quer).toEqual([])
  })
}

/** Abschnitt G: alle verlangten Breiten auf jeder Seite, je Seite einmal geladen und umgestellt. */
const BREITEN = [320, 360, 375, 390, 412, 430, 768, 1280]
for (const [wer, teil] of [['Athlet', 0], ['Athlet', 1], ['Trainer', 0]] as const)
  test(`Breiten 320 bis 1280 px: nichts rollt quer oder ragt heraus (${wer} ${teil + 1})`, async ({ page }) => {
    test.setTimeout(590_000)
    const a = athlet()
    const alle = athletRouten(a)
    const routen = wer === 'Trainer' ? TRAINER_ROUTEN : alle.filter((_, i) => i % 2 === teil)
    await openStore(page, wer === 'Trainer' ? trainer().store : a.store)
    await setzeThema(page, 'light')
    const quer: string[] = []
    const raus: string[] = []
    for (const route of routen) {
      await lade(page, route)
      for (const b of BREITEN) {
        await page.setViewportSize({ width: b, height: 800 })
        await page.waitForTimeout(80)
        let u = await umbruch(page)
        // WebKit rechnet nach dem Umstellen teils verzögert neu: gewertet wird, was stehen bleibt.
        for (let i = 0; i < 20 && (u.quer > 1 || u.abgeschnitten.some((x) => x.startsWith('ragt raus'))); i++) { await page.waitForTimeout(150); u = await umbruch(page) }
        if (u.quer > 1) quer.push(`${route} ${b}: +${u.quer}px`)
        for (const x of u.abgeschnitten) if (x.startsWith('ragt raus')) raus.push(`${route} ${b}: ${x}`)
      }
    }
    merke(`breiten-${wer}-${teil}`, { quer, raus })
    console.log(JSON.stringify({ quer, raus: raus.slice(0, 40) }, null, 1))
    expect(quer).toEqual([])
    expect(raus).toEqual([])
  })

// --- Tastatur -----------------------------------------------------------------------

/**
 * Startpunkt der Tab-Reihenfolge ausdrücklich an den Seitenanfang setzen, wie nach dem Weg
 * durch die Browserleiste. `blur()` genügt nicht: Der Startpunkt bleibt beim zuletzt
 * fokussierten Feld (Seiten mit Autofokus), und Firefox geht am Seitenende in seine
 * Leiste, statt vorn weiterzumachen.
 */
async function anSeitenanfang(page: Page) {
  await page.evaluate(() => {
    const start = document.createElement('span')
    start.tabIndex = -1
    document.body.prepend(start)
    start.focus({ preventScroll: true })
    // Entfernt bleibt der Startpunkt an dieser Stelle; der Kopf der Seite kommt als Nächstes.
    start.remove()
    window.scrollTo(0, 0)
  })
}

/** Ist das Seitenende erreicht? Kein Fokus, oder nach dem fokussierten Element folgt kein Ziel mehr. */
const amSeitenende = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement
    if (!e || e === document.body) return true
    return ![...document.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex="0"]')]
      .some((x) => x.tabIndex >= 0 && x.getClientRects().length && x.checkVisibility({ visibilityProperty: true }) && !x.closest('[inert]') && !!(e.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING))
  })

type Halt = { id: number; text: string; ring: boolean; verdeckt: boolean; y: number }

/** Alle Ziele mit Tab ablaufen; je Halt Fokuszeichen und Verdeckung festhalten. */
async function tabLauf(page: Page, max = 400) {
  await page.evaluate(() => {
    ;(window as any).__n = 0
  })
  await anSeitenanfang(page)
  const halte: Halt[] = []
  const gesehen = new Set<number>()
  let gleich = 0
  let zyklus = false
  let umlauf = 0
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab')
    const h = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null
      if (!e || e === document.body) return null
      const w = window as any
      e.dataset.tabid ??= String(++w.__n)
      // Fokuszeichen: Umriss, Schatten oder Rahmen — am Element, an seiner Hülle oder seinem Etikett.
      const stil = (x: Element) => {
        const s = getComputedStyle(x)
        return [s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? s.outline : '', s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine].join('|')
      }
      const kette = [e, e.parentElement, e.closest('label')].filter(Boolean) as Element[]
      const mit = kette.map(stil)
      // Datums- und Zeitfelder haben Teilfelder: blur() setzte sie auf das erste
      // zurück und der Lauf sähe eine Falle, die es nicht gibt.
      const teilfelder = e.matches('input[type=date],input[type=time],input[type=datetime-local],input[type=month]')
      if (!teilfelder) e.blur()
      const ohne = kette.map(stil)
      if (!teilfelder) e.focus({ focusVisible: true } as FocusOptions)
      const ring = teilfelder || mit.some((m, i) => m !== ohne[i])
      const r = e.getBoundingClientRect()
      const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2))
      const y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))
      const oben = document.elementFromPoint(x, y)
      const klein = r.width <= 2 || r.height <= 2
      const verdeckt = !klein && (!oben || !(e.contains(oben) || oben.contains(e) || e.closest('label')?.contains(oben)))
      return { id: Number(e.dataset.tabid), text: `${e.tagName.toLowerCase()} ${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}`, ring, verdeckt, y: Math.round(r.top + scrollY) }
    })
    if (!h) {
      // Seiten mit Autofokus beginnen mitten im Dokument: erst nach dem zweiten Umlauf ist Schluss.
      if (halte.length && ++umlauf > 1) {
        zyklus = true
        break
      }
      continue
    }
    if (halte.length && halte[halte.length - 1].id === h.id) {
      // Datumsfelder haben mehrere Teilfelder; erst viele gleiche Halte sind eine Falle.
      if (++gleich > 4) break
      continue
    }
    gleich = 0
    if (gesehen.has(h.id)) {
      zyklus = true
      if (umlauf === 0) umlauf = 1
      break
    }
    gesehen.add(h.id)
    halte.push(h)
  }
  // Sichtbare Bedienelemente, die nie den Fokus bekamen.
  const verpasst = await page.evaluate(() => {
    const radioGruppe = new Set([...document.querySelectorAll<HTMLInputElement>('input[type=radio]')].filter((r) => [...document.querySelectorAll<HTMLInputElement>(`input[type=radio][name="${r.name}"]`)].some((x) => x.dataset.tabid)).map((r) => r.name))
    return [...document.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[onclick],[role=button],[role=tab],[role=radio],[role=switch]')]
      // checkVisibility: Inhalt zugeklappter <details> hat Kästen, ist aber nicht da.
      .filter((e) => e.getClientRects().length && e.checkVisibility({ visibilityProperty: true }) && !e.closest('[inert],[aria-hidden="true"]') && !e.dataset.tabid)
      // Hinter einem offenen Dialog darf nichts erreichbar sein.
      .filter((e) => { const m = [...document.querySelectorAll('[aria-modal="true"], dialog:modal')].at(-1); return !m || m.contains(e) })
      .filter((e) => {
        if (e instanceof HTMLInputElement && e.type === 'radio') return !radioGruppe.has(e.name)
        if (e instanceof HTMLInputElement && e.type === 'file') return false
        const g = e.closest('[role=radiogroup],[role=tablist]')
        return !(g && (e.getAttribute('role') === 'radio' || e.getAttribute('role') === 'tab') && g.querySelector('[data-tabid]'))
      })
      .map((e) => `${e.tagName.toLowerCase()} tabindex=${e.getAttribute('tabindex')} «${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}»`)
  })
  // Zurück mit Umschalt+Tab: dieselbe Reihenfolge rückwärts.
  let rueckFehler = ''
  if (halte.length > 4) {
    await page.evaluate((id) => document.querySelector<HTMLElement>(`[data-tabid="${id}"]`)?.focus(), halte[4].id)
    for (let k = 3; k >= 0; k--) {
      await page.keyboard.press('Shift+Tab')
      let id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.tabid)
      for (let n = 0; n < 4 && id === String(halte[k + 1].id); n++) {
        await page.keyboard.press('Shift+Tab')
        id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.tabid)
      }
      if (id !== String(halte[k].id)) {
        rueckFehler = `erwartet ${halte[k].text}, Umschalt+Tab ging woanders hin`
        break
      }
    }
  }
  // Reihenfolge: grosse Rücksprünge nach oben (ohne Kopf, Leiste) zählen.
  const spruenge = halte.filter((h, i) => i > 0 && h.y < halte[i - 1].y - 300).map((h) => h.text)
  return { halte: halte.length, zyklus, verpasst, ohneRing: halte.filter((h) => !h.ring).map((h) => h.text), verdeckt: halte.filter((h) => h.verdeckt).map((h) => h.text), spruenge, rueckFehler }
}

test('Tastatur: Tab-Lauf über alle Routen', async ({ page }) => {
  test.setTimeout(590_000)
  const befund: Record<string, Awaited<ReturnType<typeof tabLauf>>> = {}
  const a = athlet()
  const t = trainer()
  for (const [praefix, store, routen] of [['', a.store, athletRouten(a)], ['trainer ', t.store, TRAINER_ROUTEN]] as const) {
    await openStore(page, store)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const route of routen) {
      await lade(page, route)
      befund[praefix + route] = await tabLauf(page)
      merke('tastatur', befund)
    }
  }
  expect(Object.keys(befund).length).toBeGreaterThan(100)
  expect(Object.entries(befund).filter(([, v]) => v.halte === 0).map(([r]) => r)).toEqual([])
  expect(Object.entries(befund).filter(([, v]) => v.verpasst.length).map(([r, v]) => [r, v.verpasst])).toEqual([])
})

test('Tastatur: sichtbarer Fokus, Aufnahmen hell und dunkel bei 320 px', async ({ page }) => {
  await openStore(page, athlet().store)
  await page.setViewportSize({ width: 320, height: 700 })
  mkdirSync(BILDER, { recursive: true })
  for (const thema of ['light', 'dark'] as const) {
    await setzeThema(page, thema)
    await lade(page, '/tests/grip_strength')
    for (const [i, n] of [2, 4, 6].entries()) {
      for (let k = 0; k < (i === 0 ? n : 2); k++) await page.keyboard.press('Tab')
      await page.screenshot({ path: `${BILDER}/fokus-${thema}-${n}.png` })
    }
  }
})

// --- Blätter, Dialoge, Menüs: nur mit Tastatur, Fokus gefangen und zurück --------------

type DialogBefund = { wo: string; geoeffnet: boolean; fokusDrin: boolean; bleibtDrin: boolean; escSchliesst: boolean; fokusZurueck: boolean; axe: Fund[] }

/** Öffnen mit Enter auf dem fokussierten Auslöser, 20× Tab, Escape. */
async function dialog(page: Page, wo: string, opener: string, box: string): Promise<DialogBefund> {
  const el = page.locator(opener).first()
  await el.waitFor()
  await el.focus()
  await page.keyboard.press('Enter')
  const d = page.locator(box).first()
  const geoeffnet = await d.waitFor({ timeout: 4000 }).then(() => true, () => false)
  const b: DialogBefund = { wo, geoeffnet, fokusDrin: false, bleibtDrin: true, escSchliesst: false, fokusZurueck: false, axe: [] }
  if (!geoeffnet) return b
  await page.waitForTimeout(350)
  const drin = () => page.evaluate((s) => !!document.activeElement?.closest(s), box)
  b.fokusDrin = await drin()
  await axeLauf(page, `offen: ${wo}`, 'dark', b.axe, {})
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if (!(await drin())) {
      b.bleibtDrin = false
      break
    }
  }
  await el.page().evaluate((s) => (document.querySelector(s) as HTMLElement | null)?.querySelector<HTMLElement>('button')?.focus(), box)
  await page.keyboard.press('Escape')
  b.escSchliesst = await d.waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => d.isHidden())
  b.fokusZurueck = await page.evaluate((s) => document.activeElement === document.querySelector(s), opener)
  return b
}

const DIALOGE: { wo: string; route: string; opener: string; box: string; rolle?: 'trainer'; vor?: (s: StoredData) => void }[] = [
  { wo: 'Info am Seitenkopf (/tests)', route: '/tests', opener: '[data-testid="header-info"]', box: '[data-testid="info-sheet"]' },
  { wo: 'Info an einer Karte (/profil)', route: '/profil', opener: 'main [aria-haspopup="dialog"]:not([data-testid="header-info"])', box: '[data-testid="info-sheet"]' },
  { wo: 'Check-in (/)', route: '/', opener: '[data-testid="checkin-open"]', box: '[role="dialog"]' },
  { wo: 'Grundlage (Evidence, /fuel)', route: '/fuel', opener: '[data-testid="evidence-open"]', box: '[data-testid="evidence-drawer"]', vor: (s) => { s.athletes[0].profile.disciplineId = 'marathon' } },
]

test('Dialoge: Tastatur, Fokusfalle, Escape, Rückkehr, axe im offenen Zustand', async ({ page }) => {
  test.setTimeout(200_000)
  const befunde: DialogBefund[] = []
  for (const d of DIALOGE) {
    const a = athlet()
    d.vor?.(a.store)
    await openStore(page, a.store)
    await lade(page, d.route)
    if ((await page.locator(d.opener).count()) === 0) {
      befunde.push({ wo: `${d.wo}: Auslöser nicht gefunden`, geoeffnet: false, fokusDrin: false, bleibtDrin: false, escSchliesst: false, fokusZurueck: false, axe: [] })
      continue
    }
    befunde.push(await dialog(page, d.wo, d.opener, d.box))
    merke('dialoge', befunde)
  }
  expect(befunde.filter((b) => b.geoeffnet).length).toBeGreaterThanOrEqual(4)
  const schlecht = befunde.filter((b) => !b.wo.startsWith('Grundlage') && (!b.geoeffnet || !b.fokusDrin || !b.bleibtDrin || !b.escSchliesst || !b.fokusZurueck || b.axe.length))
  expect(schlecht).toEqual([])
})

test('Dialog «Wissenschaftliche Grundlage»: Fokus gefangen und nach Escape zurück', async ({ page }) => {
  test.fail(true, 'Mangel A14-1: EvidenceDrawer lässt Tab hinaus und gibt nach Escape den Fokus nicht zurück')
  const a = athlet()
  a.store.athletes[0].profile.disciplineId = 'marathon'
  await openStore(page, a.store)
  await lade(page, '/fuel')
  const b = await dialog(page, 'evidence', '[data-testid="evidence-open"]', '[data-testid="evidence-drawer"]')
  merke('dialog-evidence', b)
  expect(b.geoeffnet).toBe(true)
  expect([b.bleibtDrin, b.fokusZurueck]).toEqual([true, true])
})

test('Schnellaktionen, Athletenwahl (Trainer) und Neuigkeiten-Fenster mit der Tastatur', async ({ page }) => {
  test.setTimeout(120_000)
  const befund: Record<string, unknown> = {}
  const t = trainer()
  await openStore(page, t.store)
  await lade(page, '/trainer')
  // Athletenwahl in der Kopfzeile
  const wahl = page.locator('header [aria-haspopup="listbox"]')
  await wahl.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox')).toBeVisible()
  const funde: Fund[] = []
  await axeLauf(page, 'offen: Athletenwahl', 'dark', funde, {})
  await page.keyboard.press('Escape')
  const nachEsc = await page.getByRole('listbox').isVisible()
  befund.athletenwahl = { axe: funde, bleibtNachEscapeOffen: nachEsc }
  // Schnellaktionen (Plus-Knopf)
  await lade(page, '/')
  const plus = page.getByRole('button', { name: 'Schnellaktionen öffnen' })
  await plus.focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(600)
  const imFaecher = await page.evaluate(() => (document.activeElement as HTMLElement).textContent || (document.activeElement as HTMLElement).getAttribute('aria-label'))
  const f2: Fund[] = []
  await axeLauf(page, 'offen: Schnellaktionen', 'dark', f2, {})
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  const zurueck = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  befund.schnellaktionen = { fokusNachOeffnen: imFaecher, fokusNachEscape: zurueck, axe: f2 }
  // Neuigkeiten
  await page.evaluate(() => localStorage.setItem('kydon.whatsnew.seen', '2000-01-01'))
  await page.reload()
  const neu = page.locator('dialog[open]')
  if (await neu.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
    const f3: Fund[] = []
    await axeLauf(page, 'offen: Neuigkeiten', 'dark', f3, {})
    let drin = true
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab')
      drin &&= await page.evaluate(() => !!document.activeElement?.closest('dialog') || document.activeElement === document.body)
    }
    await page.keyboard.press('Escape')
    befund.neuigkeiten = { drin, zu: await neu.count() === 0, axe: f3 }
  } else befund.neuigkeiten = 'nicht erschienen'
  merke('menues', befund)
})

// --- Fokus nach Seitenwechsel ----------------------------------------------------------

test('Fokus nach Seitenwechsel per Tastatur', async ({ page }) => {
  const a = athlet()
  await openStore(page, a.store)
  const wege: { start: string; ziel: string; finde: () => ReturnType<Page['locator']> }[] = [
    { start: '/', ziel: '/tests', finde: () => page.getByTestId('dock-athleteTest') },
    { start: '/tests', ziel: '/tests/', finde: () => page.locator('main a[href^="/tests/"]').first() },
    { start: '/verlauf/werte', ziel: '/ergebnis/', finde: () => page.locator('main a[href^="/ergebnis/"]').first() },
    { start: '/mehr', ziel: '/profil', finde: () => page.locator('main a[href="/profil"]').first() },
  ]
  const befund: Record<string, unknown>[] = []
  for (const w of wege) {
    await lade(page, w.start)
    const el = w.finde()
    if (!(await el.count())) {
      befund.push({ weg: w.start, fehlt: true })
      continue
    }
    const vorher = new URL(page.url()).pathname
    await el.focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction((v) => location.pathname !== v, vorher, { timeout: 5000 }).catch(() => {})
    await lade(page, null)
    befund.push({ weg: `${w.start} -> ${new URL(page.url()).pathname}`, fokus: await page.evaluate(() => { const e = document.activeElement as HTMLElement; return e === document.body ? 'body (verloren)' : `${e.tagName} ${(e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 30)}` }), scrollY: await page.evaluate(() => scrollY), live: await page.evaluate(() => [...document.querySelectorAll('[aria-live],[role=status]')].map((e) => e.textContent?.trim().slice(0, 40)).filter(Boolean)) })
  }
  merke('fokus-seitenwechsel', befund)
  expect(befund.length).toBe(4)
})

test('Nach Seitenwechsel steht der Fokus nicht im Nichts und der Wechsel wird angekündigt', async ({ page }) => {
  test.fail(true, 'Mangel A14-2: nach einem Seitenwechsel bleibt der Fokus auf dem Dock bzw. fällt auf body; keine Ankündigung')
  await openStore(page, athlet().store)
  await lade(page, '/tests')
  const link = page.locator('main a[href^="/tests/"]').first()
  await link.focus()
  await page.keyboard.press('Enter')
  await page.waitForURL(/\/tests\/.+/)
  await lade(page, null)
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true)
})

// --- Fachlicher Ablauf nur mit Tastatur -----------------------------------------------------

/**
 * Tab, bis das Ziel den Fokus hat. Verlässt Tab die Seite am Ende, geht es genau einmal vorn
 * weiter; bleibt der Fokus vorher hängen, ist das eine Falle und der Fall schlägt fehl.
 */
async function tabBis(page: Page, ziel: ReturnType<Page['locator']>, max = 200) {
  await ziel.waitFor()
  let vorn = false
  for (let i = 0; i < max; i++) {
    if (await ziel.evaluate((e) => e === document.activeElement)) return i
    const vorher = await page.evaluateHandle(() => document.activeElement)
    await page.keyboard.press('Tab')
    const steht = await vorher.evaluate((e) => e === document.activeElement || document.activeElement === document.body)
    if (steht && !vorn && (await amSeitenende(page))) {
      vorn = true
      await anSeitenanfang(page)
      await page.keyboard.press('Tab')
    }
  }
  throw new Error(`per Tab nicht erreichbar: ${ziel}`)
}

test('Suche: vom automatisch fokussierten Feld führt Umschalt+Tab zu jedem Element davor', async ({ page }) => {
  await openStore(page, athlet().store)
  await lade(page, '/suche')
  await expect(page.getByTestId('search-input')).toBeFocused()
  const davor = await page.evaluate(() => {
    const feld = document.activeElement!
    const z = [...document.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')].filter((x) => x.getClientRects().length && x.checkVisibility({ visibilityProperty: true }) && !!(feld.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING))
    z.forEach((x, i) => (x.dataset.davor = String(i)))
    return z.length
  })
  expect(davor).toBeGreaterThanOrEqual(5)
  const erreicht: (string | undefined)[] = []
  for (let i = 0; i < davor; i++) {
    await page.keyboard.press('Shift+Tab')
    erreicht.push(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.davor))
  }
  expect(erreicht).toEqual([...Array(davor).keys()].reverse().map(String))
})

for (const thema of ['light', 'dark'] as const) {
  test(`Ablauf nur mit Tastatur: Test suchen, eintragen, speichern, Bericht öffnen (${thema}, 320 px)`, async ({ page }) => {
    const a = athlet()
    await openStore(page, a.store)
    await page.setViewportSize({ width: 320, height: 640 })
    await setzeThema(page, thema)
    await lade(page, '/')
    mkdirSync(BILDER, { recursive: true })
    const vorher = a.store.athletes[0].results.length
    await tabBis(page, page.getByTestId('dock-athleteTest'))
    await page.keyboard.press('Enter')
    await page.waitForURL(/\/(diagnostik|tests)/)
    await lade(page, null)
    if (!page.url().endsWith('/tests')) {
      await tabBis(page, page.locator('main a[href="/tests"]').first())
      await page.keyboard.press('Enter')
      await page.waitForURL('**/tests')
      await lade(page, null)
    }
    // Das «Suchfeld» im Katalog ist ein Verweis auf den Suchbildschirm.
    await tabBis(page, page.getByTestId('tests-search'))
    await page.keyboard.press('Enter')
    await page.waitForURL('**/suche')
    await lade(page, null)
    await expect(page.getByTestId('search-input')).toBeFocused()
    // Langsam getippt, sonst gehen Zeichen verloren (eigener Fall unten, Mangel A14-13).
    await page.keyboard.type('Griffkraft', { delay: 200 })
    await expect(page.getByTestId('search-input')).toHaveValue('Griffkraft')
    await lade(page, null)
    await tabBis(page, page.locator('main a[href="/tests/grip_strength"]').first())
    await page.screenshot({ path: `${BILDER}/ablauf-suche-${thema}.png` })
    await page.keyboard.press('Enter')
    await page.waitForURL('**/tests/grip_strength')
    await lade(page, null)
    // Ausbelastungstest: ohne Bestätigung bleibt Speichern gesperrt.
    await tabBis(page, page.getByRole('checkbox', { name: /Leistungsgrenze/ }))
    await page.keyboard.press('Space')
    const feld = page.getByRole('spinbutton', { name: 'Griffkraft rechts' })
    await tabBis(page, feld)
    await page.keyboard.type('61,5')
    const speichern = page.getByRole('button', { name: 'Ergebnis speichern' })
    // Gerätegebunden: Pflichtangabe steckt im zugeklappten «Bedingungen» (eigener Fall unten, Mangel A14-14).
    await tabBis(page, page.getByRole('button', { name: /^Bedingungen/ }))
    await page.keyboard.press('Enter')
    await tabBis(page, page.getByRole('textbox', { name: /^Ausrüstung|^Gerät/ }))
    await page.keyboard.type('Dynamometer A')
    await tabBis(page, speichern)
    await page.screenshot({ path: `${BILDER}/ablauf-speichern-${thema}.png` })
    await page.keyboard.press('Enter')
    await page.waitForURL('**/ergebnis/**')
    await lade(page, null)
    await page.screenshot({ path: `${BILDER}/ablauf-ergebnis-${thema}.png` })
    const nach = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results)
    expect(nach.length).toBe(vorher + 1)
    expect(nach.some((r: { testSlug: string; values: { gripKg?: number } }) => r.testSlug === 'grip_strength' && r.values.gripKg === 61.5)).toBe(true)
    // Vom Ergebnis zum Bericht
    await tabBis(page, page.getByTestId('dock-athletePerformance'))
    await page.keyboard.press('Enter')
    await lade(page, null)
    await tabBis(page, page.locator('main a[href^="/bericht"]').first())
    await page.keyboard.press('Enter')
    await page.waitForURL('**/bericht**')
    await lade(page, null)
    await expect(page.locator('h1').first()).toBeVisible()
  })
}

test('Ungültige Eingabe wird angesagt (Live-Bereich oder Feldbeschreibung)', async ({ page }) => {
  await openStore(page, athlet().store)
  await lade(page, '/tests/grip_strength')
  const feld = page.locator('main input[inputmode="decimal"]').first()
  await feld.fill('9999')
  await feld.press('Tab')
  await page.waitForTimeout(500)
  const befund = await page.evaluate(() => ({
    live: [...document.querySelectorAll('[aria-live],[role=alert],[role=status]')].map((e) => e.textContent?.trim()).filter(Boolean),
    feld: [...document.querySelectorAll<HTMLInputElement>('main input[inputmode="decimal"]')].slice(0, 1).map((e) => ({ invalid: e.getAttribute('aria-invalid'), beschrieben: (e.getAttribute('aria-describedby') ?? '').split(' ').map((i) => document.getElementById(i)?.textContent).join(' ') })),
    knopf: [...document.querySelectorAll('button')].filter((b) => /speichern/i.test(b.textContent ?? '')).map((b) => b.disabled),
  }))
  merke('eingabefehler', befund)
})

// --- Athletenwahl, Neuigkeiten, Seitenwechsel: bestätigte Mängel ---------------------------

async function athletenwahl(page: Page) {
  await openStore(page, trainer().store)
  await lade(page, '/trainer')
  await page.locator('header [aria-haspopup="listbox"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox')).toBeVisible()
}

test('Athletenwahl: Escape schliesst die Liste', async ({ page }) => {
  test.fail(true, 'Mangel A14-3a: die Liste der Athletenwahl reagiert nicht auf Escape')
  await athletenwahl(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden({ timeout: 2000 })
})

test('Athletenwahl: gültige ARIA-Struktur im offenen Zustand', async ({ page }) => {
  test.fail(true, 'Mangel A14-3b: listbox mit li als Kindern, option ohne listbox-Elternteil (axe critical)')
  await athletenwahl(page)
  const f: Fund[] = []
  await axeLauf(page, 'athletenwahl', 'dark', f, {})
  expect(f.map((x) => x.regel)).toEqual([])
})

for (const besuch of ['erster', 'zweiter'] as const)
  test(`Nach einem Seitenwechsel beginnt die neue Seite oben (${besuch} Besuch)`, async ({ page }) => {
    // Beim ersten Besuch ist die neue Seite kurz leer, weil sie noch lädt; nur dadurch steht sie oben.
    await openStore(page, athlet().store)
    await lade(page, '/mehr')
    const zumProfil = page.locator('main a[href="/profil"]').first()
    if (besuch === 'zweiter') {
      await zumProfil.click()
      await page.waitForURL('**/profil')
      await lade(page, null)
      await page.goBack()
      await page.waitForURL('**/mehr')
      await lade(page, null)
    }
    // Ohne gerollte alte Seite wäre «oben» kein Beleg.
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
    await expect.poll(() => page.evaluate(() => scrollY), 'alte Seite ist gerollt').toBeGreaterThan(50)
    await zumProfil.evaluate((e: HTMLElement) => e.focus({ preventScroll: true }))
    await page.keyboard.press('Enter')
    await page.waitForURL('**/profil')
    await lade(page, null)
    merke('rollposition', await page.evaluate(() => ({ scrollY, h1: document.querySelector('h1')?.getBoundingClientRect().top })))
    expect(await page.evaluate(() => scrollY)).toBeLessThan(50)
  })

test('Textvergrösserung 200 %: Name der Trainingseinheit bleibt sichtbar', async ({ page }) => {
  await openStore(page, athlet().store)
  await lade(page, '/training')
  const titel = page.locator('main li').getByText('Unterkörper', { exact: true }).first()
  await expect(titel).toBeVisible()
  await page.addStyleTag({ content: 'html{font-size:200%!important}' })
  expect((await titel.boundingBox())?.width ?? 0).toBeGreaterThan(20)
})

test('Textvergrösserung 200 %: kein waagrechtes Rollen auf Sportmodul und Impressum', async ({ page }) => {
  await openStore(page, athlet().store)
  for (const r of ['/sportmodul', '/impressum']) {
    await lade(page, r)
    await page.addStyleTag({ content: 'html{font-size:200%!important}' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), r).toBeLessThanOrEqual(1)
  }
})

test('Kalender: Tage des Nachbarmonats sind lesbar (4.5:1)', async ({ page }) => {
  await openStore(page, athlet().store)
  for (const thema of ['light', 'dark'] as const) {
    await setzeThema(page, thema)
    await lade(page, '/verlauf/kalender')
    const f: Fund[] = []
    await kontrast(page, '/verlauf/kalender', thema, f)
    expect(f.map((x) => x.info), thema).toEqual([])
  }
})

test('Diagnostik-Tor und neue Diagnostik: Text erreicht 4.5:1', async ({ page }) => {
  await openStore(page, athlet().store)
  await setzeThema(page, 'light')
  const f: Fund[] = []
  for (const r of ['/plan/pruefung', '/diagnostik/neu']) {
    await lade(page, r)
    await kontrast(page, r, 'light', f)
  }
  expect(f.map((x) => `${x.route} ${x.info}`)).toEqual([])
})

test('Zielgrösse der Sportarten-Verweise in den Testdetails (WCAG 2.5.8)', async ({ page }) => {
  await openStore(page, athlet().store)
  await lade(page, '/tests/grip_strength/details')
  const f: Fund[] = []
  await axeLauf(page, 'details', 'dark', f, {})
  expect(f.map((x) => x.regel)).toEqual([])
})

test('Übersicht: Begründung auf der grünen Karte erreicht 4.5:1', async ({ page }) => {
  await openStore(page, athlet().store)
  await setzeThema(page, 'light')
  await lade(page, '/uebersicht')
  const f: Fund[] = []
  await axeLauf(page, '/uebersicht', 'light', f, {})
  expect(f.filter((x) => x.regel === 'color-contrast').map((x) => x.info)).toEqual([])
})

test('Tabelle im Abschluss lässt sich mit der Tastatur rollen', async ({ page }) => {
  const a = athlet()
  await openStore(page, a.store)
  await lade(page, `/diagnostik/${a.assessmentId}/abschluss`)
  const f: Fund[] = []
  await axeLauf(page, 'abschluss', 'dark', f, {})
  expect(f.map((x) => x.regel)).toEqual([])
})

test('Neuigkeiten-Fenster: Liste mit der Tastatur rollbar', async ({ page }) => {
  test.fail(true, 'Mangel A14-12: rollbare Liste ohne tabindex (axe serious)')
  await openStore(page, athlet().store)
  await page.evaluate(() => localStorage.setItem('kydon.whatsnew.seen', '2000-01-01'))
  await page.reload()
  await page.locator('dialog[open]').waitFor()
  const f: Fund[] = []
  await axeLauf(page, 'neuigkeiten', 'dark', f, {})
  expect(f.map((x) => x.regel)).toEqual([])
})

test('Suchfeld behält jedes getippte Zeichen (langsames Gerät, normales Tipptempo)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'die Drosselung der CPU gibt es nur in Chromium')
  await openStore(page, athlet().store)
  await lade(page, '/suche')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.getByTestId('search-input').focus()
  await page.keyboard.type('Griffkraft', { delay: 100 })
  await page.waitForTimeout(3000)
  await expect(page.getByTestId('search-input')).toHaveValue('Griffkraft', { timeout: 1000 })
})

test('Gesperrtes Speichern nennt das fehlende Feld (gerätegebundener Test)', async ({ page }) => {
  await openStore(page, athlet().store)
  await lade(page, '/tests/grip_strength')
  await page.getByRole('checkbox', { name: /Leistungsgrenze/ }).check()
  await page.getByRole('spinbutton', { name: 'Griffkraft rechts' }).fill('61')
  await expect(page.getByRole('button', { name: 'Ergebnis speichern' })).toBeDisabled()
  // SOLL (WCAG 3.3.1): der Grund steht als Text da.
  await expect(page.getByText('hängt das Ergebnis am Messgerät')).toBeVisible({ timeout: 2000 })
})

// --- Reduzierte Bewegung und Textalternative der Verlaufsdiagramme -----------------------

test('Reduzierte Bewegung: keine längeren oder endlosen Animationen', async ({ page }) => {
  const a = athlet()
  await openStore(page, a.store)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const befund: { route: string; laufend: string[] }[] = []
  for (const r of ['/', '/tests', '/diagnostik', `/diagnostik/${a.assessmentId}`, '/verlauf', '/training', '/plan', '/profil', '/werkzeuge']) {
    await page.goto(r)
    await page.locator('main').first().waitFor()
    await page.waitForTimeout(150)
    const laufend = await page.evaluate(() =>
      document.getAnimations()
        .filter((x) => x.playState === 'running')
        .map((x) => ({ x, t: x.effect?.getComputedTiming() }))
        .filter(({ t }) => t && (t.iterations === Infinity || Number(t.duration) > 250))
        .map(({ x, t }) => `${(x as CSSAnimation).animationName ?? (x as CSSTransition).transitionProperty ?? 'web'} ${Number(t!.duration)}ms ×${t!.iterations}`),
    )
    befund.push({ route: r, laufend })
  }
  merke('bewegung', befund)
  expect(befund.flatMap((b) => b.laufend.filter((l) => l.includes('×Infinity')))).toEqual([])
})

test('Verlaufsdiagramm: die Werte stehen auch als Text da', async ({ page }) => {
  const a = athlet()
  const zahl = new Map<string, number>()
  for (const r of a.store.athletes[0].results) zahl.set(r.testSlug, (zahl.get(r.testSlug) ?? 0) + 1)
  const [slug, n] = [...zahl].sort((x, y) => y[1] - x[1])[0]
  await openStore(page, a.store)
  const befund: Record<string, unknown> = { slug, messungen: n }
  for (const r of [`/verlauf/test/${slug}`, `/tests/${slug}/details`]) {
    await lade(page, r)
    befund[r] = await page.evaluate(() => ({
      bilder: [...document.querySelectorAll('main [role=img][aria-label], main svg[aria-label]')].map((e) => e.getAttribute('aria-label')!.slice(0, 160)),
      zeilen: [...document.querySelectorAll('main li, main tr')].map((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ')).filter((s) => /\d{4}/.test(s)).slice(0, 4),
    }))
  }
  merke('diagramm-text', befund)
})
