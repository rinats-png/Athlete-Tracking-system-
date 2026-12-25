import { expect, test, type Page } from '@playwright/test'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { isUntouched } from '../src/lib/store/placeholder'
import { newerMark, type DeletionMark } from '../src/domain/syncRecords'
import { buildDemoData } from '../src/data/demoSeed'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { FakeServer, TRAINER, USER, blankStore, changeHere, device, filledStore, syncRun, syncState, workout } from './syncServer'

/**
 * Der Abgleich ändert keinen Bestand, den er nicht ändern darf (Befunde 3, 4,
 * 7, 8, 9 und 11 aus docs/sprint/GEGENPRUEFUNG-ABGLEICH.md).
 *
 * Ohne Browser, wo es auf genaue Reihenfolgen ankommt (`syncKern.ts`), mit
 * Browser, wo jemand etwas sehen oder tippen soll. Beides gegen eine
 * NACHBILDUNG des Servers: sie belegt die Entscheidungen der App, nicht das
 * Verhalten der Datenbank.
 */

// Mehrere Geräte und Durchgänge je Prüffall; auf einem beschäftigten Rechner reicht die Vorgabe nicht.
test.beforeEach(() => test.setTimeout(120_000))

const NOW = '2026-12-20T10:00:00.000Z'
type Diary = StoredAthlete['diary'][number]
const day = (d: string, extra: Partial<Diary>): Diary => ({ id: `d-${d}`, day: d, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW, ...extra })
const result = (id: string): StoredAthlete['results'][number] => ({ ...filledStore().athletes[0].results[0], id, createdAt: new Date(Date.parse(NOW) + Number(id.replace(/\D/g, '')) * 1000).toISOString() })
const team = () => storeOf(person('athlete-1', 'Ich', { results: [result('r1'), result('r2')], workouts: [workout('w1', 'A'), workout('w2', 'B')] }), person('u-anna', 'Anna'))
const symptom = { id: 's1', day: '2026-12-19', items: [{ key: 'headache', severity: 2 }], note: '', createdAt: NOW, updatedAt: NOW } as StoredAthlete['health']['symptoms'][number]
const sleepOf = (server: KernServer) => server.live('diary').map((r) => (r.payload as Diary).sleepHours)
const docOf = (server: FakeServer, id: string) => server.documents.find((d) => d.athlete_id === id)?.document as StoredAthlete | undefined

async function pair(server: KernServer, store: StoredData = team()): Promise<[Geraet, Geraet]> {
  const a = await Geraet.neu(server, store)
  expect((await a.sync()).ok).toBe(true)
  const b = await Geraet.neu(server)
  expect((await b.sync()).ok).toBe(true)
  return [a, b]
}

test.describe('Derselbe Eintrag, auf zwei Geräten gelöscht (Nr. 7)', () => {
  test('von zwei Marken gilt auf beiden Seiten dieselbe', () => {
    const mark = (n: number, gone: boolean, at: string): DeletionMark => ({ area: 'results', id: 'r1', at, n, gone })
    const marks = [mark(1, true, '2026-12-20T10:00:00.000Z'), mark(1, true, '2031-01-01T00:00:00.000Z'), mark(1, true, ''), mark(1, false, '2030-01-01T00:00:00.000Z'), mark(2, false, '2020-01-01T00:00:00.000Z')]
    for (const a of marks) for (const b of marks) expect(newerMark({ ...a }, { ...b })).toEqual(newerMark({ ...b }, { ...a }))
    // Bei gleichem Zähler gilt weiter die Löschung, auch gegen eine vorgehende Uhr; sonst der Zähler.
    expect(newerMark(marks[3], marks[0])).toEqual(marks[0])
    expect(newerMark(marks[1], marks[4])).toEqual(marks[4])
  })

  for (const [name, skew] of [['zu verschiedener Zeit', 60_000], ['mit einer Uhr, die ein Jahr vorgeht', 365 * 86_400_000], ['zur selben Zeit', 0]] as const) {
    test(`danach ist Ruhe: ${name}`, async () => {
      const server = new KernServer()
      const [a, b] = await pair(server)
      for (const [d, at] of [[a, Date.parse(NOW)], [b, Date.parse(NOW) + skew]] as const) {
        d.edit('athlete-1', (x) => ({ results: x.results.filter((r) => r.id !== 'r1') }))
        // Die Marke trägt die Uhr des Geräts.
        const raw = JSON.parse(d.speicher.getItem('kydon.data.v1')!) as StoredData
        raw.athletes[0].deletions[0].at = new Date(at).toISOString()
        d.speicher.setItem('kydon.data.v1', JSON.stringify(raw))
      }
      for (let i = 0; i < 2; i++) for (const d of [a, b]) await d.sync()
      const before = server.writes.length
      for (let i = 0; i < 3; i++) for (const d of [a, b]) expect(await d.sync()).toMatchObject({ ok: true, pushed: 0 })
      expect(server.writes.slice(before)).toEqual([])
      expect(a.athlete('athlete-1')!.results.map((r) => r.id)).toEqual(['r2'])
      expect(b.athlete('athlete-1')!.deletions).toEqual(a.athlete('athlete-1')!.deletions)
    })
  }
})

