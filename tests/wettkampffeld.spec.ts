import { expect, test, type Page } from '@playwright/test'
import { shownRank } from '../src/domain/rankDisplay'
import { readFileSync } from 'node:fs'
import { OPL_EINTRAEGE, klassengrenzen } from '../src/data/referenceBase/openpowerlifting'
import { pruefeReferenzbasis } from '../src/data/referenceBase/check'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { REFERENCES } from '../src/data/references'
import { readByAi } from '../src/data/referencesBase'
import { shownOf } from '../src/domain/groupSize'
import { sameProtocol } from '../src/domain/protocolMatch'
import { selectForResult, selectReferences, type SubjectContext } from '../src/domain/referenceSelection'
import { askedVariantFields, variantChange } from '../src/domain/testVariantEntry'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import type { PerformanceLevel } from '../src/types/domain'
import { openGuest, resetState } from './helpers'

/**
 * Kraftdreikampf aus OpenPowerlifting: nur Wettkampffeld, nie eine Stufe, ab
 * 120 Personen das Viertel innerhalb dieses Felds.
 * Gegen die gegengeprüfte Datei der Auswertung, unabhängig vom Übernahmeskript.
 */

interface Gruppe {
  test: string; kennzahl: string; geschlecht: 'm' | 'w'; alter_von: number; n: number; hausvorschlag: string; zurueck_grund: string | null
  merkmale: { wettkampfart: string; doping: string; gewichtsklasse?: string }
  bedingungen: string[]; [p: string]: unknown
}
const datei = JSON.parse(readFileSync(new URL('../docs/forschung/referenzdb/werte/openpowerlifting.json', import.meta.url), 'utf-8')) as { gruppen: Gruppe[] }
/** Fachlich freigegeben, mindestens 30 Personen. */
const frei = datei.gruppen.filter((g) => g.zurueck_grund === null)
const opl = REFERENCES.filter((e) => e.id?.startsWith('opl-'))

const RAHMEN = { reps: 1, liftEvent: 1, liftGear: 1, dopingTested: 1 }
const heber = (bodyWeightKg: number | null, over: Partial<SubjectContext> = {}, niveau: PerformanceLevel | null = null): SubjectContext => ({
  sex: 'male', ageYears: 25, disciplineIds: ['powerlifting'],
  mainSport: { disciplineId: 'powerlifting', performanceLevel: niveau, position: '', weightClass: '' },
  method: 'direct_1rm', protocolVersion: '1.0', bodyWeightKg, ...over,
})
const last = (kg: number, gewicht: number, over: Record<string, number> = {}) => ({ one_rm_kg: kg, relative_strength_bw: kg / gewicht, ...RAHMEN, ...over })

