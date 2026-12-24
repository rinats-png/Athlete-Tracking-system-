import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER, filledStore } from './syncServer'

/**
 * Wessen Einwilligung und wessen Widerruf es ist, wenn mehrere Konten dasselbe
 * Gerät benutzen, und wann ein Widerruf als erledigt gilt
 * (docs/datenschutz-art9-abgleich.md).
 *
 * Ohne Browser (`syncKern.ts`), gegen eine NACHBILDUNG des Servers: belegt die
 * Entscheidungen der App, nicht das Verhalten der Datenbank. Nur synthetische Daten.
 */

test.beforeEach(() => test.setTimeout(120_000))

const health = { profile: { ...person('athlete-1', 'Ich').profile, restingHr: 51 } }
const store = () => storeOf(person('athlete-1', 'Ich', health))
const consentOf = (server: KernServer, user: string) => server.consent.find((c) => c.user_id === user)
const heartOf = (server: KernServer, user: string) => (server.documents.find((d) => d.owner_id === user)?.document as { profile?: { restingHr: number | null } } | undefined)?.profile?.restingHr

/** Ein Gerät, auf dem das erste Konto eingewilligt und abgeglichen hat. */
async function first(granted = true) {
  const server = new KernServer()
  if (granted) server.consentOf(USER, true)
  const a = await Geraet.neu(server, store())
  expect((await a.sync()).ok).toBe(true)
  return { server, a }
}
/** Abgemeldet, und am selben Gerät meldet sich ein anderes Konto an. */
const signIn = (d: Geraet, user: string) => Geraet.neu(d.server, null, user, d)

test('ein offener Widerruf wird dem nächsten Konto nicht als seiner gezeigt', async () => {
  const { server, a } = await first()
  server.consentOf(USER, false)
  a.plan = (_n, method) => (method === 'GET' ? undefined : 'offline')
  expect((await a.sync()).ok).toBe(false)
  expect(a.k.removalOpen()).toBe('own')
  const b = await signIn(a, TRAINER)
  expect(b.k.removalOpen()).toBeNull()
  // Auch der eigene nicht: hier liegt nichts, was ein Abgleich dieses Kontos entfernen könnte.
  await b.k.setSensitiveConsent(false, 'self', false)
  expect(b.k.removalOpen()).toBeNull()
  expect((await signIn(b, USER)).k.removalOpen()).toBe('own')
})