test.describe('Voller Gerätespeicher (Nr. 11)', () => {
  test('der gemeinsame Stand passt nicht: nichts geht hoch, nichts geht verloren, und der Lauf sagt es', async () => {
    const server = new KernServer()
    const [other] = await pair(server, storeOf(person('u-anna', 'Anna', { workouts: [workout('w9', 'Anderswo')] })))
    const written = server.writes.length
    const a = await Geraet.neu(server, storeOf(person('u-ben', 'Ben', { workouts: Array.from({ length: 200 }, (_, i) => workout(`w-${i}`, `E${i}`)) })))
    const own = JSON.stringify(a.data)
    a.speicher.max = a.speicher.used + 1000
    for (let i = 0; i < 2; i++) expect(await a.sync()).toMatchObject({ ok: false, reason: 'storage_full', pushed: 0, seriesPushed: 0 })
    expect(JSON.stringify(a.data)).toBe(own)
    expect(server.writes).toHaveLength(written)
    // Sobald Platz ist, geht es ohne Rückfrage und ohne Doppel weiter.
    a.speicher.max = Infinity
    expect(await a.sync()).toMatchObject({ ok: true, reason: null })
    expect((await other.sync()).ok).toBe(true)
    for (const d of [a, other]) expect(d.data.athletes.map((x) => [x.name, x.workouts.length]).sort()).toEqual([['Anna', 1], ['Ben', 200]])
  })

  test('läuft er erst beim Senden voll, gilt das Gesendete später nicht als fremd', async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(person('u-ben', 'Ben', { workouts: Array.from({ length: 200 }, (_, i) => workout(`w-${i}`, `E${i}`)) })))
    a.speicher.max = a.speicher.used + 8000
    for (let i = 0; i < 2; i++) expect(await a.sync()).toMatchObject({ ok: false, reason: 'storage_full' })
    expect(server.documents).toHaveLength(1)
    a.speicher.max = Infinity
    expect(await a.sync()).toMatchObject({ ok: true, conflicts: [] })
    const b = await Geraet.neu(server)
    expect((await b.sync()).ok).toBe(true)
    for (const d of [a, b]) expect(d.athlete('u-ben')!.workouts).toHaveLength(200)
  })

  test('ein laufender Abgleich verliert beim Volllaufen nichts, egal wo der Platz ausgeht', async () => {
    const seen = new Set<string | null>()
    for (const room of [0, 1000, 8000, 16_000, 20_000, 24_000, 28_000, 60_000]) {
      const server = new KernServer()
      const [a, b] = await pair(server)
      b.edit('u-anna', () => ({ workouts: Array.from({ length: 80 }, (_, i) => workout(`n-${i}`, `N${i}`)) }))
      expect((await b.sync()).ok).toBe(true)
      a.edit('athlete-1', (x) => ({ workouts: x.workouts.filter((w) => w.id !== 'w1') }))
      a.speicher.max = a.speicher.used + room
      for (let i = 0; i < 2; i++) seen.add((await a.sync()).reason)
      a.speicher.max = Infinity
      for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      for (const d of [a, b]) {
        expect(d.athlete('u-anna')!.workouts).toHaveLength(80)
        expect(d.athlete('athlete-1')!.workouts.map((w) => w.id)).toEqual(['w2'])
      }
    }
    // Es ging beides vor: gescheitert mit Ansage, und einmal reichte der Platz.
    expect([...seen].sort()).toEqual([null, 'storage_full'].sort())
  })

  test('auf dem Bildschirm steht, was los ist und dass nichts verloren ist', async ({ browser }) => {
    const server = new FakeServer()
    const { page } = await device(browser, server, filledStore())
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'kydon.sync.base.v1' && !sessionStorage.getItem('platz')) throw new DOMException('voll', 'QuotaExceededError')
        set.call(this, key, value)
      }
    })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-testid="sync-attention"][data-kind="storageFull"]')).toBeVisible({ timeout: 30_000 })
    expect(server.writes).toEqual([])
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByTestId('sync-storage-full')).toBeVisible({ timeout: 20_000 })
    await page.evaluate(() => sessionStorage.setItem('platz', '1'))
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByTestId('sync-status')).toHaveAttribute('data-state', 'synced', { timeout: 20_000 })
    await expect(page.locator('[data-testid="sync-attention"]')).toHaveCount(0)
  })
})

