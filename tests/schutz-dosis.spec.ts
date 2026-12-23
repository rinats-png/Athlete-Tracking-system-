import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { PROGRESSION_RULES } from '../src/data/progressionRules'
import { allEmphasis } from '../src/domain/emphasis'
import { reviewFeedback } from '../src/domain/adaptation'
import { recentLastSets } from '../src/domain/progression'
import { coachRecommendation, shownWarnings, type CoachInput } from '../src/domain/coachRecommend'
import { blocksFor } from '../src/domain/trainingPlan'
import { exportPlan, importPlan, type ImportContext } from '../src/domain/planFile'
import { coreSlugs, disciplineById } from '../src/data/sportProfiles'
import type { ProgramIndex } from '../src/domain/libraryTypes'
import type { StoredResult, StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, readDict } from './helpers'

/**
 * Risikogruppe «Trainingsdosis, Steigerung und Schmerz»
 * (docs/forschung/schwellen/vorschlaege.md, Abschnitt 1; KI-Lesung, keine Fachfreigabe).
 */

const LANGS = ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']

const ctx = (): ImportContext => {
  let n = 0
  return { newId: () => `i${n++}`, now: '2026-10-05T09:00:00.000Z', startDay: '2026-10-05', disciplineId: 'judo', family: 'combat_grappling', trainingAgeYears: 5, mode: 'preview' }
}

test.describe('Nr. 3: Power ohne erfundene Obergrenze je Satz', () => {
  const rule = TRAINING_RULES.find((r) => r.id === 'power_30_70')!

  test('die Regel nennt keine Wiederholungen je Satz mehr', () => {
    expect(rule.prescription.repsPerSet).toBeUndefined()
    expect(rule.version).toBe('1.1.0')
    expect(blocksFor(rule)).toMatchObject([{ type: 'strength', sets: null, maxRepsPerSet: null }])
  })

  test('eine früher exportierte Power-Einheit mit «höchstens 24» bleibt eine Regel-Einheit', () => {
    const first = importPlan(JSON.stringify({ format: 'kydon-plan', version: 1, name: 'P', weeks: 6, phase: 'GPP', sessions: [{ day: 1, weekFrom: 1, weekTo: null, ruleId: 'power_30_70', intent: 'POWER', title: '', note: '', minutes: null, exercises: [] }] }), ctx())
    expect(first.ok).toBe(true)
    const block = (first as { block: StoredTrainingBlock }).block
    const old = { ...block, sessions: block.sessions.map((s) => ({ ...s, ruleVersion: '1.0.0', blocks: s.blocks.map((b) => (b.type === 'strength' ? { ...b, maxRepsPerSet: 24 } : b)) })) }
    const back = importPlan(exportPlan(old), ctx())
    expect(back).toMatchObject({ ok: true })
    expect((back as { block: StoredTrainingBlock }).block.sessions[0]).toMatchObject({ kind: 'rule', ruleId: 'power_30_70' })
  })
})

test('Nr. 8: Schwerpunkte nennen keine Einheiten pro Woche', () => {
  for (const e of allEmphasis()) expect(e).not.toHaveProperty('sessionsPerWeek')
  for (const lang of LANGS) {
    const d = readDict(lang)
    expect(d.emphasis.volume, lang).toContain('KYDON')
    expect(d.emphasis.volume, lang).not.toContain('Sessions}}')
  }
})

test('Nr. 18, 63, 136, 240: Festlegungen sind als KYDON-Regel gekennzeichnet', () => {
  for (const lang of LANGS) {
    const d = readDict(lang)
    for (const [key, text] of [['tpl.structureNote', d.tpl.structureNote], ['plan.budget', d.plan.budget], ['why.day', d.why.day], ['coachRec.ruleNote', d.coachRec.ruleNote], ['cal.warnNote', d.cal.warnNote], ['plan.rules.vo2_4x4.limit3', d.plan.rules.vo2_4x4.limit3]])
      expect(text, `${lang} ${key}`).toContain('KYDON')
  }
  expect(TRAINING_RULES.find((r) => r.id === 'vo2_4x4')!.evidence.limitations).toHaveLength(4)
})

test('Nr. 18 und 240: Rückkehr nennt die Abklärung, Kalender behauptet keine Wirkung', () => {
  const de = readDict('de')
  for (const id of ['grappling_return', 'striking_return', 'hybrid_return']) expect(de.tpl.t[id].sum).toContain('ärztlich abklären')
  expect(de.tpl.t.hybrid_return.sum).not.toContain('Kampfrunden')
  expect(de.cal.warn.event_close).not.toContain('Frische')
})

test('Nr. 37: die vorhandenen Grenzen bleiben unverändert', () => {
  expect(TRAINING_RULES.find((r) => r.id === 'vo2_4x4')!.prescription.frequencyPerWeek).toEqual([1, 3])
})

