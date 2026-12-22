import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, anmelden, bestand, konflikte, ungesendet, type Geraet } from './geraet'
import { bestandSetzen } from './handgriffe'
import { befund, gesundheit, neu, offen, schichtAbgleichen, schluesselAnlegen } from './schicht'
import { APP, ausfuehren, dokumente, festhalten, konto, sql, type Konto } from './stack'

/**
 * Eine ganze Person wird gelöscht: was von ihren Gesundheitszeilen auf dem Server
 * bleibt, wenn ein zweites Gerät, ein Kontowechsel oder eine alte App dazwischenkommt.
 */

test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

const person = (g: Geraet, name: string) => g.page.getByRole('listitem').filter({ has: g.page.getByRole('textbox', { name: `Name von ${name}`, exact: true }) })
const namen = async (g: Geraet) => (await bestand(g)).athletes.map((x) => x.name).sort()
/** Die Laborwerte je Person, wie sie auf dem Gerät stehen. */
const labore = async (g: Geraet) => Object.fromEntries((await bestand(g)).athletes.map((a) => [a.name, a.health.labs.map((l) => l.value).sort((x, y) => x - y)]))
async function wechseln(g: Geraet, name: string) {
  const b = await bestand(g)
  const id = b.athletes.find((x) => x.name === name)!.id
  if (b.activeAthleteId === id) return
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await person(g, name).getByRole('button', { name: 'Wechseln' }).click()
  await expect.poll(async () => (await bestand(g)).activeAthleteId).toBe(id)
}
async function einwilligen(g: Geraet) {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await expect(g.page.getByTestId('lab-panel')).toBeVisible({ timeout: 10_000 })
}
async function personLoeschen(g: Geraet, name: string) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await person(g, name).getByRole('button', { name: 'Athlet löschen' }).click()
  await person(g, name).getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(() => namen(g)).not.toContain(name)
}
/** Lebende Zeilen je Person und Löschvermerke, die mehr als einen Vermerk tragen. */
function server(k: Konto, ids: Record<string, string>) {
  const z = sql<{ athlete_id: string; weg: boolean; bytes: number }>(`select athlete_id, deleted_at is not null as weg, octet_length(payload) as bytes from public.health_entries where owner_id = '${k.id}'`)
  return Object.fromEntries(Object.entries(ids).map(([name, id]) => [name, z.filter((x) => x.athlete_id === id && !x.weg).length]))
}

/** Ada mit einem Befund (70), Bea mit zweien (48, 52), alles auf dem Server. */
async function adaUndBea(browser: Parameters<typeof neu>[0], nr: string, vorher?: (g: Geraet) => Promise<void>) {
  const k = await konto(nr, 'coach')
  const g = await neu(browser, 'Gerät 1')
  await vorher?.(g)
  await anmelden(g, k)
  await bestandSetzen(g, { name: 'Ada', profile: { birthDate: '1990-05-01' } })
  await einwilligen(g)
  await befund(g, 70, '2026-04-02')
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
  await g.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea')
  await expect.poll(() => namen(g)).toEqual(['Ada', 'Bea'])
  await wechseln(g, 'Bea')
  await bestandSetzen(g, { profile: { birthDate: '1992-05-01' } })
  await einwilligen(g)
  await befund(g, 48, '2026-03-02')
  await befund(g, 52, '2026-06-02')
  const phrase = await schluesselAnlegen(g)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  const ids = Object.fromEntries((await bestand(g)).athletes.map((a) => [a.name, a.id]))
  expect(server(k, ids), 'Ausgangslage auf dem Server').toEqual({ Ada: 2, Bea: 3 })
  return { k, g, phrase, ids }
}
async function zweites(browser: Parameters<typeof neu>[0], k: Konto, phrase: string, vorher?: (g: Geraet) => Promise<void>) {
  const zwei = await neu(browser, 'Gerät 2')
  await vorher?.(zwei)
  await anmelden(zwei, k)
  await abgleichen(zwei)
  await schichtAbgleichen(zwei, phrase)
  expect(await labore(zwei), 'Ausgangslage: Gerät 2 hat alles').toEqual({ Ada: [70], Bea: [48, 52] })
  return zwei
}