test.describe('Gesundheitsbezug in Hinweisen und Entscheidungen (Nr. 8)', () => {
  const insight = (ruleId: string, at = NOW): StoredAthlete['insightState'][number] => ({ key: `${ruleId}:2026-12-19`, ruleId, ruleVersion: '1', firstSeenAt: at, lastSeenAt: at, acknowledgedAt: null, dismissedAt: null, cooldownUntil: null })
  const decision = (id: string, extra: Partial<StoredAthlete['decisions'][number]>): StoredAthlete['decisions'][number] => ({ id, decidedOn: '2026-12-19', trigger: 'other', area: 'other', observation: '', decision: 'Umfang senken', rationale: '', expected: '', reviewOn: null, actual: '', status: 'open', metric: null, createdAt: NOW, updatedAt: NOW, reviewedAt: null, ...extra })
  const near = { insightState: [insight('sleep_deviation'), insight('stale_test')], decisions: [decision('e1', { trigger: 'sleep_below_baseline', metric: { kind: 'diary', key: 'sleepHours' } }), decision('e2', { trigger: 'plateau', metric: { kind: 'test', key: 'cooper_12min' } })] }
  const rules = (a: StoredAthlete | undefined) => a?.insightState.map((s) => s.ruleId).sort()
  const leaked = (server: KernServer) => /sleep_|"sleepHours"/.test(JSON.stringify([server.documents, server.series]))
  const rowOf = (server: KernServer, id: string) => server.live('decision').find((r) => r.entry_id === id)!.payload as StoredAthlete['decisions'][number]

  test('ohne Einwilligung bleiben sie auf dem Gerät und überstehen den Abgleich', async () => {
    const server = new KernServer()
    const [a, b] = await pair(server)
    a.edit('u-anna', () => near)
    expect(await a.sync()).toMatchObject({ ok: true })
    expect(leaked(server)).toBe(false)
    expect(rules(docOf(server, 'u-anna'))).toEqual(['stale_test'])
    expect(rowOf(server, 'e2')).toMatchObject({ trigger: 'plateau', metric: { kind: 'test', key: 'cooper_12min' } })
    // Das zweite Gerät ändert dieselbe Entscheidung; hier bleibt der Anlass stehen.
    await b.sync()
    b.edit('u-anna', (x) => ({ decisions: x.decisions.map((e) => ({ ...e, decision: 'Neu', updatedAt: '2026-12-21T10:00:00.000Z' })), insightState: [...x.insightState, insight('data_incomplete')] }))
    for (const d of [b, a, b]) expect((await d.sync()).ok).toBe(true)
    expect(rules(a.athlete('u-anna'))).toEqual(['data_incomplete', 'sleep_deviation', 'stale_test'])
    expect(a.athlete('u-anna')!.decisions[0]).toMatchObject({ decision: 'Neu', trigger: 'sleep_below_baseline', metric: { key: 'sleepHours' } })
    expect(b.athlete('u-anna')!.decisions[0]).toMatchObject({ decision: 'Neu', trigger: 'other', metric: null })
    const quiet = server.writes.length
    for (const d of [a, b]) expect((await d.sync()).ok).toBe(true)
    expect(server.writes).toHaveLength(quiet)
  })

  test('wer nicht eingewilligt hat, sieht und löscht sie im Team nicht; ein Widerruf räumt sie', async () => {
    const server = new KernServer()
    server.pools = { [USER]: USER, [TRAINER]: USER }
    server.consentOf(USER, true)
    const owner = await Geraet.neu(server, team())
    owner.edit('u-anna', () => near)
    await owner.sync()
    expect(rules(docOf(server, 'u-anna'))).toEqual(['sleep_deviation', 'stale_test'])
    const trainer = await Geraet.neu(server, null, TRAINER)
    await trainer.sync()
    expect(rules(trainer.athlete('u-anna'))).toEqual(['stale_test'])
    expect(trainer.athlete('u-anna')!.decisions[0]).toMatchObject({ trigger: 'other', metric: null })
    trainer.edit('u-anna', (x) => ({ notes: 'Vom Trainer', decisions: x.decisions.map((e) => ({ ...e, decision: 'Vom Trainer', updatedAt: '2026-12-21T10:00:00.000Z' })) }))
    expect((await trainer.sync()).ok).toBe(true)
    expect(rules(docOf(server, 'u-anna'))).toEqual(['sleep_deviation', 'stale_test'])
    expect(rowOf(server, 'e1')).toMatchObject({ decision: 'Vom Trainer', trigger: 'sleep_below_baseline', metric: { key: 'sleepHours' } })
    await owner.sync()
    server.consentOf(USER, false)
    expect((await owner.sync()).ok).toBe(true)
    expect(leaked(server)).toBe(false)
    expect(rules(owner.athlete('u-anna'))).toEqual(['sleep_deviation', 'stale_test'])
    expect(owner.athlete('u-anna')!.decisions[0]).toMatchObject({ decision: 'Vom Trainer', trigger: 'sleep_below_baseline' })
  })
})

