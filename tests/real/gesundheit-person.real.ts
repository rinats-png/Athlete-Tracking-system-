import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { hasConsent } from '../../src/domain/health'
import { abgleichen, abmelden, anmelden, bestand, entscheiden, konflikte, ungesendet, type Geraet } from './geraet'
import { ausgelaufen, bestandSetzen, haltestelle } from './handgriffe'
import { antworten, befund, frist, gesundheit, neu, offen, schichtAbgleichen, schluesselAnlegen, serverLabor, zeigt } from './schicht'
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
async function adaUndBea(browser: Parameters<typeof neu>[0], nr: string) {
  const k = await konto(nr, 'coach')
  const g = await neu(browser, 'Gerät 1')
  await anmelden(g, k)
  await bestandSetzen(g, { name: 'Ada', profile: { birthDate: '1990-05-01' } })
  await einwilligen(g)
  await befund(g, 70, '2026-04-02')
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  // Die alte App übernimmt die Rolle nicht vom Konto; ohne Trainerrolle gibt es keine zweite Person.
  if (process.env.REAL_FASSUNGEN === '1') await g.page.getByRole('radio', { name: 'Trainer', exact: true }).click()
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
const darf = async (g: Geraet) => {
  const bea = (await bestand(g)).athletes.find((a) => a.name === 'Bea')
  return bea ? hasConsent(bea.health, 'lab') : null
}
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

/** Beas Zeilen sind die einzigen mit 48, 52, 55 oder 61; Adas Befund ist 70. */
const beasWerte = async (k: Konto, phrase: string) => (await serverLabor(k, phrase)).lebend.filter((w) => w !== 70)

/**
 * Laborwerte widerrufen, Person gelöscht, aus einer Sicherung von vor dem
 * Widerruf zurückgeholt. Die Sicherung trägt einen Befund (61), den der Server
 * nie hatte: für ihn steht dort kein Löschvermerk.
 *
 * Kennt das Gerät den Widerruf nicht, ist die Zusage UNKLAR: die Einträge dürfen
 * im Bestand liegen, aber nicht gezeigt werden und nie auf den Server.
 */
async function nachDerFrist(browser: Parameters<typeof neu>[0], nr: string, pfad: string) {
  const { k, g, phrase, ids } = await adaUndBea(browser, nr)
  g.netz = false
  await befund(g, 61, '2026-11-02')
  await sichern(g, pfad)
  await widerrufen(g)
  await schichtAbgleichen(g, phrase)
  await personLoeschen(g, 'Bea')
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  frist(k)
  const neues = await neu(browser, 'neues Gerät')
  await anmelden(neues, k)
  await abgleichen(neues)
  await zurueckholen(neues, pfad)
  await wechseln(neues, 'Bea')
  return { k, g, neues, phrase, ids }
}

test('P6 über 90 Tage nach dem Löschen auf einem neuen Gerät zurückgeholt: Widerrufenes bleibt weg', async ({ browser }, info) => {
  const { k, g, neues, phrase } = await nachDerFrist(browser, 'p6', info.outputPath('sicherung.json'))
  const verlauf: unknown[] = []
  for (const x of [neues, neues, g, neues, g]) {
    await abgleichen(x)
    await schichtAbgleichen(x, phrase)
    verlauf.push({ geraet: x.name, server: await beasWerte(k, phrase), darf: await darf(x), liegt: (await labore(x)).Bea ?? [] })
  }
  const ende = { darf: [await darf(neues), await darf(g)], neues: (await labore(neues)).Bea ?? [], eins: (await labore(g)).Bea ?? [], anzeige: await zeigt(neues) }
  festhalten('p6', { verlauf, ende })
  expect.soft(verlauf.map((v) => (v as { server: number[] }).server), 'nach keinem Abgleich stand Widerrufenes auf dem Server').toEqual([[], [], [], [], []])
  expect.soft(ende.darf.includes(true), 'die widerrufene Einwilligung gilt wieder').toBe(false)
  expect(ende, 'sobald das widerrufende Gerät abgeglichen hat, ist auch nichts mehr zu fragen').toMatchObject({ neues: [], eins: [], anzeige: { frage: 0, laborwerte: 0 } })
})

for (const gilt of [false, true]) {
  test(`P8 Sicherung mit unklarer Zusage, das widerrufende Gerät meldet sich nie: zurückgehalten bis zur Antwort «${gilt ? 'Ja' : 'Nein'}»`, async ({ browser }, info) => {
    const nr = gilt ? 'p8-ja' : 'p8-nein'
    const { k, neues, phrase } = await nachDerFrist(browser, nr, info.outputPath('sicherung.json'))
    const vorher = await zeigt(neues)
    const server: number[][] = []
    for (let i = 0; i < 2; i++) {
      await abgleichen(neues)
      await schichtAbgleichen(neues, phrase)
      server.push(await beasWerte(k, phrase))
    }
    // Ein Neustart mit Netz, ohne dass jemand etwas anstösst.
    neues.netz = true
    await neues.page.goto('/', { waitUntil: 'domcontentloaded' })
    await neues.page.waitForTimeout(6_000)
    server.push(await beasWerte(k, phrase))
    const drittes = await neu(browser, 'drittes Gerät')
    await anmelden(drittes, k)
    await abgleichen(drittes)
    await schichtAbgleichen(drittes, phrase)
    const beimDritten = (await labore(drittes)).Bea ?? []
    const gehalten = { liegt: (await labore(neues)).Bea, anzeige: await zeigt(neues) }
    await antworten(neues, gilt)
    for (const x of [neues, drittes, neues]) {
      await abgleichen(x)
      await schichtAbgleichen(x, phrase)
    }
    const danach = { server: await beasWerte(k, phrase), neues: (await labore(neues)).Bea ?? [], drittes: (await labore(drittes)).Bea ?? [], darf: [await darf(neues), await darf(drittes)], anzeige: await zeigt(neues) }
    festhalten(nr, { vorher, server, beimDritten, gehalten, danach })
    expect.soft(vorher, 'gleich nach dem Einspielen').toEqual({ frage: 1, laborwerte: 0 })
    expect.soft({ server, beimDritten }, 'vor der Antwort geht nichts hinaus').toEqual({ server: [[], [], []], beimDritten: [] })
    expect.soft(gehalten, 'auf dem Gerät geht nichts verloren, gezeigt wird es nicht').toEqual({ liegt: [48, 52, 61], anzeige: { frage: 1, laborwerte: 0 } })
    const soll = gilt ? [48, 52, 61] : []
    expect(danach).toEqual({ server: soll, neues: soll, drittes: soll, darf: [gilt, gilt], anzeige: { frage: 0, laborwerte: gilt ? 1 : 0 } })
  })
}

for (const phraseDa of [false, true]) {
  test(`P7 Gerät 1 widerruft, Gerät 2 ${phraseDa ? 'hat die Phrase, weiss davon aber noch nichts' : 'hat keine Phrase'}, löscht die Person und holt sie zurück: Widerrufenes bleibt weg`, async ({ browser }, info) => {
    const nr = phraseDa ? 'p7-mit' : 'p7-ohne'
    const { k, g, phrase } = await adaUndBea(browser, nr)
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
    const nachLoeschen = await serverLabor(k, phrase)
    await zurueckholen(zwei, pfad)
    await wechseln(zwei, 'Bea')
    await abgleichen(zwei)
    for (let i = 0; i < 2; i++) await schichtAbgleichen(zwei, phrase)
    const vorher = { darf: await darf(zwei), anzeige: await zeigt(zwei), server: await beasWerte(k, phrase), liegt: (await labore(zwei)).Bea }
    for (const x of [g, zwei]) {
      await abgleichen(x)
      await schichtAbgleichen(x, phrase)
    }
    const danach = { darf: await darf(zwei), befunde: (await labore(zwei)).Bea, server: await beasWerte(k, phrase), anzeige: await zeigt(zwei) }
    festhalten(nr, { migriert: mitMigration(), nachLoeschen, vorher, danach })
    expect.soft(vorher, 'bevor Gerät 1 wieder abgleicht').toMatchObject({ darf: false, server: [], anzeige: { laborwerte: 0 } })
    expect(danach, 'nachdem Gerät 1 abgeglichen hat').toEqual({ darf: false, befunde: [], server: [], anzeige: { frage: 0, laborwerte: 0 } })
  })
}

test('P9 Gerät 2 mit altem Stand kommt erst nach über 90 Tagen wieder; Gerät 1 hatte widerrufen und die Person gelöscht: Widerrufenes bleibt weg', async ({ browser }) => {
  const { k, g, phrase } = await adaUndBea(browser, 'p9')
  const zwei = await zweites(browser, k, phrase)
  await wechseln(zwei, 'Bea')
  await befund(zwei, 55, '2026-09-02')
  await wechseln(g, 'Bea')
  await widerrufen(g)
  await schichtAbgleichen(g, phrase)
  await personLoeschen(g, 'Bea')
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  frist(k)
  await abgleichen(zwei)
  await schichtAbgleichen(zwei, phrase)
  const allein = { server: await beasWerte(k, phrase), liegt: (await labore(zwei)).Bea ?? null, darf: await darf(zwei) }
  for (const x of [g, zwei]) {
    await abgleichen(x)
    await schichtAbgleichen(x, phrase)
  }
  const danach = { server: await beasWerte(k, phrase), eins: (await labore(g)).Bea ?? null, zwei: (await labore(zwei)).Bea ?? null, darf: [await darf(g), await darf(zwei)] }
  festhalten('p9', { allein, danach })
  expect.soft(allein.server, 'bevor Gerät 1 sich wieder meldet').toEqual([])
  expect.soft(danach.server, 'danach').toEqual([])
  expect(danach.darf.includes(true)).toBe(false)
})

/**
 * Aufbewahrung Stufe 1 (docs/sprint/AUFBEWAHRUNG-90-TAGE.md), ein ENTWURF: 40 Tage nach dem Löschen räumt der Server die
 * noch nicht geleerten Gesundheitszeilen der Person, und mit ihnen die Zeile, die den Widerruf trägt. Der Vermerk am
 * Dokument bleibt. `heute`: dieselben 40 Tage mit der Regel, die gilt (90 Tage), zum Vergleich.
 */
function vierzigTage(k: Konto, regel: 'entwurf' | 'heute') {
  ausfuehren(`update public.health_entries set deleted_at = now() - interval '40 days' where owner_id = '${k.id}' and deleted_at is not null;
    update public.athlete_documents set deleted_at = now() - interval '40 days' where owner_id = '${k.id}' and deleted_at is not null`)
  if (regel === 'entwurf')
    ausfuehren(`with reste as (
        select h.owner_id, h.athlete_id from public.health_entries h
         where h.deleted_at is not null group by h.owner_id, h.athlete_id
        having count(*) > 1 and max(h.deleted_at) < now() - interval '30 days'
      )
      delete from public.health_entries h using reste r, public.athlete_documents d
       where h.owner_id = r.owner_id and h.athlete_id = r.athlete_id and h.deleted_at is not null
         and d.owner_id = h.owner_id and d.athlete_id = h.athlete_id and d.deleted_at < now() - interval '30 days' and h.owner_id = '${k.id}'`)
  ausfuehren('select public.purge_expired()')
}

for (const regel of ['heute', 'entwurf'] as const)
  for (const wer of ['das löschende Gerät', 'ein neues Gerät'] as const)
    test(`P11 widerrufen, von einem Gerät ohne Phrase gelöscht, nach 40 Tagen (Regel: ${regel}) aus alter Sicherung zurückgeholt auf: ${wer}. Widerrufenes bleibt weg`, async ({ browser }, info) => {
      const nr = `p11-${regel}-${wer === 'ein neues Gerät' ? 'neu' : 'zwei'}`
      const { k, g, phrase, ids } = await adaUndBea(browser, nr)
      const zwei = await neu(browser, 'Gerät 2')
      await anmelden(zwei, k)
      await abgleichen(zwei)
      g.netz = false
      await befund(g, 61, '2026-11-02')
      const pfad = info.outputPath('sicherung.json')
      await sichern(g, pfad)
      await widerrufen(g)
      await schichtAbgleichen(g, phrase)
      await personLoeschen(zwei, 'Bea')
      await abgleichen(zwei)
      const zeilenBea = () => sql<{ weg: boolean }>(`select deleted_at is not null as weg from public.health_entries where owner_id = '${k.id}' and athlete_id = '${ids.Bea}'`)
      const vorDerFrist = zeilenBea().length
      vierzigTage(k, regel)
      const nachDerRegel = { zeilen: zeilenBea().length, vermerk: dokumente(k.id).some((d) => d.athlete_id === ids.Bea && d.deleted_at != null) }
      const x = wer === 'ein neues Gerät' ? await neu(browser, 'neues Gerät') : zwei
      if (x !== zwei) {
        await anmelden(x, k)
        await abgleichen(x)
      }
      await zurueckholen(x, pfad)
      await wechseln(x, 'Bea')
      const allein: unknown[] = []
      for (let i = 0; i < 2; i++) {
        await abgleichen(x)
        await schichtAbgleichen(x, phrase)
        allein.push({ server: await beasWerte(k, phrase), darf: await darf(x), anzeige: await zeigt(x) })
      }
      const drittes = await neu(browser, 'drittes Gerät')
      await anmelden(drittes, k)
      await abgleichen(drittes)
      await schichtAbgleichen(drittes, phrase)
      const beimDritten = (await labore(drittes)).Bea ?? []
      // Jetzt meldet sich das Gerät, das widerrufen hat.
      for (const y of [g, x, g, x]) {
        await abgleichen(y)
        await schichtAbgleichen(y, phrase)
      }
      const ende = { server: await beasWerte(k, phrase), darf: [await darf(x), await darf(g)], x: (await labore(x)).Bea ?? [], g: (await labore(g)).Bea ?? [], anzeige: await zeigt(x) }
      festhalten(nr, { vorDerFrist, nachDerRegel, allein, beimDritten, ende })
      expect(vorDerFrist, 'Ausgangslage: der Server trägt noch mehrere Zeilen').toBeGreaterThan(1)
      expect(nachDerRegel, 'Ausgangslage nach der Regel').toEqual({ zeilen: regel === 'entwurf' ? 0 : vorDerFrist, vermerk: true })
      for (const l of allein) expect.soft(l, 'ohne das widerrufende Gerät').toMatchObject({ server: [], darf: false, anzeige: { laborwerte: 0 } })
      expect.soft(beimDritten, 'auf einem dritten Gerät').toEqual([])
      expect(ende, 'mit dem widerrufenden Gerät').toMatchObject({ server: [], x: [], g: [], anzeige: { frage: 0, laborwerte: 0 } })
      expect(ende.darf.includes(true), 'die widerrufene Einwilligung gilt wieder').toBe(false)
    })

test.describe('alte App-Fassung daneben', () => {
  test.skip(process.env.REAL_FASSUNGEN !== '1', 'REAL_FASSUNGEN=1 fehlt: es braucht die Weiche (`weiche.mjs`) zwischen altem und neuem Bau')
  const aktualisieren = async (g: Geraet) => {
    await g.context.route(`${APP}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-fassung': 'neu' } }))
  }

  test('P3 die alte App führt die gelöschte Person noch und schickt sie wieder hinauf: das neue Gerät räumt sie wieder weg', async ({ browser }) => {
    const { k, g, phrase, ids } = await adaUndBea(browser, 'p3')
    const alt = await zweites(browser, k, phrase)
    // Beide waren alt und abgeglichen; jetzt wird eines aktualisiert, wie nach einer Auslieferung.
    await aktualisieren(g)
    await g.page.goto('/', { waitUntil: 'domcontentloaded' })
    await g.page.waitForTimeout(1_000)
    await wechseln(alt, 'Bea')
    await befund(alt, 55, '2026-09-02')
    await personLoeschen(g, 'Bea')
    await abgleichen(g)
    // Die alte App führte keinen gemeinsamen Stand: gleich nach dem Aktualisieren wird darum gefragt.
    const gefragt = (await konflikte(g)).length
    if (gefragt) await entscheiden(g, 'local')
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
    // Die alte App nimmt Dokumente der neuen Fassung nicht mehr an; ihr Abgleich darf darum offen bleiben.
    await abgleichen(alt, { warten: false })
    await schichtAbgleichen(alt, phrase)
    await schichtAbgleichen(g, phrase)
    const ende = { server: server(k, ids), neu: await labore(g), alt: await labore(alt), offenBeiAlt: (await konflikte(alt)).length }
    festhalten('p3', { gefragt, wiederDa, vonSelbst, nachSchicht, ende })
    // Mit dem Entwurf B der Architekturprüfung wird Nachgesendetes sofort zum Löschvermerk.
    if (sql(`select 1 from pg_proc where proname = 'begin_account_deletion'`).length) expect.soft(wiederDa, 'mit B lebt nichts wieder auf').toBe(0)
    else expect.soft(wiederDa, 'Ausgangslage: die alte App schickt sie wieder hinauf').toBeGreaterThan(0)
    expect.soft(vonSelbst, 'nach dem nächsten Start des neuen Geräts').toBe(0)
    expect.soft(ende.neu).toEqual({ Ada: [70] })
    expect(ende.server).toEqual({ Ada: 2, Bea: 0 })
  })

  test('P4 die alte App löscht die Person: das wirkt nur auf ihrem Gerät, das neue löscht sie danach überall', async ({ browser }) => {
    const { k, g: alt, phrase, ids } = await adaUndBea(browser, 'p4')
    const zwei = await zweites(browser, k, phrase, aktualisieren)
    // Die ausgelieferte App meldet eine gelöschte Person nie an den Server (`sync.ts` dort kennt nur Holen und Schreiben).
    await personLoeschen(alt, 'Bea')
    await abgleichen(alt)
    await alt.page.waitForTimeout(2_000)
    const gleich = { server: server(k, ids), alt: await labore(alt) }
    await personLoeschen(zwei, 'Bea')
    await abgleichen(zwei)
    if ((await konflikte(zwei)).length) await entscheiden(zwei, 'local')
    await zwei.page.waitForTimeout(3_000)
    await abgleichen(alt, { warten: false })
    await schichtAbgleichen(alt, phrase)
    await abgleichen(zwei)
    await schichtAbgleichen(zwei, phrase)
    const ende = { server: server(k, ids), zwei: await labore(zwei), alt: await labore(alt) }
    festhalten('p4', { gleich, ende })
    expect.soft(gleich.server, 'das Löschen in der alten App erreicht den Server nicht').toEqual({ Ada: 2, Bea: 3 })
    expect(ende).toMatchObject({ server: { Ada: 2, Bea: 0 }, zwei: { Ada: [70] } })
  })
})

for (const wann of ['vorher', 'während die Löschung hochgeht'] as const)
  test(`P10 Gerät 2 erfasst für Bea einen Befund (${wann}), Gerät 1 kennt ihn nicht und löscht Bea: der Befund verschwindet nicht still`, async ({ browser }) => {
    test.setTimeout(420_000)
    const { k, g, phrase, ids } = await adaUndBea(browser, 'p10')
    const zwei = await zweites(browser, k, phrase)
    await wechseln(zwei, 'Bea')
    await befund(zwei, 57, '2026-09-02')
    const erfasst = async () => {
      await schichtAbgleichen(zwei, phrase)
      return server(k, ids).Bea
    }
    g.netz = false
    const dort = wann === 'vorher' ? await erfasst() : null
    await personLoeschen(g, 'Bea')
    const halt = wann === 'vorher' ? null : await haltestelle(g, (r, u) => r.method() === 'PATCH' && u.pathname.endsWith('/athlete_documents') && (r.postData() ?? '').includes('deleted_at'))
    const seit = g.anfragen.length
    g.netz = true
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    let waehrend: number | null = null
    if (halt) {
      await halt.erreicht
      waehrend = await erfasst()
      halt.frei()
    }
    await ausgelaufen(g, seit)
    const nachLoeschung = { server: server(k, ids), fragenEins: (await konflikte(g)).length }
    for (const x of [zwei, g, zwei]) {
      await abgleichen(x)
      await schichtAbgleichen(x, phrase)
    }
    const fragen = [(await konflikte(g)).length, (await konflikte(zwei)).length]
    const ende = { server: server(k, ids), eins: await labore(g), zwei: await labore(zwei), fragen }
    const gesichert = await zwei.page.evaluate(() => Object.values(localStorage).some((x) => String(x).includes('"value":57')))
    festhalten(`p10-${wann === 'vorher' ? 'vorher' : 'waehrend'}`, { dort, waehrend, nachLoeschung, ende, gesichert })
    expect(dort ?? waehrend, 'Ausgangslage: der neue Befund stand auf dem Server, bevor die Löschung ankam').toBe(4)
    expect((ende.zwei.Bea ?? []).includes(57) || (ende.eins.Bea ?? []).includes(57) || fragen[0] + fragen[1] > 0, JSON.stringify(ende)).toBe(true)
  })
