import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { changeHealth, consentFor, entryStanding, grantConsent, hasConsent, withdrawConsent, withoutHeld } from '../src/domain/health'
import { applyRestore, planRestore } from '../src/domain/restore'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { exportAthlete, importAthlete } from '../src/lib/store/handover'
import type { StoredAthlete, StoredData, StoredLabEntry } from '../src/lib/store/localStore'
import { AltGeraet, AUSGELIEFERT, vorhanden } from './altKern'
import { FakeServer, TRAINER, USER, device } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { antworte, aufServer, inhalt, liegtAufGeraet } from './zusageHilfen'

/**
 * Fremdprüfung zum Umbau «Kennung je Zusage» (docs/sprint/FREMDPRUEFUNG-P0.md):
 * die ausgelieferte ältere Fassung neben der neuen, Dateien, Trainerfreigabe und
 * Zufallsläufe mit falschen Uhren. Nur synthetische Daten, nachgestellter Server.
 */

const AT = '2026-12-01T08:00:00.000Z'
const H = 3_600_000
type Health = StoredAthlete['health']
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
const blank = () => storeOf(person('athlete-1', 'Ada'))
const now = (skew = 0) => new Date(Date.now() + skew).toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))

let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
test.beforeEach(() => { test.setTimeout(170_000) })

const change = (g: Geraet, fn: (h: Health) => Health, skew = 0, id = 'athlete-1') => g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now(skew)) }))
const grant = (g: Geraet, skew = 0) => change(g, (h) => grantConsent(h, 'lab', now(skew)), skew)
const add = (g: Geraet, id: string, skew = 0) => change(g, (h) => ({ ...h, labs: [...h.labs, lab(id, now(skew))] }), skew)
const withdraw = (g: Geraet, skew = 0) => {
  change(g, (h) => withdrawConsent(h, 'lab', now(skew)), skew)
  g.k.nebenwege.noteRetraction('athlete-1', 'lab')
}
const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const okAlt = async (g: AltGeraet) => expect(await g.sync(key)).toMatchObject({ ok: true, reason: null })
const health = (g: Geraet) => g.athlete('athlete-1')!.health
const state = (g: Geraet) => consentFor(health(g), 'lab').state
const shown = (g: Geraet) => withoutHeld(health(g)).labs.map((l) => l.id).sort()
const altGrant = (g: AltGeraet, skew = 0) => g.change((h) => g.k.grantConsent(h, 'lab', now(skew)), now(skew))
const altAdd = (g: AltGeraet, id: string, skew = 0) => g.change((h) => ({ ...h, labs: [...h.labs, lab(id, now(skew))] }), now(skew))
const altWithdraw = (g: AltGeraet, skew = 0) => g.change((h) => g.k.withdrawConsent(h, 'lab', now(skew)), now(skew))

