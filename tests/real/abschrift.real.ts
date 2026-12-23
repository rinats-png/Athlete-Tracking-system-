import { expect, test } from '@playwright/test'
import { deriveKey } from '../../src/lib/health/crypto'
import { openPayload, openSealedKey, unwrapPrivateKey } from '../../src/lib/health/envelope'
import { abgleichen, abmelden, anmelden, type Geraet } from './geraet'
import { befund, befunde, befundLoeschen, einGeraet, gesundheit, neu, offen, schichtAbgleichen, trainerMitSchluessel, verknuepfen, zweiGeraete } from './schicht'
import { anfrage, APP, ausfuehren, festhalten, konto, sql, type Konto } from './stack'

/**
 * Ein einzeln gelöschter Befund muss auch aus der Abschrift beim Trainer.
 *
 * Gelesen wird wie von einem Trainer, der die App umgeht: mit seinem Zugang direkt
 * an der Schnittstelle, entschlüsselt mit dem Schlüssel aus seiner eigenen Phrase.
 * Dazu wird jede Abschrift geöffnet, die das Gerät unterwegs schreibt.
 */

test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

interface Abschrift { von: string; werte: number[]; lab: string }
/** Der Trainer mit seinem Schlüssel: was er im Klartext liest. */
async function leser(browser: Parameters<typeof neu>[0], nr: string) {
  const { trainer, phrase } = await trainerMitSchluessel(browser, nr)
  const z = sql<{ health_salt: string; envelope_private: string }>(`select health_salt, envelope_private from public.accounts where id = '${trainer.id}'`)[0]
  const privat = (await unwrapPrivateKey((await deriveKey(phrase, z.health_salt))!, z.envelope_private))!
  expect(privat, 'der Schlüssel des Trainers geht auf').toBeTruthy()
  const oeffnen = async (row: { envelope: string; payload: string }): Promise<Abschrift | null> => {
    const key = await openSealedKey(privat, row.envelope)
    const klar = (key ? await openPayload(key, row.payload) : null) as { takenAt: string; entries: { value: number }[] } | null
    return klar && { von: klar.takenAt, werte: klar.entries.map((e) => e.value).sort((x, y) => x - y), lab: JSON.stringify(klar.entries) }
  }
  const liest = async (k: Konto) => {
    const rows = (await anfrage(trainer.token, 'GET', `/rest/v1/health_shares?select=envelope,payload&owner_id=eq.${k.id}`)).body as { envelope: string; payload: string }[]
    expect(rows.length).toBeLessThanOrEqual(1)
    return rows[0] ? await oeffnen(rows[0]) : null
  }
  /** Alles, was dieses Gerät ab jetzt an Abschriften verschickt. */
  const mitlesen = (g: Geraet) => {
    const roh: { envelope: string; payload: string }[] = []
    g.context.on('request', (r) => {
      if (!['POST', 'PATCH'].includes(r.method()) || !new URL(r.url()).pathname.endsWith('/health_shares')) return
      const b = r.postDataJSON() as { envelope: string; payload: string } | { envelope: string; payload: string }[]
      roh.push(...(Array.isArray(b) ? b : [b]))
    })
    return async () => Promise.all(roh.map(async (r) => (await oeffnen(r))?.werte ?? null))
  }
  return { trainer, liest, mitlesen }
}
const zeile = (g: Geraet) => g.page.getByTestId('share-row-lab')
async function freigeben(g: Geraet) {
  g.netz = true
  await gesundheit(g)
  await zeile(g).getByRole('button', { name: 'Freigeben' }).click({ timeout: 20_000 })
  await expect(zeile(g).getByRole('button', { name: 'Zurückziehen' })).toBeVisible({ timeout: 20_000 })
}
async function starten(g: Geraet) {
  g.netz = true
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(6_000)
}
/** Einen Befund ändern; die Oberfläche kann bei Laborwerten nur eintragen und löschen. */
async function aendern(g: Geraet, von: number, auf: number) {
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(([a, b]) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    for (const x of d.athletes) for (const l of x.health.labs) if (l.value === a) Object.assign(l, { value: b, updatedAt: new Date().toISOString() })
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, [von, auf])
}
const beendet = async (g: Geraet) => {
  await gesundheit(g)
  return g.page.getByTestId('share-ended-lab').waitFor({ timeout: 10_000 }).then(() => true, () => false)
}