test.describe('Geräumt wird je Widerruf, nicht je Gerät (Nr. 4)', () => {
  /** Inhaber mit zwei Geräten und eine Trainerin, beide mit Einwilligung. */
  async function setup() {
    const server = new KernServer()
    server.pools = { [USER]: USER, [TRAINER]: USER }
    server.consentOf(USER, true)
    server.consentOf(TRAINER, true)
    const store = team()
    store.athletes[1].diary = [day('2026-12-01', { sleepHours: 6, note: 'alt' })]
    const [one, two] = await pair(server, store)
    const trainer = await Geraet.neu(server, null, TRAINER)
    await trainer.sync()
    expect(trainer.athlete('u-anna')!.diary).toHaveLength(1)
    return { server, one, two, trainer }
  }
  const enter = (trainer: Geraet) =>
    trainer.edit('u-anna', (x) => ({ diary: [...x.diary, day('2026-12-10', { sleepHours: 7.5, stress: 3, note: 'x' })], biometrics: [{ id: 'b1', measuredOn: '2026-12-10', bodyWeightKg: 60, bodyFatPercent: 14, restingHr: 48, createdAt: NOW }] }))

  test('ein zweites und ein neues Gerät des Inhabers lassen spätere Angaben der Trainerin stehen', async () => {
    const { server, one, two, trainer } = await setup()
    server.consentOf(USER, false)
    expect((await one.sync()).ok).toBe(true)
    expect(sleepOf(server)).toEqual([null])
    await trainer.sync()
    enter(trainer)
    expect((await trainer.sync()).ok).toBe(true)
    const three = await Geraet.neu(server)
    for (const d of [two, three, one, two]) expect((await d.sync()).ok).toBe(true)
    expect(sleepOf(server)).toEqual([null, 7.5])
    expect(docOf(server, 'u-anna')!.biometrics[0]).toMatchObject({ bodyFatPercent: 14, restingHr: 48 })
    // Ohne Einwilligung kommen sie auch nicht auf die Geräte des Inhabers.
    for (const d of [one, two, three]) expect(d.athlete('u-anna')!.diary.find((e) => e.day === '2026-12-10')).toMatchObject({ sleepHours: null, stress: null })
    expect((await trainer.sync()).ok).toBe(true)
    expect(trainer.athlete('u-anna')!.diary.find((e) => e.day === '2026-12-10')).toMatchObject({ sleepHours: 7.5, stress: 3 })
    // Auch ein Eintrag, den ein Gerät des Inhabers daneben ändert, behält sie.
    two.edit('u-anna', (x) => ({ diary: x.diary.map((e) => ({ ...e, note: 'geändert', updatedAt: '2026-12-21T10:00:00.000Z' })) }))
    expect((await two.sync()).ok).toBe(true)
    expect(sleepOf(server)).toEqual([null, 7.5])
  })

  test('was geräumt ist, schickt das Gerät der Trainerin nicht wieder, auch wenn sie am selben Tag etwas anderes eintrug; ihr Eigenes bleibt', async () => {
    const { server, one, trainer } = await setup()
    trainer.edit('u-anna', (x) => ({ diary: x.diary.map((e) => ({ ...e, note: 'von ihr', stress: 4, updatedAt: '2026-12-21T10:00:00.000Z' })) }))
    server.consentOf(USER, false)
    expect((await one.sync()).ok).toBe(true)
    for (const d of [trainer, one, trainer]) expect((await d.sync()).ok).toBe(true)
    const there = server.live('diary')[0].payload as Diary
    expect([there.sleepHours, there.stress, there.note]).toEqual([null, 4, 'von ihr'])
    expect(JSON.stringify(there), 'auch nicht in den Listen').not.toContain('sleepHours":{')
    expect(trainer.athlete('u-anna')!.diary[0]).toMatchObject({ sleepHours: null, stress: 4 })
    expect(one.athlete('u-anna')!.diary[0], 'beim Inhaber bleibt er auf dem Gerät').toMatchObject({ sleepHours: 6, note: 'von ihr' })
  })

  test('nach neuer Einwilligung räumt der nächste Widerruf wieder', async () => {
    const { server, one, two, trainer } = await setup()
    server.consentOf(USER, false)
    await one.sync()
    server.consentOf(USER, true)
    await trainer.sync()
    enter(trainer)
    for (const d of [trainer, one, two]) await d.sync()
    expect(sleepOf(server)).toEqual([6, 7.5])
    server.consentOf(USER, false)
    // Diesmal räumt das andere Gerät: geräumt ist geräumt, egal wo.
    expect((await two.sync()).ok).toBe(true)
    expect(sleepOf(server)).toEqual([null, null])
  })

  for (const what of ['push_series', 'athlete_documents'] as const) {
    test(`kommt der Widerruf mitten in einen Abgleich, bleibt davon nichts im Konto (${what})`, async () => {
      const { server, one, two, trainer } = await setup()
      two.edit('u-anna', (x) => ({ diary: [...x.diary, day('2026-12-15', { sleepHours: 5, note: 'mitten drin' })], profile: { ...x.profile, restingHr: 51 } }))
      // Gerät zwei hat die Einwilligung schon gelesen; vor seinem Schreiben räumt Gerät eins, dann bricht die Verbindung ab.
      let withdrawn = false
      const request = server.request.bind(server)
      server.request = async (user, input, init) => {
        const url = typeof input === 'string' ? input : input.url
        if (!withdrawn && user === USER && init?.method !== 'GET' && url.includes(what)) {
          withdrawn = true
          server.consentOf(USER, false)
          expect((await one.sync()).ok).toBe(true)
          two.plan = (_n, method) => (method === 'GET' ? 'offline' : undefined)
        }
        return request(user, input, init)
      }
      await two.sync()
      expect(withdrawn).toBe(true)
      expect([sleepOf(server), docOf(server, 'u-anna')!.profile.restingHr]).toEqual([[null, 5], what === 'push_series' ? null : 51])
      two.plan = null
      if (what === 'athlete_documents') expect((await two.sync()).ok).toBe(true)
      await trainer.sync()
      enter(trainer)
      expect((await trainer.sync()).ok).toBe(true)
      expect((await two.sync()).ok).toBe(true)
      // Was die Trainerin danach eingetragen hat, steht noch da; der Nachzügler nicht.
      expect(sleepOf(server).filter((v) => v != null)).toEqual([7.5])
      expect(docOf(server, 'u-anna')!.biometrics[0]).toMatchObject({ restingHr: 48 })
      expect(docOf(server, 'u-anna')!.profile.restingHr).toBeNull()
      expect(two.athlete('u-anna')!.diary.find((e) => e.day === '2026-12-15')).toMatchObject({ sleepHours: 5 })
      expect(two.athlete('u-anna')!.profile.restingHr).toBe(51)
    })
  }

  test('ein Räumen, das abbricht, gilt nicht als erledigt', async () => {
    const { server, one, two } = await setup()
    server.consentOf(USER, false)
    one.n = 0
    one.plan = (_n, _method, url) => (url.includes('push_series') ? 'offline' : undefined)
    expect((await one.sync()).ok).toBe(false)
    expect((await two.sync()).ok).toBe(true)
    expect(sleepOf(server)).toEqual([null])
  })

  test('kennt die Datenbank die Spalte noch nicht, räumt jedes Gerät einmal wie bisher', async () => {
    const { server, one, two } = await setup()
    server.consentOf(USER, false)
    for (const row of server.consent) delete row.cleared_withdrawal
    for (const d of [one, two, one]) expect((await d.sync()).ok).toBe(true)
    expect(sleepOf(server)).toEqual([null])
    expect(server.consent[0]).not.toHaveProperty('cleared_withdrawal')
  })

  test('im Team bleibt offen, dass der eigene Bestand noch nicht geräumt ist', async () => {
    const { server, trainer } = await setup()
    expect(trainer.k.removalOpen()).toBeNull()
    server.consentOf(TRAINER, false)
    expect((await trainer.sync()).ok).toBe(true)
    expect(trainer.k.removalOpen()).toBe('team')
    // Der Widerruf der Trainerin löscht im Bestand des Inhabers nichts.
    expect(sleepOf(server)).toEqual([6])
    server.pools[TRAINER] = TRAINER
    expect((await trainer.sync()).ok).toBe(true)
    expect(trainer.k.removalOpen()).toBeNull()
  })

  test('das Profil sagt nicht «Alles abgeglichen», solange der Server die Löschung nicht bestätigt hat', async ({ browser }) => {
    const server = new FakeServer()
    const store = team()
    store.athletes[1].profile.restingHr = 50
    const { page } = await device(browser, server, store)
    server.consent.push({ user_id: USER, version: '2026-10-13', kind: 'self', granted_at: NOW, withdrawn_at: null, age_confirmed: true, cleared_withdrawal: null })
    await syncRun(page, '/profil')
    const status = page.getByTestId('sync-status')
    await expect(status).toHaveAttribute('data-state', 'synced', { timeout: 20_000 })
    expect(docOf(server, 'u-anna')!.profile.restingHr).toBe(50)
    const refuse = { match: (method: string, url: string) => method === 'PATCH' && url.includes('athlete_documents'), status: 414 }
    server.faults.push(...Array.from({ length: 20 }, () => ({ ...refuse })))
    await page.getByTestId('sensitive-withdraw').click()
    await expect(page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'withdrawn', { timeout: 20_000 })
    await expect(status).toHaveAttribute('data-state', 'removal', { timeout: 20_000 })
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByTestId('sync-failed')).toBeVisible({ timeout: 20_000 })
    await expect(status).not.toContainText('Alles abgeglichen')
    await expect(page.getByTestId('sync-removal')).toContainText('gesundheitsnahe Angaben')
    await expect(page.getByTestId('sensitive-removal')).toBeVisible()
    expect(docOf(server, 'u-anna')!.profile.restingHr).toBe(50)
    server.faults = []
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(status).toHaveAttribute('data-state', 'synced', { timeout: 20_000 })
    await expect(page.getByTestId('sensitive-removal')).toHaveCount(0)
    expect(docOf(server, 'u-anna')!.profile.restingHr).toBeNull()
  })
})

