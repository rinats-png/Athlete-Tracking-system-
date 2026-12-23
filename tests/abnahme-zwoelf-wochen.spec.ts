import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive'
import { REFERENCE_VERSION, ruleIdOf } from '../src/data/referenceModel'
import { resetState } from './helpers'
import { emptyData } from '../src/lib/store/schema'

/**
 * Unabhängige Abnahme, Abschnitt G: zwölf Wochen Verlauf mit unverändertem und mit
 * geändertem Referenzstand (docs/sprint/ABNAHME-G.md).
 *
 * Zwölf Einer in der Kniebeuge, jede Woche einer, über die Oberfläche eingegeben. Danach
 * derselbe Bestand noch einmal, die ersten sechs so gestempelt, wie die App sie vor dem
 * Wechsel der Quelle gespeichert hat (Regel und Stand aus dem Archiv). Der Wechsel darf nur
 * die Einordnung betreffen: Messwerte, Kurve, Urteil und Ausgabe bleiben gleich, und die
 * alten Ergebnisse sagen, dass sie neu eingeordnet sind.
 */
test.use({ timezoneId: 'Europe/Berlin' })
test.describe.configure({ timeout: 240_000 })

const START = '2027-01-04'
const tag = (w: number) => new Date(Date.parse(`${START}T07:00:00Z`) + (w - 1) * 7 * 864e5)
const WERTE = [150, 152.5, 150, 155, 157.5, 155, 160, 162.5, 165, 167.5, 170, 180]
/** Die frühere Quelle für die Kniebeuge der Männer, wie sie im Archiv steht. */
const ALT = ARCHIVED_REFERENCES.find(({ entry }) => entry.testSlug === 'back_squat_1rm' && entry.sex === 'male')!

type Messung = { id: string; performedAt: string; values: Record<string, number>; metrics: Record<string, number>; reference?: { ruleId: string; referenceVersion: string } | null }
const messungen = (page: Page): Promise<Messung[]> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results)
/** Das eingegebene Gewicht, gleich unter welchem Namen der Test es führt. */
const gehoben = (r: Messung) => r.values.weightKg ?? r.values.loadKg
const ohneStempel = (rs: Messung[]) => rs.map((r) => ({ ...r, reference: undefined }))

