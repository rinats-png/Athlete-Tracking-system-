import { expect, test, type Browser } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredWorkout } from '../src/lib/store/localStore'
import { isBlankPlaceholder } from '../src/lib/store/placeholder'
import { importAthlete, HANDOVER_FORMAT } from '../src/lib/store/handover'
import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'
import { AT, FakeServer, USER, athlete, blankStore, changeElsewhere, changeHere, device, doc, filledStore, ids, openRestore, seriesRow, syncRun, syncState, withResult, workout } from './syncServer'

/**
 * Datenverlust beim Abgleich (Umbau, Auftrag G) — gegen den gefälschten Server
 * in `syncServer.ts`.
 */

test.describe('Löschen einzelner Einträge', () => {
  test('ein gelöschtes Training verschwindet auf dem Server und auf dem zweiten Gerät', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page, '/training')
    expect(server.live('workout')).toHaveLength(2)

    const b = await device(browser, server, filledStore())
    await syncRun(b.page)

    await a.page.getByRole('button', { name: 'Training löschen: Erste Einheit' }).or(a.page.getByRole('button', { name: /löschen: Erste Einheit/i })).first().click()
    await expect.poll(async () => (await athlete(a.page)).workouts.map((w) => w.id)).toEqual(['w2'])
    await syncRun(a.page, '/training')

    expect(server.live('workout').map((r) => r.entry_id)).toEqual(['w2'])
    await syncRun(b.page)
    await expect.poll(async () => (await athlete(b.page)).workouts.map((w) => w.id)).toEqual(['w2'])
    await a.context.close()
    await b.context.close()
  })

  test('ein geleerter Tagebuchtag ist auch im Konto leer', async ({ browser }) => {
    const server = new FakeServer()
    const store = filledStore()
    const a = await device(browser, server, store)
    await syncRun(a.page, '/tagebuch')
    const weight = a.page.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    await expect.poll(async () => (await athlete(a.page)).diary.length).toBe(1)
    await syncRun(a.page, '/tagebuch')
    expect(server.live('diary')).toHaveLength(1)

    await weight.fill('')
    await weight.blur()
    await expect.poll(async () => (await athlete(a.page)).diary.length).toBe(0)
    await syncRun(a.page, '/tagebuch')
    // Die Zeile bleibt leer stehen, damit andere Geräte wissen, dass der Wert abgelöst ist.
    expect(server.days()).toHaveLength(0)
    expect(JSON.stringify(server.live('diary'))).not.toContain('"v":80')
    await a.context.close()
  })
})

test.describe('Einträge während eines Abgleichs', () => {
  test('ein Eintrag, der während eines Laufs entsteht, geht beim nächsten hoch', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    // Der Lauf hängt beim ersten Holen: sein Bestand ist gelesen, geschrieben ist noch nichts.
    const gate = server.hold((method, url) => method === 'GET' && url.includes('athlete_documents'))
    await a.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    await gate.reached
    const weight = a.page.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    await expect.poll(async () => (await athlete(a.page)).diary.length).toBe(1)
    gate.release()
    await expect.poll(async () => (await syncState(a.page)).lastSyncedAt).not.toBeNull()
    expect(server.live('workout'), 'der erste Lauf hat die alten Einträge geschrieben').toHaveLength(2)

    await syncRun(a.page, '/tagebuch')
    expect(server.live('diary'), 'der Tagebuchtag liegt auf dem Server').toHaveLength(1)
    await a.context.close()
  })
})

