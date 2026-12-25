import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Eine ganze Person wird gelöscht (`lib/supabase/healthPerson.ts`): in
 * `health_entries` bleibt von ihr kein Inhalt, auf keinem Weg kommt er zurück,
 * und wer sie aus einer Sicherung holt, bekommt ihre Angaben wieder.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const AT = '2026-12-01T08:00:00.000Z'
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: at, updatedAt: at })
const symptom = (id: string) => ({ id, day: '2026-12-01', scores: {}, note: 'matt', createdAt: AT, updatedAt: AT }) as unknown as StoredAthlete['health']['symptoms'][number]

const bea = (): StoredAthlete => {
  const b = person('b2', 'Bea')
  return { ...b, health: { ...grantConsent(grantConsent(b.health, 'lab', AT), 'symptoms', AT), labs: [lab('l1'), lab('l2')], symptoms: [symptom('s1')], trainingKcalPerDay: 500, updatedAt: AT } }
}
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  return { ...storeOf({ ...a, health: { ...grantConsent(a.health, 'lab', AT), labs: [lab('ada1')] } }, bea()), role: 'coach' }
}

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
})
test.beforeEach(() => { test.setTimeout(120_000) })

const docs = async (g: Geraet) => expect(await g.sync()).toMatchObject({ reason: null, ok: true })
const health = async (g: Geraet) => expect(await g.syncHealth(key)).toMatchObject({ ok: true, unreadable: 0 })
const both = async (g: Geraet) => {
  await docs(g)
  await health(g)
}
const change = (g: Geraet, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => g.edit('b2', (a) => ({ health: changeHealth(a.health, fn, now()) }))
const labsOf = (g: Geraet, id = 'b2') => (g.athlete(id)?.health.labs ?? []).map((l) => l.id).sort()
/** Was von einer Person auf dem Server lesbar ist; der Vermerk über Widerrufe zählt nicht als Inhalt. */
async function readable(server: KernServer, id = 'b2') {
  const out: string[] = []
  for (const r of server.health.filter((x) => x.athlete_id === id)) {
    const { e, d } = (await decryptJson(key, String(r.payload))) as { e: string; d: { trainingKcalPerDay?: unknown } | null }
    if (!r.deleted_at || (d != null && (e !== 'meta' || d.trainingKcalPerDay != null))) out.push(`${e}${r.deleted_at ? ' vermerkt' : ''}`)
  }
  return out.sort()
}
/**
 * Ohne Phrase ist nicht zu erkennen, welche Zeile die Einwilligungen trägt: ein solches Gerät vermerkt alle als gelöscht,
 * und das nächste mit Phrase räumt ihr Chiffrat. Keine lebt mehr, entfernt ist noch keine.
 */
const nurVermerkt = async (server: KernServer) => {
  const da = await readable(server)
  expect(da.length).toBeGreaterThan(0)
  expect(da.filter((e) => !e.endsWith('vermerkt'))).toEqual([])
}
/** Ein Gerät mit Phrase; `ohne`: noch nicht entsperrt. */
async function geraet(server: KernServer, data: StoredData | null, ohne = false) {
  const g = await Geraet.neu(server, data)
  if (!ohne) g.fenster.__schluessel = key
  return g
}
async function pair(server = new KernServer()) {
  const a = await geraet(server, start())
  await both(a)
  const b = await geraet(server, null)
  await both(b)
  expect(labsOf(b)).toEqual(['l1', 'l2'])
  expect((await readable(server)).length).toBe(4)
  return { server, a, b }
}

for (const ohne of [false, true]) {
  test(`gelöscht: schon der Abgleich der Dokumente räumt ihre Zeilen, ${ohne ? 'auch ohne Phrase auf dem Gerät' : 'mit Phrase'}`, async () => {
    const { server, a, b } = await pair()
    if (ohne) delete a.fenster.__schluessel
    a.removeAthlete('b2')
    await docs(a)
    if (ohne) {
      await nurVermerkt(server)
      expect((await readable(server, 'athlete-1')).length, 'Ada bleibt').toBe(2)
    } else expect(await readable(server)).toEqual([])
    for (const g of [b, a, b]) await both(g)
    expect(b.athlete('b2')).toBeUndefined()
    expect(await readable(server)).toEqual([])
    expect(await readable(server, 'athlete-1'), 'Ada bleibt').toEqual(['lab:ada1', 'meta'])
    expect(labsOf(b, 'athlete-1')).toEqual(['ada1'])
  })
}

test('das andere Gerät weiss noch nichts und gleicht seine Gesundheitsschicht zuerst ab: nichts kommt zurück, nichts geht verloren', async () => {
  const { server, a, b } = await pair()
  a.removeAthlete('b2')
  await docs(a)
  change(b, (h) => ({ ...h, labs: [...h.labs, lab('l3', now())] }))
  await health(b)
  expect(await readable(server)).toEqual([])
  expect(labsOf(b), 'auf dem Gerät entscheidet der Mensch').toEqual(['l1', 'l2', 'l3'])
})

test('schon früher gelöscht, von einer Fassung, die ihre Zeilen stehen liess: jedes Gerät holt es nach', async () => {
  for (const wer of ['das löschende Gerät', 'ein neues Gerät', 'ein neues ohne Phrase', 'nur die Gesundheitsschicht'] as const) {
    const { server, a } = await pair()
    const rows = structuredClone(server.health)
    a.removeAthlete('b2')
    await docs(a)
    server.health = rows
    const g = wer === 'das löschende Gerät' ? await a.neuGeladen() : await geraet(server, null, wer === 'ein neues ohne Phrase')
    if (wer === 'nur die Gesundheitsschicht') await health(g)
    else await docs(g)
    if (wer === 'ein neues ohne Phrase') {
      await nurVermerkt(server)
      await docs(await geraet(server, null))
    }
    expect(await readable(server), wer).toEqual([])
    expect((await readable(server, 'athlete-1')).length, wer).toBe(2)
  }
})

test('inzwischen anderswo geändert: solange niemand entschieden hat, bleibt alles da; «behalten» verliert nichts', async () => {
  const { server, a, b } = await pair()
  b.edit('b2', () => ({ name: 'Beatrix' }))
  await docs(b)
  a.removeAthlete('b2')
  expect((await a.sync()).conflicts).toEqual(['b2'])
  await health(a)
  expect((await readable(server)).length).toBe(4)
  await a.decide(a.conflicts[0], 'theirs')
  await both(a)
  await both(b)
  expect(labsOf(a)).toEqual(['l1', 'l2'])
  expect(a.athlete('b2')!.health.trainingKcalPerDay).toBe(500)
  expect(labsOf(b)).toEqual(['l1', 'l2'])
  expect((await readable(server)).length).toBe(4)
})

test('gelöscht, und ein anderes Gerät behält sie ausdrücklich: ihre Angaben sind danach wieder im Konto', async () => {
  const { server, a, b } = await pair()
  a.removeAthlete('b2')
  await both(a)
  b.edit('b2', () => ({ name: 'Beatrix' }))
  expect((await b.sync()).conflicts).toEqual(['b2'])
  await b.decide(b.conflicts[0], 'mine')
  await both(b)
  await both(a)
  expect(labsOf(b)).toEqual(['l1', 'l2'])
  expect(labsOf(a)).toEqual(['l1', 'l2'])
  expect(a.athlete('b2')!.health.trainingKcalPerDay).toBe(500)
  expect(await readable(server)).toEqual(['lab:l1', 'lab:l2', 'meta', 'symptom:s1'])
})

for (const wo of ['auf demselben Gerät', 'auf einem anderen Gerät', 'bevor die Löschung hinausging'] as const) {
  test(`aus einer Sicherung zurückgeholt, ${wo}: ihre Angaben kommen überall wieder an`, async () => {
    const { server, a, b } = await pair()
    // Vor der Sicherung gelöscht heisst gelöscht; danach gelöscht heisst: mit der Sicherung zurückgeholt.
    const saved = structuredClone(a.athlete('b2')!)
    change(a, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== 'l1') }))
    await both(a)
    await both(b)
    a.removeAthlete('b2')
    if (!wo.startsWith('bevor')) for (const g of [a, b]) await both(g)
    const g = wo === 'auf einem anderen Gerät' ? b : a
    g.bringBack(saved)
    for (let i = 0; i < 2; i++) for (const x of [a, b]) await both(x)
    const c = await geraet(server, null)
    await both(c)
    for (const x of [a, b, c]) {
      expect.soft(labsOf(x)).toEqual(['l1', 'l2'])
      expect.soft(x.athlete('b2')?.health.symptoms.map((s) => s.id)).toEqual(['s1'])
      expect.soft(x.athlete('b2')?.health.trainingKcalPerDay).toBe(500)
    }
    expect(await readable(server)).toEqual(['lab:l1', 'lab:l2', 'meta', 'symptom:s1'])
  })
}