test('P1 Gerät 2 führt die gelöschte Person noch: seine Schicht schreibt sie nicht wieder hin, danach ist sie überall weg', async ({ browser }) => {
  const { k, g, phrase, ids } = await adaUndBea(browser, 'p1')
  const zwei = await zweites(browser, k, phrase)
  await personLoeschen(g, 'Bea')
  await abgleichen(g)
  await expect.poll(() => server(k, ids).Bea, { timeout: 15_000, message: 'gleich nach dem Abgleich der Dokumente' }).toBe(0)
  const geloescht = server(k, ids)
  await schichtAbgleichen(zwei, phrase)
  const nachSchicht = server(k, ids)
  await abgleichen(zwei)
  for (const x of [zwei, g]) await schichtAbgleichen(x, phrase)
  const ende = { server: server(k, ids), eins: await labore(g), zwei: await labore(zwei) }
  festhalten('p1', { geloescht, nachSchicht, ende, dokumente: dokumente(k.id).map((d) => [d.athlete_id === ids.Bea ? 'Bea' : 'Ada', d.deleted_at != null]) })
  expect.soft(nachSchicht, 'nach dem Lauf der Schicht auf Gerät 2').toEqual({ Ada: 2, Bea: 0 })
  expect(ende).toEqual({ server: { Ada: 2, Bea: 0 }, eins: { Ada: [70] }, zwei: { Ada: [70] } })
})

test('P1b Gerät 2 trägt ohne Netz für Bea noch einen Befund ein, während Gerät 1 sie löscht: nichts kommt zurück, und Ada bleibt ganz', async ({ browser }) => {
  const { k, g, phrase, ids } = await adaUndBea(browser, 'p1b')
  const zwei = await zweites(browser, k, phrase)
  await wechseln(zwei, 'Bea')
  await befund(zwei, 55, '2026-09-02')
  await personLoeschen(g, 'Bea')
  await abgleichen(g)
  await abgleichen(zwei)
  const offenBei2 = (await konflikte(zwei)).length
  const beiGeraet2 = await labore(zwei)
  // Der Befund 55 war noch nicht gesendet: liegt er wenigstens in einer Sicherung?
  const gesichert = JSON.stringify(await ungesendet(zwei)).includes('"value":55') || (await zwei.page.evaluate(() => Object.values(localStorage).some((x) => String(x).includes('"value":55'))))
  for (const x of [zwei, g, zwei]) await schichtAbgleichen(x, phrase)
  const ende = { server: server(k, ids), eins: await labore(g), zwei: await labore(zwei) }
  festhalten('p1b', { gesichert, offenBei2, beiGeraet2, ende })
  expect.soft(ende.server.Ada, 'Adas Zeilen').toBe(2)
  expect.soft(ende.eins).toEqual({ Ada: [70] })
  // Wartet auf Gerät 2 noch eine Entscheidung, darf Bea dort stehen; auf dem Server nicht.
  if (offenBei2 === 0) expect.soft(ende.zwei).toEqual({ Ada: [70] })
  expect(ende.server.Bea, 'Zeilen von Bea').toBe(0)
})

test('P2 gelöscht ohne Netz, dann meldet sich B an: B bleibt unberührt, und Beas Zeilen gehen, sobald A wieder da ist', async ({ browser }) => {
  const { k: a, g, ids } = await adaUndBea(browser, 'p2a')
  const andere = await adaUndBea(browser, 'p2b')
  g.netz = false
  await personLoeschen(g, 'Bea')
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 40_000 })
  expect(server(a, ids), 'Ausgangslage: der Server weiss noch nichts').toEqual({ Ada: 2, Bea: 3 })
  await anmelden(g, andere.k)
  await g.page.waitForTimeout(6_000)
  const beiB = { a: server(a, ids), b: server(andere.k, andere.ids), dokumenteB: dokumente(andere.k.id).filter((d) => d.deleted_at).length }
  await abmelden(g)
  await anmelden(g, a)
  await abgleichen(g)
  await g.page.waitForTimeout(4_000)
  const ende = { a: server(a, ids), b: server(andere.k, andere.ids), geraet: await labore(g) }
  festhalten('p2', { beiB, ende })
  expect.soft(beiB.b, 'B, solange B angemeldet ist').toEqual({ Ada: 2, Bea: 3 })
  expect.soft(beiB.dokumenteB, 'gelöschte Dokumente bei B').toBe(0)
  expect(ende, 'ohne dass jemand die Schicht anstösst').toEqual({ a: { Ada: 2, Bea: 0 }, b: { Ada: 2, Bea: 3 }, geraet: { Ada: [70] } })
})

// --- Aus einer Sicherung zurückgeholt --------------------------------------------------

