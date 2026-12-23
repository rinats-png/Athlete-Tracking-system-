import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { DOUBLE_PROGRESSION, PROGRESSION_RULES, YOUTH_TECHNIQUE_FIRST } from '../src/data/progressionRules'
import { recommendations } from '../src/domain/insights'
import { planReviewed } from '../src/domain/library'
import { methodSelectable } from '../src/domain/methodClass'
import { adviceModeOf, suggestsFromFeedback } from '../src/domain/planMode'
import { loadHint } from '../src/domain/progression'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { resetState } from './helpers'

/**
 * Unabhängige Abnahme A24, R1 bis R8. Kernversuch: zwei gegensätzliche
 * Personen mit demselben gespeicherten Plan. Wirkt irgendwo eine der
 * ungeprüften Regeln, unterscheidet sich eine Planseite; im Prüfbau mit
 * Empfehlungen muss sie sich unterscheiden (Gegenprobe des Versuchs).
 */
const AN = process.env.VITE_PLAN_ADVICE === 'preview' && process.env.VITE_TRAINING_PLAN === 'preview'
const PLAN = process.env.VITE_TRAINING_PLAN
const tag = (off: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d.toLocaleDateString('sv') }
const NOW = `${tag(-20)}T08:00:00.000Z`
const GOBLET = 'EX_KB_082_GOBLET_SQUAT'
const wochentag = (d: string) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1

interface Mensch { rir: number; gefuehl: number; jahre: number; geboren: string; laufS: number }
const STARK: Mensch = { rir: 3, gefuehl: 1, jahre: 12, geboren: '2000-01-01', laufS: 1080 }
const SCHWACH: Mensch = { rir: 0, gefuehl: 5, jahre: 0, geboren: '1971-01-01', laufS: 2100 }

/** Plan mit Kraft (Spanne 6–8, zweimal am oberen Ende) und Lauf heute, je zwei Rückmeldungen. */
function block(m: Mensch): StoredTrainingBlock {
  const heute = tag(0)
  const wt = wochentag(heute)
  const r = addOwnSession(
    createOwnBlock({ id: 'b', name: 'Mein Plan', family: null, disciplineId: null, phase: 'BUILD', weeks: 8, startDay: tag(1 - wt - 14), now: NOW }),
    { id: 's-a', day: wt, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
  if (!r.ok) throw new Error(r.error)
  const saetze = [1, 2, 3].map((set) => ({ part: 0, name: 'Goblet Squat', exerciseId: GOBLET, set, reps: 8, weightKg: 24, rir: m.rir }))
  const fertig = (n: number) => ({ sessionId: 's-a', day: tag(n), diarySessionId: null, rpe: 7, durationMin: 60, sets: saetze, feedback: m.gefuehl, pain: false, avgHr: null, maxHr: null, planDay: null, swaps: [] })
  return {
    ...r.block,
    libraryPlanId: 'PLN_STR_BASE_8W', libraryVersion: '4',
    sessions: r.block.sessions.map((s) => ({ ...s, kind: 'library' as const, ruleId: 'MR_TS19', blocks: [
      { type: 'library_exercise' as const, exerciseId: GOBLET, name: 'Goblet Squat', sets: 3, reps: '6–8', rpe: null, restS: 120, intensity: null, intent: 'MAX_STRENGTH', role: 'primary' as const, ruleId: null, note: '' },
      { type: 'library_conditioning' as const, modality: 'LAUFEN', description: '5 × 1000 m', zone: null, durationMin: null, distance: null, note: '' },
    ] })),
    completions: [fertig(-14), fertig(-7)],
  } as unknown as StoredTrainingBlock
}

async function lade(page: Page, m: Mensch, { mitPlan = true, locale = 'de' } = {}) {
  await resetState(page)
  const d = emptyData()
  const a = d.athletes[0]
  Object.assign(a.profile, { onboardingCompletedAt: NOW, sex: 'male', birthDate: m.geboren, trainingAgeYears: m.jahre, sessionsPerWeek: 4, disciplineId: 'judo' })
  Object.assign(a, { name: 'Beispiel Person', trainingBlocks: mitPlan ? [block(m)] : [], results: [{ id: 'r5', testSlug: 'run_5k', performedAt: `${tag(-5)}T08:00:00.000Z`, values: { durationSeconds: m.laufS }, metrics: {}, score: m.laufS, createdAt: NOW, updatedAt: NOW }] })
  const gelesen = parseStoredData(JSON.parse(JSON.stringify(d)))
  if (mitPlan) expect(gelesen.data!.athletes[0].trainingBlocks, JSON.stringify(gelesen.report)).toHaveLength(1)
  await page.evaluate(([x, l]) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string)
    localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' }))
  }, [d, locale] as const)
}

