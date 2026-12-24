import { expect, test, type Route } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { trainerDeleted } from '../src/domain/trainerDeleted'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { withdrawnSince } from '../src/lib/supabase/healthWithdrawal'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER, type Row } from './syncServer'

/**
 * Die Schnittstellen des Serverschutzes, wie die App sie benutzt: Widerruf der Zweitschrift mit Nachweis, geleerte Vermerke,
 * von Trainern Gelöschtes. NACHBILDUNG; massgeblich sind die Migrationen, gegen den echten Stapel prüft `real/schnittstellen.mjs`.
 */
class MitSchutz extends KernServer {
  widerruf: { athlete_id: string; withdrawn_at: string; lifted_at: string | null }[] = []
  rufe: { name: string; args: Row }[] = []
  antwort: Record<string, unknown> = {}
  vorDemLoeschen: () => Promise<void> | void = () => undefined
  /** Wie `zz_tombstone`: Ein direkt gesetzter Vermerk verliert seinen Inhalt sofort. */
  override stamp(row: Row): Row {
    if (row.deleted_at && !row.erased && row.entry_id && 'payload' in row && !('kind' in row)) row.payload = 'v1.'
    return super.stamp(row)
  }
  /** Wessen Dokument der Server gerade nur vom Inhaber ändern lässt. */
  nurInhaber = ''
  protected override async handle(route: Route, user: string) {
    if (this.nurInhaber && route.request().method() === 'PATCH' && route.request().url().includes('/athlete_documents') && route.request().url().includes(`athlete_id=eq.${this.nurInhaber}`)) return route.fulfill({ status: 403, body: JSON.stringify({ code: 'PT403', message: 'Nur der Inhaber', hint: 'owner_only' }) })
    const req = route.request()
    const name = /\/rpc\/(\w+)$/.exec(new URL(req.url()).pathname)?.[1] ?? ''
    const json = (status: number, body: unknown) => route.fulfill({ status, body: JSON.stringify(body) })
    const mine = (id: string) => this.health.filter((h) => h.owner_id === user && h.athlete_id === id)
    if (req.method() === 'POST' && ['my_health_state', 'reopen_health_entries', 'withdraw_health', 'allow_health', 'delete_health_entries', ...Object.keys(this.antwort)].includes(name)) {
      const args = (req.postDataJSON() ?? {}) as Row
      if (name !== 'my_health_state') this.rufe.push({ name, args })
      if (name in this.antwort) return json(200, this.antwort[name])
      if (name === 'my_health_state') {
        const ids = [...new Set(this.health.filter((h) => h.owner_id === user).map((h) => String(h.athlete_id)))]
        return json(200, { persons: ids.map((id) => ({ athlete_id: id, live: mine(id).filter((h) => !h.deleted_at).length, deleted: 0, shares: 0 })), withdrawals: this.widerruf, deletions: [] })
      }
      if (name === 'withdraw_health') {
        this.health = this.health.filter((h) => h.owner_id !== user)
        this.widerruf = [{ athlete_id: '', withdrawn_at: this.now(), lifted_at: null }]
        return json(200, { status: 'ok', withdrawn_at: this.widerruf[0].withdrawn_at, entries: 1, shares: 0, remaining: 0 })
      }
      if (name === 'allow_health') {
        if (this.widerruf[0].withdrawn_at !== args.p_seen) return json(200, { status: 'withdrawn', withdrawn_at: this.widerruf[0].withdrawn_at })
        this.widerruf[0].lifted_at = this.now()
        return json(200, { status: 'ok' })
      }
      if (name === 'reopen_health_entries') {
        this.health = this.health.filter((h) => !(h.owner_id === user && h.athlete_id === args.p_athlete_id && (args.p_ids as string[]).includes(String(h.entry_id)) && h.erased))
        return json(200, { status: 'ok' })
      }
      await this.vorDemLoeschen()
      for (const { id, payload } of args.p_entries as { id: string; payload: string }[]) for (const h of mine(String(args.p_athlete_id))) if (h.entry_id === id) this.stamp(Object.assign(h, { payload, deleted_at: this.now(), erased: true }))
      return json(200, { status: 'ok', deleted: 1 })
    }
    if (req.method() !== 'GET' && req.method() !== 'DELETE' && req.url().includes('/health_entries') && this.widerruf.some((w) => !w.lifted_at)) return json(403, { code: 'PT403', message: 'Der Widerruf gilt weiter', details: 'health', hint: 'consent_withdrawn' })
    return super.handle(route, user)
  }
}

