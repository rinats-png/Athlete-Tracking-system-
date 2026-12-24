/**
 * Aufnahmen für die Produktgalerie (Auftrag 13, Abschnitt 18).
 *
 * Fotografiert die Hauptansichten eines fertigen Baus mit dem Demobestand
 * (erfundene Daten) und fester Uhr, damit Vorher und Nachher vergleichbar sind.
 * Ein Beleglauf, keine Prüfung.
 *
 *   node tools/galerie/aufnahme.mjs <dist> <Ausgabe> [--port 4700] [--nur start,ergebnis] [--fassung phone-hell,desktop]
 *
 * Daneben entsteht stand.json: erreichte Adresse, Überschrift, seitlicher
 * Überlauf, Seitenhöhe in Bildschirmen und Konsolenfehler je Bild.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const [dist, out, ...rest] = process.argv.slice(2)
const opt = (name, fallback) => { const i = rest.indexOf(`--${name}`); return i < 0 ? fallback : rest[i + 1] }
const port = Number(opt('port', '4700'))
const only = opt('nur', '')?.split(',').filter(Boolean)
const wanted = opt('fassung', '')?.split(',').filter(Boolean)
const base = `http://127.0.0.1:${port}`
const NOW = '2026-12-23T09:30:00+01:00'

const FASSUNGEN = {
  'phone-hell': { width: 390, height: 844, theme: 'light' },
  'phone-dunkel': { width: 390, height: 844, theme: 'dark' },
  desktop: { width: 1440, height: 900, theme: 'light' },
  tablet: { width: 820, height: 1180, theme: 'light' },
}

/** Die Ansichten aus Abschnitt 18; `pfad` bekommt Kennungen aus dem Bestand. */
const ANSICHTEN = [
  { id: 'start', titel: 'Startseite', pfad: () => '/' },
  { id: 'start-leer', titel: 'Startseite, erster Besuch', bestand: 'leer', pfad: () => '/' },
  { id: 'start-eine', titel: 'Startseite, erste Messung', bestand: 'eine', pfad: () => '/' },
  { id: 'sportwahl', titel: 'Sportartenauswahl', pfad: () => '/sport/bjj' },
  { id: 'diagnostik', titel: 'Diagnostik', pfad: () => '/diagnostik' },
  { id: 'katalog', titel: 'Testkatalog', pfad: () => '/tests' },
  { id: 'testdetails', titel: 'Testdetails', pfad: () => '/tests/countermovement_jump/details' },
  { id: 'durchfuehrung', titel: 'Testdurchführung', pfad: () => '/tests/countermovement_jump' },
  { id: 'ergebnis', titel: 'Messergebnis', pfad: (d) => `/ergebnis/${d.ergebnis}` },
  { id: 'ergebnis-erstes', titel: 'Messergebnis, erste Messung', bestand: 'eine', pfad: (d) => `/ergebnis/${d.ergebnis}` },
  { id: 'profil', titel: 'Leistungsprofil', pfad: () => '/performance' },
  { id: 'profil-eine', titel: 'Leistungsprofil, erste Messung', bestand: 'eine', pfad: () => '/performance' },
  { id: 'uebersicht', titel: 'Übersicht der Leistung', pfad: () => '/uebersicht' },
  { id: 'entwicklung', titel: 'Persönliche Entwicklung', pfad: () => '/verlauf' },
  { id: 'analyse', titel: 'Analyse', pfad: () => '/analyse' },
  { id: 'training', titel: 'Training', pfad: () => '/plan' },
  { id: 'training-start', titel: 'Training starten', pfad: () => '/plan/start' },
  { id: 'einheit', titel: 'Laufende Trainingseinheit', pfad: () => '/plan/frei' },
  { id: 'timer', titel: 'Timer', pfad: () => '/plan/uhr' },
  { id: 'uebungen', titel: 'Übungsbibliothek', pfad: () => '/plan/uebungen' },
  { id: 'tagebuch', titel: 'Tagebuch', pfad: () => '/tagebuch' },
  { id: 'trainer', titel: 'Trainerdashboard', bestand: 'trainer', pfad: () => '/' },
  { id: 'athleten', titel: 'Athletenliste', bestand: 'trainer', pfad: () => '/trainer' },
  { id: 'team', titel: 'Mannschaftsübersicht', bestand: 'trainer', pfad: () => '/trainer/team' },
  { id: 'vergleich', titel: 'Gruppenvergleich', bestand: 'trainer', pfad: () => '/trainer/vergleich' },
  { id: 'heatmap', titel: 'Gruppen-Heatmap', bestand: 'trainer', pfad: () => '/trainer/heatmap' },
  { id: 'testtag', titel: 'Testtag', bestand: 'trainer', pfad: () => '/trainer/testtag' },
  { id: 'einstellungen', titel: 'Profil und Einstellungen', pfad: () => '/profil' },
  // Weitere Athletenansichten (Nummern aus ANSICHTEN-106).
  { id: '003', titel: 'Krafttests', pfad: () => '/diagnostik/bereich/strength' },
  { id: '004', titel: 'Termine', pfad: () => '/diagnostik/termine' },
  { id: '005', titel: 'Sportprofil', pfad: () => '/sport/judo' },
  { id: '006', titel: 'Testreihe', pfad: () => '/batterie/judo_performance_check' },
  { id: '008', titel: 'Tests auswählen', pfad: () => '/diagnostik/neu' },
  { id: '011', titel: 'Katalog', pfad: () => '/tests' },
  { id: '012', titel: 'Messen', pfad: () => '/tests/grip_strength' },
  { id: '014', titel: 'Testverlauf', pfad: () => '/verlauf' },
  { id: '015', titel: 'Verlauf je Test', pfad: () => '/verlauf/test/countermovement_jump' },
  { id: '016', titel: 'Messwerte', pfad: () => '/verlauf/werte' },
  { id: '017', titel: 'Kalender', pfad: () => '/verlauf/kalender' },
  { id: '018', titel: 'Erinnerungen', pfad: () => '/verlauf/erinnerungen' },
  { id: '019', titel: 'Entwicklung', pfad: () => '/analyse' },
  { id: '021', titel: 'Jahr', pfad: () => '/analyse/jahr' },
  { id: '022', titel: 'Vergleichen', pfad: () => '/community' },
  { id: '025', titel: 'Fragen', pfad: () => '/fragen' },
  { id: '026', titel: 'Montagsbrief', pfad: () => '/brief' },
  { id: '054', titel: 'Woche', pfad: () => '/woche' },
  { id: '055', titel: 'Check-in', pfad: () => '/checkin' },
  { id: '057', titel: 'Athletenübersicht', pfad: () => '/uebersicht' },
  { id: '058', titel: 'Mehr', pfad: () => '/mehr' },
  { id: '068', titel: 'Bericht', pfad: () => '/bericht' },
  { id: '071', titel: 'Tagebuch', pfad: () => '/tagebuch' },
  { id: '082', titel: 'Einseiter', pfad: () => '/einseiter' },
  { id: '086', titel: 'Hinweise', pfad: () => '/hinweise' },
  { id: '087', titel: 'Profil', pfad: () => '/profil' },
  { id: '090', titel: 'CSV', pfad: () => '/profil/import' },
  { id: '009', titel: '009', pfad: (d) => `/diagnostik/${d.termin}` },
  { id: '010', titel: '010', pfad: (d) => `/diagnostik/${d.termin}/abschluss` },
  { id: '083', titel: '083', pfad: (d) => `/bericht/${d.termin}` },
  { id: '069', titel: '069', pfad: () => '/hrv-messung' },
  { id: '070', titel: '070', pfad: () => '/beobachtung' },
  { id: '074', titel: '074', pfad: () => '/cockpit' },
  { id: '075', titel: '075', pfad: () => '/ernaehrung' },
  { id: '076', titel: '076', pfad: () => '/fuel' },
  { id: '077', titel: '077', pfad: () => '/gesundheit' },
  { id: '078', titel: '078', pfad: () => '/peakweek' },
  { id: '079', titel: '079', pfad: () => '/sportmodul' },
  { id: '080', titel: '080', pfad: () => '/freigaben' },
  { id: '084', titel: '084', pfad: () => '/sportanalyse' },
  { id: '085', titel: '085', pfad: () => '/belastung' },
  { id: '089', titel: '089', pfad: () => '/preise' },
  { id: '091', titel: '091', pfad: () => '/impressum' },
  { id: '092', titel: '092', pfad: () => '/datenschutz' },
  { id: '093', titel: '093', pfad: () => '/nutzungsbedingungen' },
  { id: '094', titel: '094', pfad: () => '/auftragsverarbeitung' },
]