test.describe('Der Platzhalter «athlete-1»', () => {
  async function seeded(browser: Browser) {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    expect(server.documents).toHaveLength(1)
    return { server, a }
  }

  test('ein zweites, leeres Gerät bekommt Ergebnisse und Trainings', async ({ browser }) => {
    const { server, a } = await seeded(browser)
    const b = await device(browser, server, blankStore())
    await syncRun(b.page)
    await expect.poll(async () => (await athlete(b.page)).results.map((r) => r.id)).toEqual(['r1'])
    await expect.poll(async () => (await athlete(b.page)).workouts.length).toBe(2)
    expect((await syncState(b.page)).conflicts).toEqual([])
    await a.context.close()
    await b.context.close()
  })

  test('nach dem Einstieg (Profil, Gewicht) kommt der Kontostand, das Gewicht bleibt, der Server verliert nichts', async ({ browser }) => {
    const { server, a } = await seeded(browser)
    const store = blankStore()
    store.athletes[0].profile.sex = 'male'
    store.athletes[0].biometrics = [{ id: 'm1', measuredOn: '2026-12-20', bodyWeightKg: 81, bodyFatPercent: null, restingHr: null, createdAt: AT }]
    const b = await device(browser, server, store)
    await syncRun(b.page)
    await expect.poll(async () => (await athlete(b.page)).results.map((r) => r.id)).toEqual(['r1'])
    expect((await athlete(b.page)).biometrics.map((m) => m.bodyWeightKg)).toContain(81)
    expect((await syncState(b.page)).conflicts).toEqual([])
    await syncRun(b.page)
    const doc = server.documents[0].document as StoredAthlete
    expect(doc.results.map((r) => r.id)).toEqual(['r1'])
    expect(doc.biometrics.map((m) => m.bodyWeightKg)).toContain(81)
    await a.context.close()
    await b.context.close()
  })

  test('nach «alles löschen» auf demselben Gerät kommen auch die Trainings zurück', async ({ browser }) => {
    const { server, a } = await seeded(browser)
    await syncRun(a.page)
    await a.page.evaluate((store) => localStorage.setItem('kydon.data.v1', JSON.stringify(store)), blankStore())
    await syncRun(a.page)
    await expect.poll(async () => (await athlete(a.page)).results.length).toBe(1)
    await expect.poll(async () => (await athlete(a.page)).workouts.length).toBe(2)
    expect(server.live('workout')).toHaveLength(2)
    await a.context.close()
  })

  test('im Team weicht der eigene Einstiegsstand nicht in den Athleten des Inhabers', async ({ browser }) => {
    const server = new FakeServer()
    server.poolOwner = '00000000-0000-4000-8000-000000000002'
    server.documents = [{ owner_id: server.poolOwner, athlete_id: 'athlete-1', schema_version: filledStore().version, document: { ...filledStore().athletes[0], workouts: [], createdAt: '2026-01-05T08:00:00.000Z' }, device_id: 'fremd', updated_at: server.now(), deleted_at: null }]
    const store = blankStore()
    store.athletes[0].biometrics = [{ id: 'm1', measuredOn: '2026-12-20', bodyWeightKg: 81, bodyFatPercent: null, restingHr: null, createdAt: AT }]
    const b = await device(browser, server, store, { 'kydon.team.carry': 'carry' })
    await syncRun(b.page)
    await syncRun(b.page)
    expect((server.documents[0].document as StoredAthlete).biometrics).toEqual([])
    // Zwei Menschen unter einer Kennung: der eigene bekommt eine neue, vermischt wird nichts.
    const all = await b.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes) as StoredAthlete[]
    expect(all).toHaveLength(2)
    expect(all.find((a) => a.id === 'athlete-1')!.biometrics).toEqual([])
    expect(all.find((a) => a.id !== 'athlete-1')!.biometrics.map((m) => m.bodyWeightKg)).toEqual([81])
    expect((await syncState(b.page)).conflicts).toEqual([])
    await b.context.close()
  })

  test('ein Athlet mit Plan, Notiz oder Vorlage gilt nicht als leer', () => {
    const blank = emptyData().athletes[0]
    expect(isBlankPlaceholder(blank)).toBe(true)
    for (const patch of [
      { notes: 'x' },
      { trainingBlocks: [{ id: 'b' }] },
      { planTemplates: [{ id: 't' }] },
      { customExercises: [{ id: 'c' }] },
      { health: { ...blank.health, labs: [{ id: 'l' }] } },
      { audit: [{ action: 'deleted' }] },
    ]) {
      expect(isBlankPlaceholder({ ...blank, ...(patch as unknown as Partial<StoredAthlete>) }), Object.keys(patch)[0]).toBe(false)
    }
  })
})

