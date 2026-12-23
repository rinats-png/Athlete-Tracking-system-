import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive'
import { REFERENCE_VERSION, ruleIdOf, type ReferenceEntry } from '../src/data/referenceModel'
import { rateResult, type RatingContext } from '../src/domain/rating'
import { referenceStampOf } from '../src/domain/referenceSelection'
import { referenceStampStatus, REFERENCES_CHECKED_SINCE } from '../src/domain/referenceHistory'
import { emptyData, storedDataSchema } from '../src/lib/store/schema'
import { resetState } from './helpers'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Unabhängige Abnahme RS-1: Wer einen Vergleich gezeigt bekommt, behält den Nachweis, woher er stammt.
 * Anforderung: Betreiberentscheid 20 (Altwerte bei Anzeige neu ableiten, Original erhalten) und Abschnitt G
 * (Verlauf mit unverändertem und geändertem Referenzstand). Fiktive Daten.
 */

/** Eine passende Person und ein Messwert mitten im Bereich zu jeder Referenz. */
function fall(e: ReferenceEntry): { result: StoredResult; context: RatingContext } {
  const q = e.requires ?? {}
  const alter = Math.round((Math.max(e.ageMin, 10) + Math.min(e.ageMax, Math.max(e.ageMin, 10) + 20)) / 2)
  const kg = q.bodyWeightKg ? (q.bodyWeightKg.upTo ?? q.bodyWeightKg.above + 10) - 0.5 : 75
  const zahlen = JSON.stringify([e.mean, e.bands]).match(/-?\d+(\.\d+)?/g)?.map(Number).filter((n) => n > 0) ?? []
  const wert = e.mean ?? zahlen[Math.floor(zahlen.length / 2)] ?? 1
  const sex = e.sex === 'all' ? 'male' : e.sex
  const disziplin = e.disciplineIds?.[0] ?? null
  return {
    result: {
      id: 'x', testSlug: e.testSlug, performedAt: '2026-12-20T10:00:00.000Z', createdAt: '2026-12-20T10:00:00.000Z',
      values: { ...(q.values ?? {}), [e.metricKey]: wert }, metrics: { [e.metricKey]: wert }, score: wert, bodyWeightKg: kg, ageYears: alter, sex, attempts: [],
      protocol: { version: q.protocolVersions?.[0] ?? null, method: q.methods?.[0] ?? null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    } as unknown as StoredResult,
    context: {
      sex, birthDate: null, disciplineIds: disziplin ? [disziplin] : [],
      mainSport: { disciplineId: disziplin, performanceLevel: q.performanceLevels?.[0] ?? null, position: q.position ?? q.event ?? '', weightClass: q.weightClass ?? '' },
    } as RatingContext,
  }
}

test('jeder gezeigte Vergleich hat einen Nachweis, und zwar den der gezeigten Regel', () => {
  let gezeigt = 0
  const arten = new Set<string>()
  const falsch: string[] = []
  for (const e of REFERENCES) {
    const { result, context } = fall(e)
    const r = rateResult(result, context)
    const stempel = referenceStampOf(result, context)
    const soll = r.comparison ? ruleIdOf(r.comparison.entry) : null
    if (r.comparison) { gezeigt++; arten.add(r.comparison.entry.orientationOnly ? 'Orientierung' : r.comparison.entry.method) }
    if ((stempel?.ruleId ?? null) !== soll || (stempel && stempel.referenceVersion !== REFERENCE_VERSION)) falsch.push(`${ruleIdOf(e)}: gezeigt ${soll}, gespeichert ${stempel?.ruleId}`)
  }
  test.info().annotations.push({ type: 'gezeigt', description: `${gezeigt} von ${REFERENCES.length}; ${[...arten].join(', ')}` })
  console.log(gezeigt, REFERENCES.length, [...arten])
  expect(gezeigt).toBeGreaterThan(200)
  expect(falsch).toEqual([])
})

test('jede Regelkennung passt in den Bestand und übersteht Sichern und Einlesen', () => {
  const zuLang = [...REFERENCES, ...ARCHIVED_REFERENCES.map((a) => a.entry)].map(ruleIdOf).filter((id) => id.length > 600)
  expect(zuLang).toEqual([])
  expect(REFERENCE_VERSION.length).toBeLessThanOrEqual(20)
  const d = emptyData()
  d.athletes[0].results = REFERENCES.slice(0, 40).map((e, i) => ({ ...fall(e).result, id: `r${i}`, assessmentId: null, photo: null, notes: '', attemptSelection: null, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, reference: { ruleId: ruleIdOf(e), referenceVersion: REFERENCE_VERSION } })) as never
  const zurueck = storedDataSchema.parse(JSON.parse(JSON.stringify(d)))
  expect(zurueck.athletes[0].results.map((r: { reference?: unknown }) => r.reference)).toEqual(d.athletes[0].results.map((r) => r.reference))
})

test('neuer Stand der Quelle: Hinweis nur, wenn sich die eigene Regel geändert hat', () => {
  // Eigenes Orakel: geändert ist eine Regel, wenn das Archiv eine Fassung führt, die nach dem Stempel endete.
  const fassungen = new Map<string, { from: string; until: string }[]>()
  for (const a of ARCHIVED_REFERENCES) fassungen.set(ruleIdOf(a.entry), [...(fassungen.get(ruleIdOf(a.entry)) ?? []), { from: a.from, until: a.until }])
  const staende = ['2026-12-22T12:00', '2026-12-22T14:00', '2026-12-22T19:00', '2026-12-23T07:45', REFERENCE_VERSION]
  const falsch: string[] = []
  let gleich = 0, anders = 0
  for (const e of REFERENCES) {
    const { result, context } = fall(e)
    const heute = referenceStampOf(result, context)
    if (heute?.ruleId !== ruleIdOf(e)) continue
    for (const v of staende) {
      const alt = fassungen.get(heute.ruleId) ?? []
      // Zu diesem Stand gab es die Regel noch nicht: Einen solchen Nachweis kann niemand haben.
      if (alt.length && alt.every((f) => f.from > v)) continue
      const geaendert = alt.some((f) => f.until > v)
      const ist = referenceStampStatus({ ...result, reference: { ruleId: heute.ruleId, referenceVersion: v } } as StoredResult, context)
      if (geaendert) anders++; else gleich++
      if (ist !== (geaendert ? 'recalculated' : 'current')) falsch.push(`${heute.ruleId} @${v}: ${ist}, Archiv ${alt.map((f) => `${f.from}–${f.until}`)}`)
    }
  }
  console.log({ gleich, anders, REFERENCES_CHECKED_SINCE })
  expect(gleich).toBeGreaterThan(200)
  expect(anders).toBeGreaterThan(0)
  expect(falsch).toEqual([])
})

test('verstümmelter, fremder oder künftiger Nachweis wirft nie und behauptet kein «aktuell»', () => {
  const { result, context } = fall(REFERENCES.find((e) => rateResult(fall(e).result, fall(e).context).comparison)!)
  const heute = referenceStampOf(result, context)!
  const st = (reference: unknown) => referenceStampStatus({ ...result, reference } as StoredResult, context)
  expect(st(undefined)).toBeNull()
  expect(st(null)).toBeNull()
  expect(st({ ruleId: 'gibt-es-nicht', referenceVersion: REFERENCE_VERSION })).toBe('withdrawn')
  expect(st({ ruleId: heute.ruleId, referenceVersion: '2099-01-01T00:00' })).not.toBe('current')
  expect(st({ ruleId: heute.ruleId })).not.toBe('current')
  expect(st({ ruleId: 7, referenceVersion: null })).not.toBe('current')
})

/* --- Oberfläche ----------------------------------------------------------- */

const ALT = ARCHIVED_REFERENCES.find(({ entry }) => entry.testSlug === 'back_squat_1rm' && entry.sex === 'male')!
type Stempel = { ruleId: string; referenceVersion: string }
type Messung = { id: string; values: Record<string, number>; reference?: Stempel }
const messungen = (page: Page): Promise<Messung[]> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results)
const stempeln = (page: Page, s: Stempel | null) => page.evaluate((s) => {
  const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
  if (s) d.athletes[0].results[0].reference = s
  else delete d.athletes[0].results[0].reference
  localStorage.setItem('kydon.data.v1', JSON.stringify(d))
}, s)

