import { expect, test, type Page } from '@playwright/test'
import { openGuest, querBlickDannHochkant } from './helpers'

/**
 * Mathematikprüfung, Rest: die drei Rechenwege, die im Bildschirm selbst rechnen (D-86, E-23, E-24).
 * Eigene Zahlen, gelesen wird der gespeicherte Bestand. Bekannte Abweichungen als `test.fail`.
 */
const DATA = 'kydon.data.v1'
const KEY = 'kydon.workout.active.v1'
const athlete = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).athletes[0], DATA)

test.describe('D-86 Zeiteingabe in Minuten und Sekunden', () => {
  async function open(page: Page, goal?: number) {
    await openGuest(page)
    await page.evaluate(({ k, goal }) => {
      const s = JSON.parse(localStorage.getItem(k)!)
      const at = new Date().toISOString()
      s.athletes[0].results = [{ id: 'p0', testSlug: 'plank_hold', performedAt: at, createdAt: at, values: { durationSeconds: 90 }, metrics: {}, score: 90 }]
      if (goal != null) s.athletes[0].profile.testGoals = { plank_hold: goal }
      localStorage.setItem(k, JSON.stringify(s))
    }, { k: DATA, goal })
    await page.goto('/ergebnis/p0?ansicht=ziele', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: goal == null ? 'Ziel setzen' : 'Ziel ändern' }).click()
    return { min: page.getByPlaceholder('min'), sek: page.getByPlaceholder('sek'), save: page.getByRole('button', { name: 'Speichern' }) }
  }
  const stored = async (page: Page) => (await athlete(page)).profile.testGoals.plank_hold

  test('D-86 6:42 sind 402 s, 0:45,5 sind 45,5 s, 75 Sekunden werden 1:15; leer und 0:00 sind kein Wert', async ({ page }) => {
    test.slow()
    for (const [m, s, want] of [['6', '42', 402], ['0', '45,5', 45.5], ['', '30', 30], ['12', '', 720], ['0', '75', 75], ['999', '59', 59999]] as const) {
      const f = await open(page)
      await expect(f.save).toBeDisabled()
      if (m) await f.min.fill(m)
      if (s) await f.sek.fill(s)
      await f.save.click()
      expect(await stored(page), `${m}:${s}`).toBe(want)
    }
    const f = await open(page, 402)
    await expect(f.min).toHaveValue('6')
    await expect(f.sek).toHaveValue('42')
    await f.min.fill('0')
    await f.sek.fill('0')
    await expect(f.save).toBeDisabled()
    const g = await open(page)
    await g.min.fill('0')
    await g.sek.fill('75')
    await g.sek.blur()
    await expect(g.min).toHaveValue('1')
    await expect(g.sek).toHaveValue('15')
  })

  test('D-86 Anzeige von 119,999 s', async ({ page }) => {
    const f = await open(page, 119.999)
    await expect(f.min).toHaveValue('2', { timeout: 3000 })
    await expect(f.sek).toHaveValue('0', { timeout: 3000 })
  })

  test('D-86 negative Minuten sind kein Wert', async ({ page }) => {
    const f = await open(page)
    await f.min.pressSequentially('-1')
    await f.sek.pressSequentially('70')
    await expect(f.save).toBeDisabled({ timeout: 3000 })
  })

  test('D-86 keine eindeutige Sekundenzahl ergibt keinen Wert aus den Minuten allein', async ({ page }) => {
    const f = await open(page)
    await f.min.fill('2')
    await expect(f.save).toBeEnabled()
    await f.sek.fill('1.234') // auf Deutsch: Tausenderpunkt oder Komma?
    await expect(f.save).toBeDisabled({ timeout: 3000 })
    await expect(f.min).toHaveValue('2')
    await expect(f.sek).toHaveValue('1.234')
  })
})