test.describe('Anderswo gelöscht, hier nie Übertragenes (Nr. 9)', () => {
  async function deletedElsewhere(server = new KernServer()) {
    const [a, b] = await pair(server)
    a.edit('u-anna', (x) => ({ health: { ...x.health, symptoms: [symptom] }, diary: [day('2026-12-19', { sleepHours: 7.5, note: 'gesendet' })] }))
    expect((await a.sync()).ok).toBe(true)
    await b.sync()
    b.removeAthlete('u-anna')
    expect((await b.sync()).ok).toBe(true)
    return { server, a, b }
  }

  test('es kommt in die Sicherung, dann erst geht der Athlet', async () => {
    const { server, a } = await deletedElsewhere()
    expect(await a.sync()).toMatchObject({ ok: true, conflicts: [] })
    expect(a.athlete('u-anna')).toBeUndefined()
    const copies = a.k.readUnsent(USER)
    expect(copies).toHaveLength(1)
    expect(copies[0]).toMatchObject({ deleted: { id: 'u-anna', name: 'Anna' } })
    const kept = (await a.k.unsentData(copies[0].at))!
    expect(kept.athletes.map((x) => x.name)).toEqual(['Anna'])
    expect(kept.athletes[0].health.symptoms).toHaveLength(1)
    expect(kept.athletes[0].diary.map((e) => e.sleepHours)).toEqual([7.5])
    // Weitere Läufe legen nichts dazu, und im Konto bleibt er gelöscht.
    for (let i = 0; i < 2; i++) expect((await a.sync()).ok).toBe(true)
    expect(a.k.readUnsent(USER)).toHaveLength(1)
    expect(docOf(server, 'u-anna')).toEqual({})
    expect(/7\.5/.test(JSON.stringify(server.series))).toBe(false)
  })

  test('lässt es sich nicht sichern, bleibt der Athlet hier', async () => {
    const { a } = await deletedElsewhere()
    a.fenster.__voll = true
    for (let i = 0; i < 2; i++) expect(await a.sync()).toMatchObject({ ok: false, reason: 'storage_full' })
    expect(a.athlete('u-anna')!.health.symptoms).toHaveLength(1)
    a.fenster.__voll = false
    expect((await a.sync()).ok).toBe(true)
    expect(a.athlete('u-anna')).toBeUndefined()
    expect(a.k.readUnsent(USER)).toHaveLength(1)
  })

  test('mit Einwilligung ist alles oben: nur, was nie hochgeht, wird gesichert', async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const { a } = await deletedElsewhere(server)
    expect((await a.sync()).ok).toBe(true)
    const [copy] = a.k.readUnsent(USER)
    const kept = (await a.k.unsentData(copy.at))!.athletes[0]
    expect(kept.health.symptoms).toHaveLength(1)
    expect(kept.diary).toEqual([])
  })

  test('war alles übertragen, verschwindet er wie bisher ohne Meldung', async () => {
    const server = new KernServer()
    const [a, b] = await pair(server)
    b.removeAthlete('u-anna')
    await b.sync()
    expect((await a.sync()).ok).toBe(true)
    expect(a.athlete('u-anna')).toBeUndefined()
    expect(a.k.readUnsent(USER)).toEqual([])
  })

  const sleeps = (d: Geraet) => [...d.ablage.values()].map((v) => (v as StoredData).athletes.flatMap((x) => x.diary.map((e) => e.sleepHours)))

  for (const [what, leave] of [['geleert', (d: Geraet) => { d.speicher.clear(); d.ablage.clear(); d.speicher.setItem('kydon.data.v1', JSON.stringify(d.k.emptyData())) }], ['abgemeldet', (d: Geraet) => d.speicher.removeItem('kydon.auth')]] as const) {
    test(`wird das Gerät während des Sicherns ${what}, bleibt davon nichts auf ihm liegen`, async () => {
      const server = new KernServer()
      const people = ['u1', 'u2'].map((id) => person(id, `Person ${id}`, { diary: [day('2026-12-19', { sleepHours: 7.5, note: 'gesendet' })] }))
      const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A')] }), ...people))
      expect((await a.sync()).ok).toBe(true)
      for (const { id } of people) server.bury(id)
      // Im zweiten Tab: erst alle Schlüssel, dann die Ablage — das laufende Schreiben kommt danach.
      const set = a.ablage.set.bind(a.ablage)
      let left = 0
      a.ablage.set = (k, v) => {
        if (left++ === 0) leave(a)
        return set(k, v)
      }
      expect((await a.sync()).ok).toBe(false)
      expect(left).toBe(1)
      expect([...a.ablage.keys()]).toEqual([])
      expect(JSON.parse(a.speicher.getItem('kydon.unsent.v1') ?? '[]')).toEqual([])
      // Abgemeldet sind sie noch da, nur nicht doppelt.
      expect(a.data.athletes.map((x) => x.name)).toEqual(what === 'geleert' ? [''] : ['Ich', 'Person u1', 'Person u2'])
    })
  }

  test('zurückgeholt und noch einmal gelöscht: die erste Sicherung bleibt neben der zweiten', async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A')] }), person('u-anna', 'Anna', { diary: [day('2026-12-19', { sleepHours: 7.5, note: 'gesendet' })] })))
    expect((await a.sync()).ok).toBe(true)
    const row = () => server.documents.find((d) => d.athlete_id === 'u-anna')!
    const document = structuredClone(row().document)
    server.bury('u-anna')
    expect((await a.sync()).ok).toBe(true)
    expect(sleeps(a)).toEqual([[7.5]])
    // Anderswo zurückgeholt, hier weitergeführt, anderswo wieder gelöscht.
    server.stamp(Object.assign(row(), { deleted_at: null, document, device_id: 'fremd' }))
    expect((await a.sync()).ok).toBe(true)
    a.edit('u-anna', (x) => ({ diary: [...x.diary, day('2026-12-21', { sleepHours: 5, note: 'neu' })] }))
    expect((await a.sync()).ok).toBe(true)
    server.bury('u-anna')
    expect((await a.sync()).ok).toBe(true)
    expect(a.athlete('u-anna')).toBeUndefined()
    expect(sleeps(a)).toEqual([[7.5], [5]])
    expect(a.k.readUnsent(USER)).toHaveLength(2)
  })

  test('dieselbe Kennung in zwei Beständen sind zwei Personen: keine Sicherung verdrängt die andere', async () => {
    const server = new KernServer()
    const owner = await Geraet.neu(server, storeOf(person('athlete-1', 'Inhaber', { workouts: [workout('w1', 'A')] }), person('u9', 'Rest', { workouts: [workout('w9', 'R')] })))
    expect((await owner.sync()).ok).toBe(true)
    const bury = (pool: string) => {
      server.stamp(Object.assign(server.documents.find((d) => d.owner_id === pool && d.athlete_id === 'athlete-1')!, { deleted_at: server.now(), document: {}, device_id: 'fremd' }))
      for (const r of server.series.filter((x) => x.owner_id === pool && x.athlete_id === 'athlete-1')) server.stamp(Object.assign(r, { deleted_at: server.now(), payload: {} }))
    }
    server.pools[TRAINER] = USER
    const t = await Geraet.neu(server, null, TRAINER)
    expect((await t.sync()).ok).toBe(true)
    t.edit('athlete-1', (x) => ({ diary: [...x.diary, day('2026-12-18', { sleepHours: 4.25, note: 'gesendet' })] }))
    expect((await t.sync()).ok).toBe(true)
    bury(USER)
    expect((await t.sync()).ok).toBe(true)
    // Zurück im eigenen Bestand: dort ist `athlete-1` die Trainerin selbst.
    server.pools[TRAINER] = TRAINER
    expect((await t.sync()).ok).toBe(true)
    t.act((d) => ({ ...d, athletes: [person('athlete-1', 'Trainerin', { workouts: [workout('t1', 'T')], diary: [day('2026-12-20', { sleepHours: 8.5, note: 'gesendet' })] }), person('u8', 'X', { workouts: [workout('w8', 'X')] })] }))
    expect((await t.sync()).ok).toBe(true)
    bury(TRAINER)
    expect((await t.sync()).ok).toBe(true)
    expect(t.data.athletes.map((x) => x.name)).toEqual(['X'])
    expect(sleeps(t).flat()).toEqual([4.25, 8.5])
    expect(t.k.readUnsent(TRAINER)).toHaveLength(2)
  })

  test('das Profil sagt, von wem die Sicherung ist und warum es sie gibt', async ({ browser }) => {
    const server = new FakeServer()
    const store = team()
    store.athletes[1].health = { ...store.athletes[1].health, symptoms: [symptom] }
    const { page } = await device(browser, server, store)
    await syncRun(page)
    server.bury('u-anna')
    await syncRun(page, '/profil')
    const copy = page.getByTestId('sync-unsent')
    await expect(copy).toBeVisible({ timeout: 20_000 })
    await expect(copy).toContainText('Anna')
    await expect(copy).toContainText('gelöscht')
    await expect(page.locator('[data-testid="sync-attention"][data-kind="unsentDeleted"]')).toBeVisible()
    const file = page.waitForEvent('download')
    await copy.getByRole('button', { name: 'Als Datei speichern' }).click()
    expect((await file).suggestedFilename()).toMatch(/\.json$/)
  })
})

