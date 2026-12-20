#!/usr/bin/env node
// Bildschirmaufnahme des internen R13-Dashboards, hell und dunkel (R13.20-D). KYDON-R13-DASHBOARD-INTERN
//
// Das Dashboard zeigt nur Zahlen, Tabellen und Balken; es enthält keine Bilder aus Datensatzvideos,
// und es dürfen keine hinein. Die Aufnahme bricht ab, sobald die Seite ein <img>, <video> oder <canvas> enthält.
// Sie prüft dabei jede Ansicht auf Konsolenfehler.
//
// Aufruf (Server läuft bereits, siehe README):
//   node tools/motion-validation/dashboard/aufnahme.mjs [--url http://127.0.0.1:5180/] [--aus <ordner>]
// Standardziel: $KYDON_DATEN/_ergebnisse/r13-20d (nie ins Repo).

import { chromium } from '@playwright/test'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const arg = (n, s) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : s)
const url = arg('--url', 'http://127.0.0.1:5180/')
const aus = arg('--aus', join(process.env.KYDON_DATEN || '/home/user/kydon-daten', '_ergebnisse', 'r13-20d'))
mkdirSync(aus, { recursive: true })

// wie playwright.config.ts: vorinstalliertes Chromium, wenn vorhanden
const VOR = '/opt/pw-browsers/chromium'
const browser = await chromium.launch(existsSync(VOR) ? { executablePath: VOR } : {})
const fehler = []
for (const thema of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, colorScheme: thema })
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(`${thema}: ${m.text()}`) })
  page.on('pageerror', (e) => fehler.push(`${thema}: ${e}`))
  await page.goto(url)
  await page.locator('#vergleich h2').first().waitFor()
  if (await page.locator('img, video, canvas').count()) throw new Error('Bildelement im Dashboard – Aufnahme abgebrochen')
  const ansicht = page.getByLabel('Ansicht', { exact: true })
  for (const a of await ansicht.locator('option').evaluateAll((o) => o.map((x) => x.value))) await ansicht.selectOption(a)
  await ansicht.selectOption('herkunft')
  const datei = join(aus, `dashboard-${thema === 'light' ? 'hell' : 'dunkel'}.png`)
  await page.screenshot({ path: datei, fullPage: true })
  console.log(datei)
  await page.close()
}
await browser.close()
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1) }
