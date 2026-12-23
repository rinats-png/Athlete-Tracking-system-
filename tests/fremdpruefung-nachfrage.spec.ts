import { expect, test } from '@playwright/test'
import { changeHealth, consentFor, entryStanding, grantConsent, hasConsent, openConsents, withdrawConsent, withoutHeld } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { openPayload, openSealedKey } from '../src/lib/health/envelope'
import { exportAthlete, importAthlete } from '../src/lib/store/handover'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { AltGeraet, AUSGELIEFERT, vorhanden } from './altKern'
import { TRAINER, USER } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { antworte } from './zusageHilfen'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md) der Behebungen an `aaad00fd`:
 * U2, U4, U5, M2 («im Zweifel fragen»), S1 und S6. Synthetische Daten,
 * nachgestellter Server.
 */

const AT = '2026-12-01T08:00:00.000Z'
const MIN = 60_000
type Health = StoredAthlete['health']
const now = (u = 0) => new Date(Date.now() + u).toISOString()
const pause = () => new Promise((r) => setTimeout(r, 4))
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: at, updatedAt: at })
const mit = (id: string, at = now()) => (h: Health): Health => ({ ...h, labs: [...h.labs, lab(id, at)] })
const leer = (): StoredData => storeOf(person('athlete-1', 'Ada'))

let key: HealthKeys
let coach: { publicKeyB64: string; privateKey: CryptoKey }
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
  coach = (await (await Geraet.neu(new KernServer(), leer())).k.nebenwege.generateEnvelopeKeys())!
})

class MitTrainer extends KernServer {
  /** Läuft, wenn eine Abschrift gerade unterwegs ist. */
  unterwegs: (() => unknown) | null = null
  async request(user: string, input: string | { url: string }, init: RequestInit = {}) {
    const url = String(typeof input === 'string' ? input : input.url)
    if (url.includes('envelope_public_of')) return new Response(JSON.stringify(coach.publicKeyB64), { headers: { 'content-type': 'application/json' } })
    if (this.unterwegs && url.includes('/health_shares') && ['POST', 'PATCH'].includes((init.method ?? 'GET').toUpperCase())) {
      const tun = this.unterwegs
      this.unterwegs = null
      await tun()
    }
    return super.request(user, input, init)
  }
}
async function neu(server: KernServer, store = leer()) {
  const g = await Geraet.neu(server, store)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
const health = (g: Geraet, id = 'athlete-1') => g.athlete(id)!.health
const tu = (g: Geraet, fn: (h: Health) => Health, u = 0, id = 'athlete-1') => {
  const vorher = health(g, id)
  g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now(u)) }))
  g.k.nebenwege.noteHealthChange(id, vorher, health(g, id))
}
const ab = async (...gs: (Geraet | AltGeraet)[]) => {
  for (const g of gs) {
    expect((await (g instanceof AltGeraet ? g.sync(key) : g.syncHealth(key))).ok).toBe(true)
    if (g instanceof Geraet) await g.k.nebenwege.retractShares(() => g.data)
    await pause()
  }
}
const gilt = (g: Geraet, id = 'athlete-1') => withoutHeld(health(g, id)).labs.map((l) => l.id).sort()
async function oben(server: KernServer): Promise<string[]> {
  const out: string[] = []
  for (const row of server.health) {
    if (row.deleted_at) continue
    const klar = (await decryptJson(key, String(row.payload))) as { d?: { id?: string } } | null
    if (klar?.d?.id) out.push(klar.d.id)
  }
  return out.sort()
}
const beimTrainer = (server: KernServer) =>
  Promise.all(server.shares.map(async (row) => ((await openPayload((await openSealedKey(coach.privateKey, String(row.envelope)))!, String(row.payload))) as { entries: { id: string }[] }).entries.map((e) => e.id)))
const altDa = () => test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')

// --- U2: Zusage der älteren App und Widerruf, die nichts voneinander wussten ----

for (const vor of [0, 30]) {
  test(`N1 die ältere App willigt ein${vor ? `, ihre Uhr geht ${vor} Minuten vor` : ''}, danach widerruft ein neues Gerät, das davon nichts weiss: es wird gefragt, nie still gegolten`, async () => {
    altDa()
    const server = new MitTrainer()
    const alt = await AltGeraet.neu(server)
    const a = await neu(server)
    // Beide kennen dieselbe erste Zusage.
    tu(a, (h) => mit('erst')(grantConsent(h, 'lab', now())))
    await ab(a, alt)
    // Das ältere Gerät erneuert die Zusage und erfasst; es hat den Widerruf noch vor sich.
    const t = vor * MIN
    alt.change((h) => alt.k.withdrawConsent(h, 'lab', now(t)), now(t))
    await pause()
    alt.change((h) => mit('alt-x', now(t))(alt.k.grantConsent(h, 'lab', now(t))), now(t))
    await pause()
    // Danach, in Wirklichkeit das letzte Wort: der Mensch widerruft auf dem neuen Gerät.
    tu(a, (h) => withdrawConsent(h, 'lab', now()))
    await ab(alt, a, alt, a)
    const c = consentFor(health(a), 'lab')
    console.log(`N1 Uhr +${vor} min: Zusage ${c.state}, gilt: ${gilt(a)}, Server: ${await oben(server)}`)
    expect(hasConsent(health(a), 'lab'), 'der spätere Widerruf ist still übergangen').toBe(false)
  })
}

