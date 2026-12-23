import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { SENSITIVE_CONSENT_VERSION } from '../../src/lib/sensitiveConsent'
import { abgleichen, abmelden, aktiver, anmelden, befinden, bestand, einwilligen, entscheiden, geraet, geraetKurz, gesundheitImSpeicher, koerper, konflikte, korrigieren, loeschen, messen, ruhe, syncStand, tagebuch, tagebuchKennung, uhrStellen, ungesendet, werte, widerrufen, type Geraet, type Wahl } from './geraet'
import { nachgleichen } from './handgriffe'
import { anfrage, ausfuehren, dbKurz, dokumente, festhalten, konto, reihen, rpc, sql, zaehler, type Konto } from './stack'

/**
 * Die 16 Abgleichsszenarien aus docs/audit/supabase-lokal.md und sechs weitere
 * (17–22: Einwilligung, Beitritt mit offenen Löschungen, grosse Bestände,
 * Ab- und Anmelden) gegen einen echten lokalen Supabase-Stack. Erwartet wird, was der Nutzer entschieden hat
 * (ENTSCHEIDUNGEN.md, N8): nur anderswo Geändertes kommt von selbst, Unabhängiges
 * bleibt beidseitig, Konkurrierendes wird gegenübergestellt, nichts geht still
 * verloren. Geprüft werden je Fall die Gerätestände UND die Datenbankzeilen.
 *
 * Aufruf: siehe docs/sprint/ABGLEICH-REAL.md.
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

/** Zwei angemeldete Geräte desselben Kontos; auf A liegen `start`, beide sind abgeglichen. */
async function paar(browser: Parameters<typeof geraet>[0], name: string, start: number[] = [3000]) {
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

const dbWerte = (owner: string, athlet?: string) =>
  dokumente(owner).filter((d) => !athlet || d.athlete_id === athlet).flatMap((d) => (d.document.results ?? []).map((r) => Number(r.score))).sort((x, y) => x - y)
const lebend = (owner: string, art = 'diary') => reihen(owner).filter((r) => r.kind === art && !r.deleted_at)

async function stand(nr: string, k: Konto | Konto[], geraete: Geraet[], dazu: object = {}) {
  const konten = Array.isArray(k) ? k : [k]
  festhalten(nr, { datenbank: Object.fromEntries(konten.map((x) => [x.email.split('.')[0], dbKurz(x.id)])), geraete: await Promise.all(geraete.map(geraetKurz)), ...dazu })
}

test('01 unabhängige Messungen gleichzeitig: beide überall, keine Rückfrage', async ({ browser }) => {
  const { k, a, b } = await paar(browser, 's01')
  await messen(a, 3100)
  await messen(b, 3200)
  // Beide zugleich: hier entscheidet die Datenbank, wer zuerst schreibt.
  await Promise.all([abgleichen(a), abgleichen(b)])
  await abgleichen(a)
  await abgleichen(b)
  await stand('01', k, [a, b])
  expect(dbWerte(k.id)).toEqual([3000, 3100, 3200])
  for (const g of [a, b]) {
    expect(await werte(g)).toEqual([3000, 3100, 3200])
    expect(await konflikte(g)).toEqual([])
  }
})

test('01b zufällig derselbe Wert, auf jedem Gerät eigens gemessen: beide Messungen bleiben', async ({ browser }) => {
  const { k, a, b } = await paar(browser, 's01b')
  await messen(a, 3100)
  await messen(b, 3100)
  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)
  await stand('01b', k, [a, b])
  expect(dbWerte(k.id)).toEqual([3000, 3100, 3100])
  for (const g of [a, b]) {
    expect(await werte(g)).toEqual([3000, 3100, 3100])
    expect(await konflikte(g)).toEqual([])
  }
})

