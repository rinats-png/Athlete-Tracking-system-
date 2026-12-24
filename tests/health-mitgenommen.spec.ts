import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { generateEnvelopeKeys } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER, workout } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Wer seinen Bestand ins Team mitnimmt, ist dort selbst dabei: unter «athlete-1»
 * oder, wenn das Team schon eine erste Person hat, unter einer neuen Kennung.
 * Widerruf und Löschung treffen die eigenen Zeilen, auf jedem Gerät, auch auf
 * einem, das den Bestand nicht selbst mitgenommen hat. Nachgestellter Server, erfundene Daten.
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = now()): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const ok = async (g: Geraet) => { for (let i = 0; i < 2; i++) expect((await g.syncHealth(key)).ok).toBe(true) }
const wer = (g: Geraet, name = 'Ada') => g.data.athletes.find((a) => a.name === name)!
const labs = (g: Geraet, name = 'Ada') => wer(g, name).health.labs.map((l) => l.id).sort()
const tut = (g: Geraet, fn: (h: StoredAthlete['health']) => StoredAthlete['health'], name = 'Ada') => {
  const { id, health } = wer(g, name)
  g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange(id, health, wer(g, name).health)
}
const widerruft = (g: Geraet) => tut(g, (h) => withdrawConsent(h, 'lab', now()))
const loescht = (g: Geraet, id: string) => tut(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }))
const wechsel = async (g: Geraet) => { for (let i = 0; i < 3; i++) await g.sync(); await pause() }

const ada = () => person('athlete-1', 'Ada', { workouts: [workout('w-ada', 'Lauf')] })
const trainerin = () => person('athlete-1', 'Trainerin', { createdAt: '2026-11-03T08:15:00.123Z' })
const LAGEN = [
  ['unter ihrer Kennung', () => [person('b2', 'Bea')]],
  ['unter einer neuen Kennung', () => [trainerin(), person('b2', 'Bea')]],
] as const

