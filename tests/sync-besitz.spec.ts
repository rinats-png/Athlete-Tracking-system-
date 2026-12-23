import { expect, test, type Browser, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'
import { AT, FakeServer, TRAINER, USER, athlete, blankStore, changeHere, device, doc, filledStore, ids, openRestore, seriesRow, syncRun, syncState, workout } from './syncServer'

/**
 * Wem gehört was, und wer darf es löschen? Die Befunde der unabhängigen
 * Gegenprüfung vom 22.12.: Einwilligung im Team, Wechsel des Bestands,
 * Zurückspielen nur mit Profil, Zweitschrift unter fremdem Konto.
 *
 * Gegen den gefälschten Server aus `syncServer.ts` — das belegt die
 * Entscheidungen der App, nicht das Verhalten der echten Datenbank.
 */

/** 7,5 h Schlaf als Wert. Der blosse Text «7.5» steht zufällig auch in Zeitstempeln wie «…:07.552Z». */
const SCHLAF = /[:[,]"?7\.5\b/

test.beforeEach(() => { test.setTimeout(180_000) })

const OWNER_NAME = 'Teamathlet'
const DAY = '2026-12-10'
const TEAM_OF_USER = { [TRAINER]: USER }
const NO_TEAM = { [TRAINER]: TRAINER }
const consentOf = (user: string, withdrawn: string | null = null) => ({ user_id: user, version: SENSITIVE_CONSENT_VERSION, kind: 'coach', withdrawn_at: withdrawn })
const now = () => new Date().toISOString()
const isConsent = (_m: string, url: string) => url.includes('sensitive_consents')

/** Ein Athlet mit gesundheitsnahen Angaben an jeder Stelle, die der Abgleich kennt. */
function healthStore(): StoredData {
  const store = filledStore()
  const a = store.athletes[0]
  a.profile.restingHr = 52
  a.biometrics = [{ id: 'm1', measuredOn: DAY, bodyWeightKg: 75, bodyFatPercent: 14, restingHr: 51, createdAt: AT }] as StoredAthlete['biometrics']
  a.observations = [
    { id: 'o1', key: 'hrv_rmssd_ms', observedAt: AT, value: 61, device: '', note: '', createdAt: AT },
    { id: 'o2', key: 'y_balance_composite', observedAt: AT, value: 98, device: '', note: '', createdAt: AT },
  ] as StoredAthlete['observations']
  a.diary = [
    { id: 'd1', day: DAY, weightKg: 75, sleepHours: 7.5, sleepQuality: 4, energy: 4, stress: 2, soreness: 3, steps: 9000, adherence: 4, sessions: [{ id: 's1', kind: 'endurance', durationMin: 45, rpe: 6, note: '', giScore: 1, energyFeel: 4 }], note: '', createdAt: AT, updatedAt: AT },
    { id: 'd2', day: '2026-12-11', weightKg: null, sleepHours: 8, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT },
  ] as unknown as StoredAthlete['diary']
  return store
}

const row = (server: FakeServer, id: string) => server.series.find((r) => r.kind === 'diary' && r.entry_id === id)!
const payload = (server: FakeServer, id: string) => row(server, id).payload as StoredAthlete['diary'][number]

function expectHealth(a: StoredAthlete, where: string) {
  expect(a.profile.restingHr, `${where}: Ruhepuls`).toBe(52)
  expect(a.biometrics.find((b) => b.measuredOn === DAY), `${where}: Körperfett`).toMatchObject({ bodyFatPercent: 14, restingHr: 51 })
  expect(a.observations.map((o) => o.id), `${where}: Beobachtungen`).toContain('o1')
}
const expectSleep = (list: StoredAthlete['diary'], where: string) => {
  expect(list.find((e) => e.id === 'd1'), `${where}: Schlaf und Befinden`).toMatchObject({ sleepHours: 7.5, sleepQuality: 4, energy: 4, stress: 2, soreness: 3 })
  expect(list.find((e) => e.id === 'd2'), `${where}: Tag nur mit Schlaf`).toMatchObject({ sleepHours: 8 })
}

const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const editStore = (page: Page, change: (d: StoredData) => StoredData) =>
  storeOf(page).then((d) => page.evaluate((next) => localStorage.setItem('kydon.data.v1', JSON.stringify(next)), change(d)))

/** Die gesicherten, nie übertragenen Bestände auf diesem Gerät. */
const unsentCopies = (page: Page): Promise<{ count: number; data: StoredData }[]> =>
  page.evaluate(async () => {
    const list = JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string; count: number }[]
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
      out.push({ count: c.count, data })
    }
    db.close()
    return out as { count: number; data: never }[]
  })