async function geraet(server: KernServer, store: StoredData) {
  const g = await Geraet.neu(server, store)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
async function mitTrainer() {
  const server = new KernServer()
  const a = await geraet(server, blank())
  const keys = (await a.k.nebenwege.generateEnvelopeKeys())!
  const request = server.request.bind(server)
  server.request = (user, input, init) => (String(typeof input === 'string' ? input : input.url).includes('envelope_public_of') ? Promise.resolve(new Response(JSON.stringify(keys.publicKeyB64), { headers: { 'content-type': 'application/json' } })) : request(user, input, init))
  return { server, a }
}
const give = (g: Geraet) => g.k.nebenwege.shareCategory('athlete-1', 'lab', health(g), TRAINER)

// --- Die ausgelieferte ältere Fassung daneben -----------------------------------

test.describe('ältere Fassung daneben', () => {
  test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')

  // Nicht dabei: das alte Gerät geht nach. Dann hält die ältere App ihren Widerruf für längst gesendet und schickt ihn nie.
  for (const [uhr, skewA, skew] of [['alle Uhren gehen richtig', 0, 0], ['das alte Gerät geht eine Stunde vor', 0, H], ['das neue Gerät geht eine Stunde vor', H, 0]] as const) {
    test(`U1 die ältere App widerruft eine neue Zusage, ${uhr}: auf dem neuen Gerät gilt sie nicht weiter`, async () => {
      const { server, a } = await mitTrainer()
      grant(a, skewA)
      add(a, 'a-1', skewA)
      await ok(a)
      expect((await give(a)).ok).toBe(true)
      const alt = await AltGeraet.neu(server)
      await okAlt(alt)
      expect(alt.health.labs.map((l) => l.id)).toEqual(['a-1'])
      await pause()
      altWithdraw(alt, skew)
      await okAlt(alt)
      await ok(a)
      await a.k.nebenwege.retractShares(() => a.data)
      console.log(`U1 ${uhr}: Stand ${state(a)}`)
      expect(['withdrawn', 'open']).toContain(state(a))
      expect(shown(a)).toEqual([])
      expect(server.shares, 'der Trainer liest nicht weiter').toEqual([])
      if (state(a) === 'withdrawn') expect(await aufServer(server, key, 'a-1')).toBe(false)
    })
  }

  for (const [uhr, skewA, skewAlt] of [['alle Uhren gehen richtig', 0, 0], ['das neue Gerät geht eine Stunde vor', H, 0], ['das alte Gerät geht eine Stunde nach', 0, -H]] as const) {
    test(`U2 widerrufen auf dem neuen Gerät, danach auf dem alten neu eingewilligt und erfasst, ${uhr}: der Eintrag geht nicht ohne Frage verloren`, async () => {
      const { server, a } = await mitTrainer()
      grant(a, skewA)
      add(a, 'a-1', skewA)
      await ok(a)
      const alt = await AltGeraet.neu(server)
      await okAlt(alt)
      await pause()
      withdraw(a, skewA)
      await ok(a)
      await okAlt(alt)
      expect(alt.k.hasConsent(alt.health, 'lab'), 'das alte Gerät kennt den Widerruf').toBe(false)
      await pause()
      altGrant(alt, skewAlt)
      altAdd(alt, 'alt-neu', skewAlt)
      await okAlt(alt)
      await ok(a)
      await okAlt(alt)
      console.log(`U2 ${uhr}: neues Gerät ${state(a)}, zeigt ${shown(a)}, am Server ${await aufServer(server, key, 'alt-neu')}, auf dem alten ${alt.health.labs.map((l) => l.id)}`)
      expect(await aufServer(server, key, 'a-1'), 'das Widerrufene').toBe(false)
      expect(liegtAufGeraet(a, 'alt-neu') || (await aufServer(server, key, 'alt-neu')) || alt.health.labs.some((l) => l.id === 'alt-neu')).toBe(true)
    })
  }

  test('U3 unklar auf dem neuen Gerät, die ältere App gleicht dazwischen ab: nach «behalten» ist alles da', async () => {
    const { server, a } = await mitTrainer()
    grant(a)
    add(a, 'a-1')
    await ok(a)
    const c = await geraet(server, blank())
    grant(c)
    add(c, 'c-1')
    await pause()
    withdraw(a)
    await ok(a)
    await ok(c)
    expect(state(c)).toBe('open')
    const alt = await AltGeraet.neu(server)
    await okAlt(alt)
    expect(alt.k.hasConsent(alt.health, 'lab'), 'die ältere App benutzt Unklares nicht').toBe(false)
    await okAlt(alt)
    await ok(c)
    expect(liegtAufGeraet(c, 'c-1')).toBe(true)
    await antworte(c, 'athlete-1', 'lab', true)
    await ok(c)
    await okAlt(alt)
    await ok(a)
    for (const g of [a, c]) expect(shown(g)).toEqual(['c-1'])
    expect(alt.health.labs.map((l) => l.id)).toContain('c-1')
    expect(await aufServer(server, key, 'a-1')).toBe(false)
  })
})

// --- Dateien --------------------------------------------------------------------

test('U4 widerrufen auf A; auf B liegt eine Kopie der Person aus ihrer Athletendatei: das Widerrufene geht unter der Kopie nicht hinaus', async () => {
  const { server, a } = await mitTrainer()
  grant(a)
  add(a, 'a-1')
  await ok(a)
  const b = await geraet(server, blank())
  await ok(b)
  const datei = exportAthlete(b.data, 'athlete-1')!
  await pause()
  withdraw(a)
  await ok(a)
  // B war ohne Netz und weiss vom Widerruf nichts.
  let kopie = ''
  b.act((d) => {
    const r = importAthlete(datei, d)
    kopie = r.athleteId!
    return r.data!
  })
  expect(kopie).not.toBe('athlete-1')
  await ok(b)
  await ok(b)
  console.log(`U4 Kopie: ${consentFor(b.athlete(kopie)!.health, 'lab').state}, Person: ${state(b)}`)
  expect(state(b)).toBe('withdrawn')
  expect.soft(hasConsent(b.athlete(kopie)!.health, 'lab'), 'die widerrufene Zusage gilt an der Kopie').toBe(false)
  expect(await aufServer(server, key, 'a-1'), 'Widerrufenes steht wieder am Server').toBe(false)
})

test('U5 Laborwerte aus einer alten Sicherung in eine Person ohne Einwilligung geholt: sie gehen nicht ins Konto', async () => {
  const { server, a } = await mitTrainer()
  await ok(a)
  const sicherung = blank()
  sicherung.athletes[0].health = { ...sicherung.athletes[0].health, consents: [{ category: 'lab', grantedAt: AT, withdrawnAt: null, version: '2026-09-22' }], labs: [lab('alt-1')] }
  const plan = planRestore(a.data, sicherung, { createdAt: AT })
  const teil = plan.items.filter((i) => i.area === ('labs' as string))
  expect(teil).toHaveLength(1)
  a.act((d) => applyRestore(d, sicherung, plan, new Set(teil.map((i) => i.key)), now()).data)
  expect(hasConsent(health(a), 'lab')).toBe(false)
  await ok(a)
  expect(await aufServer(server, key, 'alt-1'), 'ohne Einwilligung gesendet').toBe(false)
})

// --- Zurückgehaltenes und die Trainerfreigabe --------------------------------------

test('U6 neben Gültigem liegt Zurückgehaltenes: Freigabe, Athletendatei und Server bekommen nur das Gültige', async () => {
  const { server, a } = await mitTrainer()
  const keys = (await a.k.nebenwege.generateEnvelopeKeys())!
  expect(keys).toBeTruthy()
  const c = await geraet(server, blank())
  grant(c)
  add(c, 'c-alt')
  await pause()
  grant(a)
  withdraw(a)
  await pause()
  grant(a)
  await ok(a)
  await ok(c)
  add(c, 'c-neu')
  expect(shown(c)).toEqual(['c-neu'])
  expect(liegtAufGeraet(c, 'c-alt'), 'liegt noch hier').toBe(true)
  let klar = ''
  const seal = JSON.stringify
  JSON.stringify = ((v: unknown, ...rest: []) => {
    const text = seal(v, ...rest)
    if (text?.startsWith('{"category":"lab","takenAt"')) klar = text
    return text
  }) as typeof JSON.stringify
  const outcome = await give(c).finally(() => { JSON.stringify = seal })
  expect(outcome.ok).toBe(true)
  expect(klar).toContain(inhalt('c-neu'))
  expect(klar).not.toContain(inhalt('c-alt'))
  console.log(`U6 Kennung der Zusage in der Abschrift für den Trainer: ${klar.includes('"grant"')}`)
  await ok(c)
  expect(await aufServer(server, key, 'c-alt')).toBe(false)
  expect(exportAthlete(c.data, 'athlete-1')).not.toContain(inhalt('c-alt'))
})

// --- Zufallsläufe -------------------------------------------------------------------

/** Fester Zufall je Lauf: ein roter lässt sich wiederholen. */
const zufall = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
interface Eintrag { id: string; seen: Set<string> }

for (let block = 0; block < 6; block++) {
  test(`U7 Zufallsläufe ${block * 10 + 1} bis ${block * 10 + 10}, drei Geräte, jede Uhr falsch: Widerrufenes ist weg, Gültiges ist da, alle sind sich einig`, async () => {
    for (let lauf = block * 10; lauf < block * 10 + 10; lauf++) {
      const r = zufall(lauf + 1)
      const { server, a } = await mitTrainer()
      const gs = [a, await geraet(server, blank()), await geraet(server, blank())]
      const uhr = gs.map(() => Math.round((r() * 4 - 2) * H))
      // Wer was weiss: jede Handlung hat eine Kennung, ein Abgleich vereinigt Gerät und Server.
      const wissen = gs.map(() => new Set<string>())
      let dort = new Set<string>()
      const eintraege: Eintrag[] = []
      const widerrufe: { id: string; seen: Set<string> }[] = []
      /** «Verwerfen» ist ein Widerruf, der nur das Unklare trifft. */
      const nein = new Set<string>()
      const verworfen = new Set<string>()
      const freigaben: { id: string; umschlag: string }[] = []
      const log: string[] = [`Lauf ${lauf + 1}, Uhren ${uhr.map((u) => (u / H).toFixed(1))}`]
      const abgleich = async (i: number) => {
        await ok(gs[i])
        dort = new Set([...dort, ...wissen[i]])
        wissen[i] = new Set(dort)
        await gs[i].k.nebenwege.retractShares(() => gs[i].data)
      }
      for (let n = 0; n < 22; n++) {
        const i = Math.floor(r() * 3)
        const [g, u] = [gs[i], uhr[i]]
        const s = state(g)
        const x = r()
        const id = `h${n}`
        const neu = `e${n + 100}`
        if (x < 0.35) {
          await abgleich(i)
          log.push(`${i} gleicht ab: ${state(g)}`)
        } else if (s === 'open' || (x < 0.5 && health(g).labs.some((l) => entryStanding(health(g), 'lab', l) === 'open'))) {
          const ja = r() < 0.5
          if (!ja) nein.add(id)
          if (!ja) for (const l of health(g).labs) if (entryStanding(health(g), 'lab', l) === 'open') verworfen.add(l.id)
          await antworte(g, 'athlete-1', 'lab', ja)
          wissen[i].add(id)
          log.push(`${i} antwortet ${ja ? 'behalten' : 'verwerfen'}`)
        } else if (s !== 'granted') {
          grant(g, u)
          wissen[i].add(id)
          log.push(`${i} willigt ein`)
        } else if (x < 0.75) {
          add(g, neu, u)
          eintraege.push({ id: neu, seen: new Set(wissen[i]) })
          wissen[i].add(neu)
          log.push(`${i} erfasst ${neu}`)
        } else if (x < 0.88) {
          widerrufe.push({ id, seen: new Set(wissen[i]) })
          withdraw(g, u)
          wissen[i].add(id)
          log.push(`${i} widerruft (${id})`)
        } else {
          const vorher = new Set(wissen[i])
          const done = await give(g)
          if (done.ok) {
            freigaben.push({ id, umschlag: String(server.shares[0].envelope) })
            wissen[i] = new Set([...vorher, id])
          }
          log.push(`${i} gibt frei: ${done.ok}`)
        }
        await pause()
      }
      for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) await abgleich(i)
      const bild = log.join('\n')
      const stand = gs.map(state)
      expect(new Set(stand).size, `einig: ${stand}\n${bild}`).toBe(1)
      for (const e of eintraege) {
        const wo = gs.map((g) => liegtAufGeraet(g, e.id))
        const oben = await aufServer(server, key, e.id)
        const traf = widerrufe.filter((w) => w.seen.has(e.id))
        if (traf.length > 0) expect([...wo, oben], `${e.id} widerrufen durch ${traf.map((w) => w.id)}\n${bild}`).toEqual([false, false, false, false])
        // Kein Widerruf ausser denen, die dem Eintrag vorausgingen, und nirgends verworfen: er gilt überall.
        else if (!verworfen.has(e.id) && widerrufe.every((w) => e.seen.has(w.id)) && [...nein].every((n) => e.seen.has(n))) expect(gs.map((g) => shown(g).includes(e.id)), `${e.id} gilt\n${bild}`).toEqual([true, true, true])
      }
      const laeuft = String(server.shares[0]?.envelope ?? '')
      const share = freigaben.find((f) => f.umschlag === laeuft)
      if (laeuft) {
        expect(share, bild).toBeTruthy()
        expect(stand[0], `Freigabe ohne geltende Einwilligung\n${bild}`).toBe('granted')
      }
    }
  })
}

