import { expect, test } from '@playwright/test'
import { packAthletes, unpackAthletes } from '../src/domain/dayPack'
import { listsHash, type DayLists } from '../src/domain/syncDay'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Fremdprüfung (Nachfolge) `cloud/p0-a2-einbau` 64360b4f: Nachbarlagen der behobenen Fälle TD, TE, L1c, 426 und der kurzen
 * Schreibweise. Nachgebauter Server: keine Abnahme.
 */
const DAY = '2026-12-05'
const AT = `${DAY}T08:00:00.000Z`
const BASIS = 'kydon.sync.base.v1'
type Tag = StoredAthlete['diary'][number]
const leer = { sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null }
const tag = (x: Partial<Tag>) => ({ id: 'd1', day: DAY, weightKg: 80, ...leer, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...x }) as Tag
const setz = (g: Geraet, x: Partial<Tag>) => g.edit('u-anna', (a) => ({ diary: a.diary.map((e) => ({ ...e, ...x, updatedAt: new Date().toISOString() })) }))
const konto = (s: KernServer) => JSON.stringify([s.series, s.documents])
const schlaf = (g: Geraet) => g.athlete('u-anna')?.diary[0]?.sleepHours ?? null

// --- NT: der Inhaber widerruft, das Gerät der Trainerin steht ungünstig ---
const TAGE: Record<string, { tag: Partial<Tag>; muster: RegExp }> = {
  'Schlaf und Gewicht': { tag: { sleepHours: 7.25 }, muster: /7\.25/ },
  'nur Schlaf, sonst nichts': { tag: { sleepHours: 7.25, weightKg: null }, muster: /7\.25/ },
  'Gefühl an einer Einheit': { tag: { sessions: [{ id: 's1', kind: 'strength', durationMin: 60, rpe: 7, note: '', energyFeel: 4 }] as never }, muster: /energyFeel|"f:s1":\{"live":\[\{"id":"[^"]*","v":4/ },
}
async function team(t0: Partial<Tag>) {
  const server = new KernServer()
  server.pools = { [USER]: USER, [TRAINER]: USER }
  server.consentOf(USER, true); server.consentOf(TRAINER, true)
  const inhaber = await Geraet.neu(server, storeOf(person('u-anna', 'Anna', { diary: [tag(t0)] })))
  await inhaber.sync()
  const t = await Geraet.neu(server, null, TRAINER)
  await t.sync(); await t.sync()
  return { server, inhaber, t }
}
const widerruf = async (server: KernServer, inhaber: Geraet) => { server.consentOf(USER, false); for (let i = 0; i < 2; i++) await inhaber.sync() }
const standWeg = (t: Geraet) => { t.speicher.removeItem(BASIS); return t.neuGeladen() }
/** Wie nach dem Umstieg von der ausgelieferten App: kein gemeinsamer Stand, keine Listen, jeder Tag noch ganz da. */
const ohneListen = (t: Geraet) => {
  const roh = JSON.parse(t.speicher.getItem('kydon.data.v1')!)
  for (const a of roh.athletes) delete a.tage
  t.speicher.setItem('kydon.data.v1', JSON.stringify(roh))
  return standWeg(t)
}
for (const [was, { tag: t0, muster }] of Object.entries(TAGE))
  for (const [wie, steht] of [['Stand verloren', standWeg], ['Stand und Listen verloren', ohneListen]] as const)
    for (const weg of [false, true])
      test(`NT ${was}; ${wie}${weg ? '; geleerte Zeile inzwischen ganz geräumt' : ''}: kommt nicht still zurück`, async () => {
        const { server, inhaber, t } = await team(t0)
        expect(konto(server)).toMatch(muster)
        await widerruf(server, inhaber)
        expect(konto(server), 'Ausgangslage: geräumt').not.toMatch(muster)
        if (weg) {
          const fort = server.series.filter((r) => r.deleted_at)
          server.series = server.series.filter((r) => !r.deleted_at)
          if (fort.length) server.purgedThrough = server.revision
          console.log(`NT ${was}: ${fort.length} Zeilen geräumt`)
        }
        const g = await steht(t)
        for (let i = 0; i < 3; i++) { await g.sync(); await inhaber.sync() }
        const imKonto = muster.test(konto(server))
        expect([imKonto, konto(server).includes('"~?')], 'im Konto, Platzhalter im Konto').toEqual([false, false])
        const da = muster.test(JSON.stringify(g.data)) || g.conflicts.length > 0
        expect(da, 'nicht still vom Gerät verschwunden').toBe(true)
      })

test('NT Der Stand geht während der offenen Frage noch einmal verloren', async () => {
  const { server, inhaber, t } = await team({ sleepHours: 7.25 })
  await widerruf(server, inhaber)
  let g = await standWeg(t)
  await g.sync()
  g = await standWeg(g)
  for (let i = 0; i < 3; i++) await g.sync()
  expect(konto(server)).not.toMatch(/7\.25|"~\?/)
  expect(g.conflicts.map((c) => c.fields)).toEqual([['sleepHours']])
  await g.decide(g.conflicts[0], 'theirs'); await g.sync(); await g.sync()
  expect([schlaf(g), g.conflicts.length, /7\.25/.test(konto(server))]).toEqual([null, 0, false])
})
for (const neu of [7.25, 6])
  test(`NT Der Inhaber willigt wieder ein und trägt ${neu} ein, während die Trainerin gefragt ist`, async () => {
    const { server, inhaber, t } = await team({ sleepHours: 7.25 })
    await widerruf(server, inhaber)
    const g = await standWeg(t)
    await g.sync()
    expect(g.conflicts).toHaveLength(1)
    server.consentOf(USER, true)
    setz(inhaber, { sleepHours: neu })
    for (let i = 0; i < 2; i++) { await inhaber.sync(); await g.sync() }
    expect(konto(server)).not.toContain('"~?')
    for (let i = 0; i < 6 && g.conflicts.length + inhaber.conflicts.length; i++) for (const x of [g, inhaber]) { if (x.conflicts[0]) await x.decide(x.conflicts[0], x === g ? 'theirs' : 'mine'); await x.sync() }
    expect([schlaf(g), schlaf(inhaber), g.conflicts.length, inhaber.conflicts.length]).toEqual([neu, neu, 0, 0])
  })
for (const [was, x] of [['ändert den Schlaf', { sleepHours: 8.5 }], ['leert den Schlaf', { sleepHours: null }]] as const)
  test(`NT Statt zu antworten ${was} die Trainerin: ihre Eingabe gilt, der alte Wert nicht`, async () => {
    const { server, inhaber, t } = await team({ sleepHours: 7.25 })
    await widerruf(server, inhaber)
    const g = await standWeg(t)
    await g.sync()
    setz(g, x)
    for (let i = 0; i < 3; i++) await g.sync()
    expect(schlaf(g)).toBe(x.sleepHours)
    // Eine Rückfrage darf bleiben, aber nur mit ihrer Eingabe gegen «leer»; der geräumte Wert steht in keiner.
    expect(JSON.stringify(g.conflicts)).not.toMatch(/7\.25/)
    expect(konto(server)).not.toMatch(/7\.25|"~\?/)
  })
test('NT Gegenprobe: ungesendeter Schlaf der Trainerin, Stand verloren, niemand hat widerrufen: er geht nicht verloren', async () => {
  const { server, inhaber, t } = await team({})
  setz(t, { sleepHours: 6.75 })
  const g = await standWeg(t)
  for (let i = 0; i < 2; i++) { await g.sync(); await inhaber.sync() }
  expect(schlaf(g)).toBe(6.75)
  if (!/6\.75/.test(konto(server))) expect(g.conflicts.map((c) => c.fields)).toEqual([['sleepHours']])
})

// --- NL: geleertes Konto ---
const leere = (server: KernServer) => {
  server.purgedThrough = Math.max(server.revision, server.purgedThrough)
  server.documents = []; server.series = []; server.health = []
  if (!server.ohneB) server.deletedAt = '2030-01-01T00:00:00Z'
}
for (const ohneB of [true, false]) for (const tage of [1, 79, 81, 100])
  test(`NL Konto halb gelöscht, Gerät war ${tage} Tage weg (${ohneB ? 'ohne' : 'mit'} Migration B): es leert sich nicht still`, async () => {
    const server = new KernServer()
    server.ohneB = ohneB
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { diary: [tag({ sleepHours: 7.25 })] }), person('p2', 'Bea')))
    await a.sync()
    const b = await Geraet.neu(server)
    for (const g of [b, a, b]) await g.sync()
    leere(server)
    b.lagAus(tage)
    for (let i = 0; i < 3; i++) await b.sync()
    const sicher = JSON.stringify([...b.ablage.values()])
    expect({ personen: b.data.athletes.map((x) => x.name).sort(), tag: b.data.athletes.some((x) => x.diary.length > 0), sicherung: sicher.includes('Bea') }).toMatchObject({ personen: ['Bea', 'Ich'], tag: true })
  })

// --- N4: Löschen trotz 426 ---
const zu = (_n: number, method: string, url: string): Fehler | undefined => (method !== 'PATCH' && method !== 'DELETE' && /\/(athlete_documents|athlete_series|push_series)\b/.test(url) ? 426 : undefined)
const steht = (server: KernServer, id: string) => !server.documents.find((d) => d.athlete_id === id)!.deleted_at
async function paar() {
  const server = new KernServer()
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich'), person('p1', 'Anna', { diary: [tag({ weightKg: 60 })] }), person('p2', 'Bert')))
  await a.sync()
  const b = await Geraet.neu(server)
  for (const g of [b, a, b]) expect((await g.sync()).ok).toBe(true)
  return { server, a, b }
}
const wert = (g: Geraet) => /61\.5/.test(JSON.stringify([g.data, g.conflicts, [...g.ablage.values()], [...Array(g.speicher.length)].map((_, i) => g.speicher.getItem(g.speicher.key(i)!))]))
for (const was of ['Tag geändert', 'neuer Tag', 'Name'] as const) for (const wann of ['zwischen Zähler und Löschen', 'vor dem Zähler', 'danach'] as const)
  test(`N4 anderes Gerät: ${was}, gesendet ${wann}: der Wert ist nicht still weg`, async () => {
    const { server, a, b } = await paar()
    if (was === 'Name') b.edit('p1', () => ({ name: 'Anna 61.5' }))
    else b.edit('p1', (x) => ({ diary: was === 'neuer Tag' ? [...x.diary, tag({ id: 'd2', day: '2026-12-06', weightKg: 61.5 })] : x.diary.map((e) => ({ ...e, weightKg: 61.5 })) }))
    a.removeAthlete('p1')
    a.plan = zu
    let zaehler = 0
    let gesendet = false
    a.vor = async (method, url) => {
      if (gesendet) return
      if (wann === 'vor dem Zähler' && url.includes('sync_revisions') && zaehler++ === 1) { gesendet = true; await b.sync() }
      if (wann === 'zwischen Zähler und Löschen' && method === 'PATCH' && url.includes('athlete_documents')) { gesendet = true; await b.sync() }
    }
    await a.sync()
    a.vor = null
    if (!gesendet) await b.sync()
    a.plan = null
    for (const g of [b, a, b, a]) await g.sync()
    expect([wert(b) || wert(a) || /61\.5/.test(JSON.stringify([server.series.filter((r) => !r.deleted_at), server.documents.filter((r) => !r.deleted_at)])), a.conflicts.length + b.conflicts.length > 0 || !!b.athlete('p1') || wert(b)]).toEqual([true, true])
  })
test('N4 Antwort auf das Löschen verloren: der nächste Lauf und das Aktualisieren enden sauber', async () => {
  const { server, a, b } = await paar()
  a.removeAthlete('p1')
  a.plan = (n, m, u) => zu(n, m, u) ?? (m === 'PATCH' ? 'lost' : undefined)
  await a.sync()
  a.plan = zu
  await a.sync()
  a.plan = null
  for (const g of [a, b, a]) await g.sync()
  expect([steht(server, 'p1'), !!a.athlete('p1'), !!b.athlete('p1'), a.conflicts.length, b.conflicts.length]).toEqual([false, false, false, 0, 0])
})
test('N4 offene Frage zur gelöschten Person: sie geht nicht ungefragt', async () => {
  const { server, a, b } = await paar()
  a.edit('p1', () => ({ name: 'Anna A' })); b.edit('p1', () => ({ name: 'Anna 61.5' }))
  await b.sync(); await a.sync()
  expect(a.conflicts).toHaveLength(1)
  a.removeAthlete('p1')
  a.plan = zu
  await a.sync()
  expect(steht(server, 'p1')).toBe(true)
})

// --- NP: kurze Schreibweise ---
test('NP 20000 zufällige Tage: kurz schreiben und lesen ändert nichts, auch zweimal', () => {
  let s = 4711
  const z = (n: number) => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 8) % n
  const werte = [null, 0, 1, 7.25, 80, '', 'Notiz', false]
  const falsch: string[] = []
  for (let i = 0; i < 20000 && falsch.length < 5; i++) {
    const e = tag({ weightKg: null }) as unknown as Record<string, unknown>
    const lists: DayLists = {}
    const wert = (key: string) => (key.startsWith('s:') ? { id: 's1', kind: 'strength', durationMin: z(3) * 30, rpe: 7, note: '' } : key === 'note' ? ['', 'Notiz'][z(2)] : werte[z(5)])
    for (const key of ['weightKg', 'sleepHours', 'steps', 'note', 's:s1', 'f:s1']) {
      if (z(3) === 0) continue
      const live = Array.from({ length: 1 + (z(5) === 0 ? 1 : 0) }, () => ({ id: `k${z(3)}`, v: wert(key) || null, ...(z(6) === 0 ? { fresh: true as const } : {}) }))
      lists[key] = { live: z(12) === 0 ? [] : live, over: z(4) === 0 ? ['alt'] : [] }
      const v = z(8) === 0 ? wert(key) : (live[0].v ?? null)
      if (key === 's:s1') { if (v) e.sessions = [{ ...(v as object), ...((e.sessions as object[])?.[0] ?? {}) }] }
      else if (key === 'f:s1') { if ((e.sessions as object[]).length) (e.sessions as Record<string, unknown>[])[0].energyFeel = v }
      else e[key] = v ?? (key === 'note' ? '' : null)
    }
    const a = [{ id: 'x', diary: z(20) === 0 ? [] : z(20) === 0 ? [e, { ...e, id: 'd9' }] : [e], tage: { [DAY]: lists } }]
    const kurz = JSON.parse(JSON.stringify(packAthletes(a)))
    const wieder = unpackAthletes(kurz) as typeof a
    const nochmal = unpackAthletes(JSON.parse(JSON.stringify(packAthletes(wieder)))) as typeof a
    const frisch = (l: DayLists | undefined) => JSON.stringify(Object.entries(l ?? {}).sort(([p], [q]) => (p < q ? -1 : 1)).map(([k, f]) => [k, f.live.map((x) => [x.id, x.v, x.fresh]), f.over]))
    for (const x of [wieder, nochmal]) if (frisch(x[0].tage[DAY]) !== frisch(lists) || listsHash(x[0].tage[DAY] ?? {}) !== listsHash(lists)) falsch.push(`${i}: ${JSON.stringify(a)} -> ${JSON.stringify(x)}`)
  }
  expect(falsch).toEqual([])
})
