import { expect, test, type Browser, type Page } from '@playwright/test'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { NOBODY, aimedStore, departed, shownStore, splitGone } from '../src/domain/goneAthletes'
import { AT, FakeServer, TRAINER, USER, blankStore, device, syncRun, syncState } from './syncServer'

/**
 * Für wen eine Eingabe gemeint ist, entscheidet, wer sie macht — nie ein
 * Abgleich. Bea wird anderswo gelöscht, während hier ihre Eingabe offen ist:
 * der Wert darf bei niemand anderem landen und nicht verschwinden.
 *
 * Gegen den gefälschten Server aus `syncServer.ts`: belegt die Entscheidungen
 * der App, nicht das Verhalten der echten Datenbank.
 */

test.beforeEach(() => { test.setTimeout(120_000) })

const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}

/** Ein Trainer mit Ada und Bea, Bea ist gewählt. */
function coach(change: (d: StoredData) => void = () => undefined): StoredData {
  const store: StoredData = { ...emptyData(), role: 'coach', athletes: [person('ada', 'Ada'), person('bea', 'Bea')], activeAthleteId: 'bea' }
  change(store)
  const parsed = parseStoredData(JSON.parse(JSON.stringify(store)))
  expect(parsed.report.rejected).toEqual([])
  return parsed.data!
}

const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const named = async (page: Page, id: string) => (await storeOf(page)).athletes.find((a) => a.id === id)!

const copies = (page: Page): Promise<{ kind?: string; data: StoredData }[]> =>
  page.evaluate(async () => {
    const list = JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string; kind?: string }[]
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kydon')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    const out = []
    for (const c of list) {
      const data = await new Promise((resolve) => {
        const get = db.transaction('snapshots').objectStore('snapshots').get(`unsent:${c.at}`)
        get.onsuccess = () => resolve(get.result)
      })
      out.push({ kind: c.kind, data })
    }
    db.close()
    return out as { kind?: string; data: never }[]
  })

/** Was für Bea daliegt; Ada steht nie darin. */
async function keptFor(page: Page, id = 'bea'): Promise<StoredAthlete> {
  await expect.poll(async () => (await copies(page)).length, { message: 'die Eingabe liegt als Sicherung da', timeout: 15_000 }).toBeGreaterThan(0)
  const list = await copies(page)
  expect(list.map((c) => c.kind)).toEqual(['gone'])
  expect(list[0].data.athletes.map((a) => a.id)).toEqual([id])
  return list[0].data.athletes[0]
}

/** Abgeglichen, dann der Bildschirm offen. */
async function opened(browser: Browser, path: string, store = coach()) {
  const server = new FakeServer()
  const { page, context } = await device(browser, server, store)
  await syncRun(page)
  expect(server.documents.map((d) => d.athlete_id).sort()).toEqual(store.athletes.map((a) => a.id).sort())
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  return { server, page, context }
}

/** Auf einem anderen Gerät gelöscht; der Abgleich holt es, ohne dass hier jemand etwas tut. */
async function goneElsewhere(page: Page, server: FakeServer, id = 'bea') {
  // Der Lauf beim Öffnen soll durch sein, sonst träfe er mitten hinein.
  await page.waitForTimeout(4_000)
  server.bury(id)
  const before = (await syncState(page)).lastSyncedAt
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await syncState(page)).lastSyncedAt !== before, { timeout: 20_000 }).toBe(true)
  await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id)).not.toContain(id)
}

const notice = (page: Page) => page.getByTestId('gone-person')
const refused = (page: Page) => expect.soft(page.getByTestId('gone-refused')).toHaveAttribute('data-kept', 'yes', { timeout: 15_000 })

