#!/usr/bin/env node
// Browsergestützter Download für Quellen ohne Datei-API (z. B. öffentliche
// OneDrive-Freigaben der UI-PRMD-Projektseite).
//
//   node browser_download.mjs <freigabe-url> <zielordner> [--untersuchen]
//
// Regeln (R13-Nachtrag): nur öffentliche Download-Schaltflächen, ohne
// Anmeldung, ohne Zustimmung zu Verträgen, ohne Tarnung (normaler
// Playwright-Chromium, keine Stealth-Erweiterungen). Erscheint eine
// Anmeldeseite, eine Bot-Prüfung oder ein Zustimmungsdialog, wird
// abgebrochen und die Ursache gemeldet.

import { createRequire } from 'node:module'
import { join } from 'node:path'
import { ensureDir } from '../lib/common.mjs'

const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = require(process.env.PLAYWRIGHT_MODUL ?? '/usr/local/lib/node_modules_global/playwright'))
} catch {
  ;({ chromium } = require('playwright'))
}

const [url, ziel] = process.argv.slice(2)
const untersuchen = process.argv.includes('--untersuchen')
if (!url || !ziel) {
  console.error('Aufruf: browser_download.mjs <url> <zielordner> [--untersuchen]')
  process.exit(1)
}

// Anmeldeseite (Adresse), Bot-Prüfung, Zustimmungsdialog. Ein bloßer
// «Sign in»-Link im Seitenkopf einer öffentlichen Freigabe ist keine Sperre.
const SPERREN_ADRESSE = [/login\.live\.com|login\.microsoftonline|accounts\.google|\/signin|\/login/i]
const SPERREN_TEXT = [/just a moment|cf-challenge|captcha|verify you are human/i, /accept (the )?terms|i agree|data use agreement/i]

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ acceptDownloads: true })
const page = await ctx.newPage()
try {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForTimeout(8000)
  const titel = await page.title()
  const text = (await page.locator('body').innerText().catch(() => '')).slice(0, 4000)
  const adresse = page.url()
  const sperre = SPERREN_ADRESSE.find((r) => r.test(adresse)) ?? SPERREN_TEXT.find((r) => r.test(titel) || r.test(text))
  if (untersuchen || sperre) {
    console.log(JSON.stringify({ adresse, titel, sperre: sperre?.source ?? null, text: text.slice(0, 1500) }, null, 1))
    const knoepfe = await page.locator('button, [role=button], a').evaluateAll((els) =>
      els.map((e) => (e.innerText || e.getAttribute('aria-label') || e.getAttribute('title') || '').trim()).filter(Boolean).slice(0, 60))
    console.log('Schaltflächen:', knoepfe.join(' | '))
    if (sperre) throw new Error(`Zugangsschranke erkannt (${sperre.source}) – Abbruch ohne Umgehung`)
    process.exit(0)
  }
  const knopf = page.getByRole('button', { name: /^(download|herunterladen)$/i }).first()
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 600_000 }), knopf.click()])
  ensureDir(ziel)
  const datei = join(ziel, dl.suggestedFilename())
  await dl.saveAs(datei)
  console.log(JSON.stringify({ datei, quelle: dl.url().slice(0, 120) }))
} finally {
  await browser.close()
}