test.describe('Vollständig holen', () => {
  test('mehr als 1000 Zeilen kommen alle auf ein neues Gerät', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    server.series = Array.from({ length: 1100 }, (_, i) => seriesRow(server, workout(`v${i}`, `Einheit ${i}`)))
    const b = await device(browser, server, blankStore())
    await syncRun(b.page)
    expect((await athlete(b.page)).workouts).toHaveLength(1100)
    await a.context.close()
    await b.context.close()
  })

  test('was ein anderes Gerät während eines Laufs schreibt, kommt beim nächsten', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    // Geholt ist schon, geschrieben noch nicht: genau dazwischen schreibt das andere Gerät.
    const gate = server.hold((method, url) => method === 'POST' && url.includes('push_series'))
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await gate.reached
    server.series.push(seriesRow(server, workout('fremd', 'Vom Zweitgerät')))
    gate.release()
    await expect.poll(async () => (await syncState(a.page)).lastSyncedAt).not.toBeNull()
    await syncRun(a.page)
    expect(ids((await athlete(a.page)).workouts)).toEqual(['fremd', 'w1', 'w2'])
    await a.context.close()
  })
})

test.describe('Zurückspielen einer Sicherung', () => {
  test('ein alter Export überschreibt den neueren Serverstand nicht still', async ({ browser }) => {
    const server = new FakeServer()
    const newer = filledStore()
    Object.assign(newer.athletes[0], withResult(newer.athletes[0], 'r2'))
    newer.athletes[0].workouts[0] = { ...newer.athletes[0].workouts[0], title: 'Neuer Titel', updatedAt: '2026-12-05T10:00:00.000Z' }
    const a = await device(browser, server, newer)
    await syncRun(a.page, '/profil')

    await openRestore(a.page, filledStore())
    await expect(a.page.getByTestId('restore-conflict'), 'nach der Sicherung geändert').toHaveAttribute('data-count', '1')
    await expect(a.page.getByTestId('restore-apply'), 'nichts ist vorausgewählt').toBeDisabled()
    await syncRun(a.page, '/profil')
    expect(ids(doc(server).results), 'Server unverändert').toEqual(['r1', 'r2'])
    expect(ids((await athlete(a.page)).results)).toEqual(['r1', 'r2'])
    expect((server.series.find((r) => r.entry_id === 'w1')!.payload as StoredWorkout).title).toBe('Neuer Titel')
    expect((await athlete(a.page)).workouts.find((w) => w.id === 'w1')!.title).toBe('Neuer Titel')
    await a.context.close()
  })

  test('ein gelöschter Athlet, den die Sicherung zurückbringt, bleibt — auf Gerät und Server', async ({ browser }) => {
    const server = new FakeServer()
    const backup = filledStore()
    backup.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
    const a = await device(browser, server, backup)
    await syncRun(a.page, '/profil')
    server.bury('b2')
    await syncRun(a.page, '/profil')
    const names = () => a.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.map((x: { name: string }) => x.name))
    await expect.poll(names).toEqual([''])

    await openRestore(a.page, backup)
    await expect(a.page.getByTestId('restore-deleted')).toHaveAttribute('data-count', '1')
    await expect(a.page.getByTestId('restore-apply'), 'Gelöschtes ist nicht vorausgewählt').toBeDisabled()
    await a.page.getByTestId('restore-all-deleted').check()
    await a.page.getByTestId('restore-apply').click()
    await expect.poll(names).toEqual(['', 'Bea'])
    await syncRun(a.page, '/profil')
    expect(await names()).toEqual(['', 'Bea'])
    expect(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at).toBeNull()
    expect(ids(doc(server, 'b2').results)).toEqual(['r1'])
    expect(server.live('workout').filter((r) => r.athlete_id === 'b2')).toHaveLength(2)
    const second = await device(browser, server, blankStore())
    await syncRun(second.page)
    const b2 = await second.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.find((x: { id: string }) => x.id === 'b2'))
    expect(ids(b2.workouts)).toEqual(['w1', 'w2'])
    await a.context.close()
    await second.context.close()
  })
})