/** Inhaber mit Einwilligung, Trainer im selben Bestand (ohne, sofern nicht anders gesagt). */
async function team(browser: Browser, consents = [consentOf(USER)]) {
  const server = new FakeServer()
  server.pools = { ...TEAM_OF_USER }
  server.consent = consents
  const owner = (await device(browser, server, healthStore())).page
  await syncRun(owner)
  expectHealth(doc(server), 'Server nach dem Inhaber')
  const trainer = (await device(browser, server, blankStore(), {}, TRAINER)).page
  await syncRun(trainer)
  return { server, owner, trainer }
}

test.describe('Was ein Gerät nicht senden darf, darf es auch nie löschen', () => {
  test('Team: der Trainer ohne Einwilligung gleicht ab, ohne etwas zu tun — nichts wird geschrieben, nichts verschwindet', async ({ browser }) => {
    const { server, owner, trainer } = await team(browser)
    const before = server.writes.length
    await syncRun(trainer)
    await syncRun(trainer)
    expect(server.writes.slice(before), 'ohne Eingabe kein Schreibvorgang').toEqual([])
    expectHealth(doc(server), 'Server')
    expectSleep([payload(server, 'd1'), payload(server, 'd2')], 'Server')
    await syncRun(owner)
    expectHealth(await athlete(owner), 'Inhaber')
    expectSleep((await athlete(owner)).diary, 'Inhaber')
    // Das Gerät des Trainers hat sie nie bekommen.
    const seen = await athlete(trainer)
    expect(seen.profile.restingHr).toBeNull()
    expect(JSON.stringify(seen.diary)).not.toMatch(SCHLAF)
    expect(seen.diary.map((e) => e.id), 'ein Tag nur mit Schlaf erscheint nicht als leerer').toEqual(['d1'])
    expect((await syncState(trainer)).conflicts).toEqual([])
  })

  test('Team: was der Trainer ändert, kommt an, das Gesundheitliche bleibt', async ({ browser }) => {
    const { server, owner, trainer } = await team(browser)
    await changeHere(trainer, (a) => ({
      notes: 'vom Trainer',
      biometrics: a.biometrics.map((b) => ({ ...b, bodyWeightKg: 77 })),
      diary: a.diary.map((e) => ({ ...e, weightKg: 77, updatedAt: now() })),
    }))
    await syncRun(trainer)
    expect(doc(server).notes).toBe('vom Trainer')
    expect(doc(server).biometrics[0].bodyWeightKg).toBe(77)
    expect(payload(server, 'd1').weightKg).toBe(77)
    expectHealth(doc(server), 'Server')
    expectSleep([payload(server, 'd1'), payload(server, 'd2')], 'Server')
    expect(payload(server, 'd1').sessions[0]).toMatchObject({ giScore: 1, energyFeel: 4 })
    await syncRun(owner)
    const a = await athlete(owner)
    expect([a.notes, a.biometrics[0].bodyWeightKg, a.diary.find((e) => e.id === 'd1')!.weightKg]).toEqual(['vom Trainer', 77, 77])
    expectHealth(a, 'Inhaber')
    expectSleep(a.diary, 'Inhaber')
    expect((await syncState(owner)).conflicts).toEqual([])
  })

  test('Team: löscht der Trainer Tag und Körperwert, bleibt stehen, was er nicht sieht', async ({ browser }) => {
    const { server, owner, trainer } = await team(browser)
    await changeHere(trainer, (a) => ({
      diary: [], biometrics: [],
      deletions: [...a.deletions, { area: 'diary', id: 'd1', at: now(), n: 1, gone: true }, { area: 'biometrics', id: DAY, at: now(), n: 1, gone: true }] as StoredAthlete['deletions'],
    }))
    await syncRun(trainer)
    expect(row(server, 'd1').deleted_at).toBeNull()
    expect(payload(server, 'd1')).toMatchObject({ weightKg: null, steps: null, sessions: [], sleepHours: 7.5, stress: 2 })
    expect(doc(server).biometrics[0]).toMatchObject({ bodyWeightKg: null, bodyFatPercent: 14, restingHr: 51 })
    await syncRun(owner)
    const a = await athlete(owner)
    expectHealth(a, 'Inhaber')
    expectSleep(a.diary, 'Inhaber')
    expect(a.diary.find((e) => e.id === 'd1')!.weightKg).toBeNull()
    // Beim Trainer kommt nichts Leeres zurück, und niemand wird gefragt.
    await syncRun(trainer)
    expect((await athlete(trainer)).diary).toEqual([])
    expect((await athlete(trainer)).biometrics).toEqual([])
    expect([(await syncState(trainer)).conflicts, (await syncState(owner)).conflicts]).toEqual([[], []])
    // Trägt er den Tag wieder ein, stehen beide Angaben nebeneinander.
    await changeHere(trainer, () => ({ diary: [{ ...healthStore().athletes[0].diary[1], id: 'd9', weightKg: 80, sleepHours: null, updatedAt: now() }] }))
    await syncRun(trainer)
    await syncRun(owner)
    expect((await athlete(owner)).diary.filter((e) => e.day === '2026-12-11').map((e) => [e.weightKg, e.sleepHours])).toEqual([[80, 8]])
  })

  test('Team: willigt der Trainer später ein, bekommt er die Angaben und löscht keine', async ({ browser }) => {
    const { server, owner, trainer } = await team(browser)
    await changeHere(trainer, (a) => ({ diary: a.diary.map((e) => ({ ...e, weightKg: 77, updatedAt: now() })) }))
    await syncRun(trainer)
    server.consent.push(consentOf(TRAINER))
    await syncRun(trainer)
    const seen = await athlete(trainer)
    expectHealth(seen, 'Trainer')
    expectSleep(seen.diary, 'Trainer')
    expect((await syncState(trainer)).conflicts).toEqual([])
    await syncRun(owner)
    expectHealth(await athlete(owner), 'Inhaber')
    expectSleep((await athlete(owner)).diary, 'Inhaber')
  })

  test('Team: ein altes Dokument mit Tagebuch darin verliert beim Aufteilen keine gesundheitsnahen Angaben', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { ...TEAM_OF_USER }
    server.consent = [consentOf(USER)]
    // Wie vor der Trennung der Zeitreihen: das Tagebuch steht im Dokument, Zeilen gibt es keine.
    server.documents = [{ owner_id: USER, athlete_id: 'athlete-1', schema_version: healthStore().version, document: { ...healthStore().athletes[0], workouts: [] }, device_id: 'alt', updated_at: server.now(), deleted_at: null }]
    const trainer = (await device(browser, server, blankStore(), {}, TRAINER)).page
    await syncRun(trainer)
    expect(server.live('diary').map((r) => r.entry_id).sort()).toEqual(['d1', 'd2'])
    expectSleep([payload(server, 'd1'), payload(server, 'd2')], 'Server')
    expectHealth(doc(server), 'Server')
    const seen = await athlete(trainer)
    expect(seen.diary.map((e) => [e.id, e.weightKg, e.sleepHours])).toEqual([['d1', 75, null]])
    // Schreibt er das Dokument neu, steht das Tagebuch nicht mehr darin — und nirgends fehlt etwas.
    await changeHere(trainer, () => ({ notes: 'vom Trainer' }))
    await syncRun(trainer)
    expect(doc(server).notes).toBe('vom Trainer')
    expect((doc(server) as { diary?: unknown[] }).diary ?? []).toEqual([])
    expectHealth(doc(server), 'Server')
    expectSleep([payload(server, 'd1'), payload(server, 'd2')], 'Server')
  })

  test('neues Gerät: scheitert die Frage nach der Einwilligung einmal, wird nichts Gesundheitliches gelöscht', async ({ browser }) => {
    const server = new FakeServer()
    server.consent = [consentOf(USER)]
    const a = (await device(browser, server, healthStore())).page
    await syncRun(a)
    const b = (await device(browser, server, blankStore())).page
    server.faults.push({ match: isConsent, status: 500 })
    await syncRun(b)
    expect(server.faults).toEqual([])
    server.faults.push({ match: isConsent, status: 500 })
    await changeHere(b, (x) => ({ notes: 'unterwegs', diary: x.diary.map((e) => ({ ...e, weightKg: 76, updatedAt: now() })) }))
    await syncRun(b)
    expectHealth(doc(server), 'Server')
    expectSleep([payload(server, 'd1'), payload(server, 'd2')], 'Server')
    // Mit Antwort kommt alles an.
    await syncRun(b)
    expectHealth(await athlete(b), 'neues Gerät')
    expectSleep((await athlete(b)).diary, 'neues Gerät')
    await syncRun(a)
    expectHealth(await athlete(a), 'erstes Gerät')
    expectSleep((await athlete(a)).diary, 'erstes Gerät')
    expect((await athlete(a)).notes).toBe('unterwegs')
  })

  test('der ausdrückliche Widerruf räumt den eigenen Bestand auf dem Server weiterhin, das Gerät behält alles', async ({ browser }) => {
    const server = new FakeServer()
    server.consent = [consentOf(USER)]
    const a = (await device(browser, server, healthStore())).page
    await syncRun(a)
    // Ein Eintrag, den dieses Gerät beim Widerruf noch gar nicht kennt.
    server.series.push(seriesRow(server, { ...healthStore().athletes[0].diary[0], id: 'd3', day: '2026-12-12' }, 'diary'))
    server.consent = [consentOf(USER, now())]
    await syncRun(a)
    const there = JSON.stringify([doc(server), ...server.live('diary').map((r) => r.payload)])
    expect(doc(server).profile.restingHr).toBeNull()
    expect(doc(server).biometrics[0]).toMatchObject({ bodyWeightKg: 75, bodyFatPercent: null, restingHr: null })
    expect(doc(server).observations.map((o) => o.id)).toEqual(['o2'])
    expect(there).not.toMatch(/"(sleepHours|sleepQuality|energy|stress|soreness|giScore|energyFeel)":\d/)
    expectHealth(await athlete(a), 'Gerät')
    expectSleep((await athlete(a)).diary, 'Gerät')
    expect((await athlete(a)).diary.find((e) => e.id === 'd3')!.sleepHours, 'die letzte Fassung bleibt hier').toBe(7.5)
    const before = server.writes.length
    await syncRun(a)
    expect(server.writes.slice(before)).toEqual([])
  })

  test('Team: der Widerruf des Trainers löscht nichts aus dem Bestand des Inhabers', async ({ browser }) => {
    const { server, owner, trainer } = await team(browser, [consentOf(USER), consentOf(TRAINER)])
    expectHealth(await athlete(trainer), 'Trainer')
    server.consent = [consentOf(USER), consentOf(TRAINER, now())]
    await syncRun(trainer)
    await changeHere(trainer, (a) => ({ diary: a.diary.map((e) => ({ ...e, weightKg: 77, updatedAt: now() })) }))
    await syncRun(trainer)
    expectHealth(doc(server), 'Server')
    expectSleep([payload(server, 'd1'), payload(server, 'd2')], 'Server')
    await syncRun(owner)
    expectHealth(await athlete(owner), 'Inhaber')
    expectSleep((await athlete(owner)).diary, 'Inhaber')
  })
})

