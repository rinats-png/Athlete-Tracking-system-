import { mkdirSync, readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * Trainersicht der zehn korrigierten Formeln am Bildschirm, unabhängig vom Erbauer.
 * Sollwerte von Hand gerechnet, nicht aus dem Code übernommen. Fiktive Personen.
 *
 * Anna (Lauf): 35 Tage, je Woche sechs Einheiten und ein Ruhetag, RPE 5.
 *   Vorwochen 6 × 60 min × 5 = 1800 AU, laufende Woche 6 × 120 × 5 = 3600 AU.
 *   Sprung +100 %; Verhältnis (3600/7) / (9000/28) = 1,60; Monotonie 514,29 / 209,96 = 2,45.
 *   Cooper 2950 m, 1,5 Meilen (2414 m) in 570 s: (2950 − 2414) / (720 − 570) = 3,57 m/s.
 * Berta (Judo): drei Einheiten, sonst Lücken; Zirkelwert nach früherer Rechnung.
 * Dora (Judo): derselbe Aufbau mit neuem Zirkelwert: (30 − 24) / 30 = 20 %.
 * Carl: kein Eintrag. Emil: laufende Woche vollständig, Vorwochen lückenhaft.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const BILDER = 'test-results/trainer-formeln'

async function team(page: Page, sprache = 'de') {
  await openGuest(page)
  await page.evaluate((lng) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = '2026-01-01T00:00:00.000Z'
    const p = (n: number) => String(n).padStart(2, '0')
    const tag = (n: number) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
    const e = (n: number, min: number | null) => ({ id: `d${n}`, createdAt: at, updatedAt: at, day: tag(n), sessions: min == null ? [] : [{ id: `s${n}`, durationMin: min, rpe: 5 }], weightKg: null, sleepHours: 7, energy: null, stress: null, soreness: null, sleepQuality: null, steps: null, adherence: null, note: '' })
    const r = (id: string, testSlug: string, vor: number, values: Any, metrics: Any, score: number, deriveVersion = '2026.12.3') => ({ id, createdAt: at, testSlug, performedAt: `${tag(vor)}T10:00:00.000Z`, values, metrics, score, deriveVersion, bodyWeightKg: 80, sex: 'male', ageYears: 30, note: '' })
    s.role = 'coach'
    const a = s.athletes[0]
    a.consent = { ...a.consent, grantedAt: at, withdrawnAt: null, forMinor: false }
    a.profile = { ...a.profile, birthDate: '1996-01-15', sex: 'male', sportCategoryId: 'running', disciplineId: 'run_5k_discipline' }
    Object.assign(a, {
      name: 'Anna Voll', isSelf: false,
      diary: Array.from({ length: 35 }, (_, n) => e(n, n % 7 === 5 ? null : n < 7 ? 120 : 60)),
      results: [r('cooper', 'cooper_12min', 3, { distanceM: 2950 }, { vo2max_ml_kg_min: 54.7 }, 2950), r('meile', 'run_1_5_mile', 6, { durationSeconds: 570 }, {}, 570)],
    })
    const judo = { ...a.profile, sportCategoryId: 'combat', disciplineId: 'judo' }
    const sjft = r('sjft', 'special_judo_fitness_test', 4, { throwsA: 6, throwsB: 11, throwsC: 10, hrFinish: 180, hrAfter1min: 144 }, { sjft_index: 12 }, 12)
    const kreis = (id: string, letzter: number, index: number, v: string) => r(id, 'fatigue_circuit_4x30s', 3, { repsSet1: 30, repsSet2: 28, repsSet3: 26, repsSet4: letzter }, { fatigue_index_percent: index, reps: 84 + letzter }, 84 + letzter, v)
    const neu = (id: string, name: string, profile: Any, diary: Any[], results: Any[]) => ({ ...structuredClone(a), id, name, profile, diary, results })
    s.athletes.push(
      neu('luecke', 'Berta Luecke', judo, [e(1, 45), e(3, 45), e(4, 45)], [sjft, kreis('alt', 29, 13.33, '2026.12.1')]),
      neu('neu', 'Dora Neu', judo, [], [sjft, kreis('frisch', 24, 20, '2026.12.3')]),
      neu('leer', 'Carl Leer', judo, [], []),
      // Laufende Woche vollständig (6 × 60 × 5 = 1800 AU), in jeder Vorwoche fehlt ein Tag.
      neu('teils', 'Emil Teils', judo, Array.from({ length: 35 }, (_, n) => n).filter((n) => n < 7 || n % 7 !== 6).map((n) => e(n, n === 5 ? null : 60)), []),
    )
    s.activeAthleteId = a.id
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    localStorage.setItem('kydon.locale', lng)
  }, sprache)
}
async function wechsle(page: Page, name: string) {
  const wahl = page.locator('header button[aria-haspopup=listbox]')
  await wahl.click()
  await page.locator('header').getByRole('option', { name: new RegExp(name) }).click()
  await expect(wahl).toContainText(name)
}
const haupt = (page: Page) => page.locator('main')

