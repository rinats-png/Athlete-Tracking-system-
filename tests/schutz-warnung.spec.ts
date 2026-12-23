import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openGuest, PLAN_ON, PLAN_LIVE } from './helpers'

/**
 * Sicherheitshinweise an Übungen: Nacken, Partner, Sturz, Höhe und
 * Schwangerschaft (docs/forschung/referenzdb/UEBUNGEN-PRUEFUNG.md, Punkte 1
 * und 3). KYDON-Regel, nicht wissenschaftlich geprüft. Nur Anzeige: nichts
 * wird gefragt oder gespeichert, keine Dosis und keine Auswahl ändert sich.
 */

const KINDS = ['cervical_load', 'partner_contact', 'head_contact_fall', 'fall_from_height', 'pregnancy'] as const

async function detail(page: Page, id: string) {
  await openGuest(page)
  await page.goto(`/plan/uebungen/${id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('exercise-detail')).toBeVisible()
  return page.getByTestId('ex-safety')
}

const FAELLE = [
  ['Nacken', 'EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE', 'cervical_load', 'Halswirbelsäule'],
  ['Partner', 'EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU', 'partner_contact', 'Zeichen zum Stoppen'],
  ['Sturz', 'EX_BW_041_PISTOL_SQUAT', 'head_contact_fall', 'Sturzgefahr'],
  ['Höhe', 'EX_PLYO_053_DEPTH_JUMP', 'fall_from_height', 'Höhe'],
  ['Schwangerschaft', 'EX_STR_BAR_005_BANKDRUCKEN', 'pregnancy', 'Bei Schwangerschaft'],
] as const

for (const [name, id, kind, wort] of FAELLE) {
  test(`Übungsdetail: Hinweis ${name}`, async ({ page }) => {
    const box = await detail(page, id)
    await expect(box.locator(`[data-caution="${kind}"]`)).toContainText(wort)
    await expect(box).toContainText('KYDON-Regel, nicht wissenschaftlich geprüft')
    // Hinweis ja, Abfrage nein: die App erhebt keine Gesundheitsangabe.
    await expect(box.locator('input, button, select, textarea')).toHaveCount(0)
  })
}

test('Übungsdetail: ohne Zuordnung kein Sicherheitshinweis, Belastungshinweis bleibt', async ({ page }) => {
  await expect(await detail(page, 'EX_STR_ACC_024_BEINSTRECKER')).toHaveCount(0)
  await expect(page.getByTestId('ex-caution')).toContainText('Knie')
})

test('Zuordnung: nur vorhandene Übungen, alte Kennungen eingeschlossen', async () => {
  const { SAFETY_BY_EXERCISE, safetyCautions } = await import('../src/domain/exerciseCaution')
  const { EXERCISES } = await import('../src/data/exercises')
  const registry = JSON.parse(readFileSync('src/data/library/exerciseRegistry.json', 'utf-8')) as { id: string }[]
  const known = new Set([...registry.map((e) => e.id), ...EXERCISES.map((e) => e.key)])
  for (const id of Object.keys(SAFETY_BY_EXERCISE)) expect(known.has(id), id).toBe(true)
  expect(safetyCautions('box_jump')).toEqual(safetyCautions('EX_PLYO_052_BOX_JUMP'))
  expect(safetyCautions('glute_bridge')).toEqual(['pregnancy'])
  expect(safetyCautions(null)).toEqual([])
  // Ein künftiger Datenbankeintrag mit diesen Schlüsseln wird nicht verschluckt.
  expect(safetyCautions('EX_NEU', ['knee_load', 'partner_contact'])).toEqual(['partner_contact'])
})

test('Texte in allen 8 Sprachen, je mit sichtbarer Regelkennzeichnung', async () => {
  const marker: Record<string, string> = { de: 'nicht wissenschaftlich geprüft', en: 'not scientifically reviewed', es: 'no revisada', fr: 'non vérifiée', nl: 'niet wetenschappelijk', sv: 'inte vetenskapligt', da: 'efterprøvet', nb: 'ikke vitenskapelig' }
  for (const [lang, word] of Object.entries(marker)) {
    const { lib } = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8'))
    for (const k of KINDS) {
      expect(lib.caution[k], `${lang} ${k}`).toBeTruthy()
      expect(lib.cautionShort[k], `${lang} ${k} kurz`).toBeTruthy()
    }
    expect(lib.safetyRule, lang).toContain(word)
    expect(lib.safetyTitle, lang).toBeTruthy()
  }
})

test('Übungsliste: Kurzschild vor den Belastungsschildern', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uebungen', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('exdb-search').fill('Depth')
  await expect(page.getByTestId('exdb-item-EX_PLYO_053_DEPTH_JUMP')).toContainText('Sturzgefahr')
  await expect(page.getByTestId('exdb-item-EX_PLYO_053_DEPTH_JUMP')).toContainText('Höhe')
})

test('Programmansicht: Hinweise der gezeigten Woche und Schild an der Übung', async ({ page }) => {
  test.skip(!PLAN_ON || PLAN_LIVE, 'ungeprüfte Bibliothekspläne sind im Betrieb gesperrt')
  await openGuest(page)
  await page.goto('/plan/programme/PLN_RUN5K_BASE_8W', { waitUntil: 'domcontentloaded' })
  const weeks = page.getByTestId('prog-weeks')
  await expect(weeks.getByTestId('safety-note')).toContainText('Zeichen zum Stoppen')
  await expect(weeks.getByTestId('safety-note')).toContainText('KYDON-Regel')
  await expect(weeks.getByTestId('safety-tags-EX_BW_042_NORDIC_HAMSTRING_CURL').first()).toContainText('Partner')
})

test('Freies Training: Hinweis beim Zusammenstellen, im Vollbild und im Satz-Log', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('safety-note')).toHaveCount(0)
  await page.getByTestId('free-search').fill('Pistol')
  await page.getByTestId('free-add-EX_BW_041_PISTOL_SQUAT').click()
  await expect(page.getByTestId('free-picks').getByTestId('safety-note')).toContainText('Sturzgefahr')
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-stage-safety')).toContainText('Sturzgefahr')
  await page.getByTestId('setlog-stage-close').click()
  await expect(page.getByTestId('set-logger').getByTestId('safety-note')).toContainText('KYDON-Regel')
  await expect(page.getByTestId('safety-tags-EX_BW_041_PISTOL_SQUAT')).toContainText('Sturzgefahr')
})

/* --- Gegenprüfung 23.12.: fehlende Orte und Zuordnungen --------------------- */

test('Zuordnung: im Zweifel Hinweis (Rücken-/Bauchlage, Sturz)', async () => {
  const { safetyCautions } = await import('../src/domain/exerciseCaution')
  for (const id of ['hyperextension', 'chest_supported_row', 'EX_MOB_103_PIGEON_POSE_FIGURE_4', 'EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL', 'EX_STR_ACC_022_BEINPRESSE', 'leg_press', 'hack_squat', 'EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL', 'russian_twist', 'EX_STR_BAR_012_ZERCHER_KNIEBEUGE']) {
    expect(safetyCautions(id), id).toContain('pregnancy')
  }
  for (const id of ['treadmill', 'stair_climber', 'EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE', 'EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE', 'bulgarian_split_squat', 'EX_OLY_075_OVERHEAD_SQUAT', 'EX_OLY_068_REIEN', 'EX_OLY_069_UMSETZEN_UND_STOEN', 'EX_OLY_071_POWER_SNATCH', 'EX_OLY_074_SPLIT_JERK']) {
    expect(safetyCautions(id), id).toContain('head_contact_fall')
  }
})

test('Sturzgefahr ohne unbelegten Zusatz; Französisch beim Nacken nicht schwächer', () => {
  const zusatz: Record<string, string> = { de: 'Kopf voran', en: 'head first', es: 'de cabeza', fr: 'tête la première', nl: 'hoofd vooruit', sv: 'huvudet före', da: 'hovedet først', nb: 'hodet først' }
  const lies = (l: string) => JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf-8')).lib.caution
  for (const [l, w] of Object.entries(zusatz)) expect(lies(l).head_contact_fall, l).not.toContain(w)
  expect(lies('fr').cervical_load).toContain('accord d’un médecin')
})

/** Eigener Block mit einer Einheit aus zwei Übungen. */
async function eigenerBlock(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const now = new Date()
    const wd = ((now.getUTCDay() + 6) % 7) + 1
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
    d.athletes[0].trainingBlocks = [{ id: 'x', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', startDay: monday, weeks: 4, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, completions: [], status: 'active', createdAt: now.toISOString(), updatedAt: now.toISOString(),
      sessions: [{ id: 's', day: wd, weekFrom: 1, weekTo: null, kind: 'own', title: 'Beintag', note: '', ruleId: null, ruleVersion: null, primaryIntent: 'MAX_STRENGTH', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 45, highIntensity: false, retestMetric: '', coachModified: false, coachModificationReason: null, removed: false,
        blocks: [{ type: 'exercise', exerciseKey: 'crunch', name: 'Crunches', sets: 3, reps: 10, load: '' }, { type: 'exercise', exerciseKey: 'box_jump', name: 'Box Jumps', sets: 3, reps: 5, load: '' }] }] }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
}

async function axeAuf(page: Page, include: string) {
  const r = await new AxeBuilder({ page }).include(include).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(' ')}`)).toEqual([])
}

