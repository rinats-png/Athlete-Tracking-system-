import { expect, test, type Page } from '@playwright/test'
import { addExercise, addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { isSelfMadeBlock, lockedPlan, openPlan } from '../src/domain/selfMadePlan'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import de from '../src/i18n/de.extra.json' with { type: 'json' }
import { openDemo, openGuest } from './helpers'

/**
 * Bau ohne eingeschalteten Trainingsplan (`VITE_TRAINING_PLAN=off`): die
 * Werkzeuge bleiben offen, selbst erstellte Pläne laufen wie sonst, alle
 * anderen gespeicherten Pläne bleiben erhalten und werden ehrlich genannt.
 */
const OFF = !['on', 'preview'].includes(process.env.VITE_TRAINING_PLAN ?? '')
const ONLY_OFF = 'prüft den Bau ohne eingeschalteten Trainingsplan'

const day = (off: number) => new Date(Date.now() + off * 86_400_000).toISOString().slice(0, 10)
const NOW = `${day(-10)}T08:00:00.000Z`
const weekday = () => new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7

function ownBlock(): StoredTrainingBlock {
  const b = createOwnBlock({ id: 'b-own', name: 'Mein Plan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-7), now: NOW })
  const s = addOwnSession(b, { id: 's-own', day: weekday(), intent: 'MAX_STRENGTH', title: 'Beintag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
  if (!s.ok) throw new Error(s.error)
  const e = addExercise(s.block, 's-own', { exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }, NOW)
  if (!e.ok) throw new Error(e.error)
  return e.block
}

/** Ein Plan aus der Bibliothek: dieselbe Einheit, aber mit Herkunft. */
function libraryBlock(): StoredTrainingBlock {
  const b = ownBlock()
  return {
    ...b,
    id: 'b-lib',
    name: 'Bibliotheksplan',
    libraryPlanId: 'PLN_TEST',
    libraryVersion: '4',
    sessions: b.sessions.map((s) => ({ ...s, kind: 'library' as const, ruleId: 'MR_TEST', blocks: [{ type: 'library_exercise' as const, exerciseId: 'EX_TEST', name: 'Bankdrücken', sets: 3, reps: '5', rpe: 8, restS: 120, intensity: null, intent: 'MAX_STRENGTH', role: 'primary' as const, ruleId: 'MR_TEST', note: '' }] })),
  }
}

/** Zwei Rückmeldungen: so entstünde in on/preview ein Vorschlag. */
function rated(feedback: number): StoredTrainingBlock {
  const done = (n: number) => ({ sessionId: 's-own', day: day(n), diarySessionId: null, rpe: 7, durationMin: 60, sets: [], feedback, pain: false, avgHr: null, maxHr: null, planDay: null, swaps: [] })
  return { ...ownBlock(), completions: [done(-6), done(-3)] }
}

async function seed(page: Page, blocks: StoredTrainingBlock[]) {
  await openGuest(page)
  await putBlocks(page, blocks)
}

async function putBlocks(page: Page, blocks: StoredTrainingBlock[]) {
  await page.evaluate((list) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
    a.trainingBlocks = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' }))
  }, blocks as unknown as Record<string, unknown>[])
}

const stored = (page: Page) =>
  page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    return s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId).trainingBlocks as StoredTrainingBlock[]
  })

const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })

/** Seiten, die ohne den Schalter gesperrt bleiben. */
const LOCKED_PAGES = ['/plan/vorlagen', '/plan/programme', '/plan/neu', '/plan/pruefung', '/plan/waehlen', '/plan/frei/katalog', '/plan/hantelweg', '/plan/sprung', '/plan/zuweisen', '/plan/entwicklung']
const LOCKED_LINK = /^\/plan\/(vorlagen|programme|neu|pruefung|waehlen|frei\/katalog|hantelweg|sprung|zuweisen|entwicklung)/

