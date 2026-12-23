import { expect, test, type Page } from '@playwright/test'
import { abgleichen, anmelden, bestand, geraet, konflikte, messen, tagebuch, type Geraet } from './geraet'
import { bestandSetzen, nachgleichen, speicher } from './handgriffe'
import { befund, gesundheit, neu, offen, schichtAbgleichen, schluesselAnlegen } from './schicht'
import { APP, dokumente, festhalten, konto, reihen, sql, type Konto } from './stack'

/**
 * Die Rückfallfassung (`cloud/b-rueckfall`): die neue App war ausgeliefert, dann kommt diese ältere, dann wieder die neue.
 * Nichts darf fehlen, weder auf dem Gerät noch auf dem Server. Hinter der Weiche: «alt» ist die Rückfallfassung, «neu» die
 * neue App. REAL_RUECKFALL=1 und REAL_RUECKFALL_BAUM (ihr Arbeitsbaum), OHNE REAL_FASSUNGEN. F5 stellt die Weiche für alle um: allein laufen lassen, ein Arbeiter.
 */
test.skip(process.env.REAL_RUECKFALL !== '1', 'REAL_RUECKFALL=1 und die Weiche fehlen')
/** Ein Gerät, auf dem es nur die Rückfallfassung gab: mit einem Bestand aus ihrem eigenen Schema. */
const aelteres = { altBaum: process.env.REAL_RUECKFALL_BAUM }
test.describe.configure({ mode: 'default' })
test.afterEach(async () => {
  await fetch(`${APP}/__fassung/alt`)
  for (const g of offen.splice(0)) await g.context.close()
})

const kopf = (r: Parameters<Parameters<Page['route']>[1]>[0]) => r.continue({ headers: { ...r.request().headers(), 'x-fassung': 'neu' } })
const neueApp = (g: Geraet) => g.context.route(`${APP}/**`, kopf)
const rueckfall = (g: Geraet) => g.context.unroute(`${APP}/**`)
const meldung = (page: Page) => page.getByTestId('newer-data')
/** Alles, was für dieses Konto im Konto steht, samt Nummern: ein Schreibzugriff fiele auf. */
const oben = (k: Konto) => ({ dokumente: dokumente(k.id), reihen: reihen(k.id), gesund: sql(`select * from public.health_entries where owner_id = '${k.id}' order by athlete_id, entry_id`) })
const werteOben = (k: Konto) => dokumente(k.id).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort((a, b) => a - b)
const hier = async (g: Geraet) => {
  const b = await bestand(g)
  return b ? { fassung: b.version, messungen: b.athletes.flatMap((a) => a.results.map((r) => Number(r.score))).sort((x, y) => x - y), tagebuch: b.athletes.flatMap((a) => a.diary.map((d) => d.weightKg)).filter((x) => x != null), labor: b.athletes.flatMap((a) => a.health.labs.map((l) => l.value)).sort((x, y) => x - y) } : null
}
const ALLES = { messungen: [3000, 3200], tagebuch: [71], labor: [48, 52] }

