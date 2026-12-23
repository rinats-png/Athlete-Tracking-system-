import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, bestand, korrigieren, konflikte, loeschen, messen, tagebuch, ungesendet, werte, type Geraet } from './geraet'
import { bestandSetzen, fundstellen, nachgleichen, speicher } from './handgriffe'
import { befund, befunde, befundLoeschen, gesundheit, neu, offen, schichtAbgleichen, schluesselAnlegen, serverLabor } from './schicht'
import { bEin, bWeg, ENTWURF_B } from './entwurf-b'
import { APP, festhalten, konto, sql, type Konto, type Zeile } from './stack'

/**
 * Die Reihenfolge einer Auslieferung, mit der App geprüft: erst die Datenbank, dann die App, und zurück.
 *
 *   ALT  die ausgelieferte App, einmal gegen den ausgelieferten Stand der Datenbank, einmal gegen den mit den
 *        sechs Migrationen vom 22.12.: dieselben Handgriffe, dasselbe Ergebnis
 *   NEU  die neue App gegen eine Datenbank, der die sechs noch fehlen, danach wird eingespielt
 *   R    die neue App war ausgeliefert, dann kommt die alte wieder
 *
 * Schaltet die Datenbank des Stapels um und läuft deshalb ALLEIN, mit einem Arbeiter. Braucht EINSPIEL_DIR
 * (Verzeichnis mit `offene_migrationen.sql` und `rueckweg.sql`), REAL_FASSUNGEN=1, die Weiche und REAL_ALT_BAUM.
 */
const DIR = process.env.EINSPIEL_DIR
test.skip(!DIR || process.env.REAL_FASSUNGEN !== '1' || !process.env.REAL_ALT_BAUM, 'EINSPIEL_DIR, REAL_FASSUNGEN=1 und REAL_ALT_BAUM fehlen')
test.describe.configure({ mode: 'default' })

