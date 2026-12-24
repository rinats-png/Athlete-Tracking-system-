import { expect, test, type Page } from '@playwright/test'
import { clockAt, clockCues, clockPhases, CLOCK_PRESETS, legTimes, normalizeClock, plannedRestS, plannedWorkS, tapProgress, type ClockSpec } from '../src/domain/workoutClock'
import { clockPrefill, clockRoundsDone } from '../src/domain/clockResult'
import { totalReps } from '../src/domain/workoutResult'
import { clockFormat, CLOCK_FORMATS } from '../src/data/clockFormats'
import { countAction, EMPTY_FIGHT, fightNote, parseFight, sideInRound } from '../src/domain/fightLog'
import { openDemo, openGuest, EXPERIMENTAL_ON, querBlickDannHochkant, uhrBestaetigen } from './helpers'

/**
 * Trainingsformate der Rundenuhr: K-034 bis K-036, K-038 bis K-040 des
 * Forschungspakets, dazu «Weiter» in der Arbeit. Grundsatz: die Uhr kennt die
 * Zeit, nicht die Arbeit. Was niemand bestätigt hat, wird nicht erfunden.
 */
const spec = (id: string): ClockSpec => {
  const f = CLOCK_FORMATS.find((x) => x.id === id)
  if (!f) throw new Error(`Format fehlt: ${id}`)
  return normalizeClock({ ...f.spec, prepS: 0 })
}