for (const [wahl, db] of [['local', [3222]], ['server', [3111]], ['both', [3111, 3222]]] as [Wahl, number[]][])
  test(`02 derselbe Messwert auf beiden korrigiert: Gegenüberstellung, Wahl «${wahl}»`, async ({ browser }) => {
    const { k, a, b, ids } = await paar(browser, 's02')
    await korrigieren(a, ids[0], 3111)
    await korrigieren(b, ids[0], 3222)
    await abgleichen(a)
    await abgleichen(b)
    await stand(`02-${wahl}-vorher`, k, [a, b])
    // Bis zur Entscheidung: beide Fassungen erhalten, nichts überschrieben.
    expect(dbWerte(k.id)).toEqual([3111])
    expect(await werte(b)).toEqual([3222])
    const frage = b.page.getByTestId('conflict')
    await expect(frage).toHaveCount(1)
    await expect(frage).toContainText(/3[.’'\s]?111/)
    await expect(frage).toContainText(/3[.’'\s]?222/)
    for (const w of ['local', 'server', 'both']) await expect(b.page.getByTestId(`conflict-keep-${w}`)).toBeVisible()
    await entscheiden(b, wahl)
    await abgleichen(b)
    await abgleichen(a)
    await stand(`02-${wahl}`, k, [a, b])
    expect(dbWerte(k.id)).toEqual(db)
    for (const g of [a, b]) {
      expect(await werte(g)).toEqual(db)
      expect(await konflikte(g)).toEqual([])
    }
  })

test('03 nur anderswo geändert: ohne Rückfrage übernommen', async ({ browser }) => {
  const { k, a, b, ids } = await paar(browser, 's03')
  await korrigieren(a, ids[0], 3150)
  await tagebuch(a, { gewicht: 80 })
  await abgleichen(a)
  await abgleichen(b)
  await stand('03', k, [a, b])
  expect(dbWerte(k.id)).toEqual([3150])
  expect(await werte(b)).toEqual([3150])
  expect((await aktiver(b)).diary.map((d) => d.weightKg)).toEqual([80])
  expect(await konflikte(b)).toEqual([])
})

test('04 mehrere Tage offline: alles kommt an, keine Anmeldeschleife', async ({ browser }) => {
  const k = await konto('s04')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  // B lebt vier Tage zurück und holt auf: beim Wiederverbinden stimmt seine Uhr,
  // und die gespeicherte Sitzung ist nach dieser Uhr seit Tagen abgelaufen.
  const b = await neu(browser, 'B', { uhrMs: -4 * TAG })
  await anmelden(b, k)
  await abgleichen(b)
  for (const [i, m] of [3010, 3020, 3030].entries()) {
    await uhrStellen(b, (i - 3) * TAG)
    await messen(b, m)
    await tagebuch(b, { gewicht: 80 + i })
  }
  await messen(a, 3100)
  await tagebuch(a, { gewicht: 90 })
  await abgleichen(a)
  await uhrStellen(b, 0)
  const vorher = b.anfragen.length
  await abgleichen(b)
  const still = await ruhe(b, 5_000, 25_000)
  const auth = b.anfragen.slice(vorher).filter((x) => x.was.includes('/auth/')).map((x) => `${x.was} ${x.status}`)
  await abgleichen(a)
  await stand('04', k, [a, b], { auth, still })
  expect(dbWerte(k.id)).toEqual([3000, 3010, 3020, 3030, 3100])
  expect(lebend(k.id).map((r) => r.payload.weightKg).sort()).toEqual([80, 81, 82, 90])
  for (const g of [a, b]) {
    expect(await werte(g)).toEqual([3000, 3010, 3020, 3030, 3100])
    expect((await aktiver(g)).diary.map((d) => d.weightKg).sort()).toEqual([80, 81, 82, 90])
    expect(await konflikte(g)).toEqual([])
  }
  expect(still, 'nach dem Abgleich ist Ruhe').toBe(true)
  expect(auth.filter((x) => x.includes('refresh_token')).length, `Auffrischungen: ${auth.join(' | ')}`).toBeLessThanOrEqual(2)
})

test('05 Abbrüche beim Schreiben: am Ende steht alles genau einmal da', async ({ browser }) => {
  const { k, a, b } = await paar(browser, 's05')
  const dokument = (m: string, p: string) => (m === 'PATCH' || m === 'POST') && p.endsWith('/athlete_documents')
  const reihe = (m: string, p: string) => m === 'POST' && p.endsWith('/rpc/push_series')
  const zwischen: object[] = []
  for (const [i, [trifft, art]] of ([[dokument, 'vor'], [dokument, 'nach'], [reihe, 'vor'], [reihe, 'nach']] as const).entries()) {
    await messen(a, 3101 + i)
    await tagebuch(a, { gewicht: 70 + i }, i)
    a.stoerungen.push({ trifft, art })
    // Mitten im Lauf bricht die Leitung ab, das Gerät wird geschlossen, später geht es weiter.
    a.netz = true
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await a.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect.poll(() => a.stoerungen.length, { timeout: 20_000, message: 'die Störung hat getroffen' }).toBe(0)
    a.netz = false
    await a.page.goto('about:blank')
    zwischen.push({ stoerung: `${trifft === dokument ? 'Dokument' : 'Zeitreihe'}, ${art}`, messungen: dbWerte(k.id), tage: lebend(k.id).length })
    await abgleichen(a)
    expect(await konflikte(a), 'kein Konflikt mit sich selbst').toEqual([])
  }
  await abgleichen(b)
  await stand('05', k, [a, b], { zwischen })
  expect(dbWerte(k.id)).toEqual([3000, 3101, 3102, 3103, 3104])
  expect(lebend(k.id).map((r) => r.payload.weightKg).sort()).toEqual([70, 71, 72, 73])
  expect(await werte(b)).toEqual([3000, 3101, 3102, 3103, 3104])
  expect((await aktiver(b)).diary).toHaveLength(4)
  expect(await konflikte(b)).toEqual([])
})

test('06 fünfmal wiederholt: keine Zeile neu geschrieben', async ({ browser }) => {
  const { k, a, b } = await paar(browser, 's06', [3000, 3100])
  await tagebuch(a, { gewicht: 80 })
  await abgleichen(a)
  await abgleichen(b)
  const vorher = { zaehler: zaehler(k.id), dok: dokumente(k.id).map((d) => d.revision), reihen: reihen(k.id).map((r) => r.revision) }
  for (let i = 0; i < 5; i++) {
    await abgleichen(a)
    await abgleichen(b)
  }
  const nachher = { zaehler: zaehler(k.id), dok: dokumente(k.id).map((d) => d.revision), reihen: reihen(k.id).map((r) => r.revision) }
  await stand('06', k, [a, b], { vorher, nachher })
  expect(nachher).toEqual(vorher)
  expect(await werte(b)).toEqual([3000, 3100])
})

test('07 auf A gelöscht, B war offline und unverändert: bleibt gelöscht', async ({ browser }) => {
  const { k, a, b, ids } = await paar(browser, 's07', [3000, 3100])
  await loeschen(a, ids[0])
  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)
  await stand('07', k, [a, b])
  expect(dbWerte(k.id)).toEqual([3100])
  for (const g of [a, b]) {
    expect(await werte(g)).toEqual([3100])
    expect(await konflikte(g)).toEqual([])
  }
})

test('08 auf A gelöscht, B offline mit neuer Messung: gelöscht bleibt gelöscht, Neues kommt an', async ({ browser }) => {
  const { k, a, b, ids } = await paar(browser, 's08', [3000, 3100])
  await loeschen(a, ids[0])
  await messen(b, 3300)
  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)
  await stand('08', k, [a, b])
  expect(dbWerte(k.id)).toEqual([3100, 3300])
  for (const g of [a, b]) {
    expect(await werte(g)).toEqual([3100, 3300])
    expect(await konflikte(g)).toEqual([])
  }
})

for (const wahl of ['local', 'server'] as const)
  test(`08b auf A gelöscht, B hat DIESE Messung offline korrigiert: es wird gefragt, «${wahl}»`, async ({ browser }) => {
    const { k, a, b, ids } = await paar(browser, 's08b', [3000, 3100])
    await loeschen(a, ids[0])
    await korrigieren(b, ids[0], 3055)
    await abgleichen(a)
    await abgleichen(b)
    await expect(b.page.getByTestId('conflict')).toContainText('Auf dem anderen Gerät gelöscht')
    expect(await werte(b), 'die Korrektur ist noch da').toEqual([3055, 3100])
    expect(dbWerte(k.id)).toEqual([3100])
    await entscheiden(b, wahl)
    await abgleichen(b)
    await abgleichen(a)
    await stand(`08b-${wahl}`, k, [a, b])
    const soll = wahl === 'local' ? [3055, 3100] : [3100]
    expect(dbWerte(k.id)).toEqual(soll)
    for (const g of [a, b]) expect(await werte(g)).toEqual(soll)
  })

test('09 alte Sicherung zurückspielen: Vorschau, nur Ausgewähltes, Vorsicherung, rückgängig', async ({ browser }, info) => {
  const { k, a, b, ids } = await paar(browser, 's09', [3000, 3100])
  // Sicherung über den echten Knopf.
  await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const [datei] = await Promise.all([a.page.waitForEvent('download'), a.page.getByRole('button', { name: /exportieren|Export/i }).first().click()])
  const pfad = info.outputPath('sicherung.json')
  await datei.saveAs(pfad)
  // Danach: 3000 gelöscht, 3100 auf 3150 korrigiert, 3200 neu.
  await loeschen(a, ids[0])
  await korrigieren(a, ids[1], 3150)
  await messen(a, 3200)
  await abgleichen(a)
  await abgleichen(b)
  expect(dbWerte(k.id)).toEqual([3150, 3200])

  const oeffnen = async () => {
    await a.page.goto('/profil')
    await expect(a.page.getByTestId('sync-panel')).toBeVisible()
    // Als Inhalt, nicht als Pfad: Umlaute im Ausgabeordner kann der Browser hier womöglich nicht öffnen.
    await a.page.getByLabel('Importieren').setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: readFileSync(pfad) })
    await expect(a.page.getByTestId('restore')).toBeVisible({ timeout: 15_000 })
  }
  // 1. Vorschau: nichts vorausgewählt, was gelöscht oder geändert wurde.
  await oeffnen()
  const gruppen: Record<string, string | null> = {}
  for (const s of ['new', 'changed', 'conflict', 'deleted', 'same']) {
    const el = a.page.getByTestId(`restore-${s}`)
    gruppen[s] = (await el.count()) > 0 ? await el.getAttribute('data-count') : '0'
  }
  await expect(a.page.getByTestId('restore-deleted')).toHaveAttribute('data-count', '1')
  await expect(a.page.getByTestId('restore-all-deleted')).not.toBeChecked()
  await expect(a.page.getByTestId('restore-apply')).toBeDisabled()
  await a.page.keyboard.press('Escape')
  await abgleichen(a)
  await abgleichen(b)
  expect(dbWerte(k.id), 'Ansehen ändert nichts').toEqual([3150, 3200])

  // 2. Nur das Gelöschte ausdrücklich zurückholen: überall wieder da, die Korrektur bleibt.
  await oeffnen()
  await a.page.getByTestId('restore-all-deleted').check()
  await a.page.getByTestId('restore-apply').click()
  await expect.poll(() => werte(a)).toEqual([3000, 3150, 3200])
  await abgleichen(a)
  await abgleichen(b)
  const mitte = { datenbank: dbWerte(k.id), b: await werte(b) }

  // 3. Rückgängig aus der automatischen Vorsicherung.
  await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await a.page.getByTestId('restore-undo').click()
  await expect.poll(() => werte(a)).toEqual([3150, 3200])
  await abgleichen(a)
  await abgleichen(b)
  await stand('09', k, [a, b], { gruppen, mitte })
  expect(mitte).toEqual({ datenbank: [3000, 3150, 3200], b: [3000, 3150, 3200] })
  expect(dbWerte(k.id)).toEqual([3150, 3200])
  expect(await werte(b)).toEqual([3150, 3200])
})

test('10 zwei laufende Trainingspläne: keiner wird von selbst beendet', async ({ browser }) => {
  const { k, a, b } = await paar(browser, 's10')
  const plan = async (g: Geraet, name: string) => {
    await g.page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
    await g.page.getByTestId('own-name').fill(name)
    await g.page.getByTestId('own-weeks').fill('4')
    await g.page.getByTestId('own-create-button').click()
    await expect(g.page.getByTestId('own-plan')).toBeVisible()
    await g.page.getByTestId('own-title').fill(`Einheit ${name}`)
    await g.page.getByTestId('own-minutes').fill('60')
    await g.page.getByTestId('own-add-button').click()
    await expect.poll(async () => (await aktiver(g)).trainingBlocks[0]?.sessions.length).toBe(1)
  }
  await plan(a, 'Plan A')
  await plan(b, 'Plan B')
  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)
  const lauf = async (g: Geraet) => Object.fromEntries((await aktiver(g)).trainingBlocks.map((p) => [p.name, `${p.status}/${p.sessions.length}`]))
  const inDb = () => Object.fromEntries((dokumente(k.id)[0].document.trainingBlocks ?? []).map((p) => [p.name, `${p.status}/${(p.sessions as unknown[]).length}`]))
  const beide = { 'Plan A': 'active/1', 'Plan B': 'active/1' }
  const vorher = { db: inDb(), a: await lauf(a), b: await lauf(b), hinweisA: await a.page.getByTestId('sync-attention').getAttribute('data-kind'), hinweisB: null as string | null }
  await b.page.goto('/', { waitUntil: 'domcontentloaded' })
  vorher.hinweisB = await b.page.getByTestId('sync-attention').getAttribute('data-kind')
  await stand('10-vorher', k, [a, b], { vorher })
  expect(vorher).toEqual({ db: beide, a: beide, b: beide, hinweisA: 'plans', hinweisB: 'plans' })
  // Der Mensch wählt; der andere Plan pausiert mit allen Einheiten.
  await b.page.goto('/plan', { waitUntil: 'domcontentloaded' })
  await expect(b.page.getByTestId('plan-choice')).toBeVisible()
  await b.page.getByRole('button', { name: /Plan A/ }).and(b.page.locator('[data-testid^="plan-continue-"]')).click()
  const gewaehlt = { 'Plan A': 'active/1', 'Plan B': 'paused/1' }
  await expect.poll(() => lauf(b)).toEqual(gewaehlt)
  await abgleichen(b)
  await abgleichen(a)
  await stand('10', k, [a, b])
  expect(inDb()).toEqual(gewaehlt)
  expect(await lauf(a)).toEqual(gewaehlt)
})

