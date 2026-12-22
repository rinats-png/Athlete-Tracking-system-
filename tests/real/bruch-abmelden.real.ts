import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, aktiver, anmelden, bestand, geraet, geraetKurz, konflikte, loeschen, messen, ruhe, syncStand, type Geraet } from './geraet'
import { anstossen, bestandSetzen, datenweg, dbText, dbWerte, eingerichtet, fundstellen, haltestelle, laufZuEnde, nachgleichen, speicher } from './handgriffe'
import { anfrage, dbKurz, festhalten, konto, sql, type Konto } from './stack'

/**
 * Bruchversuche gegen die Bindung des Bestands an sein Konto: abmelden mitten im
 * Senden, ohne Netz, zweites Konto, Neustart gleich nach dem Abgleich, zwei
 * Reiter. Geprüft wird an der Datenbank und am Gerät.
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
const stand = async (nr: string, k: Konto[], g: Geraet, dazu: object = {}) =>
  festhalten(nr, { datenbank: Object.fromEntries(k.map((x) => [x.email.split('.')[0], dbKurz(x.id)])), geraet: await geraetKurz(g), sync: await syncStand(g), ...dazu })

const MARKE = 'Alma Aprikose'

/** Ein Gerät von A mit gesendeter Messung 3000. */
async function vonA(browser: Parameters<typeof geraet>[0], nr: string) {
  const [a, b] = [await konto(`${nr}a`), await konto(`${nr}b`)]
  const g = await neu(browser, 'Gerät')
  await anmelden(g, a)
  await bestandSetzen(g, { name: MARKE })
  const id = await messen(g, 3000)
  await abgleichen(g)
  expect(dbWerte(a.id), 'Ausgangslage im Konto A').toEqual([3000])
  return { a, b, g, id }
}

/** Nichts von A bei B: weder Werte noch der Name. */
const reinB = (b: Konto) => [...dbWerte(b.id).filter((v) => v < 3200), ...(dbText(b.id).includes(MARKE) ? [MARKE] : [])]

for (const angekommen of [false, true])
  test(`B1 Abmelden, während das Dokument unterwegs ist (${angekommen ? 'angekommen, Antwort verloren' : 'nicht angekommen'}): nichts verloren, nichts doppelt`, async ({ browser }) => {
    const { a, b, g } = await vonA(browser, angekommen ? 'b1n' : 'b1v')
    await messen(g, 3100)
    const halt = await haltestelle(g, (req, url) => ['PATCH', 'POST'].includes(req.method()) && url.pathname.endsWith('/athlete_documents'))
    if (angekommen) g.stoerungen.push({ trifft: (m, p) => m === 'PATCH' && p.endsWith('/athlete_documents'), art: 'nach' })
    await anstossen(g)
    await halt.erreicht
    if (angekommen) halt.frei()
    await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 30_000 })
    halt.frei()
    await anmelden(g, b)
    await nachgleichen(g)
    expect.soft(reinB(b), 'im Konto B steht etwas von A').toEqual([])
    await abmelden(g)
    await anmelden(g, a)
    await nachgleichen(g)
    await nachgleichen(g)
    await stand(`b1-${angekommen}`, [a, b], g)
    expect.soft(dbWerte(a.id), 'im Konto A genau beide Messungen').toEqual([3000, 3100])
    expect.soft((await aktiver(g)).results.map((r) => r.score).sort(), 'auf dem Gerät genau beide').toEqual([3000, 3100])
    expect.soft(await konflikte(g), 'keine Rückfrage zum eigenen Schreibvorgang').toEqual([])
  })