test.describe('Jede Wahl gehört dem Konto, das sie getroffen hat', () => {
  /** Ohne Netz gewählt: die Wahl liegt nur auf dem Gerät. */
  async function offline(d: Geraet, granted: boolean) {
    d.plan = () => 'offline'
    await d.k.setSensitiveConsent(granted, 'self', granted)
    d.plan = null
    expect(d.k.readSensitiveConsent()).toMatchObject({ state: granted ? 'granted' : 'withdrawn', pending: true })
  }
  /** Der Bestand des anderen kommt beiseite, und dieses Konto hat seinen eigenen. */
  async function clear(d: Geraet) {
    const own = await d.anmelden(d.user)
    own.act(store)
    return own
  }
  const OLD = 'kydon.sensitive.consent.v1'
  const old = (extra: Record<string, unknown>) => JSON.stringify({ kind: 'self', pending: true, ageConfirmed: true, email: null, at: '2026-12-20T10:00:00.000Z', version: '2026-10-13', ...extra })
  /** Wie ihn die Fassung bis zum 22.12.2026 hinterliess: ohne Konto. */
  function leaveOld(d: Geraet, extra: Record<string, unknown>) {
    for (let i = d.speicher.length - 1; i >= 0; i--) if (d.speicher.key(i)!.startsWith(OLD)) d.speicher.removeItem(d.speicher.key(i)!)
    d.speicher.setItem(OLD, old(extra))
  }

  test('eine Einwilligung ohne Netz geht nie in das Konto des Nächsten', async () => {
    const { server, a } = await first(false)
    await offline(a, true)
    let b = await signIn(a, TRAINER)
    expect(b.k.readSensitiveConsent().state).toBe('unset')
    expect(await b.sync()).toMatchObject({ reason: 'other_account' })
    b = await clear(b)
    expect((await b.sync()).ok).toBe(true)
    expect(server.consent).toEqual([])
    expect(heartOf(server, TRAINER)).toBeNull()
    expect(b.k.readSensitiveConsent().state).toBe('unset')
  })

  test('ein Widerruf ohne Netz auch nicht — und er wartet, bis sich sein Konto wieder anmeldet', async () => {
    const { server, a } = await first()
    server.consentOf(TRAINER, true)
    expect(heartOf(server, USER)).toBe(51)
    await offline(a, false)
    const b = await clear(await signIn(a, TRAINER))
    expect((await b.sync()).ok).toBe(true)
    // Eine eigene Wahl des zweiten Kontos verdrängt den Widerruf des ersten nicht.
    await b.k.setSensitiveConsent(false, 'self', false)
    await b.k.setSensitiveConsent(true, 'self', true)
    expect(consentOf(server, TRAINER)).toMatchObject({ withdrawn_at: null })
    expect(consentOf(server, USER)).toMatchObject({ withdrawn_at: null })
    // Das Gerät gehört inzwischen dem zweiten Konto: der Widerruf geht trotzdem hinaus, sonst nichts.
    const back = await signIn(b, USER)
    expect(back.k.readSensitiveConsent()).toMatchObject({ state: 'withdrawn', pending: true })
    expect(await back.sync()).toMatchObject({ reason: 'other_account' })
    expect(consentOf(server, USER)!.withdrawn_at).not.toBeNull()
    expect(consentOf(server, TRAINER)!.withdrawn_at).toBeNull()
    expect(back.k.readSensitiveConsent()).toMatchObject({ state: 'withdrawn', pending: false })
    // Geräumt wird am nächsten eigenen Gerät.
    expect((await (await Geraet.neu(server)).sync()).ok).toBe(true)
    expect(heartOf(server, USER)).toBeNull()
    expect(heartOf(server, TRAINER)).toBe(51)
  })

  test('kommt der Bestand beiseite, sieht das zweite Konto von der Einwilligung des ersten nichts', async () => {
    const { server, a } = await first()
    expect(a.k.readSensitiveMode()).toBe('with')
    const b = await clear(await signIn(a, TRAINER))
    expect(b.k.readSensitiveMode()).toBeNull()
    expect(b.k.readSensitiveConsent().state).toBe('unset')
    expect(Array.from({ length: b.speicher.length }, (_, i) => b.speicher.key(i)!).filter((k) => k.includes('consent') && !k.endsWith(USER)), 'jeder Eintrag nennt das erste Konto').toEqual([])
    // Fragt der Server nichts zurück, hält das den Abgleich des zweiten Kontos nicht auf.
    server.faults.push({ match: (_m, url) => url.includes('sensitive_consents'), status: 500 })
    expect((await b.sync()).ok).toBe(true)
  })

  test('hat das erste Konto schon geräumt, räumt der Widerruf des zweiten trotzdem', async () => {
    const { server, a } = await first()
    server.consentOf(USER, false)
    for (const row of server.consent) delete row.cleared_withdrawal
    expect((await a.sync()).ok).toBe(true)
    expect(a.k.readSensitiveMode()).toBe('without')
    server.consentOf(TRAINER, true)
    expect((await (await Geraet.neu(server, store(), TRAINER)).sync()).ok).toBe(true)
    server.consentOf(TRAINER, false)
    for (const row of server.consent) delete row.cleared_withdrawal
    const b = await clear(await signIn(a, TRAINER))
    b.speicher.setItem('kydon.data.v1', JSON.stringify(b.k.emptyData()))
    expect((await b.sync()).ok).toBe(true)
    expect(heartOf(server, TRAINER)).toBeNull()
  })

  test('ein alter Eintrag ohne Konto: der Widerruf gehört dem Besitzer des Bestands, eine Einwilligung niemandem', async () => {
    const { server, a } = await first()
    server.consentOf(TRAINER, true)
    leaveOld(a, { state: 'withdrawn' })
    let b = await signIn(a, TRAINER)
    expect(b.k.readSensitiveConsent().state).toBe('unset')
    b = await clear(b)
    expect((await b.sync()).ok).toBe(true)
    expect(consentOf(server, TRAINER)!.withdrawn_at).toBeNull()
    await (await signIn(b, USER)).sync()
    expect(consentOf(server, USER)!.withdrawn_at).not.toBeNull()

    const other = await first(false)
    leaveOld(other.a, { state: 'granted' })
    expect((await other.a.sync()).ok).toBe(true)
    expect(other.server.consent).toEqual([])
    expect(other.a.k.readSensitiveConsent()).toMatchObject({ state: 'unset', pending: false })
  })

  test('ein alter Widerruf ohne Konto kommt beim Besitzer an', async () => {
    const { server, a } = await first()
    leaveOld(a, { state: 'withdrawn' })
    const again = await a.neuGeladen()
    expect(again.k.removalOpen()).toBe('own')
    expect((await again.sync()).ok).toBe(true)
    expect(consentOf(server, USER)!.withdrawn_at).not.toBeNull()
    expect(heartOf(server, USER)).toBeNull()
  })

  test('eine Wahl aus der Registrierung geht nur an ihre Adresse und verdrängt keinen offenen Widerruf', async () => {
    const { server, a } = await first()
    await offline(a, false)
    a.k.chooseSensitiveConsent({ granted: true, kind: 'self', ageConfirmed: true, email: 'Neu@Example.org' })
    expect(a.k.readSensitiveConsent()).toMatchObject({ state: 'withdrawn', pending: true })
    expect((await a.sync()).ok).toBe(true)
    expect(consentOf(server, USER)!.withdrawn_at).not.toBeNull()

    const other = await first(false)
    other.a.k.chooseSensitiveConsent({ granted: true, kind: 'self', ageConfirmed: true, email: 'pruef@baseline.test' })
    expect((await other.a.sync()).ok).toBe(true)
    expect(consentOf(other.server, USER)).toMatchObject({ withdrawn_at: null, age_confirmed: true })
  })

  test('widerrufen, während die Einwilligung noch unterwegs ist: der Widerruf gilt', async () => {
    const { server, a } = await first(false)
    await offline(a, true)
    const request = server.request.bind(server)
    let chosen = false
    server.request = async (user, input, init) => {
      const answer = await request(user, input, init)
      if (!chosen && init?.method === 'POST' && String(typeof input === 'string' ? input : input.url).includes('sensitive_consents')) {
        chosen = true
        a.k.chooseSensitiveConsent({ granted: false, kind: 'self', ageConfirmed: false })
      }
      return answer
    }
    await a.sync()
    expect(chosen).toBe(true)
    expect(a.k.readSensitiveConsent().state).toBe('withdrawn')
    expect((await a.sync()).ok).toBe(true)
    expect(consentOf(server, USER)!.withdrawn_at).not.toBeNull()
    expect(heartOf(server, USER)).toBeNull()
  })
})