const psql = (...args: string[]) => void execFileSync('psql', [process.env.REAL_DB_URL!, '-qAtX', '-v', 'ON_ERROR_STOP=1', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const istNeu = () => sql(`select 1 from pg_proc where proname = 'push_series'`).length > 0
/** `ohne`: der ausgelieferte Stand, auch ohne das, was der Rückweg absichtlich stehen lässt. */
function server(stand: 'ohne' | 'mit') {
  if (stand === 'mit') {
    psql('-f', `${DIR}/offene_migrationen.sql`)
    // Mit ENTWURF_B zusätzlich der Entwurf der Architekturprüfung, immer zuletzt.
    if (ENTWURF_B) bEin()
  } else {
    bWeg()
    if (istNeu()) psql('-f', `${DIR}/rueckweg.sql`)
    psql('-c', `drop table if exists public.sync_revisions; alter table public.sensitive_consents drop column if exists cleared_withdrawal; alter table public.accounts drop constraint if exists accounts_self_testing_coach; alter table public.accounts drop column if exists self_testing; notify pgrst, 'reload schema'`)
  }
  expect(istNeu()).toBe(stand === 'mit')
  // Die Schnittstelle liest ihr Verzeichnis neu ein.
  execFileSync('sleep', ['4'])
}
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
test.afterAll(() => {
  if (DIR) server('mit')
})

const neueApp = (g: Geraet) => g.context.route(`${APP}/**`, (r) => r.continue({ headers: { ...r.request().headers(), 'x-fassung': 'neu' } }))
const alteApp = (g: Geraet) => g.context.unroute(`${APP}/**`)
const bau = (g: Geraet) => g.page.evaluate(() => document.querySelector<HTMLScriptElement>('script[type=module]')?.src)
// Ohne die Spalte `revision`: vor dem Einspielen gibt es sie nicht.
const dokumente = (id: string) => sql<{ deleted_at: string | null; schema_version: number; document: { results?: Zeile[] } }>(`select deleted_at, schema_version, document from public.athlete_documents where owner_id = '${id}'`)
const reihen = (id: string) => sql<{ kind: string; deleted_at: string | null; payload: Zeile }>(`select kind, deleted_at, payload from public.athlete_series where owner_id = '${id}' order by day`)
const oben = (k: Konto) => ({
  messungen: dokumente(k.id).filter((d) => !d.deleted_at).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort((a, b) => a - b),
  tagebuch: reihen(k.id).filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => r.payload.weightKg),
  personen: dokumente(k.id).map((d) => (d.deleted_at ? 'gelöscht' : 'da')).sort(),
})
const hier = async (g: Geraet) => ({
  fassung: (await bestand(g)).version,
  messungen: (await bestand(g)).athletes.flatMap((a) => a.results.map((r) => Number(r.score))).sort((a, b) => a - b),
  tagebuch: (await aktiver(g)).diary.map((d) => d.weightKg).filter((x) => x != null),
  personen: (await bestand(g)).athletes.length,
})
/** Was die App im Profil und auf der Startseite über den Abgleich sagt. */
async function sagt(g: Geraet) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(4_000)
  const feld = g.page.getByTestId('sync-panel')
  const profil = (await feld.count()) ? (await feld.innerText()).slice(0, 700) : null
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(2_000)
  const hinweis = g.page.getByTestId('sync-attention')
  return { profil, hinweis: (await hinweis.count()) ? await hinweis.first().innerText() : null, start: (await g.page.locator('main').innerText()).slice(0, 400) }
}
async function zweitePerson(g: Geraet) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  // Mehrere Personen führt nur, wer als Trainer arbeitet; die alte App übernimmt die Rolle nicht vom Konto.
  await g.page.getByRole('radio', { name: 'Trainer', exact: true }).click()
  await g.page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
  await g.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea')
  await expect.poll(async () => (await bestand(g)).athletes.length).toBe(2)
}
async function personLoeschen(g: Geraet) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const zeile = g.page.getByRole('listitem').filter({ has: g.page.getByRole('textbox', { name: 'Name von Bea', exact: true }) })
  await zeile.getByRole('button', { name: 'Athlet löschen' }).click()
  await zeile.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await bestand(g)).athletes.length).toBe(1)
}

/** Messen, speichern, abgleichen, korrigieren, löschen, Laborwerte, eine Person: alles, was die alte App schreibt. */
async function alterAlltag(browser: Parameters<typeof neu>[0], nr: string, mitten?: () => void) {
  const k = await konto(nr, 'coach')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  await bestandSetzen(a, { name: 'Ada', profile: { birthDate: '1990-05-01' } })
  // Die zuerst Gemessene wird gelöscht: die unterste Zeile liegt in der alten App unter der Navigation.
  const weg = await messen(a, 3111)
  await messen(a, 3000)
  await tagebuch(a, { gewicht: 71 })
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  const start = { oben: oben(k), a: await hier(a), b: await hier(b) }
  // Beide arbeiten ohne Netz weiter; in `mitten` ändert sich die Datenbank darunter.
  const korrigiert = await messen(b, 3222)
  await loeschen(a, weg)
  mitten?.()
  await abgleichen(a)
  await abgleichen(b)
  await korrigieren(b, korrigiert, 3223)
  await tagebuch(b, { gewicht: 72 }, 1)
  await abgleichen(b)
  await abgleichen(a)
  const danach = { oben: oben(k), a: await hier(a), b: await hier(b), fragen: [(await konflikte(a)).length, (await konflikte(b)).length] }
  await gesundheit(a)
  await a.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await befund(a, 48, '2026-03-02')
  await befund(a, 52, '2026-06-02')
  const phrase = await schluesselAnlegen(a)
  await schichtAbgleichen(a, phrase)
  await abgleichen(b)
  await schichtAbgleichen(b, phrase)
  const labor = { oben: (await serverLabor(k, phrase)).lebend, b: await befunde(b) }
  await befundLoeschen(b, 48)
  await schichtAbgleichen(b, phrase)
  await zweitePerson(a)
  await abgleichen(a)
  const mitBea = oben(k).personen
  await personLoeschen(a)
  await abgleichen(a)
  const ende = { oben: oben(k), a: await hier(a), b: await hier(b), laborA: await befunde(a), laborB: await befunde(b), mitBea }
  return { k, a, b, start, danach, labor, ende }
}
const ohneKennung = ({ start, danach, labor, ende }: Awaited<ReturnType<typeof alterAlltag>>) => ({ start, danach, labor, ende })

