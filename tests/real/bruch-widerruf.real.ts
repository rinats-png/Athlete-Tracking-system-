import { expect, test } from '@playwright/test'
import { SENSITIVE_CONSENT_VERSION } from '../../src/lib/sensitiveConsent'
import { emptyData } from '../../src/lib/store/schema'
import { abgleichen, abmelden, aktiver, anmelden, befinden, bestand, einwilligen, geraet, geraetKurz, koerper, messen, ruhe, syncStand, type Geraet } from './geraet'
import { bestandSetzen, fundstellen, haltestelle, laufZuEnde, nachgleichen, speicher } from './handgriffe'
import { API, anfrage, ausfuehren, dbKurz, dokumente, festhalten, konto, reihen, sql, type Konto } from './stack'

/**
 * Bruchversuche zum Widerruf (Art. 9 DSGVO) und zum Sichern: jemand meldet sich
 * ab, wechselt das Konto oder leert das Gerät, während geräumt oder gesichert
 * wird. Geprüft wird an der Datenbank und am Gerät.
 */

const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const neu = async (...args: Parameters<typeof geraet>) => {
  const g = await geraet(...args)
  offen.push(g)
  return g
}

const merktSich = () => sql(`select 1 from information_schema.columns where table_schema = 'public' and table_name = 'sensitive_consents' and column_name = 'cleared_withdrawal'`).length > 0
interface Nachweis { version: string; gilt: boolean; withdrawn_at: string | null; geraeumt?: string | null }
const nachweis = (k: Konto) =>
  sql<Nachweis>(`select version, withdrawn_at is null as gilt, withdrawn_at${merktSich() ? ', cleared_withdrawal as geraeumt' : ''} from public.sensitive_consents where user_id = '${k.id}'`)[0] ?? null
/** Was an gesundheitsnahen Angaben im Konto lebt. */
const gesundheit = (k: Konto) => [
  ...dokumente(k.id).filter((d) => !d.deleted_at).flatMap((d) => (d.document.profile?.restingHr != null ? [`Ruhepuls ${String(d.document.profile.restingHr)}`] : [])),
  ...reihen(k.id).filter((r) => !r.deleted_at && r.payload.sleepHours != null).map((r) => `Schlaf ${String(r.payload.sleepHours)}`),
]
const einwilligungVon = async (k: Konto) => expect((await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', { user_id: k.id, version: SENSITIVE_CONSENT_VERSION, kind: 'self', age_confirmed: true })).status).toBe(201)
const stand = async (nr: string, k: Konto[], g: Geraet, dazu: object = {}) =>
  festhalten(nr, { datenbank: Object.fromEntries(k.map((x) => [x.email.split('.')[0], { ...dbKurz(x.id), gesundheit: gesundheit(x), nachweis: nachweis(x) }])), geraet: await geraetKurz(g), sync: await syncStand(g), modus: await modus(g), ...dazu })
const modus = (g: Geraet) => g.page.evaluate(() => localStorage.getItem('kydon.sync.sensitiveMode'))
const zurAnmeldung = async (g: Geraet) => {
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 30_000 })
}

/** Die Ersteinrichtung auf einem geleerten Gerät abschliessen: ein leerer, eingerichteter Bestand. */
async function eingerichtet(g: Geraet) {
  const leer = emptyData()
  leer.athletes[0].profile.onboardingCompletedAt = new Date().toISOString()
  await g.page.evaluate((s) => {
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.mode', 'own')
    localStorage.setItem('kydon.data.v1', s)
  }, JSON.stringify(leer))
}

/** Konto A mit Einwilligung, Ruhepuls 48 und Schlaf 6,5 im Konto und auf dem Gerät. */
async function mitGesundheit(browser: Parameters<typeof geraet>[0], nr: string) {
  const k = await konto(nr)
  const g = await neu(browser, 'Gerät')
  await anmelden(g, k)
  await einwilligen(g)
  await messen(g, 3000)
  await koerper(g, { ruhepuls: 48 })
  await befinden(g, { schlaf: 6.5 })
  await abgleichen(g)
  expect(gesundheit(k), 'Ausgangslage im Konto').toEqual(['Ruhepuls 48', 'Schlaf 6.5'])
  return { k, g }
}