/**
 * Eine Zusage, die ohne Netz gegeben wurde, wartet auf den Server. Hat inzwischen ein
 * anderes Gerät widerrufen, schrieb sie dessen Widerruf fort, und die Angaben gingen
 * wieder hoch. Sie darf nur ablösen, wovon der Mensch wusste, als er zustimmte.
 */
test.describe('Eine zurückgestellte Zusage überschreibt keinen Widerruf, von dem sie nichts wusste', () => {
  const ohneNetz = async (d: Geraet, granted: boolean) => {
    d.plan = () => 'offline'
    await d.k.setSensitiveConsent(granted, 'self', granted)
    d.plan = null
  }
  const zweites = async (server: KernServer) => {
    const b = await Geraet.neu(server)
    expect((await b.sync()).ok).toBe(true)
    return b
  }
  /** Der Widerruf gilt: im Konto, auf dem Gerät, und oben liegt nichts Gesundheitsnahes. */
  async function giltWiderruf(server: KernServer, d: Geraet, withdrawn: unknown) {
    await d.sync()
    await d.sync()
    expect(consentOf(server, USER)!.withdrawn_at).toBe(withdrawn)
    expect(d.k.readSensitiveConsent()).toMatchObject({ state: 'withdrawn', pending: false, overruled: true })
    expect(heartOf(server, USER)).toBeNull()
    expect(d.athlete('athlete-1')!.profile.restingHr, 'auf dem Gerät bleibt die Angabe').toBe(51)
  }

  for (const uhr of ['richtig', 'zwei Stunden voraus', 'zwei Stunden zurück'] as const) {
    test(`ohne Netz zugestimmt, danach dort widerrufen: der Widerruf gilt (Uhr hier ${uhr})`, async () => {
      const { server, a } = await first(false)
      await ohneNetz(a, true)
      if (uhr !== 'richtig') {
        const key = [...Array(a.speicher.length).keys()].map((i) => a.speicher.key(i)!).find((k) => k.startsWith('kydon.sensitive.consent.v1'))!
        const at = new Date(Date.now() + (uhr === 'zwei Stunden voraus' ? 7_200_000 : -7_200_000)).toISOString()
        a.speicher.setItem(key, JSON.stringify({ ...JSON.parse(a.speicher.getItem(key)!), at }))
      }
      server.consentOf(USER, true)
      server.consentOf(USER, false)
      await giltWiderruf(server, a, consentOf(server, USER)!.withdrawn_at)
    })
  }

  test('hier war schon einmal widerrufen, dort neu zugestimmt und noch einmal widerrufen: der zweite Widerruf war hier unbekannt und gilt', async () => {
    const { server, a } = await first()
    await a.k.setSensitiveConsent(false, 'self', false)
    await a.sync()
    await ohneNetz(a, true)
    await new Promise((r) => setTimeout(r, 5))
    server.consentOf(USER, true)
    server.consentOf(USER, false)
    await giltWiderruf(server, a, consentOf(server, USER)!.withdrawn_at)
  })

  test('der Widerruf kommt genau zwischen Lesen und Schreiben an: er gilt', async () => {
    const { server, a } = await first(false)
    server.consentOf(USER, true)
    await ohneNetz(a, true)
    let einmal = true
    a.vor = (method, url) => {
      if (!einmal || method === 'GET' || !url.includes('sensitive_consents')) return
      einmal = false
      server.consentOf(USER, false)
    }
    await a.sync()
    a.vor = null
    expect(einmal).toBe(false)
    await giltWiderruf(server, a, consentOf(server, USER)!.withdrawn_at)
  })

  test('die Zusage kam an, die Antwort ging verloren, dann dort widerrufen: der Widerruf gilt', async () => {
    const { server, a } = await first(false)
    await ohneNetz(a, true)
    a.plan = (_n, method, url) => (method !== 'GET' && url.includes('sensitive_consents') ? 'lost' : undefined)
    await a.sync()
    a.plan = null
    expect(consentOf(server, USER)!.withdrawn_at, 'sie kam an').toBeNull()
    server.consentOf(USER, false)
    await giltWiderruf(server, a, consentOf(server, USER)!.withdrawn_at)
  })

  test('eine Zusage aus der vorigen Fassung, die auf Netz wartet, sagt nicht, was sie wusste: auch sie weicht dem Widerruf', async () => {
    const { server, a } = await first(false)
    await ohneNetz(a, true)
    const key = [...Array(a.speicher.length).keys()].map((i) => a.speicher.key(i)!).find((k) => k.startsWith('kydon.sensitive.consent.v1'))!
    const alt = JSON.parse(a.speicher.getItem(key)!) as Record<string, unknown>
    delete alt.knew
    a.speicher.setItem(key, JSON.stringify(alt))
    server.consentOf(USER, true)
    server.consentOf(USER, false)
    await giltWiderruf(server, a, consentOf(server, USER)!.withdrawn_at)
  })

  const gilt = async (server: KernServer, d: Geraet) => {
    expect((await d.sync()).ok).toBe(true)
    expect(consentOf(server, USER)).toMatchObject({ withdrawn_at: null, age_confirmed: true })
    expect(d.k.readSensitiveConsent()).toMatchObject({ state: 'granted', pending: false })
    expect(heartOf(server, USER)).toBe(51)
  }

  test('Gegenfall: die erste Zusage, ohne Zeile im Konto, gilt', async () => {
    const { server, a } = await first(false)
    await ohneNetz(a, true)
    expect(consentOf(server, USER)).toBeUndefined()
    await gilt(server, a)
  })

  for (const wo of ['hier', 'dort'] as const) {
    test(`Gegenfall: ${wo} widerrufen, das weiss dieses Gerät, und hier ohne Netz neu zugestimmt: die Zusage gilt`, async () => {
      const { server, a } = await first()
      if (wo === 'hier') await a.k.setSensitiveConsent(false, 'self', false)
      else server.consentOf(USER, false)
      await a.sync()
      expect(a.k.readSensitiveConsent().state).toBe('withdrawn')
      await ohneNetz(a, true)
      await gilt(server, a)
    })
  }

  test('Gegenfall: der Widerruf von hier traf auf einen von dort; danach neu zugestimmt: die Zusage gilt', async () => {
    const { server, a } = await first()
    await a.sync()
    await ohneNetz(a, false)
    server.consentOf(USER, false)
    await new Promise((r) => setTimeout(r, 5))
    await a.sync()
    await ohneNetz(a, true)
    await gilt(server, a)
  })

  test('Gegenfall: ohne Netz widerrufen, zugestimmt, widerrufen, zugestimmt, und nichts davon war oben: die letzte Zusage gilt', async () => {
    const { server, a } = await first()
    server.consentOf(USER, false)
    await a.sync()
    for (const yes of [true, false, true]) {
      await ohneNetz(a, yes)
      await new Promise((r) => setTimeout(r, 5))
    }
    await gilt(server, a)
  })

  test('Gegenfall: die Zusage kam an, die Antwort ging verloren: der nächste Lauf wiederholt sie', async () => {
    const { server, a } = await first()
    await a.k.setSensitiveConsent(false, 'self', false)
    await a.sync()
    await ohneNetz(a, true)
    a.plan = (_n, method, url) => (method !== 'GET' && url.includes('sensitive_consents') ? 'lost' : undefined)
    await a.sync()
    a.plan = null
    expect(a.k.readSensitiveConsent().pending).toBe(true)
    await gilt(server, a)
  })

  test('danach noch einmal zugestimmt: jetzt kennt der Mensch den Widerruf, und die Zusage gilt überall', async () => {
    const { server, a } = await first(false)
    await ohneNetz(a, true)
    server.consentOf(USER, true)
    server.consentOf(USER, false)
    await a.sync()
    expect(a.k.readSensitiveConsent()).toMatchObject({ state: 'withdrawn', overruled: true })
    await a.k.setSensitiveConsent(true, 'self', true)
    await gilt(server, a)
    expect(a.k.readSensitiveConsent()).not.toHaveProperty('overruled', true)
    const b = await zweites(server)
    expect(b.athlete('athlete-1')!.profile.restingHr).toBe(51)
  })
})

