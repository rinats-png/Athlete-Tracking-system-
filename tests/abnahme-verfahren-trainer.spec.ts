import { expect, test, type Page } from '@playwright/test'
import { APP_LOCALES } from '../src/i18n/locales'
import type { StoredData } from '../src/lib/store/localStore'
import { netz } from './ohneNetz'
import { messung, openStore, trainerDemo } from './trainerDemo'

/**
 * Unabhängige Abnahme A03, Rest: gemischte Messverfahren auf den Trainerseiten.
 * Kiosk, Testtagbericht, Gruppenbericht und Wochenbericht dürfen Lichtschranke,
 * Handzeit und «keine Angabe» weder reihen noch zusammenrechnen.
 */
const lauf = (sekunden: number, tage: number, id: string, method: string | null) => {
  const r = messung('sprint_30m', { durationSeconds: sekunden }, tage, id)
  r.protocol = { ...r.protocol, method } as never
  return r
}
type Heute = [number, string | null] | null
const DREI_VERFAHREN: Heute[] = [[4.6, 'light_gate'], [4.7, 'light_gate'], [4.8, 'light_gate'], [3.9, 'hand_stopwatch'], [4.0, null]]

function bestand(heute: Heute[], drehen = false): StoredData {
  const s = trainerDemo()
  s.athletes.forEach((a, i) => {
    a.results = [...[180, 150, 120, 90].map((t, k) => lauf(4.6 + (k % 2) * 0.02, t, `${a.id}-v${k}`, 'light_gate')), ...(heute[i] ? [lauf(heute[i]![0], 0, `${a.id}-heute`, heute[i]![1])] : [])]
    if (drehen) a.results.reverse()
  })
  Object.assign(s, { testDays: [{ id: 'tag', title: 'Sprinttag', plannedOn: new Date().toISOString().slice(0, 10), batterySlug: null, testSlugs: ['sprint_30m'], athleteIds: s.athletes.map((a) => a.id), stationMinutes: 20, note: '', createdAt: new Date().toISOString() }] })
  return s
}
const zeile = (page: Page) => page.getByRole('row').filter({ hasText: /30 m Sprint/ })

for (const drehen of [false, true]) {
  test(`Testtagbericht: Median und Spanne nur aus dem führenden Verfahren${drehen ? ', Reihenfolge der Daten gedreht' : ''}`, async ({ page }) => {
    await openStore(page, bestand(DREI_VERFAHREN, drehen))
    await page.goto('/trainer/gruppenbericht?testtag=tag')
    await expect(zeile(page)).toContainText('5 von 5')
    await expect(zeile(page)).toContainText('Andere oder fehlende Messmethode, nicht eingerechnet: 2')
    await expect(zeile(page)).toContainText('4,70')
    await expect(zeile(page)).toContainText('4,60')
    await expect(zeile(page)).toContainText('4,80')
    await expect(zeile(page)).not.toContainText(/3,9|4,00/)
  })
}

test('Gruppenbericht: wer heute anders gemessen wurde, bekommt keinen Formstand aus dem Sprung', async ({ page }) => {
  await openStore(page, bestand(DREI_VERFAHREN))
  await page.goto('/trainer/gruppenbericht')
  const kraft = page.getByRole('row').filter({ hasText: 'Schnellkraft' })
  await expect(kraft).toContainText('3 von 5')
  // 4,6 / 4,8 = 95,8 %: der schwächste der drei, nicht die Handzeit.
  await expect(kraft).toContainText('95,8 – 100')
})

for (const [name, method, veraendert] of [['anderes Verfahren', 'hand_stopwatch', false], ['ohne Angabe', null, false], ['gleiches Verfahren (Gegenstück)', 'light_gate', true]] as const) {
  test(`Wochenbericht: ${name}, 4,6 s auf 3,9 s ${veraendert ? 'ist' : 'ist keine'} Veränderung`, async ({ page }) => {
    await openStore(page, bestand([[3.9, method], null, null, null, null]))
    await page.goto('/trainer/wochenbericht')
    const text = page.locator('main').first()
    await expect(text).toContainText('Wochenbericht für Alex Roth')
    if (veraendert) await expect(text).not.toContainText('keine Veränderung über der Messschwankung')
    else {
      await expect(text).toContainText('keine Veränderung über der Messschwankung')
      await expect(text).not.toContainText('3,9')
    }
  })
}