test('Belastung: Werte von Hand gerechnet; der Wechsel ohne Neuladen lässt keine Zahl der ersten Person stehen', async ({ page }) => {
  await team(page)
  await page.goto('/belastung')
  for (const wert of ['3.600', '9.000', '+100', '2,45', '8.820']) await expect(haupt(page)).toContainText(wert)
  await expect(page.getByTestId('load-spike')).toContainText('100 %')
  await expect(page.getByTestId('load-needs-full-weeks')).toHaveCount(0)
  await wechsle(page, 'Berta')
  await expect(page.getByTestId('load-sums')).toContainText('675')
  await expect(page.getByTestId('load-spike')).toHaveCount(0)
  await expect(page.getByTestId('load-rest-days')).toHaveCount(0)
  await expect(page.getByTestId('load-needs-full-weeks')).toContainText('fehlende Tage: 25')
  for (const wert of ['3.600', '9.000', '2,45', '8.820']) await expect(haupt(page)).not.toContainText(wert)
  await wechsle(page, 'Carl')
  await expect(haupt(page)).toContainText('Noch keine Einheiten im Tagebuch')
  await expect(haupt(page)).not.toContainText('675')
})

test('Cockpit, Tagebuch, Hinweise: Verhältnis 1,60 nur bei der Person mit vollständigen Wochen', async ({ page }) => {
  await team(page)
  for (const pfad of ['/cockpit', '/tagebuch']) {
    await page.goto(pfad)
    await expect(haupt(page)).toContainText('Belastungsverhältnis 1,60')
    await expect(haupt(page)).toContainText('Ruhetage eingerechnet: 4')
    await wechsle(page, 'Berta')
    await expect(haupt(page)).toContainText('In 4 von 4 Wochen fehlen Angaben')
    await expect(haupt(page)).not.toContainText('Belastungsverhältnis')
    await wechsle(page, 'Anna')
  }
  await page.goto('/hinweise')
  await expect(haupt(page)).toContainText('liegt 100 % über')
  await wechsle(page, 'Berta')
  await expect(haupt(page)).not.toContainText('100 %')
})

test('Sportmodul: kritische Geschwindigkeit 3,57 m/s; alter Zirkelwert ohne Zahl, neuer mit 20 %', async ({ page }) => {
  await team(page)
  await page.goto('/sportmodul')
  await expect(haupt(page)).toContainText('3,57')
  await wechsle(page, 'Berta')
  await expect(haupt(page)).not.toContainText('3,57')
  await expect(haupt(page)).toContainText('nach früherer Rechnung, nicht vergleichbar')
  await expect(haupt(page)).not.toContainText(/13,3/)
  await wechsle(page, 'Dora')
  await expect(haupt(page)).not.toContainText('nach früherer Rechnung')
  await expect(haupt(page)).toContainText(/Ermüdungsindex\s*20,0/)
})

test('Sportmodul: der Test hinter der Zahl trägt seinen Namen, nicht seine Kennung', async ({ page }) => {
  test.fail(true, 'Mangel TF-1: unter der Zahl steht «fatigue_circuit_4x30s» statt «Ermüdungszirkel 4 × 30 s», in allen Sprachen')
  await team(page)
  await page.goto('/sportmodul')
  await wechsle(page, 'Dora')
  await expect(haupt(page)).toContainText(/Ermüdungsindex\s*20,0/)
  expect(await haupt(page).innerText()).not.toMatch(/[a-z]+_[a-z0-9_]+/)
})

test('Wochenbericht: kein Vergleich mit lückenhaften Vorwochen, wie auf «Belastung»', async ({ page }) => {
  test.fail(true, 'Mangel TF-2: Der Bericht vergleicht mit dem Vierwochenmittel ab 21 erfassten Tagen und zählt fehlende Tage als 0')
  await team(page)
  await page.goto('/belastung')
  await wechsle(page, 'Emil')
  await expect(haupt(page)).toContainText('mindestens zwei der vier Vorwochen')
  await page.goto('/trainer/wochenbericht')
  await haupt(page).getByRole('combobox').first().selectOption({ label: 'Emil Teils' })
  await expect(haupt(page)).toContainText('Wochenbericht für Emil Teils')
  const text = await haupt(page).innerText()
  if (process.env.ABNAHME_TEXT) console.log(text)
  expect(text).toContain('1.800 AU')
  expect(text).not.toMatch(/im Mittel der vier Wochen davor/)
})

