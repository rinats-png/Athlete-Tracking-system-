import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { markDeletions } from '../../src/domain/syncRecords'
import type { StoredData } from '../../src/lib/store/localStore'
import { abgleichen, aktiver, anmelden, bestand, geraet, geraetKurz, konflikte, loeschen, messen, ruhe, syncStand, tagebuch, uhrStellen, werte, type Bestand, type Geraet } from './geraet'
import { ausfuehren, dbKurz, dokumente, festhalten, konto, reihen, rpc, sql, zaehler, type Konto } from './stack'

/**
 * Regressionsfälle «Bestand» zu den Befunden F3, F4
 * (ABNAHME-ABGLEICH-BROWSER.md) und Nr. 3, 4, 5, 7
 * (GEGENPRUEFUNG-ABGLEICH.md), gegen den echten lokalen Stack.
 *
 * Erst wird die Ausgangslage gesichert, dann gehandelt, dann geprüft, was der
 * Mensch erwarten darf: nichts geht still verloren, nichts kommt still zurück,
 * nichts landet im falschen Konto. Wo die Oberfläche einen Ausgangsstand nicht
 * herstellen kann, wird der Gerätespeicher gesetzt (steht dann dabei).
 *
 * Aufruf: siehe tests/real/stack.ts und docs/sprint/ABGLEICH-REAL.md.
 */

const TAG = 86_400_000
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

async function stand(nr: string, k: Konto | Konto[], geraete: Geraet[], dazu: object = {}) {
  const konten = Array.isArray(k) ? k : [k]
  festhalten(nr, { datenbank: Object.fromEntries(konten.map((x) => [x.email.split('.')[0], dbKurz(x.id)])), geraete: await Promise.all(geraete.map(geraetKurz)), ...dazu })
}

/** Den Gerätespeicher setzen, während die App nicht läuft (sonst überschriebe sie ihn). */
async function speicher(g: Geraet, aendern: (b: Bestand) => Bestand): Promise<void> {
  await g.page.goto('/icon-192.png')
  const next = aendern(await bestand(g))
  await g.page.evaluate((d) => localStorage.setItem('kydon.data.v1', JSON.stringify(d)), next)
}
const athletAendern = (g: Geraet, aendern: (a: Bestand['athletes'][number]) => Bestand['athletes'][number]) =>
  speicher(g, (b) => ({ ...b, athletes: b.athletes.map((a) => (a.id === b.activeAthleteId ? aendern(a) : a)) }))

/** Zwei angemeldete, abgeglichene Geräte desselben Kontos mit den Messungen `start`. */
async function paar(browser: Parameters<typeof geraet>[0], name: string, start: number[] = [3000, 3100]) {
  const k = await konto(name)
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  const ids: string[] = []
  for (const m of start) ids.push(await messen(a, m))
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  expect(await werte(b), 'Ausgangslage auf B').toEqual([...start].sort((x, y) => x - y))
  return { k, a, b, ids }
}

const dbWerte = (owner: string) => dokumente(owner).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort((x, y) => x - y)
const lebend = (owner: string, art = 'diary') => reihen(owner).filter((r) => r.kind === art && !r.deleted_at)

// --- F3: volle Liste der Löschmarken -------------------------------------------------

test('F3 volle Löschmarkenliste, Geräteuhr geht nach: Gelöschtes bleibt auf Gerät, zweitem Gerät und Server gelöscht', async ({ browser }) => {
  const k = await konto('bf3')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  const ids = [await messen(a, 3000), await messen(a, 3100)]
  // 2000 alte Löschmarken lassen sich nicht über die Oberfläche herstellen: Gerätespeicher setzen.
  const gestern = new Date(Date.now() - TAG).toISOString()
  await athletAendern(a, (x) => ({ ...x, deletions: Array.from({ length: 2000 }, (_, i) => ({ area: 'results', id: `alt-${i}`, at: gestern, n: 1, gone: true })) }))
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  expect(await werte(b), 'Ausgangslage auf B').toEqual([3000, 3100])
  expect((dokumente(k.id)[0].document.deletions ?? []).length, 'Ausgangslage: volle Markenliste im Konto').toBe(2000)

  // Die Geräteuhr von A geht 30 Tage nach.
  await uhrStellen(a, -30 * TAG)
  await loeschen(a, ids[0])
  expect(await werte(a), 'gleich nach dem Löschen ist der Eintrag auf A weg').toEqual([3100])
  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)
  await stand('bestand-f3', k, [a, b])
  expect.soft(dbWerte(k.id), 'die gelöschte Messung ist auf dem Server still zurück').toEqual([3100])
  expect.soft(await werte(a), 'die gelöschte Messung ist auf dem löschenden Gerät still zurück').toEqual([3100])
  expect(await werte(b), 'die gelöschte Messung steht noch auf dem zweiten Gerät').toEqual([3100])
})