test('B2 Abmelden ohne Netz mit ungesendeter Messung und Löschung, dazwischen ein zweites Konto: beides kommt bei A an, nichts bei B', async ({ browser }) => {
  const { a, b, g, id } = await vonA(browser, 'b2')
  g.netz = false
  await messen(g, 3100)
  await loeschen(g, id)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]'), 'Abmelden gelingt ohne Netz').toBeVisible({ timeout: 40_000 })
  expect(dbWerte(a.id), 'noch nichts gesendet').toEqual([3000])
  await anmelden(g, b)
  await nachgleichen(g)
  expect.soft(reinB(b), 'im Konto B steht etwas von A').toEqual([])
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand('b2', [a, b], g)
  expect.soft(dbWerte(a.id), 'im Konto A nur die neue Messung').toEqual([3100])
  expect.soft((await aktiver(g)).results.map((r) => r.score), 'auf dem Gerät nur die neue').toEqual([3100])
})

test('B3 zweites Konto misst auf dem Gerät von A: die Messung landet nicht still bei A und geht nicht verloren', async ({ browser }) => {
  const { a, b, g } = await vonA(browser, 'b3')
  await abmelden(g)
  await anmelden(g, b)
  await nachgleichen(g)
  const hinweis = (await geraetKurz(g)).hinweis
  // Weist die App das Speichern ab, bleibt sie auf dem Messbildschirm und sagt, wo die Eingabe liegt.
  await g.page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('foreign-store'), 'der Hinweis steht schon vor der Messung').toBeVisible()
  await g.page.getByLabel(/^Distanz/).fill('3300')
  await g.page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  const abgewiesen = g.page.getByTestId('foreign-refused')
  await expect(abgewiesen, 'die App sagt, dass nicht gespeichert wurde').toBeVisible()
  const gesichert = await abgewiesen.getAttribute('data-kept')
  await nachgleichen(g)
  expect.soft(reinB(b), 'im Konto B steht etwas von A').toEqual([])
  const beiB = dbWerte(b.id)
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  await nachgleichen(g)
  const alles = await speicher(g.page)
  await stand('b3', [a, b], g, { gesichert, hinweis, beiB, wo: fundstellen(alles, '3300') })
  expect.soft(dbWerte(a.id), 'die Messung von B steht im Konto A').toEqual([3000])
  expect.soft(gesichert, 'die Eingabe ist gesichert').toBe('yes')
  expect.soft(dbWerte(b.id).includes(3300) || fundstellen(alles, '3300').length > 0, 'die Messung von B ist verloren').toBe(true)
})

for (const [nr, warten] of [['sofort', 0], ['300 ms', 300], ['1200 ms', 1200]] as const)
  test(`B4 Neustart ${nr} nach dem ersten Abgleich, Gerätespeicher geräumt, anderes Konto: nichts von A bei B`, async ({ browser }) => {
    const [a, b] = [await konto(`b4a${warten}`), await konto(`b4b${warten}`)]
    const g = await neu(browser, 'Gerät')
    // Gemessen, bevor überhaupt jemand angemeldet war: die Zweitschrift kennt keinen Besitzer.
    await bestandSetzen(g, { name: MARKE })
    await anmelden(g, a)
    await messen(g, 3000)
    g.netz = true
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect.poll(() => dbWerte(a.id), { timeout: 40_000, intervals: [50] }).toEqual([3000])
    await expect.poll(async () => (await syncStand(g)).lastSyncedAt, { timeout: 40_000, intervals: [50] }).not.toBeNull()
    if (warten) await g.page.waitForTimeout(warten)
    // Neustart: die Seite ist weg, bevor ein Zeitgeber noch etwas nachführt.
    await g.page.goto('/icon-192.png')
    await g.page.evaluate(() => {
      localStorage.clear()
      for (const [k, v] of [['kydon.locale', 'de'], ['kydon.intro', 'off'], ['kydon.whatsnew.seen', '9999-12-31'], ['kydon.mode', 'own'], ['kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' })]]) localStorage.setItem(k, v)
    })
    await anmelden(g, b)
    await nachgleichen(g)
    await nachgleichen(g)
    await stand(`b4-${warten}`, [a, b], g)
    expect.soft(reinB(b), 'im Konto B steht Bestand von A').toEqual([])
    expect.soft(dbWerte(a.id), 'Konto A unverändert').toEqual([3000])
  })

