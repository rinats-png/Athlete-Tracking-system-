import { chromium, expect, test } from '@playwright/test'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { openDemo } from './helpers'

/**
 * R12.17/R12.5 mit einer PERSON vor der künstlichen Kamera: Chromium liest
 * die Kamera aus einer MJPEG-Datei (`--use-file-for-fake-video-capture`).
 * Die Datei entsteht im Prüflauf aus dem Läuferbild der Landingpage (ganzer
 * Körper im Bild) mit Bildrauschen je Bild — nichts davon liegt im Repo.
 *
 * Damit läuft die ganze Kette wie am Telefon, nur mit einer stillstehenden
 * Person: Leistungstest mit Erkennung (nicht «keine Person»), Ruhemessung mit
 * Rauschen in Video- und Einzelbildmodus (Glättungsverhältnis bestimmbar),
 * Aufnahme-Hinweis, Rohdaten v2 mit z, Sichtbarkeit und Weltpunkten im Export.
 *
 * Grenzen: Das Bildrauschen ist künstlich (gleichverteilt, je Kanal); die
 * Person bewegt sich nicht. Die Zahlen gehören zu diesem Prüfbild, nicht zu
 * einem Telefon — sie stehen im Anhang `person-kamera.json`.
 */

const SOURCE = 'landing/public/sport/laeufer-hell.webp'
/** Bilder je Schleife der Kameradatei (1 s bei 30 B/s) und Rauschamplitude (± Graustufen je Kanal). */
const FRAMES = 30
const NOISE = 6