test('F3 «Aktivitäten löschen» (sehr viele, rein lokal) verdrängt keine ungesendete Löschung', async ({ browser }) => {
  const { k, a, b, ids } = await paar(browser, 'bf3a')
  // 2100 importierte Einheiten: der Import über 2100 Dateien ist hier nicht sinnvoll, Gerätespeicher setzen.
  await athletAendern(a, (x) => ({
    ...x,
    activities: Array.from({ length: 2100 }, (_, i) => {
      const t = new Date(Date.UTC(2019, 0, 1) + i * TAG).toISOString()
      return { id: `akt-${i}`, source: 'strava' as const, startedAt: t, day: t.slice(0, 10), hour: 8, sport: 'run' as const, name: '', distanceM: 5000, movingS: 1800, elapsedS: 1800, avgHr: null, maxHr: null, elevM: null, gear: null, calories: null, cadence: null }
    }),
  }))
  await loeschen(a, ids[0])
  expect(await werte(a), 'gleich nach dem Löschen ist die Messung auf A weg').toEqual([3100])

  await a.page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await a.page.getByTestId('runs-clear').click()
  await a.page.getByTestId('runs-clear-confirm').click()
  await expect.poll(async () => (await aktiver(a)).activities.length, { message: 'die Einheiten sind gelöscht' }).toBe(0)

  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)
  await stand('bestand-f3-aktivitaeten', k, [a, b])
  expect.soft(dbWerte(k.id), 'die ungesendete Löschung wurde verdrängt: Messung ist auf dem Server zurück').toEqual([3100])
  expect.soft(await werte(a), 'die ungesendete Löschung wurde verdrängt: Messung ist auf A zurück').toEqual([3100])
  expect(await werte(b), 'die ungesendete Löschung wurde verdrängt: Messung steht noch auf B').toEqual([3100])
})

// --- F4: mehr als 2000 Löschungen vor einem Abgleich ---------------------------------------

test('F4 2250 von 2300 Tagebuchtagen vor einem Abgleich gelöscht: genau die anderen 50 bleiben', async ({ browser }) => {
  const k = await konto('bf4')
  const a = await neu(browser, 'A')
  const tag = (i: number) => new Date(Date.UTC(2018, 0, 1) + i * TAG).toISOString().slice(0, 10)
  const AT = '2025-06-01T12:00:00.000Z'
  // 2300 Tage: über die Oberfläche nicht herstellbar, Gerätespeicher setzen.
  await athletAendern(a, (x) => ({
    ...x,
    diary: Array.from({ length: 2300 }, (_, i) => ({ id: `d${String(i).padStart(4, '0')}`, day: tag(i), weightKg: 70 + (i % 10), sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT })),
  }))
  await anmelden(a, k)
  await abgleichen(a)
  await expect.poll(() => lebend(k.id).length, { timeout: 90_000, message: 'Ausgangslage: alle 2300 im Konto' }).toBe(2300)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  await expect.poll(async () => (await aktiver(b)).diary.length, { timeout: 60_000, message: 'Ausgangslage auf B' }).toBe(2300)

  // Gelöscht wird ohne Netz. Die App hat dafür keine Sammelhandlung; die Marken
  // entstehen mit derselben Funktion, die jede Löschhandlung durchläuft.
  await speicher(a, (before) => {
    const davor = before as unknown as StoredData
    return markDeletions(davor, { ...davor, athletes: davor.athletes.map((x) => (x.id === davor.activeAthleteId ? { ...x, diary: x.diary.filter((d) => d.id >= 'd2250') } : x)) })
  })
  expect((await aktiver(a)).diary.length, 'Ausgangslage: auf A sind 50 Tage übrig').toBe(50)
  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)

  const soll = Array.from({ length: 50 }, (_, i) => `d${2250 + i}`)
  const server = lebend(k.id).map((r) => r.entry_id).sort()
  const hier = (await aktiver(a)).diary.map((d) => d.id).sort()
  const dort = (await aktiver(b)).diary.map((d) => d.id).sort()
  festhalten('bestand-f4', { server: server.length, a: hier.length, b: dort.length })
  expect.soft(server.length, 'gelöschte Tagebuchtage stehen wieder (oder noch) im Konto').toBe(50)
  expect.soft(server, 'auf dem Server bleiben genau die nicht gelöschten Tage').toEqual(soll)
  expect.soft(hier, 'auf A bleiben genau die nicht gelöschten Tage').toEqual(soll)
  expect(dort, 'auf dem zweiten Gerät bleiben genau die nicht gelöschten Tage').toEqual(soll)
})