async function neuesGeraet(server: KernServer, ...leute: StoredAthlete[]) {
  const g = await Geraet.neu(server, leute.length > 0 ? storeOf(...leute) : null)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
/** Ada mit zwei Befunden im eigenen Konto; das Team steht. Noch ist niemand dort. */
async function vorher(dort: StoredAthlete[]) {
  const server = new KernServer()
  const g = await neuesGeraet(server, ada())
  tut(g, (h) => grantConsent(h, 'lab', now()))
  tut(g, (h) => ({ ...h, labs: [lab('adas'), lab('zwei')] }))
  await ok(g)
  expect((await g.sync()).ok).toBe(true)
  server.pools[TRAINER] = TRAINER
  const t = await Geraet.neu(server, storeOf(...dort), TRAINER)
  expect((await t.sync()).ok).toBe(true)
  const mitnehmen = async (...mehr: string[]) => {
    g.speicher.setItem('kydon.team.carry', 'carry')
    server.pools[USER] = TRAINER
    await wechsel(g)
    expect(g.data.athletes.map((a) => a.name).sort()).toEqual([...dort.map((a) => a.name), 'Ada', ...mehr].sort())
  }
  const zurueck = async (...geraete: Geraet[]) => {
    server.pools[USER] = USER
    for (const x of geraete) {
      await wechsel(x)
      expect(x.data.athletes.map((a) => [a.id, a.name])).toEqual([['athlete-1', 'Ada']])
      await ok(x)
    }
  }
  return { server, g, t, mitnehmen, zurueck }
}
const eigeneZeilen = (server: KernServer) => [...new Set(server.health.filter((r) => !r.deleted_at).map((r) => String(r.athlete_id)))]
/** Der Stand, wie ihn eine Fassung ohne das Merkmal hinterliess. */
const ohneMerkmal = (g: Geraet) => {
  const { self: _, born: __, ...state } = JSON.parse(g.speicher.getItem('kydon.sync.v1')!)
  g.speicher.setItem('kydon.sync.v1', JSON.stringify(state))
}

for (const [wie, dort] of LAGEN) {
  const neu = wie !== LAGEN[0][0]
  test.describe(`mitgenommen, ${wie}`, () => {
    test('Befunde bleiben bei ihr und liegen einmal auf dem Server; Widerruf und Freigabe enden im Team', async () => {
      const { server, g, mitnehmen, zurueck } = await vorher(dort())
      const { publicKeyB64 } = (await generateEnvelopeKeys())!
      const ask = server.request.bind(server)
      server.request = async (user, input, init) =>
        String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? new Response(JSON.stringify(publicKeyB64), { headers: { 'content-type': 'application/json' } }) : ask(user, input, init)
      expect(await g.k.nebenwege.shareCategory('athlete-1', 'lab', wer(g).health, TRAINER)).toEqual({ ok: true })
      await mitnehmen()
      expect(wer(g).id === 'athlete-1').toBe(!neu)
      await ok(g)
      expect(labs(g)).toEqual(['adas', 'zwei'])
      if (neu) expect(labs(g, 'Trainerin')).toEqual([])
      const zeilen = server.health.filter((r) => r.athlete_id === 'athlete-1' && !r.deleted_at).length
      expect(zeilen).toBe(3)
      expect(server.health.filter((r) => r.athlete_id === wer(g).id && neu)).toEqual([])
      await pause()
      widerruft(g)
      await g.k.nebenwege.retractShares(() => g.data)
      expect(server.shares).toEqual([])
      await ok(g)
      for (const id of ['adas', 'zwei']) expect(await aufServer(server, key, id)).toBe(false)
      await zurueck(g)
      expect(labs(g)).toEqual([])
      expect(wer(g).health.consents.every((c) => c.withdrawnAt != null)).toBe(true)
    })

    for (const wann of ['nach', 'vor', 'neu'] as const)
      test(`zweites Gerät, ${{ nach: 'kommt danach ins Team', vor: 'war schon vor ihr im Team', neu: 'erst im Team angemeldet' }[wann]}: Widerruf und Löschung gelten`, async () => {
        const { server, g, mitnehmen, zurueck } = await vorher(dort())
        const b = await neuesGeraet(server)
        if (wann !== 'neu') { await wechsel(b); await ok(b); expect(labs(b)).toEqual(['adas', 'zwei']) }
        if (wann === 'vor') {
          server.pools[USER] = TRAINER
          await wechsel(b)
          await ok(b)
          expect(b.data.athletes.some((a) => a.name === 'Ada')).toBe(false)
        }
        await mitnehmen()
        await wechsel(b)
        await ok(b)
        expect(labs(b)).toEqual(['adas', 'zwei'])
        if (neu) expect(labs(b, 'Trainerin')).toEqual([])
        loescht(b, 'zwei')
        await ok(b)
        expect(await aufServer(server, key, 'zwei')).toBe(false)
        expect(await aufServer(server, key, 'adas')).toBe(true)
        await ok(g)
        expect(labs(g)).toEqual(['adas'])
        await pause()
        widerruft(b)
        await ok(b)
        expect(await aufServer(server, key, 'adas')).toBe(false)
        await zurueck(b, g)
        for (const x of [b, g]) expect(labs(x)).toEqual([])
      })

    test('im Team gelöscht und noch nicht gesendet: nach der Rückkehr bleibt es gelöscht', async () => {
      const { server, g, mitnehmen, zurueck } = await vorher(dort())
      await mitnehmen()
      await ok(g)
      await pause()
      loescht(g, 'adas')
      await zurueck(g)
      expect(labs(g)).toEqual(['zwei'])
      expect(await aufServer(server, key, 'adas')).toBe(false)
    })

    test('im Team widerrufen und noch nicht gesendet: nach der Rückkehr gilt es', async () => {
      const { server, g, mitnehmen, zurueck } = await vorher(dort())
      await mitnehmen()
      await pause()
      widerruft(g)
      await zurueck(g)
      expect(labs(g)).toEqual([])
      expect(await aufServer(server, key, 'adas')).toBe(false)
    })

    for (const wahl of ['keep', 'carry'])
      test(`zurück und noch einmal ins Team (${wahl}): sie steht einmal da, und ihr Widerruf gilt`, async () => {
        const { server, g, mitnehmen, zurueck } = await vorher(dort())
        await mitnehmen()
        await ok(g)
        const { id } = wer(g)
        await zurueck(g)
        // Zu Hause gelöscht, noch nicht gesendet: auch das gilt im Team.
        loescht(g, 'zwei')
        g.speicher.setItem('kydon.team.carry', wahl)
        server.pools[USER] = TRAINER
        await wechsel(g)
        await ok(g)
        expect(g.data.athletes.filter((a) => a.name === 'Ada').map((a) => a.id)).toEqual([id])
        expect(labs(g)).toEqual(['adas'])
        expect(await aufServer(server, key, 'zwei')).toBe(false)
        await pause()
        widerruft(g)
        await ok(g)
        expect(await aufServer(server, key, 'adas')).toBe(false)
        await zurueck(g)
        expect(labs(g)).toEqual([])
      })

    test('Stand aus einer Fassung ohne das Merkmal: Das Gerät erkennt sie wieder', async () => {
      const { server, g, mitnehmen, zurueck } = await vorher(dort())
      await mitnehmen()
      ohneMerkmal(g)
      const h = await g.neuGeladen()
      h.k.openTabFor(USER)
      await pause()
      widerruft(h)
      await ok(h)
      expect(await aufServer(server, key, 'adas')).toBe(false)
      expect(eigeneZeilen(server)).toEqual(expect.arrayContaining(['athlete-1']))
      await zurueck(h)
      expect(labs(h)).toEqual([])
    })

    test('ohne Merkmal und ohne Antwort: Der Gesundheitsabgleich rührt nichts an und holt es nach', async () => {
      const { server, g, mitnehmen } = await vorher(dort())
      await mitnehmen()
      ohneMerkmal(g)
      await pause()
      widerruft(g)
      const stand = structuredClone(server.health)
      g.plan = (_n, _m, url) => (url.includes('athlete_documents') ? 500 : undefined)
      expect((await g.syncHealth(key)).ok).toBe(false)
      expect(server.health).toEqual(stand)
      g.plan = null
      await ok(g)
      expect(await aufServer(server, key, 'adas')).toBe(false)
    })

    test('im Team umbenannt: Das zweite Gerät erkennt sie, ihr Widerruf gilt, und zu Hause auch', async () => {
      const { server, g, t, mitnehmen } = await vorher(dort())
      const b = await neuesGeraet(server)
      await wechsel(b)
      await ok(b)
      await mitnehmen()
      await t.sync()
      t.edit(wer(g).id, () => ({ name: 'Ada M.', workouts: [] }))
      await t.sync()
      await wechsel(b)
      await ok(b)
      expect(labs(b, 'Ada M.')).toEqual(['adas', 'zwei'])
      await pause()
      tut(b, (h) => withdrawConsent(h, 'lab', now()), 'Ada M.')
      await ok(b)
      for (const id of ['adas', 'zwei']) expect(await aufServer(server, key, id)).toBe(false)
      server.pools[USER] = USER
      for (const x of [b, g]) {
        await wechsel(x)
        await ok(x)
        expect(x.data.athletes.map((a) => [a.id, a.health.labs])).toEqual([['athlete-1', []]])
      }
    })

    test('ihr eigenes Dokument fehlt im Konto: Der Abgleich ruht, sagt es, rührt nichts an und läuft weiter, sobald sie feststeht', async () => {
      const { server, g, mitnehmen } = await vorher(dort())
      await mitnehmen()
      const b = await neuesGeraet(server)
      const eigenes = server.documents.filter((d) => d.owner_id === USER)
      server.documents = server.documents.filter((d) => d.owner_id !== USER)
      const zeilen = structuredClone(server.health)
      await wechsel(b)
      expect(b.k.nebenwege.selfUnknown()).toBe(true)
      expect(await b.syncHealth(key)).toMatchObject({ ok: false, reason: 'self_unknown' })
      expect(b.data.athletes.flatMap((a) => a.health.labs)).toEqual([])
      expect(server.health).toEqual(zeilen)
      server.documents.push(...eigenes)
      await ok(b)
      expect(b.k.nebenwege.selfUnknown()).toBe(false)
      expect(labs(b)).toEqual(labs(g))
      expect(labs(b)).toEqual(['adas', 'zwei'])
    })

    test('aus dem Team gelöscht, ihre Kennung hat jemand anderes: Sein Widerruf und seine Löschung lassen ihre Zeilen in Ruhe, auch auf dem zweiten Gerät', async () => {
      const { server, g, t, mitnehmen, zurueck } = await vorher(dort())
      await mitnehmen()
      const b = await neuesGeraet(server)
      await wechsel(b)
      for (const x of [g, b]) await ok(x)
      const { id } = wer(g)
      await t.sync()
      t.removeAthlete(id)
      await t.sync()
      const row = server.documents.find((d) => d.owner_id === TRAINER && d.athlete_id === id)!
      // Neu belegt hat sie eine ältere App: Die Datenbank lässt die Personenkennung dann offen (Migration `person_uid`).
      server.stamp(Object.assign(row, { person_uid: null, schema_version: 57, document: { ...(row.document as object), ...JSON.parse(JSON.stringify(person(id, 'Cem', { createdAt: '2026-10-01T07:00:00.000Z' }))) }, deleted_at: null }))
      for (const x of [g, b]) {
        await wechsel(x)
        for (const c of x.conflicts) await x.decide(c, 'theirs')
        await wechsel(x)
        // Ohne Personenkennung kann Cem jeder sein: Der Abgleich der Gesundheitsangaben ruht, bis jemand antwortet.
        expect(x.k.nebenwege.selfUnknown()).toBe(true)
        expect(await x.syncHealth(key)).toMatchObject({ ok: false, reason: 'self_unknown' })
        expect(await x.k.chooseSelf(null)).toBe(true)
        await ok(x)
        const cem = x.data.athletes.find((a) => a.name === 'Cem')
        expect(cem?.health.labs ?? []).toEqual([])
        if (!cem) continue
        tut(x, (h) => grantConsent(h, 'lab', now()), 'Cem')
        await pause()
        tut(x, (h) => withdrawConsent(h, 'lab', now()), 'Cem')
        await ok(x)
        for (const l of ['adas', 'zwei']) expect(await aufServer(server, key, l)).toBe(true)
      }
      expect([g, b].some((x) => x.data.athletes.some((a) => a.name === 'Cem'))).toBe(true)
      await zurueck(g, b)
      for (const x of [g, b]) expect(labs(x)).toEqual(['adas', 'zwei'])
    })

    test('jemand löscht sie aus dem Team: Ihre Befunde im eigenen Konto bleiben', async () => {
      const { server, g, t, mitnehmen, zurueck } = await vorher(dort())
      await mitnehmen()
      await ok(g)
      const { id } = wer(g)
      await t.sync()
      t.removeAthlete(id)
      await t.sync()
      await g.sync()
      // Hier liegt noch etwas von ihr: Der Abgleich fragt, und der Mensch lässt sie gehen.
      for (const c of g.conflicts) await g.decide(c, 'theirs')
      await g.sync()
      expect(g.data.athletes.some((a) => a.name === 'Ada')).toBe(false)
      await ok(g)
      expect(await aufServer(server, key, 'adas')).toBe(true)
      await zurueck(g)
      expect(labs(g)).toEqual(['adas', 'zwei'])
    })
  })
}

test('die Trainerin im selben Team: Einwilligung und Widerruf für sie lassen Adas Zeilen in Ruhe', async () => {
  const { server, g, mitnehmen, zurueck } = await vorher([trainerin()])
  await mitnehmen()
  await ok(g)
  tut(g, (h) => grantConsent(h, 'lab', now()), 'Trainerin')
  tut(g, (h) => ({ ...h, labs: [lab('ihrer')] }), 'Trainerin')
  await ok(g)
  expect([labs(g), labs(g, 'Trainerin')]).toEqual([['adas', 'zwei'], ['ihrer']])
  await pause()
  tut(g, (h) => withdrawConsent(h, 'lab', now()), 'Trainerin')
  await ok(g)
  expect(await aufServer(server, key, 'ihrer')).toBe(false)
  await zurueck(g)
  expect(labs(g)).toEqual(['adas', 'zwei'])
})

test('mit einer zweiten Person aus demselben Import ins Team: Das zweite Gerät verwechselt sie nicht', async () => {
  const { server, g, mitnehmen } = await vorher([trainerin()])
  // Im selben Augenblick angelegt wie Ada, aber unter einer eigenen Kennung.
  g.speicher.setItem('kydon.data.v1', JSON.stringify({ ...g.data, athletes: [...g.data.athletes, person('eva', 'Eva', { createdAt: wer(g).createdAt })] }))
  await wechsel(g)
  await mitnehmen('Eva')
  const b = await neuesGeraet(server)
  await wechsel(b)
  await ok(b)
  expect([labs(b), labs(b, 'Eva'), labs(b, 'Trainerin')]).toEqual([['adas', 'zwei'], [], []])
})
