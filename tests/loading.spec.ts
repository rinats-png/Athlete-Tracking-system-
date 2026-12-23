import { readFileSync, readdirSync, statSync } from "node:fs";
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { blockFonts, openDemo } from './helpers'
import { doddsMitStufe } from './referenceFixture'

/**
 * Ein Bestand mit belegten Perzentilen (Kraftdreikampf). Der Demobestand hat
 * seit dem Rückzug unbelegter Referenzen keine Achse mehr – also kein
 * Diagramm, an dem sich Laden und Layout prüfen liessen.
 */
async function openRated(page: Page) {
  const geprueft = await doddsMitStufe(page)
  await blockFonts(page)
  await page.context().route('**/*.supabase.co/**', (route) => route.abort())
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const store = emptyData()
  const a = store.athletes[0]
  // Im Bestand trägt zurzeit keine Referenz eine Stufe; ohne sie gibt es kein Netzdiagramm. Hier trägt sie die Griffkraft mit 15 Jahren.
  Object.assign(a.profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2011-01-01', disciplineId: 'wrestling', performanceLevel: 'competitive' })
  a.results = [
    {
      id: 'griff', testSlug: 'grip_strength', performedAt: '2026-05-02T09:00:00.000Z', values: { gripKg: 30, posture: 1 }, metrics: { gripKg: 30 }, score: 30, bodyWeightKg: 60, ageYears: 15, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
      protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
      context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
      photo: null, createdAt: '2026-05-02T09:00:00.000Z',
    } as unknown as StoredResult,
  ]
  await page.evaluate((data) => {
    localStorage.clear()
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' } }))
    localStorage.setItem('kydon.sync.enabled', 'off')
  }, store)
  await page.reload({ waitUntil: 'domcontentloaded' })
  geprueft()
}

/**
 * Gebaute Bausteine des geprüften Baus: `KYDON_DIST` (scripts/pruefbau.sh),
 * sonst `dist` — wie playwright.config.ts. Vorher immer `dist/assets/`: ein
 * Lauf gegen einen eigenen Bau prüfte die Grössen eines anderen (R12.16 V4).
 */
const ASSETS = pathToFileURL(path.resolve(fileURLToPath(new URL('../', import.meta.url)), process.env.KYDON_DIST ?? 'dist', 'assets') + path.sep)

/**
 * Was beim ersten Aufruf über die Leitung geht, entscheidet darüber, ob die
 * App in der Halle mit schlechtem Empfang benutzbar ist.
 *
 * BIS HIERHER war die Diagrammbibliothek der grösste Einzelposten — rund
 * 500 KB, nachgeladen, sobald irgendwo ein Diagramm stand. Diese Fälle
 * prüften, dass sie nur dann kam. Jetzt sind die Diagramme aus Streifen und
 * Schraffur gebaut und stecken im Markup: es gibt nichts mehr nachzuladen,
 * nichts, das scheitern kann, und keine Fläche, die erst später ihre Höhe
 * bekommt. Die Fälle prüfen deshalb die stärkere Zusage.
 */

test.describe('Auslieferung', () => {
  // Der Service Worker lieferte das Paket ohne die im Test gesetzte Stufe (`doddsMitStufe`).
  test.use({ serviceWorkers: 'block' })

  test('es wird überhaupt keine Diagrammbibliothek ausgeliefert', () => {
    // Geprüft wird die Abhängigkeit selbst, nicht ein Dateiname: gebaute
    // Bausteine tragen zufällige Kennungen, und ein Suchmuster darauf trifft
    // früher oder später etwas Falsches.
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    const alle = { ...pkg.dependencies, ...pkg.devDependencies }
    const diagramm = Object.keys(alle).filter((name) =>
      /^(echarts|chart\.js|d3|plotly|recharts|victory|nivo|@nivo)/.test(name),
    )
    expect(diagramm, 'die Diagramme kommen ohne Bibliothek aus').toEqual([])

    // Und kein ausgelieferter Baustein hat die Grössenordnung einer solchen
    // Bibliothek. Die Sprachdateien (Kern und Zusatzteil) und das Hauptpaket
    // sind die Ausnahmen.
    const dir = ASSETS
    const gross = readdirSync(dir)
      .filter((f) => f.endsWith('.js') && !/^(index|start|de|en|da|es|fr|nb|nl|sv)(\.extra)?-/.test(f))
      .filter((f) => statSync(new URL(f, dir)).size > 200 * 1024)
    expect(gross, 'kein Baustein in der Grössenordnung einer Diagrammbibliothek').toEqual([])
  })

  test('das Profil steht sofort, ohne einen zweiten Ladevorgang', async ({ page }) => {
    const scripts: string[] = []
    await openRated(page)
    page.on('request', (r) => {
      if (r.resourceType() === 'script') scripts.push(r.url())
    })
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('img', { name: /Leistungsprofil/ }).first()).toBeVisible()
    // Der Bildschirm selbst wird nachgeladen; ein eigener Baustein für das
    // Diagramm darf nicht dabei sein.
    expect(scripts.filter((u) => /echarts/.test(u))).toEqual([])
  })

  test('das Diagramm verschiebt das Layout nicht', async ({ page }) => {
    await openRated(page)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => document.fonts.ready)

    const probe = page.getByRole('button', { name: /Als Tabelle/ }).first()
    await probe.waitFor()
    const before = await probe.boundingBox()
    await expect(page.getByRole('img', { name: /Leistungsprofil/ }).first()).toBeVisible()
    await page.waitForTimeout(400)
    const after = await probe.boundingBox()

    // Ein Diagramm im Markup hat seine Höhe von Anfang an — es kann gar nicht
    // mehr nachträglich Platz nehmen.
    expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(1)
  })

  test('der Weg zu den Zahlen bleibt', async ({ page }) => {
    // Diese Zusage galt schon, als sie das Auffangnetz für eine gescheiterte
    // Bibliothek war, und sie gilt weiter: wer das Diagramm nicht lesen kann
    // oder will, kommt an dieselben Zahlen.
    await openDemo(page)
    await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Als Tabelle/ }).first().click()
    await expect(page.getByRole('columnheader', { name: 'Achse' }).first()).toBeVisible()
    // Eine Achse des Demoprofils (Judo). Der Name steht hier ausdrücklich
    // und nicht als weites Muster: fiele die Achse weg, soll das auffallen.
    await expect(page.getByRole('cell', { name: /Kampfausdauer/ }).first()).toBeVisible()
  })
})