for (const migration of [false, true]) {
  for (const wer of ['auf demselben Gerät', 'auf einem Gerät, das von nichts weiss', 'ohne Phrase, erst danach entsperrt'] as const) {
    test(`Laborwerte widerrufen, gelöscht, aus einer alten Sicherung zurückgeholt ${wer}${migration ? ', mit Migration' : ''}: widerrufen bleibt widerrufen`, async () => {
      const server = new KernServer()
      server.clearsHealth = migration
      const { a, b } = await pair(server)
      const saved = structuredClone(a.athlete('b2')!)
      // Ein Befund, den der Server nie hatte: von ihm steht dort auch kein Löschvermerk.
      saved.health.labs.push(lab('l0'))
      await pause()
      change(a, (h) => withdrawConsent(h, 'lab', now()))
      await both(a)
      await both(b)
      const ohne = wer.startsWith('ohne')
      if (ohne) for (const g of [a, b]) delete g.fenster.__schluessel
      a.removeAthlete('b2')
      await docs(a)
      await docs(b)
      if (ohne) await nurVermerkt(server)
      else expect(await readable(server)).toEqual([])
      const c = wer.includes('nichts weiss') ? await geraet(server, null) : a
      if (c !== a) await docs(c)
      c.bringBack(saved)
      if (ohne) await docs(c)
      a.fenster.__schluessel = b.fenster.__schluessel = key
      // Zuerst dieses Gerät allein: es darf nicht auf die anderen ankommen.
      for (let i = 0; i < 2; i++) await both(c)
      expect(labsOf(c)).toEqual([])
      for (let i = 0; i < 2; i++) for (const x of [c, a, b]) await both(x)
      for (const x of [a, b, c]) {
        expect.soft(labsOf(x)).toEqual([])
        expect.soft(x.athlete('b2')?.health.symptoms.map((s) => s.id)).toEqual(['s1'])
      }
      expect((await readable(server)).filter((e) => !e.endsWith('vermerkt'))).toEqual(['meta', 'symptom:s1'])
    })
  }
}

