// App-Symbole der Marke 17B: das unveränderte Signet (src/assets/brand/signet.svg)
// auf hellem Grund.
//
//   node scripts/appIcons.mjs   (optional CHROMIUM_PATH=/pfad/zu/chromium)
//
// Schreibt public/icon-192.png, icon-512.png (gerundete Fläche, transparent
// außen), icon-maskable-512.png und apple-touch-icon.png (volle Fläche, das
// Betriebssystem schneidet zu).
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const SIGNET = readFileSync(new URL('../src/assets/brand/signet.svg', import.meta.url), 'utf8')

// `overflow="visible"`: der unterste Punkt reicht gut eine Einheit über den
// Ausschnitt des Originals hinaus und wurde sonst flach abgeschnitten.
/** @param {number} px Kantenlänge @param {boolean} gerundet @param {number} mass Breite des Signets als Anteil der Fläche */
function svg(px, gerundet, mass) {
  const breite = px * mass
  const hoehe = (breite * 156) / 194
  const signet = SIGNET.replace('<svg ', `<svg overflow="visible" x="${(px - breite) / 2}" y="${(px - hoehe) / 2}" width="${breite}" height="${hoehe}" `)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}">
  <rect width="${px}" height="${px}" rx="${gerundet ? px * 0.22 : 0}" fill="#F4F4EF"/>
  ${signet}
</svg>`
}

const ZIELE = [
  ['public/icon-192.png', 192, true, 0.72],
  ['public/icon-512.png', 512, true, 0.72],
  // Maskierbar: Signet samt Ecken innerhalb der sicheren Zone (Kreis mit 80 % Durchmesser).
  ['public/icon-maskable-512.png', 512, false, 0.6],
  ['public/apple-touch-icon.png', 180, false, 0.72],
]

// Abweichender Browser (z. B. vorinstalliertes Chromium): CHROMIUM_PATH=…
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [datei, px, gerundet, mass] of ZIELE) {
  await page.setViewportSize({ width: px, height: px })
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(px, gerundet, mass)}</body></html>`)
  await page.locator('body > svg').screenshot({ path: datei, omitBackground: gerundet })
  console.log(datei, px)
}
await browser.close()
