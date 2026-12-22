import { expect, test, type Page, type Request } from '@playwright/test'
import { abgleichen, abmelden, aktiver, anmelden, bestand, geraet, geraetKurz, messen, ruhe, syncStand, tagebuch, type Geraet } from './geraet'
import { emptyData } from '../../src/lib/store/schema'
import { API, ausfuehren, dbKurz, dokumente, festhalten, konto, reihen, rpc, sql, type Konto } from './stack'

/**
 * Dauerhafte Regressionsfälle «falsches Konto, stiller Verlust, stille Rückkehr»
 * gegen den echten lokalen Stack: F1 und F2 (docs/sprint/ABNAHME-ABGLEICH-BROWSER.md),
 * Nr. 1, 2, 6 und 10 (docs/sprint/GEGENPRUEFUNG-ABGLEICH.md).
 *
 * Jeder Fall sichert zuerst die Ausgangslage, handelt dann und prüft, was der
 * Mensch erwarten darf — an der Datenbank UND am Gerät. Wie eine Korrektur das
 * erreicht (fragen, sichern, behalten), bleibt offen.
 */

const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) {
    expect.soft(g.fremd, `${g.name}: keine Adresse ausser 127.0.0.1`).toEqual([])
    await g.context.close()
  }
})

const neu = async (...args: Parameters<typeof geraet>) => {
  const g = await geraet(...args)
  offen.push(g)
  return g
}

async function stand(nr: string, k: Konto[], geraete: Geraet[], dazu: object = {}) {
  festhalten(nr, { datenbank: Object.fromEntries(k.map((x) => [x.email.split('.')[0], dbKurz(x.id)])), geraete: await Promise.all(geraete.map(geraetKurz)), ...dazu })
}

const dbWerte = (owner: string) => dokumente(owner).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort((a, b) => a - b)
const zeilen = (owner: string) => ({ dokumente: dokumente(owner), reihen: reihen(owner) })
const dbText = (owner: string) => JSON.stringify(zeilen(owner))

// --- Haltestellen und Leitung --------------------------------------------------------

/**
 * Nur die Datenwege sperren, die Anmeldung bleibt erreichbar: so kommt vor dem
 * Abmelden sicher nichts mehr beim Dienst an, egal wann der Zeitgeber feuert.
 */
async function datenweg(g: Geraet) {
  const weg = { gesperrt: false }
  await g.context.route(`${API}/rest/**`, (route) => (weg.gesperrt ? route.abort('internetdisconnected') : route.fallback()))
  return weg
}

/** Die erste passende Anfrage DIESES Reiters (`g.page`) an den Dienst festhalten, bis `frei()` gerufen wird. */
async function haltestelle(g: Geraet, trifft: (req: Request, url: URL) => boolean) {
  let erreicht!: () => void
  let frei!: () => void
  const da = new Promise<void>((r) => (erreicht = r))
  const los = new Promise<void>((r) => (frei = r))
  let scharf = true
  await g.context.route(`${API}/**`, async (route) => {
    const req = route.request()
    if (scharf && req.method() !== 'OPTIONS' && req.frame().page() === g.page && trifft(req, new URL(req.url()))) {
      scharf = false
      erreicht()
      await los
    }
    await route.fallback()
  })
  return { erreicht: da, frei }
}

/** Warten, bis kein Abgleich mehr läuft oder ansteht (die Sperre des Abgleichs ist frei). */
async function laufZuEnde(page: Page) {
  await expect
    .poll(() => page.evaluate(async () => {
      const q = await navigator.locks.query()
      return [...(q.held ?? []), ...(q.pending ?? [])].filter((l) => l.name === 'kydon-sync').length
    }), { timeout: 40_000, message: 'kein Abgleich mehr unterwegs' })
    .toBe(0)
}

/** «Jetzt abgleichen» anstossen, ohne auf ein Ergebnis zu warten. */
async function anstossen(g: Geraet) {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
}

