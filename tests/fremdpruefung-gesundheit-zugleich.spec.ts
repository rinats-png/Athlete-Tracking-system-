import { expect, test } from '@playwright/test'
import { appendFileSync } from 'node:fs'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): zwei Geräte ändern und löschen denselben Gesundheitseintrag.
 * Statt Zufall alle Abfolgen bis KYDON_TIEFE Schritte, mit eigenem Buch: wer hat welchen Wert vor sich gehabt?
 * Im geprüften Stand laufen lassen. KYDON_AUS=<datei> schreibt die roten Abfolgen, KYDON_NUR=«a; b» spielt eine nach.
 */
const TIEFE = Number(process.env.KYDON_TIEFE ?? 3)
const ID = 'athlete-1'
const AT = '2026-12-01T08:00:00.000Z'
const START = 48
const befund = (value: number, updatedAt = AT) => ({ id: 'l1', day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt }) as StoredLabEntry
const ARTEN = ['ab', 'verloren1', 'verloren2', 'zugleich', 'zugleich+verloren', 'zu', 'ändert', 'löscht'] as const
type Schritt = `${0 | 1} ${(typeof ARTEN)[number]}`
const SCHRITTE = [0, 1].flatMap((g) => ARTEN.map((art) => `${g} ${art}` as Schritt))

/** Jede Änderung eine eigene Zeit; mit KYDON_GLEICH=1 tragen alle dieselbe Millisekunde. */
let uhr = Date.now()
const jetzt = () => new Date(process.env.KYDON_GLEICH ? uhr : (uhr = Math.max(uhr + 1, Date.now()))).toISOString()

let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))! })

const wert = (g: Geraet) => g.athlete(ID)?.health.labs.find((l) => l.id === 'l1')?.value ?? null
const gesichert = async (g: Geraet) => (await Promise.all(g.k.readUnsent().map((c) => g.k.unsentData(c.at)))).flatMap((d) => d?.athletes.flatMap((a) => a.health.labs.map((l) => l.value as number)) ?? [])
const aendere = (g: Geraet, fn: (h: StoredAthlete['health']) => StoredAthlete['health']) => g.edit(ID, (a) => ({ health: changeHealth(a.health, fn, jetzt()) }))
async function konto(server: KernServer): Promise<number | null> {
  for (const row of server.health) {
    const { d } = (await decryptJson(key, String(row.payload))) as { d: { marker?: string; value?: number } | null }
    if (d?.marker && !row.deleted_at) return d.value!
  }
  return null
}

const zeige = process.env.KYDON_NUR ? async (was: string, server: KernServer, g: Geraet[]) => console.log(was.padEnd(24), 'Konto', await konto(server), ...(await Promise.all(g.map(async (d, i) => `| ${i}: ${wert(d)} gesichert ${JSON.stringify(await gesichert(d))}`)))) : async () => {}

