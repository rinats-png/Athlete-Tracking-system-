import { expect, test, type Browser } from '@playwright/test'
import { emptyAthlete } from '../../src/lib/store/schema'
import { abgleichen, aktiver, anmelden, bestand, geraet, geraetKurz, messen, ruhe, syncStand, tagebuch, werte, type Geraet } from './geraet'
import { anfrage, API, ausfuehren, dbKurz, dokumente, festhalten, konto, reihen, type Konto } from './stack'

/**
 * Regressionsfälle an den Grenzen des Abgleichs (docs/sprint/GEGENPRUEFUNG-ABGLEICH.md,
 * Nr. 8, 9, 11 und das dort Unbelegte zur Länge der `in`-Abfrage), gegen den
 * echten lokalen Supabase-Stack.
 *
 * Geprüft wird, was der Mensch erwarten darf; wie eine Korrektur das erreicht,
 * bleibt offen.
 */

const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) {
    expect.soft(g.fremd, `${g.name}: keine Adresse ausser 127.0.0.1`).toEqual([])
    await g.context.close()
  }
})

interface Gesendet { was: string; url: string; inhalt: string }

/** Ein Gerät, das zusätzlich mitschreibt, was wirklich an den Dienst hinausging. */
async function neu(browser: Browser, name: string) {
  const g = await geraet(browser, name)
  offen.push(g)
  const gesendet: Gesendet[] = []
  // Nach der Route aus geraet.ts angemeldet, läuft also vorher und reicht weiter.
  await g.context.route(
    (url) => url.origin === API,
    async (route) => {
      const r = route.request()
      if (g.netz) gesendet.push({ was: `${r.method()} ${new URL(r.url()).pathname}`, url: r.url(), inhalt: r.postData() ?? '' })
      await route.fallback()
    },
  )
  return Object.assign(g, { gesendet })
}

/** Freischaltungen schreibt nur der Server (Regel 5): hier per SQL gesät. */
const freischalten = (k: Konto) =>
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${k.id}', 'coach_team', 'active', 'pruefung', now())`)

async function stand(nr: string, k: Konto, geraete: Geraet[], dazu: object = {}) {
  festhalten(nr, { datenbank: dbKurz(k.id), geraete: await Promise.all(geraete.map(geraetKurz)), ...dazu })
}