test('B5 zwei Reiter: im zweiten wechselt das Konto, während im ersten ein Abgleich hängt und danach weiter gemessen wird', async ({ browser }) => {
  const { a, b, g } = await vonA(browser, 'b5')
  await messen(g, 3100)
  const halt = await haltestelle(g, (req, url) => ['PATCH', 'POST'].includes(req.method()) && url.pathname.endsWith('/athlete_documents'))
  await anstossen(g)
  await halt.erreicht
  const erster = g.page
  const zweiter = await g.context.newPage()
  await zweiter.goto('/profil', { waitUntil: 'domcontentloaded' })
  await zweiter.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(zweiter.locator('input[type=password]')).toBeVisible({ timeout: 30_000 })
  g.page = zweiter
  await anmelden(g, b)
  halt.frei()
  await laufZuEnde(zweiter)
  await ruhe(g, 3_000)
  // Der erste Reiter steht noch da wie zuvor: seine Anzeige gehört A, angemeldet ist B.
  await erster.bringToFront()
  await erster.evaluate(() => window.dispatchEvent(new Event('focus')))
  await ruhe(g, 3_000)
  await laufZuEnde(erster)
  await nachgleichen(g)
  expect.soft(reinB(b), 'im Konto B steht etwas von A').toEqual([])
  const zwischen = dbWerte(a.id)
  expect.soft([[3000], [3000, 3100]], 'Konto A trägt nur Eigenes').toContainEqual(zwischen)
  await erster.close()
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand('b5', [a, b], g, { zwischen })
  expect.soft(dbWerte(a.id), 'am Ende genau beide Messungen bei A').toEqual([3000, 3100])
  expect.soft((await aktiver(g)).results.map((r) => r.score).sort(), 'auf dem Gerät genau beide').toEqual([3000, 3100])
})

test('B6 Zweitschrift ohne Besitzer, Speicher geräumt, App zuerst ohne Anmeldung geöffnet und neu gestartet, dann anderes Konto', async ({ browser }) => {
  const { a, b, g } = await vonA(browser, 'b6')
  g.netz = false
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, nein) => {
      const o = indexedDB.open('kydon')
      o.onsuccess = () => ok(o.result)
      o.onerror = () => nein(o.error)
    })
    const store = () => db.transaction('snapshots', 'readwrite').objectStore('snapshots')
    const record = await new Promise<Record<string, unknown>>((ok) => {
      const r = store().get('current')
      r.onsuccess = () => ok(r.result as Record<string, unknown>)
    })
    delete record.ownership
    await new Promise<void>((ok) => {
      const r = store().put(record, 'current')
      r.onsuccess = () => ok()
    })
    db.close()
    localStorage.clear()
    for (const [k, v] of [['kydon.locale', 'de'], ['kydon.intro', 'off'], ['kydon.whatsnew.seen', '9999-12-31'], ['kydon.mode', 'own'], ['kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' })]]) localStorage.setItem(k, v)
  })
  // Zweimal ohne Anmeldung öffnen und dem Zurückholen Zeit lassen.
  for (let i = 0; i < 2; i++) {
    await g.page.goto('/', { waitUntil: 'domcontentloaded' })
    await g.page.waitForTimeout(3_000)
  }
  const vorAnmeldung = Object.keys(await speicher(g.page))
  await anmelden(g, b)
  await nachgleichen(g)
  await nachgleichen(g)
  const alles = await speicher(g.page)
  await stand('b6', [a, b], g, { vorAnmeldung, wo: fundstellen(alles, MARKE) })
  expect.soft(reinB(b), 'im Konto B steht Bestand von A').toEqual([])
  expect.soft(fundstellen(alles, MARKE).length, 'der Bestand ist weder da noch gesichert').toBeGreaterThan(0)
})

/** «Eigenen Bestand beginnen» über den Hinweis; danach folgt der Einstieg. */
async function eigenenBeginnen(g: Geraet) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('foreign-begin').click({ timeout: 20_000 })
  await expect(g.page.getByTestId('foreign-store')).toHaveCount(0, { timeout: 20_000 })
  // Den Einstieg abschliessen: ohne ihn läuft kein Abgleich.
  await g.page.waitForTimeout(1_000)
  await eingerichtet(g)
}

