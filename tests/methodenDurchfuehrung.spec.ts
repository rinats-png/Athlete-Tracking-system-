import { expect, test, type Page } from '@playwright/test'
import { openGuest, EXPERIMENTAL_ON, querBlickDannHochkant, uhrBestaetigen, erwachsen } from './helpers'

/**
 * Uhr- und Satzformate aus dem Paket Trainingsmethoden, je Methode einmal von
 * der Auswahl bis zum gespeicherten Eintrag (docs/training/METHODENSTAND.md).
 * Die Rechnung dahinter prüfen uhrFormate und satzformen. Belegt ist hier nur,
 * dass man die Methode durchführen und festhalten kann, nicht ihre Wirkung.
 */
const athlete = (page: Page) => page.evaluate(() => {
  const raw = Object.values(localStorage).map((v) => { try { return JSON.parse(v) } catch { return null } }).find((v) => Array.isArray(v?.athletes))
  return raw?.athletes.find((a: { id: string }) => a.id === raw.activeAthleteId)
})

/** Nummer und Name, Format der Uhr, Kampfsport: Seite und Aktionen mitführen. */
const CLOCKS: [string, string, boolean?][] = [
  ['Nr. 17 10 × 60 s mit 60 s locker', 'steady_60_60'],
  ['Nr. 18 10 × 1 min so viel wie möglich', 'max_60_60'],
  ['Nr. 19 Sprintintervalle am Ergometer', 'sit_30_240'],
  ['Nr. 20 wiederholte Kurzsprints', 'sprints_30m'],
  ['Nr. 21 4 × 4 Minuten', 'four_by_four'],
  ['Nr. 22 30/15 in Blöcken', 'blocks_30_15'],
  ['Nr. 25 EMOM', 'emom'],
  ['Nr. 26 AMRAP', 'amrap'],
  ['Nr. 27 auf Zeit', 'for_time'],
  ['Nr. 28 Leiter', 'ladder'],
  ['Nr. 57 Boxen, kurze Serien', 'box_bursts', true],
  ['Nr. 58 Boxen, Beinarbeit und Führhand', 'boxing_olympic', true],
  ['Nr. 59 und 60 Judo', 'judo', true],
  ['Nr. 61 und 62 Ringen', 'wrestling', true],
  ['Nr. 63 Taekwondo, Trittserien', 'kick_bursts', true],
  ['Nr. 65 und 66 BJJ', 'bjj', true],
  ['Nr. 67 MMA', 'mma', true],
  ['Nr. 68 Muay Thai', 'muay_thai', true],
  ['Nr. 69 Kickboxen', 'kickboxing', true],
  ['Nr. 70 Karate', 'karate', true],
]
/** Vorlagen 17, 20 und 63: nur in der Vorschau wählbar (Betreiberentscheidung 07). */
const HIDDEN = ['steady_60_60', 'sprints_30m', 'kick_bursts']
for (const [name, preset, fight] of CLOCKS) {
  test(`${name}: gestartet, beendet, im Tagebuch`, async ({ page }) => {
    test.skip(!EXPERIMENTAL_ON && HIDDEN.includes(preset), 'Vorlage nur im Vorschaubau, siehe regel11Schalter')
    await openGuest(page)
    await erwachsen(page)
    await page.goto('/plan/uhr')
    const button = page.getByTestId(`clock-preset-${preset}`)
    if (!(await button.isVisible())) await page.getByTestId('clock-more').click()
    await button.click()
    if (preset === 'ladder') await page.getByTestId('clock-sides-total').click()
    if (fight) {
      await page.getByTestId('clock-fight').click()
      await page.getByTestId('clock-side-alternate').click()
      await page.getByTestId('clock-count-actions').check()
    }
    await uhrBestaetigen(page)
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-skip').click() // Vorlauf
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'work')
    if (fight) for (let i = 0; i < 2; i++) await page.getByTestId('clock-action').click()
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    const rounds = page.getByTestId('finish-rounds')
    if (await rounds.isVisible()) await rounds.fill('2')
    else await page.getByTestId('finish-extraReps').fill('2')
    await page.getByTestId('finish-rpe-7').click()
    await page.getByTestId('finish-save').click()
    await expect(page).toHaveURL(/fertig/)
    const sessions = (await athlete(page)).diary.flatMap((e: { sessions: unknown[] }) => e.sessions)
    expect(sessions).toHaveLength(1)
    expect(sessions[0]).toMatchObject({ kind: 'endurance', rpe: 7 })
    expect([sessions[0].rounds, sessions[0].reps]).toContain(2)
    if (fight) expect(sessions[0].note).toContain('Aktionen: 2')
  })
}