test.describe('Beispieldaten (Nr. 3)', () => {
  const store = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))

  test('im eigenen Bestand gibt es keinen Weg mehr, sie darüberzuladen', async ({ browser }) => {
    const own = blankStore()
    own.athletes[0].workouts = [workout('w1', 'Noch nicht gesendet')]
    const { page } = await device(browser, new FakeServer(), own, { 'kydon.sync.enabled': '0' })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('sync-panel')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Demodaten laden')).toHaveCount(0)
    expect((await store(page)).athletes[0].workouts).toHaveLength(1)
  })

  test('die Demo ersetzt keinen Bestand, in dem schon etwas steht', async ({ browser }) => {
    const own = blankStore()
    own.athletes[0].workouts = [workout('w1', 'Nur ein Training, kein Ergebnis')]
    const server = new FakeServer()
    const { page } = await device(browser, server, own, { 'kydon.mode': 'demo' })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('navigation').first()).toBeVisible({ timeout: 30_000 })
    expect((await store(page)).athletes.map((a) => [a.id, a.workouts.map((w) => w.id)])).toEqual([['athlete-1', ['w1']]])
    // In einen leeren Bestand kommen sie wie bisher — und von dort in kein Konto.
    const { page: empty } = await device(browser, server, blankStore(), { 'kydon.mode': 'demo' })
    await empty.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(empty.getByRole('navigation').first()).toBeVisible({ timeout: 30_000 })
    await expect.poll(async () => (await store(empty)).athletes.map((a) => a.id)).toEqual(['demo-athlete'])
    expect(server.writes).toEqual([])
  })

  test('auch Ernährungsziele, Schwellen und Höchstalter sind schon etwas', () => {
    const blank = emptyData()
    const parsed = parseStoredData(JSON.parse(JSON.stringify(blank))).data!
    expect(isUntouched(blank)).toBe(true)
    expect(isUntouched(parsed)).toBe(true)
    expect(isUntouched(blankStore()), 'nur eingerichtet').toBe(true)
    const a = parsed.athletes[0]
    const patches: Partial<StoredAthlete>[] = [
      { nutrition: { ...a.nutrition, pal: 1.8 } },
      { cockpit: { ...a.cockpit, sleepDropPct: 20 } },
      { coachMaxAge: { defaultDays: 90, perTest: {} } },
      { diaryFields: ['steps'] as unknown as StoredAthlete['diaryFields'] },
      { shareCheckins: true },
      { archived: true },
      { health: { ...a.health, trainingKcalPerDay: 400 } },
      { insightState: [{}] as unknown as StoredAthlete['insightState'] },
    ]
    for (const patch of patches) expect(isUntouched({ ...parsed, athletes: [{ ...a, ...patch }] }), Object.keys(patch)[0]).toBe(false)
  })

  test('liegen sie noch in einem eigenen Bestand, gehen sie nicht ins Konto — auch nicht als «offen»', async () => {
    const server = new KernServer()
    const demo = buildDemoData()
    const a = await Geraet.neu(server, { ...demo, athletes: [person('athlete-1', 'Ich', { workouts: [workout('w1', 'Echt')] }), ...demo.athletes] })
    expect(await a.sync()).toMatchObject({ ok: true })
    expect(server.documents.map((d) => d.athlete_id)).toEqual(['athlete-1'])
    expect(server.series.map((r) => r.athlete_id)).toEqual(['athlete-1'])
    expect(a.k.countPending(a.data)).toBe(0)
    expect(a.athlete('demo-athlete')!.results.length).toBeGreaterThan(0)
    // Was jemand dort selbst gemessen hat, ist kein Beispiel mehr und wird gesichert.
    a.edit('demo-athlete', (x) => ({ results: [{ ...result('r9'), createdAt: new Date(Date.now() + 1000).toISOString() }, ...x.results] }))
    expect(await a.sync()).toMatchObject({ ok: true })
    expect(server.documents.map((d) => d.athlete_id)).toContain('demo-athlete')
  })
})

