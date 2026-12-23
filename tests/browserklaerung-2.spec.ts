import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { openDemo } from './helpers'
import { FakeServer, device, filledStore, syncState } from './syncServer'

/** Zweite Klärung: Messungen zu den Fällen, die nur in einem der beiden Browser rot sind. */

test('Abgleich über drei Seitenaufrufe: kommt jede Anfrage beim gefälschten Server an?', async ({ browser }) => {
  test.setTimeout(120_000)
  const wer = `[${test.info().project.name}${process.env.KYDON_OHNE_SW === '1' ? ', ohne Service Worker' : ''}]`
  const server = new FakeServer()
  const { page } = await device(browser, server, filledStore())
  let gestellt = 0
  let gescheitert: string[] = []
  page.on('request', (r) => { if (r.url().includes('.supabase.co/')) gestellt++ })
  page.on('requestfailed', (r) => { if (r.url().includes('.supabase.co/')) gescheitert.push(`${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText}`) })
  const zeiten: (string | null)[] = []
  for (let i = 1; i <= 3; i++) {
    gestellt = 0
    gescheitert = []
    const vorher = server.calls.length
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(12_000)
    const stand = await page.evaluate(async () => ({
      gesteuert: navigator.serviceWorker?.controller != null,
      online: navigator.onLine,
      sperren: await navigator.locks?.query().then((q) => ({ gehalten: q.held?.length, wartend: q.pending?.length })),
    }))
    const { lastSyncedAt } = await syncState(page)
    zeiten.push(lastSyncedAt)
    console.log(`${wer} Aufruf ${i}: ${JSON.stringify(stand)}; gestellt ${gestellt}, beim Server ${server.calls.length - vorher}, abgeglichen ${lastSyncedAt}; gescheitert ${JSON.stringify(gescheitert.slice(0, 4))}`)
  }
  expect(new Set(zeiten).size, 'jeder Aufruf gleicht neu ab').toBe(3)
  expect(zeiten).not.toContain(null)
})

/** Echte Videodatei mit Dauer, wie sie ein Telefon liefert — im Gegensatz zur Aufnahme aus dem Browser. */
function videodatei(): string {
  const ziel = path.join(mkdtempSync(path.join(tmpdir(), 'kydon-')), 'sprung.webm')
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=180x320:rate=30', '-t', '2', '-c:v', 'libvpx', '-b:v', '500k', ziel])
  return readFileSync(ziel).toString('base64')
}

for (const quelle of ['Datei mit Dauer', 'Aufnahme im Browser'] as const)
  test(`Sprungvideo, ${quelle}: was der Browser damit macht und ob die Auswertung fertig wird`, async ({ page }) => {
    test.setTimeout(180_000)
    const wer = `[${test.info().project.name}] ${quelle}`
    await openDemo(page)
    await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => r.abort())
    await page.goto('/plan/sprung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    const ablauf = await page.evaluate(async (b64) => {
      let blob: Blob
      if (b64) blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'video/webm' })
      else {
        const c = Object.assign(document.createElement('canvas'), { width: 180, height: 320 })
        const ctx = c.getContext('2d')!
        const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp8' })
        const teile: Blob[] = []
        rec.ondataavailable = (e) => teile.push(e.data)
        const fertig = new Promise((ok) => (rec.onstop = ok))
        rec.start()
        const start = performance.now()
        await new Promise<void>((ok) => {
          const bild = () => {
            const t = (performance.now() - start) / 1000
            ctx.fillStyle = `rgb(${Math.round(t * 80)},200,200)`
            ctx.fillRect(0, 0, 180, 320)
            if (t < 2) requestAnimationFrame(bild)
            else ok()
          }
          bild()
        })
        rec.stop()
        await fertig
        blob = new Blob(teile, { type: 'video/webm' })
      }
      // Dieselben Schritte wie lib/videoFrames.ts, aber mit Protokoll.
      const v = document.createElement('video')
      v.muted = true
      v.preload = 'auto'
      const log: string[] = [`${blob.size} Bytes`]
      for (const art of ['loadeddata', 'durationchange', 'seeked', 'ended', 'error', 'stalled'])
        v.addEventListener(art, () => log.push(`${art}(Dauer ${v.duration}, Stelle ${v.currentTime.toFixed(3)}, bereit ${v.readyState}${v.error ? `, Fehler ${v.error.code} ${v.error.message}` : ''})`))
      const warte = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
      v.src = URL.createObjectURL(blob)
      await warte(2000)
      if (!Number.isFinite(v.duration)) {
        v.currentTime = 1e101
        await warte(2000)
        v.currentTime = 0
        await warte(2000)
      }
      log.push(`Bild-Rückruf ${'requestVideoFrameCallback' in v}`)
      if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback((_n, m) => log.push(`erstes Bild bei ${m.mediaTime}`))
      await v.play().then(() => log.push('spielt'), (e) => log.push(`play: ${e}`))
      await warte(1000)
      v.pause()
      const eingabe = document.querySelector('[data-testid="jump-choose-input"]') as HTMLInputElement
      const dt = new DataTransfer()
      dt.items.add(new File([blob], 'sprung.webm', { type: 'video/webm' }))
      eingabe.files = dt.files
      eingabe.dispatchEvent(new Event('change', { bubbles: true }))
      return log
    }, quelle === 'Datei mit Dauer' ? videodatei() : '')
    console.log(`${wer}: ${ablauf.join(' | ')}`)
    await page.getByTestId('jump-analyze').click({ timeout: 30_000 })
    const ende = page.getByTestId('jump-done').or(page.getByTestId('jump-error'))
    await expect(ende).toBeVisible({ timeout: 90_000 })
    console.log(`${wer}: Ergebnis ${await ende.getAttribute('data-testid')} ${(await page.getByTestId('jump-error').count()) ? await page.getByTestId('jump-error').innerText() : ''}`)
    await expect(page.getByTestId('jump-done')).toBeVisible()
  })