test.describe('Aktualisierung der installierten App', () => {
  test('die App fragt von sich aus nach einer neuen Fassung', async ({ page }) => {
    // Gemessener Fehler, gegen den dieser Fall steht: die mitgelieferte
    // Registrierung von vite-plugin-pwa ruft einmal `register()` auf und
    // fragt danach nie wieder. Ein zurückkehrender Nutzer blieb auch nach
    // drei Reloads auf dem alten Stand — nach einem Deploy sah er weiterhin
    // die Version von gestern, ohne dass ihm etwas auffiel.
    const updateCalls: string[] = []
    await page.addInitScript(() => {
      ;(window as unknown as { __swUpdates: number }).__swUpdates = 0
    })

    await openDemo(page)

    // Registrierung ist vorhanden …
    //
    // Gewartet wird auf die aktive Registrierung, nicht darauf, dass der
    // Service Worker die Seite bereits übernommen hat. Gebraucht wird für
    // diesen Fall nur die Registrierung; die Übernahme kommt beim ersten
    // Aufruf irgendwann danach und hing unter Volllast am Zeitlimit — damit
    // hätte der Fall die Auslastung geprüft und nicht die App.
    await page.waitForFunction(
      async () => {
        const registration = await navigator.serviceWorker.getRegistration()
        return registration?.active != null
      },
      null,
      { timeout: 90_000 },
    )

    // … und die Aktualisierungsprüfung hängt an der Rückkehr zur Seite.
    const wired = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      if (!registration) return 'keine Registrierung'

      let called = 0
      const original = registration.update.bind(registration)
      registration.update = async () => {
        called += 1
        return original()
      }

      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))

      await new Promise((r) => setTimeout(r, 200))
      return called
    })

    expect(updateCalls).toEqual([])
    expect(wired, 'Rückkehr zur Seite muss eine Update-Prüfung auslösen').toBeGreaterThan(0)
  })

  test('die Registrierung des Plugins ist nicht zusätzlich eingebunden', async ({ page }) => {
    // Zwei Registrierungen nebeneinander würden sich gegenseitig
    // überschreiben; die eigene ist die mit der Update-Prüfung.
    const requested: string[] = []
    page.on('request', (r) => {
      if (r.url().endsWith('/registerSW.js')) requested.push(r.url())
    })
    await openDemo(page)
    expect(requested).toEqual([])
  })
})

