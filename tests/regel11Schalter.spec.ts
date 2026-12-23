import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { CLOCK_FORMATS, CLOCK_TIMERS, NAMED_PRESETS } from '../src/data/clockFormats'
import { SET_FORMATS } from '../src/data/setFormats'
import { textKey } from '../src/domain/libraryI18n'
import { statusVisible } from '../src/domain/planMode'
import { openGuest, EXPERIMENTAL_ON } from './helpers'

/**
 * Regel 11 bei Werkzeugen (Betreiberentscheidung 07): hinter dem Vorschauschalter
 * stehen nur die Vorlagen 17, 20 und 63. Alle anderen Uhrformate und alle
 * Satzformen sind in jedem Bau wählbar und tragen Einordnung, Quellen und
 * Prüfstatus. Läuft in allen drei Bauarten:
 * `VITE_TRAINING_PLAN=off|on|preview scripts/cloud/bau.sh <ausgabe>`.
 */
const KEY = 'kydon.workout.active.v1'

const sessions = (page: Page) => page.evaluate(() => {
  const raw = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
  return raw.athletes.find((a: { id: string }) => a.id === raw.activeAthleteId).diary.flatMap((e: { sessions: unknown[] }) => e.sessions) as { note: string }[]
})

test('Schalter: Ungeprüftes nur in der Vorschau, Geprüftes auch im Betrieb', () => {
  expect([statusVisible('unreviewed', 'off'), statusVisible('unreviewed', 'live'), statusVisible('unreviewed', 'preview')]).toEqual([false, false, true])
  expect([statusVisible('reviewed', 'off'), statusVisible('reviewed', 'live')]).toEqual([false, true])
  // Kein Format trägt eine Freigabe, die niemand erteilt hat.
  expect([...CLOCK_FORMATS, ...NAMED_PRESETS, ...SET_FORMATS].every((f) => f.status === 'unreviewed')).toBe(true)
})

/** Genau diese Formate sind wählbar; die experimentelle nur in der Vorschau. */
const HIDDEN = ['kick_bursts']
const SELECTABLE = [
  'boxing', 'mma', 'grappling', 'tabata', 'max_60_60', 'four_by_four', 'sit_30_240', 'blocks_30_15', 'for_time', 'run_station', 'ladder',
  'boxing_olympic', 'wrestling', 'judo', 'bjj', 'taekwondo', 'karate', 'muay_thai', 'kickboxing', 'box_bursts', 'steady_60_60', 'sprints_30m', ...(EXPERIMENTAL_ON ? HIDDEN : []),
]

test('Uhr: je Bau genau diese Formate, jedes mit Prüfstatus und Herkunft', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uhr')
  const ids = () => page.locator('[data-testid^="clock-preset-"]').evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.testid!.replace('clock-preset-', '')))
  await expect(page.getByTestId('clock-preset-rounds')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('clock-timer-about')).toContainText('keine Trainingsvorgabe')
  await page.getByTestId('clock-more').click()
  expect((await ids()).sort()).toEqual([...Object.keys(CLOCK_TIMERS), ...SELECTABLE].sort())
  expect([...NAMED_PRESETS, ...CLOCK_FORMATS].map((f) => f.id).sort()).toEqual([...new Set([...SELECTABLE, ...HIDDEN])].sort())
  for (const id of SELECTABLE) {
    await page.getByTestId(`clock-preset-${id}`).click()
    await page.getByTestId('clock-class-toggle').click()
    const about = page.getByTestId('clock-class')
    await expect(about, id).toContainText('Fachlich noch nicht freigegeben')
    await expect(about, id).toContainText(/Herkunft der Zahlen/)
    await expect(page.locator('#main'), id).not.toContainText('Übliches Praxisformat')
  }
  // Zeiten, die in Studien vorkommen, heissen nicht mehr «nicht aus einer Studie».
  for (const id of ['sit_30_240', 'four_by_four', 'blocks_30_15']) {
    await page.getByTestId(`clock-preset-${id}`).click()
    await expect(page.getByTestId('clock-format-about'), id).toContainText('kommen in Studien vor')
    await expect(page.getByTestId('clock-format-about'), id).not.toContainText('nicht aus einer Studie')
  }
  await page.getByTestId('clock-preset-tabata').click()
  await expect(page.getByTestId('clock-format-about')).toContainText('1996')
  await expect(page.getByTestId('clock-format-about')).not.toContainText('nicht aus einer Studie')
  await page.getByTestId('clock-preset-kickboxing').click()
  await expect(page.getByTestId('clock-format-about')).toContainText('Auf der Matte')
  await page.getByTestId('clock-preset-boxing_olympic').click()
  await expect(page.getByTestId('clock-format-about')).toContainText('U17 boxt 2 Minuten')
})