test('11 verstellte Geräteuhr: sie entscheidet nichts, keine Anmeldeschleife', async ({ browser }) => {
  const k = await konto('s11')
  const a = await neu(browser, 'A (+3 Tage)', { uhrMs: 3 * TAG })
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  // Derselbe Kalendertag: für A liegt er drei Tage zurück. A schreibt zuerst.
  // Die Kennung von A bleibt: der andere Fall ist Szenario 12 und hat mit der Uhr nichts zu tun.
  await tagebuch(a, { gewicht: 80 }, 3)
  await tagebuchKennung(a, '1-a')
  await tagebuch(b, { gewicht: 81 })
  await tagebuchKennung(b, '2-b')
  await abgleichen(a)
  await abgleichen(b)
  const frage = b.page.getByTestId('conflict')
  await stand('11-vorher', k, [a, b])
  await expect(frage).toHaveCount(1)
  await expect(frage).toContainText('80')
  await expect(frage).toContainText('81')
  expect((await aktiver(b)).diary.map((d) => d.weightKg), 'die spätere Eingabe ist noch da').toEqual([81])
  await entscheiden(b, 'local')
  await abgleichen(b)
  // A bleibt am Netz: bei falscher Uhr darf keine Schleife von Anmeldungen laufen.
  const vorher = a.anfragen.length
  await abgleichen(a, { online: true })
  await a.page.goto('/', { waitUntil: 'domcontentloaded' })
  await a.page.waitForTimeout(30_000)
  const seither = a.anfragen.slice(vorher)
  const jeArt: Record<string, number> = {}
  for (const x of seither) jeArt[`${x.was} ${x.status}`] = (jeArt[`${x.was} ${x.status}`] ?? 0) + 1
  a.netz = false
  await stand('11', k, [a, b], { anfragenInRund40s: seither.length, jeArt })
  expect(lebend(k.id).map((r) => r.payload.weightKg)).toEqual([81])
  for (const g of [a, b]) expect((await aktiver(g)).diary.map((d) => d.weightKg)).toEqual([81])
  expect(seither.filter((x) => x.was.includes('refresh_token')).length, JSON.stringify(jeArt)).toBeLessThanOrEqual(2)
  expect(seither.length, JSON.stringify(jeArt)).toBeLessThan(40)
})

/*
 * Legen zwei Geräte denselben Tag an, bleibt eine der beiden Kennungen: die
 * kleinere. Beide Reihenfolgen und beide Entscheidungen, denn für das erste
 * Gerät ändert sich im einen Fall nur der Inhalt, im andern auch die Kennung.
 */
for (const [wer, idA, idB] of [['A', '1-a', '2-b'], ['B', '2-a', '1-b']])
  for (const wahl of ['local', 'server'] as const)
    test(`12 derselbe Tagebuchtag auf zwei Geräten, Kennung von ${wer} bleibt, «${wahl}»`, async ({ browser }) => {
      const { k, a, b } = await paar(browser, 's12')
      await tagebuch(a, { gewicht: 71 })
      await tagebuchKennung(a, idA)
      await tagebuch(b, { gewicht: 72 })
      await tagebuchKennung(b, idB)
      await abgleichen(a)
      await abgleichen(b)
      const frage = b.page.getByTestId('conflict')
      await expect(frage).toHaveCount(1)
      await expect(frage).toContainText('71')
      await expect(frage).toContainText('72')
      // Tagesregel: Solange gefragt wird, gelten beide Werte, in den Listen der einen Zeile.
      const vorher = { db: lebend(k.id).map((r) => (r.payload as { felder?: { weightKg?: { live: { v: number }[] } } }).felder?.weightKg?.live.map((e) => e.v).sort()), b: (await aktiver(b)).diary.map((d) => d.weightKg) }
      await entscheiden(b, wahl)
      await abgleichen(b)
      // A hat seit seinem letzten Abgleich nichts geändert: es übernimmt, ohne zu fragen.
      await abgleichen(a)
      const soll = [wahl === 'local' ? 72 : 71]
      await stand(`12-${wer}-${wahl}`, k, [a, b], { vorher })
      expect(vorher).toEqual({ db: [[71, 72]], b: [72] })
      expect(lebend(k.id).map((r) => r.payload.weightKg)).toEqual(soll)
      expect((await aktiver(b)).diary.map((d) => d.weightKg)).toEqual(soll)
      expect(await konflikte(a), 'A hat nichts geändert und wird nichts gefragt').toEqual([])
      expect((await aktiver(a)).diary.map((d) => d.weightKg)).toEqual(soll)
    })

test('12b derselbe Tag, verschiedene Angaben: ergänzt, ohne Rückfrage', async ({ browser }) => {
  const { k, a, b } = await paar(browser, 's12b')
  await tagebuch(a, { gewicht: 70 })
  await tagebuch(b, { notiz: 'Beine schwer' })
  await abgleichen(a)
  await abgleichen(b)
  await abgleichen(a)
  await stand('12b', k, [a, b])
  const tage = (list: { weightKg?: unknown; note?: unknown }[]) => list.map((d) => `${d.weightKg}/${d.note || ''}`)
  expect(tage(lebend(k.id).map((r) => r.payload))).toEqual(['70/Beine schwer'])
  for (const g of [a, b]) {
    expect(tage((await aktiver(g)).diary)).toEqual(['70/Beine schwer'])
    expect(await konflikte(g)).toEqual([])
  }
})

test('13 Benutzerwechsel ohne Räumen: nichts wandert ins andere Konto', async ({ browser }) => {
  const [eins, zwei] = [await konto('s13a'), await konto('s13b')]
  const g = await neu(browser, 'Tablet')
  await anmelden(g, eins)
  g.netz = false
  await messen(g, 3000)
  await abgleichen(g)
  await messen(g, 3333)
  await abmelden(g)
  g.netz = false
  // Was der automatische Abgleich beim Abmelden noch schaffte, zählt nicht als Ungesendetes.
  const nachAbmelden = dbWerte(eins.id)
  await anmelden(g, zwei)
  await g.page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'otherAccount', { timeout: 20_000 })
  await ruhe(g)
  const dazwischen = { konto1: dbWerte(eins.id), konto2: dokumente(zwei.id).length + reihen(zwei.id).length }
  await abmelden(g)
  await anmelden(g, eins)
  await abgleichen(g)
  await stand('13', [eins, zwei], [g], { nachAbmelden, dazwischen })
  expect(dazwischen.konto2, 'im zweiten Konto steht nichts').toBe(0)
  expect(dbWerte(eins.id)).toEqual([3000, 3333])
  expect(dokumente(zwei.id)).toEqual([])
  expect(await werte(g)).toEqual([3000, 3333])
  expect(await konflikte(g)).toEqual([])
})