/**
 * Warten, bis nach `seit` Anfragen überhaupt wieder etwas hinausging und danach
 * Ruhe ist. `ruhe()` allein kehrt nach einer Pause sofort zurück.
 */
async function ausgelaufen(g: Geraet, seit: number) {
  await expect.poll(() => g.anfragen.length, { timeout: 20_000 }).toBeGreaterThan(seit).catch(() => {})
  await ruhe(g, 3_000, 40_000)
  await laufZuEnde(g.page)
}

/**
 * Abgleichen, so weit die Oberfläche es zulässt: eine Korrektur darf hier
 * zurückfragen oder den Lauf anhalten, deshalb wird kein Erfolg verlangt.
 */
async function nachgleichen(g: Geraet) {
  g.netz = true
  const vorher = g.anfragen.length
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const knopf = g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' })
  const da = await knopf.waitFor({ timeout: 20_000 }).then(() => true, () => false)
  // Erst den Abgleich beim Laden abwarten, dann ausdrücklich noch einen.
  await ausgelaufen(g, vorher)
  if (!da) return
  const dann = g.anfragen.length
  await knopf.click({ timeout: 10_000 }).catch(() => {})
  await ausgelaufen(g, dann)
}

// --- Gerätespeicher ------------------------------------------------------------------

/** Alles, was die App auf dem Gerät liegen hat: localStorage und jede IndexedDB-Ablage, je Schlüssel als Text. */
const speicher = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(async () => {
    const out: Record<string, string> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!
      out[`local:${k}`] = localStorage.getItem(k) ?? ''
    }
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((ok, nein) => {
        const o = indexedDB.open(name!)
        o.onsuccess = () => ok(o.result)
        o.onerror = () => nein(o.error)
      })
      for (const store of Array.from(db.objectStoreNames)) {
        const eintraege = await new Promise<[IDBValidKey, unknown][]>((ok) => {
          const liste: [IDBValidKey, unknown][] = []
          const c = db.transaction(store).objectStore(store).openCursor()
          c.onsuccess = () => {
            if (!c.result) return ok(liste)
            liste.push([c.result.key, c.result.value])
            c.result.continue()
          }
        })
        for (const [k, v] of eintraege) out[`idb:${store}/${String(k)}`] = JSON.stringify(v) ?? ''
      }
      db.close()
    }
    return out
  })

/** Die Ablagen, in denen `marke` vorkommt. */
const fundstellen = (alles: Record<string, string>, marke: string) => Object.keys(alles).filter((k) => alles[k].includes(marke))

/** Den Bestand auf dem Gerät ändern, wo die Oberfläche dafür zu umständlich ist. Lädt neu. */
async function bestandSetzen(g: Geraet, patch: { profile?: Record<string, unknown>; name?: string; notes?: string }) {
  g.netz = false
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((p) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = d.athletes.find((x: { id: string }) => x.id === d.activeAthleteId)
    if (p.name != null) a.name = p.name
    if (p.notes != null) a.notes = p.notes
    Object.assign(a.profile, p.profile ?? {})
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, patch)
}

// =============================================================================
// F1 / Szenario 21: Abmelden (Bestand bleibt) und wieder anmelden im Team

const TEAM_NAME = 'Teamathletin Quitte'
const TEAM_NOTIZ = 'TEAMNOTIZ-Quitte'