const testDay = (id: string): StoredData['testDays'][number] => ({
  id, title: 'Herbsttest', plannedOn: '2026-12-15', batterySlug: null, testSlugs: ['cooper_12min'], athleteIds: ['athlete-1'], absentIds: [], skipped: [], stationMinutes: 20, startTime: null, breakMinutes: 0,
  conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: AT, completedAt: null,
})

test.describe('Aus dem Team heraus', () => {
  async function inTeam(browser: Browser) {
    const server = new FakeServer()
    server.pools = { ...TEAM_OF_USER }
    const store = filledStore()
    store.athletes[0].name = OWNER_NAME
    const owner = (await device(browser, server, store)).page
    await syncRun(owner)
    const trainer = (await device(browser, server, blankStore(), {}, TRAINER)).page
    await syncRun(trainer)
    expect((await athlete(trainer)).name).toBe(OWNER_NAME)
    return { server, trainer }
  }
  const gone = (page: Page) => expect.poll(async () => (await athlete(page)).name, { timeout: 20_000 }).toBe('')

  test('fehlt der gemeinsame Stand, bleibt nicht der ganze Teambestand auf dem Gerät — nur, was seit dem letzten Abgleich dazukam', async ({ browser }) => {
    const { server, trainer } = await inTeam(browser)
    await changeHere(trainer, (a) => ({ workouts: [...a.workouts, { ...workout('neu', 'Ungesendet'), createdAt: now(), updatedAt: now() }] }))
    await trainer.evaluate(() => localStorage.removeItem('kydon.sync.base.v1'))
    server.pools = { ...NO_TEAM }
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await gone(trainer)
    const copies = await unsentCopies(trainer)
    expect(copies.map((c) => c.count)).toEqual([1])
    expect(copies[0].data.athletes.flatMap((a) => ids(a.workouts))).toEqual(['neu'])
    expect(JSON.stringify(copies[0].data), 'Teamdaten bleiben nicht zurück').not.toMatch(/Erste Einheit|"r1"/)
  })

  test('ohne Neues bleibt gar nichts zurück', async ({ browser }) => {
    const { server, trainer } = await inTeam(browser)
    await trainer.evaluate(() => localStorage.removeItem('kydon.sync.base.v1'))
    server.pools = { ...NO_TEAM }
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await gone(trainer)
    expect(await unsentCopies(trainer)).toEqual([])
  })

  test('Entfernung mitten im Lauf: der Teambestand gilt nicht plötzlich als ungesendet', async ({ browser }) => {
    const { server, trainer } = await inTeam(browser)
    const gate = server.hold((method, url) => method === 'GET' && url.includes('athlete_documents'))
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await gate.reached
    server.pools = { ...NO_TEAM }
    gate.release()
    await gone(trainer)
    expect(await unsentCopies(trainer)).toEqual([])
    expect(server.documents.filter((d) => d.owner_id === TRAINER), 'und nichts davon im eigenen Konto').toEqual([])
  })

  test('lässt sich der gemeinsame Stand nicht speichern, bleibt auch das Geholte nicht liegen', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { ...TEAM_OF_USER }
    const store = filledStore()
    store.athletes[0].name = OWNER_NAME
    await syncRun((await device(browser, server, store)).page)
    const trainer = (await device(browser, server, blankStore(), {}, TRAINER)).page
    // Voller Speicher genau beim gemeinsamen Stand: der Bestand selbst passte noch hinein.
    await trainer.addInitScript(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'kydon.sync.base.v1' && !value.includes('"documents":{}')) {
          sessionStorage.setItem('voll', '1')
          throw new DOMException('voll', 'QuotaExceededError')
        }
        set.call(this, key, value)
      }
    })
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => trainer.evaluate(() => sessionStorage.getItem('voll')), { timeout: 20_000 }).toBe('1')
    await trainer.waitForTimeout(500)
    // Sonst gälte er beim Verlassen des Teams als hier entstanden.
    expect((await athlete(trainer)).name).toBe('')
    expect(JSON.stringify(await storeOf(trainer))).not.toContain(OWNER_NAME)
  })

  test('Testtage gehen nie hoch: sie kommen in die Sicherung', async ({ browser }) => {
    const { server, trainer } = await inTeam(browser)
    await editStore(trainer, (d) => ({ ...d, testDays: [testDay('t1')] }))
    server.pools = { ...NO_TEAM }
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await gone(trainer)
    const copies = await unsentCopies(trainer)
    expect(copies.map((c) => [c.count, c.data.testDays.map((x) => x.id)])).toEqual([[1, ['t1']]])
    // Und lassen sich zurückspielen.
    await editStore(trainer, (d) => ({ ...d, athletes: d.athletes.map((a) => ({ ...a, profile: { ...a.profile, onboardingCompletedAt: AT } })) }))
    await trainer.goto('/profil', { waitUntil: 'domcontentloaded' })
    await openRestore(trainer, copies[0].data)
    await expect(trainer.getByTestId('restore-new')).toHaveAttribute('data-count', '1')
    await trainer.getByTestId('restore-apply').click()
    await expect.poll(async () => (await storeOf(trainer)).testDays.map((x) => x.id)).toEqual(['t1'])
  })

  test('was während des Sicherns dazukommt, ist auch gesichert', async ({ browser }) => {
    const { server, trainer } = await inTeam(browser)
    await changeHere(trainer, (a) => ({ workouts: [...a.workouts, { ...workout('neu', 'Ungesendet'), createdAt: now(), updatedAt: now() }] }))
    server.pools = { ...NO_TEAM }
    // Genau zwischen dem Lesen und dem Räumen trägt jemand noch etwas ein.
    await trainer.addInitScript((entry) => {
      const put = IDBObjectStore.prototype.put
      let done = sessionStorage.getItem('dazwischen') != null
      IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
        if (!done && String(key).startsWith('unsent:')) {
          done = true
          sessionStorage.setItem('dazwischen', '1')
          const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
          d.athletes[0].workouts.push(entry)
          localStorage.setItem('kydon.data.v1', JSON.stringify(d))
        }
        return put.call(this, value, key)
      } as typeof put
    }, { ...workout('dazwischen', 'Dazwischen'), createdAt: now(), updatedAt: now() })
    await trainer.goto('/', { waitUntil: 'domcontentloaded' })
    await gone(trainer)
    expect(await trainer.evaluate(() => sessionStorage.getItem('dazwischen'))).toBe('1')
    const copies = await unsentCopies(trainer)
    expect(copies.map((c) => ids(c.data.athletes[0].workouts))).toEqual([['dazwischen', 'neu']])
  })
})

