import { expect, test } from '@playwright/test'
import { decryptJson, deriveKey } from '../../src/lib/health/crypto'
import { abgleichen, anmelden, type Geraet } from './geraet'
import { bestandSetzen, haltestelle } from './handgriffe'
import { befund, befunde, gesundheit, laborErlaubt, laborWiderrufen, lebende, neu, neuesGeraet, offen, schichtAbgleichen, schichtAnstossen, schluesselAnlegen, schreibt, zeilen, zweiGeraete, einGeraet } from './schicht'
import { anfrage, API, ausfuehren, festhalten, konto, sql } from './stack'

/**
 * Die Funde W1, W2, W4 und W7 der Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md)
 * am echten Stack: neue Zusage nach einem Widerruf, neue Phrase mitten im
 * Abgleich, und die Abschrift beim Trainer nach dem Widerruf.
 */

test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const einwilligen = async (g: Geraet) => {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect.poll(() => laborErlaubt(g)).toBe(true)
}

/** Gerät 1 hat widerrufen und abgeglichen; Gerät 3 ist neu, willigt danach ein und trägt 61 ein, noch ohne Abgleich der Schicht. */
async function neueZusage(browser: Parameters<typeof neu>[0], nr: string) {
  const { k, eins, phrase } = await einGeraet(browser, nr)
  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  const drei = await neu(browser, 'Gerät 3')
  await anmelden(drei, k)
  await abgleichen(drei)
  drei.netz = false
  await einwilligen(drei)
  await befund(drei, 61, '2026-07-02')
  return { k, eins, drei, phrase }
}

test('W1 neue Zusage auf einem neuen Gerät, dann ändert Gerät 1 nur den Trainingsumsatz: Zusage und Befund bleiben', async ({ browser }) => {
  const { k, eins, drei, phrase } = await neueZusage(browser, 'w1')
  await gesundheit(eins)
  await eins.page.getByLabel('Geschätzter Trainingsumsatz je Tag').fill('500')
  await schichtAbgleichen(eins, phrase)
  await schichtAbgleichen(drei, phrase)
  const nach = { erlaubt: await laborErlaubt(drei), befunde: await befunde(drei) }
  await schichtAbgleichen(eins, phrase)
  const server = await neuesGeraet(browser, k, phrase)
  festhalten('w1', { nach, eins: await befunde(eins), server, zeilen: zeilen(k) })
  expect.soft(nach, 'auf dem Gerät der neuen Zusage').toEqual({ erlaubt: true, befunde: [61] })
  expect(server, 'was der Server trägt').toEqual({ erlaubt: true, befunde: [61] })
})

for (const n of [4, 5, 6, 7, 8]) {
  test(`W2 neue Zusage auf einem neuen Gerät, die Antwort auf Anfrage ${n} des Laufs geht verloren: Zusage und Befund bleiben`, async ({ browser }) => {
    const { k, drei, phrase } = await neueZusage(browser, `w2-${n}`)
    let i = 0
    let scharf = false
    let verloren = ''
    await drei.context.route(`${API}/rest/**`, async (route) => {
      const req = route.request()
      const pfad = new URL(req.url()).pathname
      if (!scharf || req.method() === 'OPTIONS' || !/\/(accounts|health_entries)$/.test(pfad) || (i += 1) !== n) return route.fallback()
      // Der Dienst hat die Anfrage ausgeführt, nur die Antwort kommt nicht an.
      verloren = `${req.method()} ${pfad}`
      await route.fetch()
      return route.abort('connectionreset')
    })
    // Entsperren zählt nicht mit: erst der Lauf selbst.
    drei.netz = true
    await gesundheit(drei)
    const feld = drei.page.getByTestId('health-key')
    await feld.getByLabel('Phrase').fill(phrase)
    await feld.getByRole('button', { name: 'Entsperren' }).click()
    const knopf = feld.getByRole('button', { name: 'Jetzt abgleichen' })
    await expect(knopf).toBeEnabled({ timeout: 20_000 })
    scharf = true
    await knopf.click()
    await expect(feld.getByRole('status').or(feld.getByRole('alert')).first()).toBeVisible({ timeout: 40_000 })
    scharf = false
    await schichtAbgleichen(drei, phrase)
    const nach = { erlaubt: await laborErlaubt(drei), befunde: await befunde(drei) }
    festhalten(`w2-${n}`, { verloren, anfragen: i, nach, zeilen: zeilen(k) })
    expect(nach, `verloren: ${verloren || 'nichts, der Lauf war kürzer'}`).toEqual({ erlaubt: true, befunde: [61] })
  })
}

