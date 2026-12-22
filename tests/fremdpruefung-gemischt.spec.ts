import { expect, test } from '@playwright/test'
import { changeHealth, consentFor, entryStanding, grantConsent, hasConsent, withdrawConsent, withoutHeld } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { openPayload, openSealedKey } from '../src/lib/health/envelope'
import type { StoredAthlete, StoredData, StoredLabEntry, StoredPhotoEntry } from '../src/lib/store/localStore'
import { AltGeraet, AUSGELIEFERT, vorhanden } from './altKern'
import { FakeServer, TRAINER, USER, device } from './syncServer'
import { parseStoredData } from '../src/lib/store/schema'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): Zufallsläufe mit zwei neuen
 * Geräten und einem mit der ausgelieferten älteren App, für Laborwerte und
 * Vergleichsfotos, und Fotos in voller Grösse. Synthetische Daten, nachgestellter Server.
 */

const AT = '2026-12-01T08:00:00.000Z'
const H = 3_600_000
type Health = StoredAthlete['health']
type Art = 'lab' | 'photos'
const LISTE = { lab: 'labs', photos: 'photos' } as const
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: at, updatedAt: at })
const foto = (id: string, at = AT, zeichen = 60): StoredPhotoEntry => ({ id, day: '2026-12-01', pose: 'frontRelaxed', dataUrl: `data:image/jpeg;base64,${`bild${id}`.padEnd(zeichen - 23, 'A')}`, note: '', createdAt: at, updatedAt: at })
const dazu = (h: Health, art: Art, id: string, at: string): Health => (art === 'lab' ? { ...h, labs: [...h.labs, lab(id, at)] } : { ...h, photos: [...h.photos, foto(id, at)] })
const ohne = (h: Health, art: Art, id: string): Health => ({ ...h, [LISTE[art]]: (h[LISTE[art]] as { id: string }[]).filter((e) => e.id !== id) })
const ids = (h: Health, art: Art) => (h[LISTE[art]] as { id: string }[]).map((e) => e.id)
const now = (u = 0) => new Date(Date.now() + u).toISOString()
const pause = () => new Promise((r) => setTimeout(r, 4))
const blank = (): StoredData => storeOf(person('athlete-1', 'Ada'))

let key: HealthKeys
let coach: { publicKeyB64: string; privateKey: CryptoKey }
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
  coach = (await (await Geraet.neu(new KernServer(), blank())).k.nebenwege.generateEnvelopeKeys())!
})
test.beforeEach(() => { test.setTimeout(170_000) })

class MitTrainer extends KernServer {
  request(user: string, input: string | { url: string }, init: RequestInit = {}) {
    if (String(typeof input === 'string' ? input : input.url).includes('envelope_public_of')) return Promise.resolve(new Response(JSON.stringify(coach.publicKeyB64), { headers: { 'content-type': 'application/json' } }))
    return super.request(user, input, init)
  }
}
async function neu(server: KernServer, store = blank()) {
  const g = await Geraet.neu(server, store)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
const health = (g: Geraet) => g.athlete('athlete-1')!.health
const tu = (g: Geraet, fn: (h: Health) => Health, u = 0) => {
  const before = health(g)
  g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, now(u)) }))
  g.k.nebenwege.noteHealthChange('athlete-1', before, health(g))
}
const ab = async (g: Geraet) => {
  expect((await g.syncHealth(key)).ok).toBe(true)
  await g.k.nebenwege.retractShares(() => g.data)
}
const gib = (g: Geraet, art: Art) => g.k.nebenwege.shareCategory('athlete-1', art, health(g), TRAINER)
/** Lesbare Einträge am Server. */
async function oben(server: FakeServer): Promise<string[]> {
  const out: string[] = []
  for (const row of server.health) {
    if (row.deleted_at) continue
    const klar = (await decryptJson(key, String(row.payload))) as { d?: { id?: string } } | null
    if (klar?.d?.id) out.push(klar.d.id)
  }
  return out
}
async function beimTrainer(server: FakeServer): Promise<{ art: string; ids: string[] }[]> {
  return Promise.all(server.shares.map(async (row) => {
    const p = (await openPayload((await openSealedKey(coach.privateKey, String(row.envelope)))!, String(row.payload))) as { entries: { id: string }[] }
    return { art: String(row.category), ids: p.entries.map((e) => e.id) }
  }))
}
const zufall = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