test('S1 Löschung mit Netz: der Trainer liest den Befund nicht mehr, und beim Kürzen geht weder Neues noch Geändertes hinaus', async ({ browser }) => {
  const { trainer, liest, mitlesen } = await leser(browser, 's1-tr')
  const { k, eins } = await einGeraet(browser, 's1')
  await befund(eins, 60, '2026-08-02')
  await verknuepfen(trainer, k)
  await freigeben(eins)
  const vorher = await liest(k)
  expect(vorher?.werte, 'Ausgangslage').toEqual([48, 52, 60])
  expect.soft(vorher?.lab, 'die Kennung der Zusage geht nicht mit').not.toContain('"grant"')
  const verschickt = mitlesen(eins)
  eins.netz = false
  await befund(eins, 61, '2026-11-02')
  await aendern(eins, 60, 65)
  eins.netz = true
  await gesundheit(eins)
  await eins.page.waitForTimeout(3_000)
  const nachNeuem = await liest(k)
  await befundLoeschen(eins, 48)
  await expect.poll(async () => (await liest(k))?.werte, { timeout: 20_000, message: 'ohne Abgleich und ohne Neuladen' }).not.toContain(48)
  await eins.page.waitForTimeout(3_000)
  const nachher = await liest(k)
  const unterwegs = await verschickt()
  festhalten('s1', { vorher, nachNeuem, nachher, unterwegs, geraet: await befunde(eins) })
  expect.soft(nachNeuem?.werte, 'Neues und Geändertes allein ändert nichts').toEqual([48, 52, 60])
  // 60 gibt es in der alten Fassung nicht mehr, die neue (65) hat niemand freigegeben.
  expect.soft(nachher?.werte).toEqual([52])
  expect.soft(nachher?.von, 'das Datum bleibt das der Freigabe').toBe(vorher?.von)
  expect.soft(unterwegs.length).toBeGreaterThan(0)
  expect(unterwegs.flat().filter((w) => w !== 52), 'auch unterwegs stand nichts anderes darin').toEqual([])
})

test('S2 Löschung ohne Netz, dann Neustart mit Netz: der Befund geht ohne weiteres Zutun aus der Abschrift', async ({ browser }) => {
  const { trainer, liest } = await leser(browser, 's2-tr')
  const { k, eins } = await einGeraet(browser, 's2')
  await verknuepfen(trainer, k)
  await freigeben(eins)
  eins.netz = false
  await befundLoeschen(eins, 48)
  await eins.page.reload({ waitUntil: 'domcontentloaded' })
  await eins.page.waitForTimeout(2_000)
  const ohneNetz = await liest(k)
  await starten(eins)
  const nachher = await liest(k)
  festhalten('s2', { ohneNetz, nachher })
  expect(ohneNetz?.werte, 'Ausgangslage: noch steht er da').toEqual([48, 52])
  expect(nachher?.werte).toEqual([52])
  expect(nachher?.von).toBe(ohneNetz?.von)
})

test('S3 Gerät 2 löscht, Gerät 1 hat freigegeben: der Trainer liest den Befund nicht mehr', async ({ browser }) => {
  const { trainer, liest } = await leser(browser, 's3-tr')
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 's3')
  await verknuepfen(trainer, k)
  await freigeben(eins)
  eins.netz = false
  zwei.netz = true
  await befundLoeschen(zwei, 48)
  await zwei.page.waitForTimeout(6_000)
  const sofort = await liest(k)
  await schichtAbgleichen(zwei, phrase)
  await starten(zwei)
  const nachZwei = await liest(k)
  await schichtAbgleichen(eins, phrase)
  await starten(eins)
  const nachEins = await liest(k)
  festhalten('s3', { sofort, nachZwei, nachEins, eins: await befunde(eins) })
  expect.soft(nachZwei?.werte ?? [], 'ohne dass Gerät 1 etwas tut').not.toContain(48)
  expect.soft(nachZwei?.werte, 'der andere Befund bleibt freigegeben').toEqual([52])
  expect(nachEins?.werte).toEqual([52])
})

test('S4 Gerät 2 löscht und kommt nicht an die Freigabe: Gerät 1 kürzt, sobald es davon erfährt, und schickt nichts Neues mit', async ({ browser }) => {
  const { trainer, liest, mitlesen } = await leser(browser, 's4-tr')
  const { k, eins, zwei, phrase } = await zweiGeraete(browser, 's4')
  await verknuepfen(trainer, k)
  await freigeben(eins)
  const verschickt = mitlesen(eins)
  eins.netz = false
  await befund(eins, 61, '2026-11-02')
  await zwei.context.route('**/rest/v1/health_shares*', (r) => r.abort())
  zwei.netz = false
  await befundLoeschen(zwei, 48)
  await schichtAbgleichen(zwei, phrase)
  const nachZwei = await liest(k)
  await schichtAbgleichen(eins, phrase)
  await starten(eins)
  const nachEins = await liest(k)
  const unterwegs = await verschickt()
  festhalten('s4', { nachZwei, nachEins, unterwegs, eins: await befunde(eins) })
  expect(nachZwei?.werte, 'Ausgangslage: Gerät 2 kam nicht heran').toEqual([48, 52])
  expect.soft(unterwegs.flat().filter((w) => w !== 52)).toEqual([])
  expect(nachEins?.werte).toEqual([52])
})

