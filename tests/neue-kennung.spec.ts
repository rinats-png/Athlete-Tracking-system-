import { expect, test, type Browser, type Page } from '@playwright/test'
import { NOBODY, departed, heirOf, noteGone, ownValues, recalledGone, withIds } from '../src/domain/goneAthletes'
import { CURRENT_SCHEMA_VERSION, emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { nextSeat } from '../src/routes/screenKey'
import { AT, FakeServer, USER, blankStore, device, syncState } from './syncServer'

/**
 * Der Abgleich gibt einer Person eine neue Kennung (`separate` in `sync.ts`), weil im Konto unter ihrer alten jemand
 * Gelöschtes steht: «athlete-1» heisst die erste Person jedes frischen Geräts. Sie ist dabei nicht verschwunden (Fund U1
 * der Fremdprüfung). Hier mitten in der Eingabe, im Team, in zwei Fenstern und mit laufender Einheit.
 *
 * Gegen den nachgestellten Server; nur synthetische Daten.
 */
test.beforeEach(() => { test.setTimeout(150_000) })

const person = (id: string, name: string): StoredAthlete => {
  const a = emptyAthlete(id)
  return { ...a, name, isSelf: false, createdAt: AT, profile: { ...a.profile, sex: 'female', birthDate: '1998-04-02', onboardingCompletedAt: AT }, consent: { grantedAt: AT, grantedBy: name, forMinor: false, withdrawnAt: null } }
}
const coach = (activeAthleteId = 'athlete-1'): StoredData => ({ ...emptyData(), role: 'coach', athletes: [person('athlete-1', 'Ada'), person('bea', 'Bea')], activeAthleteId })
const storeOf = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const scores = async (page: Page) => Object.fromEntries((await storeOf(page)).athletes.map((a) => [a.name, a.results.map((r) => r.score)]))
const running = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null') as { athleteId?: string } | null)
const copies = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as unknown[]).length)
const adasId = async (page: Page) => (await storeOf(page)).athletes.find((a) => a.name === 'Ada')!.id

/** Die Seite ist offen, die Antwort auf den ersten Abgleich kommt erst mit `rename`: Dann hat Ada eine neue Kennung. */
async function opened(browser: Browser, path: string, store = coach()) {
  const server = new FakeServer()
  server.documents.push({ owner_id: USER, athlete_id: 'athlete-1', schema_version: CURRENT_SCHEMA_VERSION, document: {}, device_id: 'fremd', deleted_at: '2026-11-01T10:00:00.000Z' } as never)
  const { page, context } = await device(browser, server, store)
  const holding = server.hold((m, url) => m === 'GET' && url.includes('athlete_documents'))
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  const second = async (to: string) => {
    const other = await context.newPage()
    await other.addInitScript(() => sessionStorage.setItem('geraet', '1'))
    await other.goto(to, { waitUntil: 'domcontentloaded' })
    await other.waitForTimeout(1_500)
    return other
  }
  const rename = async () => {
    await holding.reached
    expect(await adasId(page)).toBe('athlete-1')
    holding.release()
    await expect.poll(async () => (await syncState(page)).lastSyncedAt, { timeout: 40_000 }).not.toBeNull()
    const id = await adasId(page)
    expect(id, 'die neue Kennung').not.toBe('athlete-1')
    return id
  }
  return { page, second, rename }
}
const field = (page: Page) => page.getByLabel(/^Distanz/)
const save = (page: Page) => page.getByRole('button', { name: 'Ergebnis speichern' })
const notGone = (page: Page) => expect.soft(page.getByTestId('gone-person'), 'Hinweis «nicht mehr in deinem Bestand»').toHaveCount(0)