/** Angemeldet mit erfundenem Konto, Abgleich und Hinweise aus (wie tests/helpers.ts). */
function vorbelegen(theme) {
  localStorage.clear()
  const set = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  const email = 'pruef@baseline.test'
  set('kydon.theme', theme)
  set('kydon.locale', 'de')
  set('kydon.intro', 'off')
  set('kydon.analytics.consent.v1', { state: 'denied', at: '2026-01-01T00:00:00.000Z' })
  set('kydon.account.v1', { name: 'Mara', email, role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null })
  set('kydon.auth', { access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-4000-8000-000000000001', email } })
  set('kydon.sync.enabled', 'off')
  set('kydon.whatsnew.seen', '9999-12-31')
}

/** Bestand umformen; läuft im Browser auf dem Demobestand. */
function umformen(art) {
  const KEY = 'kydon.data.v1'
  const store = JSON.parse(localStorage.getItem(KEY))
  const a = store.athletes[0]
  const nach = (x) => new Date(x.performedAt ?? x.date ?? x.createdAt ?? 0).getTime()
  if (art === 'leer' || art === 'eine') {
    const eins = [...a.results].filter((r) => r.testSlug === 'grip_strength').sort((x, y) => nach(y) - nach(x)).slice(0, 1)
    a.results = art === 'eine' ? (eins.length ? eins : a.results.slice(-1)) : []
    for (const k of Object.keys(a)) if (Array.isArray(a[k]) && k !== 'results') a[k] = []
    if (a.profile?.testGoals) a.profile.testGoals = {}
  }
  if (art === 'trainer') {
    a.name = 'Mara'
    for (const [i, name] of ['Liam', 'Noah', 'Elif', 'Jonas', 'Sofia', 'Ben', 'Amira'].entries()) {
      const twin = JSON.parse(JSON.stringify(a))
      twin.id = `a-${i}`
      twin.name = name
      if (i >= 5) twin.results = []
      else twin.results = twin.results.filter((_, n) => (n + i) % (i + 2) !== 0).map((r) => ({ ...r, id: `${r.id}-${i}` }))
      store.athletes.push(twin)
    }
    store.role = 'coach'
  }
  localStorage.setItem(KEY, JSON.stringify(store))
  // Der Demomodus füllt einen leeren Bestand wieder auf; diese Lagen laufen als eigener Bestand.
  if (art === 'leer' || art === 'eine') localStorage.setItem('kydon.mode', 'own')
}

function kennungen() {
  const s = JSON.parse(localStorage.getItem('kydon.data.v1'))
  const rs = s.athletes[0].results
  const zahl = {}
  for (const r of rs) zahl[r.testSlug] = (zahl[r.testSlug] ?? 0) + 1
  const zeit = (r) => new Date(r.performedAt ?? r.date ?? 0).getTime()
  // Der Sprung, wenn er mindestens zweimal vorliegt, sonst der meistgemessene Test; jüngste Messung.
  const slug = zahl.countermovement_jump >= 2 ? 'countermovement_jump' : Object.entries(zahl).sort((a, b) => b[1] - a[1])[0]?.[0]
  return { termin: s.athletes[0].assessments?.[0]?.id, ergebnis: rs.filter((r) => r.testSlug === slug).sort((a, b) => zeit(b) - zeit(a))[0]?.id }
}

if (await fetch(base).then(() => true, () => false)) { console.error(`Port ${port} ist belegt`); process.exit(1) }
const server = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(port), '--host', '127.0.0.1', '--strictPort'], { stdio: 'ignore', detached: true })
const stop = () => { try { process.kill(-server.pid) } catch { /* schon beendet */ } }
process.on('exit', stop)
for (let i = 0; i < 60; i++) { if (await fetch(base).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 250)) }