// --- Nr. 3: «Demodaten laden» im eigenen Bestand -----------------------------------------------

/** Alles, wo ein Eintrag ausserhalb der laufenden Zweitschrift überleben kann: Speicher und Sicherungen. */
const abgelegt = (g: Geraet): Promise<string> =>
  g.page.evaluate(async () => {
    const teile = [JSON.stringify(localStorage)]
    const db = await new Promise<IDBDatabase | null>((resolve) => {
      const open = indexedDB.open('kydon')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => resolve(null)
    })
    if (db && db.objectStoreNames.contains('snapshots')) {
      const store = db.transaction('snapshots').objectStore('snapshots')
      const lese = <T>(r: IDBRequest<T>) => new Promise<T>((resolve) => { r.onsuccess = () => resolve(r.result) })
      // «current» ist die laufende Zweitschrift, keine Sicherung: sie wird beim nächsten Schreiben ersetzt.
      for (const key of await lese(store.getAllKeys())) {
        if (key === 'current') continue
        teile.push(JSON.stringify(await lese(db.transaction('snapshots').objectStore('snapshots').get(key))))
      }
    }
    db?.close()
    return teile.join('\n')
  })

test('Nr. 3 «Demodaten laden» im eigenen Bestand: nichts Ungesendetes geht verloren, keine Beispieldaten im Konto', async ({ browser }) => {
  const k = await konto('bdemo')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await tagebuch(a, { gewicht: 80 }, 1)
  await abgleichen(a)
  await tagebuch(a, { gewicht: 81 })
  expect(lebend(k.id).map((r) => r.payload.weightKg), 'Ausgangslage: nur der gesendete Tag ist im Konto').toEqual([80])
  expect((await aktiver(a)).diary.map((d) => d.weightKg).sort(), 'Ausgangslage: beide Tage auf dem Gerät').toEqual([80, 81])
  expect((await aktiver(a)).results, 'Ausgangslage: keine Ergebnisse').toEqual([])
  const dateien: string[] = []
  a.page.on('download', (d) => void d.path().then((p) => dateien.push(readFileSync(p, 'utf8'))))

  await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await expect(a.page.getByRole('button', { name: 'Exportieren' }), 'das Profil steht').toBeVisible()
  const knopf = a.page.getByRole('button', { name: 'Demodaten laden' })
  // Der Knopf darf künftig fehlen. Gibt es ihn, wird er getippt.
  const sichtbar = await knopf.isVisible()
  const geladen = () => bestand(a).then((b) => b.athletes.some((x) => x.id === 'demo-athlete' || x.results.length > 0))
  const abbrechen = a.page.getByRole('button', { name: /abbrechen/i })
  let gefragt = false
  if (sichtbar) {
    await knopf.click()
    await expect.poll(async () => (await geladen()) || (await abbrechen.count()) > 0, { timeout: 10_000 }).toBe(true).catch(() => null)
    gefragt = !(await geladen()) && (await abbrechen.count()) > 0
    if (gefragt) {
      // Fragt die App, gilt zuerst: «Abbrechen» verliert nichts. Danach ausdrücklich Ja:
      // auch dann gehören keine Beispieldaten ins Konto.
      await abbrechen.first().click()
      expect((await aktiver(a)).diary.map((d) => d.weightKg).sort(), 'nach «Abbrechen» ist noch alles da').toEqual([80, 81])
    }
  }
  const nachHandlung = await abgelegt(a)
  const abgleich = async () => {
    a.netz = true
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const vorher = (await syncStand(a)).lastSyncedAt
    await a.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect.poll(async () => (await syncStand(a)).lastSyncedAt, { timeout: 60_000, message: 'Abgleich abgeschlossen' }).not.toBe(vorher)
    await ruhe(a)
    a.netz = false
  }
  await abgleich()

  const gewichte = lebend(k.id).map((r) => r.payload.weightKg)
  const geraetDanach = await abgelegt(a)
  const gesichert = [nachHandlung, geraetDanach, ...dateien].some((t) => /"weightKg":\s*81[,}]/.test(t))
  await stand('bestand-nr3', k, [a], { sichtbar, gefragt, gesichert, dateien: dateien.length })
  expect.soft(gewichte.includes(81) || gesichert, 'der ungesendete Tagebuchtag (81 kg) ist weg: nicht im Konto, nicht auf dem Gerät, in keiner Sicherung').toBe(true)
  const beispiele = () => ({
    demoAthlet: dokumente(k.id).some((d) => d.athlete_id === 'demo-athlete' && !d.deleted_at),
    messungen: dbWerte(k.id).length,
    trainings: lebend(k.id, 'workout').length,
    fremdeTage: lebend(k.id).map((r) => r.payload.weightKg).filter((w) => w !== 80 && w !== 81).length,
  })
  const keine = { demoAthlet: false, messungen: 0, trainings: 0, fremdeTage: 0 }
  expect.soft(beispiele(), 'Beispieldaten sind im Konto gelandet').toEqual(keine)

  if (gefragt) {
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await knopf.click()
    await a.page.getByRole('button', { name: /^(ja\b|.*(ersetzen|fortfahren|bestätigen)|demodaten laden$)/i }).last().click()
    await abgleich()
    await stand('bestand-nr3-ja', k, [a])
    expect(beispiele(), 'nach ausdrücklichem Ja sind Beispieldaten im Konto gelandet').toEqual(keine)
  }
})