async function csv(page: Page) {
  await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /CSV/ }).first().click()
  return readFileSync(await (await download).path(), 'utf-8')
}
async function lesen(page: Page) {
  await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
  const kurve = page.getByTestId('history-trend')
  await expect(page.getByTestId('history-verdict')).toBeVisible()
  const verlauf = { urteil: await page.getByTestId('history-verdict').getAttribute('data-verdict'), text: await kurve.locator('dl').innerText() }
  const einzeln: { stand: string; neu: string | null }[] = []
  for (const r of await messungen(page)) {
    await page.goto(`/ergebnis/${r.id}`, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('result-actions').waitFor()
    const neu = page.getByTestId('reclassified')
    einzeln.push({ stand: await page.getByTestId('result-standing').first().innerText(), neu: (await neu.count()) ? await neu.innerText() : null })
  }
  return { verlauf, einzeln, csv: await csv(page) }
}

/** Mann, 31 Jahre, 80 kg, Kraftdreikampf. */
async function einrichten(page: Page) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2027-01-01T00:00:00.000Z', sex: 'male', birthDate: '1995-06-01', disciplineId: 'powerlifting', performanceLevel: 'competitive' })
  data.athletes[0].biometrics = [{ id: 'b1', measuredOn: '2027-01-01', bodyWeightKg: 80, createdAt: '2027-01-01T08:00:00.000Z' }] as never
  await page.evaluate((d) => { localStorage.setItem('kydon.data.v1', JSON.stringify(d)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', 'de') }, data)
}
async function heben(page: Page, wert: number) {
  await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
  const felder = page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]')
  await expect(felder.first()).toBeVisible()
  await felder.nth(0).fill(String(wert))
  await felder.nth(1).fill('1')
  // Rahmen des Versuchs, den die Vergleichsgruppe verlangt.
  for (const feld of ['liftEvent', 'liftGear', 'dopingTested']) await page.getByTestId(`variant-${feld}`).selectOption('1')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click({ timeout: 5000 })
  await page.waitForURL('**/ergebnis/**')
  // Erst weiter, wenn die Ergebnisseite steht: Firefox bricht einen Seitenwechsel mitten im Laden ab.
  await page.getByTestId('result-actions').waitFor()
}

test('zwölf Wochen: der gewechselte Referenzstand ändert die Einordnung, nie die Messung', async ({ page }) => {
  expect(ALT, 'frühere Fassung im Archiv').toBeTruthy()
  await page.clock.install({ time: tag(1) })
  await einrichten(page)
  for (const [i, wert] of WERTE.entries()) {
    await page.clock.setSystemTime(tag(i + 1))
    await heben(page, wert)
  }

  const roh = await messungen(page)
  const nachZeit = [...roh].sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  expect(nachZeit.map(gehoben)).toEqual(WERTE)
  expect(nachZeit.map((r) => r.performedAt.slice(0, 10))).toEqual(WERTE.map((_, i) => tag(i + 1).toISOString().slice(0, 10)))

  // Unveränderter Stand: niemand liest von einer Neuberechnung.
  const gleich = await lesen(page)
  expect(gleich.einzeln.map((e) => e.neu)).toEqual(WERTE.map(() => null))
  expect(gleich.verlauf.text).toContain('150')
  expect(gleich.verlauf.text).toContain('180')

  // Geänderter Stand: die ersten sechs Wochen stammen aus der früheren Fassung.
  const alte = new Set(nachZeit.slice(0, 6).map((r) => r.id))
  await page.evaluate(([ids, stempel]) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    for (const r of d.athletes[0].results) if ((ids as string[]).includes(r.id)) r.reference = stempel
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, [[...alte], { ruleId: ruleIdOf(ALT.entry), referenceVersion: ALT.from }] as const)
  await page.reload()
  const vorher = await messungen(page)
  const anders = await lesen(page)

  // Nur die sechs alten sagen es, und sie nennen den unveränderten Messwert.
  expect(anders.einzeln.map((e) => e.neu != null)).toEqual(vorher.map((r) => alte.has(r.id)))
  for (const e of anders.einzeln.filter((x) => x.neu)) expect(e.neu).toContain('Dein Messwert ist unverändert')
  // Die heutige Einordnung, die Kurve und das Urteil hängen nicht am alten Stempel.
  expect(anders.einzeln.map((e) => e.stand)).toEqual(gleich.einzeln.map((e) => e.stand))
  expect(anders.verlauf).toEqual(gleich.verlauf)
  expect(anders.csv).toBe(gleich.csv)
  // Ansehen schreibt nichts um: die Messungen gleichen den eingegebenen, der alte Nachweis bleibt.
  const nachher = await messungen(page)
  expect(nachher).toEqual(vorher)
  expect(ohneStempel(nachher)).toEqual(ohneStempel(roh))
  expect(nachher.filter((r) => r.reference?.referenceVersion === ALT.from).map((r) => r.id).sort()).toEqual([...alte].sort())
})

test('RS-1: wer eine Einordnung gezeigt bekommt, behält den Nachweis, woher sie stammt', async ({ page }) => {
  await einrichten(page)
  await heben(page, 180)
  await expect(page.getByTestId('result-standing').first()).toContainText(/Perzentil \d+/)
  const [r] = await messungen(page)
  // Ohne den Stempel verschiebt ein neuer Auszug der Quelle den Rang, und niemand erfährt davon.
  expect(r.reference).toEqual({ ruleId: expect.stringMatching(/^opl-back_squat_1rm_male/), referenceVersion: REFERENCE_VERSION })
})