let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const now = () => new Date().toISOString()
const lab = (id: string): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: now(), updatedAt: now() }) as StoredLabEntry
const tut = (g: Geraet, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now()) }))
const labs = (g: Geraet) => g.athlete('athlete-1')!.health.labs.map((l) => l.id)
async function zwei() {
  const server = new MitSchutz()
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  tut(a, (h) => ({ ...grantConsent(h, 'lab', now()), labs: [lab('l1')] }))
  await a.sync()
  expect((await a.syncHealth(key)).ok).toBe(true)
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  await b.sync()
  expect((await b.syncHealth(key)).ok).toBe(true)
  expect(labs(b)).toEqual(['l1'])
  return { server, a, b }
}

test('Zweitschrift widerrufen: der Server ist leer, kein Gerät verliert etwas, und keines lädt wieder hoch', async () => {
  const { server, a, b } = await zwei()
  expect(await a.k.dropHealthOnServer()).toBe(true)
  expect(server.health).toEqual([])
  for (const g of [b, a, b]) {
    tut(g, (h) => ({ ...h, labs: [...h.labs, lab(`neu-${h.labs.length}`)] }))
    expect(await g.syncHealth(key)).toMatchObject({ ok: false, reason: 'withdrawn' })
    expect(labs(g)).toContain('l1')
  }
  expect(server.health).toEqual([])
  const proof = (await b.k.readHealthProof())!
  expect([proof.live, proof.shares, proof.at]).toEqual([0, 0, server.widerruf[0].withdrawn_at])
})

test('wieder erlauben gilt nur für den Widerruf, der auf dem Bildschirm stand; danach ist alles wieder da', async () => {
  const { server, a, b } = await zwei()
  await a.k.dropHealthOnServer()
  expect(await b.k.allowHealth('2026-12-01T00:00:00.000Z')).toBe(false)
  expect((await b.syncHealth(key)).reason).toBe('withdrawn')
  expect(await b.k.allowHealth(server.widerruf[0].withdrawn_at)).toBe(true)
  for (const g of [b, a, b]) await g.syncHealth(key)
  expect((await a.syncHealth(key)).ok).toBe(true)
  expect([labs(a), labs(b)]).toEqual([['l1'], ['l1']])
  expect(server.health.filter((h) => !h.deleted_at).length).toBe(2)
})

test('der Widerruf kommt mitten im Lauf: abgewiesen, gemeldet, nichts verloren', async () => {
  const { server, a, b } = await zwei()
  tut(b, (h) => ({ ...h, labs: [...h.labs, lab('l2')] }))
  let einmal = true
  b.vor = async (method, url) => {
    if (!einmal || method === 'GET' || !url.includes('/health_entries')) return
    einmal = false
    await a.k.dropHealthOnServer()
  }
  expect(await b.syncHealth(key)).toMatchObject({ ok: false, reason: 'withdrawn' })
  expect(einmal).toBe(false)
  expect([labs(b), server.health]).toEqual([['l1', 'l2'], []])
})