test('ALT1 die ausgelieferte App verhält sich mit den sechs Migrationen genauso wie ohne sie', async ({ browser }) => {
  test.setTimeout(900_000)
  server('ohne')
  const ohne = ohneKennung(await alterAlltag(browser, 'alt1a'))
  server('mit')
  const mit = ohneKennung(await alterAlltag(browser, 'alt1b'))
  festhalten('alt1', { ohne, mit })
  expect(mit).toEqual(ohne)
  expect(mit.start.a, 'die Prüfung misst überhaupt etwas').toMatchObject({ messungen: [3000, 3111], tagebuch: [71] })
  expect(mit.danach.oben.messungen).toEqual(ohne.danach.oben.messungen)
})

test('ALT2 eingespielt, während zwei Geräte mit der ausgelieferten App Ungesendetes haben: nichts geht verloren', async ({ browser }) => {
  test.setTimeout(900_000)
  server('ohne')
  const vergleich = ohneKennung(await alterAlltag(browser, 'alt2a'))
  const mitten = ohneKennung(await alterAlltag(browser, 'alt2b', () => server('mit')))
  festhalten('alt2', { vergleich, mitten })
  expect(mitten).toEqual(vergleich)
})

for (const [nr, vorherAlt, zuerst] of [[1, false, 'App'], [2, true, 'App'], [3, true, 'Datenbank']] as const) {
  test(`NEU${nr} zuerst die ${zuerst} ausgeliefert, ${vorherAlt ? 'Konto und Geräte liefen vorher mit der alten' : 'neues Konto'}: nichts verloren, am Ende kommt alles an`, async ({ browser }) => {
    test.setTimeout(900_000)
    server('ohne')
    const k = await konto(`neu${nr}`)
    const a = await neu(browser, 'A')
    const b = await neu(browser, 'B')
    let weg: string
    if (vorherAlt) {
      await anmelden(a, k)
      await messen(a, 3000)
      weg = await messen(a, 3111)
      await abgleichen(a)
      await anmelden(b, k)
      await abgleichen(b)
      expect(await werte(b), 'Ausgangslage').toEqual([3000, 3111])
      if (zuerst === 'Datenbank') server('mit')
      for (const g of [a, b]) await neueApp(g)
    } else {
      for (const g of [a, b]) {
        await neueApp(g)
        await anmelden(g, k)
      }
      await messen(a, 3000)
      weg = await messen(a, 3111)
      await nachgleichen(a)
    }
    // Weiterarbeiten, als wäre nichts.
    await loeschen(a, weg)
    await tagebuch(a, { gewicht: 71 })
    await messen(b, 3222)
    for (const g of [a, b, a]) await nachgleichen(g)
    const davor = { oben: oben(k), a: await hier(a), b: await hier(b), sagtA: await sagt(a), sagtB: await sagt(b), anfragen: a.anfragen.slice(-14).map((x) => `${x.was} ${x.status}`) }
    // Weiter messen geht auch danach noch.
    a.netz = false
    await messen(a, 3333)
    server('mit')
    for (const g of [a, b, a, b]) await nachgleichen(g)
    const danach = { oben: oben(k), a: await hier(a), b: await hier(b), fragen: [await konflikte(a), await konflikte(b)], gesichert: [(await ungesendet(a)).length, (await ungesendet(b)).length], sagt: await sagt(a) }
    festhalten(`neu${nr}`, { davor, danach })
    if (zuerst === 'App') {
      expect.soft(davor.a.messungen, 'A vor dem Einspielen').toEqual([3000])
      expect.soft(davor.b.messungen, 'B vor dem Einspielen').toEqual(vorherAlt ? [3000, 3111, 3222] : [3222])
      expect.soft(davor.oben.messungen, 'der Server bleibt, wie er war').toEqual(vorherAlt ? [3000, 3111] : [])
    }
    expect.soft(danach.a.messungen, 'A am Ende').toEqual([3000, 3222, 3333])
    // Die alte App kennt keine Löschvermerke: nach dem Wechsel darf die neue nach der gelöschten Messung fragen, aber nichts still tun.
    const gefragt = danach.fragen.flat().map((c) => c.id)
    expect.soft(gefragt, 'gefragt wird höchstens nach der gelöschten Messung').toEqual(gefragt.length ? [weg] : [])
    const ohneWeg = (w: number[]) => w.filter((x) => x !== 3111)
    expect.soft(ohneWeg(danach.b.messungen), 'B am Ende').toEqual([3000, 3222, 3333])
    expect.soft(ohneWeg(danach.oben.messungen), 'Server am Ende').toEqual([3000, 3222, 3333])
    if (!gefragt.length) expect.soft([...danach.b.messungen, ...danach.oben.messungen], 'ungefragt bleibt sie gelöscht').not.toContain(3111)
    expect.soft(danach.b.tagebuch).toEqual([71])
  })
}