const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {})
const stand = []

async function fassung(name) {
  const { width, height, theme } = FASSUNGEN[name]
  const dir = `${out}/${name}`
  mkdirSync(dir, { recursive: true })
  for (const bestand of ['demo', 'leer', 'eine', 'trainer']) {
    const views = ANSICHTEN.filter((v) => (v.bestand ?? 'demo') === bestand && (!only.length || only.includes(v.id)))
    if (!views.length) continue
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: width < 1000, locale: 'de-DE', timezoneId: 'Europe/Berlin', colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block' })
    // Nie einen echten Dienst ansprechen: für die App ist das «kein Netz».
    await ctx.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort())
    const page = await ctx.newPage()
    page.setDefaultTimeout(8000)
    await page.clock.setFixedTime(new Date(NOW))
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)))
    await page.goto(base)
    await page.evaluate(vorbelegen, theme)
    await page.reload()
    const knopf = page.getByRole('button', { name: /Demo ansehen/ })
    await knopf.click()
    await knopf.waitFor({ state: 'detached' })
    await page.locator('h1').first().waitFor()
    await page.waitForTimeout(400)
    // Der Demobestand entsteht im Betrieb; für andere Lagen wird er danach umgeformt.
    if (bestand !== 'demo') await page.evaluate(umformen, bestand)
    const d = await page.evaluate(kennungen)
    for (const v of views) {
      errors.length = 0
      const pfad = v.pfad(d)
      try {
        await page.goto(base + pfad, { waitUntil: 'domcontentloaded' })
        await page.locator('h1').first().waitFor({ timeout: 6000 }).catch(() => {})
        await page.evaluate(() => document.fonts.ready)
        await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {})
        await page.waitForTimeout(250)
        const info = await page.evaluate(() => ({
          erreicht: location.pathname,
          h1: document.querySelector('main h1, h1')?.textContent?.trim().slice(0, 80) ?? '',
          ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          bildschirme: +(document.documentElement.scrollHeight / innerHeight).toFixed(1),
        }))
        // Nachgeladene Bilder im sichtbaren Bereich abwarten, sonst zeigt die Aufnahme leere Flächen.
        await page.waitForFunction(() => [...document.images].every((b) => b.complete || b.getBoundingClientRect().top > innerHeight), null, { timeout: 4000 }).catch(() => {})
        await page.screenshot({ path: `${dir}/${v.id}.png` })
        await page.screenshot({ path: `${dir}/${v.id}-ganz.png`, fullPage: true, scale: 'css' })
        stand.push({ fassung: name, id: v.id, titel: v.titel, pfad, ...info, fehler: [...errors] })
      } catch (e) {
        stand.push({ fassung: name, id: v.id, titel: v.titel, pfad, fehler: [String(e.message).slice(0, 200)] })
      }
    }
    await ctx.close()
  }
}
await Promise.all(Object.keys(FASSUNGEN).filter((f) => !wanted.length || wanted.includes(f)).map(fassung))
await browser.close()
writeFileSync(`${out}/stand.json`, JSON.stringify({ uhr: NOW, bilder: stand }, null, 1))
for (const s of stand) if (s.fehler?.length || s.ueberlauf > 0 || (s.erreicht && s.erreicht !== s.pfad)) console.log(s.fassung, s.id, s.erreicht ?? '-', `Überlauf ${s.ueberlauf}`, s.fehler.join(' | '))
console.log(`${stand.length} Bilder → ${out}`)
stop()
process.exit(0)