/** Mann, 31 Jahre, 80 kg, Kraftdreikampf; Kniebeuge 180 kg, über die Oberfläche eingegeben. */
async function kniebeuge(page: Page): Promise<string> {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1995-06-01', disciplineId: 'powerlifting', performanceLevel: 'competitive' })
  data.athletes[0].biometrics = [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: 80, createdAt: '2026-01-01T08:00:00.000Z' }] as never
  await page.evaluate((d) => { localStorage.setItem('kydon.data.v1', JSON.stringify(d)); localStorage.setItem('kydon.mode', 'guest') }, data)
  await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
  const felder = page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]')
  await felder.nth(0).fill('180')
  await felder.nth(1).fill('1')
  for (const feld of ['liftEvent', 'liftGear', 'dopingTested']) await page.getByTestId(`variant-${feld}`).selectOption('1')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
  // Erst weiter, wenn die Ergebnisseite steht: sonst bricht der Browser den nächsten Seitenwechsel ab.
  await page.getByTestId('result-actions').waitFor()
  return page.url().split('/').pop()!
}
const oeffne = async (page: Page, pfad: string) => { await page.goto(pfad, { waitUntil: 'domcontentloaded' }); await expect(page.locator('main h1').first()).toBeVisible() }
const VIERTEL = /Zweites Viertel von unten/

