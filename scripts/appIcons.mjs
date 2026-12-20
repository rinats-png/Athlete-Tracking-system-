// App-Symbole der Vier-Kachel-Marke (R8) aus einer SVG-Vorlage rendern:
// Graphit-Fläche, silberne Kacheln, Champagner-Akzentkachel (R7-Tafel
// «App-Symbol»). Geometrie wie src/components/kydon/BrandMark.tsx.
//
//   node scripts/appIcons.mjs   (optional CHROMIUM_PATH=/pfad/zu/chromium)
//
// Schreibt public/icon-192.png, icon-512.png (gerundete Kachel, transparent
// außen), icon-maskable-512.png und apple-touch-icon.png (volle Fläche, das
// Betriebssystem schneidet zu) sowie landing/public/apple-touch-icon.png.
import { chromium } from '@playwright/test'

const KACHELN = [
  [7.6, 6, false],
  [19.1, 6, true],
  [7.6, 17.1, false],
  [19.1, 17.1, false],
]

/** @param {number} px Kantenlänge @param {boolean} gerundet @param {number} mass Anteil der Marke an der Fläche */
function svg(px, gerundet, mass) {
  const rx = gerundet ? 9 : 0
  const rects = KACHELN.map(([x, y, a]) => `<rect x="${x}" y="${y}" width="10" height="9.6" rx="3.4" fill="${a ? '#E6D8BE' : '#C9CDD2'}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 32 32">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B3038"/><stop offset="1" stop-color="#15181D"/></linearGradient>
    <linearGradient id="k" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.16"/><stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="32" height="32" rx="${rx}" fill="url(#g)"/>
  ${gerundet ? '<rect x="0.25" y="0.25" width="31.5" height="31.5" rx="8.75" fill="none" stroke="url(#k)" stroke-width="0.5"/>' : ''}
  <g transform="translate(16 16) scale(${mass}) translate(-16 -16)"><g transform="translate(2.65 0) skewX(-17)">${rects}</g></g>
</svg>`
}

const ZIELE = [
  ['public/icon-192.png', 192, true, 0.72],
  ['public/icon-512.png', 512, true, 0.72],
  // Maskierbar: Marke innerhalb der sicheren Zone (Kreis mit 80 % Durchmesser).
  ['public/icon-maskable-512.png', 512, false, 0.58],
  ['public/apple-touch-icon.png', 180, false, 0.72],
  ['landing/public/apple-touch-icon.png', 180, false, 0.72],
]

// Abweichender Browser (z. B. vorinstalliertes Chromium): CHROMIUM_PATH=…
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [datei, px, gerundet, mass] of ZIELE) {
  await page.setViewportSize({ width: px, height: px })
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(px, gerundet, mass)}</body></html>`)
  await page.locator('svg').screenshot({ path: datei, omitBackground: gerundet })
  console.log(datei, px)
}
await browser.close()