test('Kiosk: das gewählte Verfahren steht am Wert, wechselt nicht still und trennt im Bericht', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await openStore(page, bestand([[4.6, 'light_gate'], [4.8, 'light_gate'], null, null, null]))
  await page.goto('/trainer/kiosk')
  await page.getByRole('combobox').first().selectOption('sprint_30m')
  const erfasse = async (id: string, wert: string, verfahren: string | null) => {
    const feld = page.getByRole('combobox', { name: /Messmethode|Methode/ })
    if (verfahren) await feld.selectOption(verfahren)
    await page.getByTestId(`kiosk-athlete-${id}`).click()
    const steht = await page.getByTestId('kiosk-method').innerText()
    await page.getByTestId('kiosk-input-1').fill(wert)
    await page.getByTestId('kiosk-save').click()
    return steht
  }
  const erste = await erfasse('kader-mira', '3,9', 'hand_stopwatch')
  expect(erste).toMatch(/Hand|Stoppuhr/)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.find((a: { id: string }) => a.id === 'kader-mira').results.map((r: { score: number; protocol: { method: string } }) => `${r.score}|${r.protocol.method}`))).toContain('3.9|hand_stopwatch')
  await page.goto('/trainer/gruppenbericht?testtag=tag')
  await expect(zeile(page)).toContainText('3 von 5')
  await expect(zeile(page)).toContainText('nicht eingerechnet: 1')
  await expect(zeile(page)).toContainText('4,70')
  await expect(zeile(page)).not.toContainText('3,9')
})

for (const locale of APP_LOCALES) {
  test(`${locale}: Hinweis auf getrennte Verfahren übersetzt, 320 px, hell und dunkel`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    for (const theme of ['light', 'dark']) {
      await openStore(page, bestand(DREI_VERFAHREN))
      await page.evaluate(([l, t]) => { localStorage.setItem('kydon.locale', l); localStorage.setItem('kydon.theme', t) }, [locale, theme])
      await page.goto('/trainer/gruppenbericht?testtag=tag')
      const z = page.getByRole('row').filter({ hasText: /30/ }).first()
      await expect(z).toContainText(/: 2/)
      if (locale !== 'de') await expect(z).not.toContainText('nicht eingerechnet')
      await expect(z).not.toContainText(/testDay\.|compare\./)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    }
  })
}

test('Ohne Netz: Testtagbericht und Wochenbericht trennen genauso', async ({ page, context }) => {
  await openStore(page, bestand(DREI_VERFAHREN))
  await page.goto('/trainer/gruppenbericht?testtag=tag')
  await expect(zeile(page)).toBeVisible()
  // Der WebKit-Bau hier meldet keinen bereiten Service Worker: dort nur ohne Netz weiterbedienen, NICHT neu laden. Das Neuladen bleibt in WebKit ohne Nachweis.
  const neuLaden = test.info().project.name !== 'webkit'
  if (neuLaden) {
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect(zeile(page)).toBeVisible()
  }
  await netz(context, false)
  if (neuLaden) await page.reload()
  await expect(zeile(page)).toContainText('nicht eingerechnet: 2')
  if (neuLaden) await page.goto('/trainer/wochenbericht')
  else return netz(context, true)
  await expect(page.getByTestId('report-body')).toContainText('keine Veränderung über der Messschwankung')
  await netz(context, true)
})

test('TG-1: «Verlauf fällt über mehrere Tests» steht nur, wenn es mehrere sind', async ({ page }) => {
  test.fail(true, 'Mangel TG-1: overallTrend zählt auch einen einzigen Test, der Text behauptet mehrere')
  await openStore(page, bestand([null, [4.9, 'light_gate'], null, null, null]))
  await page.goto('/')
  await expect(page.getByText('Jonas Weber').first()).toBeVisible()
  await expect(page.locator('main').first()).not.toContainText('Verlauf fällt über mehrere Tests', { timeout: 2000 })
})