// --- Teams --------------------------------------------------------------------------------------

/** Teaminhaber mit Teamstufe (Freischaltung schreibt nur der Server: hier per SQL gesät). */
async function inhaberMitTeam(browser: Parameters<typeof geraet>[0], name: string) {
  const inhaber = await konto(name, 'coach')
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  const a = await neu(browser, 'Inhaber')
  await anmelden(a, inhaber)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  expect((await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })).status).toBeLessThan(300)
  const einladung = async () => (await rpc(inhaber.token, 'create_team_invite')).body as string
  return { inhaber, a, einladung }
}

/** Den Beitrittsbildschirm bedienen. `wahl` nur, wenn die Frage gestellt wird. */
async function beitreten(g: Geraet, code: string, wahl?: 'mitnehmen' | 'behalten') {
  g.netz = true
  await g.page.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
  const knopf = g.page.getByRole('button', { name: 'Beitreten', exact: true })
  await expect(knopf).toBeVisible()
  if (wahl) await g.page.getByRole('radio', { name: wahl === 'mitnehmen' ? /Ins Team übernehmen/ : /In meinem eigenen Konto lassen/ }).check()
  await knopf.click()
}
const mitglied = (k: Konto) => sql(`select 1 from public.team_members where user_id = '${k.id}'`).length

/** Abgleich, bei dem der Bestand wechseln darf (dabei wird der Zeitpunkt kurz leer). */
async function abgleichMitWechsel(g: Geraet) {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const vorher = (await syncStand(g)).lastSyncedAt
  await g.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect.poll(async () => { const t = (await syncStand(g)).lastSyncedAt; return t != null && t !== vorher }, { timeout: 40_000, message: `${g.name}: Abgleich abgeschlossen` }).toBe(true)
  await ruhe(g)
  g.netz = false
}