for (const wo of ['im selben', 'in einem zweiten'] as const) {
  test(`ein Wert ist ${wo} Fenster getippt, dann kommt die neue Kennung: er steht noch da und kommt bei der Person an`, async ({ browser }) => {
    // Im zweiten Fenster ist Ada gewählt, im Bestand zuletzt Bea: Dorthin darf der Wert auch nicht geraten.
    const { page, second, rename } = await opened(browser, wo === 'im selben' ? '/tests/cooper_12min' : '/verlauf')
    const at = wo === 'im selben' ? page : await second('/tests/cooper_12min')
    await field(at).fill('3210')
    if (at !== page) {
      const pick = page.locator('header button[aria-haspopup=listbox]')
      await pick.click()
      await page.locator('header').getByRole('option', { name: /Bea/ }).click()
      await expect(pick).toContainText('Bea')
    }
    await rename()
    await at.waitForTimeout(1_500)
    await notGone(at)
    await expect(field(at)).toHaveValue('3210')
    await save(at).click()
    await expect.poll(() => scores(page)).toEqual({ Ada: [3210], Bea: [] })
    expect(await copies(page), 'keine Sicherung statt des Eintrags').toBe(0)
    await at.reload({ waitUntil: 'domcontentloaded' })
    await at.waitForTimeout(2_000)
    await notGone(at)
  })
}

test('die Uhr läuft, dann kommt die neue Kennung: die Einheit läuft für dieselbe Person weiter, auch nach dem Neuladen', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/plan/uhr')
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('clock-start').click()
  await expect.poll(async () => (await running(page))?.athleteId).toBe('athlete-1')
  const id = await rename()
  await page.waitForTimeout(6_000)
  expect((await running(page))?.athleteId).toBe(id)
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await notGone(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3_000)
  expect((await running(page))?.athleteId).toBe(id)
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await notGone(page)
})

test('Gruppentest: ein Wert steht in Adas Zeile, dann kommt die neue Kennung: die Zeile bleibt, der Wert kommt bei Ada an', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/trainer/gruppentest?test=grip_strength')
  const ada = page.locator('main ul li').filter({ hasText: 'Ada' }).locator('input')
  await ada.fill('43')
  await rename()
  await expect(ada).toHaveValue('43')
  await expect(ada).toHaveCount(1)
  // Und nach dem Neuladen, denn der Entwurf liegt noch unter der alten Kennung.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(ada).toHaveValue('43')
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect.poll(() => scores(page)).toEqual({ Ada: [43], Bea: [] })
  await notGone(page)
})

test('Kiosk: Ada ist an der Reihe, dann kommt die neue Kennung: ihr Versuch steht noch da und kommt bei ihr an', async ({ browser }) => {
  const { page, rename } = await opened(browser, '/trainer/kiosk?test=grip_strength')
  await page.getByTestId('kiosk-athlete-athlete-1').click()
  await page.getByTestId('kiosk-input-1').fill('43')
  await rename()
  await page.waitForTimeout(1_000)
  await expect(page.getByTestId('kiosk-athlete-name')).toHaveText('Ada')
  await expect(page.getByTestId('kiosk-input-1')).toHaveValue('43')
  await page.getByTestId('kiosk-save').click()
  await expect.poll(() => scores(page)).toEqual({ Ada: [43], Bea: [] })
  await notGone(page)
})