/** Mit der neuen App: 3000, Gewicht und Befund 48 abgeglichen, danach 3200 und Befund 52 ungesendet. */
async function genutzt(browser: Parameters<typeof neu>[0], nr: string, options: { serviceWorker?: boolean } = {}) {
  const k = await konto(nr)
  const g = await geraet(browser, 'A', options)
  offen.push(g)
  if (options.serviceWorker) await fetch(`${APP}/__fassung/neu`)
  else await neueApp(g)
  await anmelden(g, k)
  // Die Gesundheitsangaben öffnen sich erst mit einem Geburtsdatum.
  await bestandSetzen(g, { profile: { birthDate: '1990-05-01' } })
  await messen(g, 3000)
  await tagebuch(g, { gewicht: 71 })
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await befund(g, 48, '2026-03-02')
  const phrase = await schluesselAnlegen(g)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  g.netz = false
  await messen(g, 3200)
  await befund(g, 52, '2026-06-02')
  await g.page.waitForTimeout(3_000)
  expect(await hier(g), 'Ausgangslage').toMatchObject(ALLES)
  return { k, g, phrase }
}
/** Die Rückfallfassung mit Netz öffnen, auf mehreren Wegen. Zurück kommt, was sie anfragte und veränderte. */
async function rueckfallBenutzen(g: Geraet, k: Konto) {
  await g.page.goto('/icon-192.png')
  const vorher = { hier: await speicher(g.page), oben: oben(k) }
  g.netz = true
  const seit = g.anfragen.length
  const gesehen: boolean[] = []
  for (const weg of ['/', '/profil', '/tagebuch', '/tests/cooper_12min']) {
    await g.page.goto(weg, { waitUntil: 'domcontentloaded' })
    gesehen.push(await meldung(g.page).waitFor({ timeout: 10_000 }).then(() => true, () => false))
  }
  await g.page.waitForTimeout(8_000)
  g.netz = false
  await g.page.goto('/icon-192.png')
  const nachher = { hier: await speicher(g.page), oben: oben(k) }
  const geaendert = [...new Set([...Object.keys(vorher.hier), ...Object.keys(nachher.hier)])].filter((s) => vorher.hier[s] !== nachher.hier[s])
  return { gesehen, anfragen: g.anfragen.slice(seit).map((a) => a.was), geaendert, serverGleich: JSON.stringify(vorher.oben) === JSON.stringify(nachher.oben) }
}
const UNBERUEHRT = { gesehen: [true, true, true, true], anfragen: [], geaendert: [], serverGleich: true }
/** Wieder die neue App: alles abgleichen und nachsehen, was da ist. */
async function wiederNeu(g: Geraet, k: Konto, phrase: string) {
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(4_000)
  const gleich = await hier(g)
  // Ist auch die Anmeldung weg, steht dort die Startseite, vor und nach dem Anmelden.
  const start = async () => {
    await g.page.goto('/', { waitUntil: 'domcontentloaded' })
    const anlegen = g.page.getByRole('button', { name: 'Eigenen Bestand anlegen' })
    if (await anlegen.waitFor({ timeout: 5_000 }).then(() => true, () => false)) await anlegen.click()
    await g.page.waitForTimeout(2_000)
  }
  await start()
  if (await g.page.locator('input[type=password]').count()) {
    await anmelden(g, k)
    await start()
  }
  for (let i = 0; i < 2; i++) await nachgleichen(g)
  await schichtAbgleichen(g, phrase)
  return { gleich, hier: await hier(g), oben: { messungen: werteOben(k), tagebuch: reihen(k.id).filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => r.payload.weightKg), gesund: sql(`select 1 from public.health_entries where owner_id = '${k.id}' and deleted_at is null`).length }, fragen: (await konflikte(g)).length }
}
const VOLLSTAENDIG = { gleich: ALLES, hier: ALLES, oben: { messungen: [3000, 3200], tagebuch: [71], gesund: 3 }, fragen: 0 }

test('F1 angemeldet und mit Ungesendetem: die Rückfallfassung zeigt nur die Meldung, schreibt und sendet nichts, danach ist alles da', async ({ browser }) => {
  test.setTimeout(400_000)
  const { k, g, phrase } = await genutzt(browser, 'f1')
  await rueckfall(g)
  const dabei = await rueckfallBenutzen(g, k)
  await neueApp(g)
  const ende = await wiederNeu(g, k, phrase)
  festhalten('f1', { dabei, ende })
  expect.soft(dabei).toEqual(UNBERUEHRT)
  expect(ende).toMatchObject(VOLLSTAENDIG)
})

for (const [was, dazwischen] of [['nur der Bestand', true], ['alles', true], ['alles', false]] as const)
  test(`F2 im localStorage fehlt ${was}, die Zweitschrift ist da${dazwischen ? '' : ' (Gegenprobe: nur die neue App)'}: Meldung, nichts überschrieben, danach ist alles da`, async ({ browser }) => {
    test.setTimeout(400_000)
    const { k, g, phrase } = await genutzt(browser, 'f2')
    await rueckfall(g)
    await g.page.goto('/icon-192.png')
    await g.page.evaluate((alles) => (alles ? localStorage.clear() : localStorage.removeItem('kydon.data.v1')), was === 'alles')
    const dabei = dazwischen ? await rueckfallBenutzen(g, k) : UNBERUEHRT
    await neueApp(g)
    const ende = await wiederNeu(g, k, phrase)
    festhalten(`f2-${was === 'alles' ? 'alles' : 'bestand'}${dazwischen ? '' : '-gegenprobe'}`, { dabei, ende })
    expect.soft(dabei).toEqual(UNBERUEHRT)
    expect(ende).toMatchObject({ hier: ALLES, oben: VOLLSTAENDIG.oben })
  })