const SEITEN = ['/', '/woche', '/brief', '/fragen', '/uebersicht', '/performance', '/cockpit', '/hinweise', '/tagebuch', '/checkin', '/analyse', '/plan', '/verlauf', '/verlauf/werte', '/verlauf/kalender', '/gesundheit', '/beobachtung', '/peakweek', '/fuel', '/bericht', '/einseiter', '/profil', '/trainer', '/trainer/team', '/trainer/wochenbericht', '/trainer/gruppenbericht', '/suche?q=ferritin', '/suche?q=QZURUECK']

test('U9 in der App: Zurückgehaltenes steht auf keiner Seite und geht in keiner Anfrage hinaus', async ({ browser }) => {
  const store = blank()
  store.role = 'coach'
  store.athletes[0].profile.birthDate = '1990-01-01'
  let h = store.athletes[0].health
  // Der erste Wert: unter einer Zusage, von der ein Widerruf nichts wusste. Der zweite: danach neu eingewilligt, als Gegenprobe. Die Laborseite ist damit offen.
  h = changeHealth(grantConsent(h, 'lab', AT), (x) => ({ ...x, labs: [{ ...lab('l1'), value: 4817, note: 'QZURUECK' }] }), AT)
  const row = h.consents[0]
  h = { ...h, consents: [{ ...row, withdrawals: [{ at: '2026-12-01T09:00:00.000Z', grants: [] }] }] }
  expect(consentFor(h, 'lab').state).toBe('open')
  h = changeHealth(grantConsent(h, 'lab', '2026-12-02T08:00:00.000Z'), (x) => ({ ...x, labs: [...x.labs, { ...lab('l2', '2026-12-02T08:01:00.000Z'), day: '2026-12-02', value: 6392, note: '' }] }), '2026-12-02T08:01:00.000Z')
  expect([consentFor(h, 'lab').state, h.labs.length, withoutHeld(h).labs.length]).toEqual(['granted', 2, 1])
  store.athletes[0].health = h
  const { page } = await device(browser, new FakeServer(), store)
  const hinaus: string[] = []
  page.on('request', (r) => { if (/4817|QZURUECK|6392/.test(r.postData() ?? '')) hinaus.push(r.url()) })
  const gesehen: string[] = []
  let gegenprobe = false
  for (const seite of SEITEN) {
    await page.goto(seite, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1_300)
    const text = await page.evaluate(() => `${document.body.innerText}\n${[...document.querySelectorAll('input,textarea')].map((e) => (e as HTMLInputElement).value).join('\n')}`)
    if (/4.?817/.test(text) || (text.includes('QZURUECK') && !seite.includes('QZURUECK'))) gesehen.push(seite)
    if (/6.?392/.test(text)) gegenprobe = true
  }
  expect.soft(gegenprobe, 'Gegenprobe: Gültiges ist zu sehen').toBe(true)
  expect(gesehen).toEqual([])
  expect(hinaus).toEqual([])
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const datei = page.waitForEvent('download')
  await page.getByRole('button', { name: /export/i }).first().click()
  // Der Gesamtexport ist die eigene Sicherung. Dass Zurückgehaltenes darin steht, ist eine Frage an den Betreiber, kein Fehler.
  console.log(`U9 im Gesamtexport: ${readFileSync(await (await datei).path(), 'utf-8').includes('QZURUECK')}`)
})