async function sichern(g: Geraet, pfad: string) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const [datei] = await Promise.all([g.page.waitForEvent('download'), g.page.getByRole('button', { name: 'Exportieren', exact: true }).first().click()])
  await datei.saveAs(pfad)
}
/** Die Datei einlesen und alles auswählen, auch Gelöschtes. */
async function zurueckholen(g: Geraet, pfad: string) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('sync-panel')).toBeVisible({ timeout: 20_000 })
  await g.page.getByLabel('Importieren').setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: readFileSync(pfad) })
  await expect(g.page.getByTestId('restore')).toBeVisible({ timeout: 15_000 })
  for (const s of ['new', 'changed', 'conflict', 'deleted']) {
    const alle = g.page.getByTestId(`restore-all-${s}`)
    if (await alle.count()) await alle.check()
  }
  await g.page.getByTestId('restore-apply').click()
  await expect.poll(() => namen(g), { timeout: 15_000 }).toContain('Bea')
}
const darf = async (g: Geraet) => (await bestand(g)).athletes.find((a) => a.name === 'Bea')?.health.consents.some((c) => c.category === 'lab' && (c.withdrawnAt == null || (c.grantedAt ?? '') > c.withdrawnAt)) ?? null
async function widerrufen(g: Geraet) {
  await wechseln(g, 'Bea')
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Widerrufen' }).click()
  await g.page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => darf(g)).toBe(false)
}
const mitMigration = () => sql(`select 1 from pg_trigger where tgname = 'athlete_documents_health_tombstone'`).length > 0

test('P5 gelöscht und aus einer Sicherung zurückgeholt, ohne Widerruf: ihre Laborwerte sind wieder da, auch auf dem Server und auf Gerät 2', async ({ browser }, info) => {
  const { k, g, phrase, ids } = await adaUndBea(browser, 'p5')
  const zwei = await zweites(browser, k, phrase)
  const pfad = info.outputPath('sicherung.json')
  await sichern(g, pfad)
  await personLoeschen(g, 'Bea')
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  await abgleichen(zwei)
  const weg = { server: server(k, ids), zwei: await labore(zwei) }
  await zurueckholen(g, pfad)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  await abgleichen(zwei)
  await schichtAbgleichen(zwei, phrase)
  await schichtAbgleichen(g, phrase)
  const ende = { server: server(k, ids), eins: await labore(g), zwei: await labore(zwei), darf: [await darf(g), await darf(zwei)] }
  festhalten('p5', { weg, ende })
  expect.soft(weg).toEqual({ server: { Ada: 2, Bea: 0 }, zwei: { Ada: [70] } })
  expect(ende).toEqual({ server: { Ada: 2, Bea: 3 }, eins: { Ada: [70], Bea: [48, 52] }, zwei: { Ada: [70], Bea: [48, 52] }, darf: [true, true] })
})

/**
 * Laborwerte widerrufen, Person gelöscht, aus einer Sicherung von vor dem
 * Widerruf zurückgeholt. Die Sicherung trägt einen Befund (61), den der Server
 * nie hatte: für ihn steht dort kein Löschvermerk.
 */
test('P6 über 90 Tage nach dem Löschen auf einem neuen Gerät zurückgeholt: Widerrufenes bleibt weg', async ({ browser }, info) => {
  const { k, g, phrase, ids } = await adaUndBea(browser, 'p6')
  g.netz = false
  await befund(g, 61, '2026-11-02')
  const pfad = info.outputPath('sicherung.json')
  await sichern(g, pfad)
  await widerrufen(g)
  await schichtAbgleichen(g, phrase)
  await personLoeschen(g, 'Bea')
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  // 91 Tage später, nur für dieses Konto: die Löschvermerke gehen, wie es `purge_expired` tut.
  ausfuehren(`delete from public.health_entries where owner_id = '${k.id}' and deleted_at is not null; delete from public.athlete_documents where owner_id = '${k.id}' and deleted_at is not null`)
  const neues = await neu(browser, 'neues Gerät')
  await anmelden(neues, k)
  await abgleichen(neues)
  await zurueckholen(neues, pfad)
  for (const x of [neues, g, neues, g]) {
    await abgleichen(x)
    await schichtAbgleichen(x, phrase)
  }
  const ende = { darf: [await darf(neues), await darf(g)], neues: (await labore(neues)).Bea ?? [], eins: (await labore(g)).Bea ?? [], server: server(k, ids).Bea }
  festhalten('p6', { ende })
  expect.soft(ende.darf.includes(true), 'die widerrufene Einwilligung gilt wieder').toBe(false)
  expect({ neues: ende.neues, eins: ende.eins }).toEqual({ neues: [], eins: [] })
})