for (const what of ['offline', 'lost', 500] as const) {
  test(`Fehler an irgendeiner Anfrage (${what}): beim nächsten Start ist geräumt, und der Widerruf bleibt bekannt`, async () => {
    const lauf = async (n: number | null) => {
      const { server, a } = await pair()
      const saved = structuredClone(a.athlete('b2')!)
      saved.health.labs.push(lab('l0'))
      change(a, (h) => withdrawConsent(h, 'lab', now()))
      await both(a)
      a.removeAthlete('b2')
      a.n = 0
      a.plan = (i) => (i === n ? what : undefined)
      await a.sync()
      a.plan = null
      return { server, a, saved }
    }
    const asked = (await lauf(null)).a.n
    expect(asked).toBeGreaterThan(8)
    for (let n = 0; n < asked; n++) {
      const { server, a, saved } = await lauf(n)
      const again = await a.neuGeladen()
      await docs(again)
      expect(await readable(server), `Anfrage ${n + 1}`).toEqual([])
      expect(server.health.filter((r) => r.athlete_id === 'b2' && r.deleted_at).length, `Anfrage ${n + 1}`).toBeGreaterThan(0)
      const c = await geraet(server, null)
      await docs(c)
      c.bringBack(saved)
      await both(c)
      await both(c)
      expect(labsOf(c), `Anfrage ${n + 1}`).toEqual([])
    }
  })
}

test('zurückgeholt und schon wieder hochgeladen, während ein anderes Gerät noch räumt: am Ende ist alles da', async () => {
  const { server, a, b } = await pair()
  const saved = structuredClone(b.athlete('b2')!)
  a.removeAthlete('b2')
  const request = server.request.bind(server)
  let once = true
  server.request = async (user, input, init) => {
    if (once && init?.method === 'DELETE') {
      once = false
      server.request = request
      await both(b)
      b.bringBack(saved)
      await both(b)
    }
    return request(user, input, init)
  }
  await docs(a)
  expect(once, 'es wurde geräumt').toBe(false)
  for (let i = 0; i < 2; i++) for (const g of [b, a]) await both(g)
  expect(labsOf(a)).toEqual(['l1', 'l2'])
  expect(labsOf(b)).toEqual(['l1', 'l2'])
  expect(await readable(server)).toEqual(['lab:l1', 'lab:l2', 'meta', 'symptom:s1'])
})

test('meldet sich mitten im Räumen ein anderes Konto an, geht von dort an nichts mehr hinaus', async () => {
  const probe = await pair()
  probe.a.removeAthlete('b2')
  probe.a.n = 0
  await probe.a.sync()
  for (let n = 0; n < probe.a.n; n++) {
    const { server, a } = await pair()
    a.removeAthlete('b2')
    a.n = 0
    const session = a.speicher.getItem('kydon.auth')!
    let late = 0
    a.plan = (i, method) => {
      if (i === n) a.speicher.setItem('kydon.auth', session.replaceAll(USER, TRAINER))
      else if (i > n && method !== 'GET') late += 1
      return undefined
    }
    const before = server.health.length
    await a.sync()
    if (n === 0) expect(server.health.length).toBe(before)
    expect(late, `geschrieben nach Anfrage ${n + 1}`).toBe(0)
  }
})

test('ein Bestand voller Zeilen: geräumt wird alles, nicht nur die erste Seite', async () => {
  const server = new KernServer()
  server.maxRows = 50
  const data = start()
  data.athletes[1].health.labs = Array.from({ length: 130 }, (_, i) => lab(`x${i}`))
  data.athletes.push({ ...person('c3', 'Cem'), health: { ...grantConsent(person('c3', 'Cem').health, 'lab', AT), labs: Array.from({ length: 70 }, (_, i) => lab(`y${i}`)) } })
  const a = await geraet(server, data)
  await both(a)
  a.removeAthlete('b2')
  a.removeAthlete('c3')
  await docs(a)
  expect(await readable(server)).toEqual([])
  expect(await readable(server, 'c3')).toEqual([])
  expect((await readable(server, 'athlete-1')).length).toBe(2)
})