test('B7 «Eigenen Bestand beginnen»: B misst ins eigene Konto, das Ungesendete von A bleibt für A liegen und für B unsichtbar', async ({ browser }) => {
  const { a, b, g } = await vonA(browser, 'b7')
  g.netz = false
  await messen(g, 3100)
  const weg = await datenweg(g)
  weg.gesperrt = true
  await abmelden(g)
  await anmelden(g, b)
  weg.gesperrt = false
  await eigenenBeginnen(g)
  await messen(g, 3300)
  await nachgleichen(g)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const siehtB = await g.page.locator('body').innerText()
  const beiB = { werte: dbWerte(b.id), rein: reinB(b), zeigtA: siehtB.includes(MARKE), a: dbWerte(a.id) }
  await abmelden(g)
  await anmelden(g, a)
  await eigenenBeginnen(g)
  await nachgleichen(g)
  await nachgleichen(g)
  const alles = await speicher(g.page)
  const wo = { a3100: fundstellen(alles, '3100'), b3300: fundstellen(alles, '3300') }
  await stand('b7', [a, b], g, { beiB, wo })
  expect.soft(beiB, 'B arbeitet im eigenen Konto und sieht nichts von A').toEqual({ werte: [3300], rein: [], zeigtA: false, a: [3000] })
  expect.soft(dbWerte(a.id).filter((v) => v !== 3100), 'im Konto A steht nur, was von A ist').toEqual([3000])
  expect.soft(dbWerte(a.id).includes(3100) || wo.a3100.length > 0, 'die ungesendete Messung von A ist verloren').toBe(true)
  expect.soft(dbWerte(b.id), 'das Konto B ist unverändert').toEqual([3300])
})

test('B8 grosses Team (250 Athleten) mit Ungesendetem, dann zweites Konto auf dem Gerät und zurück: alle da, nichts beim anderen', async ({ browser }) => {
  test.setTimeout(600_000)
  const { a, b, g } = await vonA(browser, 'b8')
  const [erstes] = sql<{ schema_version: number; document: Record<string, unknown> }>(`select schema_version, document from public.athlete_documents where owner_id = '${a.id}' limit 1`)
  const viele = Array.from({ length: 249 }, (_, i) => ({ owner_id: a.id, athlete_id: randomUUID(), schema_version: erstes.schema_version, device_id: 'pruef', name: `Teamathlet ${i + 1}` }))
  expect((await anfrage(a.token, 'POST', '/rest/v1/athlete_documents', viele.map(({ name, ...z }) => ({ ...z, document: { ...erstes.document, id: z.athlete_id, name, isSelf: false, results: [], deletions: [] } })), { prefer: 'return=minimal' })).status).toBe(201)
  await abgleichen(g, { geduldMs: 120_000 })
  expect((await bestand(g)).athletes, 'Ausgangslage: das Gerät hat alle').toHaveLength(250)
  g.netz = false
  await messen(g, 3100)
  const weg = await datenweg(g)
  weg.gesperrt = true
  await abmelden(g)
  await anmelden(g, b)
  weg.gesperrt = false
  await nachgleichen(g)
  const amB = { dokumente: dbKurz(b.id).dokumente.length, rein: reinB(b) }
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  await nachgleichen(g)
  const lebt = () => sql<{ n: number }>(`select count(*)::int as n from public.athlete_documents where owner_id = '${a.id}' and deleted_at is null`)[0].n
  const ende = { geraet: (await bestand(g)).athletes.length, konto: lebt(), werte: dbWerte(a.id), hinweis: (await geraetKurz(g)).hinweis }
  festhalten('b8', { amB, ende })
  expect.soft(amB, 'im Konto B steht nichts von A').toEqual({ dokumente: 0, rein: [] })
  expect.soft(ende, 'alle Athleten und die ungesendete Messung sind bei A').toEqual({ geraet: 250, konto: 250, werte: [3000, 3100], hinweis: null })
})
