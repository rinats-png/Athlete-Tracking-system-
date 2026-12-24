import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { axisDevelopment, axisGoal, countReached, developmentRows, provenStrength, type GoalRow } from '../src/domain/profilBezug'
import { protocolDeviationKey } from '../src/domain/protocolDeviation'
import { selectForResult } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Leistungsprofil ohne Fremdvergleich (Betreiberentscheidung 23.12., Abschnitt 2):
 * Entwicklung gegen den Ausgangswert, eigene Ziele, getrennte Schwerpunkte.
 */
const result = (slug: string, key: string, value: number, day: string) => ({
  id: `${slug}-${day}`,
  testSlug: slug,
  performedAt: `${day}T12:00:00.000Z`,
  createdAt: `${day}T12:00:00.000Z`,
  values: { [key]: value },
  metrics: slug === 'cooper_12min' ? { vo2max_ml_kg_min: Math.round((value - 504.9) / 4.473) / 10 * 10 } : {},
  score: value,
  bodyWeightKg: 75,
  ageYears: 26,
  sex: 'male',
  attempts: [],
  attemptSelection: null,
  protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  photo: null,
  context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
  assessmentId: null,
})

const RESULTS = [
  // Fünf Messungen mit Einbruch am Ende: Rückschritt über dem Messfehler.
  ...[2400, 2420, 2410, 2430, 2150].map((v, i) => result('cooper_12min', 'distanceM', v, `2026-${String(6 + i).padStart(2, '0')}-10`)),
  // Stetiger Zuwachs, weit über dem Messfehler gegen den Ausgangswert.
  ...[8, 9, 10, 11, 18].map((v, i) => result('pull_up_max_reps', 'reps', v, `2026-${String(6 + i).padStart(2, '0')}-12`)),
  // Zwei Messungen: noch kein Urteil.
  result('grip_strength', 'gripKg', 50, '2026-02-01'),
  result('grip_strength', 'gripKg', 52, '2026-03-01'),
  // Eine Messung: nichts zu vergleichen.
  result('plank_hold', 'durationSeconds', 120, '2026-11-01'),
]

async function seed(page: Page, { goals = true, locale = 'de', theme = 'dark', coach = false } = {}) {
  await openGuest(page)
  await page.evaluate(({ results, goals, locale, theme, coach }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlete = data.athletes[0]
    Object.assign(athlete.profile, { disciplineId: 'judo', sex: 'male', birthDate: '2000-03-01', firstName: 'Prüf' })
    athlete.results = [...results].reverse()
    athlete.profile.testGoals = goals ? { cooper_12min: 2800, pull_up_max_reps: 22, deadlift_1rm: 180 } : {}
    if (coach) {
      data.role = 'coach'
      const second = JSON.parse(JSON.stringify(athlete))
      second.id = 'zweite'
      second.isSelf = false
      second.name = 'B'
      athlete.name = 'A'
      athlete.isSelf = false
      data.athletes.push(second)
      const account = JSON.parse(localStorage.getItem('kydon.account.v1')!)
      localStorage.setItem('kydon.account.v1', JSON.stringify({ ...account, role: 'coach', planId: 'coach_pro' }))
    }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    localStorage.setItem('kydon.locale', locale)
    localStorage.setItem('kydon.theme', theme)
  }, { results: RESULTS, goals, locale, theme, coach })
}

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1').first()).toBeVisible()
}