/** Inhaber mit Teamathlet, Trainer tritt bei; auf dem Trainergerät liegt eine noch nicht gesendete Messung (3333). */
async function teamAbgemeldet(browser: Parameters<typeof geraet>[0], nr: string) {
  const inhaber = await konto(`${nr}t`, 'coach')
  const trainer = await konto(`${nr}c`, 'coach')
  // Freischaltungen schreibt nur der Server (Regel 5): hier per SQL gesät.
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  const a = await neu(browser, 'Inhaber')
  await anmelden(a, inhaber)
  await bestandSetzen(a, { name: TEAM_NAME })
  await messen(a, 3000)
  await tagebuch(a, { notiz: TEAM_NOTIZ })
  await abgleichen(a)
  expect((await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })).status).toBeLessThan(300)
  const code = (await rpc(inhaber.token, 'create_team_invite')).body as string

  const c = await neu(browser, 'Trainer')
  const weg = await datenweg(c)
  await anmelden(c, trainer)
  await c.page.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
  await c.page.getByRole('button', { name: 'Beitreten', exact: true }).click()
  await expect.poll(() => sql(`select 1 from public.team_members where user_id = '${trainer.id}'`).length, { timeout: 30_000, message: 'Mitglied im Team' }).toBe(1)
  // Wie in `team()` von abgleich.real.ts: die Bestätigung abwarten, ohne sie zu verlangen.
  await expect(c.page.getByTestId('team-joined')).toBeVisible().catch(() => {})
  await ruhe(c)
  await abgleichen(c)
  expect((await aktiver(c)).name, 'der Teambestand ist da').toBe(TEAM_NAME)

  // Ab hier erreicht nichts mehr den Bestand beim Dienst: 3333 bleibt ungesendet.
  weg.gesperrt = true
  await messen(c, 3333)
  await abmelden(c)
  expect(dbWerte(inhaber.id), 'Ausgangslage im Team').toEqual([3000])
  expect(dbText(inhaber.id)).toContain(TEAM_NOTIZ)
  expect(zeilen(trainer.id), 'Ausgangslage: eigenes Konto des Trainers leer').toEqual({ dokumente: [], reihen: [] })
  expect((await aktiver(c)).results.map((r) => r.score).sort(), 'Abmelden lässt den Bestand da').toEqual([3000, 3333])
  return { inhaber, trainer, a, c, weg }
}

for (const entfernt of [false, true])
  test(`21${entfernt ? 'b-team' : 'a'} Trainer meldet sich ab und wieder an${entfernt ? ', inzwischen aus dem Team entfernt' : ', weiter im Team'}: nichts vom Team im eigenen Konto`, async ({ browser }) => {
    const { inhaber, trainer, a, c, weg } = await teamAbgemeldet(browser, entfernt ? 'k21b' : 'k21a')
    if (entfernt) expect((await rpc(inhaber.token, 'remove_team_member', { p_user_id: trainer.id })).status).toBeLessThan(300)
    weg.gesperrt = false
    await anmelden(c, trainer)
    await nachgleichen(c)
    await nachgleichen(c)
    const alles = await speicher(c.page)
    const geraetStand = await bestand(c)
    await stand(entfernt ? '21-entfernt' : '21-im-team', [inhaber, trainer], [a, c], { sync: await syncStand(c), mit3333: fundstellen(alles, '3333') })

    const eigen = zeilen(trainer.id)
    expect.soft(
      {
        dokumente: eigen.dokumente.map((d) => `${d.athlete_id} ${String(d.document.name ?? '')} ${(d.document.results ?? []).map((r) => r.score).join(',')}`),
        reihen: eigen.reihen.map((r) => `${r.athlete_id} ${r.kind} ${String(r.payload.note ?? '')}`),
      },
      'im eigenen Konto des Trainers steht Teambestand (kein Athlet, kein Dokument, keine Zeile erwartet)',
    ).toEqual({ dokumente: [], reihen: [] })
    expect.soft(dbWerte(inhaber.id), 'im Teambestand fehlt Gesendetes').toContain(3000)
    expect.soft(dbText(inhaber.id), 'im Teambestand fehlt die Notiz').toContain(TEAM_NOTIZ)
    if (entfernt) {
      const noch = JSON.stringify(geraetStand)
      expect.soft([TEAM_NAME, TEAM_NOTIZ].filter((m) => noch.includes(m)), 'Teamdaten liegen nach dem Entfernen noch im Bestand des Geräts').toEqual([])
      // Gesendetes darf nirgends mehr liegen (auch nicht in Zweitschrift oder Sicherung).
      expect.soft(fundstellen(alles, TEAM_NOTIZ), 'gesendete Teamdaten liegen noch auf dem Gerät').toEqual([])
      expect.soft(fundstellen(alles, '3333').length, 'die ungesendete Messung ist weder gesichert noch da').toBeGreaterThan(0)
    } else {
      const da = dbWerte(inhaber.id).includes(3333) || Object.values(alles).some((v) => v.includes('3333'))
      expect.soft(da, 'die ungesendete Messung ist verloren (weder im Team noch auf dem Gerät)').toBe(true)
    }
  })

