import { expect, test, type Page } from '@playwright/test'
import { answerConsent, changeHealth, consentFor, entryStanding, fromFile, grantConsent, hasConsent, isMarked, mergeConsents, openConsents, withdrawConsent, withoutHeld } from '../src/domain/health'
import { applyRestore, planRestore } from '../src/domain/restore'
import { decryptJson, deriveKey, encryptJson, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import { exportAthlete, importAthlete } from '../src/lib/store/handover'
import { exportData, importData, type StoredAthlete, type StoredLabEntry } from '../src/lib/store/localStore'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { TRAINER, FakeServer, USER, athlete, device } from './syncServer'
import { AUSGELIEFERT, AltGeraet, vorhanden } from './altKern'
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

// --- Nachfrage statt stiller Annahme und stillem Wegfall (U2, U4, U5, M2 der Fremdprüfung) ---

test.describe('Die alte Zusage und der Widerruf, die nichts voneinander wussten', () => {
  const zeile = (grantedAt: string | null, withdrawnAt: string | null) => [{ category: 'lab' as const, grantedAt, withdrawnAt, version: consentFor(grantConsent(ada().health, 'lab', AT), 'lab').version }]
  // Dort neu eingewilligt um 8 Uhr; hier um 9 Uhr widerrufen, die Uhr ging vielleicht vor. Der Widerruf nennt nur die Zusage von früher.
  const dort = { ...ada().health, consents: zeile(AT, null), labs: [lab('alt-neu', '2026-12-01T08:05:00.000Z')] }
  const hier = withdrawConsent({ ...ada().health, consents: zeile('2026-11-01T08:00:00.000Z', null) }, 'lab', '2026-12-01T09:00:00.000Z')
  const beide = [{ ...dort, consents: mergeConsents(dort.consents, hier.consents) }, { ...dort, consents: mergeConsents(hier.consents, dort.consents) }]

  test('unklar, von welcher Seite auch zusammengeführt wird; der Eintrag wartet', () => {
    expect(beide[0].consents).toEqual(beide[1].consents)
    for (const h of beide) expect([consentFor(h, 'lab').state, entryStanding(h, 'lab', h.labs[0]), entryStanding(h, 'lab', lab('davor', '2026-11-05T08:00:00.000Z'))]).toEqual(['open', 'open', 'ended'])
  })

  for (const gilt of [true, false]) {
    test(`Antwort ${gilt ? 'ja: er gilt' : 'nein: er geht'}, und beim nächsten Zusammenführen bleibt es dabei`, () => {
      const h = answerConsent(beide[0], 'lab', gilt, '2026-12-02T08:00:00.000Z')
      expect(withoutHeld(h).labs.map((l) => l.id)).toEqual(gilt ? ['alt-neu'] : [])
      expect(openConsents(h)).toEqual([])
      for (const andere of [dort, hier, beide[0]]) {
        const next = { ...h, labs: beide[0].labs, consents: mergeConsents(andere.consents, h.consents) }
        expect([consentFor(next, 'lab').state, withoutHeld(next).labs.length]).toEqual(gilt ? ['granted', 1] : ['withdrawn', 0])
      }
    })
  }

  test('auch wenn die neue Zusage nach der Uhr hinter dem Widerruf liegt, wird gefragt, und zwar einmal (N1); nennt der Widerruf sie, ist sie widerrufen', () => {
    const neu = zeile('2026-12-01T10:00:00.000Z', null)
    for (const consents of [mergeConsents(hier.consents, neu), mergeConsents(neu, hier.consents)]) {
      expect(consentFor({ ...hier, consents }, 'lab').state).toBe('open')
      const ja = answerConsent({ ...hier, consents }, 'lab', true, '2026-12-01T11:00:00.000Z')
      // Die ältere App schreibt dieselbe Zeile noch einmal: keine zweite Nachfrage.
      expect(consentFor({ ...ja, consents: mergeConsents(ja.consents, neu) }, 'lab').state).toBe('granted')
    }
    expect(consentFor({ ...hier, consents: mergeConsents(hier.consents, zeile('2026-11-01T08:00:00.000Z', null)) }, 'lab').state).toBe('withdrawn')
  })
})

test.describe('Ein Eintrag ohne Kennung aus einer älteren App (M2 der Fremdprüfung)', () => {
  const alt = (id: string, at: string) => lab(id, at)
  const T = (day: number) => `2026-12-0${day}T08:00:00.000Z`
  const alteZeile = { ...ada().health, consents: [{ category: 'lab' as const, grantedAt: AT, withdrawnAt: null, version: consentFor(grantConsent(ada().health, 'lab', AT), 'lab').version }] }
  const urteil = (h: Health, at: string) => entryStanding(h, 'lab', alt('x', at))

  test('nie widerrufen: er gilt; nach Widerruf und neuer Zusage erfasst: unklar; davor: widerrufen', () => {
    expect(urteil(alteZeile, T(2))).toBe('valid')
    const neu = grantConsent(withdrawConsent(alteZeile, 'lab', T(3)), 'lab', T(4))
    expect([urteil(neu, T(2)), urteil(neu, T(5))]).toEqual(['ended', 'open'])
    // Ohne neue Zusage bleibt es beim Widerruf.
    expect(urteil(withdrawConsent(alteZeile, 'lab', T(3)), T(5))).toBe('ended')
  })

  test('auch das Gerät, das ihn erst nach dem Ergänzen der Kennungen sieht, urteilt gleich', () => {
    const neu = grantConsent(withdrawConsent(alteZeile, 'lab', T(3)), 'lab', T(4))
    const da = changeHealth({ ...neu, labs: [alt('x', T(5))] }, (h) => ({ ...h, labs: [...h.labs, lab('neu', T(6))] }), T(6))
    expect(da.labs.map((l) => [l.id, l.grant != null, entryStanding(da, 'lab', l)])).toEqual([['x', false, 'open'], ['neu', true, 'valid']])
    expect(withoutHeld(da).labs.map((l) => l.id)).toEqual(['neu'])
  })

  for (const gilt of [true, false]) {
    test(`Antwort ${gilt ? 'ja' : 'nein'} auf einem Gerät: beide neuen Geräte sind sich einig, der gültige Eintrag daneben bleibt`, async () => {
      test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
      const server = new KernServer()
      const [a, b] = [await Geraet.neu(server, storeOf(ada())), await Geraet.neu(server, storeOf(ada()))]
      const altes = await AltGeraet.neu(server)
      const abAlt = async () => expect((await altes.sync(key)).ok).toBe(true)
      altes.change((h) => altes.k.grantConsent(h, 'lab', after(0)))
      for (const lauf of [abAlt, () => ok(a), () => ok(b), pause]) await lauf()
      change(b, (h) => withdrawConsent(h, 'lab', after(0)))
      await pause()
      change(b, (h) => grantConsent(h, 'lab', after(0)))
      change(b, (h) => ({ ...h, labs: [lab('neu', after(0))] }))
      await pause()
      altes.change((h) => ({ ...h, labs: [...h.labs, lab('x', after(0))] }))
      const alle = async () => { for (let i = 0; i < 3; i++) { await abAlt(); await ok(a); await ok(b) } }
      await alle()
      for (const g of [a, b]) expect([labsOf(g), withoutHeld(healthOf(g)).labs.map((l) => l.id), openConsents(healthOf(g))]).toEqual([['neu', 'x'], ['neu'], [{ category: 'lab', count: 1 }]])
      await pause()
      change(a, (h) => answerConsent(h, 'lab', gilt, after(0)))
      await ok(a)
      await alle()
      for (const g of [a, b]) expect([labsOf(g), withoutHeld(healthOf(g)).labs.map((l) => l.id).sort(), openConsents(healthOf(g))]).toEqual([gilt ? ['neu', 'x'] : ['neu'], gilt ? ['neu', 'x'] : ['neu'], []])
    })
  }
})

test.describe('Die Kennung an einem Eintrag, den eine ältere App ohne sie zurückschreibt (N10 der Fremdprüfung)', () => {
  /** Die Zeile des Eintrags, wie eine ältere App sie weiterreicht: gleiche Fassung, keine Kennung. */
  async function ohneKennung(server: FakeServer, id: string) {
    for (const row of server.health) {
      const klar = (await decryptJson(key, String(row.payload))) as { e: string; d: Record<string, unknown> | null }
      if (klar.e !== `lab:${id}`) continue
      const { grant: _, ...d } = klar.d!
      row.payload = (await encryptJson(key, { e: klar.e, d }))!
      row.device_id = 'alt'
      server.stamp(row)
    }
  }
  const kennung = (g: Geraet) => healthOf(g).labs.map((l) => l.grant)

  async function zweiGeraete() {
    const server = new KernServer()
    const [a, b] = [await Geraet.neu(server, storeOf(ada())), await Geraet.neu(server, storeOf(ada()))]
    change(a, (h) => grantConsent(h, 'lab', after(0)))
    change(a, (h) => withdrawConsent(h, 'lab', after(0)))
    change(a, (h) => grantConsent(h, 'lab', after(0)))
    change(a, (h) => ({ ...h, labs: [lab('x', after(0))] }))
    await ok(a)
    return { server, a, b, wahr: kennung(a)[0]! }
  }

  test('wer sie kennt, schreibt sie einmal zurück; wer den Eintrag schon ohne sie hat, übernimmt sie', async () => {
    const { server, a, b, wahr } = await zweiGeraete()
    await ohneKennung(server, 'x')
    await ok(b)
    expect([kennung(b), openConsents(healthOf(b))]).toEqual([[undefined], [{ category: 'lab', count: 1 }]])
    await ok(a)
    await ok(b)
    expect([kennung(a), kennung(b), openConsents(healthOf(b))]).toEqual([[wahr], [wahr], []])
    // Danach ruht es: kein Gerät schreibt die Zeile noch einmal.
    const stand = server.health.map((r) => r.updated_at)
    for (const g of [a, b, a]) await ok(g)
    expect(server.health.map((r) => r.updated_at)).toEqual(stand)
  })

  test('auch, wenn das andere Gerät inzwischen eine alte Zusage ergänzt hat', async () => {
    const { server, a, b, wahr } = await zweiGeraete()
    await ohneKennung(server, 'x')
    await ok(b)
    b.edit('athlete-1', (x) => ({ health: { ...x.health, labs: x.health.labs.map((l) => ({ ...l, grant: AT })) } }))
    await ok(a)
    await ok(b)
    expect(kennung(b)).toEqual([wahr])
  })

  test('zwei Geräte tragen verschiedene markierte Kennungen: sie werden sich einig und schreiben danach nicht mehr', async () => {
    const { server, a, b, wahr } = await zweiGeraete()
    // Derselbe Eintrag in derselben Fassung liegt auf dem zweiten Gerät schon da, mit einer anderen Zusage.
    const x = healthOf(a).labs[0]
    change(b, (h) => grantConsent(h, 'lab', after(0)))
    const andere = consentFor(healthOf(b), 'lab').grantedAt!
    expect(isMarked(andere)).toBe(true)
    b.edit('athlete-1', (p) => ({ health: { ...p.health, labs: [{ ...x, grant: andere }] } }))
    expect([kennung(a), kennung(b)]).toEqual([[wahr], [andere]])
    for (let i = 0; i < 3; i++) for (const g of [b, a]) await ok(g)
    expect(kennung(a), 'bei gleicher Fassung gilt die vom Server').toEqual(kennung(b))
    const stand = server.health.map((r) => [r.updated_at, r.revision, r.payload])
    for (let i = 0; i < 3; i++) for (const g of [a, b]) await ok(g)
    expect(server.health.map((r) => [r.updated_at, r.revision, r.payload])).toEqual(stand)
  })

  test('stellt sich so heraus, dass die Zusage widerrufen ist, geht der Eintrag auch hier', async () => {
    const { server, a, b } = await zweiGeraete()
    await ohneKennung(server, 'x')
    await ok(b)
    expect(labsOf(b)).toEqual(['x'])
    change(a, (h) => withdrawConsent(h, 'lab', after(0)))
    await pause()
    change(a, (h) => grantConsent(h, 'lab', after(0)))
    await ok(a)
    for (const g of [b, a, b]) await ok(g)
    expect([labsOf(a), labsOf(b), await live(server)]).toEqual([[], [], []])
  })
})

test.describe('Eine Kopie der Person aus ihrer Datei', () => {
  async function mitKopie() {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(ada()))
    change(a, (h) => grantConsent(h, 'lab', after(0)))
    change(a, (h) => ({ ...h, labs: [lab('l1')] }))
    await ok(a)
    const b = await Geraet.neu(server, storeOf(ada()))
    await ok(b)
    let kopie = ''
    b.act((d) => {
      const r = importAthlete(exportAthlete(d, 'athlete-1')!, d)
      kopie = r.athleteId!
      return r.data!
    })
    const h = () => b.athlete(kopie)!.health
    expect([consentFor(h(), 'lab').state, h().labs.length, withoutHeld(h()).labs.length], 'das Original gilt, die Kopie wartet').toEqual(['open', 1, 0])
    return { server, a, b, kopie, h }
  }

  test('erfährt dieses Gerät vom Widerruf am Original, geht auch die Kopie', async () => {
    const { server, a, b, h } = await mitKopie()
    await pause()
    change(a, (x) => withdrawConsent(x, 'lab', after(0)))
    await ok(a)
    await ok(b)
    expect([consentFor(h(), 'lab').state, h().labs.length]).toEqual(['withdrawn', 0])
    await ok(b)
    expect(await live(server)).toEqual([])
  })

  test('auch, wenn hier selbst widerrufen wird', async () => {
    const { b, h } = await mitKopie()
    change(b, (x) => withdrawConsent(x, 'lab', after(0)))
    expect([state(b), consentFor(h(), 'lab').state, h().labs.length]).toEqual(['withdrawn', 'withdrawn', 0])
  })

  test('nach «behalten» gilt sie für sich; der Widerruf am Original trifft sie dann nicht mehr', async () => {
    const { server, a, b, kopie, h } = await mitKopie()
    b.edit(kopie, (x) => ({ health: answerConsent(x.health, 'lab', true, after(0)) }))
    await ok(b)
    expect(withoutHeld(h()).labs.map((l) => l.id)).toEqual(['l1'])
    expect(await live(server)).toEqual(['lab:l1', 'lab:l1'])
    await pause()
    change(a, (x) => withdrawConsent(x, 'lab', after(0)))
    await ok(a)
    await ok(b)
    expect([state(b), consentFor(h(), 'lab').state, h().labs.length]).toEqual(['withdrawn', 'granted', 1])
  })
})