const tagVor = (tag: string, n: number) => new Date(Date.parse(`${tag}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)

/** Den Gerätespeicher ändern. Auf einer Seite ohne App, damit nichts dazwischenschreibt. */
async function speicherSetzen<T>(g: Geraet, aendern: (daten: any, arg: T) => void, arg: T): Promise<void> {
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(
    ({ quelle, arg }) => {
      const daten = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      new Function('daten', 'arg', `(${quelle})(daten, arg)`)(daten, arg)
      localStorage.setItem('kydon.data.v1', JSON.stringify(daten))
    },
    { quelle: aendern.toString(), arg },
  )
}

// =====================================================================================
// Nr. 8: Merkstände gesundheitsbezogener Hinweise
// =====================================================================================

const GESUNDHEITSREGELN = ['sleep_deviation', 'hrv_deviation', 'rhr_deviation']

/**
 * Gerät mit 26 Tagen Verlauf, die letzten vier auffällig. Der Verlauf wird in
 * den Gerätespeicher gesetzt (über die Oberfläche wären es rund 80 Eingaben);
 * die Merkstände selbst schreibt die App beim Öffnen von «Hinweise».
 */
async function mitHinweisen(browser: Browser, k: Konto) {
  const g = await neu(browser, 'A')
  await anmelden(g, k)
  g.netz = false
  await tagebuch(g, { gewicht: 70 })
  const vorlage = (await aktiver(g)).diary[0]
  const tage = Array.from({ length: 26 }, (_, i) => ({ i, tag: tagVor(vorlage.day, i) }))
  await speicherSetzen(
    g,
    (daten, { tage, vorlage }) => {
      const a = daten.athletes.find((x: any) => x.id === daten.activeAthleteId)
      a.diary = tage.map(({ i, tag }: any) => ({ ...vorlage, id: `tag-${i}`, day: tag, sleepHours: i < 4 ? 4 : i % 2 ? 7.5 : 8 }))
      a.observations = tage.flatMap(({ i, tag }: any) => {
        const um = `${tag}T06:00:00.000Z`
        const wert = (key: string, value: number) => ({ id: `${key}-${i}`, key, observedAt: um, value, device: '', note: '', createdAt: um })
        return [wert('hrv_rmssd_ms', i < 4 ? 25 : i % 2 ? 70 : 74), wert('resting_hr_bpm', i < 4 ? 70 : i % 2 ? 48 : 50)]
      })
    },
    { tage, vorlage },
  )
  await g.page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
  for (const regel of GESUNDHEITSREGELN) await expect(g.page.locator(`[data-testid="insight"][data-rule="${regel}"]`)).toBeVisible()
  await expect.poll(async () => (await regeln(g)).filter((r) => GESUNDHEITSREGELN.includes(r)).sort(), { message: 'Ausgangslage: die Merkstände stehen auf dem Gerät' }).toEqual([...GESUNDHEITSREGELN].sort())
  expect((await regeln(g)).filter((r) => !GESUNDHEITSREGELN.includes(r)).length, 'Ausgangslage: auch ein Hinweis ohne Gesundheitsbezug').toBeGreaterThan(0)
  return g
}

const regeln = async (g: Geraet) => ((await aktiver(g)).insightState ?? []).map((s) => s.ruleId)
const regelnInDb = (owner: string) => dokumente(owner).flatMap((d) => ((d.document as { insightState?: { ruleId: string }[] }).insightState ?? []).map((s) => s.ruleId))
const inAnfragen = (gesendet: Gesendet[]) => GESUNDHEITSREGELN.filter((regel) => gesendet.some((x) => x.inhalt.includes(regel) || x.url.includes(regel)))

test('Nr. 8: ohne Einwilligung verlassen Merkstände gesundheitsbezogener Hinweise das Gerät nicht', async ({ browser }) => {
  const k = await konto('gr08')
  const g = await mitHinweisen(browser, k)
  const andere = (await regeln(g)).filter((r) => !GESUNDHEITSREGELN.includes(r))
  await abgleichen(g)
  await abgleichen(g)
  await stand('nr08-ohne', k, [g], { inDb: regelnInDb(k.id), inAnfragen: inAnfragen(g.gesendet) })
  // Gegenprobe im selben Lauf: der Abgleich lief, und das Unverfängliche ist oben.
  expect(dokumente(k.id), 'Ausgangslage: das Dokument ist oben').toHaveLength(1)
  for (const regel of andere) expect(regelnInDb(k.id), 'Gegenprobe: Hinweise ohne Gesundheitsbezug gehen weiter mit').toContain(regel)
  for (const regel of GESUNDHEITSREGELN) expect(await regeln(g), 'auf dem Gerät bleibt der Merkstand').toContain(regel)
  expect
    .soft(inAnfragen(g.gesendet), 'ohne Einwilligung stand ein gesundheitsbezogener Hinweis in einer Anfrage an den Dienst')
    .toEqual([])
  expect(
    regelnInDb(k.id).filter((r) => GESUNDHEITSREGELN.includes(r)),
    'ohne Einwilligung steht ein gesundheitsbezogener Hinweis in der Datenbank',
  ).toEqual([])
})

test('Nr. 8 Gegenprobe: mit Einwilligung gehen die gesundheitsbezogenen Merkstände mit', async ({ browser }) => {
  const k = await konto('gr08e')
  const res = await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', { user_id: k.id, version: '2026-10-13', kind: 'self', age_confirmed: true })
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300)
  const g = await mitHinweisen(browser, k)
  await abgleichen(g)
  await stand('nr08-mit', k, [g], { inDb: regelnInDb(k.id) })
  for (const regel of GESUNDHEITSREGELN) expect(regelnInDb(k.id)).toContain(regel)
  for (const regel of GESUNDHEITSREGELN) expect(await regeln(g)).toContain(regel)
})

// =====================================================================================
// Nr. 9: anderswo gelöschter Athlet, hier liegt nie Gesendetes
//
// Die endgültige Produktentscheidung steht aus (Gegenprüfung Nr. 9: «Ob das
// gewollt ist, entscheidet das Produkt»). Der Fall lässt deshalb jeden Weg zu,
// bei dem nichts ohne Frage UND ohne Sicherung verschwindet: nachfragen,
// behalten oder als Kopie sichern (`kydon.unsent.v1`).
// =====================================================================================

const ZWEITE = 'athlet-zwei'

async function zweiAthleten(browser: Browser, name: string) {
  const k = await konto(name, 'coach')
  freischalten(k)
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  // Eine eigene Messung: sonst bliebe nach dem Löschen niemand und B stünde wieder im Einstieg.
  await messen(a, 3000)
  // Die zweite Person kommt über den Gerätespeicher dazu; gelöscht wird später über die Oberfläche.
  const zweite = { ...emptyAthlete(ZWEITE), name: 'Person Zwei', createdAt: new Date().toISOString() }
  zweite.profile = { ...zweite.profile, onboardingCompletedAt: zweite.createdAt }
  await speicherSetzen(a, (daten, z) => {
    daten.role = 'coach'
    daten.athletes.push(z)
  }, zweite)
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  expect(dokumente(k.id).map((d) => d.athlete_id), 'Ausgangslage: beide im Konto').toContain(ZWEITE)
  expect((await bestand(b)).athletes.map((x) => x.id), 'Ausgangslage: beide auf B').toContain(ZWEITE)
  await speicherSetzen(b, (daten, id) => { daten.activeAthleteId = id }, ZWEITE)
  return { k, a, b }
}

/** A löscht die zweite Person über die Trainerliste. */
async function loeschenAufA(a: Geraet) {
  await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const zeile = a.page.getByRole('listitem').filter({ has: a.page.locator('input[value="Person Zwei"]') })
  await zeile.getByRole('button', { name: 'Athlet löschen' }).click()
  await a.page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await bestand(a)).athletes.some((x) => x.id === ZWEITE)).toBe(false)
}

/** Alles, was B noch hat: den Bestand und die gesicherten Kopien samt Inhalt. */
async function nochDa(g: Geraet): Promise<{ bestand: string; kopien: string }> {
  const kopien = await g.page.evaluate(async () => {
    const liste = JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string }[]
    if (liste.length === 0) return ''
    const db = await new Promise<IDBDatabase>((ok, nein) => {
      const r = indexedDB.open('kydon')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => nein(r.error)
    })
    const inhalte = await Promise.all(
      liste.map(
        (c) =>
          new Promise((ok, nein) => {
            const r = db.transaction('snapshots').objectStore('snapshots').get(`unsent:${c.at}`)
            r.onsuccess = () => ok(r.result)
            r.onerror = () => nein(r.error)
          }),
      ),
    )
    db.close()
    return JSON.stringify(inhalte)
  })
  const b = await bestand(g)
  return { bestand: JSON.stringify(b.athletes.find((x) => x.id === ZWEITE) ?? null), kopien }
}

async function loeschenUndAbgleichen(k: Konto, a: Geraet, b: Geraet) {
  await loeschenAufA(a)
  await abgleichen(a)
  expect(dokumente(k.id).find((d) => d.athlete_id === ZWEITE)?.deleted_at, 'Ausgangslage: im Konto gelöscht').not.toBeNull()
  await abgleichen(b)
  await abgleichen(b)
}

test('Nr. 9: anderswo gelöschter Athlet — hier erfasste Symptome verschwinden nicht ohne Frage und ohne Sicherung', async ({ browser }) => {
  const { k, a, b } = await zweiAthleten(browser, 'gr09s')
  // Die Gesundheitsschicht geht nie auf den Server; hier direkt in den Gerätespeicher gesetzt.
  const jetzt = new Date().toISOString()
  await speicherSetzen(b, (daten, { id, jetzt }) => {
    const x = daten.athletes.find((y: any) => y.id === id)
    x.health.consents = [{ category: 'symptoms', grantedAt: jetzt, withdrawnAt: null, version: '' }]
    x.health.symptoms = [{ id: 'symptom-nur-auf-b', day: jetzt.slice(0, 10), items: [], note: 'Merkzeichen Symptom', createdAt: jetzt, updatedAt: jetzt }]
  }, { id: ZWEITE, jetzt })
  await abgleichen(b)
  expect((await nochDa(b)).bestand, 'Ausgangslage: die Symptome stehen auf B').toContain('Merkzeichen Symptom')
  expect(JSON.stringify([dokumente(k.id), reihen(k.id)]), 'Ausgangslage: sie waren nie oben').not.toContain('Merkzeichen Symptom')
  await loeschenUndAbgleichen(k, a, b)
  const rest = await nochDa(b)
  await stand('nr09-symptome', k, [a, b], { rest })
  expect(
    `${rest.bestand}${rest.kopien}`,
    'die nur auf diesem Gerät erfassten Symptome sind weg: nicht behalten, nicht gesichert, nicht gefragt',
  ).toContain('Merkzeichen Symptom')
})

test('Nr. 9: anderswo gelöschter Athlet — zurückgehaltener Schlaf verschwindet nicht ohne Frage und ohne Sicherung', async ({ browser }) => {
  const { k, a, b } = await zweiAthleten(browser, 'gr09z')
  await b.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const feld = b.page.getByLabel(/^Schlaf/).first()
  await feld.fill('6.25')
  await feld.blur()
  const schlaf = /"sleepHours":6\.25/
  await expect.poll(async () => (await nochDa(b)).bestand).toMatch(schlaf)
  await abgleichen(b)
  expect((await nochDa(b)).bestand, 'Ausgangslage: der Schlaf steht auf B').toMatch(schlaf)
  expect(JSON.stringify([dokumente(k.id), reihen(k.id)]), 'Ausgangslage: er war nie oben').not.toMatch(schlaf)
  await loeschenUndAbgleichen(k, a, b)
  const rest = await nochDa(b)
  await stand('nr09-schlaf', k, [a, b], { rest })
  expect(
    `${rest.bestand}${rest.kopien}`,
    'der zurückgehaltene Schlaf ist weg: nicht behalten, nicht gesichert, nicht gefragt',
  ).toMatch(schlaf)
})

// =====================================================================================
// Nr. 11: der gemeinsame Stand passt nicht mehr in den Speicher
// =====================================================================================

/**
 * A und B desselben Kontos, abgeglichen; danach lässt sich auf A genau der
 * Schlüssel des gemeinsamen Stands nicht mehr schreiben (Speichergrenze,
 * simuliert über `setItem`). B hat inzwischen etwas Neues geschickt, auf A
 * liegt etwas Ungesendetes.
 */
async function voll(browser: Browser, name: string) {
  const k = await konto(name)
  const a = await neu(browser, 'A')
  await a.context.addInitScript(() => {
    const setzen = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'kydon.sync.base.v1' && this.getItem('pruef.voll') === '1') throw new DOMException('voll', 'QuotaExceededError')
      return setzen.call(this, key, value)
    }
  })
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  await messen(b, 3200)
  await abgleichen(b)
  await messen(a, 3100)
  await a.page.evaluate(() => localStorage.setItem('pruef.voll', '1'))
  expect(dbWerte(k.id), 'Ausgangslage').toEqual([3000, 3200])
  return { k, a, b }
}

const dbWerte = (owner: string) => dokumente(owner).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort((x, y) => x - y)

/** «Jetzt abgleichen» ohne auf Erfolg zu warten. */
async function versuchen(g: Geraet) {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const knopf = g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' })
  await knopf.click()
  await ruhe(g)
  await expect(knopf).toBeEnabled({ timeout: 30_000 })
}

test('Nr. 11: Speichergrenze für den gemeinsamen Stand — nichts geht verloren', async ({ browser }) => {
  const { k, a, b } = await voll(browser, 'gr11v')
  for (let i = 0; i < 3; i++) await versuchen(a)
  expect(await werte(a), 'auf A ist alles Eigene noch da').toEqual(expect.arrayContaining([3000, 3100]))
  expect(dbWerte(k.id), 'im Konto ist alles noch da').toEqual(expect.arrayContaining([3000, 3200]))
  // Sobald wieder Platz ist, kommt alles zusammen, ohne Doppel.
  await a.page.evaluate(() => localStorage.removeItem('pruef.voll'))
  await abgleichen(a)
  await abgleichen(b)
  await stand('nr11-verlust', k, [a, b])
  expect(dbWerte(k.id)).toEqual([3000, 3100, 3200])
  for (const g of [a, b]) expect(await werte(g)).toEqual([3000, 3100, 3200])
})

test('Nr. 11: Speichergrenze für den gemeinsamen Stand — der automatische Abgleich scheitert nicht still', async ({ browser }) => {
  const { k, a } = await voll(browser, 'gr11h')
  const vorher = (await syncStand(a)).lastSyncedAt
  a.gesendet.length = 0
  a.netz = true
  // Nur ansehen, nichts antippen: es läuft allein der automatische Abgleich.
  await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const panel = a.page.getByTestId('sync-panel')
  const hinweis = a.page.getByTestId('sync-attention').or(panel.getByTestId('sync-failed'))
  const laeufe = () => a.gesendet.filter((x) => x.was === 'GET /rest/v1/sync_revisions').length
  await expect.poll(laeufe, { timeout: 30_000, message: 'Ausgangslage: der automatische Abgleich ist gelaufen' }).toBeGreaterThan(0)
  // Zulässig: ein Hinweis — oder der Abgleich gelingt trotz der Grenze (Stand anderswo oder kleiner gespeichert).
  const gut = async () => (await hinweis.count()) > 0 || (await syncStand(a)).lastSyncedAt !== vorher
  // Zeit für mehrere Wiederholungen (15 s, 30 s): ein Hinweis erst nach dem dritten Fehlschlag wäre auch recht.
  await expect.poll(gut, { timeout: 75_000 }).toBe(true).catch(() => undefined)
  const gesehen = { gut: await gut(), laeufe: laeufe(), status: await panel.getByTestId('sync-status').getAttribute('data-state') }
  await stand('nr11-hinweis', k, [a], gesehen)
  expect(gesehen.gut, `${gesehen.laeufe} automatische Läufe gescheitert und kein Hinweis (Status «${gesehen.status}»): der Mensch erfährt nichts`).toBe(true)
})

// =====================================================================================
// Viele Athleten: Länge der `in`-Abfrage
// =====================================================================================

const reihenAbfrage = (owner: string, ids: string[]) =>
  `/rest/v1/athlete_series?select=athlete_id%2Ckind%2Centry_id%2Cpayload%2Cdevice_id%2Crevision%2Cschema_version%2Cupdated_at%2Cdeleted_at&owner_id=eq.${owner}&revision=gt.0&athlete_id=in.%28${ids.join('%2C')}%29&order=revision.asc&limit=500`

test('Messung: bis zu welcher Länge nimmt der echte Dienst die `in`-Abfrage an?', async () => {
  const k = await konto('grurl')
  const messenBei = async (n: number) => {
    const pfad = reihenAbfrage(k.id, Array.from({ length: n }, () => crypto.randomUUID()))
    const laenge = API.length + pfad.length
    const get = await anfrage(k.token, 'GET', pfad).then((r) => r.status, (e: Error) => `Abbruch: ${String((e.cause as Error)?.message ?? e.message)}`)
    const vorab = await fetch(`${API}${pfad}`, { method: 'OPTIONS', headers: { origin: 'http://127.0.0.1:4770', 'access-control-request-method': 'GET', 'access-control-request-headers': 'apikey,authorization' } }).then((r) => r.status, () => 'Abbruch')
    return { kennungen: n, zeichen: laenge, get, vorab }
  }
  const messungen = []
  for (const n of [100, 250, 500, 1000, 2000]) messungen.push(await messenBei(n))
  // Die grösste noch angenommene Zahl, durch Halbieren.
  let [gut, schlecht] = [0, 4000]
  while (schlecht - gut > 1) {
    const n = (gut + schlecht) >> 1
    if ((await messenBei(n)).get === 200) gut = n
    else schlecht = n
  }
  const grenze = [await messenBei(gut), await messenBei(gut + 1)]
  festhalten('grenze-url', { messungen, grenze })
  console.log(JSON.stringify({ messungen, grenze }))
  // Die Messung selbst ist kein Fehlerfall: die Grenze setzt der Dienst. Sie
  // belegt, dass Pakete von 100 Kennungen durchgehen; was die App daraus macht,
  // prüft der nächste Fall.
  expect(gut, JSON.stringify({ messungen, grenze })).toBeGreaterThanOrEqual(100)
})

test('250 Athleten mit Tagebuch: vollständig abgeglichen, auch nach der Einwilligung (alle Zeitreihen neu)', async ({ browser }) => {
  const k = await konto('gr250', 'coach')
  freischalten(k)
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await tagebuch(a, { gewicht: 50 })
  // Jeder Eintrag trägt auch Schlaf: der geht erst mit der Einwilligung mit.
  const vorlage = { ...(await aktiver(a)).diary[0], sleepHours: 7 }
  // 249 weitere Personen direkt in den Gerätespeicher, jede mit eigenem Gewicht.
  const jetzt = new Date().toISOString()
  const weitere = Array.from({ length: 249 }, (_, i) => {
    const p = emptyAthlete(crypto.randomUUID())
    return { ...p, name: `Person ${i + 1}`, createdAt: jetzt, profile: { ...p.profile, onboardingCompletedAt: jetzt }, diary: [{ ...vorlage, id: crypto.randomUUID(), weightKg: 51 + i / 10 }] }
  })
  await speicherSetzen(a, (daten, w) => {
    daten.role = 'coach'
    daten.athletes[0].diary[0].sleepHours = 7
    daten.athletes.push(...w)
  }, weitere)
  const gewichte = [50, ...weitere.map((p) => p.diary[0].weightKg)].sort((x, y) => (x ?? 0) - (y ?? 0))

  // Länger als `abgleichen` wartet: 250 Athleten sind einige hundert Anfragen.
  const versuch = async (g: Geraet) => {
    g.netz = true
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const knopf = g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' })
    const vorher = (await syncStand(g)).lastSyncedAt
    await knopf.click()
    // Fertig: entweder abgeschlossen, oder der Knopf ist wieder frei und die Leitung ruhig.
    await ruhe(g, 2_500, 180_000)
    await expect(knopf).toBeEnabled({ timeout: 120_000 })
    await ruhe(g, 2_500, 60_000)
    g.netz = false
    return (await syncStand(g)).lastSyncedAt !== vorher
  }
  const lauf = async (g: Geraet) => expect(await versuch(g), `${g.name}: Abgleich abgeschlossen`).toBe(true)
  const schlafInDb = () => reihen(k.id).filter((r) => r.kind === 'diary' && r.payload.sleepHours === 7).length
  const schlafAuf = async (g: Geraet) => (await bestand(g)).athletes.flatMap((x) => x.diary).filter((d) => d.sleepHours === 7).length
  const gewichteAuf = async (g: Geraet) => (await bestand(g)).athletes.flatMap((x) => x.diary.map((d) => d.weightKg)).sort((x, y) => (x ?? 0) - (y ?? 0))
  const inDb = () => reihen(k.id).filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => Number(r.payload.weightKg)).sort((x, y) => x - y)

  await lauf(a)
  expect(dokumente(k.id), 'alle Dokumente im Konto').toHaveLength(250)
  expect(inDb(), 'alle Einträge im Konto').toEqual(gewichte)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await lauf(b)
  expect((await bestand(b)).athletes, 'alle Athleten auf B').toHaveLength(250)
  expect(await gewichteAuf(b), 'alle Einträge auf B').toEqual(gewichte)

  expect(schlafInDb(), 'ohne Einwilligung kein Schlaf im Konto').toBe(0)
  expect(await schlafAuf(a), 'auf A steht er').toBe(250)

  // Regelwechsel: mit der Einwilligung liest jedes Gerät alle Zeitreihen aller Athleten neu.
  const res = await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', { user_id: k.id, version: '2026-10-13', kind: 'coach', age_confirmed: true })
  expect(res.status, JSON.stringify(res.body)).toBeLessThan(300)
  a.gesendet.length = 0
  a.anfragen.length = 0
  const fertigA = await versuch(a)
  const fertigB = await versuch(b)
  const lange = a.gesendet.filter((x) => x.was === 'GET /rest/v1/athlete_series' && x.url.includes('athlete_id=in.')).map((x) => x.url.length)
  const abgelehnt = [...new Set(a.anfragen.filter((x) => x.status == null || x.status >= 400).map((x) => `${x.was} ${x.status ?? 'ohne Antwort'}`))]
  const danach = { fertigA, fertigB, urlZeichen: lange, abgelehnt, schlafInDb: schlafInDb(), schlafAufB: await schlafAuf(b) }
  festhalten('grenze-250', danach)
  console.log(`250 Athleten: ${JSON.stringify(danach)}`)
  expect(await gewichteAuf(a), 'auf A ist alles noch da').toEqual(gewichte)
  expect(await gewichteAuf(b), 'auf B ist alles noch da').toEqual(gewichte)
  expect(inDb(), 'im Konto ist alles noch da').toEqual(gewichte)
  expect(
    { fertigA, fertigB, schlafInDb: danach.schlafInDb, schlafAufB: danach.schlafAufB },
    `mit 250 Athleten kommt der Abgleich nach der Einwilligung nicht mehr durch (abgelehnt: ${abgelehnt.join(', ') || 'nichts'}; in-Abfrage ${lange.join(', ')} Zeichen)`,
  ).toEqual({ fertigA: true, fertigB: true, schlafInDb: 250, schlafAufB: 250 })
})