/** Dieselbe Regel für die Einwilligung in Texte eines Sprachmodells (`ai_consents`): dort gibt es keine wartende Zusage, aber denselben Überschreiber. */
test.describe('Einwilligung in KI-Texte: sie überschreibt keinen Widerruf, von dem dieses Gerät nichts wusste', () => {
  const zeile = (server: KernServer) => server.aiConsent.find((c) => c.user_id === USER)
  const dort = (server: KernServer, granted: boolean) => {
    const known = zeile(server)
    const row = known ?? { user_id: USER, version: 'x', granted_at: server.now(), age_confirmed: true }
    row.withdrawn_at = granted ? null : server.now()
    if (!known) server.aiConsent.push(row)
    return row.withdrawn_at
  }
  const geraet = async (server = new KernServer()) => ({ server, a: await Geraet.neu(server, store()) })

  test('dort widerrufen, hier unbekannt: der Widerruf bleibt stehen, das Gerät sagt es, und die zweite Zusage gilt', async () => {
    const { server, a } = await geraet()
    dort(server, true)
    const at = dort(server, false)
    expect(await a.k.grantAiConsent(true)).toBe('withdrawn')
    expect(zeile(server)!.withdrawn_at).toBe(at)
    expect(a.k.aiConsentState()).toBe('withdrawn')
    expect(await a.k.grantAiConsent(true)).toBe(true)
    expect(zeile(server)!.withdrawn_at).toBeNull()
    expect(a.k.aiConsentState()).toBe('granted')
  })

  test('der Widerruf kommt genau zwischen Lesen und Schreiben an: er gilt', async () => {
    const { server, a } = await geraet()
    dort(server, true)
    let einmal = true
    a.vor = (method, url) => {
      if (!einmal || method === 'GET' || !url.includes('ai_consents')) return
      einmal = false
      dort(server, false)
    }
    expect(await a.k.grantAiConsent(true)).toBe('withdrawn')
    a.vor = null
    expect(einmal).toBe(false)
    expect(zeile(server)!.withdrawn_at).not.toBeNull()
    expect(a.k.aiConsentState()).toBe('withdrawn')
  })

  test('zugestimmt, die Antwort ging verloren, dann dort widerrufen: der Widerruf gilt', async () => {
    const { server, a } = await geraet()
    a.plan = (_n, method, url) => (method !== 'GET' && url.includes('ai_consents') ? 'lost' : undefined)
    expect(await a.k.grantAiConsent(true)).toBe(false)
    a.plan = null
    expect(zeile(server)!.withdrawn_at, 'sie kam an').toBeNull()
    const at = dort(server, false)
    expect(await a.k.grantAiConsent(true)).toBe('withdrawn')
    expect(zeile(server)!.withdrawn_at).toBe(at)
  })

  test('während der Antwort in einem zweiten Fenster widerrufen: es gilt der Widerruf', async () => {
    const { server, a } = await geraet()
    let einmal = true
    a.vor = async (method, url) => {
      if (!einmal || method === 'GET' || !url.includes('ai_consents')) return
      einmal = false
      a.plan = () => 'offline'
      await a.k.withdrawAiConsent()
      a.plan = null
    }
    await a.k.grantAiConsent(true)
    a.vor = null
    expect(a.k.aiConsentState()).toBe('withdrawn')
    await a.k.retryPendingWithdrawal()
    expect(zeile(server)!.withdrawn_at).not.toBeNull()
  })

  test('Gegenfall: ohne Zeile gilt die erste Zusage, und eine wiederholte ändert nichts', async () => {
    const { server, a } = await geraet()
    for (let i = 0; i < 2; i++) expect(await a.k.grantAiConsent(true)).toBe(true)
    expect(server.aiConsent).toHaveLength(1)
    expect(zeile(server)).toMatchObject({ withdrawn_at: null, age_confirmed: true })
  })

  for (const wie of ['mit Netz', 'ohne Netz, später nachgetragen', 'ohne Netz, und dort war schon widerrufen'] as const) {
    test(`Gegenfall: hier widerrufen (${wie}) und danach neu zugestimmt: die Zusage gilt auf Anhieb`, async () => {
      const { server, a } = await geraet()
      expect(await a.k.grantAiConsent(true)).toBe(true)
      if (wie !== 'mit Netz') a.plan = () => 'offline'
      expect(await a.k.withdrawAiConsent()).toBe(wie === 'mit Netz')
      a.plan = null
      if (wie === 'ohne Netz, und dort war schon widerrufen') dort(server, false)
      await a.k.retryPendingWithdrawal()
      expect(zeile(server)!.withdrawn_at).not.toBeNull()
      expect(await a.k.grantAiConsent(true)).toBe(true)
      expect(zeile(server)!.withdrawn_at).toBeNull()
    })
  }
})