test('am Ergebnis steht der Referenzstand; ohne Nachweis steht das da, und Ansehen trägt nichts nach', async ({ page }) => {
  const id = await kniebeuge(page)
  await expect(page.locator('main')).toContainText(VIERTEL)
  await expect(page.getByTestId('reference-state')).toBeVisible()
  await stempeln(page, null)
  const vorher = await messungen(page)
  await oeffne(page, `/ergebnis/${id}`)
  await expect(page.getByTestId('reference-state-missing')).toBeVisible()
  await expect(page.getByTestId('reference-state')).toHaveCount(0)
  for (const pfad of ['/bericht', '/bericht/einseiter', '/analyse']) {
    await oeffne(page, pfad)
    await expect(page.getByTestId('rule-status-back_squat_1rm').first(), pfad).toContainText('Kein früherer Referenzstand')
  }
  expect(await messungen(page)).toEqual(vorher)
})

test('eine bearbeitete alte Messung bekommt den heutigen Stand, und die App nennt ihn', async ({ page }) => {
  const id = await kniebeuge(page)
  await stempeln(page, { ruleId: ruleIdOf(ALT.entry), referenceVersion: ALT.from })
  await oeffne(page, `/ergebnis/${id}`)
  await expect(page.locator('main')).toContainText('22. Dez. 2026')
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await page.locator('main input[inputmode="decimal"]').first().fill('182.5')
  await page.getByRole('button', { name: 'Korrektur speichern' }).click()
  await expect.poll(async () => (await messungen(page))[0].reference?.referenceVersion).toBe(REFERENCE_VERSION)
  await expect(page.getByTestId('reference-state')).toContainText('23. Dez. 2026')
})

test('Sicherung einlesen: alter Nachweis bleibt alt, fehlender bleibt fehlend', async ({ page }) => {
  await kniebeuge(page)
  for (const s of [{ ruleId: ruleIdOf(ALT.entry), referenceVersion: ALT.from }, null]) {
    await stempeln(page, s)
    await oeffne(page, '/profil')
    const laden = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Exportieren' }).first().click()
    const datei = readFileSync((await (await laden).path())!)
    // Bis zum Einlesen gilt am Gerät etwas anderes.
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); d.athletes[0].results = []; localStorage.setItem('kydon.data.v1', JSON.stringify(d)) })
    await oeffne(page, '/profil')
    await page.getByLabel('Importieren').setInputFiles({ name: 'kydon-export.json', mimeType: 'application/json', buffer: datei })
    await page.getByTestId('restore-apply').click()
    await expect.poll(async () => (await messungen(page)).length).toBe(1)
    expect((await messungen(page))[0].reference ?? null).toEqual(s)
  }
})

for (const pfad of ['/verlauf', '/verlauf/test/back_squat_1rm', '/tests/back_squat_1rm/details']) {
  test(`RS-2: auch ${pfad} sagt, wenn der gezeigte Vergleich nicht mehr der von damals ist`, async ({ page }) => {
    test.fail(true, 'Mangel RS-2 (gering): Verlauf und Testdetails zeigen das Viertel ohne den Hinweis, den Ergebnis, Bericht und Analyse tragen')
    await kniebeuge(page)
    await stempeln(page, { ruleId: ruleIdOf(ALT.entry), referenceVersion: ALT.from })
    await oeffne(page, pfad)
    await expect(page.locator('main')).toContainText(VIERTEL)
    await expect(page.locator('main')).toContainText(/Regel zurückgezogen|neu eingeordnet|Referenzstand/, { timeout: 4000 })
  })
}