test.describe('Fachlogik', () => {
  test('K-034: 10 × 60/60 = 600 s Arbeit + 540 s Pause; Auslaufen ist eine eigene Phase', () => {
    const s = spec('steady_60_60')
    expect(plannedWorkS(s)).toBe(600)
    expect(plannedRestS(s)).toBe(540)
    expect(clockAt(s, 0).totalS).toBe(1140)
    const withEnd = normalizeClock({ ...s, cooldownS: 60 })
    expect(clockAt(withEnd, 0).totalS).toBe(1200)
    expect(plannedWorkS(withEnd)).toBe(600)
    expect(plannedRestS(withEnd)).toBe(540)
    const last = clockPhases(withEnd).at(-1)
    expect(last).toMatchObject({ kind: 'cooldown', durationS: 60, startS: 1140 })
    // Im Auslaufen sind alle zehn Runden geschafft, die Uhr läuft noch.
    const at = clockAt(withEnd, 1150)
    expect(at.done).toBe(false)
    expect(clockRoundsDone(withEnd, at, 0)).toBe(10)
  })

  test('K-035: kontrolliert und so viel wie möglich sind zwei Formate, gleiche Zeiten, andere Kennung und Quelle', () => {
    const steady = CLOCK_FORMATS.find((f) => f.id === 'steady_60_60')!
    const max = CLOCK_FORMATS.find((f) => f.id === 'max_60_60')!
    expect(max.spec).toMatchObject({ workS: steady.spec.workS, restS: steady.spec.restS, rounds: steady.spec.rounds })
    expect(steady.sources.length).toBeGreaterThan(0)
    // Das maximale Format ist nicht belegt: keine Quelle, und sie wird auch nicht geborgt.
    expect(max.sources).toEqual([])
    expect(max.evidence).toBe('NONE')
    for (const f of CLOCK_FORMATS) expect(f.status).toBe('unreviewed')
  })

  test('K-036: Rückkehr aus dem Hintergrund — Phase aus der Zeit, ein Signal, keine Wiederholungen', () => {
    const s = spec('steady_60_60')
    const before = clockAt(s, 70) // Pause nach Runde 1
    const after = clockAt(s, 265) // Arbeit in Runde 3
    expect(after).toMatchObject({ round: 3, remainingS: 35 })
    expect(after.phase?.kind).toBe('work')
    expect(clockCues(before, after)).toEqual([{ kind: 'phase', phase: 'work', round: 3 }])
    expect(clockCues(after, clockAt(s, 265.4))).toEqual([])
    const fill = clockPrefill(s, after, {})
    expect(fill.rounds).toBe(2)
    expect(fill.repsPerRound).toBeNull()
    expect(fill.extraReps).toBeNull()
  })

  test('«Weiter» in der Arbeit beendet die Runde vorzeitig: sie zählt nicht als geschafft', () => {
    const s = spec('steady_60_60')
    expect(clockRoundsDone(s, clockAt(s, 190), 0)).toBe(2)
    expect(clockRoundsDone(s, clockAt(s, 190), 0, { skipped: [2] })).toBe(1)
  })

  test('K-038: EMOM — ohne Haken bleibt die Minute kenntlich, die Arbeit davor bleibt', () => {
    const s = normalizeClock({ ...CLOCK_PRESETS.emom, rounds: 8, prepS: 0 })
    // Minuten 1, 2 und 4 abgehakt, Minute 3 überzogen, Abbruch in Minute 5.
    const fill = clockPrefill(s, clockAt(s, 250), { confirmed: { 1: 40, 2: 44, 4: 51 } })
    expect(fill.rounds).toBe(3)
    expect(fill.open).toEqual([3])
    // Wer nie abhakt, bekommt keine «verpassten» Minuten vorgeworfen.
    const none = clockPrefill(s, clockAt(s, 250), {})
    expect(none.rounds).toBe(4)
    expect(none.open).toEqual([])
  })

  test('K-039: AMRAP 5 + 7 + 8 — drei Runden und sechs weitere = 66', () => {
    const s = normalizeClock({ ...CLOCK_PRESETS.amrap, steps: [5, 7, 8] })
    // Drei volle Runden zu drei Stationen und die erste Station der vierten.
    const p = tapProgress(s, 10)
    expect(p).toMatchObject({ rounds: 3, station: 1, stepReps: 7, reps: 65, finished: false })
    const fill = clockPrefill(s, clockAt(s, 500), { taps: 10 })
    expect(fill).toMatchObject({ rounds: 3, repsPerRound: 20, extraReps: 5 })
    // Eine Wiederholung der zweiten Station trägt die Person nach.
    expect(totalReps({ rounds: 3, repsPerRound: 20, extraReps: fill.extraReps! + 1, distanceM: null })).toBe(66)
  })

  test('K-040: Leiter 2-4-6-8-6-4-2 — 32 zusammen oder 32 je Seite, ohne Angabe kein Start', () => {
    const ladder = CLOCK_FORMATS.find((f) => f.id === 'ladder')!
    expect(ladder.spec.steps).toEqual([2, 4, 6, 8, 6, 4, 2])
    expect(ladder.spec.sides).toBeUndefined()
    const both = normalizeClock({ ...ladder.spec, sides: 'total' })
    const each = normalizeClock({ ...ladder.spec, sides: 'each' })
    expect(tapProgress(both, 7)).toMatchObject({ reps: 32, finished: true })
    expect(tapProgress(each, 7)).toMatchObject({ reps: 64, repsPerSide: 32, finished: true })
    // Abbruch nach drei Stufen: die drei Stufen bleiben.
    expect(clockPrefill(both, clockAt(both, 100), { taps: 3 })).toMatchObject({ rounds: 3, extraReps: 12 })
  })

  test('30/15 in Blöcken, Sprintintervalle, 4 × 4 und Sprints mit offenem Ende', () => {
    // Vorgabe ohne Blöcke; wer Blöcke will, stellt sie ein.
    expect(spec('blocks_30_15').blocks ?? 1).toBe(1)
    const b = normalizeClock({ ...CLOCK_FORMATS.find((f) => f.id === 'blocks_30_15')!.spec, prepS: 0, rounds: 13, blocks: 3, blockRestS: 180 })
    expect(plannedWorkS(b)).toBe(3 * 13 * 30)
    expect(plannedRestS(b)).toBe(3 * 12 * 15 + 2 * 180)
    expect(clockPhases(b).filter((p) => p.kind === 'rest' && p.durationS === 180)).toHaveLength(2)
    expect(clockAt(b, 13 * 30 + 12 * 15 + 180 + 1)).toMatchObject({ round: 14 })
    expect(clockAt(spec('sit_30_240'), 0).totalS).toBe(840)
    expect(clockAt(spec('four_by_four'), 0).totalS).toBe(1500)
    const run = spec('sprints_30m')
    // Nur bestätigte Sprints zählen, auch wenn die Uhr durchläuft.
    expect(clockPrefill(run, clockAt(run, 1e5), { confirmed: { 1: 4.6, 2: 4.7 } })).toMatchObject({ rounds: 2, distanceM: 60 })
    expect(clockPrefill(run, clockAt(run, 1e5), {})).toMatchObject({ rounds: 0, distanceM: null })
  })

  test('Kampfsport: Seite im Wechsel, Aktionen je Runde, Notiz; neun Sportarten haben eine Uhr', () => {
    expect([1, 2, 3].map((r) => sideInRound('alternate', r))).toEqual(['left', 'right', 'left'])
    let a = countAction([], 1, 1)
    a = countAction(a, 3, 1)
    a = countAction(a, 3, 1)
    expect(a).toEqual([1, 0, 2])
    expect(countAction(a, 2, -1)).toEqual([1, 0, 2])
    expect(parseFight({ side: 'oben', opponent: 'dummy', massKg: 40.04, count: true })).toEqual({ side: null, opponent: 'dummy', massKg: 40, count: true })
    expect(parseFight({ opponent: 'partner', massKg: 9999 }).massKg).toBeNull()
    const words = { side: (x: string) => x, opponent: (o: string, kg: number | null) => `${o} ${kg}`, actions: (n: number, per: string) => `${n} (${per})` }
    expect(fightNote({ side: 'left', opponent: 'dummy', massKg: 40, count: true }, a, words)).toBe('left · dummy 40 · 3 (1/0/2)')
    expect(fightNote(EMPTY_FIGHT, [], words)).toBe('')
    for (const id of ['boxing_olympic', 'kickboxing']) expect(CLOCK_FORMATS.find((f) => f.id === id)?.basis, id).toBe('rules')
    // Verband untersagt das Auslesen oder ist nicht prüfbar: neutrale Vorgabe, keine Fundstelle in der App.
    for (const id of ['judo', 'wrestling', 'bjj', 'muay_thai', 'taekwondo', 'karate']) expect(CLOCK_FORMATS.find((f) => f.id === id), id).toMatchObject({ basis: 'own', sources: [], spec: { rounds: 3, workS: 180, restS: 60 } })
    expect(CLOCK_PRESETS.mma).toMatchObject({ rounds: 3, workS: 300 })
  })

  test('Alte Zwischenstände und Grenzen: unbekannte Felder fallen weg, nichts stürzt ab', () => {
    expect(normalizeClock({ ...CLOCK_PRESETS.boxing, blocks: 1, cooldownS: 0 })).toEqual(CLOCK_PRESETS.boxing)
    expect(normalizeClock({ ...CLOCK_PRESETS.boxing, steps: 'x' as unknown as number[] }).steps).toBeUndefined()
    expect(normalizeClock({ ...CLOCK_PRESETS.intervals, workS: 3 }).workS).toBe(3)
    expect(normalizeClock({ ...CLOCK_PRESETS.amrap, steps: [5, -3, 9999, Number.NaN] }).steps).toEqual([5, 1, 999])
  })
})

