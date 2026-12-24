import { expect, test, type Page } from '@playwright/test'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { openDemo, openGuest } from './helpers'
import { messung } from './trainerDemo'

/**
 * Der Trainer-Alltag über die Oberfläche: testen (Gruppe und Kiosk) und
 * zuweisen, mit 1, 30 und 250 Athleten. Jeder Fall hier stammt aus einem
 * beim Durchspielen gefundenen Bruch.
 */

const DAY = '2026-05-01'
const GRIFF = 'grip_strength'

function person(i: number, over: { minor?: boolean; name?: string } = {}): StoredAthlete {
  const a = emptyAthlete(`p-${String(i).padStart(4, '0')}`)
  return {
    ...a,
    isSelf: false,
    name: over.name ?? `Person ${i}`,
    profile: { ...a.profile, birthDate: over.minor ? '2012-03-01' : '1995-03-01', sex: 'male', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' },
  }
}

async function seed(page: Page, athletes: StoredAthlete[], testDays: unknown[] = []) {
  await openGuest(page)
  const own = emptyAthlete()
  own.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  const parsed = parseStoredData(JSON.parse(JSON.stringify({ ...emptyData(), role: 'coach', athletes: [own, ...athletes], activeAthleteId: athletes[0].id, testDays })))
  expect(parsed.report.rejected).toEqual([])
  await page.evaluate((s) => localStorage.setItem('kydon.data.v1', s), JSON.stringify(parsed.data))
}
const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const resultsOf = async (page: Page) =>
  (await stored(page)).athletes.filter((a: { results: unknown[] }) => a.results.length).map((a: { id: string }) => a.id) as string[]
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })

test.describe('Gruppentest: gesperrte Personen', () => {
  test('Minderjährige ohne Einwilligung: kein Eingabefeld, das Werte beim Speichern verschluckt', async ({ page }) => {
    await seed(page, [person(0), person(1, { minor: true }), person(2)])
    await go(page, `/trainer/gruppentest?test=${GRIFF}`)
    // Die gesperrte Zeile nimmt keinen Wert an und nennt den Grund samt Weg.
    await expect(field(page, 'Person 1')).toHaveCount(0)
    const locked = page.getByTestId('group-locked-p-0001')
    await expect(locked).toContainText('gesperrt')
    await field(page, 'Person 0').fill('40')
    await field(page, 'Person 2').fill('42')
    await expect(page.getByText('2 von 2 eingetragen')).toBeVisible()
    await page.getByRole('button', { name: /Werte? speichern/ }).click()
    expect(await resultsOf(page)).toEqual(['p-0000', 'p-0002'])
  })

  test('der Weg zur Einwilligung führt zur richtigen Person', async ({ page }) => {
    await seed(page, [person(0), person(1, { minor: true })])
    await go(page, `/trainer/gruppentest?test=${GRIFF}`)
    await page.getByTestId('group-locked-p-0001').getByRole('button', { name: 'Einwilligung erfassen' }).click()
    await expect(page).toHaveURL(/\/profil/)
    expect((await stored(page)).activeAthleteId).toBe('p-0001')
    await expect(page.getByRole('textbox', { name: 'Erteilt von: Person 1' })).toBeAttached()
  })
})

