import { expect, test } from '@playwright/test'
import { findInsights } from '../src/domain/runFinding'
import { computeRunMetrics, shiftDay } from '../src/domain/runMetrics'
import type { StoredActivity } from '../src/lib/store/localStore'
import { openDemo, readDict } from './helpers'

/**
 * Belastung und Laufen (docs/forschung/schwellen/vorschlaege.md, Abschnitt 2:
 * Nr. 13, 64, 178, 223, 224). KYDON-Regeln, nicht wissenschaftlich geprüft.
 */

const LANGS = ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']
// Das alte Versprechen «Wochenziel erreicht» je Sprache.
const GOAL: Record<string, RegExp> = {
  de: /wochenziel|erreicht/i, en: /goal|\bhit\b|reached/i, es: /objetivo|cumpli/i, fr: /objectif|atteint/i,
  nl: /doel|gehaald/i, sv: /mål|nått|klarat/i, da: /mål|nået/i, nb: /mål|nådd/i,
}

test.describe('Texte in allen Sprachen', () => {
  for (const lang of LANGS) {
    test(`${lang}: Nr. 13 gezählt werden Läufe, kein Wochenziel`, () => {
      const r = readDict(lang).runs
      for (const s of [r.finding.steady.lead, r.finding.steady.accent, r.finding.steady.text, r.finding.num.weeksHit, r.dash.week.sub, r.dash.week.ringConsistency, r.insight.consistency.text])
        expect(s).not.toMatch(GOAL[lang])
      for (const s of [r.finding.steady.text, r.insight.consistency.text, r.dash.week.ringsAlt]) expect(s).toContain('{{hits}}')
      for (const s of [r.finding.num.weeksHit, r.dash.week.ringConsistency]) expect(s).toContain('3+')
    })

    test(`${lang}: Nr. 64, 178, 223, 224 als KYDON-Regel gekennzeichnet`, () => {
      const d = readDict(lang)
      const r = d.runs
      for (const s of [d.hints.noAdvice, r.insight.gear.text, r.dash.shoes.sub, r.dash.data.formula, r.dash.form.note, r.dash.pred.easy]) expect(s).toContain('KYDON')
      expect(r.insight.gear.text).not.toContain('800')
      expect(r.dash.shoes.sub).not.toContain('700')
      expect(r.dash.data.formula).toContain('50')
      // Nur noch die Bremse: die langsame Grenze entfällt.
      expect(r.dash.pred.easy).toContain('{{fast}}')
      expect(r.dash.pred.easy).not.toContain('{{slow}}')
      // Das angezeigte Wort für «Frisch» wird im Hinweis selbst eingeschränkt.
      expect(r.dash.form.note.toLowerCase()).toContain(r.dash.form.words.fresh.toLowerCase())
    })
  }
})

function act(i: number): StoredActivity {
  const day = shiftDay('2026-06-01', i * 2)
  return { id: `s${i}`, source: 'strava', startedAt: `${day}T07:00:00.000Z`, day, hour: 7, sport: 'run', name: 'Lauf', distanceM: 8000, movingS: 2880, elapsedS: 2880, avgHr: 140, maxHr: 180, elevM: 40, gear: 'Vomero', calories: null, cadence: null } as StoredActivity
}

test('Nr. 64: die Kilometerzahl eines Schuhs ist ein Hinweis, kein Beleg', () => {
  const m = computeRunMetrics(Array.from({ length: 40 }, (_, i) => act(i)))!
  expect(findInsights(m).find((x) => x.key === 'gear')!.basis).toBe('hint')
})

function csv(): string {
  const rows = ['Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Max Heart Rate,Activity Gear,Elapsed Time,Moving Time,Distance,Elevation Gain,Max Heart Rate,Average Heart Rate,Average Cadence,Calories']
  const months = ['Jun', 'Jul', 'Aug', 'Sep']
  let id = 1
  for (let w = 0; w < 14; w++)
    for (const d of [2, 4, 6]) {
      const date = new Date(Date.UTC(2026, 5, 1 + w * 7 + d))
      const km = d === 6 ? 14 : 8
      const s = km * 360
      rows.push(`${id++},"${months[date.getUTCMonth() - 5]} ${date.getUTCDate()}, 2026, 7:00:00 AM",Lauf,Run,${s},${km},180,Vomero,${s},${s},${km * 1000},60,180,145,84,600`)
    }
  return rows.join('\n')
}

test('Nr. 13, 64, 223, 224: die Laufauswertung sagt, was gezählt und angenommen wird', async ({ page }) => {
  await openDemo(page)
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('runs-file').setInputFiles({ name: 'activities.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(), 'utf-8') })
  await page.getByTestId('runs-apply').click()
  const week = page.getByTestId('runs-week')
  await expect(week).toContainText('Wochen mit mindestens drei Läufen')
  await expect(week).not.toContainText('Wochenziel erreichst')
  await expect(page.getByTestId('runs-form')).toContainText('ist keine Freigabe')
  await expect(page.getByTestId('runs-data')).toContainText('mit 50 Schlägen')
  await expect(page.getByTestId('runs-pred')).toContainText(/nicht schneller als \d+:\d\d/)
  await expect(page.getByTestId('runs-pred')).not.toContainText('Lockeres Tempo:')
  const shoes = page.getByTestId('runs-shoes')
  await expect(shoes).toContainText('Ab 600 km farbig markiert')
  // Nur noch der Balken, kein Strich bei 700 km.
  await expect(shoes.locator('li i')).toHaveCount(1)
})

test('Nr. 178: kein Hinweis ist keine Entwarnung', async ({ page }) => {
  await openDemo(page)
  await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Kein Hinweis ist keine Entwarnung.')).toBeVisible()
})