test('14 widerrufene Sitzung: Hinweis, nichts verloren, Messen geht weiter', async ({ browser }) => {
  const { k, a, b } = await paar(browser, 's14')
  await messen(b, 3200)
  // Der Dienst beendet alle Sitzungen des Kontos (überall abmelden).
  const res = await fetch(`${process.env.REAL_API_URL}/auth/v1/logout?scope=global`, { method: 'POST', headers: { apikey: process.env.REAL_ANON_KEY!, authorization: `Bearer ${k.token}` } })
  expect(res.status).toBe(204)
  expect(sql(`select id from auth.sessions where user_id = '${k.id}'`)).toEqual([])
  const vorher = dbWerte(k.id)
  b.netz = true
  await b.page.goto('/', { waitUntil: 'domcontentloaded' })
  const hinweis = b.page.getByTestId('sync-attention')
  const gleich = await expect(hinweis).toHaveAttribute('data-kind', 'signedOut', { timeout: 20_000 }).then(() => true, () => false)
  const nachWiderruf = { hinweis: gleich, db: dbWerte(k.id), geraet: await werte(b) }
  await b.page.reload({ waitUntil: 'domcontentloaded' })
  const nachNeustart = await expect(hinweis).toHaveAttribute('data-kind', 'signedOut', { timeout: 10_000 }).then(() => true, () => false)
  const drin = (await b.page.locator('input[type=password]').count()) === 0
  // Messen geht weiter, ohne Anmeldung (Regel 8).
  await messen(b, 3300)
  await stand('14-vorher', k, [b], { nachWiderruf, nachNeustart, drin })
  expect({ ...nachWiderruf, nachNeustart, drin }).toEqual({ hinweis: true, db: vorher, geraet: [3000, 3200], nachNeustart: true, drin: true })
  await b.page.goto('/', { waitUntil: 'domcontentloaded' })
  await b.page.getByTestId('sync-attention').getByRole('button', { name: 'Neu anmelden' }).click()
  await expect(b.page.locator('input[type=password]')).toBeVisible({ timeout: 20_000 })
  await anmelden(b, k)
  await abgleichen(b)
  await stand('14', k, [a, b])
  expect(dbWerte(k.id)).toEqual([3000, 3200, 3300])
  expect(await werte(b)).toEqual([3000, 3200, 3300])
  expect(await konflikte(b)).toEqual([])
})

/** Teaminhaber mit Teamstufe, einer Messung und einem Einladungscode. */
async function teamGruenden(browser: Parameters<typeof geraet>[0], nr: string, vorher: (a: Geraet) => Promise<void> = async () => {}) {
  const inhaber = await konto(`${nr}t`, 'coach')
  // Freischaltungen schreibt nur der Server (Regel 5): hier per SQL gesät.
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  const a = await neu(browser, 'Inhaber')
  await anmelden(a, inhaber)
  a.netz = false
  await messen(a, 3000)
  await vorher(a)
  await abgleichen(a)
  expect((await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })).status).toBeLessThan(300)
  return { inhaber, a, code: (await rpc(inhaber.token, 'create_team_invite')).body as string }
}
const imTeam = (trainer: Konto) => sql(`select 1 from public.team_members where user_id = '${trainer.id}'`).length

/** Dazu ein Trainer mit leerem Gerät, der über den Code beitritt. */
async function team(browser: Parameters<typeof geraet>[0], nr: string, vorher?: (a: Geraet) => Promise<void>) {
  const { inhaber, a, code } = await teamGruenden(browser, nr, vorher)
  const trainer = await konto(`${nr}c`, 'coach')
  const c = await neu(browser, 'Trainer')
  await anmelden(c, trainer)
  await c.page.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
  // Das Gerät ist leer: nach dem Mitnehmen eigener Athleten wird deshalb nicht gefragt.
  await c.page.getByRole('button', { name: 'Beitreten', exact: true }).click()
  await expect.poll(() => imTeam(trainer), { timeout: 30_000, message: 'Mitglied im Team' }).toBe(1)
  const bestaetigt = await expect(c.page.getByTestId('team-joined')).toBeVisible().then(() => true, () => false)
  const danach = (await c.page.locator('main').innerText()).slice(-600)
  await ruhe(c)
  await abgleichen(c)
  expect(await werte(c), 'der Teambestand ist da').toEqual([3000])
  return { inhaber, trainer, a, c, beitritt: { bestaetigt, danach } }
}

test('15 Trainer aus dem Team entfernt, Messung noch nicht gesendet: sie bleibt gesichert', async ({ browser }, info) => {
  const { inhaber, trainer, a, c, beitritt } = await team(browser, 's15')
  await messen(c, 3222)
  await abgleichen(c)
  await messen(c, 3333)
  expect((await rpc(inhaber.token, 'remove_team_member', { p_user_id: trainer.id })).status).toBeLessThan(300)
  const wechsel = async () => {
    c.netz = true
    await c.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await bestand(c)).athletes.flatMap((x) => x.results).length, { timeout: 30_000, message: 'der Teambestand verlässt das Gerät' }).toBe(0)
    await ruhe(c)
  }
  await wechsel()
  const sicht = {
    einstieg: (await aktiver(c)).profile.onboardingCompletedAt == null,
    hinweisSofort: await c.page.getByTestId('sync-attention').getAttribute('data-kind', { timeout: 5_000 }).catch(() => null),
  }
  await c.page.screenshot({ path: info.outputPath('nach-wechsel.png') })
  const kopien = await c.page.evaluate(() => JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { count: number }[])
  await stand('15-vorher', [inhaber, trainer], [a, c], { beitritt, sicht, kopien: kopien.map((x) => x.count) })
  expect(kopien).toHaveLength(1)
  // Den Einstieg überspringen, wie ihn der Mensch durchliefe, und die Sicherung als Datei holen.
  if (sicht.einstieg) {
    await c.page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      d.athletes[0].profile.onboardingCompletedAt = new Date().toISOString()
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
  }
  await c.page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(c.page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'unsent', { timeout: 20_000 })
  await c.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const [datei] = await Promise.all([c.page.waitForEvent('download'), c.page.getByTestId('sync-unsent-save').click()])
  const pfad = info.outputPath('ungesendet.json')
  await datei.saveAs(pfad)
  const inhalt = JSON.parse(readFileSync(pfad, 'utf8')) as { data: { athletes: { results: { score: number }[] }[] } }
  const gesichert = inhalt.data.athletes.flatMap((x) => x.results.map((r) => r.score))
  await abgleichen(c)
  await abgleichen(a)
  await stand('15', [inhaber, trainer], [a, c], { sicht, gesichert })
  expect(gesichert, 'genau das Ungesendete, sonst nichts').toEqual([3333])
  expect(dbWerte(inhaber.id), 'im Team bleibt, was gesendet war').toEqual([3000, 3222])
  expect(dbWerte(trainer.id), 'ins eigene Konto wandert nichts').toEqual([])
  expect(await werte(a)).toEqual([3000, 3222])
})

test('16 zwei Konten parallel: getrennt', async ({ browser }) => {
  const [eins, zwei] = [await konto('s16a'), await konto('s16b')]
  const [a, b] = [await neu(browser, 'A'), await neu(browser, 'B')]
  await anmelden(a, eins)
  await anmelden(b, zwei)
  a.netz = b.netz = false
  await messen(a, 3001)
  await messen(b, 3002)
  await tagebuch(a, { gewicht: 61 })
  await tagebuch(b, { gewicht: 62 })
  await Promise.all([abgleichen(a), abgleichen(b)])
  await Promise.all([abgleichen(a), abgleichen(b)])
  await stand('16', [eins, zwei], [a, b])
  expect([dbWerte(eins.id), dbWerte(zwei.id)]).toEqual([[3001], [3002]])
  expect([lebend(eins.id), lebend(zwei.id)].map((l) => l.map((r) => r.payload.weightKg))).toEqual([[61], [62]])
  expect(await werte(a)).toEqual([3001])
  expect(await werte(b)).toEqual([3002])
})


// --- 17, 18: gesundheitsnahe Angaben und Einwilligung ------------------------------------------

const heute = (g: Geraet, zurueck = 0) => g.page.evaluate((n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }, zurueck)

/** Gestern Schlaf, Stress und Gewicht; dazu Ruhepuls und Körperfett. */
const GESUND = { schlaf: 7.5, stress: 2, ruhepuls: 52, fett: 14 }
async function gesundheitEintragen(g: Geraet) {
  await tagebuch(g, { gewicht: 75 }, 1)
  await befinden(g, { schlaf: GESUND.schlaf, stress: GESUND.stress }, 1)
  await koerper(g, { ruhepuls: GESUND.ruhepuls, gewicht: 75, fett: GESUND.fett })
}
type Quelle = { restingHr: unknown; biometrics: { measuredOn?: unknown; bodyFatPercent?: unknown }[]; diary: { day?: unknown; sleepHours?: unknown; stress?: unknown }[] }
const gesundheit = (q: Quelle) => ({
  ruhepuls: q.restingHr,
  fett: q.biometrics.map((b) => b.bodyFatPercent ?? null),
  tage: q.diary.filter((d) => d.sleepHours != null || d.stress != null).map((d) => [d.day, d.sleepHours ?? null, d.stress ?? null]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))),
})
const gesundheitDb = (owner: string) => {
  const d = dokumente(owner)[0].document
  return gesundheit({ restingHr: d.profile?.restingHr, biometrics: d.biometrics ?? [], diary: lebend(owner).map((r) => r.payload) })
}
const gesundheitGeraet = async (g: Geraet) => {
  const a = await aktiver(g)
  return gesundheit({ restingHr: a.profile.restingHr, biometrics: a.biometrics, diary: a.diary })
}