test('21c Trainer meldet sich ab, ein drittes Konto meldet sich auf demselben Gerät an: nichts vom Team landet dort', async ({ browser }) => {
  const { inhaber, trainer, a, c, weg } = await teamAbgemeldet(browser, 'k21c')
  const dritter = await konto('k21d')
  weg.gesperrt = false
  await anmelden(c, dritter)
  await nachgleichen(c)
  await nachgleichen(c)
  await stand('21c', [inhaber, trainer, dritter], [a, c], { sync: await syncStand(c) })
  expect(zeilen(dritter.id), 'im Konto des Dritten steht Bestand vom Team').toEqual({ dokumente: [], reihen: [] })
  expect(zeilen(trainer.id), 'im Konto des abgemeldeten Trainers steht Teambestand').toEqual({ dokumente: [], reihen: [] })
  expect(dbWerte(inhaber.id), 'der Teambestand ist unverändert').toEqual([3000])
})

// =============================================================================
// F2 / Szenario 21b: gelöschter Athlet, vor dem Abgleich ab- und angemeldet

test('21b Athlet gelöscht, vor dem nächsten Abgleich ab- und wieder angemeldet: er kommt nicht still zurück', async ({ browser }) => {
  const k = await konto('k21f', 'coach')
  const g = await neu(browser, 'Gerät')
  const weg = await datenweg(g)
  await anmelden(g, k)
  g.netz = false
  await messen(g, 3000)
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const zweite = g.page.getByRole('button', { name: 'Athlet hinzufügen' })
  if (!(await zweite.isVisible().catch(() => false))) await g.page.getByRole('radio', { name: 'Trainer' }).or(g.page.getByRole('button', { name: 'Trainer', exact: true })).first().click()
  await zweite.click()
  await expect.poll(async () => (await bestand(g)).athletes.length).toBe(2)
  const id = (await bestand(g)).athletes[1].id
  await g.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea Birne')
  await expect.poll(async () => (await bestand(g)).athletes[1].name).toBe('Bea Birne')
  await messen(g, 3100)
  await abgleichen(g)
  const imKonto = () => dokumente(k.id).find((d) => d.athlete_id === id)
  const lebt = () => [imKonto() != null, imKonto()?.deleted_at]
  expect(lebt(), 'Ausgangslage: beide Athleten im Konto').toEqual([true, null])

  // Löschen und gleich abmelden, bevor irgendein Abgleich die Löschung mitnimmt.
  weg.gesperrt = true
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const zeile = g.page.locator('li').filter({ has: g.page.getByRole('textbox', { name: 'Name von Bea Birne' }) })
  await zeile.getByRole('button', { name: 'Athlet löschen' }).click()
  await g.page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await bestand(g)).athletes.some((x) => x.id === id)).toBe(false)
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 20_000 })
  expect(lebt(), 'der Dienst weiss noch nichts von der Löschung').toEqual([true, null])

  weg.gesperrt = false
  await anmelden(g, k)
  await nachgleichen(g)
  await nachgleichen(g)
  const zurueck = (await bestand(g)).athletes.some((x) => x.id === id)
  const gefragt = (await syncStand(g)).conflicts.includes(id) || (await g.page.getByTestId('conflict').filter({ hasText: 'Bea Birne' }).count()) > 0
  await stand('21b', [k], [g], { zurueck, gefragt })
  expect(zurueck && !gefragt, 'der gelöschte Athlet ist still zurückgekommen (erwartet: weg ODER gefragt)').toBe(false)
  if (!gefragt) expect(imKonto()?.deleted_at ?? null, 'die Löschung ist still verloren: im Konto lebt der Athlet weiter').not.toBeNull()
})