/** Die Ersteinrichtung der alten App auf dem kürzesten Weg durchlaufen, wie jemand, der seine Daten sucht. */
async function einrichten(g: Geraet) {
  const { page } = g
  const weiter = page.getByRole('button', { name: 'Weiter' })
  await weiter.click()
  await page.getByRole('button', { name: /Für mich selbst/ }).click()
  await weiter.click()
  await page.getByRole('radio', { name: 'Männlich' }).click()
  await page.getByLabel('Geburtsdatum').fill('1996-04-12')
  await page.getByLabel(/Körpergrösse/).fill('182')
  await page.getByLabel(/Körpergewicht/).fill('81')
  await weiter.click()
  await page.getByRole('button', { name: /^Marathon/ }).click()
  await weiter.click()
  for (const name of ['Überspringen', 'Überspringen', 'Weiter', 'Überspringen', 'Ersten Termin anlegen']) await page.getByRole('button', { name }).click()
  await expect(page.locator('main')).toBeVisible()
}

for (const nutzung of ['nur geöffnet', 'eingerichtet und gemessen'] as const)
  test(`R1 die neue App war ausgeliefert, dann kommt die alte wieder und wird ${nutzung}: auf dem Gerät geht nichts verloren, der Server bleibt`, async ({ browser }) => {
    test.setTimeout(900_000)
    server('mit')
    const k = await konto('r1')
    const a = await neu(browser, 'A')
    await anmelden(a, k)
    await messen(a, 3000)
    await abgleichen(a)
    await neueApp(a)
    await messen(a, 3100)
    await tagebuch(a, { gewicht: 71 })
    await nachgleichen(a)
    a.netz = false
    // Mit der neuen App gemessen und noch nicht gesendet, wenn die alte zurückkommt.
    await messen(a, 3200)
    const vorher = { oben: oben(k), fassungen: dokumente(k.id).map((d) => d.schema_version), a: await hier(a) }
    const neuerBau = await bau(a)
    const bild = async () => ({ ...(await hier(a)), text: (await a.page.locator('body').innerText()).slice(0, 300) })
    await alteApp(a)
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    expect(await bau(a), 'jetzt läuft wirklich die alte App').not.toBe(neuerBau)
    await a.page.waitForTimeout(4_000)
    const ohneNetz = await bild()
    a.netz = true
    await a.page.reload({ waitUntil: 'domcontentloaded' })
    await a.page.waitForTimeout(15_000)
    const mitNetz = { a: await bild(), oben: oben(k), fassungen: dokumente(k.id).map((d) => d.schema_version) }
    let genutzt: unknown = null
    if (nutzung !== 'nur geöffnet') {
      await einrichten(a)
      // Mit dem Termin aus der Einrichtung führt das Speichern in den Testtag statt auf die Ergebnisseite.
      await a.page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
      await a.page.getByLabel(/^Distanz/).fill('3300')
      await a.page.getByRole('button', { name: 'Ergebnis speichern' }).click()
      await expect.poll(async () => (await hier(a)).messungen).toContain(3300)
      await abgleichen(a, { warten: false })
      genutzt = { a: await bild(), oben: oben(k), fassungen: dokumente(k.id).map((d) => d.schema_version) }
    }
    a.netz = false
    // Wo steht die ungesendete Messung noch? Auch die Zweitschrift zählt.
    const wo = fundstellen(await speicher(a.page), '3200')
    await neueApp(a)
    for (let i = 0; i < 2; i++) await nachgleichen(a)
    const ende = { oben: oben(k), a: await hier(a), fragen: (await konflikte(a)).length, wo: fundstellen(await speicher(a.page), '3200') }
    festhalten(`r1-${nutzung === 'nur geöffnet' ? 'offen' : 'genutzt'}`, { vorher, ohneNetz, mitNetz, genutzt, wo, ende })
    expect(vorher, 'Ausgangslage').toMatchObject({ oben: { messungen: [3000, 3100], tagebuch: [71] }, a: { messungen: [3000, 3100, 3200] } })
    expect.soft(oben(k).messungen, 'auf dem Server ist nichts verschwunden').toEqual(expect.arrayContaining([3000, 3100]))
    expect.soft(oben(k).tagebuch, 'auch das Tagebuch nicht').toEqual([71])
    expect(ende.a.messungen, 'die ungesendete Messung ist wieder da').toEqual(expect.arrayContaining([3000, 3100, 3200]))
  })

