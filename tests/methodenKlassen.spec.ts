import { expect, test, type Page } from '@playwright/test'
import { CLOCK_FORMATS, CLOCK_TIMERS, CLOCK_TIMER_METHODS, clockFormat, NAMED_PRESETS } from '../src/data/clockFormats'
import { PAIR_METHODS, SET_FORMATS } from '../src/data/setFormats'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { METHOD_CLASSES, methodSelectable, type Method } from '../src/domain/methodClass'
import { openGuest, PLAN_ON, PLAN_OFF_REASON, EXPERIMENTAL_ON } from './helpers'

/**
 * Methodenklassen (docs/training/METHODENKLASSEN.md, Betreiberentscheidung 07):
 * jede Methode hat eine Klasse, die Kennzeichnung steht in jedem Bau, und nur
 * die drei experimentellen Vorlagen hängen an der Vorschau.
 */
const KEY = 'kydon.workout.active.v1'

const ALL: [string, Method][] = [
  ...[...CLOCK_FORMATS, ...NAMED_PRESETS, ...SET_FORMATS, ...PAIR_METHODS].map((m) => [m.id, m] as [string, Method]),
  ...Object.entries(CLOCK_TIMER_METHODS),
]
/** Zuordnung aus METHODENKLASSEN.md. */
const EXPECTED: Record<string, string[]> = {
  proven: [],
  studied: ['four_by_four', 'sit_30_240', 'blocks_30_15', 'tabata', 'gvt_10x10', 'volume_5x10', 'cluster', 'rest_pause', 'drop_sets', 'pyramid', 'reverse_pyramid', 'superset', 'contrast'],
  practice: ['max_60_60', 'run_station', 'ladder', 'boxing_olympic', 'kickboxing', 'box_bursts', 'boxing', 'mma', 'grappling'],
  configurable: ['wrestling', 'judo', 'bjj', 'taekwondo', 'karate', 'muay_thai', 'rounds', 'emom', 'amrap', 'intervals', 'for_time'],
  experimental: ['steady_60_60', 'sprints_30m', 'kick_bursts'],
}

test.describe('Fachlogik', () => {
  test('Jede Methode hat genau die Klasse aus dem Dokument', () => {
    expect(new Set(ALL.map(([id]) => id)).size).toBe(ALL.length)
    for (const k of METHOD_CLASSES) expect(ALL.filter(([, m]) => m.klass === k).map(([id]) => id).sort(), k).toEqual([...EXPECTED[k]].sort())
    expect(Object.keys(CLOCK_TIMER_METHODS).sort()).toEqual(Object.keys(CLOCK_TIMERS).sort())
  })

  test('«belegt» nur freigegeben, «untersucht» nur mit Quelle und Link; alle Links sind https', () => {
    for (const [id, m] of ALL) {
      if (m.klass === 'proven') expect(m.status, id).toBe('reviewed')
      if (m.klass === 'studied') expect(m.sources.some((s) => !s.background), id).toBe(true)
      for (const s of m.sources) expect(s.url, id).toMatch(/^https:\/\/\S+$/)
      expect(m.status, id).toBe('unreviewed')
    }
  })

  test('Nur «experimentell» hängt an der Vorschau', () => {
    for (const k of METHOD_CLASSES) expect([methodSelectable(k, 'off'), methodSelectable(k, 'live'), methodSelectable(k, 'preview')], k).toEqual([k !== 'experimental', k !== 'experimental', true])
  })

  test('Berichtigte Angaben: Tabata, 30 s Sprint, Sofortreaktionen, 10 × 10, vo2_4x4', () => {
    const urls = (id: string) => ALL.find(([x]) => x === id)![1].sources.map((s) => s.url).join(' ')
    expect(urls('tabata')).toContain('8897392')
    expect(clockFormat('tabata')).toMatchObject({ basis: 'seen', evidence: 'LOW' })
    expect(urls('sit_30_240')).toContain('20424855')
    expect(urls('sit_30_240')).toContain('25350032')
    for (const id of ['steady_60_60', 'sit_30_240', 'sprints_30m']) expect(clockFormat(id)!.evidence, id).toBe('NONE')
    expect(urls('blocks_30_15')).toContain('10.1111/sms.13627')
    for (const id of ['gvt_10x10', 'volume_5x10']) expect(urls(id), id).toContain('10.3390/sports6010007')
    expect(TRAINING_RULES.find((r) => r.id === 'vo2_4x4')!.evidence.strength).toBe('LOW')
  })
})