/**
 * Was jeder Start kostet.
 *
 * Gemessener Anlass: das Startpaket war 1,0 MB — bezahlt von jedem Aufruf,
 * auch dem, bei dem jemand nur einen Wert einträgt. Selten gebrauchte
 * Bildschirme und die zweite Sprache kommen deshalb erst beim Aufruf. Diese
 * Grenze hält den Stand fest; sie darf steigen, aber nicht unbemerkt.
 */
test.describe("Grösse des Startpakets", () => {
  // 850 → 900 (Sept. 2026): Anforderungslücke, Wettkampfrahmen und die
  // Sprachlogik für acht Sprachen liegen auf der Übersicht bzw. im Kern und
  // damit im Startpaket — rund 25 KB, bewusst hier statt hinter einem
  // weiteren Nachlade-Schritt, den die Übersicht bei jedem Öffnen zahlte.
  //
  // 900 → 950 (22.09.2026, S5): Die Prüfregeln der Gesundheitsschicht und der
  // Peak Week liegen in schema.ts, und schema.ts läuft beim Start — der
  // Bestand wird vor dem ersten Bild geprüft. Die Bildschirme dazu werden
  // nachgeladen, die Regeln können es nicht.
  //
  // 950 → 1100 (29.09.2026, Testbibliothek Welle 1): Der Katalog liegt im
  // Startpaket, weil Bewertung und Profil ihn beim Start brauchen. Die
  // Testbibliothek (Protokoll 1.0) bringt über hundert weitere Tests; im
  // Startpaket steht davon nur, was der Katalog braucht (Bezeichnung, Felder,
  // Ausrüstung, Einordnung). Durchführungsvorschriften, Skizzen und die
  // Übersetzungen werden nachgeladen. Bewusst mit dem Auftraggeber
  // abgestimmt statt still angehoben.
  // 1100 → 1500 (27.10.2026, Auftraggeber): Puffer für den Ausbau. Grosse
  // Teile (Muskelkarte, Skizzen, Bibliothek) bleiben trotzdem nachgeladen.
  const BUDGET_KB = 1500;

  test(`das Hauptpaket bleibt unter ${BUDGET_KB} KB`, () => {
    const dir = ASSETS;
    // Das Hauptpaket ist das Skript, das `index.html` lädt. Mehrere Bausteine
    // heissen `index-*`; der erste davon war nur zufällig der richtige.
    const html = readFileSync(new URL("../index.html", dir), "utf8");
    const entry = /<script type="module"[^>]* src="\/assets\/([^"]+\.js)"/.exec(html)?.[1];
    expect(entry, "kein gebautes Hauptpaket gefunden").toBeTruthy();
    // Seit dem Schutz vor neueren Beständen zwei Teile: der Einstieg und das
    // gleich mitgeholte `start`-Paket. Beide zählen zum Start.
    const start = /rel="modulepreload"[^>]* href="\/assets\/(start-[^"]+\.js)"/.exec(html)?.[1];
    expect(start, "kein vorab geholtes start-Paket gefunden").toBeTruthy();
    const kb = (statSync(new URL(entry!, dir)).size + statSync(new URL(start!, dir)).size) / 1024;
    expect(Math.round(kb), `${entry} + ${start} sind ${Math.round(kb)} KB`).toBeLessThanOrEqual(BUDGET_KB);
  });

  // Was nachgeladen wird, muss auch ohne Netz da sein, selbst wenn es noch nie gebraucht wurde.
  test("jedes nachgeladene Paket liegt im Vorrat des Service Workers", () => {
    const sw = readFileSync(new URL("../sw.js", ASSETS), "utf8");
    const files = readdirSync(ASSETS).filter((f) => f.endsWith(".js"));
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter((f) => !sw.includes(`"assets/${f}"`))).toEqual([]);
  });

  test("die zweite Sprache liegt in einem eigenen Paket", () => {
    const dir = ASSETS;
    const files = readdirSync(dir);
    expect(files.some((f) => /^en-.*\.js$/.test(f)), "en.json wird nicht mehr mitgeliefert").toBe(true);
  });
})