// --- Nr. 4: Widerruf und die Angaben des Trainers -------------------------------------------------

async function einwilligen(g: Geraet, k: Konto) {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('sensitive-ask').click()
  await g.page.getByTestId('sensitive-setting-age').check()
  await g.page.getByTestId('sensitive-grant').click()
  await expect.poll(() => sql(`select 1 from public.sensitive_consents where user_id = '${k.id}' and withdrawn_at is null`).length, { timeout: 30_000, message: 'Einwilligung auf dem Server' }).toBe(1)
  await expect(g.page.getByTestId('sensitive-withdraw')).toBeEnabled({ timeout: 30_000 })
  await ruhe(g)
  g.netz = false
}

async function schlaf(g: Geraet, stunden: number, tageZurueck = 0) {
  await g.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  for (let i = 0; i < tageZurueck; i++) await g.page.getByRole('button', { name: 'Vortag' }).click()
  const feld = g.page.getByLabel(/^Schlaf(?!qual)/).first()
  await feld.fill(String(stunden))
  await feld.blur()
  await expect.poll(async () => (await aktiver(g)).diary.some((d) => d.sleepHours === stunden)).toBe(true)
}
const dbSchlaf = (owner: string) => lebend(owner).map((r) => (r.payload.sleepHours ?? null) as number | null).sort()

test('Nr. 4 Widerruf des Inhabers räumt nicht später die Angaben eines Trainers mit eigener Einwilligung', async ({ browser }) => {
  const { inhaber, a, einladung } = await inhaberMitTeam(browser, 'bn4t')
  const trainer = await konto('bn4c', 'coach')
  const c = await neu(browser, 'Trainer')
  await anmelden(c, trainer)
  await beitreten(c, await einladung())
  await expect.poll(() => mitglied(trainer), { timeout: 30_000, message: 'Mitglied im Team' }).toBe(1)
  await ruhe(c)
  await abgleichMitWechsel(c)
  expect(await werte(c), 'der Teambestand ist da').toEqual([3000])

  await einwilligen(a, inhaber)
  await einwilligen(c, trainer)
  await schlaf(a, 7, 1)
  await abgleichen(a)
  await abgleichen(c)
  expect(dbSchlaf(inhaber.id), 'Ausgangslage: Schlaf des Inhabers im Konto').toEqual([7])

  // Widerruf im Profil von Gerät 1, danach ist der Schlaf im Konto weg.
  a.netz = true
  await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await a.page.getByTestId('sensitive-withdraw').click()
  await expect.poll(() => sql(`select 1 from public.sensitive_consents where user_id = '${inhaber.id}' and withdrawn_at is not null`).length, { timeout: 30_000, message: 'Widerruf auf dem Server' }).toBe(1)
  await ruhe(a)
  await abgleichen(a)
  await expect.poll(() => dbSchlaf(inhaber.id), { message: 'Ausgangslage: Gerät 1 hat geräumt' }).toEqual([null])

  await schlaf(c, 6.5)
  await abgleichen(c)
  expect(dbSchlaf(inhaber.id), 'Ausgangslage: der Schlaf des Trainers ist im Konto').toContain(6.5)

  // Ein neues Gerät des Inhabers gleicht ab, danach noch einmal der Trainer.
  const d = await neu(browser, 'Inhaber, Gerät 2')
  await anmelden(d, inhaber)
  await abgleichen(d)
  await abgleichen(c)
  await stand('bestand-nr4', [inhaber, trainer], [a, c, d], { schlafImKonto: dbSchlaf(inhaber.id), trainer: (await aktiver(c)).diary.map((x) => x.sleepHours) })
  expect.soft(dbSchlaf(inhaber.id), 'der Schlafwert des Trainers wurde auf dem Server still gelöscht').toContain(6.5)
  expect((await aktiver(c)).diary.map((x) => x.sleepHours), 'der Schlafwert wurde auf dem Trainergerät still gelöscht').toContain(6.5)
})

// --- Nr. 5: gescheiterter Beitritt darf keine Wahl hinterlassen ------------------------------------

