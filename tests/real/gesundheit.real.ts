import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, aktiver, anmelden, geraet, messen, uhrStellen, type Geraet } from './geraet'
import { bestandSetzen, fundstellen, haltestelle, speicher } from './handgriffe'
import { festhalten, konto, sql, type Konto } from './stack'

/**
 * Die verschlüsselte Gesundheitsschicht auf zwei Geräten: Was einzeln gelöscht oder
 * mit der Einwilligung widerrufen wird, muss auf dem Server weg sein und wegbleiben.
 * Bedient wird die Oberfläche, geprüft wird an `health_entries` und an den Geräten.
 *
 * Der Server kennt nur stumme Kennungen. Gezählt werden deshalb Zeilen ohne
 * Löschvermerk; eine davon sind immer die Einwilligungen selbst (`meta`).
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

const zeilen = (k: Konto) => sql<{ entry_id: string; weg: boolean; bytes: number }>(`select entry_id, deleted_at is not null as weg, octet_length(payload) as bytes from public.health_entries where owner_id = '${k.id}' order by updated_at`)
const lebende = (k: Konto) => zeilen(k).filter((z) => !z.weg).length
const befunde = async (g: Geraet) => (await aktiver(g)).health.labs.map((l) => l.value).sort((x, y) => x - y)
const laborErlaubt = async (g: Geraet) => (await aktiver(g)).health.consents.some((c) => c.category === 'lab' && c.withdrawnAt == null)

async function gesundheit(g: Geraet) {
  await g.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('health-key')).toBeVisible({ timeout: 20_000 })
}

async function befund(g: Geraet, wert: number, tag: string) {
  await gesundheit(g)
  const feld = g.page.getByTestId('lab-panel')
  await feld.getByRole('button', { name: 'Befund eintragen' }).click()
  await feld.getByLabel('Abnahmetag').fill(tag)
  await feld.getByLabel('Wert', { exact: true }).fill(String(wert))
  await feld.getByRole('button', { name: 'Speichern' }).click()
  await expect.poll(() => befunde(g)).toContain(wert)
}

/** Einen einzelnen Befund über den Papierkorb in seiner Zeile löschen. */
async function befundLoeschen(g: Geraet, wert: number) {
  await gesundheit(g)
  const feld = g.page.getByTestId('lab-panel')
  const zeile = feld.locator('li li').filter({ hasText: `${wert} ` })
  if (!(await zeile.first().isVisible())) await feld.locator('li button').first().click()
  await zeile.getByRole('button', { name: 'Löschen' }).click()
  await expect.poll(() => befunde(g)).not.toContain(wert)
}

async function laborWiderrufen(g: Geraet) {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Widerrufen' }).click()
  await g.page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => laborErlaubt(g)).toBe(false)
}

async function schluesselAnlegen(g: Geraet): Promise<string> {
  g.netz = true
  await gesundheit(g)
  await g.page.getByRole('button', { name: 'Phrase erzeugen' }).click()
  const phrase = (await g.page.getByTestId('health-phrase').innerText()).trim()
  await g.page.getByLabel('Ich habe die Phrase notiert und verwahrt.').check()
  await g.page.getByRole('button', { name: 'Schlüssel anlegen' }).click()
  await expect(g.page.getByTestId('health-key')).toContainText('Entsperrt', { timeout: 20_000 })
  g.netz = false
  return phrase
}

/** Den Abgleich der Schicht anstossen, wie es der Bildschirm anbietet; entsperrt vorher, wenn nötig. */
async function schichtAnstossen(g: Geraet, phrase: string) {
  g.netz = true
  await gesundheit(g)
  const feld = g.page.getByTestId('health-key')
  const knopf = feld.getByRole('button', { name: 'Jetzt abgleichen' })
  const eingabe = feld.getByLabel('Phrase')
  await expect(knopf.or(eingabe)).toBeVisible({ timeout: 20_000 })
  if (await eingabe.isVisible()) {
    await eingabe.fill(phrase)
    await feld.getByRole('button', { name: 'Entsperren' }).click()
  }
  await knopf.click()
}
async function schichtFertig(g: Geraet) {
  await expect(g.page.getByTestId('health-key').getByRole('status'), 'der Abgleich der Schicht ist durchgelaufen').toContainText('hochgeladen', { timeout: 30_000 })
  g.netz = false
}
async function schichtAbgleichen(g: Geraet, phrase: string) {
  await schichtAnstossen(g, phrase)
  await schichtFertig(g)
}
/** Was ein neues Gerät vom Server bekommt: das ist der Stand, den der Server wirklich trägt. */
async function neuesGeraet(browser: Parameters<typeof geraet>[0], k: Konto, phrase: string) {
  const g = await neu(browser, 'neues Gerät')
  await anmelden(g, k)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  return { befunde: await befunde(g), erlaubt: await laborErlaubt(g) }
}
/** Der Schreibvorgang der Schicht: davor hat das Gerät schon gelesen. */
const schreibt = (req: { method: () => string }, url: URL) => req.method() === 'POST' && url.pathname.endsWith('/health_entries')