test.describe('Gruppentest: angefangene Eingaben', () => {
  test('30: Verlassen und Neuladen kostet die eingetragenen Werte nicht', async ({ page }) => {
    await seed(page, Array.from({ length: 30 }, (_, i) => person(i)))
    await go(page, `/trainer/gruppentest?test=${GRIFF}&tag=${DAY}`)
    for (const i of [0, 1, 29]) await field(page, `Person ${i}`).fill(String(30 + i))
    // Weg und zurück innerhalb der App, dann Neuladen.
    await page.getByRole('link', { name: 'Trainerbereich' }).first().click()
    await expect(page).toHaveURL(/\/trainer$/)
    await page.goBack()
    await expect(field(page, 'Person 29')).toHaveValue('59')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(field(page, 'Person 0')).toHaveValue('30')
    await expect(page.getByText('3 von 30 eingetragen')).toBeVisible()
    // Ein anderer Test zeigt nichts davon.
    await go(page, `/trainer/gruppentest?test=sprint_10m&tag=${DAY}`)
    await expect(field(page, 'Person 0')).toHaveValue('')
    await go(page, `/trainer/gruppentest?test=${GRIFF}&tag=${DAY}`)
    await expect(field(page, 'Person 1')).toHaveValue('31')
    // Gespeichert ist gespeichert: danach ist kein Entwurf mehr da.
    await page.getByRole('button', { name: /Werte? speichern/ }).click()
    expect((await resultsOf(page)).length).toBe(3)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(field(page, 'Person 0')).toHaveValue('')
  })
})

test.describe('Kiosk: gesperrte Personen', () => {
  test('sind alle übrigen gemessen, gibt es kein totes «nächster» und der Bericht ist erreichbar', async ({ page }) => {
    await seed(page, [person(0), person(1, { minor: true }), person(2)])
    await go(page, `/trainer/kiosk?test=${GRIFF}&tag=${DAY}`)
    await expect(page.getByTestId('kiosk-progress')).toHaveText('0 von 2 gemessen')
    await page.getByTestId('kiosk-next-open').click()
    await page.getByTestId('kiosk-input-1').fill('40')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-athlete-name')).toHaveText('Person 2')
    await page.getByTestId('kiosk-input-1').fill('41')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-all-done')).toContainText('1')
    await expect(page.getByTestId('kiosk-next-open')).toHaveCount(0)
    await expect(page.getByTestId('kiosk-all-done').getByRole('link')).toBeVisible()
  })
})