test.describe('Ins Team hinein, der eigene Bestand bleibt im eigenen Konto', () => {
  test('ohne Netz Gelöschtes und Geändertes ist vorher im eigenen Konto; Testtage bleiben gesichert', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { ...TEAM_OF_USER, [TRAINER]: TRAINER }
    const team = filledStore()
    team.athletes[0] = { ...team.athletes[0], name: OWNER_NAME, workouts: [workout('wT', 'Im Team')], results: [] }
    await syncRun((await device(browser, server, team)).page)
    const teamBefore = JSON.stringify([server.documents, server.series].map((rows) => rows.filter((r) => r.owner_id === USER)))
    const store = filledStore()
    store.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
    store.testDays = [testDay('t1')]
    const a = (await device(browser, server, store, {}, TRAINER)).page
    await syncRun(a)
    expect(server.live('workout').filter((r) => r.owner_id === TRAINER)).toHaveLength(4)
    // Ohne Abgleich: ein Training und einen Athleten löschen, eines ändern — dann dem Team beitreten.
    await a.evaluate(() => localStorage.setItem('kydon.sync.enabled', 'off'))
    await a.goto('/training', { waitUntil: 'domcontentloaded' })
    await a.getByRole('button', { name: /löschen: Erste Einheit/i }).first().click()
    await expect.poll(async () => ids((await athlete(a)).workouts)).toEqual(['w2'])
    await editStore(a, (d) => ({ ...d, athletes: [{ ...d.athletes[0], results: [], deletions: [...d.athletes[0].deletions, { area: 'results', id: 'r1', at: now(), n: 1, gone: true }] as StoredAthlete['deletions'], notes: 'zuletzt' }], deletions: [...d.deletions, { area: 'person', id: 'b2', at: now(), n: 1, gone: true }] }))
    await a.evaluate((at) => {
      const s = JSON.parse(localStorage.getItem('kydon.sync.v1')!)
      localStorage.setItem('kydon.sync.v1', JSON.stringify({ ...s, deleted: { b2: at } }))
      localStorage.setItem('kydon.sync.enabled', 'on')
      localStorage.setItem('kydon.team.carry', 'keep')
    }, now())
    server.pools = { [TRAINER]: USER }
    await syncRun(a)

    const own = server.documents.find((d) => d.owner_id === TRAINER && d.athlete_id === 'athlete-1')!.document as StoredAthlete
    expect(server.series.filter((r) => r.owner_id === TRAINER && r.athlete_id === 'athlete-1' && !r.deleted_at).map((r) => r.entry_id)).toEqual(['w2'])
    expect([own.results, own.notes]).toEqual([[], 'zuletzt'])
    expect(server.documents.find((d) => d.athlete_id === 'b2')!.deleted_at, 'der gelöschte Athlet').not.toBeNull()
    expect(ids((await athlete(a)).workouts), 'der eigene Bestand hat dieses Gerät verlassen').toEqual(['wT'])
    expect(JSON.stringify([server.documents, server.series].map((rows) => rows.filter((r) => r.owner_id === USER))), 'und ist nicht im Team').toBe(teamBefore)
    const copies = await unsentCopies(a)
    expect(copies.map((c) => [c.count, c.data.testDays.map((x) => x.id)])).toEqual([[1, ['t1']]])

    // Verlässt er das Team, kommt genau dieser Stand zurück.
    server.pools = { [TRAINER]: TRAINER }
    await syncRun(a)
    await syncRun(a)
    const back = await storeOf(a)
    expect(back.athletes.map((x) => [x.id, ids(x.workouts), ids(x.results), x.notes])).toEqual([['athlete-1', ['w2'], [], 'zuletzt']])
  })

  test('kommt der eigene Bestand nicht mehr hoch, wird noch nicht gewechselt', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [TRAINER]: TRAINER }
    const a = (await device(browser, server, filledStore(), {}, TRAINER)).page
    await syncRun(a)
    await changeHere(a, () => ({ notes: 'noch nicht oben' }))
    await a.evaluate(() => localStorage.setItem('kydon.team.carry', 'keep'))
    server.pools = { [TRAINER]: USER }
    server.faults.push({ match: (method, url) => method === 'PATCH' && url.includes('athlete_documents'), status: 500 })
    await a.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => server.faults.length, { timeout: 20_000 }).toBe(0)
    await a.waitForTimeout(1_500)
    expect((await athlete(a)).notes).toBe('noch nicht oben')
    await syncRun(a)
    expect(doc(server).notes).toBe('noch nicht oben')
    expect((await athlete(a)).notes).toBe('')
  })
})