/** Gerät 1 mit zwei Befunden (48 und 52), beide auf dem Server. */
async function einGeraet(browser: Parameters<typeof geraet>[0], nr: string) {
  const k = await konto(nr)
  const eins = await neu(browser, 'Gerät 1')
  await anmelden(eins, k)
  await bestandSetzen(eins, { profile: { birthDate: '1990-05-01' } })
  await messen(eins, 3000)
  await abgleichen(eins)
  await gesundheit(eins)
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await befund(eins, 48, '2026-03-02')
  await befund(eins, 52, '2026-06-02')
  const phrase = await schluesselAnlegen(eins)
  await schichtAbgleichen(eins, phrase)
  expect(lebende(k), 'Ausgangslage: Einwilligungen und zwei Befunde auf dem Server').toBe(3)
  return { k, eins, phrase }
}

/** Dazu Gerät 2 mit demselben Stand, danach ohne Netz. */
async function zweiGeraete(browser: Parameters<typeof geraet>[0], nr: string) {
  const { k, eins, phrase } = await einGeraet(browser, nr)
  const zwei = await neu(browser, 'Gerät 2')
  await anmelden(zwei, k)
  await abgleichen(zwei)
  await schichtAbgleichen(zwei, phrase)
  expect(await befunde(zwei), 'Ausgangslage: Gerät 2 hat beide').toEqual([48, 52])
  return { k, eins, zwei, phrase }
}

test('G1 einzelner Befund gelöscht: auf dem Server weg, und Gerät 2 bringt ihn nach Offline-Zeit nicht zurück', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g1')
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  const nachLoeschen = { server: lebende(k), zeilen: zeilen(k), eins: await befunde(eins) }
  // Gerät 2 war ohne Netz, trägt den Befund noch und legt selbst etwas an.
  await befund(zwei, 55, '2026-09-02')
  await schichtAbgleichen(zwei, phrase)
  await schichtAbgleichen(zwei, phrase)
  await schichtAbgleichen(eins, phrase)
  const nachZwei = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  // Ein neues Gerät sieht genau das, was der Server noch hat.
  const drei = await neu(browser, 'Gerät 3')
  await anmelden(drei, k)
  await abgleichen(drei)
  await schichtAbgleichen(drei, phrase)
  const neues = await befunde(drei)
  festhalten('g1', { nachLoeschen, nachZwei, neues, zeilen: zeilen(k) })
  expect.soft(nachLoeschen.server, 'nach dem Löschen stehen auf dem Server noch Einwilligungen und ein Befund').toBe(2)
  expect.soft(nachLoeschen.eins, 'Gerät 1 holt ihn sich nicht selbst zurück').toEqual([52])
  expect.soft(nachZwei, 'der gelöschte Befund bleibt überall weg, der neue ist überall da').toEqual({ server: 3, eins: [52, 55], zwei: [52, 55] })
  expect.soft(neues, 'ein neues Gerät bekommt den gelöschten Befund nicht').toEqual([52, 55])
})

test('G2 einzelner Befund gelöscht, dann beide Geräte ab- und wieder angemeldet: er kommt nicht zurück', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g2')
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  for (const g of [zwei, eins]) {
    await abmelden(g)
    await anmelden(g, k)
    await abgleichen(g)
    await schichtAbgleichen(g, phrase)
  }
  await schichtAbgleichen(zwei, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  festhalten('g2', { ende, zeilen: zeilen(k) })
  expect(ende).toEqual({ server: 2, eins: [52], zwei: [52] })
})

test('G3 Gerät 1 löscht einen Befund, Gerät 2 widerruft gleichzeitig die Einwilligung: alle Befunde weg, der Widerruf gilt', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g3')
  await befundLoeschen(eins, 48)
  await laborWiderrufen(zwei)
  expect(await befunde(zwei), 'der Widerruf löscht auf dem Gerät').toEqual([])
  await Promise.all([schichtAbgleichen(eins, phrase), schichtAbgleichen(zwei, phrase)])
  const gleich = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  for (const g of [eins, zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  festhalten('g3', { gleich, ende, zeilen: zeilen(k), resteEins: fundstellen(await speicher(eins.page), '"value":52') })
  expect(ende, 'nur die Einwilligungen stehen noch, und sie sind widerrufen').toEqual({ server: 1, eins: [], zwei: [], erlaubt: [false, false] })
})

test('G4 ein einziges Gerät: der gelöschte Befund und sein Inhalt sind auf dem Server weg', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g4')
  const inhalte = () => sql<{ payload: string }>(`select payload from public.health_entries where owner_id = '${k.id}'`).map((z) => z.payload)
  const vorher = inhalte()
  await befundLoeschen(eins, 48)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const nachher = inhalte()
  const ende = { server: lebende(k), eins: await befunde(eins) }
  festhalten('g4', { ende, zeilen: zeilen(k) })
  expect.soft(ende, 'Einwilligungen und ein Befund').toEqual({ server: 2, eins: [52] })
  // Drei verschlüsselte Inhalte vorher; einer gehörte dem gelöschten Befund. Ein Löschvermerk darf ihn nicht weitertragen.
  // Die Einwilligungen werden bei jeder Änderung neu geschrieben: höchstens der Befund 52 ist unverändert.
  expect.soft(vorher.filter((p) => nachher.includes(p)).length, 'das alte Chiffrat des gelöschten Befunds liegt noch auf dem Server').toBeLessThanOrEqual(1)
})

