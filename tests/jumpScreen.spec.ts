import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'
import { JUMP_ANALYSIS_VERSION } from '../src/domain/jump'

/**
 * Sprung per Kamera (R12.12): der Bildschirm im Vorschaubau. Ohne
 * Posenmodell (Abruf gesperrt) bleibt die Handmarkierung — so prüft der Fall
 * den ganzen Weg im Browser ohne Modell: Video lesen mit echten
 * Bildzeitstempeln, Zeitbasis, Bild-für-Bild-Korrektur, zurückgehaltene Werte,
 * Prüfprotokoll ohne Körperpunkte, ohne Tipp nichts gespeichert; auf Tipp die
 * Zusammenfassung (R12.12b: zurückgehaltene Werte leer mit Grund, nie 0),
 * nach dem Neuladen in der Liste, löschbar.
 *
 * Bau: `scripts/pruefbau.sh <dist>` (VITE_TRAINING_PLAN=preview); ohne
 * Vorschau ist der Bereich gesperrt (Leerzustand) und der Einstieg fehlt.
 */

/** Sprungeinträge des aktiven Athleten im Gerätespeicher. */
const storedJumps = (page: Page) =>
  page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const active = data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId)
    return (active.motionEntries ?? []).filter((e: { kind: string }) => e.kind === 'jump')
  })