test('Eigener Plan: Hinweis, Schild je Übung und in der Trefferliste', async ({ page }) => {
  await eigenerBlock(page)
  await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
  const einheit = page.getByTestId('own-ex-s')
  await expect(einheit.getByTestId('safety-note')).toContainText('Bei Schwangerschaft')
  await expect(einheit.getByTestId('safety-tags-box_jump')).toContainText('Höhe')
  await page.getByTestId('own-ex-search-s').fill('Laufband')
  await expect(page.getByTestId('own-ex-hit-treadmill')).toContainText('Sturzgefahr')
  await axeAuf(page, '[data-testid="own-plan"]')
})

test('Blockansicht: Hinweis und Schild je Übung', async ({ page }) => {
  await eigenerBlock(page)
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('block-sessions').getByTestId('safety-note')).toContainText('KYDON-Regel')
  await expect(page.getByTestId('block-session-s').getByTestId('safety-tags-box_jump')).toContainText('Sturzgefahr')
  await axeAuf(page, '[data-testid="block-sessions"]')
})

test('Meine Übungen: Schild an alten Katalogeinträgen', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uebungen', { waitUntil: 'domcontentloaded' })
  await page.getByText('Weitere & eigene', { exact: true }).click()
  await expect(page.getByTestId('exlib-item-treadmill')).toContainText('Sturzgefahr')
  await expect(page.getByTestId('exlib-item-glute_bridge')).toContainText('Schwangerschaft')
  await expect(page.getByTestId('exlib-list').getByTestId('safety-note')).toContainText('Bei Schwangerschaft')
  await axeAuf(page, '[data-testid="exlib-list"]')
})

test('Trefferliste, Tauschliste und Vollbild im freien Training', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-search').fill('Box Jump')
  await expect(page.getByTestId('free-add-EX_PLYO_052_BOX_JUMP')).toContainText('Höhe')
  await axeAuf(page, '[data-testid="free-hits"]')
  await page.getByTestId('free-add-EX_PLYO_052_BOX_JUMP').click()
  await page.getByTestId('free-build-start').click()
  const kurz = page.getByRole('complementary', { name: 'Sicherheitshinweis' })
  await expect(kurz).toContainText('Schwangerschaft')
  await axeAuf(page, '[data-testid="setlog-stage"]')
  await page.getByTestId('setlog-stage-close').click()
  await page.getByTestId('setlog-swap-0').click()
  await expect(page.locator('[data-testid^="setlog-option-"] [data-testid^="safety-tags-"]').first()).toBeVisible()
  await axeAuf(page, '[data-testid="setlog-options-0"]')
})