// =============================================================================
// Nr. 1: «Alle Daten löschen» während eines Abgleichs

/** Was im Konto nach dem Leeren eines Geräts unverändert stehen muss. */
function kontoInhalt(owner: string) {
  return {
    athleten: dokumente(owner).map((d) => {
      const profil = d.document.profile as Record<string, unknown>
      return {
        geloescht: d.deleted_at != null,
        name: d.document.name,
        notizen: d.document.notes,
        vorname: profil.firstName,
        groesse: profil.heightCm,
        sportart: profil.sport,
        ergebnisse: (d.document.results ?? []).map((r) => Number(r.score)).filter((s) => s !== 3100).sort(),
      }
    }),
    tagebuch: reihen(owner).filter((r) => r.kind === 'diary').map((r) => ({ geloescht: r.deleted_at != null, notiz: r.payload.note, gewicht: r.payload.weightKg })),
  }
}

async function gefuellt(browser: Parameters<typeof geraet>[0], nr: string) {
  const k = await konto(nr)
  const g = await neu(browser, 'Gerät')
  await anmelden(g, k)
  // Name, Notizen, Grösse und Sportart direkt in den Gerätespeicher.
  await bestandSetzen(g, { name: 'Nora Nektarine', notes: 'Knie links beobachten', profile: { firstName: 'Nora', heightCm: 171, sport: 'Rudern' } })
  await messen(g, 3000)
  await tagebuch(g, { gewicht: 64, notiz: 'Tagebuch Nektarine' })
  await abgleichen(g)
  const vorher = kontoInhalt(k.id)
  expect(vorher, 'Ausgangslage im Konto').toEqual({
    athleten: [{ geloescht: false, name: 'Nora Nektarine', notizen: 'Knie links beobachten', vorname: 'Nora', groesse: 171, sportart: 'Rudern', ergebnisse: [3000] }],
    tagebuch: [{ geloescht: false, notiz: 'Tagebuch Nektarine', gewicht: 64 }],
  })
  return { k, g, vorher }
}

/** «Alle Daten löschen» im Profil, ohne die Seite zu verlassen, falls sie schon offen ist. */
async function alleDatenLoeschen(page: Page) {
  if (!new URL(page.url()).pathname.startsWith('/profil')) await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
  await page.getByRole('button', { name: 'Ja, löschen' }).click()
  await expect.poll(() => page.evaluate(() => (localStorage.getItem('kydon.data.v1') ?? '').includes('Nektarine'))).toBe(false)
}