test.describe('E-23 Dauer und Notiz der Rundenuhr', () => {
  async function away(page: Page, s: number) {
    await page.evaluate(([k, sec]) => {
      const w = JSON.parse(localStorage.getItem(k as string)!)
      w.startedAt -= (sec as number) * 1000
      localStorage.setItem(k as string, JSON.stringify(w))
    }, [KEY, s] as const)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('clock-run')).toBeVisible()
  }
  async function start(page: Page, preset: string, fields: Record<string, string>) {
    await openGuest(page)
    await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('clock-setup')).toBeVisible()
    const button = page.getByTestId(`clock-preset-${preset}`)
    if (!(await button.isVisible())) await page.getByTestId('clock-more').click()
    await button.click()
    for (const [k, v] of Object.entries(fields)) await page.getByTestId(`clock-${k}`).fill(v)
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
  }
  async function finish(page: Page) {
    // «Auf Zeit» öffnet den Abschluss nach der letzten Runde von selbst.
    if (!(await page.getByTestId('finish-rpe-7').isVisible())) {
      if (await page.getByTestId('clock-pause').isVisible()) await page.getByTestId('clock-pause').click()
      await page.getByTestId('clock-finish').click()
    }
    await expect(page.getByTestId('finish-rpe-7')).toBeVisible()
    const text = await page.getByTestId('finish-stat-duration').innerText()
    const [m, s] = text.match(/(\d+):(\d\d)/)!.slice(1).map(Number)
    await page.getByTestId('finish-rpe-7').click()
    await page.getByTestId('finish-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    return { shown: 60 * m + s, session: (await athlete(page)).diary[0].sessions.at(-1) }
  }
  /** Bedienung kostet echte Sekunden: der Wert liegt zwischen Soll und Soll + 25 s. */
  const between = (v: number, lo: number, slack = 25) => {
    expect(v).toBeGreaterThanOrEqual(lo)
    expect(v).toBeLessThanOrEqual(lo + slack)
  }

  test('E-23 trainierte Zeit: höchstens die Uhr, übersprungene Phasen zählen nicht', async ({ page }) => {
    test.slow()
    // 10 s Vorlauf + 3 × 120 + 2 × 60 = 490 s; lange liegen geblieben bleibt es bei 490 s = 8 min
    await start(page, 'intervals', { workS: '120', restS: '60', rounds: '3' })
    await away(page, 4000)
    const full = await finish(page)
    expect(full.shown).toBe(490)
    expect(full.session.durationMin).toBe(8)
    // Vorlauf übersprungen, 130 s später (Pause seit 10 s) der Rest der Pause übersprungen, noch 95 s Arbeit:
    // gelaufen 130 + 95 = 225 s, nicht die Uhrstellung 10 + 180 + 95 = 285 s
    await start(page, 'intervals', { workS: '120', restS: '60', rounds: '3' })
    await page.getByTestId('clock-skip').click()
    await away(page, 130)
    await page.getByTestId('clock-skip').click()
    await away(page, 95)
    const part = await finish(page)
    between(part.shown, 225)
    expect(part.session.durationMin).toBe(Math.round(part.shown / 60))
    // sofort beendet: mindestens eine Minute
    await start(page, 'intervals', { workS: '120', restS: '60', rounds: '3' })
    expect((await finish(page)).session.durationMin).toBe(1)
  })

  test('E-23 «auf Zeit»: Notiz trägt die Zeit ohne Vorlauf, nur wenn alles geschafft ist', async ({ page }) => {
    test.slow()
    const noteTime = (n: string) => { const m = n.match(/(\d+):(\d\d)(?!.*\d:\d\d)/); return m ? 60 * Number(m[1]) + Number(m[2]) : null }
    for (const skip of [true, false]) {
      await start(page, 'for_time', { rounds: '1' })
      if (skip) await page.getByTestId('clock-skip').click()
      await away(page, skip ? 200 : 210)
      await page.getByTestId('clock-tap').click()
      await expect(page.getByTestId('finish-rpe-7')).toBeVisible()
      const r = await finish(page)
      between(noteTime(r.session.note)!, 200)
      // Die Dauer enthält den Vorlauf nur, wenn er wirklich lief.
      between(r.shown, skip ? 200 : 210)
      expect(r.shown - noteTime(r.session.note)!).toBeGreaterThanOrEqual(skip ? -1 : 9)
      expect(r.shown - noteTime(r.session.note)!).toBeLessThanOrEqual(skip ? 1 : 11)
    }
    await start(page, 'for_time', { rounds: '2' })
    await away(page, 100)
    await page.getByTestId('clock-tap').click()
    expect((await finish(page)).session.note).not.toMatch(/\d:\d\d/)
  })
})