async function spiele(folge: Schritt[]): Promise<{ rot: string[]; wirkte: boolean }> {
  const server = new KernServer()
  const ada = person(ID, 'Ada')
  const g = [await Geraet.neu(server, storeOf({ ...ada, health: { ...grantConsent(ada.health, 'lab', AT), labs: [befund(START)] } }))]
  await g[0].syncHealth(key)
  g.push(await Geraet.neu(server, storeOf(person(ID, 'Ada'))))
  for (const i of [1, 0, 1]) await g[i].syncHealth(key)
  let next = 50
  const getippt: number[] = []
  /** Ersetzt oder gelöscht von jemandem, der genau diesen Wert vor sich hatte. */
  const abgeloest = new Set<number>()
  const geloescht = new Set<number>()
  let wirkte = true
  for (const schritt of folge) {
    const i = Number(schritt[0]) as 0 | 1
    const art = schritt.slice(2)
    const d = g[i]
    const vorher = wert(d)
    if (art === 'ändert') {
      const neu = next++
      const zeit = jetzt()
      aendere(d, (h) => ({ ...h, labs: vorher == null ? [...h.labs, befund(neu, jetzt())] : h.labs.map((l) => ({ ...l, value: neu, updatedAt: zeit })) }))
      if (vorher == null) { wirkte = false; break } // neu anlegen gäbe es unter anderer Kennung
      abgeloest.add(vorher)
      getippt.push(neu)
    } else if (art === 'löscht') {
      if (vorher == null) { wirkte = false; break }
      aendere(d, (h) => ({ ...h, labs: [] }))
      abgeloest.add(vorher)
      geloescht.add(vorher)
    } else if (art === 'zu') g[i] = await d.neuGeladen()
    else {
      await zeige(`  vor ${schritt}`, server, g)
      let schreiben = 0
      let einmal = true
      if (art.includes('zugleich')) d.vor = async (method) => {
        if (!einmal || method === 'GET') return
        einmal = false
        await g[1 - i].syncHealth(key)
      }
      const soll = art === 'verloren2' ? 2 : art.includes('verloren') ? 1 : 0
      let traf = soll === 0
      if (soll) d.plan = (_n: number, method: string) => {
        if (method === 'GET' || ++schreiben !== soll) return undefined
        traf = true
        return 'lost'
      }
      await d.syncHealth(key)
      d.vor = d.plan = null
      if (!traf || (art.includes('zugleich') && einmal)) { wirkte = false; break }
    }
  }
  await zeige(folge.join('; '), server, g)
  if (!wirkte) return { rot: [], wirkte }
  const rot: string[] = []
  for (let runde = 0; runde < 3; runde++) for (const d of g) {
    const r = await d.syncHealth(key)
    if (!r.ok) rot.push(`meldet ${r.reason}`)
    await zeige(`  Ruhe ${runde}, Gerät ${g.indexOf(d)} ${r.ok ? 'ok' : r.reason} ${r.pushed}/${r.pulled}`, server, g)
  }
  const dort = await konto(server)
  const kopien = (await Promise.all(g.map(gesichert))).flat()
  for (const v of getippt) if (dort !== v && !kopien.includes(v) && !abgeloest.has(v)) rot.push(`${v} still verloren`)
  if (dort != null && geloescht.has(dort)) rot.push('gelöschte Fassung wieder da')
  if (g.some((d) => wert(d) !== dort)) rot.push('Geräte uneinig')
  const nur = new Set(folge.filter((s) => /ändert|löscht/.test(s)).map((s) => s[0]))
  if (nur.size < 2 && kopien.length > 0) rot.push('Sicherung, obwohl nur ein Gerät änderte')
  return { rot: [...new Set(rot)], wirkte }
}

test('zwei Geräte, ein Gesundheitseintrag: alle Abfolgen', async () => {
  test.setTimeout(3_600_000)
  let liste: Schritt[][] = process.env.KYDON_NUR ? [process.env.KYDON_NUR.split('; ') as Schritt[]] : [[]]
  let zahl = 0
  const alle: string[] = []
  for (let t = process.env.KYDON_NUR ? TIEFE : 1; t <= TIEFE; t++) {
    const naechste: Schritt[][] = []
    const versuche = process.env.KYDON_NUR ? liste : liste.flatMap((f) => SCHRITTE.filter((s) => f.length > 0 || s[0] === '0').map((s) => [...f, s]))
    for (const f of versuche) {
      const { rot, wirkte } = await spiele(f)
      if (!wirkte) continue
      zahl++
      if (rot.length > 0) {
        alle.push(`${f.join('; ')} => ${rot.join(', ')}`)
        if (process.env.KYDON_AUS) appendFileSync(process.env.KYDON_AUS, `${alle.at(-1)}\n`)
      } else naechste.push(f)
    }
    liste = naechste
    console.log(`Tiefe ${t}: ${zahl} Abfolgen, ${alle.length} rot`)
  }
  expect(alle.slice(0, 20)).toEqual([])
})

/** Beide ändern, A sichert die Fassung von B. */
async function mitSicherung() {
  const server = new KernServer()
  const ada = person(ID, 'Ada')
  const a = await Geraet.neu(server, storeOf({ ...ada, health: { ...grantConsent(ada.health, 'lab', AT), labs: [befund(START)] } }))
  await a.syncHealth(key)
  const b = await Geraet.neu(server, storeOf(person(ID, 'Ada')))
  for (const g of [b, a, b]) await g.syncHealth(key)
  const setze = (g: Geraet, value: number) => aendere(g, (h) => ({ ...h, labs: h.labs.map((l) => ({ ...l, value, updatedAt: new Date().toISOString() })) }))
  setze(a, 11)
  setze(b, 22)
  await b.syncHealth(key)
  await a.syncHealth(key)
  expect(await gesichert(a)).toEqual([22])
  return { server, a, b }
}
const liegt = (g: Geraet) => JSON.stringify([...g.ablage.values()]).includes('ferritin')