/** Keine Seite, die offen ist, führt auf eine gesperrte. */
async function noLockedLinks(page: Page) {
  const hrefs = await page.locator('a[href]').evaluateAll((list) => list.map((a) => a.getAttribute('href') ?? ''))
  expect(hrefs.filter((h) => LOCKED_LINK.test(h))).toEqual([])
}

async function noGateTexts(page: Page) {
  const main = page.locator('main')
  await expect(main).not.toContainText(de.plan.off)
  await expect(main).not.toContainText('(Vorschau)')
}

test.describe('Selbst erstellt: Fachlogik', () => {
  test('nur eigene Einheiten ohne Regel, Vorlage und Bibliothek', () => {
    const own = ownBlock()
    expect(isSelfMadeBlock(own)).toBe(true)
    expect(isSelfMadeBlock({ ...own, sessions: [] })).toBe(true)
    expect(isSelfMadeBlock({ ...own, assignmentId: '00000000-0000-4000-8000-000000000001' } as StoredTrainingBlock)).toBe(true)
    expect(isSelfMadeBlock(libraryBlock())).toBe(false)
    expect(isSelfMadeBlock({ ...own, templateId: 'tpl' })).toBe(false)
    expect(isSelfMadeBlock({ ...own, libraryPlanId: 'PLN_TEST' })).toBe(false)
    for (const kind of ['rule', 'open', 'library'] as const) expect(isSelfMadeBlock({ ...own, sessions: [...own.sessions, { ...own.sessions[0], id: 'x', kind }] })).toBe(false)
    expect(isSelfMadeBlock({ ...own, sessions: [{ ...own.sessions[0], ruleId: 'R' }] })).toBe(false)
    expect(isSelfMadeBlock({ ...own, sessions: [{ ...own.sessions[0], blocks: libraryBlock().sessions[0].blocks }] })).toBe(false)
    // Auch eine entfernte Regel-Einheit macht den Plan gemischt: sie lässt sich wiederherstellen.
    expect(isSelfMadeBlock({ ...own, sessions: [{ ...own.sessions[0], kind: 'rule', removed: true }] })).toBe(false)
  })

  test('on und preview öffnen alles, off nur Selbsterstelltes', () => {
    for (const mode of ['live', 'preview'] as const) {
      expect(openPlan(libraryBlock(), mode)).not.toBeNull()
      expect(lockedPlan(libraryBlock(), mode)).toBeNull()
    }
    expect(openPlan(libraryBlock(), 'off')).toBeNull()
    expect(lockedPlan(libraryBlock(), 'off')?.id).toBe('b-lib')
    expect(openPlan(ownBlock(), 'off')?.id).toBe('b-own')
    expect(lockedPlan(ownBlock(), 'off')).toBeNull()
    expect(lockedPlan(null, 'off')).toBeNull()
  })
})

