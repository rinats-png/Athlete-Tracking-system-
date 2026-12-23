const { chromium } = require('playwright'); const { spawn } = require('child_process')
const S = process.argv[2], repo = process.cwd()
;(async () => {
  const staende = ['8fa8dd39', '025db4a0', 'b3ce3e2c'], port = { '8fa8dd39': 4501, '025db4a0': 4502, 'b3ce3e2c': 4503 }
  const server = staende.map((r) => spawn('npx', ['vite', 'preview', '--outDir', `${S}/b-${r}`, '--port', String(port[r]), '--strictPort', '--host', '127.0.0.1'], { cwd: repo, detached: true, stdio: 'ignore' }))
  await new Promise((r) => setTimeout(r, 4000))
  const browser = await chromium.launch(), werte = {}
  for (let i = 0; i < 21; i++) for (const r of (i % 2 ? staende : [...staende].reverse())) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.goto(`http://127.0.0.1:${port[r]}/`, { waitUntil: 'load' }); await page.locator('h1, form, button').first().waitFor()
    const m = await page.evaluate(() => ({ fertig: performance.now(), dcl: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd }))
    if (i) (werte[r] ??= []).push(m)
    await ctx.close()
  }
  const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]
  for (const r of staende) console.log(r, 'DOMContentLoaded', Math.round(med(werte[r].map((w) => w.dcl))), 'ms; erstes Element', Math.round(med(werte[r].map((w) => w.fertig))), 'ms; Spanne DCL', Math.round(Math.min(...werte[r].map((w) => w.dcl))), '-', Math.round(Math.max(...werte[r].map((w) => w.dcl))))
  await browser.close(); server.forEach((s) => process.kill(-s.pid))
})()