test('Prüfmodus mit Person: Leistungstest erkennt, Ruhemessung misst Rauschen und Glättung, Rohdaten mit Tiefe und Welt', async ({ page, baseURL }, testInfo) => {
  test.setTimeout(8 * 60_000)

  // 1. Kameradatei erzeugen: der Browser kodiert JPEG, Node hängt die Bilder aneinander (MJPEG).
  const photo = readFileSync(resolve(SOURCE))
  await page.route('**/__probe*', (route) => {
    const u = new URL(route.request().url())
    if (u.pathname === '/__probe.html') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>Probe</title>' })
    return route.fulfill({ contentType: 'image/webp', body: photo })
  })
  await page.goto('/__probe.html')
  const jpegs = await page.evaluate(
    async ({ frames, noise }) => {
      const img = new Image()
      img.src = '/__probe_person.webp'
      await img.decode()
      const W = 640
      const H = 480
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const g = c.getContext('2d', { willReadFrequently: true })!
      g.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1)
      const [r0, g0, b0] = g.getImageData(0, 0, 1, 1).data
      g.fillStyle = `rgb(${r0}, ${g0}, ${b0})`
      g.fillRect(0, 0, W, H)
      const sh = H * 0.96
      const sw = (img.naturalWidth * sh) / img.naturalHeight
      g.drawImage(img, (W - sw) / 2, H * 0.02, sw, sh)
      const clean = g.getImageData(0, 0, W, H)
      // Gleicher Zufall in jedem Lauf (lineare Kongruenz), damit die Zahlen vergleichbar bleiben.
      let seed = 12345
      const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1
      const out: string[] = []
      for (let f = 0; f < frames; f++) {
        const d = new ImageData(new Uint8ClampedArray(clean.data), W, H)
        for (let i = 0; i < d.data.length; i += 4) {
          d.data[i] += rnd() * noise
          d.data[i + 1] += rnd() * noise
          d.data[i + 2] += rnd() * noise
        }
        g.putImageData(d, 0, 0)
        out.push(c.toDataURL('image/jpeg', 0.92).split(',')[1])
      }
      return out
    },
    { frames: FRAMES, noise: NOISE },
  )
  // Pfad nur aus ASCII-Zeichen: Chromium öffnet die Kameradatei sonst nicht («Could not start video source»).
  const file = join(tmpdir(), `kydon-fake-camera-${process.pid}-${testInfo.workerIndex}.mjpeg`)
  writeFileSync(file, Buffer.concat(jpegs.map((b) => Buffer.from(b, 'base64'))))

  // 2. Eigener Browser mit dieser Datei als Kamera (die Startoptionen gelten je Browser).
  const preinstalled = '/opt/pw-browsers/chromium'
  const browser = await chromium.launch({
    ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${file}`],
  })
  try {
    const context = await browser.newContext({ baseURL, locale: 'de-DE', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, permissions: ['camera'], acceptDownloads: true })
    const p = await context.newPage()
    const foreign: string[] = []
    p.on('request', (r) => {
      const u = new URL(r.url())
      if (!['127.0.0.1', 'localhost'].includes(u.hostname) && !u.hostname.includes('fonts.g') && !u.hostname.endsWith('.supabase.co')) foreign.push(r.url())
    })
    await openDemo(p)
    await p.goto('/profil/pruefmodus', { waitUntil: 'domcontentloaded' })

    // Leistungstest: mit Person gibt es Bilder mit Erkennung und eine Wahl aus Messwerten.
    await p.getByTestId('devicecheck-bench-run').click()
    const bench = p.getByTestId('devicecheck-bench-result')
    await expect(bench.or(p.getByTestId('devicecheck-bench-failed'))).toBeVisible({ timeout: 300_000 })
    await expect(p.getByTestId('devicecheck-bench-failed')).toHaveCount(0)
    await expect(bench).not.toContainText('Keine Person im Bild')
    const benchText = (await bench.innerText()).replace(/\s+/g, ' ')
    await p.getByTestId('devicecheck-bench-apply').click()
    const tuning = JSON.parse((await p.evaluate(() => localStorage.getItem('kydon.camera.v1')))!).tuning

    // Ruhemessung: Rauschen in beiden Modi, Verhältnis bestimmbar.
    await p.getByTestId('devicecheck-still-run').click()
    await expect(p.getByTestId('devicecheck-still-result')).toBeVisible({ timeout: 120_000 })
    await expect(p.getByTestId('devicecheck-still-noise')).not.toContainText('–')
    await expect(p.getByTestId('devicecheck-still-smoothing')).not.toContainText('nicht bestimmbar')

    // Zähler im Prüfmodus: Aufnahme-Hinweis bewertet die Person (nicht mehr «…»), Messanzeige läuft.
    await p.getByTestId('devicecheck-start').click()
    await p.getByTestId('camera-search').fill('Hampel')
    await p.getByTestId('camera-ex-CAM_jumping_jack').click()
    await p.getByTestId('devicecheck-go').click()
    await expect(p.getByTestId('camera-setup')).toBeVisible({ timeout: 60_000 })
    await expect(p.getByTestId('camera-stats')).toContainText('ms')
    await expect(p.getByTestId('camera-quality')).not.toContainText('…', { timeout: 30_000 })
    // Vorlage des Läufers ist Haltung, kein schiefes Telefon (Fund dieses Prüflaufs, s. rollDeg).
    await expect(p.getByTestId('camera-quality')).not.toContainText('schief')
    const qualityText = (await p.getByTestId('camera-quality').innerText()).replace(/\s+/g, ' ')
    await p.waitForTimeout(3000)
    await p.getByRole('button', { name: 'Kamera schließen' }).click()

    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByTestId('devicecheck-export-json').click()])
    const json = JSON.parse(readFileSync((await dl.path())!, 'utf-8'))
    const still = json.stills[0]
    expect(still.summary.poseShare).toBeGreaterThan(0.9)
    expect(still.summary.videoNoise).toBeGreaterThan(0)
    expect(still.summary.imageNoise).toBeGreaterThan(0)
    expect(still.summary.smoothingRatio).toBeGreaterThan(0)
    expect(still.video.usageLog).toBe('off')

    // Rohdaten v2: je Bild 33 × (x, y, z, Sichtbarkeit, Präsenz) und 33 × (x, y, z in mm, Sichtbarkeit).
    const raw = still.raw
    expect(raw.version).toBe(2)
    type RawFrame = { t: number; aspect: number | null; image: (number | null)[] | null; world: (number | null)[] | null }
    const frame = (raw.frames as RawFrame[]).find((f) => f.image && f.world)!
    expect(frame).toBeTruthy()
    expect(frame.aspect).toBeCloseTo(640 / 480, 3)
    const image = frame.image!
    const world = frame.world!
    expect(image.length).toBe(33 * raw.imageStride)
    expect(world.length).toBe(33 * raw.worldStride)
    // Relative Tiefe z ist geliefert (nicht durchweg 0), Sichtbarkeit je Punkt.
    expect(image.filter((v, i) => i % raw.imageStride === 2 && v !== 0 && v != null).length).toBeGreaterThan(20)
    expect(image.filter((v, i) => i % raw.imageStride === 3 && (v as number) > 0).length).toBeGreaterThan(20)
    // Hüften liegen in der Welt nahe am Ursprung (Hüftmitte), Kopf darüber (y nach unten negativ).
    expect(Math.abs(world[23 * raw.worldStride + 1] as number)).toBeLessThan(150)
    expect(world[0 * raw.worldStride + 1] as number).toBeLessThan(-300)

    const run = json.runs.at(-1)
    expect(run.telemetry.quality.samples).toBeGreaterThan(0)
    expect(run.telemetry.poseShare).toBeGreaterThan(0.5)

    await testInfo.attach('person-kamera.json', {
      body: JSON.stringify({ noise: NOISE, bench: benchText, tuning, quality: qualityText, still: still.summary && { ...still.summary, points: undefined }, telemetry: { ...run.telemetry, reps: undefined, errors: undefined } }, null, 2),
      contentType: 'application/json',
    })
    console.log(`Leistungstest: ${benchText}\nAufnahme: ${qualityText}\nRuhe: Video ${still.summary.videoNoise} · Einzelbild ${still.summary.imageNoise} · Verhältnis ${still.summary.smoothingRatio}`)
    expect(foreign).toEqual([])
  } finally {
    await browser.close()
    rmSync(file, { force: true })
  }
})
