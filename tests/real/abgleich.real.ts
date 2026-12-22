import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, aktiver, anmelden, bestand, entscheiden, geraet, geraetKurz, konflikte, korrigieren, loeschen, messen, ruhe, tagebuch, tagebuchKennung, uhrStellen, werte, type Geraet, type Wahl } from './geraet'
import { ausfuehren, dbKurz, dokumente, festhalten, konto, reihen, rpc, sql, zaehler, type Konto } from './stack'

/**
 * Die 16 Abgleichsszenarien aus docs/audit/supabase-lokal.md gegen einen echten
 * lokalen Supabase-Stack. Erwartet wird, was der Nutzer entschieden hat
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
      const vorher = { db: lebend(k.id).map((r) => r.payload.weightKg), b: (await aktiver(b)).diary.map((d) => d.weightKg) }
      await entscheiden(b, wahl)
      await abgleichen(b)
      // A hat seit seinem letzten Abgleich nichts geändert: es übernimmt, ohne zu fragen.
      await abgleichen(a)
      const soll = [wahl === 'local' ? 72 : 71]
      await stand(`12-${wer}-${wahl}`, k, [a, b], { vorher })
      expect(vorher).toEqual({ db: [71], b: [72] })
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

/** Teaminhaber mit Teamstufe und ein Trainer, der über den Einladungscode beitritt. */
async function team(browser: Parameters<typeof geraet>[0], nr: string) {
  const inhaber = await konto(`${nr}t`, 'coach')
  const trainer = await konto(`${nr}c`, 'coach')
  // Freischaltungen schreibt nur der Server (Regel 5): hier per SQL gesät.
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  const a = await neu(browser, 'Inhaber')
  await anmelden(a, inhaber)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  expect((await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })).status).toBeLessThan(300)
  const code = (await rpc(inhaber.token, 'create_team_invite')).body as string
  const c = await neu(browser, 'Trainer')
  await anmelden(c, trainer)
  await c.page.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
  // Das Gerät ist leer: nach dem Mitnehmen eigener Athleten wird deshalb nicht gefragt.
  await c.page.getByRole('button', { name: 'Beitreten', exact: true }).click()
  await expect.poll(() => sql(`select 1 from public.team_members where user_id = '${trainer.id}'`).length, { timeout: 30_000, message: 'Mitglied im Team' }).toBe(1)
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