/** Angemeldeter Trainer mit nachgebildetem Server; Zuweisungen werden gezählt. */
async function assignPage(page: Page, names: string[], over: { coachRows?: unknown[]; fail?: string[] } = {}) {
  const offers: string[] = []
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
  await page.addInitScript((u) => {
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user: u }))
  }, user)
  const links = names.map((name, i) => ({ athlete_id: `ath-${String(i).padStart(4, '0')}`, athletes: { first_name: name, last_name: '', user_id: `u${i}` } }))
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (over.fail?.some((part) => url.includes(part))) return json({ message: 'kaputt' }, 500)
    if (url.includes('/auth/v1/user')) return json(user)
    if (url.includes('/rpc/offer_plan_assignment')) {
      offers.push(route.request().postData() ?? '')
      await new Promise((r) => setTimeout(r, 400))
      return json('11111111-2222-4333-8444-555555555555')
    }
    if (url.includes('/rest/v1/coach_athlete_links')) return json(links)
    if (url.includes('/rest/v1/plan_assignments')) return json(over.coachRows ?? [])
    return json([])
  })
  await openDemo(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const now = new Date().toISOString()
    d.athletes[0].trainingBlocks = [{ id: 'x', name: 'Mein Plan', family: null, disciplineId: null, phase: 'BUILD', startDay: '2026-10-05', weeks: 4, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, completions: [], status: 'active', createdAt: now, updatedAt: now,
      sessions: [{ id: 's', day: 1, weekFrom: 1, weekTo: null, kind: 'own', title: 'Beine', note: '', ruleId: null, ruleVersion: null, primaryIntent: 'MAX_STRENGTH', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 60, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false }] }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await go(page, '/plan/zuweisen')
  return offers
}
const roster = (n: number) => Array.from({ length: n }, (_, i) => `Person ${i}`)

test.describe('Plan zuweisen: Empfänger', () => {
  test('1: ein Empfänger, kein Suchfeld', async ({ page }) => {
    await assignPage(page, roster(1))
    await expect(page.getByTestId('assign-athlete-ath-0000')).toBeVisible()
    await expect(page.getByTestId('assign-search')).toHaveCount(0)
  })

  test('250: suchen statt 250 Knöpfe, gleiche Namen unterscheidbar, die Wahl bleibt sichtbar', async ({ page }) => {
    const names = roster(250)
    names[7] = names[240] = 'Kim Berg'
    await assignPage(page, names)
    await expect(page.getByTestId('assign-search')).toBeVisible()
    expect(await page.getByRole('radio').count()).toBeLessThanOrEqual(30)
    await page.getByTestId('assign-search').fill('kim berg')
    await expect(page.getByRole('radio')).toHaveCount(2)
    const labels = await page.getByRole('radio').allInnerTexts()
    expect(new Set(labels).size).toBe(2)
    await page.getByTestId('assign-athlete-ath-0240').click()
    await page.getByTestId('assign-search').fill('Person 1')
    await expect(page.getByTestId('assign-athlete-ath-0240')).toHaveAttribute('aria-checked', 'true')
  })

  test('die Bestätigung zur Einwilligung gilt nur für die Person, für die sie gegeben wurde', async ({ page }) => {
    const offers = await assignPage(page, roster(30))
    await page.getByTestId('assign-athlete-ath-0000').click()
    await page.getByTestId('assign-consent').check()
    await page.getByTestId('assign-send').click()
    await expect(page.getByTestId('assign-sent')).toBeVisible()
    await page.getByTestId('assign-athlete-ath-0001').click()
    await expect(page.getByTestId('assign-consent')).not.toBeChecked()
    await expect(page.getByTestId('assign-sent')).toHaveCount(0)
    await expect(page.getByTestId('assign-send')).toBeDisabled()
    expect(offers).toHaveLength(1)
  })

  test('zweimal tippen sendet einmal', async ({ page }) => {
    const offers = await assignPage(page, roster(1))
    await page.getByTestId('assign-athlete-ath-0000').click()
    await page.getByTestId('assign-consent').check()
    await page.getByTestId('assign-send').dblclick()
    await expect(page.getByTestId('assign-sent')).toBeVisible()
    expect(offers).toHaveLength(1)
  })

  test('Rückmeldung nicht ladbar: der Knopf schweigt nicht', async ({ page }) => {
    const row = { id: '11111111-2222-4333-8444-555555555555', coach_id: 'c', athlete_id: 'ath-0000', name: 'Plan', status: 'accepted', share_done: true, share_results: true, share_hr: false, created_at: '2026-10-01T00:00:00Z', responded_at: '2026-10-02T00:00:00Z', payload: {} }
    await assignPage(page, roster(1), { coachRows: [row], fail: ['/rpc/coach_plan_progress', '/rpc/withdraw_plan_assignment'] })
    await page.getByTestId(`assignment-progress-${row.id}`).click()
    await expect(page.getByTestId('assign-action-failed')).toBeVisible()
  })
})

/** 1, 30 und 250: anlegen → testen → auswerten → Gruppenbericht → Testtag. */
for (const n of [1, 30, 250]) {
  test.describe(`Durchlauf mit ${n}`, () => {
    test('anlegen, Gruppentest, Bericht, Testtag', async ({ page }) => {
      test.setTimeout(120_000)
      const athletes = Array.from({ length: n }, (_, i) => {
        const a = person(i)
        a.results = [messung(GRIFF, { gripKg: 30 + (i % 20) }, 40, `r-${i}`)]
        return a
      })
      await seed(page, athletes)
      const times: Record<string, number> = {}
      const size: Record<string, number> = {}
      const timed = async (label: string, run: () => Promise<unknown>) => {
        const t0 = Date.now()
        await run()
        times[label] = Date.now() - t0
        size[label] = await page.evaluate(() => Math.round(document.body.scrollHeight / window.innerHeight))
      }

      await timed('Trainerbereich', async () => {
        await go(page, '/trainer')
        await expect(page.getByTestId('coach-add-athlete')).toBeVisible()
      })
      await timed('anlegen', async () => {
        await page.getByTestId('coach-add-athlete').click()
        await expect(page).toHaveURL(/\/profil/)
      })
      await expect.poll(async () => (await stored(page)).athletes.length).toBe(n + 2)
      await page.getByRole('textbox', { name: 'Vorname', exact: true }).fill('Neu')
      await expect.poll(async () => JSON.stringify((await stored(page)).athletes.at(-1))).toContain('"Neu"')

      await timed('Gruppentest', async () => {
        await go(page, `/trainer/gruppentest?test=${GRIFF}&tag=${DAY}`)
        await expect(field(page, 'Person 0')).toBeVisible()
      })
      await timed('tippen', () => field(page, 'Person 0').fill('61'))
      await timed('speichern', async () => {
        await page.getByRole('button', { name: /Werte? speichern/ }).click()
        await expect(page.getByText('1 Ergebnis gespeichert.')).toBeVisible()
      })
      const first = (await stored(page)).athletes.find((a: { id: string }) => a.id === 'p-0000')
      expect(first.results.map((r: { score: number }) => r.score).sort()).toEqual([30, 61])

      await timed('Gruppenbericht', async () => {
        await go(page, '/trainer/gruppenbericht')
        // Der neu Angelegte ohne Messung zählt im Nenner mit.
        await expect(page.getByText(new RegExp(`\\b${n}\\b.*\\b${n + 1}\\b`)).first()).toBeVisible()
      })
      await go(page, '/trainer/testtag')
      await page.getByRole('button', { name: 'Testtag anlegen' }).first().click()
      await page.getByRole('textbox', { name: 'Bezeichnung' }).fill('Frühjahr')
      // 251 Personen passen nicht in einen Testtag: die neue wird abgewählt.
      if (n === 250) {
        await page.getByTestId('roster-search').fill('Neu')
        await page.getByTestId('unpick-shown').click()
      }
      await page.getByTestId('testday-add-station').selectOption(GRIFF)
      await timed('Testtag anlegen', async () => {
        await page.getByRole('button', { name: 'Anlegen', exact: true }).click()
        await expect.poll(async () => (await stored(page)).testDays.length).toBe(1)
      })
      await timed('Testtag-Bericht', async () => {
        const id = (await stored(page)).testDays[0].id
        await go(page, `/trainer/gruppenbericht?testtag=${id}`)
        await expect(page.getByTestId('report-station-grip_strength')).toBeVisible()
      })
      for (const path of ['heatmap', 'vergleich', 'nachweis', 'wochenbericht', 'kiosk?test=grip_strength', 'team']) {
        await timed(path, async () => {
          await go(page, `/trainer/${path}`)
          await expect(page.locator('main h1, main h2, main [data-testid]').first()).toBeVisible()
        })
      }
      console.log(`ZEITEN ${n} ${JSON.stringify(times)} SEITEN ${JSON.stringify(size)}`)
    })
  })
}

test.describe('Testtag ohne Batterie', () => {
  test('«Freie Auswahl» lässt Stationen wählen und wieder entfernen', async ({ page }) => {
    await seed(page, [person(0), person(1)])
    await go(page, '/trainer/testtag')
    await page.getByRole('button', { name: 'Testtag anlegen' }).first().click()
    const create = page.getByRole('button', { name: 'Anlegen', exact: true })
    await expect(create).toBeDisabled()
    const add = page.getByTestId('testday-add-station')
    await add.selectOption('sprint_10m')
    await add.selectOption(GRIFF)
    await page.getByTestId('testday-remove-sprint_10m').click()
    await create.click()
    await expect.poll(async () => (await stored(page)).testDays.map((d: { testSlugs: string[] }) => d.testSlugs)).toEqual([[GRIFF]])
  })
})