interface Ende {
  bild: string
  /** Kennung → warum sie nirgends mehr sein darf. */
  weg: Map<string, string>
  /** Was kein Widerruf und keine Löschung treffen konnte. */
  bleibt: string[]
  /** Was die ältere App bei ihrem Widerruf vor sich hatte. */
  altWeg: Set<string>
  geraete: Geraet[]
  alt: AltGeraet
  server: MitTrainer
}

/** Ein Lauf: 26 Handlungen auf zwei neuen Geräten und einem alten, dann gleichen alle viermal ab. */
async function lauf(seed: number, falscheUhren: boolean): Promise<Ende> {
  const r = zufall(seed)
  const server = new MitTrainer()
  const gs = [await neu(server), await neu(server)]
  const alt = await AltGeraet.neu(server)
  const uhr = [0, 1, 2].map(() => (falscheUhren ? Math.round((r() * 4 - 2) * H) : 0))
  const log = [`Lauf ${seed}, Uhren ${uhr.map((u) => (u / H).toFixed(1))} (Gerät 2 ist die ältere App)`]
  const wissen = [0, 1, 2].map(() => new Set<string>())
  let dort = new Set<string>()
  const eintraege: { id: string; art: Art; seen: Set<string> }[] = []
  /** Alles, was etwas wegnehmen kann, je Kategorie. */
  const nimmt: { id: string; art: Art }[] = []
  const weg = new Map<string, string>()
  const altWeg = new Set<string>()
  const abgleich = async (i: number) => {
    if (i < 2) await ab(gs[i])
    else expect((await alt.sync(key)).ok).toBe(true)
    dort = new Set([...dort, ...wissen[i]])
    wissen[i] = new Set(dort)
  }
  for (let n = 0; n < 26; n++) {
    const i = Math.floor(r() * 3)
    const art: Art = r() < 0.5 ? 'lab' : 'photos'
    const x = r()
    const id = `h${n}`
    const e = `e${n}`
    const h = i < 2 ? health(gs[i]) : alt.health
    if (x < 0.36) {
      await abgleich(i)
      log.push(`${i} gleicht ab`)
    } else if (i === 2) {
      if (!alt.k.hasConsent(h, art)) {
        alt.change((y) => alt.k.grantConsent(y, art, now(uhr[2])), now(uhr[2]))
        log.push(`2 willigt ein (${art})`)
      } else if (x < 0.8) {
        alt.change((y) => dazu(y, art, e, now(uhr[2])), now(uhr[2]))
        eintraege.push({ id: e, art, seen: new Set(wissen[2]) })
        log.push(`2 erfasst ${e} (${art})`)
      } else {
        for (const y of ids(h, art)) altWeg.add(y)
        nimmt.push({ id, art })
        alt.change((y) => alt.k.withdrawConsent(y, art, now(uhr[2])), now(uhr[2]))
        log.push(`2 widerruft ${art} (${id})`)
      }
    } else {
      const g = gs[i]
      const state = consentFor(h, art).state
      const da = ids(h, art)
      const offen = (h[LISTE[art]] as { id: string; grant?: string }[]).filter((y) => entryStanding(h, art, y) === 'open')
      if (state === 'open' || offen.length > 0) {
        const ja = r() < 0.5
        if (!ja) {
          nimmt.push({ id, art })
          for (const y of offen) weg.set(y.id, `verworfen ${id}`)
        }
        await (g.k as unknown as { beantworteZusage: (a: string, c: string, ja: boolean) => unknown }).beantworteZusage('athlete-1', art, ja)
        log.push(`${i} antwortet ${ja ? 'behalten' : 'verwerfen'} (${art}, ${id})`)
      } else if (state !== 'granted') {
        tu(g, (y) => grantConsent(y, art, now(uhr[i])), uhr[i])
        log.push(`${i} willigt ein (${art})`)
      } else if (x < 0.66) {
        tu(g, (y) => dazu(y, art, e, now(uhr[i])), uhr[i])
        eintraege.push({ id: e, art, seen: new Set(wissen[i]) })
        log.push(`${i} erfasst ${e} (${art})`)
      } else if (x < 0.76 && da.length > 0) {
        const y = da[Math.floor(r() * da.length)]
        weg.set(y, `gelöscht ${id}`)
        tu(g, (z) => ohne(z, art, y), uhr[i])
        log.push(`${i} löscht ${y}`)
      } else if (x < 0.88) {
        log.push(`${i} gibt ${art} frei: ${(await gib(g, art)).ok}`)
      } else {
        for (const y of da) weg.set(y, `widerrufen ${id}`)
        nimmt.push({ id, art })
        tu(g, (y) => withdrawConsent(y, art, now(uhr[i])), uhr[i])
        log.push(`${i} widerruft ${art} (${id})`)
      }
    }
    wissen[i].add(id)
    await pause()
  }
  for (let k = 0; k < 4; k++) for (const i of [0, 1, 2]) { await abgleich(i); await pause() }
  const bleibt = eintraege.filter((e) => !weg.has(e.id) && !altWeg.has(e.id) && nimmt.every((w) => w.art !== e.art || e.seen.has(w.id))).map((e) => e.id)
  return { bild: log.join('\n'), weg, bleibt, altWeg, geraete: gs, alt, server }
}

