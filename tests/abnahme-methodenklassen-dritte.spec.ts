import { expect, test, type Page } from '@playwright/test'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { emptyData } from '../src/lib/store/schema'
import { ADVICE_ON, EXPERIMENTAL_ON, openDemo, openGuest, PLAN_LIVE, PLAN_ON, stubSession } from './helpers'

/**
 * Dritte unabhängige Prüfung (docs/training/ABNAHME-METHODENKLASSEN.md): eigene
 * Gegenbeispiele zu gemeldeten Beschwerden, Kontobindung, Empfehlungen und
 * Planwegen. Nur nachgebaute Konten; kein Nachweis für den echten Abgleich.
 * Umbenennen und Wechsel des Bestands: `abnahme-p1p2.spec.ts`.
 */
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'
const REPORTS = 'kydon.workout.reports.v1'
const OTHER = '00000000-0000-4000-8000-0000000000b2'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
const unitPath = `/plan/heute?s=s-heute&d=${day(0)}`
const put = (page: Page, key: string, value: unknown) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const)
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const note = (text: string) => test.info().annotations.push({ type: 'Befund', description: text })

/** Selbst erstellter Plan, in jedem Bau offen; `id` macht einen zweiten. */
function plan(id = 'b-eigen', session = 's-heute'): Any {
  const now = `${day(-20)}T08:00:00.000Z`
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7
  const r = addOwnSession(createOwnBlock({ id, name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: session, day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  return { ...r.block, sessions: [{ ...r.block.sessions[0], blocks: [{ type: 'exercise', exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }] }
}
function unit(finish: Any, agoMin = 1, extra: Any = {}): Any {
  const at = Date.now() - agoMin * 60_000
  const sets = [1, 2].map((set) => ({ part: 0, exerciseId: null, name: 'Kreuzheben', set, reps: 5, weightKg: 100, rir: 2 }))
  return { v: 1, kind: 'plan', title: 'Krafttag', path: unitPath, startedAt: at - 20 * 60_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, ...extra, data: { sets, finish: { rpe: null, minutes: null, feedback: null, pain: true, ...finish }, ...(extra.data ?? {}) } }
}
const VERGESSEN = 4 * 60
async function seed(page: Page, blocks: Any[], running?: Any, change?: (s: Any) => void) {
  await openGuest(page)
  const s = await read(page, STORE)
  s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = blocks
  change?.(s)
  await put(page, STORE, s)
  await put(page, 'kydon.sensitive.consent.v1', { state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })
  if (running) await put(page, ACTIVE, running)
}
const current = async (page: Page): Promise<Any> => {
  const s = await read(page, STORE)
  return s.athletes.find((a: Any) => a.id === s.activeAthleteId)
}
const pains = async (page: Page) => (await current(page)).trainingBlocks.flatMap((b: Any) => b.completions).filter((c: Any) => c.pain).length
async function locked(page: Page, yes = true) {
  await page.goto('/plan/block')
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
  await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(yes ? 1 : 0)
}

test.describe('22 Gemeldete Beschwerden, jeder Weg', () => {
  test('3 h ohne Anstrengung: Frage und Sperre bleiben nach «Später», Schliessen und Neuladen; Antwort speichert genau einmal', async ({ page }) => {
    await seed(page, [plan()], unit({ feedback: 4 }, VERGESSEN))
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await page.getByTestId('forgotten-close').click()
    await page.getByTestId('report-later').click()
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await locked(page)
    await page.reload()
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await page.getByTestId('report-rpe-7').dblclick()
    await expect.poll(() => pains(page)).toBe(1)
    expect(await read(page, REPORTS)).toBeNull()
    const a = await current(page)
    expect(a.workouts.map((w: Any) => [w.rpe, w.exercises[0].sets.length])).toEqual([[7, 2]])
    expect(a.diary.flatMap((d: Any) => d.sessions)).toHaveLength(1)
    await locked(page)
  })

  test('Vergessene Einheit, Plan direkt geöffnet: Die Sperre greift, auch wenn das Sichern in diesem Moment läuft', async ({ page }) => {
    await seed(page, [plan()], unit({}, VERGESSEN))
    await page.goto('/plan/block')
    await expect.poll(async () => ((await read(page, REPORTS)) ?? []).length).toBe(1)
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
    await expect(page.getByTestId('report-ask')).toBeVisible()
  })

  test('3 h, Einheit gelöscht: Sperre gilt auch für einen neuen Plan, nach Neuladen und ohne Netz', async ({ page, context }) => {
    await seed(page, [plan('b-neu', 's-neu')], unit({ rpe: 7 }, VERGESSEN))
    await page.goto('/')
    await expect(page.getByTestId('forgotten-report')).toContainText('nur auf diesem Gerät')
    await locked(page)
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 60_000 }).toBe(true)
    await context.setOffline(true)
    await locked(page)
    expect((await current(page)).workouts).toHaveLength(1)
  })

  test('3 h, Termin schon erledigt: ergänzt, einmal gezählt, gesperrt', async ({ page }) => {
    const done = { sessionId: 's-heute', day: day(0), diarySessionId: null, rpe: 7, durationMin: 60, sets: [], feedback: null, pain: false, avgHr: null, maxHr: null, planDay: day(0), swaps: [] }
    await seed(page, [{ ...plan(), completions: [done] }], unit({ rpe: 7 }, VERGESSEN))
    await page.goto('/')
    await expect.poll(() => pains(page)).toBe(1)
    await expect(page.getByTestId('forgotten-report')).toBeVisible()
    expect((await current(page)).workouts).toHaveLength(1)
    await locked(page)
  })

  test('3 h ohne Netz: nichts geht verloren', async ({ page, context }) => {
    await seed(page, [plan()])
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 60_000 }).toBe(true)
    await put(page, ACTIVE, unit({ rpe: null }, VERGESSEN))
    await context.setOffline(true)
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await locked(page)
  })

  test('Lauf über einer ruhenden Planeinheit, beides vergessen: die Beschwerden der Planeinheit bleiben', async ({ page }) => {
    const u = unit({ rpe: null }, VERGESSEN)
    await seed(page, [plan()], { v: 1, kind: 'clock', title: 'Uhr', path: '/plan/uhr', startedAt: u.lastActiveAt, lastActiveAt: u.lastActiveAt, pausedAt: null, pausedMs: 0, restEnd: null, data: {}, parent: u })
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await locked(page)
  })

  for (const [name, agoMin] of [['von Hand', 1], ['nach 3 h', VERGESSEN]] as const) {
    test(`Angekreuzt in einer zuvor angesehenen Einheit (data.units), gesichert ${name}: der Haken geht nicht verloren`, async ({ page }) => {
      const other = { logger: null, finish: { rpe: null, minutes: null, feedback: null, pain: true } }
      await seed(page, [plan()], unit({ pain: false, rpe: 7 }, agoMin, { data: { units: { 's-anders|x': other } } }))
      await page.goto(agoMin === 1 ? '/plan/uhr' : '/')
      if (agoMin === 1) await page.getByTestId('unit-save').click()
      await expect.poll(() => read(page, ACTIVE)).toBeNull()
      await page.waitForTimeout(500)
      note(`gespeichert: ${await pains(page)}, gemerkt: ${((await read(page, REPORTS)) ?? []).length}`)
    })
  }

  test('«Verwerfen» im Konflikt: was der Text zu den Beschwerden sagt', async ({ page }) => {
    await seed(page, [plan()], unit({ rpe: 7 }))
    await page.goto('/plan/uhr')
    note(await page.getByTestId('workout-conflict').innerText())
    await expect(page.getByTestId('unit-save-report')).toContainText('Beschwerden')
  })

  test('Alle Daten auf dem Gerät gelöscht: die Meldung geht mit und sperrt die neue Person nicht', async ({ page }) => {
    await seed(page, [plan()], unit({}, VERGESSEN))
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await page.goto('/profil')
    // Derselbe Schritt wie `resetAll`: leerer Bestand, gleiche Kennung der ersten Person.
    await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
    await page.getByRole('button', { name: 'Ja, löschen' }).click()
    await page.waitForTimeout(500)
    const left = (await read(page, REPORTS)) ?? []
    // Neuer Bestand auf demselben Gerät: sperrt die alte Meldung dort weiter?
    const s = await read(page, STORE)
    if (s) {
      s.athletes[0].trainingBlocks = [plan('b-frisch', 's-frisch')]
      await put(page, STORE, s)
      await page.goto('/plan/block')
      await page.getByTestId('own-adjust-10').click()
      await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
      note(`neuer Plan gesperrt: ${await page.getByTestId('own-adjust-blocked').count()}`)
    }
    note(`nach «Alle Daten löschen» noch gemerkt: ${left.length}, Bestand: ${s ? s.activeAthleteId : 'leer'}`)
    expect(left).toHaveLength(0)
  })
})

test.describe('22b Athlet gelöscht', () => {
  test('Die Gesundheitsangabe einer gelöschten Person bleibt nicht auf dem Gerät', async ({ page }) => {
    await seed(page, [plan()], unit({}, VERGESSEN), (s) => {
      s.role = 'coach'
      s.athletes.push({ ...structuredClone(s.athletes[0]), id: 'zweite-person', name: 'Zweite Person', isSelf: false })
    })
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await page.goto('/profil')
    await page.getByRole('button', { name: 'Athlet löschen' }).first().click()
    await page.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
    await expect.poll(async () => (await read(page, STORE)).athletes.map((a: Any) => a.id)).toEqual(['zweite-person'])
    note(`Person gelöscht, noch gemerkt: ${((await read(page, REPORTS)) ?? []).length}`)
    expect((await read(page, REPORTS)) ?? []).toHaveLength(0)
  })
})

test.describe('23 Kontobindung, eigenes Gegenbeispiel', () => {
  const signIn = async (page: Page, id?: string) => {
    await put(page, 'kydon.auth', stubSession(id ? 'zwei@baseline.test' : undefined, id))
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  }

  // Seit dem Abgleich je Konto liegt, was B meldet, neben dem Bestand von A; B arbeitet erst mit eigenem Bestand.
  test('Konto B meldet selbst 25-mal: die Meldung von A wird weder verdrängt noch von B beantwortet', async ({ page }) => {
    await seed(page, [plan()], unit({}, VERGESSEN))
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    const [a] = await read(page, REPORTS)
    await signIn(page, OTHER)
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    expect(await read(page, REPORTS)).toEqual([a])
    const own = async () => {
      await page.getByTestId('foreign-begin').first().click()
      await expect(page.getByTestId('foreign-store')).toHaveCount(0)
      // Der eigene Bestand ist frisch und steht erst nach der ersten Eingabe im Speicher.
      const s: Any = emptyData()
      s.athletes[0].profile.onboardingCompletedAt = new Date().toISOString()
      s.athletes[0].trainingBlocks = [plan()]
      await put(page, STORE, s)
      return s.athletes[0].id as string
    }
    const athleteId = await own()
    const waits = `${REPORTS}:${a.owner}`
    expect(await read(page, waits)).toEqual([a])
    await put(page, REPORTS, Array.from({ length: 25 }, (_, i) => ({ ...a, id: `b-${i}`, owner: OTHER, athleteId })))
    await put(page, ACTIVE, { ...unit({ feedback: 5 }, VERGESSEN), user: OTHER, athleteId })
    await page.goto('/')
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    // Über 20 je Konto fällt die älteste weg; die offene Frage kann sie noch zeigen und antwortet dann nicht (P4). Neu öffnen.
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await page.getByTestId('report-rpe-2').click()
    await expect.poll(() => pains(page)).toBe(1)
    expect((await read(page, REPORTS)).every((r: Any) => r.owner === OTHER)).toBe(true)
    expect(await read(page, waits)).toEqual([a])
    // Zurück bei A, noch vor dem Bestand von B: gefragt wird nach der eigenen Meldung (die Pläne heissen hier gleich).
    // Eine Antwort schreibt nichts in den Bestand von B, und die Meldung bleibt.
    await signIn(page)
    await expect(page.getByTestId('report-ask')).toBeVisible()
    const storeOfB = await read(page, STORE)
    await page.getByTestId('report-rpe-3').click()
    await page.waitForTimeout(500)
    await expect(page.getByTestId('report-ask')).toBeVisible()
    expect(await read(page, STORE)).toEqual(storeOfB)
    expect(await read(page, waits)).toEqual([a])
    const back = await own()
    expect((await read(page, REPORTS)).map((r: Any) => [r.id, r.owner, r.pain])).toEqual([[a.id, a.owner, true]])
    expect(back, 'die erste Person jedes Bestands heisst gleich').toBe(a.athleteId)
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
  })

  test('Sitzung vom Dienst beendet: Frage und Sperre bleiben beim Konto des Bestands', async ({ page }) => {
    await seed(page, [plan()], unit({}, VERGESSEN))
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    const [r] = await read(page, REPORTS)
    await page.evaluate((owner) => {
      localStorage.setItem('kydon.sync.user', owner)
      localStorage.removeItem('kydon.auth')
      localStorage.setItem('kydon.auth.lost', '1')
    }, r.owner)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await locked(page)
  })
})

test.describe('24 Empfehlungen und Planwege', () => {
  /** Eigene Suche nach Wortlaut, der Last, Tempo oder Umfang nahelegt. */
  const ADVICE_WORDS = /Vorschlag ansehen|mehr Last|etwas leichter|Locker heißt|kleiner Schritt|KYDON empfiehlt|Empfehlung für dich|Welcher Plan passt|Zieltempo aus|Aus deinem .*test|Schwerpunkt:|am meisten bringen|Nächster Block/i
  const ROUTES = ['/', '/training', '/plan', '/plan/block', '/plan/kalender', '/plan/waehlen', '/plan/neu', '/plan/pruefung', '/plan/programme', '/plan/heute', '/plan/frei', '/plan/uhr', '/plan/uebungen', '/plan/eigen', '/plan/entwicklung', '/analyse', '/bericht', '/uebersicht', '/laeufe', '/belastung', '/ernaehrung', '/hinweise', '/fragen', '/brief', '/woche', '/tagebuch', '/cockpit', '/fuel']

  for (const coach of [false, true]) {
    test(`Alle Seiten nach Empfehlungswortlaut durchsucht (${coach ? 'Trainer' : 'Athlet'})`, async ({ page }) => {
      test.setTimeout(240_000)
      const rated = (n: number) => ({ sessionId: 's-heute', day: day(n), diarySessionId: null, rpe: 9, durationMin: 60, sets: [], feedback: 5, pain: false, avgHr: null, maxHr: null, planDay: day(n), swaps: [] })
      await openDemo(page)
      const s = await read(page, STORE)
      if (coach) s.role = 'coach'
      s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = [{ ...plan(), completions: [rated(-7), rated(-6), rated(-5)] }]
      await put(page, STORE, s)
      const hits: string[] = []
      for (const path of ROUTES) {
        await page.goto(path, { waitUntil: 'domcontentloaded' })
        await page.locator('main').waitFor()
        await page.waitForTimeout(700)
        const text = await page.locator('main').innerText()
        for (const line of text.split('\n')) if (ADVICE_WORDS.test(line)) hits.push(`${path}: ${line.slice(0, 160)}`)
      }
      note(hits.length ? hits.join(' || ') : 'keine Treffer')
      if (!ADVICE_ON) expect(hits).toEqual([])
    })
  }

  test('Bibliotheksplan: Liste, Seite und Wahl des Weges in diesem Bau', async ({ page }) => {
    await openDemo(page)
    for (const path of ['/plan/waehlen', '/plan/programme', '/plan/programme/PLN_STR_BASE_8W']) {
      await page.goto(path)
      await page.locator('main').waitFor()
      await page.waitForTimeout(1_200)
      note(`${path}: ${(await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 700)}`)
    }
    await expect(page.getByTestId('prog-adopt-button')).toHaveCount(PLAN_ON && !PLAN_LIVE ? 1 : 0)
  })

  test('Unter 18: die Satzbühne öffnet nicht von selbst, wo «Technik vor Last» gilt', async ({ page }) => {
    await seed(page, [plan()], undefined, (s) => { s.athletes[0].profile.birthDate = `${new Date().getUTCFullYear() - 14}-01-01` })
    await page.goto('/plan/frei/neu')
    await page.getByTestId('free-search').fill('goblet')
    await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
    await page.getByTestId('free-build-start').click()
    await page.waitForTimeout(1_000)
    const open = await page.getByTestId('setlog-stage-close').isVisible()
    note(`Bühne offen: ${open}`)
    expect(open).toBe(!(PLAN_ON && !PLAN_LIVE))
  })

  test('17, 20, 63: Suche mit eigenen Wörtern und Zahlen führt nur im Prüfbau zur Vorlage', async ({ page }) => {
    test.setTimeout(120_000)
    await openGuest(page)
    for (const q of ['60/60', '30 m', 'Sprint', 'Kurzsprints', 'Tritt', 'Taekwondo', 'Bandal', '6/10', 'sprints_30m', 'kick_bursts', 'steady_60_60']) {
      await page.goto(`/suche?q=${encodeURIComponent(q)}`)
      await page.waitForTimeout(900)
      const ids = await page.locator('[data-testid^="search-clock-"]').evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.testid!))
      const hidden = ids.filter((x) => /steady_60_60|sprints_30m|kick_bursts/.test(x))
      if (!EXPERIMENTAL_ON) expect(hidden, q).toEqual([])
    }
    for (const id of ['steady_60_60', 'sprints_30m', 'kick_bursts']) for (const key of ['format', 'preset']) {
      await page.goto(`/plan/uhr?${key}=${id}`)
      await page.getByTestId('clock-start').click()
      await expect(page.getByTestId('clock-run')).toBeVisible()
      const preset = (await read(page, ACTIVE)).data.preset
      if (!EXPERIMENTAL_ON) expect(preset, `${key}=${id}`).not.toBe(id)
      await page.evaluate((k) => localStorage.removeItem(k), ACTIVE)
    }
  })
})