test('17 Teamtrainer ohne Einwilligung gleicht ab und ändert: die Gesundheitsangaben des Inhabers bleiben', async ({ browser }) => {
  const { inhaber, trainer, a, c } = await team(browser, 's17', async (g) => {
    await einwilligen(g)
    await gesundheitEintragen(g)
  })
  const [tag, gestern] = [await heute(a), await heute(a, 1)]
  const soll = { ruhepuls: 52, fett: [14], tage: [[gestern, 7.5, 2]] }
  expect(gesundheitDb(inhaber.id), 'schon der Beitritt des Trainers hat Angaben des Inhabers entfernt').toEqual(soll)
  expect(sql(`select 1 from public.sensitive_consents where user_id = '${trainer.id}'`), 'der Trainer wurde nie gefragt').toEqual([])
  // Abgleichen, ohne etwas zu tun: keine Zeile wird geschrieben.
  const vorher = zaehler(inhaber.id)
  await abgleichen(c)
  await abgleichen(c)
  expect(zaehler(inhaber.id), 'ohne Eingabe kein Schreibvorgang').toBe(vorher)
  expect(await gesundheitImSpeicher(c), 'nichts davon auf dem Gerät des Trainers').toEqual([])
  // Der Inhaber trägt heute nur Schlaf ein; beim Trainer ist das kein leerer Tag.
  await befinden(a, { schlaf: 8 })
  await abgleichen(a)
  await abgleichen(c)
  expect((await aktiver(c)).diary.map((d) => [d.day, d.weightKg])).toEqual([[gestern, 75]])
  // Der Trainer ändert genau diese Tage, den Körperwert von heute und misst.
  await tagebuch(c, { gewicht: 77 }, 1)
  await tagebuch(c, { gewicht: 78 })
  await koerper(c, { gewicht: 76.5 })
  await messen(c, 3222)
  await abgleichen(c)
  const nachTrainer = { gesundheit: gesundheitDb(inhaber.id), gewicht: dokumente(inhaber.id)[0].document.biometrics?.map((b) => b.bodyWeightKg) }
  await abgleichen(a)
  await abgleichen(c)
  await abgleichen(a)
  await stand('17', [inhaber, trainer], [a, c], { nachTrainer, beimTrainer: await gesundheitImSpeicher(c) })
  const danach = { ...soll, tage: [[gestern, 7.5, 2], [tag, 8, null]] }
  expect(nachTrainer, 'Datenbank gleich nach dem Trainer').toEqual({ gesundheit: danach, gewicht: [76.5] })
  expect(gesundheitDb(inhaber.id), 'Datenbank am Ende').toEqual(danach)
  expect(await gesundheitGeraet(a), 'Gerät des Inhabers').toEqual(danach)
  // Und die Arbeit des Trainers ist beim Inhaber angekommen, ohne Rückfrage.
  expect(await werte(a)).toEqual([3000, 3222])
  expect((await aktiver(a)).diary.map((d) => [d.day, d.weightKg]).sort()).toEqual([[gestern, 77], [tag, 78]])
  expect((await aktiver(a)).biometrics[0].bodyWeightKg).toBe(76.5)
  expect(await gesundheitImSpeicher(c)).toEqual([])
  expect([await konflikte(a), await konflikte(c)]).toEqual([[], []])
  expect(dokumente(trainer.id), 'ins eigene Konto des Trainers wandert nichts').toEqual([])
})

test('17b Teamtrainer widerruft seine Einwilligung: aus dem Bestand des Inhabers verschwindet nichts', async ({ browser }) => {
  const { inhaber, trainer, a, c } = await team(browser, 's17b', async (g) => {
    await einwilligen(g)
    await gesundheitEintragen(g)
  })
  const gestern = await heute(a, 1)
  const soll = { ruhepuls: 52, fett: [14], tage: [[gestern, 7.5, 2]] }
  await einwilligen(c)
  await abgleichen(c)
  expect(await gesundheitGeraet(c), 'mit Einwilligung kommen sie an').toEqual(soll)
  await widerrufen(c)
  expect(sql<{ w: boolean }>(`select withdrawn_at is not null w from public.sensitive_consents where user_id = '${trainer.id}'`)).toEqual([{ w: true }])
  await tagebuch(c, { gewicht: 77 }, 1)
  await abgleichen(c)
  await abgleichen(a)
  await stand('17b', [inhaber, trainer], [a, c])
  expect(gesundheitDb(inhaber.id)).toEqual(soll)
  expect(await gesundheitGeraet(a)).toEqual(soll)
  expect((await aktiver(a)).diary.map((d) => d.weightKg)).toEqual([77])
})

for (const art of ['fehler', 'vor'] as const)
  test(`18 neues Gerät, die Abfrage der Einwilligung scheitert (${art === 'fehler' ? 'der Dienst antwortet einmal mit 500' : 'keine Verbindung während des ersten Abgleichs'}): nichts wird genullt`, async ({ browser }) => {
    const k = await konto('s18')
    const a = await neu(browser, 'A')
    await anmelden(a, k)
    await einwilligen(a)
    await gesundheitEintragen(a)
    await messen(a, 3000)
    await abgleichen(a)
    const gestern = await heute(a, 1)
    const soll = { ruhepuls: 52, fett: [14], tage: [[gestern, 7.5, 2]] }
    expect(gesundheitDb(k.id), 'Ausgangslage').toEqual(soll)
    const vorher = zaehler(k.id)
    const b = await neu(browser, 'B')
    const frage = { trifft: (method: string, path: string) => method === 'GET' && path.endsWith('/sensitive_consents'), art }
    // Den Netzabbruch fängt die Bibliothek mit eigenen Wiederholungen ab: er dauert deshalb, bis der erste Abgleich vorbei ist.
    b.stoerungen.push({ ...frage, dauernd: art === 'vor' })
    await anmelden(b, k)
    await expect.poll(async () => (await syncStand(b)).lastSyncedAt, { timeout: 40_000, message: 'erster Abgleich auf B' }).not.toBeNull()
    await ruhe(b)
    b.netz = false
    const erster = { gescheitert: b.anfragen.filter((x) => /sensitive_consents \[/.test(x.was)).length, b: await gesundheitGeraet(b), datenbank: gesundheitDb(k.id), geschrieben: zaehler(k.id) - vorher }
    // Auf B dasselbe Gewicht ändern, wieder ohne Auskunft.
    b.stoerungen.splice(0)
    b.stoerungen.push({ ...frage, dauernd: art === 'vor' })
    await tagebuch(b, { gewicht: 76 }, 1)
    await abgleichen(b, { warten: false })
    const zweiter = { b: await gesundheitGeraet(b), datenbank: gesundheitDb(k.id) }
    b.stoerungen.splice(0)
    await abgleichen(b)
    await abgleichen(b)
    await abgleichen(a)
    await stand(`18-${art}`, k, [a, b], { erster, zweiter })
    expect(erster.gescheitert, 'die Abfrage ist wirklich gescheitert').toBeGreaterThan(0)
    expect(erster.datenbank, 'Datenbank nach dem ersten Abgleich').toEqual(soll)
    expect(erster.geschrieben, 'das neue Gerät schreibt nichts').toBe(0)
    expect(zweiter.datenbank, 'Datenbank nach der Änderung ohne Auskunft').toEqual(soll)
    expect(gesundheitDb(k.id), 'Datenbank am Ende').toEqual(soll)
    for (const g of [a, b]) {
      expect(await gesundheitGeraet(g), g.name).toEqual(soll)
      expect((await aktiver(g)).diary.map((d) => d.weightKg), g.name).toEqual([76])
      expect(await werte(g)).toEqual([3000])
      expect(await konflikte(g)).toEqual([])
    }
  })

test('18b Gegenprobe: der eigene ausdrückliche Widerruf räumt die Datenbank, beide Geräte behalten die Angaben', async ({ browser }) => {
  const k = await konto('s18b')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  await einwilligen(a)
  await gesundheitEintragen(a)
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  const gestern = await heute(a, 1)
  const soll = { ruhepuls: 52, fett: [14], tage: [[gestern, 7.5, 2]] }
  expect(await gesundheitGeraet(b), 'B hat sie mit Einwilligung erhalten').toEqual(soll)
  await widerrufen(a)
  const nachWiderruf = gesundheitDb(k.id)
  await abgleichen(b)
  await abgleichen(a)
  await stand('18b', k, [a, b], { nachWiderruf })
  const leer = { ruhepuls: null, fett: [null], tage: [] }
  expect(nachWiderruf).toEqual(leer)
  expect(gesundheitDb(k.id), 'auch das zweite Gerät schreibt sie nicht zurück').toEqual(leer)
  expect(lebend(k.id).map((r) => r.payload.weightKg), 'das Übrige bleibt').toEqual([75])
  expect(await gesundheitGeraet(a)).toEqual(soll)
  expect(await gesundheitGeraet(b)).toEqual(soll)
})

/** Der Dienst ist da, nur der Bestand kommt nicht durch: so bleibt Vorgemerktes vorgemerkt. */
const BESTAND_ZU = { trifft: (_method: string, path: string) => /athlete_documents|athlete_series|sync_revisions|push_series/.test(path), art: 'fehler', dauernd: true } as const

// --- 19: Beitritt mit eigenem Bestand -----------------------------------------------------------

const person = (g: Geraet, name: string) => g.page.getByRole('listitem').filter({ has: g.page.getByRole('textbox', { name: `Name von ${name}`, exact: true }) })
/** Anna (danach aktiv, noch ohne Messung) und Bea mit 3500. Gibt beide Kennungen zurück. */
async function zweiAthleten(g: Geraet): Promise<[string, string]> {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('textbox', { name: /^Name von/ }).first().fill('Anna')
  await g.page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
  await g.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea')
  await expect.poll(async () => (await bestand(g)).athletes.map((x) => x.name)).toEqual(['Anna', 'Bea'])
  const [anna, bea] = (await bestand(g)).athletes.map((x) => x.id)
  const waehlen = async (name: string, id: string) => {
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const knopf = person(g, name).getByRole('button', { name: 'Wechseln' })
    if ((await bestand(g)).activeAthleteId !== id) await knopf.click()
    await expect.poll(async () => (await bestand(g)).activeAthleteId).toBe(id)
  }
  await waehlen('Bea', bea)
  await messen(g, 3500)
  await waehlen('Anna', anna)
  return [anna, bea]
}
async function athletLoeschen(g: Geraet, name: string): Promise<void> {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  // Grosse Teams: die Liste zeigt nur eine Seite, gefunden wird über die Suche.
  await expect(g.page.getByRole('button', { name: 'Athlet löschen' }).first()).toBeVisible({ timeout: 60_000 })
  const suche = g.page.getByTestId('roster-search')
  if (await suche.count()) await suche.fill(name)
  await person(g, name).getByRole('button', { name: 'Athlet löschen' }).click()
  await person(g, name).getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await bestand(g)).athletes.some((x) => x.name === name), { timeout: 30_000 }).toBe(false)
}