for (const falscheUhren of [false, true]) {
  for (let block = 0; block < 6; block++) {
    test(`M1 gemischte Fassungen, Läufe ${block * 20 + 1} bis ${block * 20 + 20}, ${falscheUhren ? 'falsche' : 'richtige'} Uhren: auf den neuen Geräten Widerrufenes und Gelöschtes ist weg, auch beim Trainer`, async () => {
      test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
      const fehler: string[] = []
      let geprueft = 0
      let altUnwirksam = 0
      let verloren = 0
      let uneinig = 0
      for (let seed = block * 20 + 1; seed <= block * 20 + 20; seed++) {
        const { bild, weg, bleibt, altWeg, geraete, alt, server } = await lauf(seed, falscheUhren)
        const melde = (was: string) => fehler.push(`${was}\n${bild}`)
        const dort = await oben(server)
        const trainer = await beimTrainer(server)
        const da = (id: string) => [...geraete.map((g) => [...ids(health(g), 'lab'), ...ids(health(g), 'photos')].includes(id)), dort.includes(id), trainer.some((s) => s.ids.includes(id))]
        for (const [id, warum] of weg) {
          geprueft++
          if (da(id).includes(true)) melde(`${id}, ${warum}, ist noch da (neu, neu, Server, Trainer): ${da(id)}`)
        }
        for (const art of ['lab', 'photos'] as const) {
          const bilder = geraete.map((g) => `${consentFor(health(g), art).state} ${ids(withoutHeld(health(g)), art).sort()}`)
          // Eigener Fall: M2.
          if (bilder[0] !== bilder[1]) uneinig++
          if (trainer.some((s) => s.art === art) && !geraete.every((g) => hasConsent(health(g), art))) melde(`Freigabe ${art} ohne geltende Einwilligung`)
        }
        for (const id of bleibt) {
          if (da(id).slice(0, 3).includes(true)) continue
          verloren++
          // Geht ihre Uhr nach, schickt die ältere App Neues nie ab; das kann die neue Fassung nicht heilen.
          if (!falscheUhren && ![...ids(alt.health, 'lab'), ...ids(alt.health, 'photos')].includes(id)) melde(`${id} hat niemand weggenommen, und er ist nirgends mehr`)
        }
        for (const id of altWeg) if (!weg.has(id) && geraete.some((g) => [...ids(withoutHeld(health(g)), 'lab'), ...ids(withoutHeld(health(g)), 'photos')].includes(id))) altUnwirksam++
      }
      console.log(`M1 ${falscheUhren ? 'falsche' : 'richtige'} Uhren, Block ${block + 1}: ${geprueft} weggenommene geprüft; von der älteren App widerrufen, auf neuen Geräten noch gültig: ${altUnwirksam}; ohne Grund auf keinem neuen Gerät und nicht am Server: ${verloren}; neue Geräte uneinig: ${uneinig}`)
      expect(geprueft).toBeGreaterThan(10)
      expect(fehler.length, `${fehler.length} Verstösse, der erste: ${fehler[0]}`).toBe(0)
    })
  }
}