test.describe('Konflikt am Dokument', () => {
  /** Beide Seiten haben seit dem letzten Abgleich etwas eingetragen. */
  async function diverged(browser: Browser) {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    changeElsewhere(server, (d) => ({ ...withResult(d, 'r2'), name: 'Dort' }))
    await changeHere(a.page, (d) => ({ ...withResult(d, 'r3'), name: 'Hier' }))
    return { server, ...a }
  }

  test('nur dort geändert: der neue Stand kommt, ohne Konflikt', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    changeElsewhere(server, (d) => withResult(d, 'r2'))
    await syncRun(a.page)
    expect(ids((await athlete(a.page)).results)).toEqual(['r1', 'r2'])
    expect((await syncState(a.page)).conflicts).toEqual([])
    expect(ids((await athlete(a.page)).workouts), 'Zeitreihen bleiben').toEqual(['w1', 'w2'])
    await a.context.close()
  })

  test('nur dort geändert: was nur auf diesem Gerät liegt, bleibt (Gesundheitsangaben, Ruhepuls)', async ({ browser }) => {
    const server = new FakeServer()
    const store = filledStore()
    store.athletes[0].profile.restingHr = 48
    store.athletes[0].biometrics = [{ id: 'm1', measuredOn: '2026-12-01', bodyWeightKg: 75, bodyFatPercent: 12, restingHr: 48, createdAt: AT }]
    store.athletes[0].health.trainingKcalPerDay = 500
    const a = await device(browser, server, store)
    await syncRun(a.page)
    expect(doc(server).profile.restingHr, 'ohne Einwilligung nicht auf dem Server').toBeNull()
    changeElsewhere(server, (d) => withResult(d, 'r2'))
    await syncRun(a.page)
    const here = await athlete(a.page)
    expect(ids(here.results)).toEqual(['r1', 'r2'])
    expect(here.profile.restingHr).toBe(48)
    expect(here.biometrics[0]).toMatchObject({ bodyFatPercent: 12, restingHr: 48 })
    expect(here.health.trainingKcalPerDay).toBe(500)
    await a.context.close()
  })

  test('der Hinweis erscheint sofort, nicht erst nach einem Neustart', async ({ browser }) => {
    const { page, context } = await diverged(browser)
    await syncRun(page)
    await expect(page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'conflict')
    await context.close()
  })

  test('«diesen Stand behalten» verliert kein Ergebnis vom anderen Gerät', async ({ browser }) => {
    const { server, page, context } = await diverged(browser)
    await syncRun(page, '/profil')
    await syncRun(page, '/profil')
    await page.getByTestId('conflict-keep-local').click()
    await expect.poll(async () => (await syncState(page)).conflicts).toEqual([])
    await expect.poll(() => doc(server).name).toBe('Hier')
    expect(ids(doc(server).results)).toEqual(['r1', 'r2', 'r3'])
    expect(ids((await athlete(page)).results)).toEqual(['r1', 'r2', 'r3'])
    await expect(page.getByTestId('sync-attention')).toHaveCount(0)
    await context.close()
  })

  test('«Stand vom Konto übernehmen» verliert kein Ergebnis von diesem Gerät', async ({ browser }) => {
    const { server, page, context } = await diverged(browser)
    await syncRun(page, '/profil')
    await page.getByTestId('conflict-keep-server').click({ timeout: 5_000 })
    await expect.poll(async () => (await syncState(page)).conflicts).toEqual([])
    await expect.poll(() => ids(doc(server).results)).toEqual(['r1', 'r2', 'r3'])
    expect(doc(server).name).toBe('Dort')
    expect((await athlete(page)).name).toBe('Dort')
    expect(ids((await athlete(page)).workouts)).toEqual(['w1', 'w2'])
    await context.close()
  })
})