async function build(page: Page, ids: [string, string][], pair = false) {
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  for (const [query, id] of ids) {
    await page.getByTestId('free-search').fill(query)
    await page.getByTestId(`free-add-${id}`).click()
  }
  if (pair) await page.getByTestId('free-pair-1').check()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
}
async function save(page: Page) {
  await page.getByTestId('free-minutes').fill('30')
  await page.getByTestId('free-rpe-8').click()
  await page.getByTestId('free-save').click()
  await expect(page).toHaveURL(/fertig/)
  const a = await athlete(page)
  return a.workouts.flatMap((w: { exercises: unknown[] }) => w.exercises) as { sets: { weightKg: number | null; reps: number }[] }[]
}

/** Je Satz: Last und Wiederholungen, wie sie danach im Trainingslog stehen. */
const SETS: [string, string, number[][]][] = [
  ['Nr. 1 10 × 10', 'gvt_10x10', Array(10).fill([40, 5])],
  ['Nr. 3 Cluster', 'cluster', Array(9).fill([40, 5])],
  ['Nr. 4 Reduktionssätze', 'drop_sets', [[100, 5], [80, 5], [60, 5]]],
  ['Nr. 5 Rest-Pause', 'rest_pause', Array(3).fill([40, 5])],
  ['Nr. 6 Pyramide', 'pyramid', Array(3).fill([40, 5])],
  ['Nr. 6 umgekehrte Pyramide', 'reverse_pyramid', Array(3).fill([40, 5])],
]
for (const [name, format, logged] of SETS) {
  test(`${name}: alle Sätze gemacht und im Trainingslog`, async ({ page }) => {
    await build(page, [['goblet', 'EX_KB_082_GOBLET_SQUAT']])
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId(`setfmt-0-${format}`).click()
    await expect(page.locator('[data-testid^="setlog-tick-0-"]')).toHaveCount(logged.length)
    await page.getByTestId('setlog-0-0-weightKg').fill(String(logged[0][0]))
    for (const i of logged.keys()) {
      // Ohne den Schalter für Empfehlungen schlägt die App keine leichtere Last vor: der Athlet trägt sie ein.
      if (!EXPERIMENTAL_ON && format === 'drop_sets' && i > 0) await page.getByTestId(`setlog-0-${i}-weightKg`).fill(String(logged[i][0]))
      await page.getByTestId(`setlog-0-${i}-reps`).fill('5')
      await page.getByTestId(`setlog-tick-0-${i}`).click()
    }
    const [exercise] = await save(page)
    expect(exercise.sets.map((s) => [s.weightKg, s.reps])).toEqual(logged)
  })
}

for (const [name, ids] of [
  ['Nr. 7 Wechselpaar', [['liegestütz', 'EX_BW_034_LIEGESTUTZ'], ['goblet', 'EX_KB_082_GOBLET_SQUAT']]],
  ['Nr. 11 Kontrast', [['kniebeuge (back', 'EX_STR_BAR_001_KNIEBEUGE'], ['countermovement', 'EX_PLYO_054_COUNTERMOVEMENT_JUMP']]],
] as [string, [string, string][]][]) {
  test(`${name}: zwei Übungen im Wechsel, beide im Trainingslog`, async ({ page }) => {
    await build(page, ids, true)
    await expect(page.getByTestId('setlog-superset-1')).toBeVisible()
    for (const n of [0, 1]) for (const i of [0, 1]) {
      await page.getByTestId(`setlog-${i}-${n}-reps`).fill('5')
      await page.getByTestId(`setlog-tick-${i}-${n}`).click()
    }
    expect((await save(page)).map((x) => x.sets.map((s) => s.reps))).toEqual([[5, 5], [5, 5]])
  })
}
