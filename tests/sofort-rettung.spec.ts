import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { buildDemoData } from '../src/data/demoSeed'
import { consentStatus } from '../src/domain/consent'
import { consentFor, grantConsent } from '../src/domain/health'
import { readInputNumber } from '../src/lib/format'
import { emptyData, MAX_PHOTO_CHARS, parseStoredData } from '../src/lib/store/schema'

/**
 * Aus den Abnahmefällen der Sofortkorrektur: Was beim Laden nicht lesbar ist,
 * kostet höchstens den betroffenen Eintrag, und eine Einwilligung gilt ganz oder
 * gar nicht. Am heutigen Lesepfad geprüft. Alle Angaben sind erfunden.
 */
const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', kind: 'headache', severity: 3, note: id, createdAt: AT, updatedAt: AT })
const mitZusage = () => {
  const d = emptyData()
  const [a] = d.athletes
  return JSON.parse(JSON.stringify({ ...d, athletes: [{ ...a, health: { ...grantConsent(a.health, 'symptoms', AT), symptoms: [beschwerde('s-a'), beschwerde('s-b')] } }] }))
}

test('jede Stelle des Demobestands mit elf falschen Werten: höchstens der betroffene Eintrag fehlt', () => {
  test.setTimeout(600_000)
  const roh = JSON.parse(JSON.stringify(buildDemoData()))
  roh.athletes[0].notes = 'bleibt'
  roh.athletes[0].health = { ...mitZusage().athletes[0].health, trainingKcalPerDay: 5 }
  roh.testDays = [{ id: 't1', title: 'Herbsttest', plannedOn: '2026-12-01', createdAt: AT, conditions: { surface: '', temperatureC: 20, equipment: '' } }]
  const heil = JSON.parse(JSON.stringify(parseStoredData(roh).data))
  const zaehlen = (d: any) => {
    const n: Record<string, number> = { testDays: d.testDays.length }
    d.athletes.forEach((a: any, i: number) => {
      for (const k in a) if (Array.isArray(a[k])) n[`athletes.${i}.${k}`] = a[k].length
      for (const k in a.health) if (Array.isArray(a.health[k])) n[`athletes.${i}.health.${k}`] = a.health[k].length
      n[`athletes.${i}.notes`] = a.notes ? 1 : 0
    })
    return n
  }
  const soll = zaehlen(heil)
  const stellen: (string | number)[][] = []
  const gesehen = new Set<string>()
  const gehen = (n: any, p: (string | number)[]) => {
    const form = p.map((x) => (typeof x === 'number' && x > 0 ? '*' : x)).join('.')
    if (p.length) {
      if (gesehen.has(form)) return
      gesehen.add(form)
      stellen.push(p)
    }
    if (n && typeof n === 'object') for (const k of Object.keys(n)) gehen(n[k], [...p, Array.isArray(n) ? Number(k) : k])
  }
  gehen(heil, [])
  expect(stellen.length).toBeGreaterThan(300)
  const verluste: string[] = []
  for (const p of stellen.filter((x) => x[0] !== 'version' && x.length > 2)) {
    for (const falsch of [null, -99999, 1e9, 3.7, 'kaputt', '', [], {}, true, 'x'.repeat(5000), [1, null]]) {
      const d = structuredClone(heil)
      let halter = d
      for (const s of p.slice(0, -1)) halter = halter[s]
      halter[p[p.length - 1]] = falsch
      const { data } = parseStoredData(d)
      const wo = p.join('.')
      if (!data) {
        verluste.push(`${wo}: nichts übrig`)
        continue
      }
      const ist = zaehlen(data)
      // Wer die ganze Liste ersetzt, verliert die Liste, sonst höchstens einen Eintrag.
      for (const k in soll) if (!(k === wo || k.startsWith(`${wo}.`)) && !(ist[k] >= soll[k] - 1)) verluste.push(`${wo} ← ${JSON.stringify(falsch)?.slice(0, 20)}: ${k}`)
    }
  }
  expect(verluste).toEqual([])
})

