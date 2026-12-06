import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

const slug = 'standing_broad_jump'
const videos = [
  { path: '/training/laufanalyse', input: 'gait-file', error: 'gait-error', manual: 'gait-manual', target: '/plan/lauf' },
  { path: '/plan/hantelweg', input: 'bar-path-choose-input', error: 'bar-path-error', manual: 'bar-path-manual', target: '/plan/frei/neu' },
]

test('Lokale, unlesbare Videos zeigen eine Alternative, ohne das Erkennungsmodell zu laden', async ({ page }) => {
  await openDemo(page)
  const modelRequests: string[] = []
  page.on('request', (req) => { if (new URL(req.url()).pathname.includes('/mediapipe/')) modelRequests.push(req.url()) })
  for (const screen of videos) {
    await page.goto(screen.path)
    await page.getByTestId(screen.input).setInputFiles({ name: 'probe.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') })
    await expect(page.getByTestId(screen.error)).toBeVisible()
    await expect(page.getByTestId(screen.manual)).toHaveAttribute('href', screen.target)
  }
  expect(modelRequests).toEqual([])
})

async function trainingPlan(page: Page) {
  await openDemo(page)
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlete = stored.athletes[0]
    const now = new Date()
    const weekday = ((now.getUTCDay() + 6) % 7) + 1
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - weekday + 1)).toISOString().slice(0, 10)
    const stamp = now.toISOString()
    const entry = {
      day: weekday, weekFrom: 1, weekTo: null, kind: 'own', note: '', ruleId: null, ruleVersion: null,
      primaryIntent: 'MAX_STRENGTH', evidenceStrength: null, evidenceSpecificity: null, highIntensity: false,
      blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false,
    }
    athlete.trainingBlocks = [{
      id: 'local-fuel-block', name: '', family: null, disciplineId: null, phase: 'BUILD', startDay: monday,
      weeks: 4, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, completions: [], status: 'active', createdAt: stamp, updatedAt: stamp,
      sessions: [{ ...entry, id: 'fuel25', title: 'Kurze Einheit', plannedDurationMin: 25 }, { ...entry, id: 'fuel75', title: 'Lange Einheit', plannedDurationMin: 75, highIntensity: true }],
    }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(stored))
  })
}

test('Fuel übernimmt die gewählte Plandauer und lässt sie ändern', async ({ page }) => {
  await trainingPlan(page)
  await page.goto('/fuel')
  const select = page.getByTestId('fuel-planned-choice')
  const duration = page.getByTestId('fuel-plan').getByRole('spinbutton').first()
  await expect(duration).toHaveValue('')
  await select.selectOption('fuel25')
  await expect(duration).toHaveValue('25')
  await expect(page.getByTestId('fuel-plan-duration-source')).toBeVisible()
  await duration.fill('31')
  await expect(page.getByTestId('fuel-plan-duration-source')).toHaveCount(0)
  await expect(duration).toHaveValue('31')
  await select.selectOption('fuel75')
  await expect(duration).toHaveValue('75')
  await expect(page.getByTestId('fuel-planned-fuel75')).toContainText('Schlüsseleinheit')
})

async function dayFixture(page: Page) {
  await openGuest(page)
  return page.evaluate((testSlug) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    store.role = 'coach'
    const morning = { ...store.athletes[0], name: 'Mara Beispiel' }
    const evening = { ...structuredClone(morning), id: 'fixture-evening-athlete', name: 'Nils Beispiel' }
    store.athletes = [morning, evening]
    const plannedOn = new Date().toISOString().slice(0, 10)
    const common = { plannedOn, batterySlug: null, testSlugs: [testSlug], stationMinutes: 20, startTime: null, breakMinutes: 0, createdAt: new Date().toISOString(), completedAt: null }
    store.testDays = [
      { ...common, id: 'morning-test', title: 'Morgen', athleteIds: [morning.id], conditions: { surface: 'Halle', temperatureC: null, equipment: '' } },
      { ...common, id: 'evening-test', title: 'Abend', athleteIds: [evening.id], conditions: { surface: 'Tartan', temperatureC: 19, equipment: '' } },
    ]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    return { day: plannedOn, morning: morning.id, evening: evening.id }
  }, slug)
}

test('Kiosk grenzt parallele Testtage ab und behält lokale Eingaben bei Speicherfehlern', async ({ page, context }) => {
  const ids = await dayFixture(page)
  const url = `/trainer/kiosk?test=${slug}&tag=${ids.day}`
  await page.goto(url)
  await expect(page.getByText('Der Stationslink ist keinem einzelnen Testtag zugeordnet.', { exact: false })).toBeVisible()
  await expect(page.getByTestId('kiosk-next-open')).toHaveCount(0)
  await page.goto(`${url}&testtag=evening-test`)
  await expect(page.getByTestId(`kiosk-athlete-${ids.evening}`)).toBeVisible()
  await expect(page.getByTestId(`kiosk-athlete-${ids.morning}`)).toHaveCount(0)
  await page.getByTestId('kiosk-next-open').click()
  await context.setOffline(true)
  await expect(page.getByTestId('kiosk-offline')).toBeVisible()
  const field = page.getByTestId('kiosk-input-1')
  await field.fill('2,40')
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'kydon.data.v1') throw new DOMException('fixture', 'QuotaExceededError')
      write.call(this, key, value)
    }
    Reflect.set(window, 'restoreWrite', () => { Storage.prototype.setItem = write })
  })
  await page.getByTestId('kiosk-save').click()
  await expect(page.getByRole('alert')).toContainText('nicht gespeichert')
  await expect(field).toHaveValue('2,40')
  await expect(page.getByTestId('kiosk-flash')).toHaveCount(0)
  await page.evaluate(() => Reflect.get(window, 'restoreWrite')())
  await page.getByTestId('kiosk-save').click()
  await expect(page.getByTestId('kiosk-flash')).toContainText('Nils Beispiel')
  const pairs = await page.evaluate((testSlug) => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.map((a: { results: { testSlug: string; context: { surface: string } }[] }) => a.results.filter((r) => r.testSlug === testSlug).map((r) => r.context.surface)), slug)
  expect(pairs).toEqual([[], ['Tartan']])
})