test.describe('Bea ist gewählt und wird auf einem anderen Gerät gelöscht', () => {
  test('Testeingabe: der Wert landet nicht bei Ada, der Hinweis steht da, danach geht es für Ada weiter', async ({ browser }) => {
    const { server, page } = await opened(browser, '/tests/cooper_12min')
    await page.getByLabel(/^Distanz/).fill('3210')
    await goneElsewhere(page, server)
    // Schon vor dem Speichern, und die Eingabe steht noch da.
    await expect.soft(notice(page)).toContainText('Bea')
    await expect.soft(page.getByLabel(/^Distanz/)).toHaveValue('3210')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).results.map((r) => r.score), 'Ada').toEqual([])
    await refused(page)
    await expect.soft(page.getByLabel(/^Distanz/), 'der Bildschirm bleibt').toHaveValue('3210')
    expect((await keptFor(page)).results.map((r) => r.score)).toEqual([3210])
    expect(JSON.stringify([server.documents, server.series])).not.toContain('3210')

    await page.getByTestId('gone-next').click()
    await expect(notice(page)).toHaveCount(0)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('2900')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect.poll(async () => (await named(page, 'ada')).results.map((r) => r.score)).toEqual([2900])
    expect(await copies(page)).toHaveLength(1)
  })

  test('zweimal gespeichert ist ein Wert, und ein zweiter Wert kommt in dieselbe Sicherung', async ({ browser }) => {
    const { server, page } = await opened(browser, '/tests/cooper_12min')
    await page.getByLabel(/^Distanz/).fill('3210')
    await goneElsewhere(page, server)
    const save = page.getByRole('button', { name: 'Ergebnis speichern' })
    await save.click()
    await refused(page)
    await save.click()
    await page.waitForTimeout(1_000)
    await page.getByLabel(/^Distanz/).fill('3300')
    await save.click()
    await expect.poll(async () => (await keptFor(page)).results.map((r) => r.score).sort()).toEqual([3210, 3300])
    expect((await named(page, 'ada')).results).toEqual([])
  })

  test('Einheit: die laufende gehört Bea, auch nach dem Neuladen', async ({ browser }) => {
    const { server, page } = await opened(browser, '/plan/uhr')
    await page.getByTestId('clock-preset-tabata').click()
    await page.getByTestId('clock-start').click()
    await page.getByTestId('clock-skip').click()
    await goneElsewhere(page, server)
    // Nach dem Neuladen weiss die App von Bea nur noch die Kennung.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-rpe-8').click()
    await page.getByTestId('finish-save').click()
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).diary, 'Ada').toEqual([])
    await refused(page)
    expect((await keptFor(page)).diary.flatMap((d) => d.sessions.map((s) => s.rpe))).toEqual([8])
  })

  test('Einheit: Sätze am Gerät ebenso, und nichts geht mit dem Hinweis verloren', async ({ browser }) => {
    const { server, page } = await opened(browser, '/plan/frei/neu')
    await page.getByTestId('free-search').fill('Goblet')
    await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId('setlog-focus-reps').fill('10')
    await page.getByTestId('setlog-done-set').click()
    await goneElsewhere(page, server)
    await page.getByTestId('free-rpe-7').click()
    await page.getByTestId('free-save').click()
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).workouts, 'Ada').toEqual([])
    await refused(page)
    expect((await keptFor(page)).workouts[0].exercises[0].sets[0].reps).toBe(10)
    await expect.soft(page.getByTestId('free-player')).toBeVisible()
  })

  test('Tagebuch: der Eintrag landet nicht bei Ada', async ({ browser }) => {
    const { server, page } = await opened(browser, '/tagebuch')
    await expect(page.getByLabel(/^Gewicht|Körpergewicht/).first()).toBeVisible()
    await goneElsewhere(page, server)
    // Das Tagebuch speichert von selbst.
    await page.getByLabel(/^Gewicht|Körpergewicht/).first().fill('81')
    await page.keyboard.press('Tab')
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).diary, 'Ada').toEqual([])
    await refused(page)
    expect((await keptFor(page)).diary.map((d) => d.weightKg)).toEqual([81])
  })

  test('Körperwerte: Gewicht und Körperfett landen nicht bei Ada', async ({ browser }) => {
    const { server, page } = await opened(browser, '/profil')
    await page.getByLabel('Körpergewicht').first().fill('81')
    await goneElsewhere(page, server)
    await page.getByRole('button', { name: 'Gewicht speichern' }).click()
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).biometrics, 'Ada').toEqual([])
    await refused(page)
    expect((await keptFor(page)).biometrics.map((b) => b.bodyWeightKg)).toEqual([81])
  })

  test('Satzprotokoll: die eingetragene Einheit landet nicht bei Ada', async ({ browser }) => {
    const { server, page } = await opened(browser, '/training')
    await page.getByRole('button', { name: 'Neue Einheit' }).click()
    await page.getByLabel('Übung hinzufügen').fill('knie')
    await page.getByRole('option', { name: /Kniebeuge \(Langhantel\)/ }).click()
    await page.getByLabel('Satz 1: Gewicht').fill('100')
    await goneElsewhere(page, server)
    await expect.soft(page.getByLabel('Satz 1: Gewicht')).toHaveValue('100')
    await page.getByRole('button', { name: 'Einheit speichern' }).click()
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).workouts, 'Ada').toEqual([])
    await refused(page)
    expect((await keptFor(page)).workouts.map((w) => w.exercises[0].sets[0].weightKg)).toEqual([100])
  })

  test('Video: die Auswertung landet nicht bei Ada und gilt nicht als gespeichert', async ({ browser }) => {
    test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'Bereich nur im Vorschaubau sichtbar (VITE_TRAINING_PLAN=preview)')
    test.setTimeout(180_000)
    const { server, page } = await opened(browser, '/plan/sprung')
    // Nur zählen, nichts verändern: Welcher Fehler beendet das Lesen?
    page.on('console', (m) => { if (m.text().startsWith('[video]')) console.log(`${test.info().project.name} ${m.text()}`) })
    await page.addInitScript(() => {
      let nr = 0
      let bilder = 0
      const { play, requestVideoFrameCallback: melde } = HTMLVideoElement.prototype
      HTMLVideoElement.prototype.requestVideoFrameCallback = function (cb) {
        return melde.call(this, (a, b) => {
          bilder++
          if (bilder < 3) console.log(`[video] Bild ${bilder}: Zeit ${b.mediaTime}, gezeigt ${b.presentedFrames}, Stelle ${this.currentTime}, Dauer ${this.duration}, Ende ${this.ended}, bereit ${this.readyState}`)
          cb(a, b)
        })
      }
      HTMLMediaElement.prototype.play = function () {
        const n = ++nr
        const echt = play.call(this)
        echt.catch((e: DOMException) => console.log(`[video] play ${n} abgelehnt nach ${bilder} Bildern: ${e.name}: ${e.message}`))
        return echt
      }
      const { getImageData, drawImage } = CanvasRenderingContext2D.prototype
      CanvasRenderingContext2D.prototype.getImageData = function (...a: Parameters<typeof getImageData>) {
        try { return getImageData.apply(this, a) } catch (e) { console.log(`[video] getImageData: ${e}`); throw e }
      }
      CanvasRenderingContext2D.prototype.drawImage = function (...a: unknown[]) {
        try { return (drawImage as (...x: unknown[]) => void).apply(this, a) } catch (e) { console.log(`[video] drawImage: ${e}`); throw e }
      }
      const zeit = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime')!
      Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { ...zeit, set(v) { console.log(`[video] springt auf ${v} von ${zeit.get!.call(this)}, Dauer ${(this as HTMLMediaElement).duration}`); zeit.set!.call(this, v) } })
      const erzeuge = document.createElement.bind(document)
      document.createElement = ((n: string, o?: ElementCreationOptions) => {
        const el = erzeuge(n, o)
        if (n === 'video') for (const art of ['error', 'ended', 'seeked', 'durationchange', 'emptied'])
          el.addEventListener(art, () => console.log(`[video] Ereignis ${art}: Stelle ${(el as HTMLVideoElement).currentTime}, Dauer ${(el as HTMLVideoElement).duration}, Fehler ${(el as HTMLVideoElement).error?.message ?? '–'}`))
        return el
      }) as typeof document.createElement
      new MutationObserver(() => {
        const f = document.querySelector('[data-testid="jump-error"],[data-testid="jump-done"]') as HTMLElement | null
        if (f && !f.dataset.gemeldet) {
          f.dataset.gemeldet = '1'
          console.log(`[video] Ende ${f.dataset.testid} «${f.dataset.testid === 'jump-error' ? f.innerText : ''}», ${bilder} Bilder, ${nr} play, früh ${!!document.querySelector('[data-testid="jump-early"]')}`)
        }
      }).observe(document, { childList: true, subtree: true })
    })
    page.on('console', (m) => { if (!m.text().startsWith('[video]') && /error|warning/.test(m.type())) console.log(`[konsole ${m.type()}] ${m.text().slice(0, 400)}`) })
    page.context().on('response', (r) => { if (/\/(models|mediapipe)\//.test(r.url())) console.log(`[netz] ${r.status()} ${new URL(r.url()).pathname} SW ${r.fromServiceWorker()}`) })
    page.context().on('requestfailed', (r) => { if (/\/(models|mediapipe)\//.test(r.url())) console.log(`[netz] gescheitert ${new URL(r.url()).pathname}`) })
    await page.route(/\/models\/pose_landmarker_.*\.task$/, (r) => { console.log('[netz] Modell vom Prüffall gesperrt'); return r.abort() })
    await page.reload({ waitUntil: 'domcontentloaded' })
    console.log(`[seite] vom Service Worker gesteuert: ${await page.evaluate(() => !!navigator.serviceWorker?.controller)}`)
    await expect(page.getByTestId('jump-setup')).toBeVisible()
    await page.evaluate(async () => {
      const c = Object.assign(document.createElement('canvas'), { width: 180, height: 320 })
      const ctx = c.getContext('2d')!
      const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp8' })
      const parts: Blob[] = []
      rec.ondataavailable = (e) => parts.push(e.data)
      const stopped = new Promise((res) => (rec.onstop = res))
      rec.start()
      const start = performance.now()
      await new Promise<void>((done) => {
        const tick = () => {
          const t = (performance.now() - start) / 1000
          ctx.fillStyle = `rgb(${Math.round(t * 80)},200,200)`
          ctx.fillRect(0, 0, 180, 320)
          if (t < 2) requestAnimationFrame(tick)
          else done()
        }
        tick()
      })
      rec.stop()
      await stopped
      const input = document.querySelector('[data-testid="jump-choose-input"]') as HTMLInputElement
      const dt = new DataTransfer()
      dt.items.add(new File(parts, 'sprung.webm', { type: 'video/webm' }))
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await page.getByTestId('jump-analyze').click({ timeout: 30_000 })
    await expect(page.getByTestId('jump-done')).toBeVisible({ timeout: 90_000 })
    await page.getByTestId('jump-manual').click()
    await page.getByTestId('jump-set').click()
    await page.getByTestId('jump-event-1').click()
    await page.getByTestId('jump-next10').click()
    await page.getByTestId('jump-set').click()
    await expect(page.getByTestId('jump-save')).toBeVisible()
    await goneElsewhere(page, server)
    await page.getByTestId('jump-save').click()
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).motionEntries, 'Ada').toEqual([])
    await refused(page)
    await expect.soft(page.getByTestId('jump-save'), 'nicht als gespeichert angezeigt').toBeEnabled()
    expect((await keptFor(page)).motionEntries.map((e) => e.kind)).toEqual(['jump'])
  })

  test('in einem zweiten Fenster gelöscht: dasselbe', async ({ browser }) => {
    const { page, context } = await opened(browser, '/tests/cooper_12min')
    await page.getByLabel(/^Distanz/).fill('3210')
    const other = await context.newPage()
    await other.goto('/profil', { waitUntil: 'domcontentloaded' })
    await other.getByRole('button', { name: 'Athlet löschen' }).last().click()
    await other.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
    await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id)).toEqual(['ada'])
    await expect.soft(other.getByTestId('gone-person'), 'wer selbst löscht, braucht keinen Hinweis').toHaveCount(0)
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForTimeout(1_500)
    expect((await named(page, 'ada')).results, 'Ada').toEqual([])
    await refused(page)
    expect((await keptFor(page)).results.map((r) => r.score)).toEqual([3210])
  })

  test('jemanden wählen heisst weitergehen: danach wird für ihn gespeichert, ohne Hinweis', async ({ browser }) => {
    const { server, page } = await opened(browser, '/trainer', coach((d) => d.athletes.push(person('cem', 'Cem'))))
    await goneElsewhere(page, server)
    await expect(notice(page)).toContainText('Bea')
    await page.getByTestId('gone-next').click()
    await expect(notice(page)).toHaveCount(0)
    expect((await storeOf(page)).activeAthleteId).toBe('ada')
  })
})