/** Bildschirme, die mehrere Personen nebeneinander zeigen. */
const GRUPPE = [['/trainer', 'Berta'], ['/trainer/heatmap', 'Berta'], ['/trainer/vergleich', 'Berta'], ['/trainer/gruppenbericht', 'Judo'], ['/trainer/wochenbericht', 'Berta'], ['/', 'Teamstatus']]
for (const [pfad, marke] of GRUPPE) {
  test(`Gruppe ${pfad}: der alte Zirkelwert erscheint nicht`, async ({ page }) => {
    await team(page)
    await page.goto(pfad)
    await expect(haupt(page)).toContainText(marke)
    await page.waitForTimeout(800)
    const text = await haupt(page).innerText()
    mkdirSync(BILDER, { recursive: true })
    await page.screenshot({ path: `${BILDER}/gruppe${pfad.replaceAll('/', '-')}.png`, fullPage: true })
    if (process.env.ABNAHME_TEXT) console.log(`##### ${pfad}\n${text}`)
    expect(text).not.toMatch(/13,3|metrics\.|formulaText\.|load\./)
  })
}

// Das Profil listet auch die übrigen Formeln, deren Übersetzung noch aussteht: dort nur Breite und die korrigierten.
const SEITEN = ['/belastung', '/cockpit', '/tagebuch', '/sportmodul', '/bericht', '/profil']
// Das Profil zeigt nur die sechs vorläufigen; die übrigen vier stehen bei «Belastung», im Bericht und im Sportmodul.
const VORLAEUFIG = ['fight_endurance_score', 'fatigue_index_percent', 'load_spike', 'durability_retention_pct', 'fuel_sport_carbs_g_per_kg', 'readiness_band']
for (const sprache of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
  test(`${sprache}, 320 px: keine Schlüsselnamen, kein deutscher Rest, kein waagrechtes Rollen`, async ({ page }) => {
    test.setTimeout(120_000)
    await team(page, sprache)
    await page.setViewportSize({ width: 320, height: 700 })
    const funde: string[] = []
    for (const wer of ['Anna', 'Berta']) {
      await page.goto('/belastung')
      if (wer === 'Berta') await wechsle(page, 'Berta')
      for (const pfad of SEITEN) {
        await page.goto(pfad)
        await expect(page.locator('main h1').first()).toBeVisible()
        await page.waitForTimeout(500)
        const { text, breit } = await page.evaluate(() => ({ text: document.querySelector('main')!.textContent!, breit: document.documentElement.scrollWidth }))
        if (breit > 320) funde.push(`${wer} ${pfad}: ${breit} px`)
        for (const m of text.matchAll(/\b(?:load|formulaText|result|sportModule|metrics|diary|quality)\.[a-zA-Z_]+(?:\.[a-zA-Z_]+)*|\{\{\w+\}\}|NaN|undefined/g)) funde.push(`${wer} ${pfad}: ${m[0]}`)
        if (pfad === '/profil') {
          const texte = JSON.parse(readFileSync(`src/i18n/${sprache}.extra.json`, 'utf8')).formulaText
          for (const k of VORLAEUFIG) if (!text.includes(texte[k].formula) || !text.includes(texte[k].note)) funde.push(`${wer} /profil: ${k} fehlt in ${sprache}`)
        } else if (sprache !== 'de') for (const m of text.matchAll(/.{0,40}\b(?:Ruhetag|Wochenlast|Einheit|nicht|Gültigkeit\w*|Kritik|Läufe|höchstens)\b.{0,40}/g)) funde.push(`${wer} ${pfad}: deutsch «${m[0]}»`)
      }
    }
    expect(funde).toEqual([])
  })
}

for (const thema of ['light', 'dark'] as const) {
  test(`axe und Aufnahme, ${thema}`, async ({ page }) => {
    await team(page)
    await page.evaluate((t) => localStorage.setItem('kydon.theme', t), thema)
    mkdirSync(BILDER, { recursive: true })
    const funde: string[] = []
    for (const pfad of ['/belastung', '/cockpit', '/sportmodul']) {
      await page.goto(pfad)
      await expect(page.locator('main h1').first()).toBeVisible()
      await page.waitForTimeout(700)
      const auf = haupt(page).locator('details > summary')
      for (let i = 0; i < (await auf.count()); i++) await auf.nth(i).click()
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      funde.push(...r.violations.map((v) => `${pfad}: ${v.id} ×${v.nodes.length} ${v.nodes[0].target}`))
      await page.screenshot({ path: `${BILDER}/${thema}${pfad.replaceAll('/', '-')}.png`, fullPage: true })
    }
    expect(funde).toEqual([])
  })
}