/** Sichtbarer Text ohne Ziffern (eigene Zahlen dürfen verschieden sein) und jedes vorausgefüllte Feld. */
async function lies(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'load' })
  await expect(page.locator('main, [role=dialog]').first()).toBeVisible()
  await page.waitForTimeout(900)
  return page.evaluate(() => ({
    zeilen: document.body.innerText.split('\n').map((x) => x.replace(/\d+([.,:]\d+)*/g, '#').trim()).filter(Boolean),
    felder: [...document.querySelectorAll<HTMLInputElement>('input:not([type=checkbox]):not([type=radio]):not([type=search]), textarea, select')].map((x) => `${x.dataset.testid ?? x.getAttribute('aria-label') ?? x.name}=${x.value}`),
  }))
}

const SEITEN = ['/', '/plan', '/plan/block', '/plan/kalender', `/plan/heute?s=s-a&d=${tag(0)}&auto=1`, `/plan/heute?s=s-a&d=${tag(0)}`, '/plan/entwicklung', '/plan/frei/neu', '/plan/uhr', '/plan/vorlagen/grappling_gpp/anpassen', '/plan/programme', '/plan/programme/PLN_STR_BASE_8W', '/plan/pruefung', '/plan/neu', '/plan/waehlen']

test('R1, R2, R3: zwei gegensätzliche Personen sehen auf jeder Planseite dasselbe', async ({ page }) => {
  test.setTimeout(240_000)
  const lauf = async (m: Mensch) => {
    await lade(page, m)
    // Ohne geladenen Plan wäre «gleich» kein Nachweis.
    await page.goto('/plan/block', { waitUntil: 'load' })
    await expect(page.getByTestId('adjust-panel')).toBeVisible()
    const out: Record<string, Awaited<ReturnType<typeof lies>>> = {}; for (const s of SEITEN) out[s] = await lies(page, s)
    return out
  }
  const a = await lauf(STARK)
  const b = await lauf(SCHWACH)
  const anders = SEITEN.flatMap((s) => {
    const nur = (x: string[], y: string[]) => x.filter((z) => !y.includes(z))
    const d = { starkText: nur(a[s].zeilen, b[s].zeilen), schwachText: nur(b[s].zeilen, a[s].zeilen), starkFeld: nur(a[s].felder, b[s].felder), schwachFeld: nur(b[s].felder, a[s].felder) }
    return Object.values(d).some((x) => x.length) ? [{ seite: s, ...d }] : []
  })
  if (AN) expect(anders.length, 'im Prüfbau müssen sich die Seiten unterscheiden').toBeGreaterThan(0)
  if (AN) expect(anders.map((x) => x.seite.split('?')[0])).toEqual(expect.arrayContaining(['/plan/block', '/plan/heute', '/plan/vorlagen/grappling_gpp/anpassen']))
  // Einzig erlaubt: der Satz, der die eigene Rückmeldung nennt und ausdrücklich nichts vorschlägt.
  else expect(anders.flatMap((x) => [...x.starkText, ...x.schwachText, ...x.starkFeld, ...x.schwachFeld]).filter((z) => !/^Deine Rückmeldungen \(#\) sagen: eher (leicht|schwer)\. KYDON schlägt hier (daraus nichts|keine Steigerung) vor\.$/.test(z))).toEqual([])
})

test('R5: Methoden 17, 20 und 63 sind weder über Adresse, Suche noch Uhr neu erreichbar', async ({ page }) => {
  test.skip(AN || PLAN === 'off', 'gilt für Bauten ohne automatische Empfehlungen, mit Trainingsbereich')
  await lade(page, STARK)
  for (const id of ['steady_60_60', 'sprints_30m', 'kick_bursts']) {
    await page.goto(`/plan/uhr?format=${id}`, { waitUntil: 'load' })
    await expect(page.getByTestId('clock-start')).toBeVisible()
    await expect(page.locator(`[data-testid="clock-preset-${id}"]`)).toHaveCount(0)
    await expect(page.locator('[data-testid^="clock-preset-"][aria-pressed=true]')).toHaveAttribute('data-testid', 'clock-preset-rounds')
    // Auch mit Sofortstart entsteht keine Uhr mit dieser Vorlage.
    await page.goto(`/plan/uhr?format=${id}&go=1`, { waitUntil: 'load' })
    await page.waitForTimeout(800)
    expect(await page.evaluate(() => localStorage.getItem('kydon.workout.active.v1') ?? '')).not.toContain(id)
    await page.evaluate(() => localStorage.removeItem('kydon.workout.active.v1'))
  }
  // Gegenstück: eine freie Methode ist über die Adresse da.
  await page.goto('/plan/uhr?format=tabata', { waitUntil: 'load' })
  await expect(page.getByTestId('clock-preset-tabata')).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/suche', { waitUntil: 'load' })
  for (const wort of ['Taekwondo', 'Sprint', 'Tritt', '60/60', '30 m']) {
    await page.getByRole('searchbox').first().fill(wort)
    await page.waitForTimeout(500)
    expect(await page.locator('main a').evaluateAll((xs) => xs.map((x) => x.getAttribute('href') ?? '').filter((h) => /steady_60_60|sprints_30m|kick_bursts/.test(h))), wort).toEqual([])
  }
})

test('R3, R6: ein laufender alter Plan lässt sich öffnen und starten; die Last ist leer oder die eigene letzte', async ({ page }) => {
  test.skip(PLAN === 'off', 'Trainingsbereich aus')
  await lade(page, STARK)
  await page.goto(`/plan/heute?s=s-a&d=${tag(0)}`, { waitUntil: 'load' })
  await expect(page.locator('main')).toContainText('Goblet Squat')
  const lasten = await page.locator('input[data-testid$="weightKg"]').evaluateAll((xs) => xs.map((x) => (x as HTMLInputElement).value))
  expect(lasten.filter((x) => x !== '' && x !== '24')).toEqual([])
})

test('R7: die Fachlogik schweigt ohne Schalter und mit nur ungeprüften Regeln', () => {
  const planned = { reps: '6–8', sets: 3 }
  const b = block(STARK)
  const ctx = { rules: { twoForTwo: PROGRESSION_RULES[0], double: DOUBLE_PROGRESSION, youth: YOUTH_TECHNIQUE_FIRST }, minor: false, exerciseId: GOBLET, planned, hasReserve: true, lastDay: tag(-7), today: tag(0), session: b.sessions[0], blocks: [b] }
  expect(loadHint({ ...ctx, mode: 'preview' })).not.toBeNull()
  for (const mode of ['off', 'live'] as const) {
    expect(loadHint({ ...ctx, mode }), mode).toBeNull()
    expect(suggestsFromFeedback(mode)).toBe(false)
    expect(methodSelectable('experimental', mode)).toBe(false)
  }
  const auswertung = (mode?: 'preview') => recommendations([], [], { sex: 'male', birthDate: '2000-01-01' }, new Date(), mode).filter((r) => r.emphasis != null)
  expect(auswertung()).toEqual([])
})

test('R8: alle 37 Regeln stehen als ungeprüfter Entwurf im Register', () => {
  const regeln = JSON.parse(readFileSync('src/data/library/programIndex.json', 'utf8')).methodRules as Record<string, unknown>[]
  expect(regeln).toHaveLength(37)
  expect(regeln.filter((r) => r.review_status !== 'DRAFT_UNREVIEWED')).toEqual([])
})

test('R8: «geprüft» verlangt Rolle und Datum der Fachprüfung', () => {
  test.fail(true, 'Mangel MR-1: planReviewed genügt das Statuswort und irgendeine Quelle, auch ohne Rolle, Datum und gelesenen Volltext')
  // Der Weg zu «geprüft» muss Rolle und Datum verlangen, nicht nur ein Statuswort und irgendeine Quelle.
  const plan = { method_rule_ids: ['X'] } as never
  const nurStatus = [{ rule_id: 'X', review_status: 'REVIEWED', evidence_refs: [{ doi: '10.1/x', cite: 'x', fulltext_checked: false }] }] as never
  expect(planReviewed(plan, nurStatus)).toBe(false)
})

test('R1: fehlt der Empfehlungsschalter oder steht dort etwas Unbekanntes, ist er aus', () => {
  for (const wert of [undefined, '', 'off', 'on', 'true', '1', 'live', 'PREVIEW', 'Preview', ' preview', 'preview ', 'preview,on', 'null', 'undefined']) expect(adviceModeOf('preview', wert), String(wert)).toBe('off')
  for (const plan of [undefined, '', 'off', 'true', 'PREVIEW']) expect(adviceModeOf(plan, 'preview'), String(plan)).toBe('off')
  expect(adviceModeOf('preview', 'preview')).toBe('preview')
  // Keine Umgebung der Auslieferung darf ihn setzen, auch keine Vorschau.
  const toml = readFileSync('netlify.toml', 'utf8').split('\n').filter((z) => /^\s*VITE_PLAN_ADVICE/.test(z)).map((z) => z.trim())
  expect(toml.length).toBeGreaterThan(0)
  for (const z of toml) expect(z).toBe('VITE_PLAN_ADVICE = "off"')
})