test.describe('Bestand', () => {
  test('jede Zahl steht so in der Auswertung, und nur, was die Personenzahl erlaubt', () => {
    expect(frei).toHaveLength(801)
    expect(opl).toHaveLength(400)
    for (const e of opl) {
      const [von, r] = [e.ageMin, e.requires!]
      const klasse = !r.bodyWeightKg ? undefined : r.bodyWeightKg.upTo == null ? `${r.bodyWeightKg.above}+` : `-${r.bodyWeightKg.upTo}`
      const treffer = frei.filter((g) =>
        g.test === e.testSlug && g.kennzahl === (klasse ? 'last' : 'last_je_koerpergewicht') && g.geschlecht === (e.sex === 'male' ? 'm' : 'w') && g.alter_von === von &&
        g.merkmale.gewichtsklasse === klasse && g.merkmale.wettkampfart === (r.values!.liftEvent === 1 ? 'dreikampf' : 'einzel') &&
        g.merkmale.doping === (r.values!.dopingTested === 1 ? 'geprueft' : 'nicht_vermerkt'))
      expect(treffer, e.id).toHaveLength(1)
      const [g] = treffer
      // Die Grenzen des Betreibers, hier ausgeschrieben statt aus dem Produktcode.
      const erlaubt = g.n >= 400 ? [5, 10, 25, 50, 75, 90, 95] : g.n >= 200 ? [10, 25, 50, 75, 90] : g.n >= 120 ? [25, 50, 75] : null
      const mitte = g.p50 ?? (g.orientierung as { median: number }).median
      if (erlaubt) {
        expect(e.percentileAnchors, e.id).toEqual(erlaubt)
        expect(e.values, e.id).toEqual(erlaubt.map((p) => g[`p${p}`]))
      }
      expect(shownOf(e)!.center, e.id).toEqual({ kind: 'median', value: mitte })
      expect(shownOf(e)!.percentiles.map((x) => x.p), e.id).toEqual(erlaubt ?? [])
      // Unter 120 Personen gehört das Intervall des Medians dazu, darüber steht es nicht am Eintrag.
      const intervall = g.n >= 120 ? undefined : g.n >= 50 ? (g.ki95 as { p50: number[] }).p50 : (g.orientierung as { ki95: number[] }).ki95
      expect(e.medianCi, e.id).toEqual(intervall)
      expect([e.source.n, e.ageMax], e.id).toEqual([g.n, von + 9])
      expect(g.n, e.id).toBeGreaterThanOrEqual(30)
      const satz = g.bedingungen.find((b) => /Bei \d+ von 100 Starts/.test(b))!
      const prozent = satz.match(/Bei (\d+) von 100/)![1]
      expect(e.protocolNote!.de, e.id).toContain(`Bei ${prozent} von 100 Starts fehlt das Alter`)
      expect(e.protocolNote!.de.includes('hoben sie weniger'), e.id).toBe(satz.includes('hoben sie weniger'))
    }
  })

  test('Männer 70 bis 79 bis 59 kg: nach der Bereinigung doppelter Namen nur kleine Stichprobe', () => {
    const gruppe = opl.filter((e) => /_male_dreikampf_geprueft_-59-70$/.test(e.id!))
    expect(gruppe.map((e) => [e.testSlug, e.source.n, shownOf(e)!.tier])).toEqual(
      ['back_squat_1rm', 'bench_press_1rm', 'deadlift_1rm'].map((slug) => [slug, 48, 'orientation']))
  })

  test('nie eine Stufe, immer als Wettkampffeld, eigene Auswertung und gemeinfrei gekennzeichnet', () => {
    for (const e of opl) {
      expect(e.orientationOnly, e.id).toBe(true)
      expect(e.disciplineIds, e.id).toEqual(['powerlifting'])
      expect(e.source.license, e.id).toBe('public_domain')
      expect(e.cohortLabel.de, e.id).toContain('Wettkampffeld')
      expect(e.protocolNote!.de, e.id).toMatch(/^Nur Wettkampffeld, nicht die Allgemeinheit/)
      expect(e.protocolNote!.de, e.id).toContain('Eigene Auswertung von KYDON')
      expect(readByAi(e), e.id).toBe(false)
    }
  })

  test('Klassen gelten nach gewogenem Gewicht: Untergrenze ausschliesslich, Obergrenze einschliesslich', () => {
    expect(klassengrenzen('m', '-83')).toEqual({ ueber: 74, bis: 83 })
    expect(klassengrenzen('w', '-47')).toEqual({ ueber: 43, bis: 47 })
    expect(klassengrenzen('w', '84+')).toEqual({ ueber: 84, bis: null })
  })

  test('die Basisprüfung verlangt Kennzeichnung, Personenzahl und Alter am Messtag', () => {
    const mit = (aendern: (e: (typeof OPL_EINTRAEGE)[number]) => void) => {
      const e = structuredClone(OPL_EINTRAEGE[0])
      aendern(e)
      return pruefeReferenzbasis({ ...REFERENZBASIS, eintraege: [e], fundstellen: [] }).join('\n')
    }
    expect(mit(() => {})).toBe('')
    expect(mit((e) => { delete e.herkunft })).toContain('eigene Auswertung')
    expect(mit((e) => { e.nutzung.art = 'cc_by' })).toContain('eigene Auswertung')
    expect(mit((e) => { e.n = null })).toContain('ohne Personenzahl')
    for (const hinweis of [null, 'Männer eines Vereins.', 'Das Niveau hat KYDON zugeordnet.']) {
      expect(mit((e) => { e.verfahren.protokollhinweis = hinweis }), String(hinweis)).toContain('der Hinweis nennt sie nicht')
    }
    expect(mit((e) => { e.herkunft!.altersregel = 'jahrgang' })).toContain('Jahrgang')
    expect(mit((e) => { e.koerpergewichtKg = { ueber: 83, bis: 74 } })).toContain('verdreht')
  })
})