test.describe('Nr. 78: 2-für-2-Regel', () => {
  test('keine Aufforderung zur Steigerung im Titel, Technik genannt', () => {
    expect(PROGRESSION_RULES[0].version).toBe('1.0.1')
    for (const lang of LANGS) expect(readDict(lang).setlog.progression.title, lang).not.toContain('?')
    expect(readDict('de').setlog.progression.why).toContain('sauberer Technik')
  })

  test('ein Drop-Satz zählt nicht als letzter Arbeitssatz', () => {
    const block = { completions: [{ day: '2026-10-05', sets: [{ exerciseId: 'EX', set: 1, reps: 8 }, { exerciseId: 'EX', set: 2, reps: 15, kind: 'drop' }] }] } as unknown as StoredTrainingBlock
    expect(recentLastSets('EX', [block], 2)).toEqual([{ day: '2026-10-05', reps: 8 }])
  })
})

test('Nr. 115: leichte Rückmeldungen ergeben keinen Vorschlag zur Steigerung', () => {
  const done = (day: string, feedback: number) => ({ day, feedback, pain: false })
  const block = { startDay: '2026-10-05', completions: [done('2026-10-06', 1), done('2026-10-08', 2)] } as unknown as StoredTrainingBlock
  expect(reviewFeedback(block, '2026-10-09')).toMatchObject({ reason: 'too_easy', suggestedPct: null })
  expect(readDict('de').adapt.manualNote).toContain('Dauer um diese Prozentzahl')
  for (const lang of LANGS) {
    const d = readDict(lang)
    expect(d.adapt.manualNote, lang).toContain('KYDON')
    expect(d.ownAdapt.manualNote, lang).toContain('KYDON')
  }
})

test.describe('Nr. 136: unter einem Jahr Trainingsalter', () => {
  const index = JSON.parse(readFileSync(new URL('../src/data/library/programIndex.json', import.meta.url), 'utf8')) as ProgramIndex
  const hyrox = disciplineById('hyrox')!
  const ASOF = new Date('2026-10-27T00:00:00Z')
  const input = (plans: ProgramIndex['plans']): CoachInput => ({
    discipline: hyrox,
    gate: { open: true } as CoachInput['gate'],
    gap: { disciplineId: 'hyrox', ranked: [], unmeasured: [], unweighted: [], openCount: 0 },
    results: coreSlugs(hyrox).map((s) => ({ id: s, testSlug: s, performedAt: '2026-10-17T00:00:00.000Z', score: 10 }) as unknown as StoredResult),
    plans,
    rules: index.methodRules,
    mode: 'preview',
    asOf: ASOF,
    trainingAgeYears: 0.5,
    // Wettkampfphase: passt zum Plan für Fortgeschrittene, nicht zum Einsteigerplan.
    competitionDay: '2026-12-29',
  })
  // Der echte Plan ist zurückgehalten; die Stufenregel prüft eine Kopie unter anderer Kennung.
  const advanced = { ...index.plans.find((p) => p.plan_id === 'PLN_HYROX_PERF_12W')!, plan_id: 'ZZ_FORTGESCHRITTEN' }
  const beginner = { ...advanced, plan_id: 'ZZ_EINSTEIGER', level: 'Einsteiger', phase_applicability: 'GPP' }

  test('ein Plan für Fortgeschrittene steht nie an erster Stelle', () => {
    expect(coachRecommendation(input([advanced, beginner])).best!.plan.plan_id).toBe('ZZ_EINSTEIGER')
  })

  test('gibt es nur solche Pläne, wird keiner als bester ausgegeben', () => {
    const r = coachRecommendation(input([advanced]))
    expect(r.status).toBe('only_advanced')
    expect(r.best).toBeNull()
    expect(r.alternatives.map((a) => a.plan.plan_id)).toEqual(['ZZ_FORTGESCHRITTEN'])
    for (const lang of LANGS) expect(readDict(lang).coachRec.status.only_advanced, lang).toBeTruthy()
  })

  test('ohne besten Plan bleiben alle Warnungen sichtbar', () => {
    const r = coachRecommendation({ ...input([advanced]), sessionsPerWeek: 2 })
    const codes = shownWarnings(r.alternatives[0], false, r.status).map((w) => w.code)
    expect(codes).toEqual(expect.arrayContaining(['level_high', 'too_long', 'time_over']))
    // Neben einem besten Plan bleibt es bei der Stufenwarnung.
    const ready = coachRecommendation({ ...input([advanced, beginner]), sessionsPerWeek: 2 })
    expect(shownWarnings(ready.alternatives[0], false, ready.status).map((w) => w.code)).toEqual(['level_high'])
    expect(shownWarnings(ready.best!, true, ready.status)).toEqual(ready.best!.warnings)
  })
})

test('Nr. 63: die Zahl ist als eigene harte Runden mitgerechnet, nicht als «geplant» ausgegeben', () => {
  const d = readDict('de')
  expect(d.plan.budget).not.toContain('Geplant')
  expect(d.plan.budget).toContain('Mit deinen harten Runden')
})

test('Nr. 8: Hinweise nennen die Zahl der Messungen statt «gut belegt»', async ({ page }) => {
  await openDemo(page)
  for (const [path, id] of [['/analyse', 'recommendation'], ['/bericht', 'report-recommendation']]) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const rows = page.getByTestId(id)
    await expect(rows.first()).toBeVisible()
    for (const row of await rows.all()) await expect(row).not.toContainText(/gut belegt|eingeschränkt belegt|schwach belegt/)
    await expect(page.locator(`[data-testid="${id}"][data-kind="retest_stale"]`).first()).toContainText(/\d+ Messung/)
  }
})
