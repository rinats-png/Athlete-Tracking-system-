import { expect, test } from '@playwright/test'
import { abgleichen, anmelden, ruhe, type Geraet } from './geraet'
import { befundLoeschen, befunde, einGeraet, frist, gesundheit, neu, offen, schichtAbgleichen, serverLabor, zweiGeraete } from './schicht'
import { APP, ausfuehren, festhalten, sql, type Konto } from './stack'

/**
 * Die zweite Rückfrage der Gesundheitsschicht an der echten Datenbank.
 *
 * «Endgültig löschen» trifft eine Zeile nur, wenn `updated_at` noch genau so
 * dasteht, wie das Gerät es gelesen hat. Die Datenbank führt Mikrosekunden: ginge
 * der Zeitpunkt irgendwo durch ein `Date`, träfe die Antwort keine Zeile.
 *
 * E1 und E2 brauchen die alte App (REAL_FASSUNGEN=1, REAL_ALT_BAUM, Weiche), E3 läuft
 * ohne sie. Neue App: ab `cloud/p0-nachtrag` d624be7e («Inhalt zeigen», `health-lost`).
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const alt = process.env.REAL_FASSUNGEN === '1' && Boolean(process.env.REAL_ALT_BAUM)

interface Zeile { entry_id: string; um: string; weg: boolean; bytes: number }
const server = (k: Konto) => sql<Zeile>(`select entry_id, to_char(updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US') as um, deleted_at is not null as weg, octet_length(payload) as bytes from public.health_entries where owner_id = '${k.id}' order by entry_id`)
/** Woran sich die Antwort hält: die Zeitpunkte, die das Gerät zu zurückgehaltenen Zeilen führt. */
const gemerkt = (g: Geraet) => g.page.evaluate(() => (localStorage.getItem('kydon.health.sync.v1') ?? '').match(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d+/g) ?? [])
async function frage(g: Geraet, feld: 'health-missing' | 'health-lost') {
  g.netz = true
  await gesundheit(g)
  await expect(g.page.getByTestId(feld)).toBeVisible({ timeout: 20_000 })
  return g.page.getByTestId(feld)
}
async function antwort(g: Geraet, feld: 'health-missing' | 'health-lost', knopf: string) {
  await g.page.getByTestId(knopf).click()
  await expect(g.page.getByTestId('health-key').getByRole('status')).toContainText('hochgeladen', { timeout: 30_000 })
  await expect(g.page.getByTestId(feld)).toHaveCount(0)
  await ruhe(g)
  g.netz = false
}
/** In der alten App gelöscht, aktualisiert, abgeglichen: die Frage steht. */
async function geloeschtDannAktualisiert(browser: Parameters<typeof einGeraet>[0], nr: string) {
  const { k, eins, phrase } = await einGeraet(browser, nr)
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  await eins.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  await eins.page.goto('/', { waitUntil: 'domcontentloaded' })
  await eins.page.waitForTimeout(1_000)
  await abgleichen(eins)
  await schichtAbgleichen(eins, phrase)
  return { k, eins, phrase }
}

test('E1 «Endgültig löschen» trifft die Zeile mit Mikrosekunden im Zeitpunkt: sie ist wirklich gelöscht', async ({ browser }) => {
  test.skip(!alt, 'REAL_FASSUNGEN=1 und REAL_ALT_BAUM fehlen')
  const { k, eins, phrase } = await geloeschtDannAktualisiert(browser, 'e1')
  const vorher = { server: server(k), labor: await serverLabor(k, phrase) }
  const feld = await frage(eins, 'health-missing')
  await feld.getByText('Einzeln ansehen und auswählen').click()
  await feld.getByRole('button', { name: 'Inhalt zeigen' }).click()
  await expect(eins.page.getByTestId('health-missing')).toContainText('48,00')
  const merk = await gemerkt(eins)
  await antwort(eins, 'health-missing', 'health-missing-drop')
  const danach = { server: server(k), labor: await serverLabor(k, phrase) }
  festhalten('e1', { vorher, merk, danach })
  expect(vorher.labor.lebend, 'Ausgangslage').toEqual([48, 52])
  expect(vorher.server.some((z) => !z.um.endsWith('000')), 'Ausgangslage: die Datenbank führt Mikrosekunden').toBe(true)
  const weg = danach.server.filter((z) => z.weg)
  expect(weg).toHaveLength(1)
  const war = vorher.server.find((z) => z.entry_id === weg[0].entry_id)!
  expect(merk.some((m) => m.padEnd(26, '0') === war.um), 'gemerkt ist der ungekürzte Zeitpunkt').toBe(true)
  expect(danach.labor).toEqual({ lebend: [52], vermerkt: [] })
  expect(await befunde(eins)).toEqual([52])
})