test.describe('E-24 vergessene Einheit', () => {
  const MIN = 60_000
  const set = (name: string) => ({ part: 0, exerciseId: null, name, set: 1, reps: 5, weightKg: 60, rir: null, rpe: null, durationS: null, distanceM: null })
  const unit = (kind: string, title: string, startMin: number, activeMin: number, sets: unknown[] = [], o: object = {}) => ({ v: 1, kind, title, path: kind === 'plan' ? '/plan/heute' : '/plan/frei', startedAt: -startMin, pausedMs: 0, pausedAt: null, restEnd: null, data: { sets }, lastActiveAt: -activeMin, ...o })
  type U = ReturnType<typeof unit> & { parent?: ReturnType<typeof unit> }

  /** Zeiten in Minuten vor jetzt; `second` legt einen zweiten Athleten an. */
  async function run(page: Page, w: U, second = false) {
    await openGuest(page)
    const ids = await page.evaluate(({ k, key, w, second, MIN }) => {
      const s = JSON.parse(localStorage.getItem(k)!)
      if (second) s.athletes.push({ ...structuredClone(s.athletes[0]), id: '00000000-0000-4000-8000-0000000000f2' })
      localStorage.setItem(k, JSON.stringify(s))
      const now = Date.now()
      const abs = (u: Record<string, unknown>) => ({ ...u, startedAt: now + (u.startedAt as number) * MIN, lastActiveAt: now + (u.lastActiveAt as number) * MIN })
      const out = abs(w as never) as Record<string, unknown>
      if (w.parent) out.parent = abs(w.parent as never)
      if (second) { out.athleteId = s.athletes[0].id; (out.parent as Record<string, unknown>).athleteId = s.athletes[1].id }
      localStorage.setItem(key, JSON.stringify(out))
      return s.athletes.map((a: { id: string }) => a.id)
    }, { k: DATA, key: KEY, w, second, MIN })
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull()
    return page.evaluate(({ k, ids }) => {
      const s = JSON.parse(localStorage.getItem(k)!)
      return ids.map((id: string) => {
        const a = s.athletes.find((x: { id: string }) => x.id === id)
        return { log: a.workouts.map((x: { title: string; durationMin: number }) => [x.title, x.durationMin]), day: a.diary.flatMap((d: { sessions: { durationMin: number; rpe: number | null; rpeNotRecorded?: boolean }[] }) => d.sessions.map((x) => [x.durationMin, x.rpe, x.rpeNotRecorded ?? false])) }
      })
    }, { k: DATA, ids })
  }

  test('E-24 Dauer bis zur letzten Aktivität, Pausen ab, gerundet; ruhende Plan-Einheit wird ein Eintrag', async ({ page }) => {
    test.slow()
    // 47,6 min bis zur letzten Eingabe, davon 5 min Pause: 42,6 → 43 min
    expect(await run(page, unit('free', 'Frei', 300, 252.4, [set('A')], { pausedMs: 5 * MIN }))).toEqual([{ log: [['Frei', 43]], day: [[43, null, true]] }])
    // Lauf aus der Plan-Einheit: Plan begann vor 400 min, letzte Aktivität im Lauf vor 330 min → 70 min, ein Eintrag
    expect(await run(page, { ...unit('run', 'Lauf', 350, 330), parent: unit('plan', 'Plan', 400, 390, [set('B')]) })).toEqual([{ log: [['Plan', 70]], day: [[70, null, true]] }])
    // Grenzen: ohne Satz unter einer Minute nichts; mit Satz mindestens 1; höchstens 600 min
    expect(await run(page, unit('free', 'Leer', 300, 299.1))).toEqual([{ log: [], day: [] }])
    expect(await run(page, unit('free', 'Kurz', 300, 299.9, [set('C')]))).toEqual([{ log: [['Kurz', 1]], day: [[1, null, true]] }])
    expect(await run(page, unit('free', 'Lang', 1000, 200, [set('D')]))).toEqual([{ log: [['Lang', 600]], day: [[600, null, true]] }])
  })

  test('E-24 Trainer: zwei Einheiten zweier Athleten werden getrennt gesichert', async ({ page }) => {
    const got = await run(page, { ...unit('free', 'Lauf Athlet 1', 350, 330, [set('E')]), parent: unit('plan', 'Plan Athlet 2', 400, 375, [set('F')]) }, true)
    expect(got).toEqual([{ log: [['Lauf Athlet 1', 20]], day: [[20, null, true]] }, { log: [['Plan Athlet 2', 25]], day: [[25, null, true]] }])
  })
})