test('M2 ein Eintrag der älteren App, alle Uhren richtig: zwei neue Geräte beurteilen ihn gleich', async () => {
  test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
  const server = new MitTrainer()
  const [a, b] = [await neu(server), await neu(server)]
  const alt = await AltGeraet.neu(server)
  const abAlt = async () => expect((await alt.sync(key)).ok).toBe(true)
  alt.change((h) => alt.k.grantConsent(h, 'photos', now()))
  await abAlt()
  await ab(a)
  await ab(b)
  await pause()
  // B widerruft und willigt neu ein; das ältere Gerät erfasst danach, ohne davon zu wissen.
  tu(b, (h) => withdrawConsent(h, 'photos', now()))
  await pause()
  tu(b, (h) => grantConsent(h, 'photos', now()))
  await pause()
  alt.change((h) => dazu(h, 'photos', 'x', now()))
  await abAlt()
  await ab(a)
  for (let i = 0; i < 4; i++) { await ab(b); await ab(a); await abAlt() }
  const urteil = [a, b].map((g) => health(g).photos.map((p) => entryStanding(health(g), 'photos', p)).join())
  console.log(`M2 A: ${urteil[0]}, B: ${urteil[1]}; B kann ihn freigeben: ${(await gib(b, 'photos')).ok && (await beimTrainer(server))[0].ids.includes('x')}`)
  expect(urteil[0]).toBe(urteil[1])
})

for (const partner of ['die neue', 'ebenfalls die ältere'] as const) {
  test(`M3 zur Kenntnis: die ältere App widerruft, während ein anderes Gerät (${partner} App) etwas an den Einwilligungen geändert hat`, async () => {
    test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
    const server = new MitTrainer()
    const alt = await AltGeraet.neu(server)
    const andere = partner === 'die neue' ? await neu(server) : await AltGeraet.neu(server)
    const abAlt = async (g: AltGeraet) => expect((await g.sync(key)).ok).toBe(true)
    const abAndere = () => (andere instanceof AltGeraet ? abAlt(andere) : ab(andere))
    alt.change((h) => dazu(alt.k.grantConsent(h, 'lab', now()), 'lab', 'x', now()))
    await abAlt(alt)
    await abAndere()
    await pause()
    if (andere instanceof AltGeraet) andere.change((h) => andere.k.grantConsent(h, 'meds', now()))
    else tu(andere, (h) => grantConsent(h, 'meds', now()))
    await abAndere()
    await pause()
    alt.change((h) => alt.k.withdrawConsent(h, 'lab', now()))
    await abAlt(alt)
    await abAndere()
    await abAlt(alt)
    // Kein Urteil über die neue Fassung: der Widerruf ist schon auf dem älteren Gerät überschrieben.
    console.log(`M3 ${partner}: auf dem älteren Gerät gilt die Einwilligung wieder: ${alt.k.hasConsent(alt.health, 'lab')}; der Befund steht am Server: ${(await oben(server)).includes('x')}`)
  })
}