test.describe('Störungen', () => {
  test('nach einem Serverfehler versucht es die App von selbst noch einmal', async ({ browser }) => {
    test.setTimeout(90_000)
    const server = new FakeServer()
    server.faults.push({ match: (method, url) => method === 'GET' && url.includes('athlete_documents'), status: 500 })
    const a = await device(browser, server, filledStore())
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.faults.length, { timeout: 20_000 }).toBe(0)
    await expect.poll(() => server.live('workout').length, { timeout: 45_000 }).toBe(2)
    await a.context.close()
  })

  test('ein nicht erreichbarer Anmeldedienst heisst nicht «abgemeldet»', async ({ browser }) => {
    const server = new FakeServer()
    for (let i = 0; i < 50; i++) server.faults.push({ match: (_m, url) => url.includes('/auth/v1/user'), status: 503 })
    const a = await device(browser, server, filledStore())
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.faults.length, { timeout: 20_000 }).toBeLessThan(49)
    await a.page.waitForTimeout(3_000)
    await expect(a.page.getByTestId('sync-panel')).toBeVisible()
    await expect(a.page.getByTestId('sync-attention')).toHaveCount(0)
    await expect(a.page.getByText('Deine Anmeldung ist abgelaufen')).toHaveCount(0)
    await a.context.close()
  })

  test('Abbruch mitten im Schreiben und sofortiges Schliessen: der Eintrag bleibt und geht später genau einmal hoch', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page, '/tagebuch')
    const weight = a.page.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    // Neu laden ohne Warten; der Abgleich danach verliert die Antwort auf das Schreiben.
    server.faults.push({ match: (method, url) => method === 'POST' && url.includes('push_series'), status: 'lost' })
    await a.page.reload({ waitUntil: 'domcontentloaded' })
    expect((await athlete(a.page)).diary.map((d) => d.weightKg)).toEqual([80])
    await expect.poll(() => server.faults.length, { timeout: 20_000 }).toBe(0)
    await syncRun(a.page, '/tagebuch')
    expect(server.live('diary')).toHaveLength(1)
    expect((await syncState(a.page)).conflicts).toEqual([])
    expect((await athlete(a.page)).diary).toHaveLength(1)
    await a.context.close()
  })

  test('Kaltstart ohne Netz mit abgelaufenem Zugang: Eintrag bleibt und geht nach der Rückkehr hoch', async ({ browser }) => {
    test.setTimeout(150_000)
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    await expect
      .poll(() => a.page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'keiner'), { timeout: 90_000 })
      .toBe('activated')
    await a.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => a.page.evaluate(() => navigator.serviceWorker.controller != null), { timeout: 30_000 }).toBe(true)
    await a.page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.auth')!)
      localStorage.setItem('kydon.auth', JSON.stringify({ ...s, expires_at: 1_700_000_000 }))
      sessionStorage.setItem('geraet', '1')
    })
    await a.page.close()
    await a.context.setOffline(true)
    // Ohne Netz erreicht auch der gefälschte Server das Gerät nicht.
    let offline = true
    await a.context.route('**/*.supabase.co/**', (route) => (offline ? route.abort('internetdisconnected') : route.fallback()))
    const page = await a.context.newPage()
    await page.addInitScript(() => sessionStorage.setItem('geraet', '1'))
    // Neuer Tab = neuer Start; der Bestand kommt aus dem Gerätespeicher.
    await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    const weight = page.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    await expect.poll(async () => (await athlete(page)).diary.length).toBe(1)
    await page.waitForTimeout(5_000)
    await expect(page.getByTestId('sync-attention')).toHaveCount(0)
    offline = false
    await a.context.setOffline(false)
    await expect.poll(() => server.live('diary').length, { timeout: 60_000 }).toBe(1)
    await a.context.close()
  })

  test('abgelaufene Anmeldung, neu angemeldet: der Bestand bleibt und geht hoch', async ({ browser }) => {
    test.setTimeout(90_000)
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    await changeHere(a.page, (d) => withResult(d, 'r2'))
    for (let i = 0; i < 20; i++) server.faults.push({ match: (_m, url) => url.includes('/auth/v1/user'), status: 401 })
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(a.page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'signedOut', { timeout: 20_000 })
    await a.page.getByRole('button', { name: 'Neu anmelden' }).click()
    await a.page.getByRole('tab', { name: 'Anmelden' }).click()
    server.faults = []
    await a.page.getByLabel(/E-Mail/).first().fill('pruef@baseline.test')
    await a.page.getByLabel('Passwort', { exact: false }).first().fill('geheim-geheim')
    await a.page.locator('form button[type=submit]').first().click()
    await expect.poll(() => ids(doc(server).results), { timeout: 40_000 }).toEqual(['r1', 'r2'])
    expect((await syncState(a.page)).conflicts).toEqual([])
    expect(ids((await athlete(a.page)).workouts)).toEqual(['w1', 'w2'])
    await a.context.close()
  })
})