test('F3 zwei Reiter, im ersten läuft die neue App weiter, der zweite bekommt die Rückfallfassung: der erste arbeitet weiter, nichts geht verloren', async ({ browser }) => {
  test.setTimeout(400_000)
  const { k, g, phrase } = await genutzt(browser, 'f3')
  await g.page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await g.page.getByLabel(/^Distanz/).fill('3300')
  await rueckfall(g)
  const zwei = await g.context.newPage()
  await zwei.goto('/', { waitUntil: 'domcontentloaded' })
  const gesehen = await meldung(zwei).waitFor({ timeout: 10_000 }).then(() => true, () => false)
  await g.page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => (await hier(g))!.messungen).toContain(3300)
  await zwei.reload({ waitUntil: 'domcontentloaded' })
  const wieder = await meldung(zwei).waitFor({ timeout: 10_000 }).then(() => true, () => false)
  await zwei.waitForTimeout(3_000)
  const waehrend = await hier(g)
  await zwei.close()
  await neueApp(g)
  const ende = await wiederNeu(g, k, phrase)
  festhalten('f3', { gesehen, wieder, waehrend, ende })
  expect.soft([gesehen, wieder]).toEqual([true, true])
  expect(ende).toMatchObject({ hier: { ...ALLES, messungen: [3000, 3200, 3300] }, oben: { ...VOLLSTAENDIG.oben, messungen: [3000, 3200, 3300] } })
})

for (const zu of [false, true])
test(`F4 zwei Reiter, im ersten läuft die ältere Fassung mit altem Bestand, im zweiten startet die neue${zu ? ' und ist schon zu, wenn der erste speichert' : ''}: der erste überschreibt den neuen Bestand nicht`, async ({ browser }) => {
  test.setTimeout(400_000)
  const k = await konto(zu ? 'f4z' : 'f4')
  const g = await neu(browser, 'A', aelteres)
  await anmelden(g, k)
  await messen(g, 3000)
  const alt = await hier(g)
  await g.page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await g.page.getByLabel(/^Distanz/).fill('3100')
  const zwei = await g.context.newPage()
  await zwei.route(`${APP}/**`, kopf)
  await zwei.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await zwei.getByLabel(/^Distanz/).fill('3200')
  await zwei.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => (await hier(g))!.messungen).toContain(3200)
  const nachNeu = await hier(g)
  if (zu) await zwei.close()
  // Der erste Reiter ist noch offen und speichert jetzt mit dem alten Code.
  await g.page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await g.page.waitForTimeout(3_000)
  const nachAlt = await hier(g)
  if (zu) await neueApp(g)
  const naechster = zu ? await g.context.newPage() : zwei
  await g.page.close()
  g.page = naechster
  await naechster.goto('/', { waitUntil: 'domcontentloaded' })
  await naechster.waitForTimeout(4_000)
  const ende = await hier(g)
  if (!zu) await neueApp(g)
  await nachgleichen(g)
  const imKonto = werteOben(k)
  festhalten(zu ? 'f4-zu' : 'f4', { alt, nachNeu, nachAlt, ende, imKonto })
  expect.soft(imKonto, 'im Konto fehlt auch keine').toEqual([3000, 3100, 3200])
  expect(ende!.messungen, 'keine der drei Messungen fehlt').toEqual([3000, 3100, 3200])
})

test('F5 mit Service Worker: neue App, Rückfallfassung, neue App, jeweils wirklich ausgeliefert; jede kommt an, nichts fehlt', async ({ browser }) => {
  test.setTimeout(600_000)
  const { k, g, phrase } = await genutzt(browser, 'f5', { serviceWorker: true })
  await g.page.goto('/', { waitUntil: 'load' })
  await expect.poll(() => g.page.evaluate(() => navigator.serviceWorker.controller != null), { timeout: 60_000 }).toBe(true)
  await g.page.waitForTimeout(8_000)
  /** Öffnen, bis die Fassung da ist: so oft, wie jemand die App neu öffnen müsste. */
  const bis = async (da: () => Promise<boolean>, wie: 'öffnen' | 'Neu laden') => {
    const verlauf: string[] = []
    for (let i = 0; i < 6; i++) {
      const ist = await da()
      verlauf.push(ist ? 'da' : 'noch nicht')
      if (ist) return verlauf
      if (wie === 'Neu laden' && (await meldung(g.page).count())) await g.page.getByRole('button', { name: 'Neu laden' }).click()
      else {
        const context = g.page.context()
        await g.page.close()
        g.page = await context.newPage()
        await g.page.goto('/', { waitUntil: 'domcontentloaded' })
      }
      await g.page.waitForTimeout(12_000)
    }
    return verlauf
  }
  const zeigtMeldung = async () => (await meldung(g.page).count()) > 0
  await fetch(`${APP}/__fassung/alt`)
  const hin = await bis(zeigtMeldung, 'öffnen')
  await g.page.goto('/icon-192.png')
  const vorher = await speicher(g.page)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(5_000)
  const auch = await zeigtMeldung()
  await g.page.goto('/icon-192.png')
  const nachher = await speicher(g.page)
  const geaendert = [...new Set([...Object.keys(vorher), ...Object.keys(nachher)])].filter((s) => vorher[s] !== nachher[s])
  await fetch(`${APP}/__fassung/neu`)
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(12_000)
  const zurueck = await bis(async () => !(await zeigtMeldung()), 'Neu laden')
  // Hilft «Neu laden» nicht: kommt sie wenigstens, wenn die App geschlossen und neu geöffnet wird?
  const geschlossen = zurueck.at(-1) === 'da' ? [] : await bis(async () => !(await zeigtMeldung()), 'öffnen')
  const ende = (geschlossen.at(-1) ?? zurueck.at(-1)) === 'da' ? await wiederNeu(g, k, phrase) : null
  festhalten('f5', { hin, auch, geaendert, zurueck, geschlossen, ende })
  expect.soft(hin.at(-1), 'die Rückfallfassung kommt an').toBe('da')
  expect.soft(geaendert, 'sie schreibt nichts').toEqual([])
  expect.soft(zurueck.at(-1), 'die neue Fassung löst sie über «Neu laden» wieder ab').toBe('da')
  expect(ende).toMatchObject(VOLLSTAENDIG)
})