test.describe('Rechenregeln (domain/goneAthletes)', () => {
  const store = coach()
  const renamedTo = (id: string, from = store): StoredData => ({ ...from, activeAthleteId: from.activeAthleteId === 'athlete-1' ? id : from.activeAthleteId, athletes: from.athletes.map((a) => (a.id === 'athlete-1' ? { ...a, id } : a)) })
  const T0 = '2026-12-23T08:00:00.000Z'
  const later = (h: number) => new Date(Date.parse(T0) + h * 3_600_000).toISOString()

  test('eine neue Kennung ist kein Verschwinden, und zwei nacheinander führen zur letzten', () => {
    const one = departed(NOBODY, store, renamedTo('n-1'))
    expect(one).toEqual({ ...NOBODY, renamed: { 'athlete-1': 'n-1' } })
    const two = departed(one, renamedTo('n-1'), { ...renamedTo('n-1'), athletes: renamedTo('n-1').athletes.map((a) => (a.id === 'n-1' ? { ...a, id: 'n-2' } : a)) })
    expect(heirOf(two, 'athlete-1')).toBe('n-2')
    expect(heirOf(two, 'bea')).toBe('bea')
  })

  test('ein anderer Name, eine andere Entstehung oder zwei gleiche: das ist niemand sicher, also verschwunden', () => {
    const [ada, bea] = store.athletes
    const lagen: [StoredData, StoredAthlete[]][] = [
      [store, [bea, person('n-1', 'Cleo')]],
      [store, [bea, { ...ada, id: 'n-1', createdAt: '2026-12-02T10:00:00.000Z' }]],
      [store, [bea, { ...ada, id: 'n-1' }, { ...ada, id: 'n-2' }]],
      [{ ...store, athletes: [...store.athletes, { ...ada, id: 'zwilling' }] }, [bea, { ...ada, id: 'zwilling' }]],
    ]
    for (const [before, athletes] of lagen) {
      const gone = departed(NOBODY, before, { ...before, athletes, activeAthleteId: 'bea' })
      expect(gone.renamed).toEqual({})
      expect(gone.shown).toBe('athlete-1')
    }
  })

  test('der leere Platzhalter eines frischen Geräts bekommt keine neue Kennung, er weicht', () => {
    const gone = departed(NOBODY, blankStore(), { ...store, role: 'solo', athletes: [store.athletes[1]], activeAthleteId: 'bea' })
    expect(gone.renamed).toEqual({})
    expect(gone.yielded).toMatchObject({ to: 'bea' })
  })

  test('der Vermerk übersteht das Neuladen, zwei Tage lang, und endet, wenn die alte Kennung wieder jemandem gehört', () => {
    const after = renamedTo('n-1')
    const note = noteGone({ shown: null, people: [], renamed: [] }, NOBODY, departed(NOBODY, store, after), T0)
    expect(note.people, 'kein Name im Vermerk').toEqual([])
    expect(heirOf(recalledGone(note, after, later(1)), 'athlete-1')).toBe('n-1')
    expect(recalledGone(note, after, later(49))).toBe(NOBODY)
    expect(recalledGone(note, { ...after, athletes: [...after.athletes, person('athlete-1', 'Dana')] }, later(1))).toBe(NOBODY)
  })

  test('Werte und Testtage ziehen mit, und was unter der neuen Kennung schon steht, bleibt', () => {
    const gone = departed(NOBODY, store, renamedTo('n-1'))
    expect(ownValues(gone, { 'athlete-1': 1, bea: 2 })).toEqual({ 'n-1': 1, bea: 2 })
    expect(ownValues(gone, { 'athlete-1|a': 1, 'athlete-1|b': 2, 'n-1|a': 3 })).toEqual({ 'n-1|a': 3, 'n-1|b': 2 })
    const same = { bea: 2 }
    expect(ownValues(gone, same)).toBe(same)
    const day = { id: 't', athleteIds: ['athlete-1', 'bea'], absentIds: ['athlete-1'], skipped: [{ athleteId: 'athlete-1', slug: 'x' }] } as unknown as StoredTestDay
    expect(withIds(day, (id) => heirOf(gone, id))).toMatchObject({ athleteIds: ['n-1', 'bea'], absentIds: ['n-1'], skipped: [{ athleteId: 'n-1' }] })
  })

  test('der Bildschirm bleibt stehen, auch unberührt', () => {
    const seat = nextSeat(null, { pathname: '/tests/x', role: 'coach', person: 'athlete-1', yielded: null, touched: false })
    const at = { pathname: '/tests/x', role: 'coach' as const, person: 'n-1', yielded: null, touched: false }
    expect(nextSeat(seat, { ...at, renamed: { 'athlete-1': 'n-1' } }).key).toBe(seat.key)
    expect(nextSeat(seat, at).key).not.toBe(seat.key)
  })
})