test('W1 offener Widerruf von A (ohne Netz), abgemeldet, B meldet sich an: die Einwilligung von B gilt weiter, der Widerruf von A geht nicht verloren', async ({ browser }) => {
  const { k: a, g } = await mitGesundheit(browser, 'w1a')
  const b = await konto('w1b')
  await einwilligungVon(b)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  g.netz = false
  await g.page.getByTestId('sensitive-withdraw').click()
  await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'withdrawn', { timeout: 30_000 })
  await zurAnmeldung(g)
  expect(nachweis(a)?.gilt, 'Ausgangslage: der Dienst kennt den Widerruf noch nicht').toBe(true)
  await anmelden(g, b)
  await nachgleichen(g)
  const beiB = nachweis(b)
  const anzeige = await g.page.getByTestId('sensitive-setting-state').getAttribute('data-state', { timeout: 5_000 }).catch(() => null)
  expect.soft(beiB?.gilt, 'der Widerruf von A wurde für B eingetragen').toBe(true)
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand('w1', [a, b], g, { anzeigeBeiB: anzeige, beiB })
  expect.soft(nachweis(a)?.gilt, 'der Widerruf von A kam nie an').toBe(false)
  expect.soft(gesundheit(a), 'nach dem Widerruf steht im Konto A nichts Gesundheitsnahes mehr').toEqual([])
  expect.soft((await aktiver(g)).profile.restingHr, 'das Gerät behält die Angaben').toBe(48)
})

test('W1b wie W1, aber B löscht den fremden Bestand vom Gerät und arbeitet weiter: der offene Widerruf von A trifft B nicht', async ({ browser }) => {
  const { k: a, g } = await mitGesundheit(browser, 'w1c')
  const b = await konto('w1d')
  await einwilligungVon(b)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  g.netz = false
  await g.page.getByTestId('sensitive-withdraw').click()
  await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'withdrawn', { timeout: 30_000 })
  await zurAnmeldung(g)
  await anmelden(g, b)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  await g.page.getByRole('button', { name: 'Ja, löschen' }).click()
  await expect.poll(async () => ((await bestand(g))?.athletes ?? []).some((x) => x.profile.restingHr === 48)).toBe(false)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand('w1b', [a, b], g)
  expect.soft(nachweis(b)?.gilt, 'der Widerruf von A wurde für B eingetragen').toBe(true)
  // Ob A den Widerruf nachholen kann, hängt am Gerät; im Konto A darf ihn niemand anders bestätigt haben.
  expect.soft(nachweis(a)?.geraeumt ?? null, 'für A als geräumt vermerkt, ohne dass es geschah').toBeNull()
})

test('W1c wie W1, aber B entscheidet auf diesem Gerät selbst über die eigene Einwilligung: der offene Widerruf von A geht dabei nicht verloren', async ({ browser }) => {
  const { k: a, g } = await mitGesundheit(browser, 'w1e')
  const b = await konto('w1f')
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  g.netz = false
  await g.page.getByTestId('sensitive-withdraw').click()
  await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'withdrawn', { timeout: 30_000 })
  await zurAnmeldung(g)
  await anmelden(g, b)
  await einwilligen(g)
  const beiB = nachweis(b)
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand('w1c', [a, b], g, { beiB })
  expect.soft(beiB?.gilt, 'die Einwilligung von B kommt an').toBe(true)
  expect.soft(nachweis(a)?.gilt, 'der Widerruf von A ging verloren').toBe(false)
  expect.soft(gesundheit(a), 'nach dem Widerruf steht im Konto A nichts Gesundheitsnahes mehr').toEqual([])
})

test('W2 offene Einwilligung von A (ohne Netz), abgemeldet, B meldet sich an: für B wird nichts eingetragen', async ({ browser }) => {
  const [a, b] = [await konto('w2a'), await konto('w2b')]
  const g = await neu(browser, 'Gerät')
  await anmelden(g, a)
  await messen(g, 3000)
  await koerper(g, { ruhepuls: 48 })
  await abgleichen(g)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  g.netz = false
  await g.page.getByTestId('sensitive-ask').click()
  await g.page.getByTestId('sensitive-setting-age').check()
  await g.page.getByTestId('sensitive-grant').click()
  await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'granted', { timeout: 30_000 })
  await zurAnmeldung(g)
  expect(nachweis(a), 'Ausgangslage: der Dienst kennt die Einwilligung noch nicht').toBeNull()
  await anmelden(g, b)
  await nachgleichen(g)
  expect.soft(nachweis(b), 'für B steht eine Einwilligung, die B nie gegeben hat').toBeNull()
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand('w2', [a, b], g)
  // Verlieren darf das Gerät sie; dann wird neu gefragt. Erfinden darf es keine.
  expect.soft(gesundheit(a).length > 0 && !nachweis(a)?.gilt, 'gesundheitsnahe Angaben ohne Einwilligung im Konto A').toBe(false)
})

