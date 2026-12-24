import { expect, test, type Page } from '@playwright/test'
import { FakeServer, device, filledStore, syncRun } from './syncServer'
import { blockFonts, offlineServer, stubSession } from './helpers'
import { buildPerfData, PERF_END_DAY } from './perfData'
import { bestE1rmInWorkout, blockCompare, e1rmHistory, exerciseSummary } from '../src/domain/training'
import { cockpitSignals } from '../src/domain/cockpit'
import { studentT975At } from '../src/domain/studentT'
import { runInsights } from '../src/domain/insightEngine'
import type { StoredData, StoredWorkout } from '../src/lib/store/localStore'
import type { TrendPoint } from '../src/types/domain'

/**
 * R11.7 Performance und Skalierbarkeit (docs/r11/performance.md).
 *
 * Leitplanken gegen den Rückfall: grosse Bestände in der echten Speicherform
 * (`tests/perfData.ts`, fester Seed). Die Zeitschwellen sind bewusst
 * grosszügig — der Prüfrechner teilt sich die Kerne mit anderen Läufen. Was
 * sie fangen sollen, ist ein Rückfall um eine Grössenordnung, nicht ein paar
 * Prozent.
 */

/** Die Fassungen vor R11.7, als Bezug für die Gleichheit. */
function e1rmHistoryVorher(workouts: StoredWorkout[], exerciseKey: string): TrendPoint[] {
  return [...workouts]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((w) => ({ performedAt: `${w.day}T12:00:00.000Z`, value: bestE1rmInWorkout(w, exerciseKey) }))
    .filter((p): p is TrendPoint => p.value != null)
}
function blockCompareVorher(workouts: StoredWorkout[], exerciseKey: string, endDay: string) {
  const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
  const curDays = new Map<string, number>()
  const prevDays = new Map<string, number>()
  for (const w of workouts) {
    const best = bestE1rmInWorkout(w, exerciseKey)
    if (best == null) continue
    const age = days(w.day, endDay)
    if (age < 0) continue
    const block = age < 28 ? curDays : age < 56 ? prevDays : null
    block?.set(w.day, Math.max(best, block.get(w.day) ?? 0))
  }
  const cur = [...curDays.values()]
  const prev = [...prevDays].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)
  if (cur.length < 2 || prev.length < 4) return { verdict: 'insufficient', deltaPercent: null, current: null, previous: null }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  const delta = (mean(cur) - mean(prev)) / mean(prev)
  // Nachweisgrenze selbst gerechnet: grössere der beiden Streuungen, je Block höchstens vier Tage, mindestens 1/30.
  const n = prev.length
  const m = mean(prev)
  const successive = Math.sqrt(prev.slice(1).reduce((a, v, i) => a + (v - prev[i]) ** 2, 0) / (2 * (n - 1)))
  const plain = Math.sqrt(prev.reduce((a, v) => a + (v - m) ** 2, 0) / (n - 1))
  const spread = Math.max(studentT975At((2 * (n - 1) ** 2) / (3 * n - 4)) * successive, studentT975At(n - 1) * plain)
  const limit = Math.max(spread * Math.sqrt(1 / Math.min(cur.length, 4) + 1 / 4), m / 30)
  return { verdict: Math.abs(mean(cur) - mean(prev)) <= limit * (1 + 1e-9) ? 'within_noise' : delta > 0 ? 'up' : 'down', deltaPercent: delta * 100, current: mean(cur), previous: mean(prev) }
}