test('G5 Gerät 2 steht zwischen Lesen und Schreiben, während Gerät 1 widerruft: der Widerruf gilt überall', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g5')
  await befund(zwei, 55, '2026-09-02')
  const halt = await haltestelle(zwei, schreibt)
  await schichtAnstossen(zwei, phrase)
  await halt.erreicht
  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  halt.frei()
  await schichtFertig(zwei)
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei), erlaubt: [await laborErlaubt(eins), await laborErlaubt(zwei)] }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g5', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'der Widerruf gilt auf beiden Geräten, kein Befund bleibt').toEqual({ server: 1, eins: [], zwei: [], erlaubt: [false, false] })
  expect.soft(neues, 'auf dem Server steht «widerrufen»').toEqual({ befunde: [], erlaubt: false })
})

test('G5b Gerät 2 steht zwischen Lesen und Schreiben, während Gerät 1 einen Befund sendet: Gerät 2 liest ihn später nach', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g5b')
  await befund(zwei, 55, '2026-09-02')
  await befund(eins, 60, '2026-10-02')
  const halt = await haltestelle(zwei, schreibt)
  await schichtAnstossen(zwei, phrase)
  await halt.erreicht
  await schichtAbgleichen(eins, phrase)
  halt.frei()
  await schichtFertig(zwei)
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  festhalten('g5b', { ende, zeilen: zeilen(k) })
  expect(ende).toEqual({ server: 5, eins: [48, 52, 55, 60], zwei: [48, 52, 55, 60] })
})

test('G6 Widerruf und neue Einwilligung vor dem nächsten Abgleich: die alten Befunde sind weg und bleiben weg', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g6')
  await laborWiderrufen(eins)
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(eins)).toBe(true)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g6', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'nur die Einwilligungen').toEqual({ server: 1, eins: [] })
  expect.soft(neues, 'ein neues Gerät bekommt keinen alten Befund').toEqual({ befunde: [], erlaubt: true })
})

test('G6b wie G6 mit einem zweiten Gerät, das die alten Befunde noch trägt: es bringt sie nicht zurück', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'g6b')
  await laborWiderrufen(eins)
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(eins)).toBe(true)
  await befund(eins, 61, '2026-11-02')
  await schichtAbgleichen(eins, phrase)
  for (const g of [zwei, eins, zwei]) await schichtAbgleichen(g, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), zwei: await befunde(zwei) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g6b', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'Einwilligungen und nur der nach der neuen Einwilligung eingetragene Befund').toEqual({ server: 2, eins: [61], zwei: [61] })
  expect.soft(neues, 'ein neues Gerät bekommt keinen alten Befund').toEqual({ befunde: [61], erlaubt: true })
})

test('G7 die Geräteuhr geht eine Stunde nach: der Widerruf kommt trotzdem auf dem Server an', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g7')
  await uhrStellen(eins, -3_600_000)
  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const ende = { server: lebende(k), erlaubt: await laborErlaubt(eins) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g7', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'nur die Einwilligungen, widerrufen').toEqual({ server: 1, erlaubt: false })
  expect.soft(neues, 'auf dem Server steht «widerrufen»').toEqual({ befunde: [], erlaubt: false })
})

test('G8 Widerruf auf demselben Gerät, während dessen Abgleich schreibt: er kommt mit dem nächsten Abgleich an', async ({ browser }) => {
  const { k, eins, phrase } = await einGeraet(browser, 'g8')
  await befund(eins, 55, '2026-09-02')
  const halt = await haltestelle(eins, schreibt)
  await schichtAnstossen(eins, phrase)
  await halt.erreicht
  // Derselbe Bildschirm, ohne ihn zu verlassen: der Lauf ist unterwegs.
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Widerrufen' }).click()
  await eins.page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => laborErlaubt(eins)).toBe(false)
  halt.frei()
  await schichtFertig(eins)
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(eins, phrase)
  const ende = { server: lebende(k), eins: await befunde(eins), erlaubt: await laborErlaubt(eins) }
  const neues = await neuesGeraet(browser, k, phrase)
  festhalten('g8', { ende, neues, zeilen: zeilen(k) })
  expect.soft(ende, 'nur die Einwilligungen, widerrufen').toEqual({ server: 1, eins: [], erlaubt: false })
  expect.soft(neues, 'auf dem Server steht «widerrufen»').toEqual({ befunde: [], erlaubt: false })
})