test('W4 neue Phrase auf Gerät 1, während Gerät 2 abgleicht: mit dem alten Schlüssel kommt nichts mehr ins Konto', async ({ browser }) => {
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 'w4')
  const salz = sql<{ health_salt: string }>(`select health_salt from public.accounts where id = '${k.id}'`)[0].health_salt
  const alt = (await deriveKey(phrase, salz))!
  const mitAltem = async () => {
    let zahl = 0
    for (const z of sql<{ payload: string }>(`select payload from public.health_entries where owner_id = '${k.id}'`)) if (await decryptJson(alt, z.payload)) zahl += 1
    return zahl
  }
  const vorher = await mitAltem()
  expect(vorher, 'Ausgangslage: alles mit der alten Phrase lesbar').toBe(3)
  await befund(zwei, 55, '2026-07-02')
  const halt = await haltestelle(zwei, schreibt)
  await schichtAnstossen(zwei, phrase)
  await halt.erreicht
  eins.netz = true
  await gesundheit(eins)
  const feld = eins.page.getByTestId('health-key')
  await feld.getByRole('button', { name: 'Neue Phrase', exact: true }).click()
  await feld.getByRole('button', { name: 'Neue Phrase erzeugen' }).click()
  await expect.poll(() => sql<{ health_salt: string }>(`select health_salt from public.accounts where id = '${k.id}'`)[0].health_salt, { timeout: 20_000 }).not.toBe(salz)
  const dazwischen = lebende(k)
  halt.frei()
  await expect(zwei.page.getByTestId('health-key').getByRole('status').or(zwei.page.getByTestId('health-key').getByRole('alert')).or(zwei.page.getByTestId('health-key').getByLabel('Phrase')).first()).toBeVisible({ timeout: 40_000 })
  await zwei.page.waitForTimeout(3_000)
  const nachher = await mitAltem()
  festhalten('w4', { vorher, dazwischen, mitAltemSchluessel: nachher, zeilen: zeilen(k), zwei: await befunde(zwei) })
  expect.soft(await befunde(zwei), 'auf Gerät 2 geht dabei nichts verloren').toEqual([48, 52, 55])
  expect(nachher, 'Zeilen mit dem alten Schlüssel').toBe(0)
})

test('W7 Laborwerte sind für einen Trainer freigegeben und werden widerrufen: der Trainer kann sie nicht mehr lesen', async ({ browser }) => {
  const trainer = await konto('w7-tr', 'coach')
  const t = await neu(browser, 'Trainer')
  await anmelden(t, trainer)
  await bestandSetzen(t, { profile: { birthDate: '1985-05-01' } })
  await schluesselAnlegen(t)
  const beimTrainer = async () => {
    t.netz = true
    await t.page.goto('/freigaben', { waitUntil: 'domcontentloaded' })
    await expect(t.page.getByTestId('shared-empty').or(t.page.getByTestId('shared-lab'))).toBeVisible({ timeout: 20_000 })
    return (await t.page.getByTestId('shared-lab').count()) ? (await t.page.getByTestId('shared-lab').innerText()).includes('48') : false
  }
  expect(await beimTrainer(), 'Ausgangslage: nichts freigegeben').toBe(false)

  const { k, eins, phrase } = await einGeraet(browser, 'w7')
  const aid = sql<{ id: string }>(`select id from public.athletes where user_id = '${k.id}'`)[0].id
  // Die Einladung legt im Betrieb der Server an; anfragen und zustimmen laufen über die Konten.
  ausfuehren(`insert into public.athlete_invitations (athlete_id, coach_id, email, token_hash) values ('${aid}', '${trainer.id}', 'x@pruef.test', 'pruef-${aid}')`)
  expect((await anfrage(trainer.token, 'POST', '/rest/v1/coach_athlete_links', { coach_id: trainer.id, athlete_id: aid, status: 'pending', can_edit: false })).status).toBe(201)
  await anfrage(k.token, 'PATCH', `/rest/v1/coach_athlete_links?coach_id=eq.${trainer.id}&athlete_id=eq.${aid}`, { status: 'active' })

  eins.netz = true
  await gesundheit(eins)
  const zeile = eins.page.getByTestId('share-row-lab')
  await zeile.getByRole('button', { name: 'Freigeben' }).click()
  await expect(zeile.getByRole('button', { name: 'Zurückziehen' })).toBeVisible({ timeout: 20_000 })
  const freigaben = () => sql<{ bytes: number }>(`select octet_length(payload) as bytes from public.health_shares where owner_id = '${k.id}'`)
  expect(freigaben().length, 'Ausgangslage: eine Abschrift auf dem Server').toBe(1)
  expect(await beimTrainer(), 'Ausgangslage: der Trainer liest den Befund').toBe(true)

  await laborWiderrufen(eins)
  await schichtAbgleichen(eins, phrase)
  eins.netz = true
  await gesundheit(eins)
  await expect(eins.page.getByTestId('health-share')).toBeVisible()
  await eins.page.waitForTimeout(5_000)
  const ende = { abschriften: freigaben(), trainerLiest: await beimTrainer(), zurueckziehbar: (await zeile.count()) > 0 }
  festhalten('w7', ende)
  expect(ende.abschriften, 'Abschriften auf dem Server').toEqual([])
  expect(ende.trainerLiest, 'der Trainer liest den widerrufenen Befund').toBe(false)
})