test.describe('Die Station: nicht die gewählte Person, sondern eine der Liste', () => {
  const station = () => coach((d) => { d.activeAthleteId = 'ada' })

  test('Kiosk: Bea ist an der Reihe, ihre Versuche gehen nicht verloren', async ({ browser }) => {
    const { server, page } = await opened(browser, '/trainer/kiosk?test=standing_broad_jump', station())
    await page.getByTestId('kiosk-athlete-bea').click()
    await page.getByTestId('kiosk-input-1').fill('2,10')
    await goneElsewhere(page, server)
    await expect.soft(page.getByTestId('kiosk-input-1')).toHaveValue('2,10')
    await expect.soft(page.getByTestId('kiosk-athlete-name')).toHaveText('Bea')
    await page.getByTestId('kiosk-save').click()
    await refused(page)
    await expect.soft(page.getByTestId('gone-refused')).toContainText('Bea')
    expect((await named(page, 'ada')).results).toEqual([])
    expect((await keptFor(page)).results.map((r) => r.score)).toEqual([2.1])
    // Die Station läuft weiter.
    await page.getByTestId('kiosk-back').click()
    await page.getByTestId('kiosk-athlete-ada').click()
    await page.getByTestId('kiosk-input-1').fill('1,95')
    await page.getByTestId('kiosk-save').click()
    await expect.poll(async () => (await named(page, 'ada')).results.map((r) => r.score)).toEqual([1.95])
  })

  test('Gruppentest: Adas Wert ist gespeichert, Beas liegt als Sicherung da', async ({ browser }) => {
    const { server, page } = await opened(browser, '/trainer/gruppentest?test=grip_strength', station())
    await page.getByLabel('Ada', { exact: true }).fill('40')
    await page.getByLabel('Bea', { exact: true }).fill('44')
    await goneElsewhere(page, server)
    await expect.soft(page.getByLabel('Bea', { exact: true }), 'die Zeile bleibt').toHaveValue('44')
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    await expect.poll(async () => (await named(page, 'ada')).results.map((r) => r.score)).toEqual([40])
    await refused(page)
    await expect.soft(page.getByText(/^1 Ergebnis/)).toBeVisible()
    expect((await keptFor(page)).results.map((r) => r.score)).toEqual([44])
  })
})