/** Kennzeichnung aufklappen und prüfen: Klasse, Kriterium, Herkunft, jede Quelle als Link, Prüfstatus. */
async function expectClass(page: Page, testId: string, method: Method, name: string) {
  const box = page.getByTestId(testId)
  const toggle = page.getByTestId(`${testId}-toggle`)
  await expect(toggle, testId).toHaveText(name)
  expect((await toggle.boundingBox())!.height, testId).toBeGreaterThanOrEqual(44)
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
  await expect(box).toContainText('Herkunft der Zahlen:')
  await expect(box).toContainText('Fachlich noch nicht freigegeben')
  expect(await page.getByTestId(`${testId}-source`).evaluateAll((xs) => xs.map((x) => (x as HTMLAnchorElement).href)), testId).toEqual(method.sources.map((s) => new URL(s.url).href))
  if (method.klass === 'studied') await expect(box).toContainText('keine Aussage darüber, ob sie wirkt')
}
const NAMES: Record<string, string> = {
  studied: 'Wissenschaftlich untersucht',
  practice: 'Praxisorientierte Trainingsmethode',
  configurable: 'Individuell konfigurierbar',
  experimental: 'Experimentell / fachlich ungeprüft',
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test.describe('Uhr', () => {
  test('Jeder Zeitgeber und jedes wählbare Format trägt Klasse und Quellen', async ({ page }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    await page.goto('/plan/uhr')
    for (const [id, m] of Object.entries(CLOCK_TIMER_METHODS)) {
      await page.getByTestId(`clock-preset-${id}`).click()
      await expectClass(page, 'clock-class', m, NAMES[m.klass])
    }
    await page.getByTestId('clock-more').click()
    for (const f of [...NAMED_PRESETS, ...CLOCK_FORMATS].filter((x) => EXPERIMENTAL_ON || x.klass !== 'experimental' || x.released)) {
      await page.getByTestId(`clock-preset-${f.id}`).click()
      await expectClass(page, 'clock-class', f, NAMES[f.klass])
    }
  })

  for (const scheme of ['light', 'dark'] as const) {
    test(`Übersicht aller fünf Klassen, mit der Tastatur, 320 px ohne Querlauf (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await page.setViewportSize({ width: 320, height: 640 })
      await openGuest(page)
      await page.goto('/plan/uhr')
      await page.getByTestId('clock-class-toggle').focus()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('clock-class-toggle')).toHaveAttribute('aria-expanded', 'true')
      await page.getByTestId('clock-class-all').focus()
      await page.keyboard.press('Space')
      const overview = page.getByTestId('clock-class-overview')
      await expect(overview.locator('dt')).toHaveText(['Wissenschaftlich belegt', NAMES.studied, NAMES.practice, NAMES.configurable, NAMES.experimental])
      await expect(overview.locator('dd')).toHaveCount(5)
      expect(await noOverflow(page)).toBe(true)
      await page.screenshot({ path: test.info().outputPath(`klassen-${scheme}.png`), fullPage: true })
    })
  }

  test('Laufende Uhr: auch eine verborgene Vorlage zeigt in jedem Bau Name, Klasse und Quelle', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    for (const id of EXPECTED.experimental) {
      const f = clockFormat(id)!
      await page.evaluate(([k, preset, spec]) => {
        const w = JSON.parse(localStorage.getItem(k as string)!)
        Object.assign(w, { title: `Vorlage ${preset as string}`, pausedAt: null })
        Object.assign(w.data, { preset, spec })
        localStorage.setItem(k as string, JSON.stringify(w))
      }, [KEY, id, f.spec] as const)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('clock-run')).toContainText(`Vorlage ${id}`)
      await expect(page.getByTestId('clock-run-class')).toHaveText(NAMES.experimental)
      await page.getByTestId('clock-pause').click()
      await expectClass(page, 'clock-run-class', f, NAMES.experimental)
    }
  })

  test('Verborgene Zahlen von Hand: 6 Sprints mit offenem Ende, 3 Blöcke mit Blockpause', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-preset-intervals').click()
    for (const [k, v] of [['workS', 30], ['restS', 20], ['rounds', 6], ['warnS', 0]] as const) await page.getByTestId(`clock-${k}`).fill(String(v))
    await page.getByTestId('clock-openWork').check()
    await page.getByTestId('clock-metres').fill('30')
    await page.getByTestId('clock-start').click()
    const stored = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).data.spec, KEY)
    expect(await stored()).toMatchObject({ workS: 30, restS: 20, rounds: 6, openWork: true, metres: 30, warnS: 0 })
    await page.getByTestId('clock-skip').click()
    await expect(page.getByTestId('clock-confirm')).toBeVisible()
    await page.evaluate((k) => localStorage.removeItem(k), KEY)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('clock-preset-intervals').click()
    for (const [k, v] of [['workS', 6], ['restS', 10], ['rounds', 10], ['warnS', 0], ['blocks', 3], ['blockRestS', 180]] as const) await page.getByTestId(`clock-${k}`).fill(String(v))
    await expect(page.getByTestId('clock-total')).toContainText('13:40')
    await page.getByTestId('clock-start').click()
    expect(await stored()).toMatchObject({ workS: 6, restS: 10, rounds: 10, blocks: 3, blockRestS: 180, warnS: 0 })
  })
})

async function build(page: Page, ids: [string, string][], pair = false) {
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  for (const [query, id] of ids) {
    await page.getByTestId('free-search').fill(query)
    await page.getByTestId(`free-add-${id}`).click()
  }
  if (pair) await page.getByTestId('free-pair-1').check()
}

test.describe('Freies Training und eigener Plan', () => {
  test('Jede Satzform ist wählbar und trägt Klasse und Quellen', async ({ page }) => {
    await build(page, [['goblet', 'EX_KB_082_GOBLET_SQUAT']])
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId('setfmt-open-0').click()
    expect(await page.locator('[data-testid^="setfmt-0-"]').evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.testid!.slice('setfmt-0-'.length)))).toEqual(['none', ...SET_FORMATS.map((f) => f.id)])
    for (const f of SET_FORMATS) {
      await page.getByTestId(`setfmt-0-${f.id}`).click()
      await expectClass(page, 'setfmt-class-0', f, NAMES[f.klass])
    }
  })

  test('Reduktionssätze: ausserhalb der Vorschau bleiben die leichteren Stufen leer', async ({ page }) => {
    await build(page, [['goblet', 'EX_KB_082_GOBLET_SQUAT']])
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId('setlog-0-0-weightKg').fill('100')
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-drop_sets').click()
    await page.getByTestId('setlog-0-0-reps').fill('8')
    await page.getByTestId('setlog-tick-0-0').click()
    for (const [n, kg] of [[1, '80'], [2, '60']] as const) await expect(page.getByTestId(`setlog-0-${n}-weightKg`)).toHaveValue(EXPERIMENTAL_ON ? kg : '')
    await expect(page.getByTestId('setfmt-about-0')).toContainText(EXPERIMENTAL_ON ? 'Die Last ist ein Vorschlag' : 'trägst du selbst ein')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-0-1-weightKg')).toHaveValue(EXPERIMENTAL_ON ? '80' : '')
  })

  test('Supersatz und Kontrast: Kennzeichnung beim Verbinden im freien Training', async ({ page }) => {
    await build(page, [['liegestütz', 'EX_BW_034_LIEGESTUTZ'], ['goblet', 'EX_KB_082_GOBLET_SQUAT']])
    await expect(page.getByTestId('free-pair-notes')).toHaveCount(0)
    await page.getByTestId('free-pair-1').check()
    await expect(page.getByTestId('free-pair-notes')).toContainText('die Pause kommt nach dem Paar')
    await expect(page.getByTestId('free-pair-notes')).toContainText('Erst eine schwere, dann eine schnelle Übung')
    for (const m of PAIR_METHODS) await expectClass(page, `free-pair-notes-${m.id}`, m, NAMES.studied)
  })

  test('Supersatz und Kontrast: Kennzeichnung im eigenen Plan', async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await openGuest(page)
    await page.goto('/plan/eigen')
    await page.getByTestId('own-name').fill('Paar')
    await page.getByTestId('own-create-button').click()
    await page.getByTestId('own-title').fill('Kraft')
    await page.getByTestId('own-intent').selectOption('MAX_STRENGTH')
    await page.getByTestId('own-add-button').click()
    for (const name of ['Zugschlitten', 'Sandsack']) {
      await page.locator('[data-testid^="own-ex-search-"]').fill(name)
      await page.locator('[data-testid^="own-ex-custom-"]').click()
      await page.locator('[data-testid^="own-ex-add-"]').click()
    }
    await expect(page.locator('[data-testid^="own-pair-notes-"]')).toHaveCount(0)
    await page.locator('[data-testid^="own-link-"]').click()
    const notes = page.locator('[data-testid^="own-pair-notes-"]').first()
    await expect(notes).toContainText('die Pause kommt nach dem Paar')
    const id = await notes.getAttribute('data-testid')
    for (const m of PAIR_METHODS) await expectClass(page, `${id}-${m.id}`, m, NAMES.studied)
  })
})
