import { expect, test, type Browser } from '@playwright/test'
import type { StoredAthlete, StoredData } from '../../src/lib/store/localStore'
import { abgleichen, aktiver, anmelden, bestand, geraet, messen, type Geraet } from './geraet'
import { laufZuEnde, nachgleichen, speicher } from './handgriffe'
import { dokumente, festhalten, konto, reihen } from './stack'

/**
 * Eine offene Eingabe gehört der Person, für die sie begonnen wurde. Löscht ein
 * anderes Gerät diese Person und kommt die Löschung an, während die Eingabe offen
 * ist, darf der Wert bei niemand anderem landen.
 */

const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const person = (g: Geraet, name: string) => g.page.getByRole('listitem').filter({ has: g.page.getByRole('textbox', { name: `Name von ${name}`, exact: true }) })
async function waehlen(g: Geraet, name: string, id: string) {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  if ((await bestand(g)).activeAthleteId !== id) await person(g, name).getByRole('button', { name: 'Wechseln' }).click()
  await expect.poll(async () => (await bestand(g)).activeAthleteId).toBe(id)
}

/** Ada und Bea auf zwei Geräten, beide mit eigener Messung; auf Gerät 2 ist Bea gewählt. */
async function zweiPersonen(browser: Browser, nr: string) {
  const k = await konto(nr, 'coach')
  const [eins, zwei] = [await geraet(browser, 'Gerät 1'), await geraet(browser, 'Gerät 2')]
  offen.push(eins, zwei)
  await anmelden(eins, k)
  await eins.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await eins.page.getByRole('textbox', { name: /^Name von/ }).first().fill('Ada')
  await eins.page.getByRole('button', { name: 'Athlet hinzufügen' }).first().click()
  await eins.page.getByRole('textbox', { name: /^Name von/ }).last().fill('Bea')
  await expect.poll(async () => (await bestand(eins)).athletes.map((x) => x.name)).toEqual(['Ada', 'Bea'])
  const [ada, bea] = (await bestand(eins)).athletes.map((x) => x.id)
  await waehlen(eins, 'Ada', ada)
  await messen(eins, 3000)
  await waehlen(eins, 'Bea', bea)
  await messen(eins, 3500)
  await waehlen(eins, 'Ada', ada)
  await abgleichen(eins)
  await anmelden(zwei, k)
  await abgleichen(zwei)
  await waehlen(zwei, 'Bea', bea)
  return { k, eins, zwei, ada, bea }
}

/** Gerät 1 löscht Bea und gleicht ab; Gerät 2 bekommt es bei offener Seite von selbst mit. */
async function beaVerschwindet({ k, eins, zwei, bea }: Awaited<ReturnType<typeof zweiPersonen>>) {
  expect((await aktiver(zwei)).name, 'Ausgangslage: Bea ist gewählt').toBe('Bea')
  await eins.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await person(eins, 'Bea').getByRole('button', { name: 'Athlet löschen' }).click()
  await person(eins, 'Bea').getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
  await expect.poll(async () => (await bestand(eins)).athletes.map((x) => x.name)).toEqual(['Ada'])
  await abgleichen(eins)
  expect(dokumente(k.id).find((d) => d.athlete_id === bea)?.deleted_at, 'Ausgangslage: im Konto gelöscht').not.toBeNull()
  zwei.netz = true
  await zwei.page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => (await bestand(zwei)).athletes.map((x) => x.name), { timeout: 60_000, message: 'die Löschung ist angekommen' }).toEqual(['Ada'])
  await laufZuEnde(zwei.page)
}

/** Was eine Person trägt, ohne ihre Messung aus der Ausgangslage. */
const eingaben = (a: StoredAthlete) => ({
  messungen: a.results.map((r) => r.score).filter((v) => v !== 3000 && v !== 3500),
  tagebuch: a.diary.map((d) => ({ gewicht: d.weightKg, einheiten: d.sessions.map((s) => s.rpe) })),
  einheiten: a.workouts.map((w) => w.exercises.map((e) => e.sets.map((s) => [s.weightKg, s.reps]))),
  koerper: a.biometrics.map((b) => b.bodyWeightKg),
})
const LEER = { messungen: [], tagebuch: [], einheiten: [], koerper: [] }

/** Die Sicherungen auf dem Gerät, je Person ihre Eingaben. */
async function sicherungen(g: Geraet) {
  const alles = await speicher(g.page)
  return Object.entries(alles)
    .filter(([ort]) => ort.startsWith('idb:snapshots/unsent:'))
    .flatMap(([, text]) => (JSON.parse(text) as StoredData).athletes.map((a) => ({ id: a.id, ...eingaben(a) })))
}