// --- M2: Einträge ohne Kennung ---------------------------------------------------

test('N2 zur Kenntnis: nach Widerruf und neuer Zusage, auch in der älteren App: wie oft fragt die neue nach ihren Einträgen?', async () => {
  altDa()
  const server = new MitTrainer()
  const alt = await AltGeraet.neu(server)
  const a = await neu(server)
  tu(a, (h) => grantConsent(h, 'lab', now()))
  await pause()
  tu(a, (h) => withdrawConsent(h, 'lab', now()))
  await pause()
  tu(a, (h) => grantConsent(h, 'lab', now()))
  await ab(a, alt)
  // Nach jedem Widerruf in der neuen App liest die ältere «widerrufen» und lässt nichts erfassen, bis der Mensch dort einwilligt.
  expect(alt.k.hasConsent(alt.health, 'lab')).toBe(false)
  await pause()
  alt.change((h) => alt.k.grantConsent(h, 'lab', now()))
  let gefragt = 0
  for (let n = 0; n < 4; n++) {
    alt.change(mit(`x${n}`))
    await ab(alt, a)
    if (openConsents(health(a)).length > 0) {
      gefragt++
      await antworte(a, 'athlete-1', 'lab', true)
      await ab(a, alt)
    }
  }
  await ab(alt, a, alt)
  console.log(`N2 vier Einträge der älteren App nach der neuen Zusage: ${gefragt} Nachfragen; gilt danach: ${gilt(a)}`)
  expect(gilt(a)).toEqual(['x0', 'x1', 'x2', 'x3'])
})

test('N3 zwei neue Geräte antworten zugleich verschieden auf einen Eintrag der älteren App: am Ende einig, und das «verwerfen» gewinnt nicht still gegen später Erfasstes', async () => {
  altDa()
  const server = new MitTrainer()
  const [a, b] = [await neu(server), await neu(server)]
  const alt = await AltGeraet.neu(server)
  alt.change((h) => alt.k.grantConsent(h, 'lab', now()))
  await ab(alt, a, b)
  tu(b, (h) => withdrawConsent(h, 'lab', now()))
  await pause()
  tu(b, (h) => grantConsent(h, 'lab', now()))
  await pause()
  alt.change(mit('x'))
  await ab(alt, a, b, a)
  expect([a, b].map((g) => health(g).labs.map((l) => entryStanding(health(g), 'lab', l)).join())).toEqual(['open', 'open'])
  await antworte(a, 'athlete-1', 'lab', true)
  await antworte(b, 'athlete-1', 'lab', false)
  await pause()
  if (hasConsent(health(b), 'lab')) tu(b, mit('danach'))
  await ab(a, b, a, b, alt, a, b)
  const bild = [a, b].map((g) => `${consentFor(health(g), 'lab').state} ${gilt(g)} offen ${JSON.stringify(openConsents(health(g)))}`)
  console.log(`N3 ${bild.join(' / ')}; Server ${await oben(server)}`)
  expect(bild[0]).toBe(bild[1])
  expect(gilt(a)).toContain('danach')
})

test('N10 die Uhr des neuen Geräts geht 30 Minuten vor, die ältere App reicht dessen Eintrag ohne Kennung weiter: zwei neue Geräte beurteilen ihn gleich', async () => {
  altDa()
  const server = new MitTrainer()
  const [a, b] = [await neu(server), await neu(server)]
  const alt = await AltGeraet.neu(server)
  const vor = 30 * MIN
  tu(a, (h) => grantConsent(h, 'lab', now(vor)), vor)
  await pause()
  tu(a, (h) => withdrawConsent(h, 'lab', now(vor)), vor)
  await pause()
  tu(a, (h) => grantConsent(h, 'lab', now(vor)), vor)
  await pause()
  tu(a, mit('x', now(vor)), vor)
  // Die ältere App holt ihn, hält ihn für neu und schreibt ihn zurück; erst danach kommt B.
  await ab(a, alt, alt, b, a, b, alt, a, b)
  const urteil = [a, b].map((g) => health(g).labs.map((l) => `${l.id} ${entryStanding(health(g), 'lab', l)}`).join())
  console.log(`N10 ${urteil.join(' / ')}`)
  expect(urteil[0]).toBe(urteil[1])
})