test('19 Teambeitritt «im eigenen Konto lassen», Löschungen und Testtag noch nicht übertragen: nichts verloren, nichts im Team', async ({ browser }, info) => {
  const { inhaber, a, code } = await teamGruenden(browser, 's19')
  const trainer = await konto('s19c', 'coach')
  const c = await neu(browser, 'Trainer')
  await anmelden(c, trainer)
  c.netz = false
  // Zwei eigene Athleten mit Messungen, im eigenen Konto abgeglichen.
  const [anna, bea] = await zweiAthleten(c)
  const weg = await messen(c, 3001)
  await messen(c, 3002)
  await abgleichen(c)
  expect([dbWerte(trainer.id, anna), dbWerte(trainer.id, bea)]).toEqual([[3001, 3002], [3500]])

  // Ohne Netz: eine Messung und eine Person löschen, eine Messung, ein Gewicht und einen Testtag anlegen.
  await loeschen(c, weg)
  await messen(c, 3003)
  await tagebuch(c, { gewicht: 66 })
  await athletLoeschen(c, 'Bea')
  await c.page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
  await c.page.getByRole('button', { name: 'Testtag anlegen' }).click()
  await c.page.getByLabel('Bezeichnung').fill('Vereinstest')
  await c.page.getByLabel('Batterie').selectOption({ label: 'Allgemeine Fitness' })
  await c.page.getByRole('button', { name: 'Anlegen', exact: true }).click()
  await expect.poll(async () => (await bestand(c)).testDays.length).toBe(1)
  const vorgemerkt = await c.page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{}').deleted ?? {}))
  expect(vorgemerkt, 'die Löschung wartet auf dem Gerät').toEqual([bea])
  const teamVorher = JSON.stringify([dokumente(inhaber.id), reihen(inhaber.id)])

  // Beitreten, während der Bestand selbst nicht durchkommt: solange das Eigene nicht oben ist, wird nicht gewechselt.
  c.stoerungen.push({ ...BESTAND_ZU })
  c.netz = true
  await c.page.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
  await c.page.getByRole('radio', { name: /^In meinem eigenen Konto lassen/ }).check()
  await c.page.getByRole('button', { name: 'Beitreten', exact: true }).click()
  await expect.poll(() => imTeam(trainer), { timeout: 30_000, message: 'Mitglied im Team' }).toBe(1)
  await ruhe(c)
  const gesperrt = { geraet: (await bestand(c)).athletes.map((x) => [x.name, x.results.map((r) => r.score)]), testtage: (await bestand(c)).testDays.length, eigenesKonto: dbWerte(trainer.id, anna) }

  expect(gesperrt, 'nichts gewechselt, solange das Eigene nicht oben ist').toEqual({ geraet: [['Anna', expect.arrayContaining([3002, 3003])]], testtage: 1, eigenesKonto: [3001, 3002] })

  // Jetzt kommt alles durch.
  c.stoerungen.splice(0)
  await abgleichen(c)
  const eigen = () => ({ anna: dbWerte(trainer.id, anna), beaGeloescht: dokumente(trainer.id).find((d) => d.athlete_id === bea)?.deleted_at != null, gewicht: lebend(trainer.id).map((r) => r.payload.weightKg) })
  const nachBeitritt = { eigen: eigen(), geraet: (await bestand(c)).athletes.map((x) => [x.name, x.results.map((r) => r.score)]), sicherung: (await ungesendet(c)).map((u) => ({ anzahl: u.count, testtage: u.data.testDays.map((t) => t.title), messungen: u.data.athletes.flatMap((x) => x.results).length })) }
  await stand('19-im-team', [inhaber, trainer], [a, c], { gesperrt, nachBeitritt })
  expect(nachBeitritt.eigen, 'im eigenen Konto ist der letzte Stand samt Löschungen').toEqual({ anna: [3002, 3003], beaGeloescht: true, gewicht: [66] })
  expect(await werte(c), 'das Gerät zeigt den Teambestand').toEqual([3000])
  expect(JSON.stringify(await bestand(c))).not.toContain('Anna')
  expect(nachBeitritt.sicherung).toEqual([{ anzahl: 1, testtage: ['Vereinstest'], messungen: 0 }])
  await abgleichen(a)
  expect(JSON.stringify([dokumente(inhaber.id), reihen(inhaber.id)]), 'im Team ist nichts davon angekommen').toBe(teamVorher)
  expect(await werte(a)).toEqual([3000])

  // Die Sicherung als Datei holen, das Team verlassen: der eigene Bestand kommt zurück.
  // Verlassen über die Schnittstelle: ohne eingeschaltete Abrechnung zeigt dieser Bau das Teamfeld im Profil nicht.
  await c.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const [datei] = await Promise.all([c.page.waitForEvent('download'), c.page.getByTestId('sync-unsent-save').click()])
  const pfad = info.outputPath('ungesendet.json')
  await datei.saveAs(pfad)
  c.netz = true
  expect((await rpc(trainer.token, 'leave_team')).status).toBeLessThan(300)
  expect(imTeam(trainer)).toBe(0)
  await c.page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => (await bestand(c)).athletes.map((x) => x.name), { timeout: 40_000, message: 'der eigene Bestand kommt zurück' }).toEqual(['Anna'])
  await ruhe(c)
  await abgleichen(c)
  const zurueck = { werte: await werte(c), gewicht: (await aktiver(c)).diary.map((d) => d.weightKg), testtage: (await bestand(c)).testDays.length }
  // Und der Testtag lässt sich aus der Datei zurückspielen.
  await c.page.goto('/profil')
  await c.page.getByLabel('Importieren').setInputFiles({ name: 'ungesendet.json', mimeType: 'application/json', buffer: readFileSync(pfad) })
  await expect(c.page.getByTestId('restore')).toBeVisible({ timeout: 15_000 })
  await c.page.getByTestId('restore-apply').click()
  await expect.poll(async () => (await bestand(c)).testDays.map((t) => [t.title, t.athleteIds])).toEqual([['Vereinstest', [anna]]])
  await abgleichen(c)
  await stand('19', [inhaber, trainer], [a, c], { zurueck, testtageAmEnde: (await bestand(c)).testDays.length })
  expect(zurueck).toEqual({ werte: [3002, 3003], gewicht: [66], testtage: 0 })
  expect(eigen()).toEqual({ anna: [3002, 3003], beaGeloescht: true, gewicht: [66] })
  expect((await bestand(c)).athletes.map((x) => x.name), 'Bea bleibt gelöscht').toEqual(['Anna'])
  expect(JSON.stringify([dokumente(inhaber.id), reihen(inhaber.id)])).toBe(teamVorher)
})