test.describe('Sprung per Kamera: Bildschirm', () => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Bereich nur im Vorschaubau sichtbar (VITE_TRAINING_PLAN=preview)')

  test('Einstieg im Plan, «nicht validiert», Aufnahmehinweise, Test- und Faktorwahl; kein Modell beim Öffnen; unlesbares Video → Hinweis', async ({ page }) => {
    const models: string[] = []
    page.on('request', (r) => {
      if (/\/models\/|\/mediapipe\//.test(r.url())) models.push(r.url())
    })
    await openDemo(page)
    await page.goto('/plan')
    await page.getByTestId('hub-to-jump').click()
    await expect(page).toHaveURL(/\/plan\/sprung$/)
    await expect(page.getByTestId('jump-unvalidated')).toContainText('nicht validiert')
    await expect(page.getByTestId('jump-setup')).toContainText('Zeitlupe')
    await expect(page.getByTestId('jump-privacy')).toContainText('bleibt auf deinem Gerät')
    // Testwahl: Drop Jump fragt die Boxhöhe ab
    await expect(page.getByLabel('Boxhöhe')).toHaveCount(0)
    await page.getByRole('radio', { name: 'Drop Jump' }).click()
    await expect(page.getByTestId('jump-test-hint')).toContainText('Box')
    await expect(page.getByLabel('Boxhöhe')).toBeVisible()
    await page.getByRole('radio', { name: '×8' }).click()
    await expect(page.getByRole('radio', { name: '×8' })).toHaveAttribute('aria-checked', 'true')
    expect(models).toEqual([])
    // Telefonbreite: kein waagrechtes Scrollen
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    const before = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    await page.getByTestId('jump-choose-input').setInputFiles({ name: 'kein-video.mp4', mimeType: 'video/mp4', buffer: Buffer.from('kein Video') })
    await expect(page.getByTestId('jump-error')).toBeVisible({ timeout: 20_000 })
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(before)
  })

  test('ganzer Weg ohne Modell: Video → Zeitbasis zu grob → Handmarkierung Bild für Bild → Werte zurückgehalten → Protokoll ohne Körperpunkte → Speichern, Neuladen, Liste, Löschen', async ({ page }) => {
    test.setTimeout(150_000)
    // Posenmodell nicht erreichbar: die App muss auf Handmarkierung ausweichen.
    await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => r.abort())
    await openDemo(page)
    await page.goto('/plan/sprung')
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    const before = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    // Ein Klotz «springt»: Echtzeitaufnahme vom Canvas (MediaRecorder), also deutlich unter 100 Bildern je Sekunde.
    await page.evaluate(async () => {
      const W = 360, H = 640
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const ctx = c.getContext('2d')!
      const total = 2.4
      const draw = (t: number) => {
        ctx.fillStyle = 'rgb(200,200,200)'
        ctx.fillRect(0, 0, W, H)
        const air = t > 1 && t < 1.5 ? (t - 1) * (1.5 - t) * 4 * 120 : 0
        ctx.fillStyle = 'rgb(40,40,40)'
        ctx.fillRect(150, 400 - air, 60, 200)
      }
      draw(0)
      const stream = c.captureStream(60)
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 4_000_000 })
      const parts: Blob[] = []
      rec.ondataavailable = (e) => parts.push(e.data)
      const stopped = new Promise((res) => (rec.onstop = res))
      rec.start()
      const start = performance.now()
      await new Promise<void>((done) => {
        const tick = () => {
          const t = (performance.now() - start) / 1000
          draw(t)
          if (t < total) requestAnimationFrame(tick)
          else done()
        }
        requestAnimationFrame(tick)
      })
      rec.stop()
      await stopped
      const file = new File(parts, 'sprung.webm', { type: 'video/webm' })
      const input = document.querySelector('[data-testid="jump-choose-input"]') as HTMLInputElement
      const dt = new DataTransfer()
      dt.items.add(file)
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await expect(page.getByTestId('jump-analyze')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('jump-analyze').click()
    await expect(page.getByTestId('jump-done')).toBeVisible({ timeout: 120_000 })
    await expect(page.getByTestId('jump-model-failed')).toBeVisible()
    await expect(page.getByTestId('jump-signals-issue')).toHaveAttribute('data-issue', 'no_person')

    // Handmarkierung
    await page.getByTestId('jump-manual').click()
    await expect(page.getByTestId('jump-editor')).toBeVisible()
    await expect(page.getByTestId('jump-timing-issue')).toHaveAttribute('data-issue', 'fps')
    const info = page.getByTestId('jump-frame-info')
    const frameOf = async () => Number((await info.innerText()).match(/(\d+)/)![1])
    const start = await frameOf()
    await page.getByTestId('jump-next').click()
    await expect.poll(frameOf).toBe(start + 1)
    await page.getByTestId('jump-prev10').click()
    await expect.poll(frameOf).toBe(start - 9)
    await page.getByTestId('jump-set').click()
    await expect(page.getByTestId('jump-event-0')).toHaveAttribute('data-source', 'manual')
    await expect(page.getByTestId('jump-event-state')).toContainText(`${start - 9}`)
    // Absprung hinter die Landung: abgelehnt
    await page.getByTestId('jump-event-1').click()
    await page.getByTestId('jump-event-0').click()
    for (let k = 0; k < 8; k++) await page.getByTestId('jump-next10').click()
    await page.getByTestId('jump-set').click()
    await expect(page.getByTestId('jump-order-error')).toBeVisible()

    // Zu grobe Zeitbasis: keine Flugzeit, keine Höhe — mit Grund
    await expect(page.getByTestId('jump-flight')).toHaveAttribute('data-omitted', 'timing')
    await expect(page.getByTestId('jump-height')).toHaveAttribute('data-omitted', 'timing')
    await expect(page.getByTestId('jump-warnings')).toContainText('Zeitbasis')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    // Prüfprotokoll: nur auf Wunsch, ohne Körperpunkte und ohne Video
    await page.getByLabel('Flugzeit vom Gerät').fill('480')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('jump-protocol').click()])
    expect(download.suggestedFilename()).toMatch(/^kydon-sprung-cmj-.*\.json$/)
    const json = readFileSync((await download.path())!, 'utf-8')
    const protocol = JSON.parse(json)
    expect(protocol.kind).toBe('kydon-jump-protocol')
    expect(protocol.unvalidated).toBe(true)
    expect(protocol.timing.issue).toBe('fps')
    expect(protocol.events.map((e: { source: string }) => e.source)).toEqual(['manual', 'manual'])
    expect(protocol.reference.flightMs).toBe(480)
    expect(json).not.toMatch(/"x":|"y":|"v":/)

    // Nichts gespeichert
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(before)

    // Speichern nur auf Tipp (R12.12b): zurückgehaltene Werte leer (null, nie 0), mit Grund und Zustand der Zeitbasis.
    await expect(page.getByTestId('jump-unvalidated')).toBeVisible()
    await expect(page.getByTestId('jump-save-block')).toContainText('nie als Zahl')
    await page.getByTestId('jump-save').click()
    await expect(page.getByTestId('jump-save')).toBeDisabled()
    const jumps = await storedJumps(page)
    expect(jumps).toHaveLength(1)
    expect(jumps[0]).toMatchObject({ kind: 'jump', unvalidated: true, analysisVersion: JUMP_ANALYSIS_VERSION, jump: { test: 'cmj', manual: true, slowFactor: 1, timebase: 'unchecked', dropHeightCm: null, distanceCm: null } })
    expect(jumps[0].jump.reps).toEqual([{ flightMs: null, heightCm: null, contactMs: null, rsi: null }])
    expect(jumps[0].jump.realFps).toBeGreaterThan(0)
    expect(jumps[0].jump.realFps).toBeLessThan(100)
    expect(jumps[0].jump.warnings).toEqual(expect.arrayContaining(['timing_fps', 'timebase_unchecked']))
    expect(JSON.stringify(jumps[0])).not.toMatch(/"x":|"y":|"v":|"frames"|"events"/)
    // Darunter die Liste: Datum, «nicht validiert», Grund statt einer Zahl
    const list = page.getByTestId('motion-list-jump')
    await expect(list.getByTestId('motion-entry')).toHaveCount(1)
    await expect(list.getByTestId('motion-entry-unvalidated')).toHaveText('nicht validiert')
    await expect(list).toContainText('nicht ausgegeben – Zeitbasis zu grob')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    // Neu laden: der Eintrag bleibt und steht unter der Aufnahme
    await page.reload()
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    await expect(page.getByTestId('jump-unvalidated')).toBeVisible()
    await expect(list.getByTestId('motion-entry')).toHaveCount(1)
    await expect(list).toContainText('Countermovement Jump')
    await expect(list).toContainText('Sprünge: 1')
    await expect(list).toContainText('nicht ausgegeben – Zeitbasis zu grob')
    await expect(list).toContainText('nicht validiert')
    await expect(list).not.toContainText(/besser|schlechter/)

    // Löschen
    await list.getByTestId('motion-entry-delete').click()
    await expect(list).toHaveCount(0)
    expect(await storedJumps(page)).toEqual([])
  })

  test('Bildkorrektur: schnelles Tippen auf «weiter», während ein Bild noch gesucht wird — am Ende passen Bild, Nummer und Marke zusammen (R12.16 V2)', async ({ page }) => {
    test.setTimeout(150_000)
    // Suchen langsam machen (wie auf einem Telefon mit großem Video): «seeked» kommt 300 ms später.
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>
      const add = EventTarget.prototype.addEventListener
      EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, fn: EventListenerOrEventListenerObject | null, o?: boolean | AddEventListenerOptions) {
        if (w.__langsamSuchen && type === 'seeked' && this instanceof HTMLVideoElement && typeof fn === 'function') {
          const late = (e: Event) => void setTimeout(() => fn.call(this, e), 300)
          return add.call(this, type, late, o)
        }
        return add.call(this, type, fn, o)
      }
    })
    await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => r.abort())
    await openDemo(page)
    await page.goto('/plan/sprung')
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    // Jedes Bild anders: Grauwert und Balken wandern mit der Zeit.
    await page.evaluate(async () => {
      const W = 360, H = 640
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const ctx = c.getContext('2d')!
      const draw = (t: number) => {
        const v = Math.floor(t * 90) % 200
        ctx.fillStyle = `rgb(${v},${v},${v})`
        ctx.fillRect(0, 0, W, H)
        ctx.fillStyle = 'rgb(240,60,60)'
        ctx.fillRect(Math.floor((t * 400) % (W - 40)), 100, 40, 400)
      }
      draw(0)
      const rec = new MediaRecorder(c.captureStream(60), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 4_000_000 })
      const parts: Blob[] = []
      rec.ondataavailable = (e) => parts.push(e.data)
      const stopped = new Promise((res) => (rec.onstop = res))
      rec.start()
      const start = performance.now()
      await new Promise<void>((done) => {
        const tick = () => {
          const t = (performance.now() - start) / 1000
          draw(t)
          if (t < 2.4) requestAnimationFrame(tick)
          else done()
        }
        requestAnimationFrame(tick)
      })
      rec.stop()
      await stopped
      const input = document.querySelector('[data-testid="jump-choose-input"]') as HTMLInputElement
      const dt = new DataTransfer()
      dt.items.add(new File(parts, 'sprung.webm', { type: 'video/webm' }))
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await expect(page.getByTestId('jump-analyze')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('jump-analyze').click()
    await expect(page.getByTestId('jump-done')).toBeVisible({ timeout: 120_000 })
    await page.getByTestId('jump-manual').click()
    await expect(page.getByTestId('jump-editor')).toBeVisible()

    const info = page.getByTestId('jump-frame-info')
    const frameOf = async () => Number((await info.innerText()).match(/(\d+)/)![1])
    // Prüfsumme der Bildfläche (was der Mensch sieht).
    const shown = () =>
      page.evaluate(() => {
        const c = document.querySelector('[data-testid="jump-editor-frame"] canvas') as HTMLCanvasElement
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let h = 0
        for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + 3 * d[i + 1] + 7 * d[i + 2]) % 1_000_000_007
        return h
      })
    await page.waitForTimeout(1500)
    const start = await frameOf()
    const startImage = await shown()
    await page.evaluate(() => ((window as unknown as Record<string, unknown>).__langsamSuchen = true))

    // Sechsmal schnell «weiter» — jedes Suchen dauert länger als der Abstand der Tipps. Getippt wird
    // in der Seite selbst im 50-ms-Takt: Klicks des Prüflaufs kommen unter Last oft langsamer als das
    // Suchen, dann gäbe es kein Rennen und der Prüffall bewiese nichts.
    await page.evaluate(async () => {
      const next = document.querySelector('[data-testid="jump-next"]') as HTMLButtonElement
      for (let k = 0; k < 6; k++) {
        next.click()
        await new Promise((r) => setTimeout(r, 50))
      }
    })
    await expect.poll(frameOf).toBe(start + 6)
    // Ruhe: alles Suchen ist erledigt.
    await page.waitForTimeout(3000)
    const fastImage = await shown()

    // Dasselbe Bild langsam angesteuert (zurück, warten, weiter, warten) als Bezug.
    await page.getByTestId('jump-prev').click()
    await page.waitForTimeout(1500)
    await page.getByTestId('jump-next').click()
    await page.waitForTimeout(1500)
    expect(await frameOf()).toBe(start + 6)
    const slowImage = await shown()
    expect(slowImage).not.toBe(startImage)
    // Vorher blieb das Bild auf dem ersten stehen, während die Nummer schon 6 weiter war.
    expect(fastImage).toBe(slowImage)
    await expect(page.getByTestId('jump-editor-frame')).toHaveAttribute('data-shown', String(start + 5))

    // Schnell tippen und sofort «Hier setzen»: gesetzt wird erst, wenn das verlangte Bild da ist —
    // und dann genau dieses.
    await page.getByTestId('jump-next').click()
    await page.getByTestId('jump-next').click()
    await page.getByTestId('jump-set').click()
    await expect(page.getByTestId('jump-event-0')).toHaveAttribute('data-source', 'manual')
    await expect(page.getByTestId('jump-event-state')).toContainText(`${start + 8}`)
    await expect(page.getByTestId('jump-editor-frame')).toHaveAttribute('data-shown', String(start + 7))
  })
})