test('M4 zur Kenntnis: wann ein Eintrag der älteren App auf ihrem Gerät liegen bleibt, obwohl alle Uhren richtig gehen', async () => {
  test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
  // Feste Zeiten statt Zufall: der Server und das ältere Gerät lesen dieselbe Uhr.
  const start = Date.parse('2026-12-20T08:00:00.000Z')
  const um = (s: number) => new Date(start + s * 1000).toISOString()
  const versuch = async (fall: 'nach dem Abgleich' | 'während des Abgleichs', partner: 'die neue' | 'die ältere') => {
    const server = new MitTrainer()
    let t = 0
    server.time = () => start + t * 1000
    const alt = await AltGeraet.neu(server)
    const zweites = partner === 'die neue' ? await neu(server) : await AltGeraet.neu(server)
    const abAlt = async () => expect((await alt.sync(key)).ok).toBe(true)
    alt.change((h) => alt.k.grantConsent(h, 'lab', um(0)), um(0))
    await abAlt()
    t = 10
    if (fall === 'nach dem Abgleich') {
      // Zuerst erfasst, dann schreibt ein anderes Gerät, dann gleicht das ältere ab.
      alt.change((h) => dazu(h, 'lab', 'x', um(10)), um(10))
    } else {
      // Der Lauf hat den Bestand schon gelesen, da erfasst der Mensch; danach schreibt der Lauf selbst.
      alt.change((h) => dazu(h, 'lab', 'vorher', um(10)), um(10))
      t = 12
      const lauf = alt.sync(key)
      alt.change((h) => dazu(h, 'lab', 'x', um(11)), um(11))
      expect((await lauf).ok).toBe(true)
    }
    t = 20
    if (zweites instanceof AltGeraet) expect((await zweites.sync(key)).ok).toBe(true)
    else await ab(zweites)
    for (t = 30; t < 90; t += 10) await abAlt()
    const e = { hier: ids(alt.health, 'lab').includes('x'), dort: (await oben(server)).includes('x'), umgestiegen: false }
    // Dasselbe Gerät bekommt die neue App: sie übernimmt den Bestand und gleicht selbst ab.
    const bestand = parseStoredData(JSON.parse(JSON.stringify((alt as unknown as { data: unknown }).data))).data
    if (!bestand) throw new Error('Bestand nicht übernommen')
    const danach = await neu(server, bestand)
    await ab(danach)
    e.umgestiegen = (await oben(server)).includes('x')
    return e
  }
  for (const partner of ['die neue', 'die ältere'] as const) for (const fall of ['nach dem Abgleich', 'während des Abgleichs'] as const) {
    const e = await versuch(fall, partner)
    console.log(`M4 erfasst ${fall}, zweites Gerät hat ${partner} App: auf dem älteren Gerät ${e.hier}, am Server nach sechs weiteren Abgleichen ${e.dort}, nach dem Umstieg auf die neue App ${e.umgestiegen}`)
    expect(e.umgestiegen).toBe(true)
  }
})

// --- Fotos in voller Grösse -----------------------------------------------------

const VOLL = 160_000
async function album(zahl: number, server = new MitTrainer()) {
  const store = blank()
  const h = store.athletes[0].health
  store.athletes[0].health = { ...grantConsent(h, 'photos', AT), photos: Array.from({ length: zahl }, (_, i) => foto(`p${i}`, AT, VOLL)) }
  return { server, a: await neu(server, store) }
}
const marke = (id: string) => `base64,bild${id}A`
const aufGeraet = (g: Geraet, id: string) => [...Array(g.speicher.length).keys()].some((i) => g.speicher.getItem(g.speicher.key(i)!)!.includes(marke(id))) || JSON.stringify([...g.ablage.values()]).includes(marke(id))

test('F1 Fotos in voller Grösse: Abgleich, Freigabe, Löschen eines einzelnen und Widerruf; die Grenzen der Tabellen halten', async () => {
  const { server, a } = await album(8)
  const b = await neu(server)
  await ab(a)
  expect((await gib(a, 'photos')).ok).toBe(true)
  await ab(b)
  expect(health(b).photos.map((p) => p.dataUrl.length)).toEqual(Array(8).fill(VOLL))
  expect(Math.max(...server.health.map((r) => String(r.payload).length)), 'health_entries: 256 KB je Zeile').toBeLessThanOrEqual(256 * 1024)
  const laenge = String(server.shares[0].payload).length
  console.log(`F1 Abschrift mit 8 Fotos: ${(laenge / 1024 / 1024).toFixed(2)} MB von 8`)
  expect(laenge).toBeLessThanOrEqual(8 * 1024 * 1024)
  tu(b, (h) => ohne(h, 'photos', 'p3'))
  await ab(b)
  await ab(a)
  expect((await beimTrainer(server))[0].ids).toEqual(['p0', 'p1', 'p2', 'p4', 'p5', 'p6', 'p7'])
  expect(await oben(server)).not.toContain('p3')
  for (const g of [a, b]) expect(aufGeraet(g, 'p3')).toBe(false)
  tu(a, (h) => withdrawConsent(h, 'photos', now()))
  await ab(a)
  await ab(b)
  expect(server.shares).toEqual([])
  expect(await oben(server)).toEqual([])
  for (const g of [a, b]) for (let i = 0; i < 8; i++) expect(aufGeraet(g, `p${i}`), `p${i}`).toBe(false)
})