test('jeder unlesbare Teil einer Einwilligung macht sie ungültig, auch als Zahl; der Rohwert bleibt aufgehoben', () => {
  for (const [feld, wert] of [['withdrawnAt', 5], ['withdrawnAt', 'x'], ['withdrawnAt', {}], ['forMinor', 'ja'], ['grantedAt', 7]] as const) {
    const roh = mitZusage()
    roh.version = 42
    roh.athletes[0].profile.birthDate = '2014-01-01'
    roh.athletes[0].consent = { grantedAt: AT, grantedBy: 'Elternteil', forMinor: true, withdrawnAt: null, [feld]: wert }
    roh.athletes[0].health.consents = [{ category: 'symptoms', version: roh.athletes[0].health.consents[0].version, grantedAt: AT, withdrawnAt: null, ...(feld === 'forMinor' ? {} : { [feld]: wert }) }]
    const { data, report } = parseStoredData(roh)
    expect(consentStatus(data!.athletes[0], new Date(AT)).state, `${feld} ${JSON.stringify(wert)}`).toBe('missing')
    expect(consentFor(data!.athletes[0].health, 'symptoms').state === 'granted', `${feld} ${JSON.stringify(wert)}`).toBe(feld === 'forMinor')
    expect(JSON.stringify(report.quarantine)).toContain('Elternteil')
    // Gelöscht ist deshalb nichts.
    expect(data!.athletes[0].health.symptoms).toHaveLength(2)
  }
})

test('ein zu grosses Belegfoto kostet das Bild, nicht das Ergebnis, und wird nicht angeschnitten', () => {
  const roh = JSON.parse(JSON.stringify(buildDemoData()))
  const vorher = roh.athletes[0].results.length
  const { id } = roh.athletes[0].results[0]
  roh.athletes[0].results[0].photo = { dataUrl: 'x'.repeat(MAX_PHOTO_CHARS + 1), addedAt: AT }
  const { data } = parseStoredData(roh)
  expect(data!.athletes[0].results).toHaveLength(vorher)
  expect(data!.athletes[0].results.find((r) => r.id === id)!.photo ?? null).toBeNull()
  const f = mitZusage()
  f.athletes[0].health.photos = [{ id: 'f1', day: '2026-12-01', pose: 'other', dataUrl: `data:image/jpeg;base64,${'A'.repeat(200_000)}`, note: '', createdAt: AT, updatedAt: AT }]
  expect(parseStoredData(f).data!.athletes[0].health.photos).toEqual([])
})

test('«10.000» ist in Feldern ohne Nachkommastellen in keiner Sprache eine eindeutige Zahl', () => {
  for (const sprache of ['de', 'en'] as const) {
    for (const roh of ['10.000', '10,000', '1.234', '-5.000']) expect(readInputNumber(roh, sprache, true), `${sprache} ${roh}`).toEqual({ value: null, state: 'invalid' })
    expect([readInputNumber('10000', sprache, true).value, readInputNumber('7,5', sprache, true).value, readInputNumber('0.125', sprache, true).value]).toEqual([10000, 7.5, 0.125])
  }
  expect(readInputNumber('12.345', 'en').value).toBe(12.345)
})

const legen = (page: Page, d: unknown) => page.evaluate((x) => localStorage.setItem('kydon.data.v1', JSON.stringify(x)), d)
const tagebuch = (page: Page, feld: string) => page.evaluate((f) => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary[0]?.[f] ?? null, feld)

test('der Widerruf nimmt auch beiseitegelegte Einträge der Kategorie mit', async ({ page }) => {
  const d = mitZusage()
  d.athletes[0].profile.birthDate = '1996-01-15'
  d.athletes[0].profile.onboardingCompletedAt = AT
  d.athletes[0].health.symptoms[0].day = 'gestern'
  await openGuest(page)
  await page.evaluate(() => {
    localStorage.setItem('kydon.billing.mode', 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
  })
  await legen(page, d)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.quarantine.v1') ?? '')).toContain('s-a')
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('consent-symptoms').getByRole('button', { name: 'Widerrufen' }).click()
  await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.symptoms.length)).toBe(0)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.quarantine.v1') ?? '')).not.toContain('s-a')
})

test('Tagebuch: ein Gewicht ausserhalb der Grenzen und «10.000» Schritte gehen nicht falsch in den Bestand', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].diaryFields = ['steps', 'weightKg']
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const gewicht = page.getByRole('spinbutton', { name: /gewicht/i }).first()
  await gewicht.fill('824')
  await gewicht.blur()
  expect(await tagebuch(page, 'weightKg')).toBeNull()
  const schritte = page.getByRole('spinbutton', { name: /schritte/i }).first()
  await schritte.fill('10.000')
  await schritte.blur()
  await expect(page.getByRole('alert').first()).toBeVisible()
  expect(await tagebuch(page, 'steps')).toBeNull()
  await schritte.fill('10000')
  await expect.poll(() => tagebuch(page, 'steps')).toBe(10000)
})