test('einzeln gelöscht und eine Kategorie widerrufen: beides mit Nachweis, der Vermerk trägt nur die Kennung', async () => {
  const { server, a, b } = await zwei()
  tut(a, (h) => ({ ...h, labs: [...h.labs, lab('l2')] }))
  await a.syncHealth(key)
  await b.syncHealth(key)
  tut(a, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'l2') }))
  await a.syncHealth(key)
  expect(server.rufe.map((r) => [r.name, r.args.p_reason])).toEqual([['delete_health_entries', 'deleted']])
  const vermerk = server.health.find((h) => h.deleted_at)!
  expect(await decryptJson(key, String(vermerk.payload))).toEqual({ e: 'lab:l2', d: null })
  expect((await b.syncHealth(key)).ok).toBe(true)
  expect(labs(b)).toEqual(['l1'])
  server.rufe = []
  tut(a, (h) => withdrawConsent(h, 'lab', now()))
  expect((await a.syncHealth(key)).ok).toBe(true)
  expect(server.rufe.map((r) => [r.name, r.args.p_reason, r.args.p_athlete_id])).toEqual([['delete_health_entries', 'withdrawn', 'athlete-1']])
  expect(server.health.filter((h) => !h.deleted_at).length, 'nur die Einwilligungen').toBe(1)
})

test('gelöscht und zugleich anderswo geändert: die Änderung bleibt, denn der Löschende kannte sie nicht', async () => {
  const { server, a, b } = await zwei()
  tut(a, (h) => ({ ...h, labs: [] }))
  tut(b, (h) => ({ ...h, labs: h.labs.map((l) => ({ ...l, value: 99, updatedAt: now() })) }))
  let einmal = true
  a.vor = async (method, url) => {
    // Unmittelbar bevor A die Zeile belegt, schreibt B seine Fassung.
    if (!einmal || method !== 'PATCH' || !url.includes('/health_entries')) return
    einmal = false
    expect((await b.syncHealth(key)).ok).toBe(true)
  }
  await a.syncHealth(key)
  expect(einmal).toBe(false)
  for (const g of [b, a]) await g.syncHealth(key)
  for (const g of [a, b]) expect(g.athlete('athlete-1')!.health.labs.map((l) => l.value)).toEqual([99])
  expect(server.rufe).toEqual([])
})

test('die Antwort auf das Löschen bleibt aus: der nächste Lauf holt es nach', async () => {
  const { server, a, b } = await zwei()
  tut(a, (h) => ({ ...h, labs: [] }))
  server.antwort = { delete_health_entries: { status: 'fehler' } }
  expect((await a.syncHealth(key)).ok).toBe(false)
  server.antwort = {}
  expect((await a.syncHealth(key)).ok).toBe(true)
  await b.syncHealth(key)
  expect([labs(a), labs(b)]).toEqual([[], []])
})

test('Gelöschtes neu erfasst: erst den Vermerk aufheben, dann steht es überall', async () => {
  const { server, a, b } = await zwei()
  const weg = a.athlete('athlete-1')!.health.labs[0]
  tut(a, (h) => ({ ...h, labs: [] }))
  await a.syncHealth(key)
  await b.syncHealth(key)
  expect(labs(b)).toEqual([])
  await new Promise((r) => setTimeout(r, 5))
  tut(a, (h) => ({ ...h, labs: [{ ...weg, value: 51, updatedAt: now() }] }))
  expect((await a.syncHealth(key)).ok).toBe(true)
  expect(server.rufe.map((r) => r.name)).toContain('reopen_health_entries')
  expect((await b.syncHealth(key)).ok).toBe(true)
  expect(b.athlete('athlete-1')!.health.labs.map((l) => l.value)).toEqual([51])
})

test('eine zurückgeholte Person, deren Vermerke der Server geleert hat: ihre Einträge gehen neu hinauf, statt hier zu verschwinden', async () => {
  const { server, a } = await zwei()
  const at = server.now()
  for (const h of server.health) server.stamp(Object.assign(h, { deleted_at: at, payload: 'v1.' }))
  const report = await a.syncHealth(key)
  expect(report).toMatchObject({ ok: true, unreadable: 0 })
  expect(labs(a)).toEqual(['l1'])
  expect(server.health.map((h) => [h.deleted_at, h.payload === 'v1.'])).toEqual([[null, false], [null, false]])
})