test.describe('Testtag mit Ada und Bea', () => {
  const day = new Date().toLocaleDateString('sv-SE')
  const withDay = () => coach((d) => {
    d.testDays = [{ id: 'td', title: 'Testtag', plannedOn: day, batterySlug: null, testSlugs: ['grip_strength'], athleteIds: ['ada', 'bea'], stationMinutes: 20, startTime: '09:00', breakMinutes: 5, conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: AT, completedAt: null }] as unknown as StoredData['testDays']
  })

  test('was den Tag betrifft, wird weiter gespeichert, auch solange Bea noch gezeigt wird', async ({ browser }) => {
    const { server, page } = await opened(browser, '/trainer/testtag/td', withDay())
    await goneElsewhere(page, server)
    await expect.soft(notice(page)).toContainText('Bea')
    await page.getByLabel('Untergrund').fill('Halle')
    await expect.poll(async () => (await storeOf(page)).testDays[0].conditions.surface).toBe('Halle')
    expect((await storeOf(page)).athletes.map((a) => a.id), 'niemand kommt dabei zurück').toEqual(['ada'])
    expect(await copies(page)).toEqual([])
  })

  test('Station: Beas Wert liegt als Sicherung da, Adas ist gespeichert', async ({ browser }) => {
    const { server, page } = await opened(browser, `/trainer/gruppentest?test=grip_strength&tag=${day}&testtag=td`, withDay())
    await page.getByLabel('Ada', { exact: true }).fill('40')
    await page.getByLabel('Bea', { exact: true }).fill('44')
    await goneElsewhere(page, server)
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    await expect.poll(async () => (await named(page, 'ada')).results.map((r) => r.score)).toEqual([40])
    await refused(page)
    expect((await keptFor(page)).results.map((r) => r.score)).toEqual([44])
  })
})