test('Uhr: ein neutraler Zeitgeber läuft bis ins Tagebuch', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-rounds').fill('1')
  await page.getByTestId('clock-start').click()
  await page.getByTestId('clock-skip').click()
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rounds').fill('1')
  await page.getByTestId('finish-rpe-6').click()
  await page.getByTestId('finish-save').click()
  await expect(page).toHaveURL(/fertig/)
  expect((await sessions(page))[0].note).toContain('Runden')
})

test('Uhr: ein schon laufendes benanntes Format läuft in jedem Bau weiter', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await page.evaluate((k) => {
    const w = JSON.parse(localStorage.getItem(k)!)
    Object.assign(w, { title: 'Tabata' })
    Object.assign(w.data, { preset: 'tabata', spec: { kind: 'tabata', workS: 20, restS: 10, rounds: 8, warnS: 3, prepS: 10 } })
    localStorage.setItem(k, JSON.stringify(w))
  }, KEY)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('clock-run')).toContainText('Tabata')
  await expect(page.getByTestId('clock-chip-round')).toContainText('/8')
})

test('Freies Training: alle Satzformen in jedem Bau; eine gespeicherte bleibt lesbar und aufhebbar', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await expect(page.getByTestId('setlog-tick-0-0')).toBeVisible()
  await page.getByTestId('setfmt-open-0').click()
  for (const f of SET_FORMATS) await expect(page.getByTestId(`setfmt-0-${f.id}`)).toBeVisible()
  // Zwischenstand: offene Sätze tragen eine Satzform.
  await page.getByTestId('setlog-0-0-reps').fill('8')
  await page.waitForFunction((k) => !!JSON.parse(localStorage.getItem(k) ?? '{}').data?.logger?.rows, KEY)
  await page.evaluate((k) => {
    const w = JSON.parse(localStorage.getItem(k)!)
    for (const r of Object.values(w.data.logger.rows as Record<string, Record<string, unknown>[]>)[0]) Object.assign(r, { fmt: 'cluster', goal: 2, restS: 20 })
    localStorage.setItem(k, JSON.stringify(w))
  }, KEY)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('setfmt-open-0')).toContainText('Cluster')
  await expect(page.getByTestId('setfmt-about-0')).toBeVisible()
  await expect(page.getByTestId('setfmt-class-0-toggle')).toHaveText('Wissenschaftlich untersucht')
  await page.getByTestId('setfmt-open-0').click()
  await page.getByTestId('setfmt-0-none').click()
  await expect(page.getByTestId('setfmt-about-0')).toHaveCount(0)
  await expect(page.getByTestId('setlog-0-0-reps')).toHaveValue('8')
})

test('Übungstexte: berichtigte Aussagen, Zahlen als eigene Vorgabe gekennzeichnet', async ({ page }) => {
  const read = (c: string) => readFileSync(new URL(`../src/data/library/exerciseTexts/${c}.json`, import.meta.url), 'utf8')
  // Keine Verletzungszahlen an der Übung, auch nicht mit Studie (docs/sprint/KEINE-MEDIZIN.md).
  expect(read('BW')).not.toMatch(/51 %|Risiko in Metaanalysen/)
  expect(read('MOB')).not.toMatch(/30 s bringen wenig|2–3 Wochen tägliche|günstigste/)
  const core = JSON.parse(read('CORE')) as Record<string, { transfer: string }>
  for (const id of ['EX_CORE_109_PALLOF_PRESS', 'EX_CORE_110_DEAD_BUG', 'EX_CORE_111_BIRD_DOG', 'EX_CORE_115_SUITCASE_CARRY']) expect(core[id].transfer, id).not.toMatch(/sicherste|einzige Übung/)
  await openGuest(page)
  await page.goto('/plan/uebungen/EX_CORE_109_PALLOF_PRESS')
  await expect(page.getByTestId('ex-dose-note')).toContainText('keine belegte Dosis')
  await page.goto('/plan/uebungen/EX_CORE_107_UNTERARMSTUTZ')
  await expect(page.getByTestId('ex-dose-note')).toBeVisible()
  await page.goto('/plan/uebungen/EX_BW_034_LIEGESTUTZ')
  await expect(page.getByTestId('ex-steps')).toBeVisible()
  await expect(page.getByTestId('ex-dose-note')).toHaveCount(0)
})