test.describe('Keine Antwort ist keine Absage', () => {
  test('scheitert die Frage nach der Einwilligung, bleiben die Angaben auf dem Server', async ({ browser }) => {
    const server = new FakeServer()
    server.consent = [{ user_id: USER, version: SENSITIVE_CONSENT_VERSION, kind: 'self', withdrawn_at: null }]
    const store = filledStore()
    store.athletes[0].profile.restingHr = 48
    const a = await device(browser, server, store)
    await syncRun(a.page)
    expect(doc(server).profile.restingHr).toBe(48)
    server.faults.push({ match: (_m, url) => url.includes('sensitive_consents'), status: 500 })
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.faults.length, { timeout: 20_000 }).toBe(0)
    await a.page.waitForTimeout(2_000)
    expect(doc(server).profile.restingHr).toBe(48)
    await a.context.close()
  })

  test('scheitert die Frage nach dem Team, bleibt der Teambestand auf dem Gerät', async ({ browser }) => {
    const server = new FakeServer()
    server.poolOwner = '00000000-0000-4000-8000-000000000002'
    server.documents = [{ owner_id: server.poolOwner, athlete_id: 't1', schema_version: filledStore().version, document: { ...filledStore().athletes[0], id: 't1', name: 'Team', workouts: [] }, device_id: 'fremd', updated_at: server.now(), deleted_at: null }]
    const b = await device(browser, server, blankStore())
    await syncRun(b.page)
    await expect.poll(async () => (await athlete(b.page)).name).toBe('Team')
    await changeHere(b.page, (d) => withResult(d, 'neu'))
    server.faults.push({ match: (_m, url) => url.includes('my_pool_owner'), status: 500 })
    await b.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.faults.length, { timeout: 20_000 }).toBe(0)
    await b.page.waitForTimeout(2_000)
    expect((await athlete(b.page)).results.map((r) => r.id)).toContain('neu')
    await b.context.close()
  })
})

test.describe('Übernommene Athleten', () => {
  test('ein später aufgenommener Athlet bringt seine alten Trainings auf den Server', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    const added = { ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false }
    await a.page.evaluate((x) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      d.athletes.push(x)
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, added)
    // Erster Versuch bricht nach dem Dokument ab: die Einträge dürfen dabei nicht vergessen werden.
    server.faults.push({ match: (method, url) => method === 'POST' && url.includes('push_series'), status: 500 })
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.documents.length, { timeout: 20_000 }).toBe(2)
    await a.page.waitForTimeout(1_000)
    server.faults = []
    await syncRun(a.page)
    expect(server.live('workout').filter((r) => r.athlete_id === 'b2')).toHaveLength(2)
    await a.context.close()
  })

  test('eine Übergabedatei aus einer alten Fassung wird angehoben und geprüft', () => {
    const { id, name, profile, results, workouts } = filledStore().athletes[0]
    const old = { id: 'alt', name: 'Alt', profile, results, workouts: [...workouts, { id: 'kaputt' }], createdAt: AT }
    const outcome = importAthlete(JSON.stringify({ format: HANDOVER_FORMAT, schemaVersion: 21, createdAt: AT, athlete: old }), blankStore())
    expect([id, name]).toEqual(['athlete-1', ''])
    const added = outcome.data!.athletes[1]
    expect(added.diary, 'fehlende Bereiche bekommen ihre Vorgaben').toEqual([])
    expect(added.decisions).toEqual([])
    expect(added.health.consents).toEqual([])
    expect(ids(added.workouts)).toEqual(['w1', 'w2'])
    expect(outcome.quarantine.map((q) => q.kind), 'Unlesbares wird aufgehoben').toEqual(['workouts'])
  })
})