test('E2 die Zeile hat sich seit der Anzeige um Mikrosekunden bewegt: sie bleibt und wird ohne Kreuz noch einmal erfragt', async ({ browser }) => {
  test.skip(!alt, 'REAL_FASSUNGEN=1 und REAL_ALT_BAUM fehlen')
  const { k, eins, phrase } = await geloeschtDannAktualisiert(browser, 'e2')
  await frage(eins, 'health-missing')
  const vorher = server(k)
  // Der Auslöser der Tabelle setzte die Zeit auf jetzt; für diese eine Änderung ruht er, damit nur Mikrosekunden dazukommen.
  ausfuehren(`begin; alter table public.health_entries disable trigger user; update public.health_entries set updated_at = updated_at + interval '7 microseconds' where owner_id = '${k.id}'; alter table public.health_entries enable trigger user; commit`)
  await eins.page.getByTestId('health-missing-drop').click()
  await expect(eins.page.getByTestId('health-key').getByRole('status')).toContainText('hochgeladen', { timeout: 30_000 })
  await ruhe(eins)
  const danach = { server: server(k), labor: await serverLabor(k, phrase) }
  festhalten('e2', { vorher, danach })
  expect(danach.labor.lebend).toEqual([48, 52])
  await expect(eins.page.getByTestId('health-missing')).toBeVisible()
  await expect(eins.page.getByTestId('health-missing').getByRole('checkbox')).not.toBeChecked()
})

for (const behalten of [true, false])
  test(`E3 der Server hat den Löschvermerk nach 90 Tagen geräumt, Gerät 2 war so lange weg: es fragt, dann «${behalten ? 'Behalten' : 'Endgültig löschen'}»`, async ({ browser }) => {
    test.skip(alt, 'läuft mit der neuen App allein')
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'e3')
    const drei = await neu(browser, 'Gerät 3')
    await anmelden(drei, k)
    await abgleichen(drei)
    await schichtAbgleichen(drei, phrase)
    await befundLoeschen(eins, 48)
    await schichtAbgleichen(eins, phrase)
    frist(k)
    await schichtAbgleichen(zwei, phrase)
    const gehalten = { zwei: await befunde(zwei), server: (await serverLabor(k, phrase)).lebend, vermerke: server(k).filter((z) => z.weg).length }
    const feld = await frage(zwei, 'health-lost')
    await expect(feld).toContainText('1 Eintrag liegt auf diesem Gerät, im Konto aber nicht mehr.')
    await expect(feld).toContainText('48,00')
    await expect(feld.getByRole('checkbox')).not.toBeChecked()
    if (!behalten) await feld.getByRole('checkbox').check()
    await antwort(zwei, 'health-lost', behalten ? 'health-lost-keep' : 'health-lost-drop')
    const geantwortet = { zwei: await befunde(zwei), server: await serverLabor(k, phrase), vermerke: server(k).filter((z) => z.weg).length }
    for (const g of [drei, eins]) await schichtAbgleichen(g, phrase)
    await gesundheit(drei)
    const danach = { drei: await befunde(drei), eins: await befunde(eins), dreiGefragt: await drei.page.getByTestId('health-lost').count(), server: (await serverLabor(k, phrase)).lebend }
    festhalten(`e3-${behalten ? 'behalten' : 'weg'}`, { gehalten, geantwortet, danach })
    expect(gehalten, 'nicht wieder angelegt').toEqual({ zwei: [48, 52], server: [52], vermerke: 0 })
    const soll = behalten ? [48, 52] : [52]
    expect(geantwortet).toEqual({ zwei: soll, server: { lebend: soll, vermerkt: [] }, vermerke: behalten ? 0 : 1 })
    expect(danach).toEqual({ drei: soll, eins: soll, dreiGefragt: 0, server: soll })
  })