/** Die Aufschlüsselung der Entwicklung ist zugeklappt, sobald mehr als ein Test gemessen ist. */
async function bereiche(page: Page) {
  const fold = page.getByTestId('perf-areas')
  if (!(await fold.evaluate((el) => (el as HTMLDetailsElement).open))) await fold.locator('> summary').click()
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

const BILDER = process.env.PROFIL_BILDER

test.describe('Bilder', () => {
  test.skip(!BILDER, 'nur für Aufnahmen: PROFIL_BILDER=<Verzeichnis>')
  for (const breite of [320, 390]) {
    for (const theme of ['light', 'dark']) {
      for (const [name, path] of [['profil', '/performance'], ['analyse', '/analyse'], ['uebersicht', '/uebersicht'], ['bericht', '/bericht'], ['heatmap', '/trainer/heatmap']]) {
        test(`${name} ${theme} ${breite}`, async ({ page }) => {
          await page.setViewportSize({ width: breite, height: 844 })
          await seed(page, { theme, coach: name === 'heatmap' })
          await open(page, path)
          if (name === 'heatmap') await page.getByTestId('gruppen-bezug').getByRole('radio', { name: 'Entwicklung' }).click()
          await page.waitForTimeout(1500)
          await page.screenshot({ path: `${BILDER}/${name}-${theme}-${breite}.png`, fullPage: true })
        })
      }
    }
  }
})

test.describe('Profil ohne Fremdvergleich', () => {
  test('Entwicklung: jede Achse sagt ihren Stand, fehlende sind nicht null', async ({ page }) => {
    await seed(page)
    await open(page, '/performance')
    const panel = page.getByTestId('bezugs-profil')
    await panel.getByRole('radio', { name: 'Entwicklung' }).click()
    await expect(panel).toContainText('Gegen deinen eigenen Ausgangswert')
    await expect(panel.getByTestId('bezug-test-pull_up_max_reps').first()).toContainText('mehr als deine übliche Schwankung')
    await expect(panel.getByTestId('bezug-test-plank_hold').first()).toContainText('Eine Messung')
    await expect(panel.locator('[data-kind="missing"]').first()).toBeAttached()
    await expect(panel).toContainText('nicht gemessen')
    await expect(panel.getByTestId('bezug-zeitraum').first()).toContainText('2026')
    // Kein Fremdvergleich in dieser Ansicht.
    await expect(panel.getByTestId('bezug-entwicklung')).not.toContainText(/P\d\d|Perzentil/)
  })

  test('Ziele: Anteil des eigenen Wegs, Ziel ohne Messung bleibt ohne Zahl', async ({ page }) => {
    await seed(page)
    await open(page, '/performance')
    const panel = page.getByTestId('bezugs-profil')
    await panel.getByRole('radio', { name: 'Ziele' }).click()
    await expect(panel).toContainText('Gegen deine eigenen Ziele')
    // Von 8 auf 18 von 22: 10 von 14 Schritten.
    await expect(panel.getByTestId('bezug-ziel-pull_up_max_reps').first()).toContainText('71 % des Wegs')
    await expect(panel.getByTestId('bezug-ziel-deadlift_1rm').first()).toContainText('noch keine Messung')
    // Von 18 auf 22 ist mehr als die Schwankung: kein Vorbehalt.
    await expect(panel.getByTestId('bezug-ziel-pull_up_max_reps').first().getByTestId('bezug-ziel-schwankung')).toHaveCount(0)
  })

  test('ohne Ziele steht da, wo man eines setzt', async ({ page }) => {
    await seed(page, { goals: false })
    await open(page, '/performance')
    await page.getByRole('radio', { name: 'Ziele' }).click()
    await expect(page.getByTestId('bezug-keine-ziele')).toBeVisible()
  })

  test('Umschalter mit der Tastatur', async ({ page }) => {
    await seed(page)
    await open(page, '/performance')
    const group = page.getByTestId('bezugs-profil').getByRole('radiogroup')
    await group.getByRole('radio', { name: 'Entwicklung' }).click()
    await page.keyboard.press('ArrowRight')
    await expect(group.getByRole('radio', { name: 'Ziele' })).toBeFocused()
    await expect(group.getByRole('radio', { name: 'Ziele' })).toHaveAttribute('aria-checked', 'true')
  })

  test('Schwerpunkte: drei getrennte Listen, keine Gesamtrangfolge', async ({ page }) => {
    await seed(page)
    await open(page, '/performance')
    const box = page.getByTestId('schwerpunkte')
    await expect(box.getByTestId('fokus-rueckschritt')).toContainText('Cooper')
    await expect(box.getByTestId('fokus-rueckschritt')).not.toContainText('Klimm')
    // Ziele: der grösste offene Anteil zuerst (Cooper liegt hinter dem Start).
    await expect(box.getByTestId('fokus-ziele').getByRole('listitem').first()).toContainText('Cooper')
    await expect(box.getByTestId('fokus-faellig')).toContainText('Zuletzt am')
    await expect(box.getByTestId('fokus-faellig')).toContainText('kein belegter Abstand')
    await expect(box.getByTestId('fokus-grenzen')).toContainText('nicht gegeneinander reihen')
  })

  test('Bericht führt Entwicklung und Ziele als eigene Abschnitte', async ({ page }) => {
    await seed(page)
    await open(page, '/bericht')
    await expect(page.getByTestId('bericht-entwicklung')).toBeVisible()
    await expect(page.getByTestId('bericht-ziele')).toBeVisible()
  })

  test('Trainer: Gruppenansicht zählt Rückschritte und erreichte Ziele', async ({ page }) => {
    await seed(page, { coach: true })
    await open(page, '/trainer/heatmap')
    const view = page.getByTestId('gruppen-bezug')
    await expect(view.getByRole('radio', { name: 'Vergleich' })).toHaveAttribute('aria-checked', 'true')
    await view.getByRole('radio', { name: 'Entwicklung' }).click()
    await expect(view.getByTestId('bezug-basis')).toContainText('eigenen Ausgangswert')
    await expect(view.getByTestId('gruppe-fuss')).toContainText('/ 2')
    await view.getByRole('radio', { name: 'Ziele' }).click()
    await expect(view.getByTestId('gruppe-person').first()).toContainText('71 %')
  })

  for (const theme of ['light', 'dark']) {
    for (const bezug of ['Entwicklung', 'Ziele', 'Vergleich']) {
      test(`320 px und axe: ${bezug}, ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 700 })
        await seed(page, { theme })
        await open(page, '/performance')
        await page.getByRole('radio', { name: bezug }).click()
        if (bezug === 'Entwicklung') await bereiche(page)
        await expect(page.getByTestId('bezug-basis')).toBeVisible()
        expect(await overflow(page)).toBeLessThanOrEqual(0)
        await page.waitForTimeout(800)
        const scan = await new AxeBuilder({ page }).include('[data-testid="bezugs-profil"]').include('[data-testid="schwerpunkte"]').analyze()
        expect(scan.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
      })
    }
  }

  for (const locale of ['en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']) {
    test(`320 px ohne fehlende Schlüssel: ${locale}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      await seed(page, { locale })
      await open(page, '/performance')
      for (const i of [1, 2]) {
        await page.getByTestId('bezugs-profil').getByRole('radio').nth(i).click()
        await expect(page.getByTestId('bezug-basis')).toBeVisible()
        await expect(page.locator('main')).not.toContainText('profilBezug.')
        expect(await overflow(page)).toBeLessThanOrEqual(0)
      }
    })
  }

  test('320 px: Gruppenansicht bleibt in der Seite, die Tabelle rollt in sich', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await seed(page, { coach: true })
    await open(page, '/trainer/heatmap')
    for (const bezug of ['Entwicklung', 'Ziele']) {
      await page.getByTestId('gruppen-bezug').getByRole('radio', { name: bezug }).click()
      await expect(page.getByTestId('bezug-basis')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await page.waitForTimeout(800)
      const scan = await new AxeBuilder({ page }).include('[data-testid="gruppen-bezug"]').analyze()
      expect(scan.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
    }
  })

  for (const [path, testid] of [['/analyse', 'schwerpunkte'], ['/uebersicht', 'schwerpunkte'], ['/bericht', 'bericht-entwicklung']]) {
    test(`320 px: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      await seed(page)
      await open(page, path)
      await expect(page.getByTestId(testid)).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    })
  }

  test('ein Ziel knapp neben dem Stand sagt, dass es in der Schwankung liegt', async ({ page }) => {
    await seed(page)
    await page.addInitScript(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      for (const a of data.athletes) a.profile.testGoals = { cooper_12min: 2160 }
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await open(page, '/performance')
    await page.getByRole('radio', { name: 'Ziele' }).click()
    await expect(page.getByTestId('bezug-ziel').getByTestId('bezug-ziel-schwankung')).toContainText('kleiner als deine Schwankung')
  })

  test('doppelte Schrift bei 320 px: nichts rollt quer', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await seed(page, { coach: true })
    for (const [path, testid] of [['/performance', 'bezugs-profil'], ['/trainer/heatmap', 'gruppen-bezug']]) {
      await open(page, path)
      await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
      for (const bezug of ['Entwicklung', 'Ziele']) {
        await page.getByTestId(testid).getByRole('radio', { name: bezug }).click()
        if (bezug === 'Entwicklung' && path === '/performance') await bereiche(page)
        await expect(page.getByTestId('bezug-basis')).toBeVisible()
        const box = await page.getByTestId(testid).evaluate((el) => el.scrollWidth - el.clientWidth)
        expect(box, `${path} ${bezug}`).toBeLessThanOrEqual(0)
      }
    }
  })
})

/*
 * Hinweis zum abweichenden Testablauf (`protocolDeviation.ts`): Er gehört neben
 * den Vergleich. Netzdiagramm und Gruppen-Heatmap zeigen nur Perzentile, und
 * keiner der betroffenen Vergleiche liefert eines. Wird dieser Fall rot, braucht
 * beides die Hinweiszeile.
 */
test.describe('drei Reiter', () => {
  test('je Reiter eine Bezugsgrösse, der Reiter bleibt nach «Zurück»', async ({ page }) => {
    await seed(page)
    await open(page, '/performance')
    const panel = page.getByTestId('bezugs-profil')
    const tabs = panel.getByRole('radiogroup').first().getByRole('radio')
    await expect(tabs).toHaveText(['Entwicklung', 'Ziele', 'Vergleich'])
    await expect(tabs.nth(0)).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('perf-trend')).toBeVisible()
    await expect(page.getByTestId('perf-values')).toContainText('zur letzten Messung')
    await expect(page.getByTestId('perf-values')).toContainText('Erste Messung')
    await expect(page.getByTestId('perf-dimensions')).toHaveCount(0)

    await tabs.nth(1).click()
    await expect(page).toHaveURL(/ansicht=ziele/)
    await expect(panel).toContainText('Gegen deine eigenen Ziele')
    await expect(page.getByTestId('perf-trend')).toHaveCount(0)

    await tabs.nth(2).click()
    await expect(panel.getByTestId('bezug-basis')).toContainText('Gegen eine belegte Vergleichsgruppe')
    await expect(page.getByTestId('perf-dimensions')).not.toContainText('Bestleistung')
    await panel.getByRole('radio', { name: 'Bestleistung' }).click()
    await expect(panel.getByTestId('bezug-basis')).toContainText('gegen persönliche Bestleistung')
    await expect(page.getByTestId('perf-dimensions')).toContainText('deiner Bestleistung')
    await expect(page.getByTestId('perf-strongest')).toHaveCount(0)

    await page.locator('main a[href="/verlauf/werte"]').click()
    await expect(page).toHaveURL(/verlauf\/werte/)
    await page.goBack()
    await expect(tabs.nth(2)).toHaveAttribute('aria-checked', 'true')
    await expect(panel.getByRole('radio', { name: 'Bestleistung' })).toHaveAttribute('aria-checked', 'true')
  })
})

test.describe('ohne Norm nie leer', () => {
  test('keine Messung: Entwicklung mit Einstieg statt leerem Netz', async ({ page }) => {
    await openGuest(page)
    await open(page, '/performance')
    const panel = page.getByTestId('bezugs-profil')
    await expect(panel.getByTestId('bezug-einstieg')).toBeVisible()
    await expect(panel.getByRole('link', { name: 'Einen Test messen' })).toHaveAttribute('href', '/diagnostik')
    await expect(panel.getByRole('radio', { name: 'Ziele' })).toBeVisible()
  })

  test('eine Messung: Stand, eigener Zustand und nächster Schritt', async ({ page }) => {
    await seed(page, { goals: false })
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      data.athletes[0].results = data.athletes[0].results.filter((r: { testSlug: string }) => r.testSlug === 'plank_hold')
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await open(page, '/performance')
    const panel = page.getByTestId('bezugs-profil')
    await expect(panel.getByTestId('bezug-test-plank_hold').first()).toContainText('Eine Messung')
    await expect(panel.getByText('erst eine Messung').first()).toBeVisible()
    await expect(panel.locator('a[href="/tests/plank_hold"]').first()).toBeVisible()
    // Ziel und zweiter Termin direkt hier, nichts vorausgewählt, der Abstand benannt.
    const erste = panel.getByTestId('bezug-erste-plank_hold')
    await expect(erste.getByRole('button', { name: 'Ziel setzen', exact: true })).toBeVisible()
    await expect(erste.getByTestId('bezug-abstand')).toContainText('KYDON-Vorgabe')
    await expect(erste.getByTestId('plan-retest')).toBeVisible()
    await expect(erste.locator('[aria-pressed="true"]')).toHaveCount(0)
    const wochen = erste.locator('[data-testid^="retest-weeks-"]')
    if (await wochen.count()) {
      await wochen.last().click()
      await expect(erste.getByTestId('retest-planned')).toBeVisible()
      await expect(erste.getByTestId('bezug-abstand')).toContainText('Dein eigener Abstand')
    }
    await erste.getByRole('button', { name: 'Ziel setzen', exact: true }).click()
    await expect(erste.locator('input').first()).toHaveValue('')
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
})

test('eine Achse hat nur dann eine Richtung, wenn alle ihre Tests sie haben', () => {
  const rows = (...v: string[]) => v.map((verdict, i) => ({ testSlug: `t${i}`, axisIds: ['a'], verdict, comparison: verdict === 'first' ? null : {} })) as never
  expect(axisDevelopment(rows('better', 'better'), 'a').state).toBe('better')
  expect(axisDevelopment(rows('better', 'within_noise', 'first'), 'a')).toMatchObject({ state: 'partial', better: 1, total: 3 })
  expect(axisDevelopment(rows('better', 'worse'), 'a').state).toBe('mixed')
  expect(axisDevelopment(rows('within_noise', 'unknown_error'), 'a').state).toBe('open')
  expect(axisDevelopment(rows('first'), 'a').state).toBe('few')
})

test('kein Vergleich mit abweichendem Ablauf erreicht Netz oder Gruppen-Heatmap', () => {
  const betroffen = REFERENCES.filter((e) => protocolDeviationKey(e))
  let geprueft = 0
  for (const e of betroffen) {
    const age = e.ageMin ?? 25
    const sex = e.sex === 'female' ? 'female' : 'male'
    const values = { [e.metricKey]: 10, ...(e.requires?.values ?? {}) }
    const result = { id: e.id, testSlug: e.testSlug, performedAt: '2026-10-12T10:00:00.000Z', metrics: { [e.metricKey]: 10 }, score: 10, unit: '', sex, ageYears: age, values } as unknown as StoredResult
    const found = selectForResult(result, { sex, birthDate: `${2026 - age}-01-01`, disciplineIds: e.disciplineIds ?? [] }, [e.metricKey])
    if (found.all.some((c) => c.comparison.entry.id === e.id)) geprueft++
    expect(found.percentile ? protocolDeviationKey(found.percentile.comparison.entry) : null, e.id).toBeNull()
  }
  expect(betroffen.length).toBeGreaterThan(0)
  expect(geprueft).toBeGreaterThan(0)
})

test('offenes Ziel ohne Anteil verschwindet nicht hinter einem erreichten; keine erfundene Zahl', () => {
  const row = (testSlug: string, reached: boolean, percent: number | null) => ({ testSlug, axisIds: ['x'], progress: { reached, percent } }) as unknown as GoalRow
  const g = axisGoal([row('a', true, 100), row('b', false, null)], 'x')
  expect(g).toMatchObject({ percent: null, open: true, lead: { testSlug: 'b' } })
  expect(countReached([g, { percent: 100, open: false }, { percent: null, open: false }])).toEqual({ judged: 2, hit: 1 })
})

test('ein abgebrochener Versuch ist im Entwicklungsnetz weder Stand noch Ausgangswert', () => {
  const ab = result('grip_strength', 'gripKg', 9, '2026-04-01')
  ab.protocol.abortReason = 'Schmerz'
  const [row] = developmentRows([...RESULTS.filter((r) => r.testSlug === 'grip_strength'), ab] as unknown as StoredResult[], null, { sex: null, birthDate: null, disciplineIds: [] })
  expect([row.baseline.score, row.current.score]).toEqual([50, 52])
})

test('«Stärke» nur mit Stärke aus einem Vergleich, wie in der Stärkenliste', () => {
  const top = { axisId: 'keine' }
  expect(provenStrength(top, [{ grundlage: 'ziel', testSlug: 'grip_strength' }], [], null)).toBeNull()
  expect(provenStrength(top, [], [], null)).toBeNull()
})