test.describe('off: eigener Plan ist erreichbar', () => {
  test.skip(!OFF, ONLY_OFF)

  test('geöffnete Seiten zeigen den Plan, ohne Sperrtext, Vorschau-Titel und Links auf Gesperrtes', async ({ page }) => {
    await seed(page, [ownBlock()])
    for (const [path, testId] of [
      ['/plan', 'hub-block'],
      ['/plan/eigen', 'own-plan'],
      ['/plan/kalender', 'plan-calendar'],
      ['/plan/block', 'plan-block'],
      ['/plan/heute', 'session-player'],
      ['/plan/start', 'start-plan'],
      ['/plan/uebungen', 'exercise-library'],
    ]) {
      await go(page, path)
      await expect(page.getByTestId(testId), path).toBeVisible()
      await noGateTexts(page)
      await noLockedLinks(page)
      await expect(page.getByTestId('plan-locked')).toHaveCount(0)
    }
    await go(page, '/plan/block')
    await expect(page.getByTestId('block-next')).toHaveCount(0)
    await expect(page.locator('main')).not.toContainText(de.block.overrideNote)
    await go(page, '/plan')
    await expect(page.locator('main')).not.toContainText('hinterlegten Regeln')
  })

  test('Übungsdetail ohne Einstieg in den Hantelweg', async ({ page }) => {
    await seed(page, [])
    await go(page, '/plan/uebungen')
    await page.locator('[data-testid="exercise-library"] a[href^="/plan/uebungen/"]').first().click()
    await expect(page.locator('main h1')).toBeVisible()
    await noGateTexts(page)
    await noLockedLinks(page)
  })

  test('ohne Plan: eigenen Plan anlegen, Wege ohne Sackgasse', async ({ page }) => {
    await seed(page, [])
    for (const path of ['/plan', '/plan/block', '/plan/kalender', '/plan/start', '/plan/eigen']) {
      await go(page, path)
      await expect(page.locator('main h1')).toBeVisible()
      await noGateTexts(page)
      await noLockedLinks(page)
    }
    await page.getByTestId('own-name').fill('Neu')
    await page.getByTestId('own-create-button').click()
    await expect(page.getByTestId('own-plan')).toBeVisible()
    expect((await stored(page))[0].name).toBe('Neu')
  })

  test('gesperrte Seiten bleiben gesperrt, auch direkt aufgerufen', async ({ page }) => {
    await seed(page, [ownBlock()])
    for (const path of LOCKED_PAGES) {
      await go(page, path)
      await expect(page.locator('main'), path).toContainText(new RegExp(`nicht eingeschaltet|nicht gefunden|${de.assign.off}`))
    }
    await go(page, '/plan/programme/PLN_TEST')
    await expect(page.locator('main')).not.toContainText('Plan übernehmen')
  })

  test('Heute-Karte, Navigation und Suche führen zum eigenen Plan und zu den Übungen', async ({ page }) => {
    // Die Tageskarte des Plans steht erst mit Messwerten auf «Heute» (in jedem Bau gleich).
    await openDemo(page)
    await putBlocks(page, [ownBlock()])
    await go(page, '/')
    await expect(page.getByTestId('today-start')).toContainText('Beintag')
    await expect(page.locator('a[href="/plan"]:visible, [data-testid="dock-athletePlan"]:visible, [data-testid="nav-athletePlan"]:visible').first()).toBeVisible()
    await noLockedLinks(page)
    await go(page, '/suche?q=Kniebeuge')
    await expect(page.getByTestId('search-group-exercise')).toBeVisible()
    await expect(page.getByTestId('search-group-session')).toHaveCount(0)
    await expect(page.getByTestId('search-group-plan')).toHaveCount(0)
    await noLockedLinks(page)
  })

  for (const [name, feedback] of [['leicht', 1], ['schwer', 5]] as const) {
    test(`Rückmeldung «${name}»: kein Vorschlag, der eigene Wunsch bleibt`, async ({ page }) => {
      await seed(page, [rated(feedback)])
      await go(page, '/plan/block')
      await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
      await expect(page.getByTestId('own-adjust-suggested')).toHaveCount(0)
      await expect(page.getByTestId('own-adjust-review').filter({ hasText: 'Vorschlag:' })).toHaveCount(0)
      await page.getByTestId('own-adjust-10').click()
      await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
    })
  }

  test('Einheit starten, abhaken und speichern', async ({ page }) => {
    await seed(page, [ownBlock()])
    await finishSession(page)
  })

  test('dasselbe ohne Netz', async ({ page, context }) => {
    await seed(page, [ownBlock()])
    await go(page, '/')
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await page.reload()
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await finishSession(page)
  })
})