test('Nr. 17 und 20: der Hinweis steht in jedem Bau und jeder Sprache schon vor dem Start, bei 320 px ohne Querlauf', async ({ page }) => {
  test.setTimeout(120_000)
  // Studienlage, Aufwärmen, Abbruch; bei Nr. 20 dazu die weniger ermüdende Form.
  const words: Record<string, [RegExp, RegExp]> = {
    de: [/aufwärmen.*abbrechen/i, /aufwärmen.*15 bis 25 m.*30 s.*abbrechen/i], en: [/warm up.*stop/i, /warm up.*15 to 25 m.*30 s.*stop/i],
    fr: [/échauffe.*arrête/i, /échauffe.*15 à 25 m.*30 s.*arrête/i], es: [/calienta.*para si/i, /calienta.*15 a 25 m.*30 s.*para si/i],
    sv: [/värm upp.*avbryt/i, /värm upp.*15 till 25 m.*30 s.*avbryt/i], da: [/varm op.*stop/i, /varm grundigt op.*15 til 25 m.*30 s.*stop/i],
    nb: [/varm opp.*stopp/i, /varm grundig opp.*15 til 25 m.*30 s.*stopp/i], nl: [/warm eerst op.*stop/i, /warm grondig op.*15 tot 25 m.*30 s.*stop/i],
  }
  await page.setViewportSize({ width: 320, height: 640 })
  await openGuest(page)
  for (const [l, [steady, sprints]] of Object.entries(words)) {
    await page.evaluate((x) => localStorage.setItem('kydon.locale', x), l)
    for (const [id, text] of [['steady_60_60', steady], ['sprints_30m', sprints]] as const) {
      await page.goto(`/plan/uhr?format=${id}`)
      await expect(page.getByTestId('clock-format-about'), `${l} ${id}`).toHaveText(text)
      if (id === 'steady_60_60') await expect(page.getByTestId('clock-format-about'), l).toContainText('12')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${l} ${id}`).toBe(true)
    }
  }
})

test('Übersetzungen: Rumpf heisst Rumpf, Richtungswechsel keine Finten, Medizinball genannt', () => {
  const json = (p: string) => JSON.parse(readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8'))
  const core = json('data/library/exerciseTexts/CORE.json') as Record<string, unknown>
  const texts = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(texts) : [])
  const all = (l: string, id: string) => {
    const d = json(`data/library/i18n/${l}/texts_CORE.json`) as Record<string, string>
    return texts(core[id]).map((x) => d[textKey(x)] ?? '').join(' ')
  }
  const pallof = (l: string) => all(l, 'EX_CORE_109_PALLOF_PRESS')
  for (const l of ['da', 'nb']) for (const id of ['EX_CORE_109_PALLOF_PRESS', 'EX_CORE_110_DEAD_BUG', 'EX_CORE_111_BIRD_DOG', 'EX_CORE_115_SUITCASE_CARRY']) {
    expect(all(l, id).length, id).toBeGreaterThan(300)
    expect(all(l, id), `${l} ${id}`).not.toMatch(/overkrop/i)
  }
  for (const l of ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']) expect(json(`i18n/${l}.extra.json`).quickTimer.toClock, l).not.toContain('Tabata')
  for (const l of ['sv', 'nb']) expect(pallof(l), l).not.toContain('finter')
  const da = json('i18n/da.extra.json').lib.methodNote
  expect(da.wrestling + da.running).not.toContain('kropstræning')
  const fr = json('i18n/fr.extra.json').workout.clock
  expect(fr.preset.for_time).toBe('For time')
  expect(fr.about.blocks_30_15).not.toContain('répétitions')
  const ball = { de: 'Medizinball', en: 'medicine ball', fr: 'médecine-ball', es: 'balón medicinal', nl: 'medicijnbal', da: 'medicinbold', sv: 'medicinboll', nb: 'medisinball' }
  for (const [l, word] of Object.entries(ball)) expect(json(`i18n/${l}.extra.json`).lib.methodNote.wrestling, l).toContain(word)
})