test.describe('R11.7 Fachlogik bei grossen Beständen', () => {
  test('e1RM-Verlauf und Blockvergleich rechnen wie vorher, an mehreren Stichtagen', () => {
    const workouts = buildPerfData({ workouts: 1500 }).data.athletes[0].workouts
    const keys = exerciseSummary(workouts).map((s) => s.exerciseKey)
    expect(keys.length).toBeGreaterThan(5)
    for (const key of keys) expect(e1rmHistory(workouts, key)).toEqual(e1rmHistoryVorher(workouts, key))
    // Stichtage am Rand der Blöcke, mitten im Bestand, nach dem letzten Tag und ein ungültiger.
    for (const day of [PERF_END_DAY, '2026-10-24', '2026-10-23', '2025-06-01', '2027-03-01', 'kein-tag']) {
      for (const key of keys) expect(blockCompare(workouts, key, day), `${key} @ ${day}`).toEqual(blockCompareVorher(workouts, key, day))
    }
  })

  test('Cockpit und Hinweise bleiben bei 10 000 Einheiten unter einer halben Sekunde', () => {
    // Vorher (R11.7-Messung, gleicher Rechner): 0,7 s Cockpit und 0,77 s
    // Hinweise — je Übung lief der Blockvergleich über den ganzen Bestand.
    const a = buildPerfData({ workouts: 10_000 }).data.athletes[0]
    const best = (f: () => unknown) => {
      let ms = Infinity
      for (let i = 0; i < 3; i++) {
        const t = performance.now()
        f()
        ms = Math.min(ms, performance.now() - t)
      }
      return ms
    }
    const cockpit = best(() => cockpitSignals(a.diary, a.cockpit, PERF_END_DAY))
    const insights = best(() =>
      runInsights({ today: PERF_END_DAY, axes: [], results: a.results, assessments: a.assessments, profile: { sex: 'male', birthDate: a.profile.birthDate }, diary: a.diary, workouts: a.workouts, decisions: [], observations: [], meals: [], nutrition: a.nutrition, can: () => true }, []),
    )
    expect(cockpit, `Cockpit ${Math.round(cockpit)} ms`).toBeLessThan(500)
    expect(insights, `Hinweise ${Math.round(insights)} ms`).toBeLessThan(500)
  })
})

/** Wie `resetState`, aber mit einem mitgebrachten Bestand und ohne Willkommensschirm. */
async function openWith(page: Page, store: StoredData, extra: Record<string, string> = {}) {
  await blockFonts(page)
  await offlineServer(page)
  await page.goto('/favicon.svg')
  await page.evaluate(
    async ({ json, session, extra }) => {
      localStorage.clear()
      await new Promise<void>((res) => {
        const d = indexedDB.deleteDatabase('kydon')
        d.onsuccess = d.onerror = d.onblocked = () => res()
      })
      const keys: Record<string, string> = {
        'kydon.theme': 'dark',
        'kydon.locale': 'de',
        'kydon.intro': 'off',
        'kydon.analytics.consent.v1': JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }),
        'kydon.account.v1': JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }),
        'kydon.auth': JSON.stringify(session),
        'kydon.sync.enabled': 'off',
        'kydon.whatsnew.seen': '9999-12-31',
        'kydon.mode': 'own',
        ...extra,
      }
      for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v)
      localStorage.setItem('kydon.data.v1', json)
    },
    { json: JSON.stringify(store), session: stubSession(), extra },
  )
}

async function readBackupText(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const open = indexedDB.open('kydon')
        open.onsuccess = () => {
          try {
            const get = open.result.transaction('snapshots', 'readonly').objectStore('snapshots').get(IDBKeyRange.bound('current:', 'current:~'))
            get.onsuccess = () => resolve(JSON.stringify(get.result ?? null))
            get.onerror = () => resolve('')
          } catch {
            resolve('')
          }
        }
        open.onerror = () => resolve('')
      }),
  )
}

test.describe('R11.7 Trainingslog mit 1 000 Einheiten', () => {
  test('die Liste zeigt die neuesten 30 und lädt ältere seitenweise nach', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 1000 })
    await openWith(page, data)
    const t0 = Date.now()
    await page.goto('/training')
    const list = page.getByTestId('training-list')
    await expect(list.locator('> li')).toHaveCount(30)
    // Grosszügig: vor R11.7 standen hier alle 1 000 Einheiten im DOM, bei
    // 4× gedrosselter CPU rund 6 s bis zur Ruhe (docs/r11/performance.md).
    expect(Date.now() - t0).toBeLessThan(8000)
    // Neueste zuerst: der letzte erzeugte Tag steht oben.
    await expect(list.locator('> li').first()).toContainText('19. Dez. 2026')
    const more = page.getByTestId('training-list-more')
    await expect(more).toHaveText('Ältere Einheiten anzeigen (970)')
    await more.click()
    await expect(list.locator('> li')).toHaveCount(60)
    await expect(more).toHaveText('Ältere Einheiten anzeigen (940)')
  })

  test('lange e1RM-Verläufe zeichnen als Pfad, nicht als Knoten je Einheit', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 1000 })
    await openWith(page, data)
    await page.goto('/training')
    await expect(page.getByTestId('training-list').locator('> li')).toHaveCount(30)
    await expect(page.locator('svg[data-dense="true"]').first()).toBeVisible()
    // Vor R11.7 rund 5 900 Knoten bei 1 000 Einheiten (12 Verläufe à vier
    // Knoten je Einheit); mit Pfaden bleibt die Seite unabhängig vom Bestand.
    const nodes = await page.evaluate(() => document.querySelectorAll('*').length)
    expect(nodes).toBeLessThan(2500)
  })

  test('bis 30 Einheiten gibt es keinen Knopf für ältere', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 30 })
    await openWith(page, data)
    await page.goto('/training')
    await expect(page.getByTestId('training-list').locator('> li')).toHaveCount(30)
    await expect(page.getByTestId('training-list-more')).toHaveCount(0)
    // Kurze Verläufe behalten den Tooltip je Punkt.
    await expect(page.locator('svg[data-dense="true"]')).toHaveCount(0)
  })
})