for (const gilt of [true, false]) {
  test(`Einträge ohne jede Einwilligungszeile warten; Antwort ${gilt ? 'ja' : 'nein'}`, async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(ada((h) => ({ ...h, labs: [lab('l1')] }))))
    await ok(a)
    expect([openConsents(healthOf(a)), hasConsent(healthOf(a), 'lab'), withoutHeld(healthOf(a)).labs.length, await live(server)]).toEqual([[{ category: 'lab', count: 1 }], false, 0, []])
    change(a, (h) => answerConsent(h, 'lab', gilt, after(0)))
    await ok(a)
    expect([openConsents(healthOf(a)), hasConsent(healthOf(a), 'lab'), labsOf(a), await live(server)]).toEqual(gilt ? [[], true, ['l1'], ['lab:l1']] : [[], false, [], []])
  })
}

test('Der Gesamtexport nennt, was «Einwilligung ungeklärt» ist, und lässt sich einlesen; ohne Zurückgehaltenes steht nichts da', () => {
  const store = storeOf(ada((h) => fromFile({ ...changeHealth(grantConsent(h, 'lab', AT), (x) => ({ ...x, labs: [lab('l1')] }), AT) })))
  const datei = JSON.parse(exportData(store, 'test'))
  expect(datei.consentUnclear).toEqual([{ note: 'Einwilligung ungeklärt', athleteId: 'athlete-1', category: 'lab', entries: ['l1'] }])
  expect(datei.data.athletes[0].health.labs).toHaveLength(1)
  expect(importData(JSON.stringify(datei)).data!.athletes[0].health).toEqual(store.athletes[0].health)
  expect(JSON.parse(exportData(storeOf(ada()), 'test'))).not.toHaveProperty('consentUnclear')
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