test.describe('Der gemeinsame Stand ist verloren', () => {
  /** Mit Einwilligung abgeglichen, dann eine Einheit gelöscht — noch nicht gesendet —, und der Stand ging mit einer Räumung verloren. */
  async function lost(cleared: boolean) {
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A'), workout('w2', 'B')], diary: [day('2026-12-19', { sleepHours: 7, note: 'alt' })] })))
    expect((await a.sync()).ok).toBe(true)
    a.edit('athlete-1', (x) => ({ workouts: x.workouts.filter((w) => w.id !== 'w1') }))
    if (cleared) {
      // Ein anderes Gerät hat widerrufen und geräumt.
      server.consentOf(USER, false)
      const consent = server.consent.find((c) => c.user_id === USER)!
      consent.cleared_withdrawal = consent.withdrawn_at
    }
    a.speicher.removeItem('kydon.sync.base.v1')
    a.speicher.setItem('kydon.sync.epoch', 'neu')
    return { server, a }
  }

  for (const cleared of [false, true]) {
    test(`eine ungesendete Löschung fragt, statt still zurückzukommen${cleared ? ' — auch wenn der Lauf zuerst Nachzügler räumt' : ''}`, async () => {
      const { server, a } = await lost(cleared)
      const report = await a.sync()
      expect(report).toMatchObject({ ok: false, conflicts: ['athlete-1'] })
      expect(a.athlete('athlete-1')!.workouts.map((w) => w.id)).toEqual(['w2'])
      expect(a.conflicts.map((c) => `${c.area}/${c.id}`)).toEqual(['workouts/w1'])
      if (cleared) expect(sleepOf(server)).toEqual([null])
    })
  }

  test('auch ein älterer Tag im Tagebuch überschreibt dann nichts', async () => {
    const { server, a } = await lost(true)
    const { felder: _ohne, ...payload } = server.live('diary')[0].payload as Diary & { felder: unknown }
    // Eine App ohne Listen, über den Weg, auf dem der Auslöser der Datenbank läuft.
    await server.request(USER, `https://x.supabase.co/rest/v1/athlete_series?owner_id=eq.${USER}&entry_id=eq.${payload.id}`, { method: 'PATCH', body: JSON.stringify({ payload: { ...payload, note: 'anderswo neuer', updatedAt: '2026-12-21T10:00:00.000Z' }, device_id: 'fremd' }) })
    a.edit('athlete-1', (x) => ({ diary: x.diary.map((e) => ({ ...e, note: 'hier' })) }))
    await a.sync()
    // Beide Fassungen stehen im Konto, und ein Mensch wird gefragt.
    const { felder } = server.live('diary')[0].payload as { felder?: Record<string, { live: { v: unknown }[] }> }
    expect(felder!.note.live.map((e) => e.v)).toEqual(expect.arrayContaining(['anderswo neuer', 'hier']))
    expect(a.conflicts.filter((c) => c.area === 'diary').map((c) => c.fields)).toEqual([['note']])
  })
})