test('trifft der Vermerk «geräumt» nichts, ist der Widerruf nicht erledigt', async () => {
  const { server, a } = await first()
  server.consentOf(USER, false)
  const request = server.request.bind(server)
  let again = false
  server.request = (user, input, init) => {
    // Kurz vorher auf einem anderen Gerät noch einmal eingewilligt und widerrufen: der Vermerk gälte dem falschen.
    if (!again && String(init?.body ?? '').includes('cleared_withdrawal')) {
      again = true
      consentOf(server, USER)!.withdrawn_at = server.now()
    }
    return request(user, input, init)
  }
  expect((await a.sync()).ok).toBe(false)
  expect(again).toBe(true)
  expect(consentOf(server, USER)!.cleared_withdrawal).toBeNull()
  expect(a.k.removalOpen()).toBe('own')
  expect((await a.sync()).ok).toBe(true)
  expect(consentOf(server, USER)!.cleared_withdrawal).toBe(consentOf(server, USER)!.withdrawn_at)
  expect(a.k.removalOpen()).toBeNull()
})

for (const column of [true, false]) {
  test(`widerrufen und das Gerät geleert, während geräumt wird, Server ${column ? 'mit' : 'ohne'} Räumvermerk: nach der nächsten Anmeldung ist das Konto geräumt`, async () => {
    /** Ein Räumlauf, bei dem das Gerät vor oder nach der n-ten Anfrage geleert wird. Zurück kommt, wie viele es waren. */
    async function run(n: number, after: boolean) {
      const server = new KernServer()
      server.consentOf(USER, true)
      if (!column) delete server.consent[0].cleared_withdrawal
      const a = await Geraet.neu(server, store())
      expect((await a.sync()).ok).toBe(true)
      expect(heartOf(server, USER)).toBe(51)
      server.consentOf(USER, false)
      const request = server.request.bind(server)
      let asked = 0
      server.request = async (user, input, init) => {
        const now = asked++ === n
        const wipe = () => { a.speicher.clear(); a.ablage.clear() }
        if (now && !after) wipe()
        const answer = await request(user, input, init)
        if (now && after) wipe()
        return answer
      }
      await a.sync().catch(() => undefined)
      server.request = request
      if (n >= 0) {
        const next = await Geraet.neu(server, null, USER, a)
        next.speicher.setItem('kydon.data.v1', JSON.stringify(next.k.emptyData()))
        for (let i = 0; i < 3 && !(await next.sync()).ok; i++) { /* der nächste Lauf holt nach */ }
        const where = `Anfrage ${n}, ${after ? 'danach' : 'davor'}`
        expect.soft(heartOf(server, USER), where).toBeNull()
        expect.soft(next.k.removalOpen(), where).toBeNull()
      }
      return asked
    }
    const all = await run(-1, false)
    expect(all).toBeGreaterThan(4)
    for (let n = 0; n < all; n++) for (const after of [false, true]) await run(n, after)
  })
}