test('welcher Widerruf gilt: dieselbe Regel wie am Server', () => {
  const w = (athlete_id: string, withdrawn_at: string, lifted_at: string | null = null) => ({ athlete_id, withdrawn_at, lifted_at })
  expect(withdrawnSince([], 'a')).toBeNull()
  expect(withdrawnSince([w('', '2026-12-02')], 'a')).toBe('2026-12-02')
  expect(withdrawnSince([w('', '2026-12-02', '2026-12-03')], 'a')).toBeNull()
  expect(withdrawnSince([w('', '2026-12-02'), w('a', '2026-12-01', '2026-12-03')], 'a')).toBeNull()
  expect(withdrawnSince([w('', '2026-12-04'), w('a', '2026-12-01', '2026-12-03')], 'a')).toBe('2026-12-04')
  expect(withdrawnSince([w('b', '2026-12-04')], 'a')).toBeNull()
  expect(withdrawnSince([w('b', '2026-12-04')], '')).toBeNull()
})

test('Von Trainern Gelöschtes: nur eine klare Antwort gilt, und gefragt wird genau das Gewählte', async () => {
  const server = new MitSchutz()
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')), TRAINER)
  g.k.openTabFor(TRAINER)
  g.k.claimStore(TRAINER)
  const picked = { rows: [{ kind: 'workout', entry_id: 'w1' }], parts: ['k1'] }
  for (const [antwort, soll] of [[{ status: 'ok', rows: 1, parts: 0 }, 'ok'], [{ status: 'ok', rows: 0, parts: 0 }, 'none'], [{ status: 'gone' }, 'gone'], [{ status: 'neu erfunden' }, 'failed'], [[], 'failed']] as const) {
    server.antwort = { restore_trainer_deleted: antwort, finalize_trainer_deleted: antwort }
    expect(await g.k.decideTrainerDeleted('restore', 'athlete-1', picked)).toBe(soll)
    expect(await g.k.decideTrainerDeleted('finalize', 'athlete-1', null)).toBe(soll)
  }
  expect(server.rufe.slice(0, 2)).toEqual([
    { name: 'restore_trainer_deleted', args: { p_athlete_id: 'athlete-1', p_rows: picked.rows, p_parts: picked.parts } },
    { name: 'finalize_trainer_deleted', args: { p_athlete_id: 'athlete-1', p_rows: null, p_parts: null } },
  ])
  expect(USER).not.toBe(TRAINER)
})

test('Von Trainern Gelöschtes: Teile stehen beim heutigen Eintrag, und ohne Einwilligung fehlt das Gesundheitsnahe mit Hinweis', () => {
  const at = '2026-12-20T08:00:00.000Z'
  const ada = person('a1', 'Ada')
  const zeilen = [{ athlete_id: 'a1', kind: 'diary', entry_id: 'd1', day: '2026-12-19', payload: { id: 'd1', weightKg: 60, sleepHours: 7 }, deleted_at: at }]
  const teile = [
    { id: 'k1', athlete_id: 'a1', kind: 'diary', entry_id: 'd1', lost: { note: 'x' }, kept_at: '2026-12-21T08:00:00.000Z' },
    { id: 'k2', athlete_id: 'a1', kind: '', entry_id: '', lost: { notes: 'Knie', profile: { goal: 'Titel', restingHr: 48 } }, kept_at: '2026-12-22T08:00:00.000Z' },
    { id: 'k3', athlete_id: 'a1', kind: 'unbekannt', entry_id: 'u', lost: { a: 1 }, kept_at: '2026-12-18T08:00:00.000Z' },
  ]
  const ohne = trainerDeleted(zeilen, teile, [ada], false).get('a1')!
  expect(ohne.map((i) => i.key)).toEqual(['k2', 'k1', 'diary/d1', 'k3'])
  expect(ohne.map((i) => i.hidden)).toEqual([true, false, true, false])
  expect(ohne.map((i) => i.waits)).toEqual([false, true, false, false])
  expect(JSON.stringify(ohne)).not.toMatch(/"restingHr":48|"sleepHours":7/)
  const mit = trainerDeleted(zeilen, teile, [ada], true).get('a1')!
  expect(mit.map((i) => i.hidden)).toEqual([false, false, false, false])
  expect(mit[0].pieces.map((p) => p.area).sort()).toEqual(['athlete', 'profile'])
  expect(mit[0].pieces.find((p) => p.area === 'profile')).toMatchObject({ before: { goal: ada.profile.goal }, after: { goal: 'Titel', restingHr: 48 } })
})

