import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { CLOCK_FORMATS, NAMED_PRESETS } from '../src/data/clockFormats'
import { draftPain } from '../src/domain/pendingReport'
import { clockStartBlock, type GuardFacts } from '../src/domain/clockGuard'
import { methodSelectable } from '../src/domain/methodClass'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { erwachsen, EXPERIMENTAL_ON, openGuest, uhrBestaetigen } from './helpers'

/**
 * Uhrvorlagen 17 und 20: Hinweis und Startsperre (Betreiberentscheidung 09, Nr. 13;
 * Bedingungen A1 bis D3 und T1 bis T9 in docs/training/SICHERHEITSPRUEFUNG-17-20.md).
 */
const GUARDED = ['steady_60_60', 'sprints_30m']
/** Wörtlich die Menge, die der Betreiber geöffnet hat; leer, solange die Sicherheitsprüfung aussteht. */
const RELEASED: string[] = []
const OPEN = EXPERIMENTAL_ON || RELEASED.length === GUARDED.length
const LANGS = ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']
const ACTIVE = 'kydon.workout.active.v1'
const FORMATS = [...NAMED_PRESETS, ...CLOCK_FORMATS]

const day = (off: number) => {
  const d = new Date()
  d.setDate(d.getDate() + off)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const born = (years: number, off = 0) => {
  const [y, rest] = [Number(day(off).slice(0, 4)), day(off).slice(4)]
  return `${y - years}${rest === '-02-29' ? '-03-01' : rest}`
}
function ownPlan() {
  const now = `${day(-40)}T08:00:00.000Z`
  const r = addOwnSession(createOwnBlock({ id: 'b1', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 8, startDay: day(-40), now }), { id: 's1', day: 1, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  return r.block
}
const consent = (page: Page) => page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
const reported = (page: Page, daysAgo: number, pending = false) => page.evaluate(([d, open, own]) => {
  const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
  const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
  if (open) {
    localStorage.setItem('kydon.workout.reports.v1', JSON.stringify([{ id: 'r1', athleteId: a.id, owner: null, sessionId: 's1', blockId: null, slot: d, day: d, title: 'Krafttag', pain: true, feedback: null, minutes: 10, sets: [], swaps: [], workoutId: null, ask: true }]))
    return
  }
  a.trainingBlocks = [{ ...own, completions: [{ sessionId: own.sessions[0].id, day: d, durationMin: 30, rpe: 5, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: true, planDay: d, sets: [], swaps: [] }] }]
  localStorage.setItem('kydon.data.v1', JSON.stringify(s))
}, [day(-daysAgo), pending, ownPlan()] as const)
const open = (page: Page, id: string, more = '') => page.goto(`/plan/uhr?format=${id}${more}`, { waitUntil: 'domcontentloaded' })
const block = (page: Page) => page.getByTestId('clock-guard-block')
const running = (page: Page) => page.evaluate((k) => localStorage.getItem(k), ACTIVE)

test.describe('Fachlogik', () => {
  test('geöffnet ist genau die genannte Menge; ohne Merkmal bleibt jede experimentelle Vorlage zu', () => {
    expect(FORMATS.filter((f) => f.released).map((f) => f.id)).toEqual(RELEASED)
    expect(FORMATS.filter((f) => f.guard).map((f) => f.id)).toEqual(GUARDED)
    expect(FORMATS.filter((f) => f.klass === 'experimental').map((f) => f.id)).toEqual([...GUARDED, 'kick_bursts'])
    for (const f of FORMATS.filter((x) => GUARDED.includes(x.id))) expect([f.klass, f.status, f.evidence], f.id).toEqual(['experimental', 'unreviewed', 'NONE'])
    expect([methodSelectable('experimental', 'off'), methodSelectable('experimental', 'live'), methodSelectable('experimental', 'off', true)]).toEqual([false, false, true])
  })

  test('jede Sperre einzeln, das Alter mit dem 18. Geburtstag', () => {
    const ok: GuardFacts = { birthDate: '2000-06-15', today: '2026-12-23', painRecent: false, painKnown: true, saidPain: null, confirmed: true }
    for (const g of ['steady', 'sprint'] as const) {
      const b = (x: Partial<GuardFacts>) => clockStartBlock(g, { ...ok, ...x })
      expect(b({})).toBeNull()
      expect([b({ birthDate: null }), b({ birthDate: '' }), b({ birthDate: 'unlesbar' })]).toEqual(['birthDate', 'birthDate', 'birthDate'])
      expect([b({ birthDate: '2008-12-24' }), b({ birthDate: '2008-12-23' })]).toEqual(['minor', null])
      expect([b({ painRecent: true }), b({ painRecent: true, painKnown: false, saidPain: false })]).toEqual(['pain', 'pain'])
      expect([b({ painKnown: false }), b({ painKnown: false, saidPain: true }), b({ painKnown: false, saidPain: false })]).toEqual(['ask', 'pain', null])
      expect(b({ confirmed: false })).toBe('confirm')
    }
    expect(clockStartBlock(undefined, { ...ok, birthDate: null, painRecent: true, confirmed: false })).toBeNull()
  })

  test('acht Sprachen: Studienlage, Gerät oder Boden, 14 Tage, 18 Jahre, KYDON-Regel; kein Wort zur Wirkung', () => {
    for (const l of LANGS) {
      const d = JSON.parse(readFileSync(new URL(`../src/i18n/${l}.extra.json`, import.meta.url), 'utf8'))
      const { about, guard } = d.workout.clock
      expect(about.steady_60_60, l).toMatch(/12 .*18 .*28.*10 min/i)
      expect(about.sprints_30m, l).toMatch(/10 m/i)
      for (const x of [guard.ask, guard.block.pain]) expect(x, l).toContain('14')
      for (const x of [guard.block.birthDate, guard.block.minor]) expect(x, l).toContain('18')
      for (const x of [guard.block.birthDate, guard.block.minor, guard.block.pain]) expect(x, l).toContain('KYDON')
      const all = [about.steady_60_60, about.sprints_30m, ...Object.values(guard).flatMap((x) => (typeof x === 'string' ? [x] : Object.values(x as object)))].join(' ')
      expect(all, l).not.toMatch(/\bsicher\b|\bsafe\b|sans danger|\bseguro\b|\bveilig\b|\bsikker\b|\bsäker\b|gelenkschonend|heilt|beugt/i)
    }
  })
})

test.describe('Oberfläche', () => {
  test.skip(!OPEN, 'Vorlagen 17 und 20 sind in diesem Bau nicht wählbar')

  for (const id of GUARDED) {
    test(`${id}: Hinweis offen, Start erst nach Antwort und Bestätigung, danach neu`, async ({ page }) => {
      await openGuest(page)
      await erwachsen(page)
      await open(page, id)
      await expect(page.getByTestId('clock-format-about')).toContainText('Experimentell, fachlich nicht geprüft')
      await expect(page.getByTestId('clock-format-about')).toContainText(id === 'sprints_30m' ? 'Nur, wenn du Sprints schon trainierst' : 'Nur auf Rad oder Ergometer')
      await expect(page.getByTestId('clock-guard')).toContainText('Brustschmerz')
      await expect(page.getByTestId('clock-start')).toBeDisabled()
      await expect(page.getByTestId('clock-guard-confirm')).not.toBeChecked()
      if (id === 'sprints_30m') await expect(page.getByTestId('clock-guard')).toContainText('trainiere Sprints regelmässig')
      // Geänderte Werte heben nichts auf.
      await page.getByTestId('clock-rounds').fill('4')
      await page.getByTestId('clock-guard-confirm').check()
      await expect(block(page)).toContainText('Beantworte zuerst')
      await expect(page.getByTestId('clock-start')).toBeDisabled()
      await page.getByTestId('clock-guard-pain-yes').click()
      await expect(block(page)).toContainText('Gesperrt')
      await expect(page.getByTestId('clock-start')).toBeDisabled()
      const before = await page.evaluate(() => JSON.stringify({ ...localStorage }))
      await page.getByTestId('clock-guard-pain-no').click()
      expect(await page.evaluate(() => JSON.stringify({ ...localStorage })), 'Antwort nicht gespeichert').toBe(before)
      await expect(block(page)).toBeEmpty()
      await page.getByTestId('clock-start').click()
      await expect(page.getByTestId('clock-run')).toBeVisible()
      await expect(page.getByTestId('clock-run-stop')).toContainText('Brustschmerz')
      expect(await running(page)).not.toMatch(/saidPain|confirmed":true/)
      // Zweiter Start: wieder bestätigen.
      await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
      await open(page, id)
      await expect(page.getByTestId('clock-start')).toBeDisabled()
    })
  }

  test('Alter: ohne Geburtsdatum, mit 17 und am 18. Geburtstag', async ({ page }) => {
    await openGuest(page)
    await consent(page)
    for (const [b, text] of [[null, 'Trag dein Geburtsdatum ein'], [born(18, 1), 'erst ab 18 Jahren'], [born(18), 'Bestätige zuerst']] as const) {
      await erwachsen(page, b)
      await open(page, 'sprints_30m')
      await expect(block(page)).toContainText(text)
      await expect(page.getByTestId('clock-start')).toBeDisabled()
      await expect(page.getByTestId('clock-guard-confirm')).toHaveCount(text.startsWith('Best') ? 1 : 0)
    }
    await uhrBestaetigen(page)
    await expect(page.getByTestId('clock-start')).toBeEnabled()
  })

  test('Beschwerden: vor 14 Tagen gesperrt, vor 15 nicht mehr, offene Meldung sperrt; der freie Zeitgeber bleibt frei', async ({ page }) => {
    await openGuest(page)
    await erwachsen(page)
    await consent(page)
    for (const [ago, pending, shut] of [[14, false, true], [15, false, false], [2, true, true]] as const) {
      await reported(page, ago, pending)
      await open(page, 'steady_60_60')
      await expect(block(page), `${ago} ${pending}`).toContainText(shut ? 'Gesperrt' : 'Bestätige zuerst')
      await expect(page.getByTestId('clock-guard-pain-no')).toHaveCount(0)
    }
    await expect(page.getByTestId('clock-guard')).toContainText('sagt KYDON nicht, ob du wieder belastbar bist')
    await page.getByTestId('clock-preset-intervals').click()
    await expect(page.getByTestId('clock-guard')).toHaveCount(0)
    for (const k of ['workS', 'restS']) await page.getByTestId(`clock-${k}`).fill('60')
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await expect(page.getByTestId('clock-run-stop')).toHaveCount(0)
  })

  test('kein Umweg: `go=1` und «Einheit ersetzen» starten nicht ohne Bestätigung und verwerfen nichts', async ({ page }) => {
    await openGuest(page)
    await erwachsen(page)
    await open(page, 'sprints_30m', '&go=1')
    await expect(page.getByTestId('clock-guard')).toBeVisible()
    await expect(page.getByTestId('clock-run')).toHaveCount(0)
    expect(await running(page)).toBeNull()
    const at = Date.now() - 60_000
    const other = JSON.stringify({ v: 1, kind: 'free', title: 'Krafttag', path: '/plan/frei/neu', startedAt: at, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, data: {} })
    await page.evaluate(([k, w]) => localStorage.setItem(k, w), [ACTIVE, other])
    await open(page, 'sprints_30m')
    await page.getByTestId('workout-conflict-replace').click()
    await expect(page.getByTestId('clock-guard')).toBeInViewport()
    await expect(page.getByTestId('clock-run')).toHaveCount(0)
    expect(JSON.parse((await running(page))!).title).toBe('Krafttag')
    await uhrBestaetigen(page)
    await page.getByTestId('workout-conflict-replace').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
  })

  test('ohne Netz: Hinweis und Sperre wirken gleich', async ({ page, context }) => {
    await openGuest(page)
    await erwachsen(page)
    await open(page, 'steady_60_60')
    await expect(page.getByTestId('clock-guard')).toBeVisible()
    await context.setOffline(true)
    await expect(page.getByTestId('clock-start')).toBeDisabled()
    await uhrBestaetigen(page)
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run-stop')).toBeVisible()
    await context.setOffline(false)
  })

  test('320 px, acht Sprachen: kein Querlauf, Startknopf verdeckt den Hinweis nicht, Uhr bleibt bedienbar', async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 320, height: 640 })
    await openGuest(page)
    await erwachsen(page)
    for (const l of LANGS) for (const id of GUARDED) {
      await page.evaluate(([x, k]) => { localStorage.setItem('kydon.locale', x); localStorage.removeItem(k) }, [l, ACTIVE])
      await open(page, id)
      await expect(page.getByTestId('clock-guard'), `${l} ${id}`).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${l} ${id}`).toBe(true)
      await uhrBestaetigen(page)
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      const [g, s] = [(await page.getByTestId('clock-guard').boundingBox())!, (await page.getByTestId('clock-start').boundingBox())!]
      expect(g.y + g.height, `${l} ${id}`).toBeLessThanOrEqual(s.y + 1)
      await page.getByTestId('clock-start').click()
      await expect(page.getByTestId('clock-run-stop')).toBeVisible()
      expect((await page.locator('[data-testid=clock-run] > p[title]').boundingBox())!.height, `${l} ${id}`).toBeGreaterThan(15)
      await expect(page.getByTestId('clock-time')).toBeInViewport()
      await expect(page.getByTestId('clock-pause')).toBeInViewport()
    }
  })
})

/** Laufende eigene Einheit von heute (Krafttag, daneben Radtag), Haken «Beschwerden» noch nicht gespeichert. */
const heute = async (page: Page) => {
  await openGuest(page)
  await erwachsen(page)
  await consent(page)
  const own = ownPlan()
  const s0 = { ...own.sessions[0], day: new Date().getDay() || 7 }
  await page.evaluate((b) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId).trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, { ...own, sessions: [s0, { ...s0, id: 's2', title: 'Radtag' }] })
  await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
  await expect(page.getByTestId('player-pain')).toBeVisible()
}
const haken = (page: Page) => page.evaluate((k) => {
  const w = JSON.parse(localStorage.getItem(k) ?? 'null')
  const d = (w?.parent ?? w)?.data
  return d?.finish?.pain === true || Object.values((d?.units ?? {}) as Record<string, { finish: { pain: boolean } }>).some((u) => u.finish.pain)
}, ACTIVE)

/** Hier die laufende Einheit, im zweiten Tab die bestätigte, startbereite Uhr. */
async function zweiterTab(page: Page, id: string) {
  await heute(page)
  const other = await page.context().newPage()
  await open(other, id, `&back=${encodeURIComponent(`/plan/heute?s=s1&d=${day(0)}`)}`)
  await uhrBestaetigen(other)
  await expect(other.getByTestId('clock-start')).toBeEnabled()
  return other
}

test.describe('Angekreuzt, aber noch nicht gespeichert', () => {
  test.skip(!OPEN, 'Vorlagen 17 und 20 sind in diesem Bau nicht wählbar')
  for (const id of GUARDED) {
    test(`${id}: der Haken der laufenden Einheit sperrt den Start; Haken weg, Sperre weg, gespeichert wird nichts`, async ({ page }) => {
      await heute(page)
      await page.getByTestId('player-pain').check()
      await expect.poll(() => haken(page)).toBe(true)
      await page.getByTestId('player-start-clock').click()
      await page.getByTestId('clock-more').click()
      await page.getByTestId(`clock-preset-${id}`).click()
      await expect(block(page)).toContainText('Gesperrt')
      await expect(page.getByTestId('clock-start')).toBeDisabled()
      // Auch ohne den Weg über die Einheit und über `go=1`.
      await open(page, id, '&go=1')
      await expect(block(page)).toContainText('Gesperrt')
      await expect(page.getByTestId('clock-run')).toHaveCount(0)
      // Gemerkt ohne Nachfrage: keine offene Meldung.
      expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.workout.reports.v1') ?? '[]') as { ask: boolean }[]).map((r) => r.ask))).toEqual([false])
      // Die Einheit selbst bleibt bedienbar.
      await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
      await page.getByTestId('player-rpe-5').click()
      await expect(page.getByTestId('player-done')).toBeEnabled()
      await page.getByTestId('player-pain').uncheck()
      await expect.poll(() => haken(page)).toBe(false)
      await open(page, id)
      await expect(block(page)).toContainText('Bestätige zuerst')
    })

    test(`${id}: eine offene Meldung aus einem zweiten Tab sperrt die schon bestätigte Uhr`, async ({ page }) => {
      const other = await zweiterTab(page, id)
      await reported(page, 1, true)
      await expect(block(other)).toContainText('Gesperrt')
      await expect(other.getByTestId('clock-start')).toBeDisabled()
    })

    test(`${id}: der Haken aus einem zweiten Tab sperrt die schon bestätigte Uhr`, async ({ page }) => {
      const other = await zweiterTab(page, id)
      await page.getByTestId('player-pain').check()
      await expect(block(other)).toContainText('Gesperrt')
      await expect(other.getByTestId('clock-start')).toBeDisabled()
      await page.getByTestId('player-pain').uncheck()
      await expect(other.getByTestId('clock-start')).toBeEnabled()
    })
  }

  test('auch der Haken einer verlassenen Einheit sperrt; zurückgenommen sperrt er nicht mehr', async ({ page }) => {
    await heute(page)
    const pick = (name: string) => page.getByRole('group').getByRole('button', { name }).click()
    await page.getByTestId('player-pain').check()
    await pick('Radtag')
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
    // Zurück und abwählen: der alte Entwurf in `units` darf nicht weiter sperren.
    await page.goto(`/plan/heute?s=s2&d=${day(0)}`)
    await pick('Krafttag')
    await page.getByTestId('player-pain').uncheck()
    await page.waitForTimeout(300)
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Bestätige zuerst')
  })

  test('der Haken einer anderen Person sperrt nicht', async ({ page }) => {
    await heute(page)
    await page.getByTestId('player-pain').check()
    await expect.poll(() => haken(page)).toBe(true)
    await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
    await wechsle(page, 'a-zwei')
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Bestätige zuerst')
  })

  test('ein Zwischenstand von vorher trägt den Haken: beim Öffnen der Einheit wird er abgelegt', async ({ page }) => {
    await heute(page)
    await page.getByTestId('player-pain').check()
    await expect.poll(() => haken(page)).toBe(true)
    await page.evaluate(() => localStorage.removeItem('kydon.workout.reports.v1'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('player-pain')).toBeChecked()
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
  })
})

/** Neutrale Uhr (freier Zeitgeber) läuft: die Plan-Einheit bekommt den Platz nicht. */
const neutraleUhr = async (page: Page) => {
  // Das Öffnen der Einheit hat sie gestartet: den Platz frei machen, damit die Uhr zuerst läuft.
  await page.goto('/plan')
  await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
}
const uhrVerwerfen = async (page: Page) => {
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-discard').click()
  await page.getByTestId('finish-discard-confirm').click()
  await expect.poll(() => running(page)).toBeNull()
}
const einheit = async (page: Page) => {
  await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
  await expect(page.getByTestId('player-pain')).toBeVisible()
}
const wechsle = (page: Page, id: string) => page.evaluate((x) => {
  const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
  if (!s.athletes.some((a: { id: string }) => a.id === 'a-zwei')) s.athletes.push({ ...structuredClone(s.athletes[0]), id: 'a-zwei', name: 'Zweite Person', isSelf: false, trainingBlocks: [] })
  s.activeAthleteId = x || s.athletes[0].id
  localStorage.setItem('kydon.data.v1', JSON.stringify(s))
}, id)

test.describe('Haken, während eine andere Uhr läuft', () => {
  test.skip(!OPEN, 'Vorlagen 17 und 20 sind in diesem Bau nicht wählbar')
  test('der Haken bleibt nach Verlassen und Rückkehr stehen; abgewählt bleibt er weg', async ({ page }) => {
    await heute(page)
    await neutraleUhr(page)
    await einheit(page)
    await page.getByTestId('player-pain').check()
    await page.goto('/plan')
    await einheit(page)
    await expect(page.getByTestId('player-pain')).toBeChecked()
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await page.getByTestId('player-pain').uncheck()
    await page.goto('/plan')
    await einheit(page)
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
  })

  for (const id of GUARDED) {
    for (const tab of ['selben', 'zweiten']) {
      test(`${id}: Haken im ${tab} Tab, Uhr verworfen: gesperrt`, async ({ page }) => {
        await heute(page)
        await neutraleUhr(page)
        const hier = tab === 'selben' ? page : await page.context().newPage()
        await einheit(hier)
        await hier.getByTestId('player-pain').check()
        await uhrVerwerfen(page)
        await open(page, id)
        await expect(block(page)).toContainText('Gesperrt')
        await expect(page.getByTestId('clock-start')).toBeDisabled()
        await einheit(page)
        await expect(page.getByTestId('player-pain')).toBeChecked()
      })
    }

    test(`${id}: ruhende Einheit mit Haken von A unter der Uhr von B: A gesperrt, B nicht`, async ({ page }) => {
      await heute(page)
      await page.getByTestId('player-pain').check()
      await page.getByTestId('player-start-clock').click()
      await page.getByTestId('clock-start').click()
      await expect(page.getByTestId('clock-run')).toBeVisible()
      await wechsle(page, 'a-zwei')
      await open(page, id)
      await expect(block(page)).toContainText('Bestätige zuerst')
      await uhrBestaetigen(page)
      await page.getByTestId('workout-conflict-replace').click()
      await expect(page.getByTestId('clock-run')).toBeVisible()
      await wechsle(page, '')
      await open(page, id)
      await expect(block(page)).toContainText('Gesperrt')
      await expect(page.getByTestId('clock-start')).toBeDisabled()
    })
  }

  test('der Haken eines anderen Kontos auf diesem Gerät sperrt nicht und erscheint nicht', async ({ page }) => {
    await heute(page)
    await page.getByTestId('player-pain').check()
    await page.evaluate((k) => {
      localStorage.removeItem(k)
      const r = JSON.parse(localStorage.getItem('kydon.workout.reports.v1')!)
      localStorage.setItem('kydon.workout.reports.v1', JSON.stringify(r.map((x: object) => ({ ...x, owner: 'fremdes-konto' }))))
    }, ACTIVE)
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Bestätige zuerst')
    await einheit(page)
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
  })

  test('automatisch gesichert: die Meldung ersetzt den Haken und bleibt, auch wenn im Player an- und abgewählt wird', async ({ page }) => {
    await heute(page)
    await page.getByTestId('player-pain').check()
    await expect.poll(() => haken(page)).toBe(true)
    await page.evaluate((k) => {
      const w = JSON.parse(localStorage.getItem(k)!)
      const at = Date.now() - 4 * 3_600_000
      localStorage.setItem(k, JSON.stringify({ ...w, startedAt: at - 20_000, lastActiveAt: at }))
    }, ACTIVE)
    await page.goto('/')
    await expect.poll(() => running(page)).toBeNull()
    await einheit(page)
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
    await page.getByTestId('player-pain').check()
    await page.getByTestId('player-pain').uncheck()
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
  })

  test('gespeichert trägt die Erledigung die Angabe, der Haken liegt nicht doppelt im Gerät', async ({ page }) => {
    await heute(page)
    await neutraleUhr(page)
    await einheit(page)
    await page.getByTestId('player-pain').check()
    await uhrVerwerfen(page)
    await einheit(page)
    await page.getByTestId('player-rpe-5').click()
    await page.getByTestId('player-minutes').fill('30')
    await page.getByTestId('player-done').click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.workout.reports.v1'))).toBeNull()
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
  })
})

test('niedriges Querformat: Abbruchzeichen in der Pause ganz lesbar, die Zeit bleibt im Bild, in der Arbeit steht nur die Zahl', async ({ page }) => {
  test.setTimeout(180_000)
  await openGuest(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  const base = JSON.parse((await running(page))!)
  const f = FORMATS.find((x) => x.id === 'steady_60_60')!
  for (const size of [{ width: 568, height: 320 }, { width: 844, height: 390 }]) for (const l of LANGS) for (const rest of [true, false]) {
    const where = `${l} ${size.width} ${rest ? 'Pause' : 'Arbeit'}`
    await page.setViewportSize(size)
    await page.evaluate(([k, w, x]) => { localStorage.setItem(k, w); localStorage.setItem('kydon.locale', x) }, [ACTIVE, JSON.stringify({ ...base, startedAt: Date.now() - (rest ? 80_000 : 20_000), data: { ...base.data, preset: f.id, spec: f.spec } }), l])
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('clock-run'), where).toHaveAttribute('data-phase', rest ? 'rest' : 'work')
    if (rest) await expect(page.getByTestId('clock-run-stop'), where).toBeInViewport({ ratio: 1 })
    else await expect(page.getByTestId('clock-run-stop'), where).toBeHidden()
    await expect(page.getByTestId('clock-time'), where).toBeInViewport({ ratio: 0.95 })
    await expect(page.getByTestId('clock-phase'), where).toBeInViewport({ ratio: 1 })
    const [a, b] = [(await page.getByTestId('clock-run-stop').boundingBox()), (await page.getByTestId('clock-phase').boundingBox())!]
    if (a) expect(a.y + a.height, where).toBeLessThanOrEqual(b.y + 1)
    if (l === 'de') await page.screenshot({ path: test.info().outputPath(`quer-${size.width}-${rest}.png`) })
  }
})

test('eine laufende Uhr mit 17, 20 oder 63 läuft ohne Alter, mit Beschwerden und in jedem Bau weiter', async ({ page }) => {
  await openGuest(page)
  await erwachsen(page, null)
  await consent(page)
  await reported(page, 1)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  const base = JSON.parse((await running(page))!)
  for (const id of [...GUARDED, 'kick_bursts']) {
    const f = FORMATS.find((x) => x.id === id)!
    await page.evaluate(([k, w]) => localStorage.setItem(k, w), [ACTIVE, JSON.stringify({ ...base, title: id, startedAt: Date.now() - 12_000, data: { ...base.data, preset: id, spec: f.spec } })])
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('clock-run')).toContainText(id)
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', /work|warn/)
    await expect(page.getByTestId('clock-guard')).toHaveCount(0)
  }
})

test.describe('Haken nur im Zwischenstand der früheren Fassung (Gegenprüfung G1, G2)', () => {
  test.skip(!OPEN, 'Vorlagen 17 und 20 sind in diesem Bau nicht wählbar')
  const vorher = async (page: Page) => {
    await heute(page)
    await page.getByTestId('player-pain').check()
    await expect.poll(() => haken(page)).toBe(true)
    // Zustand der bisherigen Fassung: Haken nur im Zwischenstand, keine gemerkte Meldung. Erst weg vom Player.
    await page.goto('/plan')
    await page.evaluate(() => localStorage.removeItem('kydon.workout.reports.v1'))
  }
  test('alter Zwischenstand mit Haken: Uhr 17 direkt geöffnet', async ({ page }) => {
    await vorher(page)
    expect(await haken(page)).toBe(true)
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
  })

  test('alter Zwischenstand mit Haken, verworfen über «Einheit ersetzen» (freier Zeitgeber)', async ({ page }) => {
    await vorher(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('workout-conflict-replace').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await uhrVerwerfen(page)
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
  })

  test('nach dem Übernehmen im Player gelöst, bleibt er auch nach dem Neuladen gelöst', async ({ page }) => {
    await vorher(page)
    await page.goto(`/plan/heute?s=s1&d=${day(0)}`)
    await expect(page.getByTestId('player-pain')).toBeChecked()
    await page.getByTestId('player-pain').uncheck()
    await expect.poll(() => haken(page)).toBe(false)
    await page.reload()
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
  })
})

test.describe('Haken unter einer fremden Uhr und in der Rotation (zweite Gegenprüfung)', () => {
  test.skip(!OPEN, 'Vorlagen 17 und 20 sind in diesem Bau nicht wählbar')
  /** A kreuzt an und startet die Uhr, B ersetzt sie: oben Bs Uhr, darunter As ruhende Einheit. */
  const unterB = async (page: Page) => {
    await heute(page)
    await page.getByTestId('player-pain').check()
    await page.getByTestId('player-start-clock').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await wechsle(page, 'a-zwei')
    await open(page, 'steady_60_60')
    await uhrBestaetigen(page)
    await page.getByTestId('workout-conflict-replace').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
  }

  test('alter Haken von A ruht unter der Uhr von B: A gesperrt', async ({ page }) => {
    await unterB(page)
    await page.evaluate(() => localStorage.removeItem('kydon.workout.reports.v1'))
    await wechsle(page, '')
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
  })

  test('Rotation: nach dem Ersetzen abgewählt bleibt nichts Verwaistes, die Sperre geht auf', async ({ page }) => {
    await heute(page)
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId).trainingBlocks[0].rotation = true
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    })
    await einheit(page)
    await page.getByTestId('player-pain').check()
    await page.goto('/plan/uhr')
    await page.getByTestId('workout-conflict-replace').click()
    await uhrVerwerfen(page)
    await einheit(page)
    await expect(page.getByTestId('player-pain')).toBeChecked()
    await page.getByTestId('player-pain').uncheck()
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Bestätige zuerst')
  })
})

test('Zwischenstand: der Haken gilt für den Athleten seiner Einheit, nicht für den der Uhr darüber', () => {
  const athletes = [{ id: 'a', createdAt: '1' }, { id: 'b', createdAt: '2' }]
  const base = { v: 1 as const, title: 't', startedAt: 1, pausedMs: 0, pausedAt: null, restEnd: null }
  const unit = { ...base, kind: 'plan' as const, path: `/plan/heute?s=s1&d=${day(0)}`, data: { finish: { pain: true } }, athleteId: 'a', athleteCreatedAt: '1' }
  const clock = { ...base, kind: 'clock' as const, path: '/plan/uhr', data: null, athleteId: 'b', athleteCreatedAt: '2', parent: unit }
  expect(draftPain(clock, 'a', athletes, () => true)).toBe(true)
  expect(draftPain(clock, 'b', athletes, () => true)).toBe(false)
  expect(draftPain(clock, 'a', athletes, () => false)).toBe(false)
})

test.describe('Kennung des Hakens ohne starren Termin (dritte Gegenprüfung)', () => {
  test.skip(!OPEN, 'Vorlagen 17 und 20 sind in diesem Bau nicht wählbar')
  const plan = (page: Page, change: { rotation?: boolean; weekday?: number }) => page.evaluate((c) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const b = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId).trainingBlocks[0]
    if (c.rotation) b.rotation = true
    if (c.weekday) b.sessions[0].day = c.weekday
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, change)
  const player = async (page: Page) => {
    await page.goto('/plan/heute?s=s1')
    await expect(page.getByTestId('player-pain')).toBeVisible()
  }
  const frei = async (page: Page) => {
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Bestätige zuerst')
  }

  test('Rotation, automatisch gesichert: die nächste Runde ist nicht vorangekreuzt, die Meldung sperrt weiter', async ({ page }) => {
    await heute(page)
    await plan(page, { rotation: true })
    await player(page)
    await page.getByTestId('player-pain').check()
    await expect.poll(() => haken(page)).toBe(true)
    await page.evaluate((k) => {
      const w = JSON.parse(localStorage.getItem(k)!)
      const at = Date.now() - 4 * 3_600_000
      localStorage.setItem(k, JSON.stringify({ ...w, startedAt: at - 20_000, lastActiveAt: at }))
    }, ACTIVE)
    await page.goto('/')
    await expect.poll(() => running(page)).toBeNull()
    await player(page)
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
    await open(page, 'steady_60_60')
    await expect(block(page)).toContainText('Gesperrt')
  })

  test('ein abgelaufener Haken ist nicht mehr vorangekreuzt', async ({ page }) => {
    await heute(page)
    await plan(page, { rotation: true })
    await player(page)
    await page.getByTestId('player-pain').check()
    await page.goto('/plan')
    await page.evaluate(([k, d]) => {
      localStorage.removeItem(k)
      const r = JSON.parse(localStorage.getItem('kydon.workout.reports.v1')!)
      localStorage.setItem('kydon.workout.reports.v1', JSON.stringify(r.map((x: object) => ({ ...x, day: d }))))
    }, [ACTIVE, day(-20)])
    await player(page)
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
  })

  test('Rotation, laufende Einheit mit anderem Datum: Abwählen löst auch den Entwurf', async ({ page }) => {
    await heute(page)
    await plan(page, { rotation: true })
    await player(page)
    await page.getByTestId('player-pain').check()
    await expect.poll(() => haken(page)).toBe(true)
    await page.goto('/plan')
    await page.evaluate(([k, d]) => {
      const w = JSON.parse(localStorage.getItem(k)!)
      localStorage.setItem(k, JSON.stringify({ ...w, path: `/plan/heute?s=s1&d=${d}` }))
    }, [ACTIVE, day(-1)])
    await player(page)
    await expect(page.getByTestId('player-pain')).toBeChecked()
    await page.getByTestId('player-pain').uncheck()
    await frei(page)
  })

  test('Wochentag geändert: der Haken bleibt sichtbar und lösbar', async ({ page }) => {
    await heute(page)
    await page.getByTestId('player-pain').check()
    await page.goto('/plan')
    await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
    const yesterday = new Date(`${day(-1)}T12:00:00`).getDay() || 7
    await plan(page, { weekday: yesterday })
    await page.goto(`/plan/heute?s=s1&d=${day(-1)}`)
    await expect(page.getByTestId('player-pain')).toBeChecked()
    await page.getByTestId('player-pain').uncheck()
    await frei(page)
  })
})