for (const wieder of [false, true]) test(`Widerruf auf dem anderen Gerät${wieder ? ', gleich danach neu eingewilligt' : ''}: die Sicherung geht`, async () => {
  const { a, b } = await mitSicherung()
  aendere(b, (h) => withdrawConsent(h, 'lab', new Date().toISOString()))
  if (wieder) aendere(b, (h) => grantConsent(h, 'lab', new Date(Date.now() + 5).toISOString()))
  for (const g of [b, a, b, a]) await g.syncHealth(key)
  expect(liegt(a)).toBe(false)
})

test('ein anderes Konto am selben Gerät sieht die Sicherung nicht und bekommt sie nicht hoch; das eigene hat sie danach noch', async () => {
  const { server, a } = await mitSicherung()
  const fremd = await Geraet.neu(server, null, 'user-2', a)
  expect(fremd.k.readUnsent()).toEqual([])
  const vorher = server.health.length
  const bericht = await fremd.syncHealth(key)
  expect([bericht.kept ?? 0, server.health.filter((r) => r.owner_id === 'user-2').length, server.health.length]).toEqual([0, 0, vorher])
  const zurueck = await Geraet.neu(server, null, a.user, fremd)
  expect(await gesichert(zurueck)).toEqual([22])
})

/**
 * Bricht ein Lauf ab, nachdem er schon geschickt oder geholt hat, merkt sich das Gerät den gemeinsamen Stand nicht.
 * Was danach auf beiden Seiten geschieht, entscheidet die alte Regel, ohne Sicherung. Der Abbruch steht der Reihe nach an jeder Anfrage.
 */
for (const [fall, art] of [['H1', 'lost'], ['H1', 'offline'], ['H2', 'lost'], ['H2', 'offline']] as const) test(`${fall} ${art}: Abbruch, dann ${fall === 'H1' ? 'hier geändert und dort gelöscht' : 'dort geändert und hier gelöscht'}: der geänderte Wert bleibt oder ist gesichert`, async () => {
  const rot: string[] = []
  for (let bei = 0; bei < 20; bei++) {
    const server = new KernServer()
    const ada = person(ID, 'Ada')
    const mit = { ...ada, health: { ...grantConsent(ada.health, 'lab', AT), labs: [befund(START)] } }
    const a = await Geraet.neu(server, storeOf(fall === 'H1' ? mit : { ...ada, health: { ...grantConsent(ada.health, 'lab', AT), labs: [{ ...befund(5), id: 'eigen' }] } }))
    const b = await Geraet.neu(server, storeOf(fall === 'H1' ? ada : mit))
    if (fall === 'H2') await b.syncHealth(key)
    // A schickt (H1) oder holt (H2, und schickt einen eigenen) den Eintrag zum ersten Mal; dabei reisst die Verbindung.
    a.n = 0
    let brach = false
    a.plan = (k) => (k === bei ? ((brach = true), art) : undefined)
    const erster = await a.syncHealth(key)
    a.plan = null
    if (!brach) break
    await b.syncHealth(key)
    if (wert(a) !== START || wert(b) !== START) continue
    const [aendert, loescht] = fall === 'H1' ? [a, b] : [b, a]
    const zeit = jetzt()
    aendere(aendert, (h) => ({ ...h, labs: h.labs.map((l) => ({ ...l, value: 77, updatedAt: zeit })) }))
    aendere(loescht, (h) => ({ ...h, labs: [] }))
    for (const g of [b, a, b, a]) await g.syncHealth(key)
    const da = [await konto(server), wert(a), wert(b), ...(await gesichert(a)), ...(await gesichert(b))]
    if (!da.includes(77)) rot.push(`Abbruch bei Anfrage ${bei} (${erster.ok ? 'ok' : erster.reason}): ${JSON.stringify(da)}`)
  }
  expect(rot).toEqual([])
})