test('S5 gelöscht ohne Netz, dann ist B auf dem Gerät: Bs Freigabe bleibt, die von A wird gekürzt, sobald A wieder da ist', async ({ browser }) => {
  const { trainer, liest } = await leser(browser, 's5-tr')
  const { k: a, eins: g } = await einGeraet(browser, 's5a')
  const b = await konto('s5b')
  await verknuepfen(trainer, a)
  await verknuepfen(trainer, b)
  await freigeben(g)
  // Bs Freigabe trägt absichtlich dieselbe Personenkennung, Kategorie und Abschrift.
  ausfuehren(`insert into public.health_shares (owner_id, coach_id, athlete_id, category, envelope, payload) select '${b.id}', coach_id, athlete_id, category, envelope, payload from public.health_shares where owner_id = '${a.id}'`)
  g.netz = false
  await befundLoeschen(g, 48)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 40_000 })
  await anmelden(g, b)
  await starten(g)
  const beiB = { a: (await liest(a))?.werte, b: (await liest(b))?.werte }
  await abmelden(g)
  await anmelden(g, a)
  await starten(g)
  const ende = { a: (await liest(a))?.werte, b: (await liest(b))?.werte }
  festhalten('s5', { beiB, ende })
  expect.soft(beiB.b, 'Bs Freigabe, solange B angemeldet ist').toEqual([48, 52])
  expect.soft(ende.b, 'Bs Freigabe am Ende').toEqual([48, 52])
  expect(ende.a).toEqual([52])
})

test.describe('alte App-Fassung daneben', () => {
  test.skip(process.env.REAL_FASSUNGEN !== '1', 'REAL_FASSUNGEN=1 fehlt: es braucht die Weiche (`weiche.mjs`) zwischen altem und neuem Bau')
  const aktualisieren = async (g: Geraet) => {
    await g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  }

  test('S6 die Freigabe stammt von der alten App, gelöscht wird in der neuen: der Trainer liest den Befund nicht mehr, und die App sagt es', async ({ browser }) => {
    const { trainer, liest } = await leser(browser, 's6-tr')
    const { k, eins: g } = await einGeraet(browser, 's6')
    await verknuepfen(trainer, k)
    await freigeben(g)
    const alt = await liest(k)
    await aktualisieren(g)
    await starten(g)
    const nachUpdate = await liest(k)
    await befundLoeschen(g, 48)
    await g.page.waitForTimeout(6_000)
    const nachher = await liest(k)
    const gesagt = await beendet(g)
    festhalten('s6', { alt, nachUpdate, nachher, gesagt })
    expect(alt?.werte, 'Ausgangslage').toEqual([48, 52])
    expect.soft(nachUpdate?.werte, 'das Aktualisieren allein beendet nichts').toEqual([48, 52])
    expect(nachher?.werte ?? [], 'der gelöschte Befund').not.toContain(48)
    expect(gesagt || nachher != null, 'endet sie ganz, steht es da').toBe(true)
  })

  test('S7 Freigabe von der neuen App, gelöscht wird in der alten: das neue Gerät nimmt den Befund aus der Abschrift', async ({ browser }) => {
    const { trainer, liest } = await leser(browser, 's7-tr')
    const { k, eins, zwei, phrase } = await zweiGeraete(browser, 's7')
    // Beide waren alt und abgeglichen; jetzt wird eines aktualisiert, wie nach einer Auslieferung.
    await aktualisieren(eins)
    await eins.page.goto('/', { waitUntil: 'domcontentloaded' })
    await eins.page.waitForTimeout(1_000)
    await verknuepfen(trainer, k)
    await freigeben(eins)
    zwei.netz = true
    await befundLoeschen(zwei, 48)
    await schichtAbgleichen(zwei, phrase)
    const alte = await liest(k)
    await abgleichen(eins)
    await schichtAbgleichen(eins, phrase)
    await starten(eins)
    const nachher = await liest(k)
    festhalten('s7', { alte: alte?.werte, nachher: nachher?.werte, neu: await befunde(eins), alt: await befunde(zwei) })
    expect(alte?.werte, 'Ausgangslage: die alte App lässt ihn stehen').toEqual([48, 52])
    expect(nachher?.werte).toEqual([52])
  })
})