test.describe('Was gleich bleibt', () => {
  test('frisches Gerät, eine Person: sie wird ohne Hinweis gewählt und nimmt Eingaben an', async ({ browser }) => {
    const server = new FakeServer()
    const first = (await device(browser, server, coach((d) => { d.athletes = [d.athletes[1]] }))).page
    await syncRun(first)
    const { page } = await device(browser, server, { ...blankStore(), role: 'coach' })
    await syncRun(page, '/tests/cooper_12min')
    await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id)).toEqual(['bea'])
    await expect(notice(page)).toHaveCount(0)
    await page.getByLabel(/^Distanz/).fill('3000')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect.poll(async () => (await named(page, 'bea')).results.map((r) => r.score)).toEqual([3000])
  })

  test('frisches Gerät, zwei Personen: die offene Eingabe fällt keiner von beiden zu; nach «Weiter» schon', async ({ browser }) => {
    const server = new FakeServer()
    await syncRun((await device(browser, server, coach())).page)
    const { page } = await device(browser, server, { ...blankStore(), role: 'coach' })
    const holding = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3000')
    await holding.reached
    holding.release()
    await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id).sort(), { timeout: 20_000 }).toEqual(['ada', 'bea'])
    const save = page.getByRole('button', { name: 'Ergebnis speichern' })
    await save.click()
    await refused(page)
    expect((await storeOf(page)).athletes.flatMap((a) => a.results)).toEqual([])
    await page.getByTestId('gone-next').click()
    await save.click()
    await expect.poll(async () => (await storeOf(page)).athletes.flatMap((a) => a.results.map((r) => r.score))).toEqual([3000])
  })

  test('eine nicht gewählte Person verschwindet: kein Hinweis, die offene Eingabe gehört weiter der gewählten', async ({ browser }) => {
    const { server, page } = await opened(browser, '/tests/cooper_12min')
    await page.getByLabel(/^Distanz/).fill('3210')
    await goneElsewhere(page, server, 'ada')
    await expect(notice(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect.poll(async () => (await named(page, 'bea')).results.map((r) => r.score)).toEqual([3210])
    expect(await copies(page)).toEqual([])
  })

  test('aus dem Team entfernt, während die Eingabe offen ist: sie landet nicht im eigenen Bestand', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [TRAINER]: USER }
    await syncRun((await device(browser, server, coach())).page)
    const { page } = await device(browser, server, { ...blankStore(), role: 'coach' }, {}, TRAINER)
    await syncRun(page)
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      localStorage.setItem('kydon.data.v1', JSON.stringify({ ...d, activeAthleteId: 'bea' }))
    })
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3210')
    await page.waitForTimeout(4_000)
    server.pools = { [TRAINER]: TRAINER }
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect.poll(async () => (await storeOf(page)).athletes.map((a) => a.id), { timeout: 20_000 }).not.toContain('bea')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await refused(page)
    expect((await storeOf(page)).athletes.flatMap((a) => a.results)).toEqual([])
    const kept = (await copies(page)).filter((c) => c.kind === 'gone')
    expect(kept.flatMap((c) => c.data.athletes.flatMap((a) => a.results.map((r) => r.score)))).toEqual([3210])
  })
})

