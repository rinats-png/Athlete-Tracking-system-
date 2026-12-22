import { expect, test, type Page } from '@playwright/test'
import { answerConsent, changeHealth, consentFor, entryStanding, fromFile, grantConsent, hasConsent, isMarked, mergeConsents, openConsents, withdrawConsent, withoutHeld } from '../src/domain/health'
import { applyRestore, planRestore } from '../src/domain/restore'
import { decryptJson, deriveKey, encryptJson, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { exportAthlete, importAthlete } from '../src/lib/store/handover'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { TRAINER, FakeServer, USER, athlete, device } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Kennung je Zusage (`domain/healthConsent.ts`): neue Einwilligungen tragen mehr
 * als drei Stellen nach der Sekunde. Daran erkennt jedes Gerät, dass es keine alte
 * ist und die Uhr nichts entscheidet, auch wenn eine ältere App die Zeile
 * zurückschreibt oder unterwegs jemand auf Millisekunden rundet.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */

const AT = '2026-12-01T08:00:00.000Z'
const STUNDE = 3_600_000
type Health = StoredAthlete['health']
const lab = (id: string, at = AT): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: at, updatedAt: at })
const ada = (health: (h: Health) => Health = (h) => h): StoredAthlete => {
  const a = person('athlete-1', 'Ada')
  return { ...a, health: health(a.health), profile: { ...a.profile, birthDate: '1998-04-02', onboardingCompletedAt: AT } }
}
const after = (ms: number) => new Date(Date.now() + ms).toISOString()
const pause = () => new Promise((r) => setTimeout(r, 8))

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))!
})

const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
const change = (g: Geraet, fn: (h: Health) => Health, off = 0) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, fn, after(off)) }))
const healthOf = (g: Geraet) => g.athlete('athlete-1')!.health
const state = (g: Geraet) => consentFor(healthOf(g), 'lab').state
const labsOf = (g: Geraet) => healthOf(g).labs.map((l) => l.id).sort()
const live = async (server: FakeServer) => {
  const all = await Promise.all(server.health.filter((r) => !r.deleted_at).map(async (r) => ((await decryptJson(key, String(r.payload))) as { e: string }).e))
  return all.filter((e) => e !== 'meta').sort()
}

/** Wer jeden Zeitpunkt, den er sieht, auf Millisekunden rundet: `new Date(x).toISOString()`. */
const gerundet = <T>(x: T): T => JSON.parse(JSON.stringify(x), (_k, v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:]+\.\d+Z$/.test(v) ? new Date(v.replace(/(\.\d{3})\d*Z$/, '$1Z')).toISOString() : v)) as T

/** Eine ältere App schreibt die Einwilligungen neu: sie kennt nur diese vier Felder und gibt sie als Text zurück. */
async function alteApp(server: FakeServer, runden: boolean) {
  for (const row of server.health) {
    const klar = (await decryptJson(key, String(row.payload))) as { e: string; d: { consents?: Health['consents'] } | null }
    if (!klar.d?.consents) continue
    const consents = klar.d.consents.map(({ category, grantedAt, withdrawnAt, version }) => ({ category, grantedAt, withdrawnAt, version }))
    row.payload = (await encryptJson(key, { e: klar.e, d: { consents: runden ? gerundet(consents) : consents, trainingKcalPerDay: 500 } }))!
    server.stamp(row)
  }
}

test.describe('Neues Gerät mit nachgehender Uhr willigt nach einem Widerruf neu ein, eine ältere App schreibt die Zeile zurück, ein drittes Gerät liest', () => {
  for (const [kennt, runden, drittes] of [
    [true, false, 'granted'],
    [true, true, 'open'],
    [false, false, 'open'],
    [false, true, 'open'],
  ] as const) {
    test(`${kennt ? 'das neue Gerät kannte den Widerruf' : 'das neue Gerät kannte ihn nicht'}${runden ? ', unterwegs auf Millisekunden gerundet' : ''}: beim dritten ${drittes === 'granted' ? 'gilt die Zusage' : 'ist sie unklar'}, nie widerrufen`, async () => {
      const server = new KernServer()
      const a = await Geraet.neu(server, storeOf(ada((h) => ({ ...grantConsent(h, 'lab', AT), labs: [lab('alt')] }))))
      await ok(a)
      change(a, (h) => withdrawConsent(h, 'lab', after(0)))
      await ok(a)
      await pause()
      const c = await Geraet.neu(server, storeOf(ada()))
      if (kennt) await ok(c)
      change(c, (h) => grantConsent(h, 'lab', after(-STUNDE)), -STUNDE)
      change(c, (h) => ({ ...h, labs: [lab('neu', after(-STUNDE))] }), -STUNDE)
      await ok(c)
      await alteApp(server, runden)

      const d = await Geraet.neu(server, storeOf(ada()))
      await ok(d)
      expect(state(d)).toBe(drittes)
      expect(labsOf(d)).toEqual(drittes === 'granted' ? ['neu'] : [])
      // Wer die Zusage kennt, lässt sich davon nicht beirren; verloren ist bei niemandem etwas.
      for (const g of [c, a, d, c]) await ok(g)
      expect(labsOf(c), 'auf dem Gerät, das sie gab').toEqual(['neu'])
      expect(state(c)).toBe(kennt ? 'granted' : 'open')
      expect(await live(server)).toEqual(kennt ? ['lab:neu'] : [])

      // Ist es unklar, genügt eine Antwort, und sie gilt überall.
      if (state(c) === 'open') {
        change(c, (h) => answerConsent(h, 'lab', true, after(0)))
        await ok(c)
      }
      for (const g of [d, a, c]) await ok(g)
      for (const g of [d, a, c]) expect([state(g), labsOf(g)]).toEqual(['granted', ['neu']])
    })
  }
})