const STELLEN = {
  'beim Schreiben': (gezaehlt: { n: number }) => (m: string, p: string) => (['PATCH', 'POST'].includes(m) && (p.endsWith('/athlete_documents') || p.endsWith('/rpc/push_series')) ? ++gezaehlt.n === 1 : false),
  'beim Nachlesen': (gezaehlt: { n: number }) => (m: string, p: string) => {
    if (m === 'PATCH' && p.endsWith('/athlete_documents')) gezaehlt.n++
    return m === 'GET' && p.endsWith('/athlete_series') && gezaehlt.n > 0
  },
}
for (const [wo, trifft] of Object.entries(STELLEN))
  for (const wechsel of ['Abmelden', 'zweites Konto', 'Gerät leeren'] as const)
    test(`W3 Widerruf, dann ${wechsel}, während geräumt wird (${wo})`, async ({ browser }) => {
      const nr = `w3-${wo.split(' ')[1].toLowerCase()}-${{ Abmelden: 'ab', 'zweites Konto': 'konto', 'Gerät leeren': 'leer' }[wechsel]}`
      const { k: a, g } = await mitGesundheit(browser, nr)
      const b = await konto(`${nr}-b`)
      if (wechsel === 'zweites Konto') {
        // B hat eingewilligt und eigene Angaben im Konto: ein Räumlauf von A darf sie nicht treffen.
        await einwilligungVon(b)
        const h = await neu(browser, 'Handy')
        await anmelden(h, b)
        await messen(h, 3500)
        await koerper(h, { ruhepuls: 61 })
        await abgleichen(h)
        expect(gesundheit(b), 'Ausgangslage im Konto B').toEqual(['Ruhepuls 61'])
        await h.context.close()
      }
      await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
      g.netz = true
      await laufZuEnde(g.page)
      const hier = trifft({ n: 0 })
      const halt = await haltestelle(g, (req, url) => hier(req.method(), url.pathname))
      await g.page.getByTestId('sensitive-withdraw').click()
      await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'withdrawn', { timeout: 30_000 })
      await halt.erreicht
      if (wechsel === 'Gerät leeren') {
        await g.page.getByTestId('sign-out-wipe').click()
        await g.page.getByTestId('sign-out-wipe-confirm').click()
        await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 40_000 })
      } else await zurAnmeldung(g)
      halt.frei()
      const zwischen = { gesundheit: gesundheit(a), nachweis: nachweis(a) }
      if (zwischen.nachweis?.geraeumt) expect.soft(zwischen.gesundheit, 'als geräumt vermerkt, obwohl noch etwas dort steht').toEqual([])
      if (wechsel === 'zweites Konto') {
        await anmelden(g, b)
        await nachgleichen(g)
        expect.soft(gesundheit(b), 'die Angaben von B sind unverändert').toEqual(['Ruhepuls 61'])
        expect.soft(nachweis(b)?.gilt, 'die Einwilligung von B gilt weiter').toBe(true)
        await abmelden(g)
      }
      await anmelden(g, a)
      // Ein geleertes Gerät gleicht erst nach der Ersteinrichtung ab; bis dahin bleibt der Rest im Konto.
      if (wechsel === 'Gerät leeren') await eingerichtet(g)
      await nachgleichen(g)
      await nachgleichen(g)
      await stand(nr, [a, b], g, { zwischen, status: await g.page.getByTestId('sync-status').getAttribute('data-state', { timeout: 5_000 }).catch(() => null) })
      expect.soft(nachweis(a)?.gilt, 'der Widerruf steht').toBe(false)
      expect.soft(gesundheit(a), 'nach dem Widerruf steht im Konto A nichts Gesundheitsnahes mehr').toEqual([])
      if (wechsel !== 'Gerät leeren') expect.soft((await aktiver(g)).profile.restingHr, 'das Gerät behält die Angaben').toBe(48)
    })

test('W4 während «geräumt» vermerkt wird, kommt anderswo eine neue Einwilligung, neue Angaben und ein neuer Widerruf: auch der zweite wird geräumt', async ({ browser }) => {
  test.skip(!merktSich(), 'nur mit der Spalte cleared_withdrawal')
  const { k, g } = await mitGesundheit(browser, 'w4')
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  g.netz = true
  await laufZuEnde(g.page)
  const halt = await haltestelle(g, (req, url) => req.method() === 'PATCH' && url.pathname.endsWith('/sensitive_consents') && (req.postData() ?? '').includes('cleared_withdrawal'))
  await g.page.getByTestId('sensitive-withdraw').click()
  await halt.erreicht
  expect(gesundheit(k), 'Ausgangslage: der erste Widerruf ist geräumt').toEqual([])
  const zeile = (body: object) => anfrage(k.token, 'PATCH', `/rest/v1/sensitive_consents?user_id=eq.${k.id}`, body)
  expect((await zeile({ withdrawn_at: null, granted_at: new Date().toISOString() })).status).toBeLessThan(300)
  ausfuehren(`update public.athlete_documents set document = jsonb_set(document, '{profile,restingHr}', '57'), device_id = 'anderes-geraet' where owner_id = '${k.id}'`)
  expect((await zeile({ withdrawn_at: new Date(Date.now() + 1000).toISOString() })).status).toBeLessThan(300)
  expect(gesundheit(k), 'Ausgangslage: wieder etwas im Konto').toEqual(['Ruhepuls 57'])
  halt.frei()
  await ruhe(g, 3_000)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand('w4', [k], g)
  expect.soft(gesundheit(k), 'der zweite Widerruf ist nicht geräumt').toEqual([])
})