test('Nr. 5 gescheitertes «mitnehmen» auf Gerät 1, später «behalten» auf Gerät 2: der Privatkunde kommt nicht ins Team', async ({ browser }) => {
  const { inhaber, einladung } = await inhaberMitTeam(browser, 'bn5t')
  const trainer = await konto('bn5c', 'coach')
  const g1 = await neu(browser, 'Trainer, Gerät 1')
  await athletAendern(g1, (x) => ({ ...x, name: 'Privatkunde Pruef' }))
  await anmelden(g1, trainer)
  g1.netz = false
  await messen(g1, 3100)
  await abgleichen(g1)
  const g2 = await neu(browser, 'Trainer, Gerät 2')
  await anmelden(g2, trainer)
  await abgleichen(g2)
  expect(await werte(g2), 'Ausgangslage: Privatkunde auf Gerät 2').toEqual([3100])

  // Die Einladung ist abgelaufen (die Zeit wird per SQL vorgestellt).
  const abgelaufen = await einladung()
  ausfuehren(`update public.team_invites set expires_at = now() - interval '1 day' where team_id in (select id from public.teams where owner_id = '${inhaber.id}')`)
  await beitreten(g1, abgelaufen, 'mitnehmen')
  await expect(g1.page.getByRole('alert').filter({ hasText: /Code gilt nicht/ }), 'der Beitritt scheitert am Server').toBeVisible({ timeout: 20_000 })
  await ruhe(g1)
  g1.netz = false
  expect(mitglied(trainer), 'Ausgangslage: nicht im Team').toBe(0)
  expect(dbWerte(inhaber.id), 'Ausgangslage: das Team hat nur seinen Bestand').toEqual([3000])

  await beitreten(g2, await einladung(), 'behalten')
  await expect.poll(() => mitglied(trainer), { timeout: 30_000, message: 'Mitglied im Team' }).toBe(1)
  await ruhe(g2)
  await abgleichMitWechsel(g2)
  expect(dbWerte(inhaber.id), 'Ausgangslage: Gerät 2 hat nichts ins Team getragen').toEqual([3000])

  await abgleichMitWechsel(g1)
  await stand('bestand-nr5', [inhaber, trainer], [g1, g2])
  expect.soft(dokumente(inhaber.id).filter((d) => !d.deleted_at).map((d) => d.document.name), 'der Privatkunde liegt im Teambestand').not.toContain('Privatkunde Pruef')
  expect.soft(dbWerte(inhaber.id), 'Gerät 1 hat die private Messung ins Team geladen').toEqual([3000])
  expect(dbWerte(trainer.id), 'die private Messung bleibt im eigenen Konto').toEqual([3100])
})

// --- Nr. 7: zwei Geräte löschen denselben Eintrag ---------------------------------------------------

test('Nr. 7 beide Geräte löschen offline denselben Eintrag: danach kommt der Abgleich zur Ruhe', async ({ browser }) => {
  const { k, a, b, ids } = await paar(browser, 'bn7')
  await loeschen(a, ids[0])
  await loeschen(b, ids[0])
  const revisionen = () => ({ zaehler: zaehler(k.id), dokument: dokumente(k.id).map((d) => d.revision) })
  const verlauf: ReturnType<typeof revisionen>[] = []
  const runde = async () => {
    await abgleichen(a)
    await abgleichen(b)
    verlauf.push(revisionen())
  }
  // Drei Runden zum Austauschen, dann drei, in denen sich nichts mehr ändern darf.
  for (let i = 0; i < 3; i++) await runde()
  expect(dbWerte(k.id), 'Ausgangslage: die Messung ist gelöscht').toEqual([3100])
  const ruhig = revisionen()
  for (let i = 0; i < 3; i++) await runde()
  await stand('bestand-nr7', k, [a, b], { verlauf })
  for (const g of [a, b]) {
    expect(await werte(g), `${g.name}: bleibt gelöscht`).toEqual([3100])
    expect(await konflikte(g)).toEqual([])
  }
  expect(revisionen(), `ohne Änderung wird das Dokument immer neu geschrieben: ${JSON.stringify(verlauf)}`).toEqual(ruhig)
})