test.describe('Zurückspielen mit einem reinen Profil', () => {
  const profileOnly = (patch: object) => {
    const a = emptyData().athletes[0]
    return { ...a, createdAt: AT, profile: { ...a.profile, onboardingCompletedAt: AT, ...patch } }
  }

  test('frisches Gerät, alles ausgewählt: der Athlet mit nur einem Profil kommt mit', async ({ browser }) => {
    const server = new FakeServer()
    const a = (await device(browser, server, blankStore())).page
    await a.goto('/profil', { waitUntil: 'domcontentloaded' })
    const file: StoredData = { ...emptyData(), athletes: [profileOnly({ sex: 'female', birthDate: '1999-04-01' }), { ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false }] }
    await openRestore(a, file)
    await expect(a.getByTestId('restore-new'), 'das Profil steht als eigener Athlet in der Vorschau').toHaveAttribute('data-count', '2')
    await a.getByTestId('restore-apply').click()
    await expect.poll(async () => (await storeOf(a)).athletes.map((x) => x.id).sort()).toEqual(['athlete-1', 'b2'])
    expect((await storeOf(a)).athletes.find((x) => x.id === 'athlete-1')!.profile).toMatchObject({ sex: 'female', birthDate: '1999-04-01' })
  })
})

test.describe('Zweitschrift nach einer Räumung', () => {
  test('sie gehört weiter dem Konto, unter dem sie entstand: ein anderes bekommt sie nicht', async ({ browser }) => {
    const server = new FakeServer()
    server.pools = { [TRAINER]: TRAINER }
    const { page: a, context } = await device(browser, server, filledStore())
    await syncRun(a)
    // Ein Schreibvorgang danach, damit die Zweitschrift den Besitzer kennt.
    await a.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    const weight = a.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    await expect.poll(async () => (await athlete(a)).diary.length).toBe(1)
    await a.waitForTimeout(2_000)
    // Der Browser räumt den localStorage; danach meldet sich ein anderes Konto an.
    await a.goto('about:blank')
    await context.unroute('**/*.supabase.co/**')
    await server.attach(context, TRAINER)
    await context.addInitScript((id) => {
      if (sessionStorage.getItem('geraeumt')) return
      sessionStorage.setItem('geraeumt', '1')
      const keep = Object.fromEntries(['kydon.locale', 'kydon.theme', 'kydon.intro', 'kydon.whatsnew.seen', 'kydon.mode', 'kydon.analytics.consent.v1', 'kydon.account.v1', 'kydon.auth'].map((k) => [k, localStorage.getItem(k)]))
      localStorage.clear()
      for (const [k, v] of Object.entries(keep)) if (v != null) localStorage.setItem(k, v)
      const auth = JSON.parse(localStorage.getItem('kydon.auth')!)
      localStorage.setItem('kydon.auth', JSON.stringify({ ...auth, user: { ...auth.user, id } }))
    }, TRAINER)
    await a.goto('/', { waitUntil: 'domcontentloaded' })
    // Sie wartet auf dem Platz ihres Kontos; das andere sieht nichts davon.
    const platz = () => a.evaluate((user) => new Promise<string>((resolve) => {
      const open = indexedDB.open('kydon')
      open.onsuccess = () => {
        const get = open.result.transaction('snapshots').objectStore('snapshots').get(`parked:${user}`)
        get.onsuccess = () => { open.result.close(); resolve(JSON.stringify(get.result ?? null)) }
      }
    }), USER)
    await expect.poll(platz, { timeout: 20_000 }).toContain('Erste Einheit')
    await a.waitForTimeout(5_000)
    expect(await a.evaluate(() => localStorage.getItem('kydon.data.v1') ?? ''), 'nichts davon offen auf dem Gerät').not.toContain('Erste Einheit')
    expect(server.documents.filter((d) => d.owner_id === TRAINER), 'nichts vom ersten Konto im zweiten').toEqual([])
    expect(server.documents.filter((d) => d.owner_id === USER)).toHaveLength(1)
    // Kommt das erste Konto zurück, ist alles wieder da.
    await context.unroute('**/*.supabase.co/**')
    await server.attach(context, USER)
    await a.evaluate((id) => {
      const auth = JSON.parse(localStorage.getItem('kydon.auth')!)
      localStorage.setItem('kydon.auth', JSON.stringify({ ...auth, user: { ...auth.user, id } }))
    }, USER)
    await a.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => a.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{"athletes":[{"workouts":[]}]}').athletes[0].workouts.length), { timeout: 20_000 }).toBe(2)
    expect(await a.evaluate(() => localStorage.getItem('kydon.sync.user'))).toBe(USER)
  })
})