/** Nach dem Lauf: das Gerät neu öffnen, zweimal abgleichen, dann Konto und Gerät prüfen. */
async function kontoUnversehrt(nr: string, k: Konto, g: Geraet, vorher: ReturnType<typeof kontoInhalt>) {
  const direkt = kontoInhalt(k.id)
  g.netz = true
  const seit = g.anfragen.length
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  // Nach dem Leeren kann der Einstieg vor dem Profil stehen: ihn überspringen, wie der Mensch ihn durchliefe.
  await ausgelaufen(g, seit)
  await g.page.evaluate((leer) => {
    // Nach dem Leeren steht oft gar kein Eintrag da: dann ein leerer, eingerichteter Bestand wie in `geraet()`.
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') ?? leer)
    for (const a of d.athletes) a.profile.onboardingCompletedAt ??= new Date().toISOString()
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, JSON.stringify(emptyData()))
  await nachgleichen(g)
  await nachgleichen(g)
  const danach = kontoInhalt(k.id)
  // Ohne Eintrag hat das Gerät nichts geholt: dann ist der Bestand leer.
  const b = await g.page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')
  festhalten(nr, { datenbank: dbKurz(k.id), vorher, direkt, danach, sync: await syncStand(g), bestandAufDemGeraet: b !== '' })
  expect.soft(danach, 'das Leeren des Geräts hat das Konto verändert (Name, Notizen, Grösse, Sportart, Ergebnisse, Tagebuch)').toEqual(vorher)
  // Zurück aufs Gerät: von selbst oder als Gegenüberstellung, aber nicht gar nicht.
  const auf = b + JSON.stringify(await g.page.evaluate(() => localStorage.getItem('kydon.sync.base.v1')))
  expect.soft(['Nora Nektarine', 'Knie links beobachten', 'Rudern', 'Tagebuch Nektarine', '"score":3000'].filter((m) => !auf.includes(m)), 'das Gerät hat diese Angaben nicht zurückgeholt').toEqual([])
}

const liestReihen = (req: Request, url: URL) => req.method() === 'GET' && url.pathname.endsWith('/athlete_series')
const schreibtDokument = (req: Request, url: URL) => (req.method() === 'PATCH' || req.method() === 'POST') && url.pathname.endsWith('/athlete_documents')

for (const [nr, wo, trifft] of [['n1-lesen', 'einer Leseanfrage', liestReihen], ['n1-schreiben', 'der Schreibanfrage', schreibtDokument]] as const)
  test(`${nr} «Alle Daten löschen» während ein Abgleich an ${wo} hängt: das Konto bleibt, das Gerät holt wieder`, async ({ browser }) => {
    const { k, g, vorher } = await gefuellt(browser, nr)
    // Eine ungesendete Messung, damit der Lauf auch etwas zu schreiben hat.
    g.netz = false
    await messen(g, 3100)
    const halt = await haltestelle(g, trifft)
    await anstossen(g)
    await halt.erreicht
    await alleDatenLoeschen(g.page)
    halt.frei()
    await laufZuEnde(g.page)
    await kontoUnversehrt(nr, k, g, vorher)
  })

test('n1-reiter «Alle Daten löschen» im zweiten Reiter mitten im Abgleich des ersten: das Konto bleibt', async ({ browser }) => {
  const { k, g, vorher } = await gefuellt(browser, 'n1r')
  g.netz = true
  const zweiter = await g.context.newPage()
  await zweiter.goto('/profil', { waitUntil: 'domcontentloaded' })
  await ruhe(g, 3_000)
  await laufZuEnde(zweiter)
  const halt = await haltestelle(g, liestReihen)
  await anstossen(g)
  await halt.erreicht
  await alleDatenLoeschen(zweiter)
  halt.frei()
  await laufZuEnde(g.page)
  await zweiter.close()
  await kontoUnversehrt('n1-reiter', k, g, vorher)
})

// =============================================================================
// Nr. 2: Zweitschrift ohne Besitzer, Gerätespeicher geräumt, anderes Konto

// «n2-heute»: dieselbe Lage mit der Zweitschrift, wie der heutige Stand sie selbst
// schreibt. Nach einem ersten Abgleich ohne spätere Änderung trägt auch sie kein Konto.
for (const [nr, fall, alt] of [['n2', 'Zweitschrift ohne Besitzerangabe', true], ['n2-heute', 'Zweitschrift unverändert, wie nach dem ersten Abgleich', false]] as const)
test(`${nr} ${fall}, Speicher geräumt, anderes Konto: nichts von A im Konto B`, async ({ browser }) => {
  const [a, b] = [await konto(`${nr}a`), await konto(`${nr}b`)]
  const g = await neu(browser, 'Gerät')
  await anmelden(g, a)
  await bestandSetzen(g, { name: 'Alma Aprikose', notes: 'nur für Konto A' })
  await messen(g, 3000)
  await abgleichen(g)
  expect(dbWerte(a.id), 'Ausgangslage im Konto A').toEqual([3000])

  // Nur über den Gerätespeicher herstellbar: das System räumt den localStorage;
  // eine Zweitschrift von vor dem 22.12.2026 trägt zudem keine Besitzerangabe.
  g.netz = false
  await g.page.goto('/icon-192.png')
  const zweitschrift = await g.page.evaluate(async (alt) => {
    const db = await new Promise<IDBDatabase>((ok, nein) => {
      const o = indexedDB.open('kydon')
      o.onsuccess = () => ok(o.result)
      o.onerror = () => nein(o.error)
    })
    const store = () => db.transaction('snapshots', 'readwrite').objectStore('snapshots')
    const record = await new Promise<Record<string, unknown> | undefined>((ok) => {
      const r = store().get('current')
      r.onsuccess = () => ok(r.result)
    })
    if (record && alt) {
      delete record.ownership
      await new Promise<void>((ok) => {
        const r = store().put(record, 'current')
        r.onsuccess = () => ok()
      })
    }
    db.close()
    localStorage.clear()
    for (const [k, v] of [['kydon.locale', 'de'], ['kydon.intro', 'off'], ['kydon.whatsnew.seen', '9999-12-31'], ['kydon.mode', 'own'], ['kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' })]]) localStorage.setItem(k, v)
    return JSON.stringify(record ?? null)
  }, alt)
  expect(zweitschrift, 'Ausgangslage: die Zweitschrift trägt den Bestand von A').toContain('Alma Aprikose')
  expect(zweitschrift).toContain('3000')

  await anmelden(g, b)
  await nachgleichen(g)
  await nachgleichen(g)
  await stand(nr, [a, b], [g], { sync: await syncStand(g), besitz: (JSON.parse(zweitschrift) as { ownership?: unknown }).ownership ?? null })
  const imB = dbText(b.id)
  expect(['Alma Aprikose', 'nur für Konto A', '"score":3000'].filter((m) => imB.includes(m)), 'im Konto B steht Bestand von Konto A').toEqual([])
  expect(dbWerte(a.id), 'Konto A bleibt unverändert').toEqual([3000])
})

