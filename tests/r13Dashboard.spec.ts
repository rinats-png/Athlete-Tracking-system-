import { test, expect, type Page } from '@playwright/test'
import { spawn, type ChildProcess } from 'node:child_process'

/**
 * R13.20-D: Loader des internen Dashboards (Vergleich aller Verfahren). Synthetisch: der Server
 * findet keine Berichte und liefert die Beispieldaten aus tools/motion-validation/dashboard/beispiel.
 * Jede Ansicht, jede Kennzahl und beide Reiter müssen ohne Konsolenfehler zeichnen.
 * Ohne App-Server lauffähig:
 *   KYDON_NO_SERVER=1 npx playwright test tests/r13Dashboard.spec.ts --project=phone
 */

const PORT = 5390 + Math.floor(Math.random() * 200)
const URL = `http://127.0.0.1:${PORT}/`
let server: ChildProcess | undefined

test.beforeAll(async () => {
  server = spawn(process.execPath, ['tools/motion-validation/dashboard/serve.mjs', '--port', String(PORT)], {
    env: { ...process.env, KYDON_BERICHTE: '/gibt-es-nicht/r13-dashboard-test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  await new Promise<void>((fertig, fehler) => {
    const t = setTimeout(() => fehler(new Error('Dashboard-Server startet nicht')), 10_000)
    server!.stdout!.on('data', (d) => { if (String(d).includes('R13-Dashboard')) { clearTimeout(t); fertig() } })
    server!.on('exit', (c) => fehler(new Error(`Dashboard-Server beendet (${c})`)))
  })
})

test.afterAll(() => { server?.kill() })

function fehlerSammeln(page: Page): string[] {
  const fehler: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()) })
  page.on('pageerror', (e) => fehler.push(String(e)))
  return fehler
}

test.describe('R13.20-D: Dashboard-Vergleich mit Beispieldaten', () => {
  test('jede Ansicht und jede Kennzahl zeichnet ohne Konsolenfehler', async ({ page }) => {
    const fehler = fehlerSammeln(page)
    await page.goto(URL)
    await expect(page.locator('#beispielhinweis')).toBeVisible()
    const vergleich = page.locator('#vergleich')
    await expect(vergleich.getByRole('heading', { name: 'Stand aller Verfahren' })).toBeVisible()
    await expect(vergleich.getByRole('heading', { name: 'Zielerreichung' })).toBeVisible()
    await expect(vergleich.getByRole('heading', { name: 'Vergleich aller Verfahren' })).toBeVisible()
    // Grundlinien stehen neben den Verfahren, nicht nur farblich gekennzeichnet
    await expect(vergleich.locator('tr.grundlinie').first()).toBeAttached()
    await expect(vergleich.locator('.abz.grund').first()).toContainText('Grundlinie')

    const ansicht = vergleich.getByLabel('Ansicht', { exact: true })
    const kennzahl = vergleich.getByLabel('Kennzahl', { exact: true })
    const ansichten = await ansicht.locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value))
    const kennzahlen = await kennzahl.locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value))
    expect(ansichten).toEqual(['herkunft', 'datensatz', 'person', 'uebung', 'fehler', 'aufwand'])
    expect(kennzahlen.length).toBeGreaterThan(4)
    const status = vergleich.locator('p[role="status"]')
    for (const a of ansichten) {
      await ansicht.selectOption(a)
      for (const k of kennzahlen) {
        await kennzahl.selectOption(k)
        await expect(status).toContainText('Zahlen in')
      }
    }
    await vergleich.getByLabel('alle Aufschlüsselungen zeigen').check()
    await expect(vergleich.locator('#vergleich-tabellen table').first()).toBeVisible()

    // R13.20-H erscheint automatisch (Beispiel-Bericht r13-20-modelle-*), Fehlendes als «ausstehend»
    await expect(vergleich).toContainText('H mediapipe-lite')
    await expect(vergleich).toContainText('ausstehend')
    // Zielerreichung ehrlich: Gerätewerte fehlen
    await expect(vergleich).toContainText('nicht gemessen')

    // Reiter «Einzelberichte» (bisherige Ansichten) und zurück, auch per Tastatur
    await page.getByRole('tab', { name: 'Einzelberichte' }).click()
    await expect(page.locator('#inhalt section').first()).toBeVisible()
    await expect(vergleich).toBeHidden()
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('tab', { name: 'Vergleich aller Verfahren' })).toHaveAttribute('aria-selected', 'true')

    // hell und dunkel
    for (const thema of ['light', 'dark']) {
      await page.locator('#thema').selectOption(thema)
      await expect(page.locator('html')).toHaveAttribute('data-theme', thema)
    }
    // keine Bilder im Dashboard (keine aus Datensatzvideos abgeleiteten Bilder)
    expect(await page.locator('img, video, canvas').count()).toBe(0)
    expect(fehler).toEqual([])
  })
})