test.describe('Die Kennung übersteht jeden Weg', () => {
  const zugesagt = () => {
    const withdrawn = withdrawConsent(grantConsent(ada().health, 'lab', AT), 'lab', '2026-12-02T08:00:00.000Z')
    const again = grantConsent(withdrawn, 'lab', '2026-12-01T12:00:00.000Z')
    return ada(() => changeHealth(again, (h) => ({ ...h, labs: [lab('neu')] }), '2026-12-03T08:00:00.000Z'))
  }
  const id = (h: Health) => h.consents.find((c) => c.category === 'lab')!.grantedAt!

  test('Speichern und Laden, Verschlüsseln und Entschlüsseln, Datei hin und zurück, Zurückspielen', async () => {
    const a = zugesagt()
    const kennung = id(a.health)
    expect(isMarked(kennung)).toBe(true)
    expect(a.health.labs[0].grant).toBe(kennung)
    expect(a.health.labs[0].createdAt > '2026-12-02T08:00:00.000Z', 'erfasst nach dem Widerruf, auch mit nachgehender Uhr').toBe(true)

    const geladen = parseStoredData(JSON.parse(JSON.stringify(storeOf(a)))).data!
    expect(geladen.athletes[0].health).toEqual(a.health)
    // Die Spalte am Server ist Text mit Chiffrat; in ihr rundet niemand.
    expect(await decryptJson(key, (await encryptJson(key, a.health))!)).toEqual(JSON.parse(JSON.stringify(a.health)))

    const neu = importAthlete(exportAthlete(storeOf(a), a.id)!, emptyData()).data!.athletes.find((x) => x.name === 'Ada')!
    expect(id(neu.health)).toBe(kennung)
    expect(consentFor(neu.health, 'lab').state, 'aus einer Datei gilt nichts von selbst').toBe('open')

    const leer = { ...storeOf(ada()), athletes: [person('anders', 'Eva', { isSelf: true })], activeAthleteId: 'anders' }
    const plan = planRestore(leer, geladen, { createdAt: AT })
    const zurueck = applyRestore(leer, geladen, plan, new Set(plan.items.map((i) => i.key)), AT).data.athletes.find((x) => x.id === a.id)!
    expect(id(zurueck.health)).toBe(kennung)
    expect(openConsents(zurueck.health)).toEqual([{ category: 'lab', count: 1 }])
  })

  test('gerundet ist sie dieselbe Zusage, wo man sie kennt, und sonst unklar, nie widerrufen', () => {
    const { health } = zugesagt()
    const rund = gerundet(health)
    expect(id(rund)).not.toBe(id(health))
    // Mit Listen, ohne Listen (ältere App), in beiden Richtungen.
    const ohne = rund.consents.map(({ category, grantedAt, withdrawnAt, version }) => ({ category, grantedAt, withdrawnAt, version }))
    for (const [mine, theirs] of [[health.consents, rund.consents], [rund.consents, health.consents], [health.consents, ohne], [ohne, health.consents]]) {
      const merged = { ...health, consents: mergeConsents(mine, theirs) }
      expect(id(merged)).toBe(id(health))
      expect(consentFor(merged, 'lab').state).toBe('granted')
      for (const e of [...health.labs, ...rund.labs]) expect(entryStanding(merged, 'lab', e)).toBe('valid')
    }
    expect(consentFor({ ...health, consents: ohne }, 'lab').state).toBe('open')
  })

  test('ein Widerruf trifft die Zusage auch in der anderen Schreibweise', () => {
    const { health } = zugesagt()
    const weg = withdrawConsent(gerundet(health), 'lab', '2026-12-05T08:00:00.000Z')
    const merged = { ...health, consents: mergeConsents(health.consents, weg.consents) }
    expect(consentFor(merged, 'lab').state).toBe('withdrawn')
    expect(entryStanding(merged, 'lab', health.labs[0])).toBe('ended')
  })
})

test('was eine ältere App liest: der Widerruf einer neuen Zusage steht als solcher da, und ein Widerruf dort trifft sie hier', () => {
  const first = grantConsent(ada().health, 'lab', AT)
  const row = (h: Health) => h.consents.find((c) => c.category === 'lab')!
  expect(row(first).withdrawnAt).toBeNull()
  const gone = withdrawConsent(first, 'lab', '2026-12-02T08:00:00.000Z')
  expect(row(gone).withdrawnAt).toBe('2026-12-02T08:00:00.000Z')
  // Die ältere App widerruft: sie setzt nur dieses Feld.
  const { category, grantedAt, version } = row(first)
  const dort = [{ category, grantedAt, withdrawnAt: '2026-12-02T08:00:00.000Z', version }]
  expect(consentFor({ ...first, consents: mergeConsents(first.consents, dort) }, 'lab').state).toBe('withdrawn')
})