// =============================================================================
// Nr. 6: «Abmelden und Gerät leeren», während im zweiten Reiter ein Abgleich läuft

test('n6 «Abmelden und Gerät leeren» während im zweiten Reiter ein Abgleich läuft: das Gerät bleibt leer', async ({ browser }) => {
  const k = await konto('n6')
  const g = await neu(browser, 'Tablet')
  await anmelden(g, k)
  await bestandSetzen(g, { name: 'Vera Vorgaengerin', notes: 'VERTRAULICH-Pflaume' })
  await messen(g, 3000)
  await abgleichen(g)
  // Ein zweites Gerät ändert etwas, damit der Lauf im ersten Reiter Inhalte holt und aufs Gerät schreibt.
  const h = await neu(browser, 'Handy')
  await anmelden(h, k)
  await abgleichen(h)
  await messen(h, 3200)
  await tagebuch(h, { notiz: 'VERTRAULICH-Tagebuch' })
  await abgleichen(h)
  expect(dbWerte(k.id), 'Ausgangslage im Konto').toEqual([3000, 3200])

  // Der erste Reiter hängt an der Anfrage, die die Dokumente mit Inhalt holt.
  const halt = await haltestelle(g, (req, url) => req.method() === 'GET' && url.pathname.endsWith('/athlete_documents') && (url.searchParams.get('select') ?? '').split(',').includes('document'))
  await anstossen(g)
  await halt.erreicht
  // Der zweite Reiter geht erst jetzt auf: sein eigener Abgleich wartet hinter der Sperre des ersten.
  const zweiter = await g.context.newPage()
  await zweiter.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(zweiter.getByTestId('sign-out-wipe')).toBeVisible({ timeout: 20_000 })
  const haelt = await g.page.evaluate(async () => (await navigator.locks.query()).held?.filter((l) => l.name === 'kydon-sync').length)
  expect(haelt, 'Ausgangslage: im ersten Reiter läuft ein Abgleich').toBe(1)
  expect(Object.values(await speicher(g.page)).some((v) => v.includes('VERTRAULICH-Pflaume')), 'Ausgangslage: der Bestand liegt auf dem Gerät').toBe(true)

  await zweiter.getByTestId('sign-out-wipe').click()
  await zweiter.getByTestId('sign-out-wipe-confirm').click()
  // Eine Korrektur darf den laufenden Abgleich abwarten: dann erscheint die Anmeldung erst nach der Freigabe.
  const sofort = await zweiter.locator('input[type=password]').waitFor({ timeout: 12_000 }).then(() => true, () => false)
  halt.frei()
  await expect(zweiter.locator('input[type=password]')).toBeVisible({ timeout: 40_000 })
  await laufZuEnde(zweiter)
  await ruhe(g, 3_000)
  // Die Zweitschrift wird gedrosselt geschrieben (1,5 s); auf ein Ausbleiben lässt sich nur warten.
  await zweiter.waitForTimeout(3_000)
  const alles = await speicher(zweiter)
  const reste = Object.fromEntries(['Vera Vorgaengerin', 'VERTRAULICH-Pflaume', 'VERTRAULICH-Tagebuch'].map((m) => [m, fundstellen(alles, m)]).filter(([, wo]) => wo.length > 0))
  festhalten('n6', { datenbank: dbKurz(k.id), anmeldungSofort: sofort, schluessel: Object.keys(alles), reste })
  expect.soft(reste, 'nach «Abmelden und Gerät leeren» liegt der alte Bestand wieder auf dem Gerät').toEqual({})
  expect.soft(dbWerte(k.id), 'das Konto bleibt unverändert').toEqual([3000, 3200])

  // Die Folge für den Nächsten am selben Gerät.
  const naechster = await konto('n6b')
  await g.page.close()
  g.page = zweiter
  await anmelden(g, naechster)
  await nachgleichen(g)
  await nachgleichen(g)
  festhalten('n6-naechster', { datenbank: dbKurz(naechster.id) })
  expect.soft(['Vera Vorgaengerin', 'VERTRAULICH'].filter((m) => dbText(naechster.id).includes(m)), 'im Konto des Nächsten steht Bestand des Vorgängers').toEqual([])
})