test('Beitritt mit «mitnehmen»: wird das Gerät geleert, während der eigene Bestand noch hochgeht, schreibt der Lauf nichts mehr', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { profile: { ...person('x', '').profile, restingHr: 51 }, workouts: [workout('w1', 'A')] })))
  expect((await a.sync()).ok).toBe(true)
  a.edit('athlete-1', () => ({ workouts: [workout('w1', 'A'), workout('w2', 'B')] }))
  server.consentOf(USER, false)
  server.pools[USER] = TRAINER
  a.speicher.setItem('kydon.team.carry', 'carry')
  const request = server.request.bind(server)
  let wiped = false
  server.request = async (user, input, init) => {
    const answer = await request(user, input, init)
    if (!wiped && String(init?.body ?? '').includes('cleared_withdrawal')) {
      wiped = true
      a.speicher.clear()
      a.speicher.setItem('kydon.data.v1', JSON.stringify(a.k.emptyData()))
    }
    return answer
  }
  expect((await a.sync()).ok).toBe(false)
  expect(wiped).toBe(true)
  expect(Array.from({ length: a.speicher.length }, (_, i) => a.speicher.key(i)!).filter((k) => k.startsWith('kydon.sync'))).toEqual([])
})

test('Zwei Geräte löschen denselben Eintrag: auch in der App ist danach Ruhe', async ({ browser }) => {
  const server = new FakeServer()
  const a = await device(browser, server, filledStore())
  await syncRun(a.page)
  const b = await device(browser, server, blankStore())
  await syncRun(b.page)
  for (const { page } of [a, b]) await changeHere(page, () => ({ results: [], deletions: [{ area: 'results', id: 'r1', at: new Date().toISOString(), n: 1, gone: true }] as StoredAthlete['deletions'] }))
  for (let i = 0; i < 2; i++) for (const { page } of [a, b]) await syncRun(page)
  const before = server.writes.length
  for (const { page } of [a, b]) await syncRun(page)
  expect(server.writes.slice(before)).toEqual([])
  expect((await syncState(a.page)).conflicts).toEqual([])
})