test('Bestand von Version 52: gültig bleibt gültig, widerrufen bleibt widerrufen, und nichts bekommt eine gewürfelte Kennung', () => {
  const consent = (grantedAt: string | null, withdrawnAt: string | null) => [{ category: 'lab', grantedAt, withdrawnAt, version: consentFor(grantConsent(ada().health, 'lab', AT), 'lab').version }]
  const laden = (grantedAt: string | null, withdrawnAt: string | null, labs: StoredLabEntry[]) => {
    const alt = { ...storeOf({ ...ada(), health: { ...ada().health, labs } }), version: 52 } as unknown as { athletes: { health: { consents: unknown } }[] }
    alt.athletes[0].health.consents = consent(grantedAt, withdrawnAt)
    return parseStoredData(alt).data!.athletes[0].health
  }
  const gueltig = laden(AT, null, [lab('l1')])
  expect(hasConsent(gueltig, 'lab')).toBe(true)
  expect(consentFor(gueltig, 'lab').grantedAt).toBe(AT)
  expect(consentFor(laden(AT, '2026-12-02T08:00:00.000Z', []), 'lab').state).toBe('withdrawn')
  // Widerrufen, neu eingewilligt, danach erfasst: gilt. Ohne Einträge ist offen, ob nur die Uhr nachging.
  const wieder = laden('2026-12-03T08:00:00.000Z', '2026-12-02T08:00:00.000Z', [lab('l2', '2026-12-04T08:00:00.000Z')])
  expect([consentFor(wieder, 'lab').state, withoutHeld(wieder).labs.length]).toEqual(['granted', 1])
  expect(consentFor(laden('2026-12-03T08:00:00.000Z', '2026-12-02T08:00:00.000Z', []), 'lab').state).toBe('open')
})

// --- In der App -----------------------------------------------------------------

/** Eine Zusage aus einer Datei: ihre Einträge warten auf eine Antwort. */
const unklar = () => storeOf(ada((h) => fromFile({ ...changeHealth(grantConsent(h, 'lab', AT), (x) => ({ ...x, labs: [lab('l1'), lab('l2')] }), AT) })))
const imBrowser = async (page: Page) => (await athlete(page)).health
async function oeffnen(page: Page) {
  await page.route(/\/rest\/v1\/rpc\/my_coaches/, (route) => route.fulfill({ json: [{ coach_id: TRAINER, display_name: 'Trainer', has_envelope: true }] }))
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
}

for (const gilt of [true, false]) {
  test(`App: die Nachfrage nennt Art und Zahl, bis dahin ist nichts zu sehen; Antwort ${gilt ? 'ja' : 'nein'}`, async ({ browser }) => {
    const { page } = await device(browser, new FakeServer(), unklar())
    await oeffnen(page)
    const frage = page.getByTestId('consent-open-lab')
    await expect(frage).toContainText('Laborwerte, betroffene Einträge auf diesem Gerät: 2')
    await expect(page.getByTestId('lab-panel')).toHaveCount(0)
    await expect(page.getByTestId('lab-ferritin')).toHaveCount(0)
    await expect(page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen', exact: true })).toHaveCount(0)
    await frage.getByTestId(gilt ? 'consent-open-keep' : 'consent-open-drop').click()
    await expect(frage).toHaveCount(0)
    await expect.poll(async () => (await imBrowser(page)).labs.map((l) => l.id)).toEqual(gilt ? ['l1', 'l2'] : [])
    expect(hasConsent(await imBrowser(page), 'lab')).toBe(gilt)
    if (gilt) await expect(page.getByTestId('lab-ferritin')).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('health-consent')).toBeVisible()
    await expect(frage, 'gefragt wird einmal').toHaveCount(0)
  })
}

test('App: eine laufende Freigabe hinter einer unklaren Zusage geht, und das steht da, bis es gelesen ist', async ({ browser }) => {
  const server = new FakeServer()
  server.shares = ['lab', 'meds'].map((category) => ({ owner_id: USER, coach_id: TRAINER, athlete_id: 'athlete-1', category, envelope: `x-${category}`, payload: 'v1.x', updated_at: AT }))
  const { page } = await device(browser, server, unklar())
  await oeffnen(page)
  await expect.poll(() => server.shares.map((s) => s.category)).toEqual(['meds'])
  const hinweis = page.getByTestId('share-ended-lab')
  await expect(hinweis).toContainText('Laborwerte')
  await page.reload()
  await expect(hinweis).toContainText('Trainer')
  await hinweis.getByRole('button').click()
  await expect(hinweis).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('share-row-meds')).toBeVisible()
  await expect(hinweis).toHaveCount(0)
})