test('R2 Datenbank zurückgenommen und wieder eingespielt, die neue App bleibt auf zwei Geräten: kein Stand wird übersprungen', async ({ browser }) => {
  test.setTimeout(900_000)
  server('mit')
  const k = await konto('r2')
  const [a, b] = [await neu(browser, 'A'), await neu(browser, 'B')]
  for (const g of [a, b]) {
    await neueApp(g)
    await anmelden(g, k)
  }
  await messen(a, 3000)
  const weg = await messen(a, 3111)
  await tagebuch(a, { gewicht: 71 })
  for (const g of [a, b]) await nachgleichen(g)
  expect(await werte(b), 'Ausgangslage').toEqual([3000, 3111])
  // Nur der ausgelieferte Rückweg, ohne die Reste zu entfernen.
  psql('-f', `${DIR}/rueckweg.sql`)
  execFileSync('sleep', ['4'])
  await loeschen(a, weg)
  await messen(b, 3222)
  for (const g of [a, b]) await nachgleichen(g)
  const zurueck = { oben: oben(k), a: await hier(a), b: await hier(b) }
  server('mit')
  for (const g of [a, b, a, b]) await nachgleichen(g)
  const ende = { oben: oben(k), a: await hier(a), b: await hier(b), fragen: [await konflikte(a), await konflikte(b)] }
  festhalten('r2', { zurueck, ende })
  expect.soft(zurueck.b.messungen).toEqual([3000, 3111, 3222])
  expect(ende).toMatchObject({ oben: { messungen: [3000, 3222], tagebuch: [71] }, a: { messungen: [3000, 3222] }, b: { messungen: [3000, 3222], tagebuch: [71] }, fragen: [[], []] })
})