// =============================================================================
// Nr. 10: nur Profil und Gewicht, Profil geändert, ab- und wieder angemeldet

test('n10 nur Profil und Gewicht: eine ungesendete Profiländerung weicht beim Ab- und Anmelden nicht still', async ({ browser }) => {
  const k = await konto('n10')
  const g = await neu(browser, 'Gerät')
  const weg = await datenweg(g)
  await anmelden(g, k)
  await bestandSetzen(g, { profile: { heightCm: 170 } })
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByLabel('Vorname').fill('Pia')
  await g.page.getByLabel(/^Körpergewicht|^Gewicht/).first().fill('68')
  await g.page.getByRole('button', { name: /Gewicht speichern/ }).click()
  await expect.poll(async () => (await aktiver(g)).biometrics.map((x) => x.bodyWeightKg)).toEqual([68])
  await abgleichen(g)
  const imKonto = () => dokumente(k.id).map((d) => (d.document.profile as { firstName?: string }).firstName)
  expect(imKonto(), 'Ausgangslage im Konto').toEqual(['Pia'])
  expect((await aktiver(g)).results).toEqual([])

  weg.gesperrt = true
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByLabel('Vorname').fill('Pia-Pomelo')
  await expect.poll(async () => (await aktiver(g)).profile.firstName).toBe('Pia-Pomelo')
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 20_000 })
  expect(imKonto(), 'die Änderung ist noch nicht gesendet').toEqual(['Pia'])

  weg.gesperrt = false
  await anmelden(g, k)
  await nachgleichen(g)
  await nachgleichen(g)
  const alles = await speicher(g.page)
  const wo = fundstellen(alles, 'Pia-Pomelo')
  const gefragt = (await syncStand(g)).conflicts.length > 0
  await stand('n10', [k], [g], { wo, gefragt })
  // Zulässig: behalten (Gerät oder Konto), gegenübergestellt (Abgleichsstand) oder gesichert (Ablage).
  expect(imKonto().includes('Pia-Pomelo') || wo.length > 0, 'die Profiländerung ist still der Kontofassung gewichen (weder Gerät noch Konto, Rückfrage oder Sicherung)').toBe(true)
})