test('F2 auf dem zweiten Gerät ist kein Platz für die Fotos: am Server und auf dem ersten bleibt alles, und mit Platz kommt alles an', async () => {
  const { server, a } = await album(6)
  await ab(a)
  const b = await neu(server)
  tu(b, (h) => dazu(grantConsent(h, 'lab', now()), 'lab', 'b-1', now()))
  const grenze = b.speicher.max
  b.speicher.max = 400_000
  for (let i = 0; i < 3; i++) await b.syncHealth(key).catch(() => null)
  console.log(`F2 ohne Platz: B meldet ${JSON.stringify(await b.syncHealth(key).catch((e: Error) => e.message))}, hat ${health(b).photos.length} Fotos`)
  expect(health(b).labs.map((l) => l.id), 'Eigenes bleibt').toEqual(['b-1'])
  expect((await oben(server)).filter((id) => id.startsWith('p')).length).toBe(6)
  await ab(a)
  expect(health(a).photos).toHaveLength(6)
  b.speicher.max = grenze
  await ab(b)
  await ab(b)
  expect(health(b).photos).toHaveLength(6)
  await ab(a)
  expect(health(a).photos).toHaveLength(6)
  expect(health(a).labs.map((l) => l.id)).toEqual(['b-1'])
})

test('F3 unklare Foto-Einwilligung in der App: kein Bild zu sehen, keines geht hinaus; nach «verwerfen» liegt es nicht mehr auf dem Gerät', async ({ browser }) => {
  const store = blank()
  const a = store.athletes[0]
  a.profile = { ...a.profile, birthDate: '1990-01-01', onboardingCompletedAt: AT }
  let h = changeHealth(grantConsent(a.health, 'photos', AT), (x) => ({ ...x, photos: [foto('q1', AT, 5_000)] }), AT)
  h = { ...h, consents: [{ ...h.consents[0], withdrawals: [{ at: '2026-12-01T09:00:00.000Z', grants: [] }] }] }
  expect(consentFor(h, 'photos').state).toBe('open')
  a.health = h
  const { page } = await device(browser, new FakeServer(), store)
  const hinaus: string[] = []
  page.on('request', (r) => { if ((r.postData() ?? '').includes(marke('q1'))) hinaus.push(r.url()) })
  const bild = page.locator(`img[src*="${marke('q1')}"]`)
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  const frage = page.getByTestId('consent-open-photos')
  await expect(frage).toBeVisible({ timeout: 20_000 })
  for (const seite of ['/', '/verlauf', '/peakweek', '/bericht', '/profil', '/gesundheit']) {
    await page.goto(seite, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1_000)
    expect(await bild.count(), seite).toBe(0)
  }
  await frage.getByTestId('consent-open-drop').click()
  await expect(frage).toHaveCount(0)
  await page.waitForTimeout(3_000)
  await page.reload()
  await page.waitForTimeout(3_000)
  const reste = await page.evaluate(async (m) => {
    const out: string[] = Object.keys(localStorage).filter((k) => localStorage.getItem(k)!.includes(m)).map((k) => `localStorage ${k}`)
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((ok, no) => { const q = indexedDB.open(name!); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
      for (const s of db.objectStoreNames) {
        const all = await new Promise<unknown[]>((ok) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => ok(q.result as unknown[]) })
        if (all.some((x) => (JSON.stringify(x) ?? '').includes(m))) out.push(`IndexedDB ${name}/${s}`)
      }
      db.close()
    }
    return out
  }, marke('q1'))
  expect(hinaus).toEqual([])
  expect(reste, 'das verworfene Foto liegt noch auf dem Gerät').toEqual([])
})