// --- 20: über der Antwortgrenze des Dienstes (1000 Zeilen) ----------------------------------------

test('20 mehr als 1000 Tagebuchzeilen: hoch, auf ein neues Gerät, zurück, vollständig und einfach', async ({ browser }) => {
  test.setTimeout(900_000)
  const ANZAHL = 1250
  const k = await konto('s20')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await tagebuch(a, { gewicht: 80 })
  // Die Vorgeschichte: derselbe Eintrag, wie ihn die Oberfläche anlegt, für jeden Tag davor.
  await a.page.goto('/icon-192.png')
  await a.page.evaluate((n) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlet = d.athletes.find((x: { id: string }) => x.id === d.activeAthleteId)
    const muster = athlet.diary[0]
    const ab = Date.parse(`${muster.day}T12:00:00Z`)
    for (let i = 1; i < n; i++) athlet.diary.push({ ...muster, id: `alt-${String(i).padStart(5, '0')}`, day: new Date(ab - i * 86_400_000).toISOString().slice(0, 10), weightKg: 60 + (i % 300) / 10 })
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, ANZAHL)
  const tage = async (g: Geraet) => (await aktiver(g)).diary.map((d) => `${d.day}=${d.weightKg}`).sort()
  const soll = await tage(a)
  expect(soll).toHaveLength(ANZAHL)
  await abgleichen(a, { geduldMs: 180_000 })
  const db = () => lebend(k.id).map((r) => `${r.day}=${r.payload.weightKg}`).sort()
  expect(db(), 'Datenbank nach dem Hochladen').toEqual(soll)
  expect(new Set(lebend(k.id).map((r) => r.day)).size, 'jeder Tag einmal').toBe(ANZAHL)
  const nachHoch = zaehler(k.id)

  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b, { geduldMs: 180_000 })
  const seiten = b.anfragen.filter((x) => x.was.startsWith('GET /rest/v1/athlete_series')).length
  const aufB = await tage(b)
  const geschrieben = zaehler(k.id) - nachHoch
  // Eine Änderung am ältesten Ende und eine Messung: nur diese gehen hinaus.
  await b.page.goto('/icon-192.png')
  const aeltester = soll[0].split('=')[0]
  await b.page.evaluate((tag) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const e = d.athletes.find((x: { id: string }) => x.id === d.activeAthleteId).diary.find((x: { day: string }) => x.day === tag)
    Object.assign(e, { weightKg: 99, updatedAt: new Date().toISOString() })
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, aeltester)
  await messen(b, 3200)
  const vor = zaehler(k.id)
  await abgleichen(b, { geduldMs: 180_000 })
  const nurDiese = zaehler(k.id) - vor
  await abgleichen(a, { geduldMs: 180_000 })
  const ende = soll.map((x) => (x.startsWith(aeltester) ? `${aeltester}=99` : x))
  festhalten('20', { zeilen: { datenbank: db().length, a: (await tage(a)).length, b: (await tage(b)).length, geloescht: reihen(k.id).filter((r) => r.deleted_at).length }, seitenBeimErstenHolen: seiten, schreibvorgaengeDesNeuenGeraets: geschrieben, schreibvorgaengeNachZweiAenderungen: nurDiese, konflikte: [await konflikte(a), await konflikte(b)] })
  expect(aufB, 'das neue Gerät hat alles').toEqual(soll)
  expect(geschrieben, 'und schreibt beim Holen nichts').toBe(0)
  expect(nurDiese, 'eine Tagebuchzeile und das Dokument').toBe(2)
  expect(db()).toEqual(ende)
  expect(await tage(a)).toEqual(ende)
  expect(await tage(b)).toEqual(ende)
  expect(reihen(k.id).filter((r) => r.deleted_at)).toEqual([])
  expect(await werte(a)).toEqual([3000, 3200])
  expect([await konflikte(a), await konflikte(b)]).toEqual([[], []])
})

/** Weitere Athleten nach dem Vorbild des ersten, über die öffentliche Schnittstelle: wie von einem anderen Gerät desselben Kontos. */
async function athletenDazu(k: Konto, anzahl: number, dazu: object = {}): Promise<string[]> {
  const [erstes] = sql<{ schema_version: number; document: Record<string, unknown> }>(`select schema_version, document from public.athlete_documents where owner_id = '${k.id}' limit 1`)
  const kennungen = Array.from({ length: anzahl }, () => randomUUID())
  for (let von = 0; von < anzahl; von += 250) {
    const zeilen = kennungen.slice(von, von + 250).map((id, i) => ({ owner_id: k.id, athlete_id: id, schema_version: erstes.schema_version, device_id: 'pruef', document: { ...erstes.document, id, name: `Athlet ${von + i + 1}`, isSelf: false, results: [], deletions: [], ...dazu } }))
    expect((await anfrage(k.token, 'POST', '/rest/v1/athlete_documents', zeilen, { prefer: 'return=minimal' })).status).toBe(201)
  }
  return kennungen
}
const athletenAuf = async (g: Geraet) => (await bestand(g)).athletes.map((x) => x.id).sort()
/** Was der Dienst abgelehnt hat oder unbeantwortet blieb, je Anfrage und Antwort einmal. */
const abgelehnt = (g: Geraet, seit = 0) => [...new Set(g.anfragen.slice(seit).filter((x) => x.status != null && (x.status === 0 || x.status >= 400) && !x.was.endsWith(']') && !(x.status === 404 && /rpc\/my_(account_deletion|data_deleted_at)$/.test(x.was))).map((x) => `${x.was}: ${x.status}, Adresse ${x.zeichen} Zeichen`))]

test('20b mehr als 1000 Athleten: neue Geräte holen alle, eine Löschung trifft genau einen', async ({ browser }) => {
  test.setTimeout(900_000)
  const k = await konto('s20b', 'coach')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  const alle = [(await aktiver(a)).id, ...(await athletenDazu(k, 1049))].sort()
  expect(dokumente(k.id)).toHaveLength(1050)
  const vorher = zaehler(k.id)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b, { geduldMs: 240_000 })
  const geholt = { b: (await athletenAuf(b)).length, geschrieben: zaehler(k.id) - vorher }
  expect(await athletenAuf(b), 'das neue Gerät hat alle').toEqual(alle)
  // B löscht einen aus dem hinteren Teil.
  const opfer = dokumente(k.id).find((d) => d.document.name === 'Athlet 1040')!.athlete_id
  await athletLoeschen(b, 'Athlet 1040')
  await abgleichen(b, { geduldMs: 240_000 })
  const c = await neu(browser, 'C')
  await anmelden(c, k)
  await abgleichen(c, { geduldMs: 240_000 })
  const rest = alle.filter((x) => x !== opfer)
  const geloescht = dokumente(k.id).filter((d) => d.deleted_at).map((d) => d.athlete_id)
  festhalten('20b', { geholt, nachLoeschung: { b: (await athletenAuf(b)).length, c: (await athletenAuf(c)).length, datenbankLebend: dokumente(k.id).filter((d) => !d.deleted_at).length, geloescht: geloescht.length }, abgelehnt: [abgelehnt(b), abgelehnt(c)] })
  expect(geholt.geschrieben, 'beim Holen wird nichts geschrieben').toBe(0)
  expect(geloescht).toEqual([opfer])
  expect(dokumente(k.id).filter((d) => !d.deleted_at).map((d) => d.athlete_id).sort()).toEqual(rest)
  expect(await athletenAuf(b)).toEqual(rest)
  expect(await athletenAuf(c)).toEqual(rest)
})

test('20c ein bereits abgeglichenes Gerät, inzwischen kamen 250 Athleten von einem anderen dazu: sie kommen an', async ({ browser }) => {
  const k = await konto('s20c', 'coach')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  const alle = [(await aktiver(a)).id, ...(await athletenDazu(k, 250))].sort()
  await messen(a, 3100)
  const vorher = await syncStand(a)
  const seit = a.anfragen.length
  for (let i = 0; i < 2; i++) await abgleichen(a, { warten: false })
  const nachher = { athleten: (await athletenAuf(a)).length, abgeschlossen: (await syncStand(a)).lastSyncedAt !== vorher.lastSyncedAt, messungInDerDatenbank: dbWerte(k.id).includes(3100), abgelehnt: abgelehnt(a, seit) }
  festhalten('20c', nachher)
  expect.soft(nachher.abgelehnt, 'der Dienst nimmt jede Anfrage an').toEqual([])
  expect.soft(nachher.abgeschlossen, 'der Abgleich wird fertig').toBe(true)
  expect.soft(nachher.messungInDerDatenbank, 'die eigene neue Messung geht hinaus').toBe(true)
  expect.soft(await athletenAuf(a), 'alle Athleten sind da').toEqual(alle)
})