/** In der Seite: den localStorage auffüllen, bis nichts mehr passt; danach `frei` Zeichen Luft lassen. */
function auffuellen(frei: number) {
  let text = localStorage.getItem('r11.filler') ?? ''
  for (let schritt = 1 << 22; schritt >= 1; schritt = Math.floor(schritt / 2)) {
    for (;;) {
      try {
        localStorage.setItem('r11.filler', text + 'x'.repeat(schritt))
        text += 'x'.repeat(schritt)
      } catch {
        break
      }
    }
  }
  if (frei) localStorage.setItem('r11.filler', text.slice(frei))
}

test.describe('R11.7 Zweitschrift und Speichergrenze', () => {
  test('schnelles Tippen: die Zweitschrift bekommt den letzten Stand nachgereicht', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 100 })
    data.athletes[0].diaryFields = ['note']
    await openWith(page, data)
    await page.goto('/tagebuch')
    const note = page.getByLabel('Notiz', { exact: true })
    await note.pressSequentially('Knie ruhig', { delay: 30 })
    // Nachlaufend innerhalb der Drosselung (1,5 s), nicht je Tastendruck.
    await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('Knie ruhig')
  })

  test('volle Quote: der neue Eintrag übersteht den Neustart', async ({ page }) => {
    test.setTimeout(120_000)
    // Bestand knapp unter der Quote, der Rest bis auf wenige Zeichen mit
    // einem fremden Schlüssel belegt: der nächste Tagebucheintrag passt nicht
    // mehr in den localStorage. Vor R11.7 lag er danach nur in IndexedDB und
    // war nach dem Neustart weg — ohne Hinweis.
    const { data } = buildPerfData({ workouts: 2500 })
    await openWith(page, data)
    const used = await page.evaluate(() => {
      let n = 0
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!
        n += k.length + (localStorage.getItem(k) ?? '').length
      }
      return n
    })
    const quota = await page.evaluate(() => {
      const fits = (n: number) => {
        try {
          localStorage.setItem('q', 'a'.repeat(n))
          return true
        } catch {
          return false
        } finally {
          localStorage.removeItem('q')
        }
      }
      let lo = 0
      let hi = 20_000_000
      while (hi - lo > 64) {
        const m = Math.floor((lo + hi) / 2)
        if (fits(m)) lo = m
        else hi = m
      }
      return lo + 1
    })
    // Rest bis auf rund 120 Zeichen füllen: der Eintrag (≈ 300) passt nicht mehr.
    const filler = quota - 'r11.filler'.length - 120
    await page.evaluate((n) => localStorage.setItem('r11.filler', 'x'.repeat(n)), filler)
    expect(used).toBeGreaterThan(4_000_000)

    await page.goto('/tagebuch')
    await page.getByLabel('Gewicht', { exact: true }).fill('77.7')
    await page.getByLabel('Gewicht', { exact: true }).blur()
    await expect(page.getByText(/Gerätespeicher ist voll oder nicht verfügbar/)).toBeVisible()
    await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('77.7')
    expect(await page.evaluate(() => (localStorage.getItem('kydon.data.v1') ?? '').includes('77.7'))).toBe(false)

    await page.reload()
    await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('77,7', { timeout: 20_000 })
    // Und der Hinweis bleibt, solange der localStorage nicht schreiben kann.
    await expect(page.getByText(/Gerätespeicher ist voll oder nicht verfügbar/)).toBeVisible()
  })

  for (const [name, luft] of [['bis aufs letzte Zeichen', 0], ['bis auf 20 Zeichen', 20]] as const)
    test(`Gerätespeicher ${name} voll: Die Eingabe übersteht zwei Neustarts, beim ersten und beim zweiten Mal`, async ({ page }) => {
      const { data } = buildPerfData({ workouts: 50 })
      await openWith(page, data)
      await page.goto('/tagebuch')
      await expect(page.getByLabel('Gewicht', { exact: true })).toBeVisible()
      await page.waitForTimeout(500)
      const voll = () => page.evaluate(auffuellen, luft)
      await voll()
      // Schon vor dem ersten Start der neuen Fassung voll: nichts darf darauf bauen, dass vorher noch Platz war.
      await page.reload()

      await page.getByLabel('Gewicht', { exact: true }).fill('77.75')
      await page.getByLabel('Gewicht', { exact: true }).blur()
      await expect(page.getByText(/Gerätespeicher ist voll oder nicht verfügbar/)).toBeVisible()
      await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('77.75')
      await page.waitForTimeout(300)
      for (let i = 0; i < 2; i += 1) {
        await page.reload()
        await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('77,75', { timeout: 20_000 })
      }

      // Platz da: Der localStorage nimmt den Stand wieder auf, und die Zweitschrift gilt nicht mehr als neuer.
      await page.evaluate(() => localStorage.removeItem('r11.filler'))
      await page.reload()
      await expect.poll(() => page.evaluate(() => (localStorage.getItem('kydon.data.v1') ?? '').includes('77.75')), { timeout: 20_000 }).toBe(true)
      await voll()
      await page.getByLabel('Gewicht', { exact: true }).fill('108.25')
      await page.getByLabel('Gewicht', { exact: true }).blur()
      await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('108.25')
      await page.waitForTimeout(300)
      await page.reload()
      await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('108,25', { timeout: 20_000 })
    })

  test('Gerätespeicher voll, zwei Fenster: Was im einen eingetragen wird, geht durch eine Eingabe im anderen nicht verloren', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 50 })
    await openWith(page, data)
    await page.goto('/tagebuch')
    await expect(page.getByLabel('Gewicht', { exact: true })).toBeVisible()
    const zwei = await page.context().newPage()
    await zwei.goto('/tagebuch')
    await expect(zwei.getByLabel('Gewicht', { exact: true })).toBeVisible()
    await page.waitForTimeout(500)
    await page.evaluate(auffuellen, 0)
    await page.getByLabel('Gewicht', { exact: true }).fill('77.75')
    await page.getByLabel('Gewicht', { exact: true }).blur()
    await expect(zwei.getByLabel('Gewicht', { exact: true })).toHaveValue('77,75', { timeout: 10_000 })
    await zwei.getByLabel('Schlaf', { exact: true }).fill('6.35')
    await zwei.getByLabel('Schlaf', { exact: true }).blur()
    await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('6.35')
    await page.reload()
    await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('77,75', { timeout: 20_000 })
    await expect(page.getByLabel('Schlaf', { exact: true })).toHaveValue('6,35')
  })

  for (const uhr of ['', ', auch wenn die Uhr dazwischen zurückgeht'])
  test(`Gerätespeicher voll: Eine Auswahl, die man gleich zurücknimmt, bleibt auch nach dem Neustart zurückgenommen${uhr}`, async ({ page }) => {
    const { data } = buildPerfData({ workouts: 50 })
    data.athletes[0].diaryFields = ['stress']
    await openWith(page, data)
    await page.goto('/tagebuch')
    const feld = page.getByRole('button', { name: 'Notiz', exact: true })
    // Einmal hin und zurück: Danach steht im localStorage der Text, wie ihn die App selbst schreibt.
    await feld.click()
    await feld.click()
    await page.waitForTimeout(2000)
    await page.evaluate(auffuellen, 0)
    await page.reload()
    const vorher = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    await feld.click()
    await expect(page.getByText(/Gerätespeicher ist voll oder nicht verfügbar/)).toBeVisible()
    await expect(page.getByLabel('Notiz', { exact: true })).toBeVisible()
    await expect.poll(async () => JSON.parse(await readBackupText(page)).data.athletes[0].diaryFields).toContain('note')
    if (uhr) await page.evaluate(() => {
      const echt = Date.now
      Date.now = () => echt() - 3_600_000
    })
    // Zurück: Der Text im localStorage gleicht jetzt wieder dem überholten, bis auf die Kennung.
    await feld.click()
    await expect(page.getByText(/Gerätespeicher ist voll oder nicht verfügbar/)).toHaveCount(0)
    // Auch das Zurücknehmen ist eine Eingabe und trägt eine eigene Kennung (`domain/entryStamps.ts`). Alles andere gleicht dem überholten.
    const ohneKennung = (text: string | null) => {
      const d = JSON.parse(text as string)
      delete d.athletes[0].eintrag
      return JSON.stringify(d)
    }
    expect(ohneKennung(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))), 'sonst prüft der Fall nichts').toBe(ohneKennung(vorher))
    // Nicht erst nach der Drosselung (1,5 s): Neu geladen wird oft gleich danach.
    await page.waitForTimeout(300)
    await page.reload()
    await expect(feld).toHaveAttribute('aria-pressed', 'false')
    await page.waitForTimeout(1500)
    await expect(feld).toHaveAttribute('aria-pressed', 'false')
  })

  test('Gerätespeicher voll, zwei Fenster, die Uhr geht eine Stunde zurück: Der zurückgehaltene Stand des einen überschreibt die Eingabe im anderen nicht', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 50 })
    await openWith(page, data)
    await page.goto('/tagebuch')
    await expect(page.getByLabel('Gewicht', { exact: true })).toBeVisible()
    const zwei = await page.context().newPage()
    await zwei.goto('/tagebuch')
    const feld = zwei.getByRole('button', { name: 'Notiz', exact: true })
    await expect(feld).toBeVisible()
    await zwei.waitForTimeout(2000)
    // Der zweite Klick fällt in die Drosselung: Diesen Stand hält das Fenster zurück.
    await feld.click()
    await feld.click()
    await page.evaluate(auffuellen, 0)
    await page.evaluate(() => {
      const echt = Date.now
      Date.now = () => echt() - 3_600_000
    })
    await page.getByLabel('Gewicht', { exact: true }).fill('77.75')
    await page.getByLabel('Gewicht', { exact: true }).blur()
    await expect(page.getByText(/Gerätespeicher ist voll oder nicht verfügbar/)).toBeVisible()
    await page.waitForTimeout(2500)
    await page.reload()
    await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('77,75', { timeout: 20_000 })
  })

  test('Gerätespeicher voll: Ändert sich danach nur, wem der Bestand gehört, bleibt die neuere Zweitschrift stehen', async ({ browser }) => {
    const { context, page } = await device(browser, new FakeServer(), filledStore())
    await syncRun(page, '/tagebuch')
    const gewicht = page.getByLabel('Gewicht', { exact: true })
    await expect(gewicht).toBeVisible()
    await page.waitForTimeout(2000)
    await context.route('**/rest/v1/**', (route) => route.abort())
    await page.evaluate(auffuellen, 0)
    await gewicht.fill('77.75')
    await gewicht.blur()
    await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('77.75')
    await page.evaluate((name) => {
      const state = JSON.parse(localStorage.getItem('kydon.sync.v1')!)
      localStorage.setItem('kydon.sync.v1', JSON.stringify({ ...state, lastSyncedAt: null }))
      window.dispatchEvent(new Event(name))
    }, 'kydon:sync-state')
    await page.waitForTimeout(500)
    await page.reload()
    await expect(gewicht).toHaveValue('77,75', { timeout: 20_000 })
  })

  test('ein Vermerk der bisherigen Fassung im localStorage gilt weiter', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 50 })
    await openWith(page, data)
    await page.goto('/tagebuch')
    await page.getByLabel('Gewicht', { exact: true }).fill('70.1')
    await page.getByLabel('Gewicht', { exact: true }).blur()
    await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('70.1')
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      for (const e of s.athletes[0].diary) if (e.weightKg === 70.1) e.weightKg = 71.2
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
      localStorage.setItem('kydon.data.backupNewer', new Date().toISOString())
    })
    await page.reload()
    await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('70,1', { timeout: 20_000 })
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.backupNewer'))).toBe(null)
  })

  test('ohne Vermerk bleibt der localStorage die Wahrheit, auch wenn eine Zweitschrift existiert', async ({ page }) => {
    const { data } = buildPerfData({ workouts: 50 })
    await openWith(page, data)
    await page.goto('/tagebuch')
    await page.getByLabel('Gewicht', { exact: true }).fill('70.1')
    await page.getByLabel('Gewicht', { exact: true }).blur()
    await expect.poll(() => readBackupText(page), { timeout: 10_000 }).toContain('70.1')
    // Absichtlich zurückgesetzter Wert im localStorage: ohne Vermerk gilt er.
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      for (const e of s.athletes[0].diary) if (e.weightKg === 70.1) e.weightKg = 71.2
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    })
    await page.reload()
    await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('71,2')
    await page.waitForTimeout(500)
    await expect(page.getByLabel('Gewicht', { exact: true })).toHaveValue('71,2')
  })
})