// --- U4: Zusagen aus einer Datei ---------------------------------------------------

async function kopie(auf: Geraet, von: Geraet, id = 'athlete-1') {
  const text = exportAthlete({ ...von.data, activeAthleteId: id }, id)!
  const r = importAthlete(text, auf.data)
  expect(r.ok).toBe(true)
  auf.act(() => r.data!)
  return r.athleteId!
}

test('N4 die Kopie wartet auf Gerät A, das Original wird auf B widerrufen: die Kopie geht überall, auch von einem dritten Gerät', async () => {
  const server = new MitTrainer()
  const [a, b, c] = [await neu(server), await neu(server), await neu(server)]
  tu(a, (h) => mit('l1')(grantConsent(h, 'lab', now())))
  await ab(a, b)
  const id = await kopie(a, a)
  expect(id).not.toBe('athlete-1')
  await ab(a)
  expect((await oben(server))).toEqual(['l1'])
  await pause()
  tu(b, (h) => withdrawConsent(h, 'lab', now()))
  await ab(b, a, b, a, c)
  expect(health(a, id).labs).toEqual([])
  expect(await oben(server)).toEqual([])
  expect(consentFor(health(a, id), 'lab').state).toBe('withdrawn')
})

test('N5 dieselbe Person, Zusage und Widerruf bekannt nur am Server: eine alte Datei auf einem neuen Gerät geht nicht hinaus und gilt nicht', async () => {
  const server = new MitTrainer()
  const a = await neu(server)
  tu(a, (h) => mit('l1')(grantConsent(h, 'lab', now())))
  await ab(a)
  const text = exportAthlete(a.data, 'athlete-1')!
  await pause()
  tu(a, (h) => withdrawConsent(h, 'lab', now()))
  await ab(a)
  // Ein Gerät, das nur den leeren Anfang hat; die Datei bringt die Person.
  const c = await neu(server, storeOf(person('anfang', 'Neu')))
  const r = importAthlete(text, c.data)
  expect(r.ok).toBe(true)
  c.act(() => r.data!)
  const id = r.athleteId!
  const gleich = id === 'athlete-1'
  const vorher = { gilt: gilt(c, id), offen: openConsents(health(c, id)).length }
  await ab(c, a, c)
  console.log(`N5 gleiche Kennung: ${gleich}; vor dem Abgleich gilt ${JSON.stringify(vorher)}, danach ${gilt(c, id)}; Server ${await oben(server)}`)
  expect(vorher.gilt).toEqual([])
  expect(gilt(c, id)).toEqual([])
  expect(await oben(server)).toEqual([])
})

test('N6 eine Kopie der Kopie, und die erste wird mit «verwerfen» beantwortet: die zweite gilt nicht von selbst', async () => {
  const server = new MitTrainer()
  const a = await neu(server)
  tu(a, (h) => mit('l1')(grantConsent(h, 'lab', now())))
  await ab(a)
  const eins = await kopie(a, a)
  const zwei = await kopie(a, a, eins)
  expect(new Set([eins, zwei, 'athlete-1']).size).toBe(3)
  await antworte(a, eins, 'lab', false)
  await ab(a)
  console.log(`N6 Original ${gilt(a)}; erste Kopie ${gilt(a, eins)}; zweite ${gilt(a, zwei)} (${consentFor(health(a, zwei), 'lab').state})`)
  expect(gilt(a), 'das Original gilt weiter').toEqual(['l1'])
  expect(gilt(a, eins)).toEqual([])
  expect(gilt(a, zwei)).toEqual([])
})

test('N11 dieselbe Person, Kennung und Zusage, die das Konto kennt: sie gilt ohne Rückfrage, und der Widerruf auf B trifft sie danach trotzdem', async () => {
  const server = new MitTrainer()
  const [a, b] = [await neu(server), await neu(server)]
  tu(a, (h) => mit('l1')(grantConsent(h, 'lab', now())))
  await ab(a, b)
  const c = await neu(server, storeOf(person('anfang', 'Neu')))
  const r = importAthlete(exportAthlete(a.data, 'athlete-1')!, c.data)
  expect(r.ok).toBe(true)
  c.act(() => r.data!)
  expect(r.athleteId).toBe('athlete-1')
  expect(gilt(c)).toEqual([])
  await ab(c)
  expect(gilt(c)).toEqual(['l1'])
  await pause()
  tu(b, (h) => withdrawConsent(h, 'lab', now()))
  await ab(b, c)
  expect(health(c).labs).toEqual([])
  expect(await oben(server)).toEqual([])
})