async function finishSession(page: Page) {
  await go(page, '/plan/heute')
  await expect(page.getByTestId('session-player')).toBeVisible()
  await expect(page.getByTestId('session-player')).toContainText('Kreuzheben')
  await page.getByTestId('player-rpe-7').click()
  await page.getByTestId('player-minutes').fill('45')
  await page.getByTestId('player-done').click()
  await expect(page.getByTestId('workout-summary')).toBeVisible()
  const block = (await stored(page))[0]
  expect(block.completions).toHaveLength(1)
  expect(block.completions[0]).toMatchObject({ sessionId: 's-own', rpe: 7, durationMin: 45 })
}

test.describe('off: andere gespeicherte Pläne', () => {
  test.skip(!OFF, ONLY_OFF)

  for (const [name, make] of [
    ['Bibliotheksplan', libraryBlock],
    ['gemischter Plan', () => ({ ...ownBlock(), sessions: [...ownBlock().sessions, { ...ownBlock().sessions[0], id: 's-rule', day: (weekday() % 7) + 1, kind: 'rule' as const, title: '' }] })],
    ['zugewiesener Bibliotheksplan', () => ({ ...libraryBlock(), assignmentId: '00000000-0000-4000-8000-000000000001' })],
  ] as const) {
    test(`${name}: überall der Hinweis, nie «kein aktiver Block», nichts verändert`, async ({ page }) => {
      await seed(page, [make()])
      const before = await stored(page)
      for (const path of ['/', '/plan', '/plan/block', '/plan/heute', '/plan/kalender', '/plan/eigen', '/plan/start']) {
        await go(page, path)
        await expect(page.getByTestId('plan-locked'), path).toContainText('in dieser Fassung aber nicht eingeschaltet')
        await expect(page.locator('main'), path).not.toContainText(/kein(en)? (aktiven|laufenden)/i)
        await expect(page.locator('main')).not.toContainText('Bankdrücken')
        await noLockedLinks(page)
      }
      expect(await stored(page)).toEqual(before)
    })
  }

  test('mit Messwerten steht der Hinweis auch bei der Einheit des Tages', async ({ page }) => {
    await openDemo(page)
    await putBlocks(page, [libraryBlock()])
    await go(page, '/')
    await expect(page.getByTestId('today-session').getByTestId('plan-locked')).toBeVisible()
    await expect(page.getByTestId('today-start')).toHaveCount(0)
  })

  test('beendeter Bibliotheksplan: Hinweis statt «noch keinen aktiven Block»', async ({ page }) => {
    await seed(page, [{ ...libraryBlock(), status: 'closed' }])
    await go(page, '/plan/block')
    await expect(page.getByTestId('plan-locked')).toBeVisible()
  })

  test('eigener Plan neben gesperrtem: erst pausieren, dann anlegen; beide bleiben', async ({ page }) => {
    await seed(page, [libraryBlock()])
    await go(page, '/plan/eigen')
    await page.getByTestId('plan-locked-pause').click()
    await page.getByTestId('own-name').fill('Daneben')
    await page.getByTestId('own-create-button').click()
    await expect(page.getByTestId('own-plan')).toBeVisible()
    const blocks = await stored(page)
    expect(blocks.map((b) => [b.name, b.status])).toEqual(expect.arrayContaining([['Bibliotheksplan', 'paused'], ['Daneben', 'active']]))
    expect(blocks.find((b) => b.id === 'b-lib')!.sessions).toEqual(libraryBlock().sessions)
  })
})

test.describe('Derselbe Bestand in jedem Bau', () => {
  test('Seiten öffnen ändert an keinem gespeicherten Plan etwas', async ({ page }) => {
    const paused = { ...libraryBlock(), status: 'paused' as const }
    await seed(page, [ownBlock(), paused])
    const before = await stored(page)
    for (const path of ['/', '/plan', '/plan/block', '/plan/kalender', '/plan/eigen', '/plan/start']) {
      await go(page, path)
      await expect(page.locator('main h1')).toBeVisible()
    }
    const after = await stored(page)
    expect(after).toEqual(before)
    expect(after.map((b) => b.id)).toEqual(['b-own', 'b-lib'])
  })
})