test.describe('Auswahl', () => {
  const squat = (person: SubjectContext, values: Record<string, number>) => selectReferences('back_squat_1rm', values, person)

  test('vollständige Wettkampfangaben: genau ein Vergleich, in der Gewichtsklasse, ohne Stufe', () => {
    const sel = squat(heber(83), last(200, 83))
    expect(sel.all.map((c) => c.ruleId)).toEqual(['opl-back_squat_1rm_male_dreikampf_geprueft_-83-20'])
    expect([sel.primary, sel.percentile, sel.gap]).toEqual([null, null, 'field_only'])
    expect(sel.all[0].comparison.orientationPercentile).toEqual(expect.any(Number))
    expect(shownRank(sel.all[0].comparison).quarters.length).toBeGreaterThanOrEqual(1)
    expect(sel.all[0].level).toBeNull()
  })

  test('das Körpergewicht der Messung entscheidet, nicht der Name der Klasse im Profil', () => {
    const klasse = (kg: number) => squat(heber(kg, { mainSport: { disciplineId: 'powerlifting', performanceLevel: null, position: '', weightClass: '-83' } }), last(200, kg)).all[0]?.ruleId
    expect(klasse(74)).toContain('_-74-')
    expect(klasse(74.1)).toContain('_-83-')
    expect(klasse(120.5)).toContain('_120+-')
    // Unter 53 kg steht keine Klasse im Bestand: dann alle Klassen zusammen, je kg Körpergewicht.
    expect(klasse(52)).toBe('opl-back_squat_1rm_male_dreikampf_geprueft-20')
  })

  test('fehlt eine Angabe oder ist es Training, gibt es keinen Wettkampfvergleich', () => {
    for (const weg of ['liftEvent', 'liftGear', 'dopingTested']) {
      const { [weg]: _, ...values } = last(200, 83) as Record<string, number>
      const sel = squat(heber(83, {}, 'recreational'), values)
      expect([weg, sel.all.length, sel.gap]).toEqual([weg, 0, 'no_variant'])
    }
    for (const over of [{ liftEvent: 3 }, { liftGear: 2 }] as Record<string, number>[]) expect(squat(heber(83), last(200, 83, over)).all).toEqual([])
    expect(squat(heber(83), last(200, 83, { reps: 3 })).all).toEqual([])
    // Ausserhalb der belegten Alter und für andere Sportarten: nichts.
    for (const ageYears of [19, 80]) expect(squat(heber(83, { ageYears }), last(200, 83)).all).toEqual([])
    expect(squat(heber(83, { disciplineIds: ['handball'] }), last(200, 83)).all).toEqual([])
  })

  test('van den Hoek steht nicht mehr daneben: auch auf Wettkampfniveau nur die Gruppe mit einzeln gezählten Personen', () => {
    const sel = squat(heber(83, {}, 'competitive'), last(200, 83))
    expect(sel.all.map((c) => c.ruleId)).toEqual(['opl-back_squat_1rm_male_dreikampf_geprueft_-83-20'])
    expect(sel.primary).toBeNull()
  })

  test('mit Kniebandagen oder Stützanzug gibt es auch keine Stufe: alle Vergleichswerte sind ohne gehoben', () => {
    const sel = squat(heber(83, {}, 'competitive'), last(260, 83, { liftGear: 2 }))
    expect([sel.all, sel.primary, sel.gap]).toEqual([[], null, 'other_variant'])
  })

  test('über einem gespeicherten Ergebnis zählt dessen Körpergewicht', () => {
    const r = {
      id: 'r', testSlug: 'back_squat_1rm', performedAt: '2026-12-01T09:00:00.000Z', values: { loadKg: 200, ...RAHMEN }, metrics: { one_rm_kg: 200, relative_strength_bw: 2.41 }, score: 200,
      protocol: { version: '1.0', method: 'direct_1rm', tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
      context: { surface: '', equipment: '', timeOfDay: null }, bodyWeightKg: 83, ageYears: 25, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null, createdAt: '2026-12-01T09:00:00.000Z',
    } as unknown as StoredResult
    const kontext = { sex: 'male' as const, birthDate: '2001-01-01', disciplineIds: ['powerlifting'] }
    expect(selectForResult(r, kontext).all[0].ruleId).toContain('_-83-')
    // Die Dopingwertung beschreibt die Vergleichsgruppe, nicht den Versuch: sie trennt den Verlauf nicht.
    expect(sameProtocol(r, { ...r, id: 's', values: { ...r.values, dopingTested: 2 } })).toBe(true)
    expect(sameProtocol(r, { ...r, id: 's', values: { ...r.values, liftGear: 2 } })).toBe(false)
  })
})

test('Ausrüstung und Dopingwertung werden nur bei Wettkampf gefragt und sonst geleert', () => {
  const felder = (values: Record<string, number>) => askedVariantFields('back_squat_1rm', values).map((f) => f.key)
  expect(felder({})).toEqual(['liftEvent'])
  expect(felder({ liftEvent: 3 })).toEqual(['liftEvent'])
  expect(felder({ liftEvent: 1 })).toEqual(['liftEvent', 'liftGear', 'dopingTested'])
  expect(variantChange('back_squat_1rm', { liftEvent: 1, liftGear: 2, dopingTested: 1 }, 'liftEvent', 3)).toEqual({ liftEvent: 3, liftGear: null, dopingTested: null })
  expect(variantChange('back_squat_1rm', { liftEvent: 1, liftGear: 2 }, 'dopingTested', 1)).toEqual({ dopingTested: 1 })
})

async function vorbereiten(page: Page) {
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { sex: 'male', birthDate: '1996-01-01', disciplineId: 'powerlifting', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' })
  data.athletes[0].biometrics = [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: 83, createdAt: '2026-01-01T08:00:00.000Z' }] as never
  await resetState(page)
  await openGuest(page)
  await page.evaluate((d) => localStorage.setItem('kydon.data.v1', d), JSON.stringify(data))
}

test('Oberfläche: Wettkampf angeben, speichern, Vergleich mit Hinweis und ohne Stufe', async ({ page }) => {
  await vorbereiten(page)
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/tests/back_squat_1rm')
  await expect(page.getByTestId('variant-liftEvent')).toBeVisible()
  await expect(page.getByTestId('variant-liftGear')).toHaveCount(0)
  await page.getByTestId('variant-liftEvent').selectOption('1')
  await page.getByTestId('variant-liftGear').selectOption('1')
  await page.getByTestId('variant-dopingTested').selectOption('1')
  const felder = page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]')
  await felder.nth(0).fill('200')
  await felder.nth(1).fill('1')
  await page.getByRole('button', { name: /speichern/i }).first().click()
  await page.waitForURL('**/ergebnis/**')
  await expect(page.locator('main')).toContainText('Wettkampffeld Kraftdreikampf, Raw, dopinggeprüft, über 74 bis 83 kg')
  // Der Vergleich steht im Entwicklungsblock und in der Liste der Gruppen, beide Male derselbe und mit Hinweis.
  const hinweise = await page.getByTestId('orientation-note').allTextContents()
  expect(hinweise.length).toBeGreaterThan(0)
  expect(new Set(hinweise).size).toBe(1)
  expect(hinweise[0]).toContain('nicht die Allgemeinheit')
  await expect(page.locator('main')).toContainText('innerhalb des Wettkampffelds')
  await expect(page.getByTestId('result-variant')).toContainText('Dopinggeprüfte Kategorie')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