async function active(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? 'null'))
}
/** Die Einheit so weit vorstellen, als wären `s` Sekunden vergangen (Bildschirm gesperrt). */
async function away(page: Page, s: number) {
  await page.evaluate((sec) => {
    const k = 'kydon.workout.active.v1'
    const w = JSON.parse(localStorage.getItem(k)!)
    w.startedAt -= sec * 1000
    localStorage.setItem(k, JSON.stringify(w))
  }, s)
  await page.reload({ waitUntil: 'domcontentloaded' })
}

test.describe('Oberfläche', () => {
  test.beforeEach(async ({ page }) => {
    await openDemo(page)
    await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  })

  test('Weitere Formate: 10 × 60/60 mit Auslaufen, Rückkehr nach Sperre fragt nach den Runden', async ({ page }) => {
    // Vorlage 17 gibt es nur in der Vorschau; sonst dieselben Zahlen von Hand im freien Zeitgeber.
    if (EXPERIMENTAL_ON) {
      await page.getByTestId('clock-more').click()
      await page.getByTestId('clock-preset-steady_60_60').click()
    } else {
      await page.getByTestId('clock-preset-intervals').click()
      for (const k of ['workS', 'restS']) await page.getByTestId(`clock-${k}`).fill('60')
    }
    await expect(page.getByTestId('clock-total')).toContainText('19:10')
    await page.getByTestId('clock-cooldownS').fill('60')
    await expect(page.getByTestId('clock-total')).toContainText('20:10')
    await uhrBestaetigen(page)
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await away(page, 275)
    await expect(page.getByTestId('clock-phase')).toContainText('3')
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await expect(page.getByTestId('finish-rounds')).toHaveValue('2')
    await expect(page.getByTestId('finish-hint')).toBeVisible()
  })

  test('Auf Zeit: abgebrochen steht keine Zeit in der Notiz, geschafft schon; 30/15 zeigt die Blöcke', async ({ page }) => {
    const notes = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => (localStorage.getItem(k) ?? '').includes('"athletes"'))!)!)).match(/frei:[^"]*/g) ?? [])
    await page.getByTestId('clock-more').click()
    await page.getByTestId('clock-preset-blocks_30_15').click()
    await expect(page.getByTestId('clock-blocks')).toHaveValue('1')
    for (const done of [1, 3]) {
      await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
      await page.getByTestId('clock-more').click()
      await page.getByTestId('clock-preset-for_time').click()
      await page.getByTestId('clock-start').click()
      await expect(page.getByTestId('clock-run')).toBeVisible()
      await querBlickDannHochkant(page, ['clock-pause'])
      await away(page, 40)
      for (let i = 0; i < done; i++) await page.getByTestId('clock-tap').click()
      if (done < 3) { await page.getByTestId('clock-pause').click(); await page.getByTestId('clock-finish').click() }
      await page.getByTestId('finish-rpe-6').click()
      await page.getByTestId('finish-save').click()
      await expect(page).toHaveURL(/fertig/)
      expect((await notes()).filter((n) => /\d+:\d{2}/.test(n)).length).toBe(done < 3 ? 0 : 1)
    }
  })

  test('Vorzeitig weiter: Runde nicht gezählt, Dauer nicht aufgebläht', async ({ page }) => {
    await page.getByTestId('clock-preset-boxing').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-skip').click() // Vorlauf
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'work')
    await page.getByTestId('clock-skip').click() // Runde 1 nach Sekunden beendet
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'rest')
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await expect(page.getByTestId('finish-rounds')).toHaveValue('0')
    await expect(page.getByTestId('finish-stat-duration')).toContainText(/^\D*0:[0-3]\d$/)
  })

  test('Leiter: erst die Seitenangabe, dann der Start; Stufen lassen sich zurücknehmen', async ({ page }) => {
    await page.getByTestId('clock-more').click()
    await page.getByTestId('clock-preset-ladder').click()
    await expect(page.getByTestId('clock-start')).toBeDisabled()
    await page.getByTestId('clock-sides-each').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-skip').click()
    for (let i = 0; i < 3; i++) await page.getByTestId('clock-tap').click()
    await expect(page.getByTestId('clock-now')).toContainText('8')
    await page.getByTestId('clock-untap').click()
    await expect(page.getByTestId('clock-now')).toContainText('6')
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await expect(page.getByTestId('finish-extraReps')).toHaveValue('12') // (2 + 4) je Seite
    await page.getByTestId('finish-rpe-6').click()
    await page.getByTestId('finish-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
  })

  test('EMOM: Haken je Minute, offene Minute steht im Abschluss', async ({ page }) => {
    await page.getByTestId('clock-preset-emom').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-skip').click()
    await page.getByTestId('clock-confirm').click()
    await expect(page.getByTestId('clock-confirm')).toBeDisabled()
    await away(page, 125) // Minute 2 ohne Haken vorbei, jetzt Minute 3
    await page.getByTestId('clock-confirm').click()
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await expect(page.getByTestId('finish-rounds')).toHaveValue('2')
    await expect(page.getByTestId('finish-hint')).toContainText('2')
    expect((await active(page)).data.confirmed).toHaveProperty('1')
  })

  test('Ringen: Puppe 40 kg, Seite im Wechsel, Aktionen je Runde stehen in der Notiz', async ({ page }) => {
    await page.getByTestId('clock-more').click()
    await page.getByTestId('clock-preset-wrestling').click()
    await page.getByTestId('clock-fight').click()
    await page.getByTestId('clock-side-alternate').click()
    await page.getByTestId('clock-opponent-dummy').click()
    await page.getByTestId('clock-mass').fill('40')
    await page.getByTestId('clock-count-actions').check()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-skip').click()
    await expect(page.getByTestId('clock-side')).toContainText('links')
    for (let i = 0; i < 3; i++) await page.getByTestId('clock-action').click()
    await page.getByTestId('clock-action-minus').click()
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-rpe-7').click()
    await page.getByTestId('finish-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    const notes = await page.evaluate(() => Object.values(localStorage).join('\n').match(/frei:Ringen[^"]*/)?.[0])
    expect(notes).toContain('Puppe 40 kg')
    expect(notes).toContain('Aktionen: 2')
  })

  test('320 px: Formate und laufende Leiter ohne Querlauf', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    await page.getByTestId('clock-more').click()
    expect(await fits()).toBe(true)
    await page.getByTestId('clock-preset-ladder').click()
    await page.getByTestId('clock-sides-total').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-skip').click()
    await page.getByTestId('clock-tap').click()
    expect(await fits()).toBe(true)
    await expect(page.getByTestId('clock-tap')).toBeInViewport()
    await expect(page.getByTestId('clock-finish-hold')).toBeInViewport()
    await page.screenshot({ path: test.info().outputPath('leiter-320.png') })
  })
})