for (const freigeben of [false, true]) {
  test(`N9 die Person fehlt auf A kurz und kommt aus ihrer Datei zurück, Zusage auf A bekannt, Widerruf auf B noch nicht: ${freigeben ? 'freigegeben' : 'abgeglichen'} wird nichts Widerrufenes`, async () => {
    const server = new MitTrainer()
    const [a, b] = [await neu(server, { ...leer(), athletes: [person('athlete-1', 'Ada'), person('b2', 'Bea')] }), await neu(server)]
    tu(a, (h) => mit('l1')(grantConsent(h, 'lab', now())))
    await ab(a, b)
    const text = exportAthlete(a.data, 'athlete-1')!
    await pause()
    // Auf A ist die Person kurz nicht da (Wiederherstellung einer Datei), ohne Abgleich dazwischen.
    a.act((d) => ({ ...d, athletes: d.athletes.filter((x) => x.id !== 'athlete-1'), activeAthleteId: 'b2' }))
    tu(b, (h) => withdrawConsent(h, 'lab', now()))
    await ab(b)
    const r = importAthlete(text, a.data)
    expect(r.ok).toBe(true)
    a.act(() => r.data!)
    const id = r.athleteId!
    const vorher = gilt(a, id)
    if (freigeben) await a.k.nebenwege.shareCategory(id, 'lab', health(a, id), TRAINER)
    else await ab(a, b, a)
    console.log(`N9 gleiche Kennung ${id === 'athlete-1'}; vorher gilt ${vorher}; danach ${gilt(a, id)}; Server ${await oben(server)}; Trainer ${JSON.stringify(await beimTrainer(server))}`)
    expect(await oben(server)).toEqual([])
    expect((await beimTrainer(server)).flat()).toEqual([])
  })
}

// --- S1, S6: Kürzen -----------------------------------------------------------------

test('N7 während «Auffrischen» unterwegs ist, gehen 250 Einträge auf einmal: keiner bleibt beim Trainer', async () => {
  const server = new MitTrainer()
  const a = await neu(server)
  tu(a, (h) => ({ ...grantConsent(h, 'lab', now()), labs: [] }))
  tu(a, (h) => ({ ...h, labs: Array.from({ length: 260 }, (_, i) => lab(`l${i}`)) }))
  await ab(a)
  expect((await a.k.nebenwege.shareCategory('athlete-1', 'lab', health(a), TRAINER)).ok).toBe(true)
  server.unterwegs = async () => {
    tu(a, (h) => ({ ...h, labs: h.labs.slice(250) }))
    await a.k.nebenwege.retractShares(() => a.data)
  }
  await a.k.nebenwege.shareCategory('athlete-1', 'lab', health(a), TRAINER)
  await a.k.nebenwege.retractShares(() => a.data)
  await ab(a)
  const dort = (await beimTrainer(server)).flat()
  const zuviel = dort.filter((id) => !health(a).labs.some((l) => l.id === id))
  expect(zuviel.length, `gelöscht und noch beim Trainer: ${zuviel.slice(0, 5)} …`).toBe(0)
})

test('N8 zweimal hintereinander gelöscht, jedes Mal während die Abschrift unterwegs ist, und die dritte scheitert: beim nächsten Start ist alles weg, die Freigabe steht', async () => {
  const server = new MitTrainer()
  const a = await neu(server)
  tu(a, (h) => ({ ...grantConsent(h, 'lab', now()) }))
  tu(a, (h) => ({ ...h, labs: ['a', 'b', 'c', 'd'].map((id) => lab(id)) }))
  await ab(a)
  expect((await a.k.nebenwege.shareCategory('athlete-1', 'lab', health(a), TRAINER)).ok).toBe(true)
  const weg = (id: string) => tu(a, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }))
  server.unterwegs = (): void => {
    weg('a')
    server.unterwegs = (): void => {
      weg('b')
      // Genau die nächste Abschrift kommt nicht an.
      let offen = true
      a.plan = (_n, method, url) => {
        if (!offen || !url.includes('/health_shares') || !['POST', 'PATCH'].includes(method)) return undefined
        offen = false
        return 503
      }
    }
  }
  const erg = await a.k.nebenwege.shareCategory('athlete-1', 'lab', health(a), TRAINER)
  for (let i = 0; i < 2; i++) await a.k.nebenwege.retractShares(() => a.data)
  console.log(`N8 Auffrischen: ${JSON.stringify(erg)}; beim Trainer ${JSON.stringify(await beimTrainer(server))}`)
  expect(await beimTrainer(server)).toEqual([['c', 'd']])
})