test('F6 ein leeres Gerät mit der Rückfallfassung meldet sich an einem Konto der neuen App an und misst: das Konto behält alles', async ({ browser }) => {
  test.setTimeout(400_000)
  const { k, g, phrase } = await genutzt(browser, 'f6')
  const vorher = { werte: werteOben(k), oben: oben(k) }
  const leer = await neu(browser, 'leeres Gerät', aelteres)
  await anmelden(leer, k)
  await messen(leer, 3300)
  await tagebuch(leer, { gewicht: 80 }, 1)
  leer.netz = true
  await leer.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const knopf = leer.page.getByRole('button', { name: 'Synchronisierung einschalten' }).or(leer.page.getByRole('button', { name: 'Jetzt abgleichen' })).first()
  await knopf.click()
  await leer.page.waitForTimeout(8_000)
  leer.netz = false
  const beiLeer = { hier: await hier(leer), sagt: (await leer.page.locator('main').innerText()).slice(-900) }
  const danach = { werte: werteOben(k), reihen: reihen(k.id).filter((r) => !r.deleted_at).map((r) => [r.kind, r.payload.weightKg ?? null]) }
  const ende = await wiederNeu(g, k, phrase)
  await neueApp(leer)
  await nachgleichen(leer)
  await nachgleichen(leer)
  const leerNeu = { hier: await hier(leer), fragen: (await konflikte(leer)).length, werte: werteOben(k) }
  festhalten('f6', { vorher: vorher.werte, beiLeer, danach, ende, leerNeu })
  expect.soft(danach.werte, 'im Konto fehlt nichts').toEqual(expect.arrayContaining(vorher.werte))
  expect.soft(ende.hier!.messungen).toEqual(expect.arrayContaining([3000, 3200]))
  expect.soft(ende.hier!.labor).toEqual([48, 52])
  expect(leerNeu.hier!.messungen, 'die Messung vom leeren Gerät ist auch nicht weg').toContain(3300)
})

test('F7 der Bestand steht nur in der Zweitschrift, und die Datenbank des Browsers antwortet erst nach fünf Sekunden: nichts wird überschrieben', async ({ browser }) => {
  test.setTimeout(400_000)
  const { k, g, phrase } = await genutzt(browser, 'f7')
  await rueckfall(g)
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(() => localStorage.removeItem('kydon.data.v1'))
  // Nur das erste Öffnen ist langsam, wie nach dem Aufwachen eines Telefons.
  await g.page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB)
    let erstes = true
    indexedDB.open = (...args: Parameters<typeof open>) => {
      const anfrage = open(...args)
      if (!erstes) return anfrage
      erstes = false
      Object.defineProperty(anfrage, 'onsuccess', { set: (f: (e: Event) => void) => anfrage.addEventListener('success', (e) => setTimeout(() => f.call(anfrage, e), 5_000)) })
      return anfrage
    }
  })
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await g.page.waitForTimeout(15_000)
  const sah = { meldung: await meldung(g.page).count(), text: (await g.page.locator('body').innerText()).slice(0, 200), bestand: await hier(g) }
  const zweite = await g.context.newPage()
  await g.page.close()
  g.page = zweite
  await neueApp(g)
  const ende = await wiederNeu(g, k, phrase)
  festhalten('f7', { sah, ende })
  expect.soft(sah.meldung, 'die Meldung, auch wenn es dauert').toBe(1)
  expect(ende).toMatchObject({ hier: ALLES, oben: VOLLSTAENDIG.oben })
})