/**
 * Die heute ausgelieferte App kennt die Einwilligung nicht und lädt alles hoch. Hat inzwischen
 * ein neues Gerät widerrufen und das Konto geräumt, stehen ihre Angaben wieder dort, bis auch
 * dieses Gerät aktualisiert ist: Es räumt dann, was von ihm stammt.
 */
test.describe('Ein Gerät kommt mit dem Bestand der ausgelieferten App dazu', () => {
  const ALT = 'alt-geraet'
  const tag = (patch: Record<string, unknown> = {}) => ({
    id: 'd-alt', day: '2026-12-02', sleepHours: 7.5, sleepQuality: null, energy: null, stress: 4, soreness: null, weightKg: 80, steps: null, adherence: null, sessions: [], note: '',
    createdAt: '2026-12-02T07:00:00.000Z', updatedAt: '2026-12-02T07:00:00.000Z', ...patch,
  })
  /** Ihr Schreiben: Zeilen über den Schlüssel, ohne Bedingung; das Dokument als Ganzes. */
  async function alteAppSchreibt(server: KernServer, geraet = ALT, eintrag = tag()) {
    const post = (table: string, body: unknown) =>
      server.request(USER, `https://kydon-pruefung-platzhalter.supabase.co/rest/v1/${table}`, { method: 'POST', headers: { 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(body) })
    expect((await post('athlete_series?on_conflict=owner_id,athlete_id,kind,entry_id', [{ owner_id: USER, athlete_id: 'athlete-1', kind: 'diary', entry_id: eintrag.id, day: eintrag.day, payload: eintrag, device_id: geraet, schema_version: 42, deleted_at: null }])).status).toBe(200)
    expect((await post('athlete_documents?on_conflict=owner_id,athlete_id', { ...server.documents[0], document: { ...(server.documents[0].document as object), profile: { ...(server.documents[0].document as { profile: object }).profile, restingHr: 51 } }, device_id: geraet, schema_version: 42 })).status).toBe(200)
  }
  /** Dieses Gerät mit der neuen App: Bestand, Gerätekennung und Abgleichsstand der alten. */
  async function aktualisiert(server: KernServer, geraet = ALT, eintrag = tag()) {
    const p = person('athlete-1', 'Ich', health)
    const d = await Geraet.neu(server, storeOf({ ...p, profile: { ...p.profile, restingHr: 51 }, diary: [eintrag] } as never))
    d.speicher.setItem('kydon.device', geraet)
    const at = String(server.documents[0].updated_at)
    d.speicher.setItem('kydon.sync.v1', JSON.stringify({ seen: { 'athlete-1': at }, lastSyncedAt: at, seriesSyncedAt: at, seriesPushedAt: at, conflicts: [], pool: USER, deletedEntries: [] }))
    return d
  }
  const obenTag = (server: KernServer, id = 'd-alt') => {
    const row = server.series.find((r) => r.kind === 'diary' && r.entry_id === id && !r.deleted_at)
    const { sleepHours, stress, weightKg } = (row?.payload ?? {}) as Record<string, unknown>
    return { sleepHours: sleepHours ?? null, stress: stress ?? null, weightKg: weightKg ?? null }
  }
  /** Ein neues Gerät hat eingewilligt, widerrufen und geräumt. */
  async function geraeumt(mitAusloeser = false) {
    const server = new KernServer()
    // Ohne 20261223100000_series_day_lists.sql räumt nur die App; mit ihr hält schon der Server die Angaben fern.
    server.dayLists = mitAusloeser
    server.consentOf(USER, true)
    const b = await Geraet.neu(server, store())
    expect((await b.sync()).ok).toBe(true)
    server.consentOf(USER, false)
    expect((await b.sync()).ok).toBe(true)
    expect(heartOf(server, USER)).toBeNull()
    expect(consentOf(server, USER)!.cleared_withdrawal).toBe(consentOf(server, USER)!.withdrawn_at)
    return { server, b }
  }

  for (const mitAusloeser of [false, true]) test(`widerrufen und geräumt, danach schreibt die alte App${mitAusloeser ? ' (Server mit Tageslisten)' : ''}: nach ihrem Aktualisieren steht nichts Gesundheitsnahes mehr im Konto`, async () => {
    const { server, b } = await geraeumt(mitAusloeser)
    await alteAppSchreibt(server)
    await b.sync()
    expect(obenTag(server), 'bis dahin steht es dort').toEqual(mitAusloeser ? { sleepHours: null, stress: null, weightKg: 80 } : { sleepHours: 7.5, stress: 4, weightKg: 80 })
    const a = await aktualisiert(server)
    for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    expect(obenTag(server)).toEqual({ sleepHours: null, stress: null, weightKg: 80 })
    expect(heartOf(server, USER)).toBeNull()
    expect(a.athlete('athlete-1')!.diary, 'auf dem Gerät bleibt alles').toMatchObject([{ sleepHours: 7.5, stress: 4, weightKg: 80 }])
    expect(a.athlete('athlete-1')!.profile.restingHr).toBe(51)
    expect(a.k.removalOpen()).toBeNull()
  })

  test('dasselbe, und das andere Gerät hat den Tag dazwischen ergänzt: auch dann steht nichts mehr dort', async () => {
    const { server, b } = await geraeumt()
    await alteAppSchreibt(server)
    await b.sync()
    b.edit('athlete-1', (x) => ({ results: filledStore().athletes[0].results, diary: x.diary.map((e) => ({ ...e, steps: 9000 })) }))
    await b.sync()
    expect([obenTag(server).sleepHours, heartOf(server, USER)], 'B nimmt mit, was es nicht senden und nicht löschen darf').toEqual([7.5, 51])
    const a = await aktualisiert(server)
    for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    expect(obenTag(server)).toEqual({ sleepHours: null, stress: null, weightKg: 80 })
    expect(heartOf(server, USER)).toBeNull()
  })

  test('bricht das Räumen ab, bleibt es offen, und der nächste Lauf holt es nach', async () => {
    const { server } = await geraeumt()
    await alteAppSchreibt(server)
    const a = await aktualisiert(server)
    a.plan = (_n, method, url) => (method === 'POST' && url.includes('push_series') ? 'offline' : undefined)
    expect((await a.sync()).ok).toBe(false)
    expect(a.k.removalOpen()).toBe('own')
    a.plan = null
    expect((await a.sync()).ok).toBe(true)
    expect(obenTag(server)).toEqual({ sleepHours: null, stress: null, weightKg: 80 })
    expect(a.k.removalOpen()).toBeNull()
  })

  for (const danach of [false, true])
    test(`Gegenfall: ${danach ? 'nach dem Widerruf wieder eingewilligt' : 'die Einwilligung gilt'}: durch das Aktualisieren verschwindet nichts`, async () => {
      const server = new KernServer()
      server.consentOf(USER, true)
      const b = await Geraet.neu(server, store())
      await b.sync()
      if (danach) {
        server.consentOf(USER, false)
        await b.sync()
        server.consentOf(USER, true)
      }
      await alteAppSchreibt(server)
      const a = await aktualisiert(server)
      for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true })
      expect(obenTag(server)).toEqual({ sleepHours: 7.5, stress: 4, weightKg: 80 })
      for (const d of [a, b]) expect(d.athlete('athlete-1')!.diary).toMatchObject([{ sleepHours: 7.5, stress: 4, weightKg: 80 }])
    })

  test('Gegenfall: was ein anderes Gerät nach dem Räumen schrieb, rührt das Aktualisieren nicht an', async () => {
    const { server } = await geraeumt()
    await alteAppSchreibt(server, 'jemand-anders', tag({ id: 'd-fremd', day: '2026-12-03', sleepHours: 6 }))
    await alteAppSchreibt(server)
    const a = await aktualisiert(server)
    for (let i = 0; i < 2; i++) await a.sync()
    expect(obenTag(server, 'd-fremd')).toMatchObject({ sleepHours: 6, stress: 4 })
    expect(obenTag(server)).toEqual({ sleepHours: null, stress: null, weightKg: 80 })
  })

  test('ein frisches Gerät nach einem Widerruf: es holt den Bestand und schreibt nichts', async () => {
    const { server } = await geraeumt()
    const before = server.writes.length
    const c = await Geraet.neu(server)
    expect(await c.sync()).toMatchObject({ ok: true, conflicts: [] })
    expect(server.writes.slice(before)).toEqual([])
    expect(c.k.removalOpen()).toBeNull()
  })
})