test.describe('Nr. 29 Lauf und Station im Wechsel', () => {
  test('Abschnittszeiten, Runden und Strecke aus den Tipps', () => {
    const spec = clockFormat('run_station')!.spec
    // Vorlauf 10 s: Lauf 120 s, Station 60 s, Lauf 130 s.
    expect(legTimes([130, 190, 320], 10)).toEqual({ run: [120, 130], station: [60] })
    expect(legTimes([], 10)).toEqual({ run: [], station: [] })
    expect(tapProgress(spec, 3)).toMatchObject({ rounds: 1, station: 1, finished: false, reps: null })
    expect(tapProgress(spec, 6).finished).toBe(true)
    // Zwei Läufe sind fertig, erst eine Runde.
    expect(clockPrefill(spec, null, { taps: 3 })).toMatchObject({ rounds: 1, distanceM: 800, repsPerRound: null })
    // Nur «auf Zeit» kennt den Wechsel.
    expect(normalizeClock({ ...spec, kind: 'amrap' })).not.toHaveProperty('legs')
  })

  test('Bildschirm: Lauf und Station antippen, Zeiten getrennt im Tagebuch', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/uhr')
    await page.getByTestId('clock-more').click()
    await page.getByTestId('clock-preset-run_station').click()
    await expect(page.getByTestId('clock-steps')).toHaveCount(0)
    await page.getByTestId('clock-rounds').fill('1')
    // Zu weit wird nicht still gekürzt.
    await page.getByTestId('clock-metres').fill('20000')
    await expect(page.getByTestId('clock-start')).toBeDisabled()
    await page.getByTestId('clock-metres').fill('500')
    await page.getByTestId('clock-start').click()
    await page.getByTestId('clock-skip').click()
    const tap = page.getByTestId('clock-tap').or(page.getByTestId('clock-amrap-round'))
    await expect(tap).toHaveText('Lauf fertig')
    await tap.click()
    await expect(tap).toHaveText('Station fertig')
    // Zurückgenommen gehört auch die Zeit nicht mehr dazu.
    await page.getByTestId('clock-untap').click()
    await expect(tap).toHaveText('Lauf fertig')
    await tap.click()
    await tap.click()
    await expect(page.getByTestId('finish-rounds')).toHaveValue('1')
    await expect(page.getByTestId('finish-distanceM')).toHaveValue('0,5')
    await page.getByTestId('finish-note').fill('Rudern')
    await page.getByTestId('finish-rpe-7').click()
    await page.getByTestId('finish-save').click()
    await expect(page).toHaveURL(/fertig/)
    const s = await page.evaluate(() => {
      const raw = Object.values(localStorage).map((v) => { try { return JSON.parse(v) } catch { return null } }).find((v) => Array.isArray(v?.athletes))
      return raw.athletes.find((a: { id: string }) => a.id === raw.activeAthleteId).diary.flatMap((e: { sessions: unknown[] }) => e.sessions)
    })
    expect(s).toHaveLength(1)
    expect(s[0].note).toMatch(/Lauf 0:0\d · Station 0:0\d · Zeit 0:0\d · Rudern/)
    expect(s[0].distanceM).toBe(500)
  })
})