for (const phraseDa of [false, true]) {
  test(`P7 Gerät 1 widerruft, Gerät 2 ${phraseDa ? 'hat die Phrase, weiss davon aber noch nichts' : 'hat keine Phrase'}, löscht die Person und holt sie zurück: Widerrufenes bleibt weg`, async ({ browser }, info) => {
    const nr = phraseDa ? 'p7-mit' : 'p7-ohne'
    const { k, g, phrase, ids } = await adaUndBea(browser, nr)
    const zwei = phraseDa ? await zweites(browser, k, phrase) : await neu(browser, 'Gerät 2')
    if (!phraseDa) {
      await anmelden(zwei, k)
      await abgleichen(zwei)
    }
    g.netz = false
    await befund(g, 61, '2026-11-02')
    const pfad = info.outputPath('sicherung.json')
    await sichern(g, pfad)
    await widerrufen(g)
    await schichtAbgleichen(g, phrase)
    await personLoeschen(zwei, 'Bea')
    await abgleichen(zwei)
    await zurueckholen(zwei, pfad)
    await abgleichen(zwei)
    for (let i = 0; i < 2; i++) await schichtAbgleichen(zwei, phrase)
    const vorher = { darf: await darf(zwei), befunde: (await labore(zwei)).Bea, server: server(k, ids).Bea }
    for (const x of [g, zwei]) {
      await abgleichen(x)
      await schichtAbgleichen(x, phrase)
    }
    const danach = { darf: await darf(zwei), befunde: (await labore(zwei)).Bea, server: server(k, ids).Bea }
    festhalten(nr, { migriert: mitMigration(), vorher, danach })
    expect.soft(danach.darf, 'auch nachdem Gerät 1 abgeglichen hat').toBe(false)
    expect.soft(danach.befunde).toEqual([])
    expect(vorher, 'bevor Gerät 1 wieder abgleicht').toMatchObject({ darf: false, befunde: [] })
  })
}

test.describe('alte App-Fassung daneben', () => {
  test.skip(process.env.REAL_FASSUNGEN !== '1', 'REAL_FASSUNGEN=1 fehlt: es braucht die Weiche (`weiche.mjs`) zwischen altem und neuem Bau')
  const aktualisieren = async (g: Geraet) => {
    await g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  }

  test('P3 die alte App führt die gelöschte Person noch und schickt sie wieder hinauf: das neue Gerät räumt sie wieder weg', async ({ browser }) => {
    const { k, g, phrase, ids } = await adaUndBea(browser, 'p3', aktualisieren)
    const alt = await zweites(browser, k, phrase)
    await wechseln(alt, 'Bea')
    await befund(alt, 55, '2026-09-02')
    await personLoeschen(g, 'Bea')
    await abgleichen(g)
    await expect.poll(() => server(k, ids).Bea, { timeout: 15_000 }).toBe(0)
    await schichtAbgleichen(alt, phrase)
    const wiederDa = server(k, ids).Bea
    // Von selbst, beim nächsten Start; danach mit dem Lauf der Schicht.
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await abgleichen(g)
    await g.page.waitForTimeout(3_000)
    const vonSelbst = server(k, ids).Bea
    await schichtAbgleichen(g, phrase)
    const nachSchicht = server(k, ids)
    await abgleichen(alt)
    await schichtAbgleichen(alt, phrase)
    await schichtAbgleichen(g, phrase)
    const ende = { server: server(k, ids), neu: await labore(g), alt: await labore(alt), offenBeiAlt: (await konflikte(alt)).length }
    festhalten('p3', { wiederDa, vonSelbst, nachSchicht, ende })
    expect.soft(wiederDa, 'Ausgangslage: die alte App schickt sie wieder hinauf').toBeGreaterThan(0)
    expect.soft(vonSelbst, 'nach dem nächsten Start des neuen Geräts').toBe(0)
    expect.soft(ende.neu).toEqual({ Ada: [70] })
    expect(ende.server).toEqual({ Ada: 2, Bea: 0 })
  })

  test('P4 die alte App löscht die Person: mit der Migration sind ihre Zeilen sofort weg, ohne sie räumt das neue Gerät', async ({ browser }) => {
    const { k, g: alt, phrase, ids } = await adaUndBea(browser, 'p4')
    const zwei = await zweites(browser, k, phrase, aktualisieren)
    const migriert = sql(`select 1 from pg_trigger where tgname = 'athlete_documents_health_tombstone'`).length > 0
    await personLoeschen(alt, 'Bea')
    await abgleichen(alt)
    await alt.page.waitForTimeout(2_000)
    const gleich = server(k, ids)
    await abgleichen(zwei)
    await zwei.page.waitForTimeout(3_000)
    const ende = { server: server(k, ids), zwei: await labore(zwei) }
    festhalten('p4', { migriert, gleich, ende })
    expect.soft(gleich, 'gleich nach dem Löschen').toEqual({ Ada: 2, Bea: migriert ? 0 : 3 })
    expect(ende).toEqual({ server: { Ada: 2, Bea: 0 }, zwei: { Ada: [70] } })
  })
})