/** Nach dem Speichern und einem weiteren Abgleich: Ada unberührt, Beas Eingabe gesichert. */
async function pruefen(nr: string, lage: Awaited<ReturnType<typeof zweiPersonen>>, erwartet: Record<string, unknown>, hinweis = '«Bea» ist nicht mehr in deinem Bestand') {
  const { k, zwei, ada, bea } = lage
  await zwei.page.waitForTimeout(1_500)
  // Der Hinweis steht im Hauptbereich oder, bei einer laufenden Einheit, in der Abschlussansicht darüber. Gelesen wird nur, was zu sehen ist.
  const notiz = zwei.page.getByTestId('gone-person').filter({ visible: true })
  await expect.soft(notiz, 'genau ein Hinweis ist zu sehen').toHaveCount(1)
  const oben = await notiz.first().evaluate((e) => {
    const r = e.getBoundingClientRect()
    return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 12))
  })
  expect.soft(oben, 'nichts liegt darüber').toBe(true)
  const seite = (await notiz.first().innerText()).slice(0, 700)
  await nachgleichen(zwei)
  const dok = dokumente(k.id).find((d) => d.athlete_id === ada)!
  const zeilen = reihen(k.id).filter((r) => r.athlete_id === ada && !r.deleted_at).map((r) => [r.kind, r.payload])
  const ende = {
    geraet: (await bestand(zwei)).athletes.map((a) => ({ name: a.name, ...eingaben(a) })),
    konto: { messungen: (dok.document.results ?? []).map((r) => Number(r.score)), koerper: dok.document.biometrics ?? [], zeilen },
    sicherung: await sicherungen(zwei),
  }
  festhalten(nr, { seite, ende })
  expect.soft(ende.geraet, 'auf dem Gerät steht bei Ada nichts von Bea').toEqual([{ name: 'Ada', ...LEER }])
  expect.soft(ende.konto, 'im Konto steht bei Ada nur ihre eigene Messung').toEqual({ messungen: [3000], koerper: [], zeilen: [] })
  expect.soft(ende.sicherung.map((s) => s.id), 'gesichert ist nur Beas Eingabe').toEqual([bea])
  expect.soft(ende.sicherung[0], 'und zwar vollständig').toMatchObject(erwartet)
  expect.soft(seite, 'der Hinweis steht da').toContain(hinweis)
  expect.soft(seite, 'und sagt, wo die Eingabe liegt').toContain('Deine Eingabe liegt als Sicherung auf diesem Gerät')
}

test('Z1 offene Messung für Bea, ein anderes Gerät löscht Bea: der Wert landet nicht bei Ada', async ({ browser }) => {
  const lage = await zweiPersonen(browser, 'z1')
  const { page } = lage.zwei
  await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/^Distanz/).fill('3333')
  await beaVerschwindet(lage)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await pruefen('z1', lage, { messungen: [3333] })
})

test('Z2 Tagebuch für Bea offen, ein anderes Gerät löscht Bea: der Eintrag landet nicht bei Ada', async ({ browser }) => {
  const lage = await zweiPersonen(browser, 'z2')
  const { page } = lage.zwei
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const feld = page.getByLabel(/^Gewicht/).first()
  await expect(feld).toBeVisible()
  await beaVerschwindet(lage)
  // Das Tagebuch speichert beim Verlassen des Felds von selbst.
  await feld.fill('81')
  await feld.blur()
  await pruefen('z2', lage, { tagebuch: [{ gewicht: 81, einheiten: [] }] })
})

test('Z3 Satzprotokoll für Bea offen, ein anderes Gerät löscht Bea: die Einheit landet nicht bei Ada', async ({ browser }) => {
  const lage = await zweiPersonen(browser, 'z3')
  const { page } = lage.zwei
  await page.goto('/training', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Neue Einheit' }).click()
  await page.getByLabel('Übung hinzufügen').fill('knie')
  await page.getByRole('option', { name: /Kniebeuge \(Langhantel\)/ }).click()
  await page.getByLabel('Satz 1: Gewicht').fill('100')
  await beaVerschwindet(lage)
  await page.getByRole('button', { name: 'Einheit speichern' }).click()
  await pruefen('z3', lage, { einheiten: [[[[100, expect.anything()]]]] })
})

test('Z4 laufende Einheit für Bea, ein anderes Gerät löscht Bea, dann Neuladen: sie landet nicht bei Ada', async ({ browser }) => {
  const lage = await zweiPersonen(browser, 'z4')
  const { page } = lage.zwei
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('clock-start').click()
  await page.getByTestId('clock-skip').click()
  await beaVerschwindet(lage)
  // Auch nach dem Neuladen weiss die App noch, wer verschwunden ist, und nennt sie.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rpe-8').click()
  await page.getByTestId('finish-save').click()
  await pruefen('z4', lage, { tagebuch: [{ gewicht: null, einheiten: [8] }] }, '«Bea» ist nicht mehr in deinem Bestand')
  // «Weiter mit Ada»: auch dann gehört die Einheit nicht Ada, und gesichert ist sie einmal.
  await page.getByTestId('gone-next').filter({ visible: true }).click()
  await page.waitForTimeout(5_000)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(5_000)
  await nachgleichen(lage.zwei)
  const danach = {
    geraet: (await bestand(lage.zwei)).athletes.map((a) => ({ name: a.name, ...eingaben(a) })),
    sicherungen: (await sicherungen(lage.zwei)).map((x) => [x.id, x.tagebuch]),
    laeuftNoch: await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1') != null),
    konto: reihen(lage.k.id).filter((r) => r.athlete_id === lage.ada && !r.deleted_at).length,
  }
  festhalten('z4-weiter', danach)
  expect.soft(danach).toEqual({ geraet: [{ name: 'Ada', ...LEER }], sicherungen: [[lage.bea, [{ gewicht: null, einheiten: [8] }]]], laeuftNoch: false, konto: 0 })
})
