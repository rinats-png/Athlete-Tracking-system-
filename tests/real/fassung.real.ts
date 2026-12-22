import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, bestand, geraet, geraetKurz, messen, syncStand, type Geraet } from './geraet'
import { dbWerte, laufZuEnde, nachgleichen } from './handgriffe'
import { APP, dbKurz, festhalten, konto, sql } from './stack'

/**
 * Eine neue Bestandsfassung ist da, anderswo ist noch die alte App offen.
 * Beide Fassungen erscheinen dem Browser unter derselben Adresse, wie nach einer
 * Auslieferung: `REAL_APP_URL` zeigt dafür auf die Weiche (`weiche.mjs`).
 * Verlangt: die alte App wird abgewiesen, verliert nichts und reicht nach dem
 * Aktualisieren alles nach.
 */

test.skip(process.env.REAL_FASSUNGEN !== '1', 'REAL_FASSUNGEN=1 fehlt: es braucht die Weiche und einen zweiten Bau mit höherer Bestandsfassung')

const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

/** Ein Gerät, dessen App sich «ausliefern» lässt: ab dem nächsten Laden kommt die neue Fassung. */
async function neu(...args: Parameters<typeof geraet>) {
  const g = await geraet(...args)
  offen.push(g)
  const app = { neu: false }
  await g.context.route(`${APP}/**`, async (route) => {
    if (!app.neu) return route.fallback()
    return route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } })
  })
  return { g, app }
}
const fassungen = (owner: string) => sql<{ v: number }>(`select distinct schema_version as v from public.athlete_documents where owner_id = '${owner}' order by 1`).map((r) => r.v)
const fassungHier = async (g: Geraet) => (await bestand(g)).version

test('V1 ein Gerät ist aktualisiert, das zweite nicht: es wird abgewiesen, behält seine Messung und reicht sie nach dem Aktualisieren nach', async ({ browser }) => {
  const k = await konto('v1')
  const { g: a, app: appA } = await neu(browser, 'A')
  await anmelden(a, k)
  await messen(a, 3000)
  await abgleichen(a)
  const { g: b, app: appB } = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  const alt = fassungen(k.id)
  // B misst ohne Netz weiter, A bekommt die neue App und sendet.
  await messen(b, 3100)
  appA.neu = true
  await messen(a, 3200)
  await abgleichen(a)
  const nachA = { fassungen: fassungen(k.id), werte: dbWerte(k.id), hier: await fassungHier(a) }
  // B, alte App, mit Netz: abgewiesen, ohne etwas zu verlieren oder oben etwas zurückzustufen.
  await nachgleichen(b)
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const bAlt = { werte: (await aktiver(b)).results.map((r) => r.score).sort(), hier: await fassungHier(b), stand: await syncStand(b) }
  const oben = { werte: dbWerte(k.id), fassungen: fassungen(k.id) }
  await messen(b, 3300)
  await b.page.goto('/', { waitUntil: 'domcontentloaded' })
  b.netz = true
  const hinweis = await b.page.getByText('Aktualisiere die App', { exact: false }).first().waitFor({ timeout: 30_000 }).then(() => true, () => false)
  await laufZuEnde(b.page)
  // Jetzt aktualisiert auch B.
  appB.neu = true
  await nachgleichen(b)
  await nachgleichen(a)
  await nachgleichen(b)
  const am = async (g: Geraet) => (await aktiver(g)).results.map((r) => r.score).sort()
  festhalten('v1', { alt, nachA, bAlt, oben, hinweis, datenbank: dbKurz(k.id), a: await geraetKurz(a), b: await geraetKurz(b) })
  expect(nachA.fassungen[0], 'Ausgangslage: die neue App schreibt eine höhere Fassung').toBeGreaterThan(alt[0])
  expect.soft(bAlt.werte, 'die alte App behält die ungesendete Messung').toContain(3100)
  expect.soft(oben, 'die alte App ändert oben nichts').toEqual({ werte: nachA.werte, fassungen: nachA.fassungen })
  expect.soft(hinweis, 'die alte App sagt, dass sie aktualisiert werden muss').toBe(true)
  expect.soft(dbWerte(k.id), 'nach dem Aktualisieren ist alles oben, einmal').toEqual([3000, 3100, 3200, 3300])
  expect.soft(await am(a), 'auf A').toEqual([3000, 3100, 3200, 3300])
  expect.soft(await am(b), 'auf B').toEqual([3000, 3100, 3200, 3300])
})

test('V2 zwei Reiter eines Geräts, einer lädt die neue Fassung: der alte schreibt nichts Älteres darüber und nimmt keine Messung still entgegen', async ({ browser }) => {
  const k = await konto('v2')
  const { g, app } = await neu(browser, 'Gerät')
  await anmelden(g, k)
  await messen(g, 3000)
  await abgleichen(g)
  // Der alte Reiter steht schon auf dem Messbildschirm.
  await g.page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByLabel(/^Distanz/)).toBeVisible()
  app.neu = true
  const alterReiter = g.page
  g.page = await g.context.newPage()
  await messen(g, 3200)
  const vorher = await bestand(g)
  await alterReiter.getByLabel(/^Distanz/).fill('3300')
  await alterReiter.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await alterReiter.waitForTimeout(3_000)
  const sichtbar = await alterReiter.getByTestId('newer-version-notice').isVisible()
  const text = (await alterReiter.locator('main').innerText()).slice(0, 600)
  const nachher = await bestand(g)
  g.netz = true
  await nachgleichen(g)
  await alterReiter.reload({ waitUntil: 'domcontentloaded' })
  await nachgleichen(g)
  const werte = (await aktiver(g)).results.map((r) => r.score).sort()
  festhalten('v2', { vorher: vorher.version, nachher: nachher.version, sichtbar, text, werte, datenbank: dbKurz(k.id) })
  expect(vorher.version, 'Ausgangslage: der neue Reiter hat den Bestand angehoben').toBeGreaterThan(51)
  expect.soft(nachher.version, 'der alte Reiter stuft den Bestand nicht zurück').toBe(vorher.version)
  expect.soft(werte, 'die Messungen des neuen Reiters bleiben').toEqual(expect.arrayContaining([3000, 3200]))
  expect.soft(dbWerte(k.id), 'Gerät und Konto stimmen überein').toEqual(werte)
  if (!werte.includes(3300)) expect.soft(sichtbar, 'die Messung wurde nicht angenommen, und niemand sagt es').toBe(true)
})