test('Ein Mitglied leert eine Person aus, der Server weist es ab: die anderen gleichen weiter ab, und nichts geht verloren', async () => {
  const server = new MitSchutz()
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'), person('b1', 'Bea')))
  await g.sync()
  server.nurInhaber = 'athlete-1'
  g.edit('athlete-1', () => ({ name: 'Leer' }))
  g.edit('b1', () => ({ name: 'Bea neu' }))
  await g.sync()
  const name = (id: string) => (server.documents.find((d) => d.athlete_id === id)!.document as { name: string }).name
  expect([name('athlete-1'), name('b1'), g.athlete('athlete-1')!.name]).toEqual(['Ada', 'Bea neu', 'Leer'])
  server.nurInhaber = ''
  await g.sync()
  expect(name('athlete-1')).toBe('Leer')
})

test('Umzug: beantragt ist nicht umgezogen, jeder Widerspruch kommt als eigener Grund an, und der Platz ist immer neu', async () => {
  const server = new MitSchutz()
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')), TRAINER)
  g.k.openTabFor(TRAINER)
  g.k.claimStore(TRAINER)
  const frage = async (antwort: Row) => {
    server.antwort = { request_person_move: antwort }
    return g.k.requestPerson(' code ')
  }
  for (const why of ['place', 'person', 'health', 'held', 'consent']) expect(await frage({ status: 'conflict', why })).toEqual({ ok: false, reason: why })
  for (const status of ['code', 'gone', 'same', 'team']) expect(await frage({ status })).toEqual({ ok: false, reason: status })
  expect(await frage({ status: 'neu erfunden' })).toEqual({ ok: false, reason: 'failed' })
  expect(await frage({ status: 'requested', move: 'm1', expires_at: 'x' })).toEqual({ ok: true, move: 'm1', expires_at: 'x' })
  const plaetze = server.rufe.map((r) => String(r.args.p_athlete_id))
  expect(new Set(plaetze).size).toBe(plaetze.length)
  expect(plaetze).not.toContain('athlete-1')
  expect(server.rufe[0].args.p_code).toBe('code')
  const bald = '2026-12-31T00:00:00.000Z'
  const zeit = Date.parse('2026-12-25T00:00:00.000Z')
  const m = { id: 'm', person_uid: 'u', from_owner: 'a', from_athlete: 'x', offered_at: bald, expires_at: bald, requested_at: null, accepted_at: null, rejected_at: null, cancelled_at: null }
  const stand = (z: Partial<Record<keyof typeof m, string>>) => g.k.moveState({ ...m, ...z }, zeit)
  const alt = '2026-12-24T00:00:00.000Z'
  expect([stand({}), stand({ expires_at: alt }), stand({ requested_at: alt }), stand({ requested_at: alt, expires_at: alt }), stand({ requested_at: alt, accepted_at: alt, expires_at: alt }), stand({ requested_at: alt, rejected_at: alt }), stand({ requested_at: alt, cancelled_at: alt })])
    .toEqual(['offered', null, 'waiting', 'expired', 'moved', 'rejected', null])
})