test('20d 250 Athleten mit gesundheitsnahen Angaben, dann der Widerruf: die Datenbank wird geräumt', async ({ browser }) => {
  const k = await konto('s20d', 'coach')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  const [{ p }] = sql<{ p: object }>(`select document -> 'profile' p from public.athlete_documents where owner_id = '${k.id}'`)
  await athletenDazu(k, 250, { profile: { ...p, restingHr: 52 } })
  expect((await anfrage(k.token, 'POST', '/rest/v1/sensitive_consents', { user_id: k.id, version: SENSITIVE_CONSENT_VERSION, kind: 'coach', age_confirmed: true })).status).toBe(201)
  // Ein neues Gerät mit gültiger Einwilligung: bekommt alles.
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b, { geduldMs: 120_000 })
  const mitPuls = () => dokumente(k.id).filter((d) => d.document.profile?.restingHr != null).length
  expect([(await athletenAuf(b)).length, mitPuls()], 'Ausgangslage').toEqual([251, 250])
  const seit = b.anfragen.length
  await widerrufen(b)
  for (let i = 0; i < 2; i++) await abgleichen(b, { warten: false })
  const nachher = { datenbankMitRuhepuls: mitPuls(), aufDemGeraet: (await bestand(b)).athletes.filter((x) => x.profile.restingHr != null).length, abgelehnt: abgelehnt(b, seit) }
  festhalten('20d', nachher)
  expect.soft(nachher.abgelehnt, 'der Dienst nimmt jede Anfrage an').toEqual([])
  expect.soft(nachher.datenbankMitRuhepuls, 'nach dem Widerruf steht nichts mehr in der Datenbank').toBe(0)
  expect.soft(nachher.aufDemGeraet, 'das Gerät behält die Angaben').toBe(250)
})

// --- 21, 22: Abmelden und mit demselben Konto wieder anmelden; der Bestand bleibt auf dem Gerät ------------

for (const entfernt of [false, true])
  test(`21 Teamtrainer meldet sich ab und wieder an, ${entfernt ? 'inzwischen aus dem Team entfernt' : 'weiter im Team'}: kein Teamdatensatz im eigenen Konto`, async ({ browser }) => {
    const { inhaber, trainer, a, c } = await team(browser, 's21', (g) => tagebuch(g, { gewicht: 75 }))
    const teamVorher = JSON.stringify([dokumente(inhaber.id), reihen(inhaber.id)])
    expect(dokumente(trainer.id), 'Ausgangslage: das eigene Konto ist leer').toEqual([])
    await abmelden(c)
    expect(await werte(c), 'der Bestand bleibt beim Abmelden auf dem Gerät').toEqual([3000])
    c.netz = false
    if (entfernt) expect((await rpc(inhaber.token, 'remove_team_member', { p_user_id: trainer.id })).status).toBeLessThan(300)
    await anmelden(c, trainer)
    await ruhe(c)
    // Wer entfernt wurde, hat danach ein leeres Gerät und sieht die Ersteinrichtung statt des Profils.
    await nachgleichen(c)
    await nachgleichen(c)
    await abgleichen(a)
    const eigen = { dokumente: dokumente(trainer.id).map((d) => (d.document.results ?? []).map((r) => r.score)), reihen: reihen(trainer.id).map((r) => `${r.day} ${r.payload.weightKg}kg`) }
    await stand(entfernt ? '21-entfernt' : '21-im-team', [inhaber, trainer], [a, c], { eigen, ungesendet: (await ungesendet(c)).map((u) => u.count) })
    expect.soft(eigen, 'im eigenen Konto des Trainers liegt nichts vom Team').toEqual({ dokumente: [], reihen: [] })
    expect.soft(JSON.stringify([dokumente(inhaber.id), reihen(inhaber.id)]), 'der Teambestand ist unverändert').toBe(teamVorher)
    // Weiter im Team: der Teambestand ist da. Entfernt: er hat das Gerät verlassen.
    expect.soft(await werte(c), 'auf dem Gerät des Trainers').toEqual(entfernt ? [] : [3000])
    expect.soft(await werte(a), 'auf dem Gerät des Inhabers').toEqual([3000])
  })

test('21b dasselbe mit einer noch nicht gesendeten Messung: sie geht ins Team, nicht ins eigene Konto', async ({ browser }) => {
  const { inhaber, trainer, a, c } = await team(browser, 's21b')
  c.netz = false
  await messen(c, 3333)
  c.stoerungen.push({ ...BESTAND_ZU })
  await abmelden(c)
  c.netz = false
  c.stoerungen.splice(0)
  await anmelden(c, trainer)
  await ruhe(c)
  await abgleichen(c)
  await abgleichen(a)
  const sicherung = (await ungesendet(c)).flatMap((u) => u.data.athletes.flatMap((x) => x.results.map((r) => r.score)))
  await stand('21b', [inhaber, trainer], [a, c], { sicherung })
  expect.soft(dbWerte(trainer.id), 'im eigenen Konto des Trainers liegt nichts vom Team').toEqual([])
  expect.soft(dbWerte(inhaber.id), 'die Messung ist im Team').toEqual([3000, 3333])
  expect.soft([...dbWerte(inhaber.id), ...sicherung], 'im Team oder wenigstens in der Sicherung').toContain(3333)
  expect.soft(await werte(a), 'der Inhaber sieht sie').toEqual([3000, 3333])
})

test('22 Athlet gelöscht, vor dem Abgleich ab- und wieder angemeldet: er kehrt nicht zurück', async ({ browser }) => {
  const k = await konto('s22', 'coach')
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  const [anna, bea] = await zweiAthleten(a)
  const messung = await messen(a, 3001)
  await messen(a, 3002)
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  expect((await bestand(b)).athletes.map((x) => x.name).sort(), 'Ausgangslage auf B').toEqual(['Anna', 'Bea'])
  // Auf A eine Person und bei der anderen eine Messung löschen; beides erreicht den Server vor dem Abmelden nicht.
  await athletLoeschen(a, 'Bea')
  await loeschen(a, messung)
  a.stoerungen.push({ ...BESTAND_ZU })
  await abmelden(a)
  a.netz = false
  a.stoerungen.splice(0)
  expect([dbWerte(k.id, anna), dbWerte(k.id, bea)], 'die Löschungen sind noch nicht oben').toEqual([[3001, 3002], [3500]])
  await anmelden(a, k)
  await ruhe(a)
  await abgleichen(a)
  // «Abmelden» beendet die Sitzungen aller Geräte dieses Kontos (Vorgabe des Anmeldedienstes): B meldet sich neu an.
  b.netz = true
  // Der Knopf ist bedienbar, bis die Antwort des Anmeldedienstes da ist: erst danach nachsehen.
  const antwort = b.page.waitForResponse((r) => r.url().includes('/auth/v1/user') && r.request().method() === 'GET', { timeout: 30_000 })
  await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await antwort
  await b.page.waitForTimeout(1_000)
  const sitzungB = await expect(b.page.getByTestId('sync-panel').getByRole('button', { name: 'Jetzt abgleichen' })).toBeEnabled({ timeout: 8_000 }).then(() => 'gilt weiter', () => 'beendet')
  if (sitzungB === 'beendet') {
    await b.page.goto('/', { waitUntil: 'domcontentloaded' })
    await b.page.getByTestId('sync-attention').getByRole('button', { name: 'Neu anmelden' }).click()
    await expect(b.page.locator('input[type=password]')).toBeVisible({ timeout: 20_000 })
    await anmelden(b, k)
  }
  await abgleichen(b)
  await abgleichen(a)
  const personen = async (g: Geraet) => (await bestand(g)).athletes.map((x) => x.name).sort()
  const lebt = dokumente(k.id).filter((d) => !d.deleted_at).map((d) => d.document.name)
  await stand('22', k, [a, b], { sitzungB, lebt, a: await personen(a), b: await personen(b) })
  expect.soft(await personen(a), 'auf dem Gerät, das gelöscht hat').toEqual(['Anna'])
  expect.soft(lebt, 'in der Datenbank').toEqual(['Anna'])
  expect.soft(await personen(b), 'auf dem zweiten Gerät').toEqual(['Anna'])
  expect.soft(dbWerte(k.id, anna), 'auch die gelöschte Messung bleibt gelöscht').toEqual([3002])
})