test('W5 Gerät leeren im zweiten Reiter, während im ersten Ungesendetes eines anderswo gelöschten Athleten gesichert wird: nichts bleibt zurück', async ({ browser }) => {
  const k = await konto('w5', 'coach')
  const g = await neu(browser, 'Gerät')
  // Der Augenblick zwischen «Inhalt gesichert» und «vermerkt» dauert hier vier Sekunden.
  await g.context.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'kydon.unsent.v1') setItem.call(localStorage, 'pruef.verweis', `${localStorage.getItem('pruef.verweis') ?? ''} ${Date.now()}:${v.length}`)
      return setItem.call(this, k, v)
    }
    IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
      if (typeof key === 'string' && key.startsWith('unsent:') && localStorage.getItem('pruef.langsam')) {
        const tx = this.transaction
        localStorage.setItem('pruef.sichert', key)
        const melden = (h: ((e: Event) => unknown) | null) => (e: Event) => void setTimeout(() => h?.call(tx, e), 4000)
        const req = put.call(this, value, key)
        queueMicrotask(() => {
          if (tx.oncomplete) tx.oncomplete = melden(tx.oncomplete as (e: Event) => unknown)
        })
        const erfolg = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'onsuccess')!
        Object.defineProperty(req, 'onsuccess', { set: (h) => erfolg.set!.call(req, melden(h)), get: () => erfolg.get!.call(req) })
        return req
      }
      return put.call(this, value, key)
    }
  })
  await anmelden(g, k)
  g.netz = false
  await bestandSetzen(g, { name: 'Vera Vorgaengerin', notes: 'VERTRAULICH-Pflaume' })
  await messen(g, 3000)
  // Ohne Einwilligung bleibt der Schlaf auf dem Gerät: er steht nur hier und muss gesichert werden, wenn der Athlet geht.
  await befinden(g, { schlaf: 6.5 })
  await abgleichen(g)
  const id = (await bestand(g)).activeAthleteId
  // Ein anderes Gerät löscht den Athleten.
  expect((await anfrage(k.token, 'PATCH', `/rest/v1/athlete_documents?owner_id=eq.${k.id}&athlete_id=eq.${id}`, { deleted_at: new Date().toISOString(), device_id: 'anderes-geraet' })).status).toBeLessThan(300)
  const zweiter = await g.context.newPage()
  // Der zweite Reiter gleicht nicht selbst ab: sonst liefe das Sichern dort und stürbe mit dem Verlassen der Seite.
  await zweiter.route(`${API}/rest/**`, (route) => route.abort('internetdisconnected'))
  await zweiter.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(zweiter.getByTestId('sign-out-wipe')).toBeVisible({ timeout: 20_000 })
  await zweiter.getByTestId('sign-out-wipe').click()
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.evaluate(() => localStorage.setItem('pruef.langsam', '1'))
  g.netz = true
  await g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect.poll(() => zweiter.evaluate(() => localStorage.getItem('pruef.sichert')), { timeout: 40_000, intervals: [50], message: 'Ausgangslage: es wird gesichert' }).not.toBeNull()
  await g.page.evaluate(() => { (window as unknown as { lebt: boolean }).lebt = true })
  await zweiter.getByTestId('sign-out-wipe-confirm').click()
  const geleert = Date.now()
  await expect(zweiter.locator('input[type=password]')).toBeVisible({ timeout: 40_000 })
  await zweiter.waitForTimeout(7_000)
  await laufZuEnde(zweiter)
  const lebt = await g.page.evaluate(() => (window as unknown as { lebt?: boolean }).lebt === true)
  const alles = await speicher(zweiter)
  const reste = Object.fromEntries(['Vera Vorgaengerin', 'VERTRAULICH'].map((m) => [m, fundstellen(alles, m)]).filter(([, wo]) => wo.length > 0))
  const verweise = JSON.parse(alles['local:kydon.unsent.v1'] ?? '[]') as unknown[]
  const zeiten = { ersterReiterLief: lebt, sichert: alles['local:pruef.sichert'], geleert, verweis: alles['local:pruef.verweis'] ?? null }
  festhalten('w5', { zeiten, reste, verweise, schluessel: Object.keys(alles), datenbank: dbKurz(k.id) })
  expect.soft(reste, 'nach dem Leeren liegt der alte Bestand wieder auf dem Gerät').toEqual({})
  expect.soft(verweise, 'ein Verweis auf eine Sicherung blieb zurück').toEqual([])
})