test.describe('Rechenregel (domain/goneAthletes)', () => {
  const store = coach()
  const after: StoredData = { ...store, athletes: [store.athletes[0]], activeAthleteId: 'ada' }

  test('gezeigt wird weiter Bea, der Bestand selbst kennt sie nicht', () => {
    const gone = departed(NOBODY, store, after)
    expect(gone.shown).toBe('bea')
    expect(shownStore(after, gone).activeAthleteId).toBe('bea')
    expect(after.athletes.map((a) => a.id)).toEqual(['ada'])
  })

  test('was für den Bestand ist, kommt hinein; was Bea gilt, nicht', () => {
    const gone = departed(NOBODY, store, after)
    const aimed = aimedStore(after, gone)
    const wanted = { ...aimed, athletes: aimed.athletes.map((a) => ({ ...a, notes: `für ${a.id}` })) }
    const parts = splitGone(after, gone, wanted)
    expect(parts.next!.athletes.map((a) => a.notes)).toEqual(['für ada'])
    expect(parts.next!.activeAthleteId).toBe('ada')
    expect(parts.refused!.next.athletes.map((a) => a.notes)).toEqual(['für bea'])
  })

  test('kommt sie zurück, ist sie nicht mehr verschwunden', () => {
    expect(departed(departed(NOBODY, store, after), after, store)).toEqual(NOBODY)
  })

  test('geht ein ganzer Bestand, bleibt von niemandem mehr als Name und Einordnung', () => {
    const full = coach((d) => { d.athletes[1].notes = 'vertraulich'; d.athletes[1].profile.firstName = 'geheim' })
    const [bea] = departed(NOBODY, full, after, true).people
    expect(bea.name).toBe('Bea')
    expect(JSON.stringify(bea)).not.toMatch(/vertraulich|geheim/)
  })
})
