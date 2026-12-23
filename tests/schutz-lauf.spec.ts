import { expect, test } from '@playwright/test'
import { findFinding, findInsights } from '../src/domain/runFinding'
import { easyPaceVisible } from '../src/domain/planMode'
import { computeRunMetrics, shiftDay } from '../src/domain/runMetrics'
import type { StoredActivity } from '../src/lib/store/localStore'
import { EXPERIMENTAL_ON, openDemo, readDict } from './helpers'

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
      for (const s of [r.finding.steady.text, r.insight.consistency.text, r.dash.week.ringsAlt, r.dash.week.ringsAltNoGoal]) {
        expect(s).toContain('{{hits}}')
        // Bei kurzem Bestand gibt es keine sechs Wochen.
        expect(s).toContain('{{weeks}}')
      }
      expect(r.dash.week.ringConsistency).not.toContain('6')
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
  // Heute ist der Tag nach dem letzten Lauf der Datei; Alter und Pausen zählen ab heute.
  await page.clock.setFixedTime(new Date('2026-09-07T12:00:00'))
  await openDemo(page)
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('runs-file').setInputFiles({ name: 'activities.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(), 'utf-8') })
  await page.getByTestId('runs-apply').click()
  const week = page.getByTestId('runs-week')
  await expect(week).toContainText('Wochen mit mindestens drei Läufen')
  await expect(week).not.toContainText('Wochenziel erreichst')
  // Ohne belegte Ruhetage keine Form, sondern der Grund.
  await expect(page.getByTestId('form-missing')).toBeVisible()
  await expect(page.getByTestId('runs-data')).toContainText('mit 50 Schlägen')
  // Nr. 224: ungeprüft, also nur mit dem Empfehlungsschalter (Regel 11).
  if (EXPERIMENTAL_ON) await expect(page.getByTestId('runs-pred')).toContainText(/nicht schneller als \d+:\d\d/)
  else await expect(page.getByTestId('runs-pred')).not.toContainText('nicht schneller als')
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

test('Nr. 224: lockeres Tempo nur in der Vorschau, bis der Betreiber entscheidet', () => {
  expect((['off', 'live', 'preview'] as const).map(easyPaceVisible)).toEqual([false, false, true])
})

test('Nr. 3 der Gegenprüfung: französisch duzt, deutsch schreibt «heißt»', () => {
  const fr = readDict('fr').runs
  for (const s of [fr.finding.steady.text, fr.dash.pred.easy, fr.dash.data.formula]) expect(s).not.toMatch(/\b(vous|votre|vos)\b/i)
  const de = readDict('de').runs
  for (const s of [de.dash.pred.easy, de.dash.form.note]) expect(s).not.toContain('heisst')
})

/** Je Woche ab Montag, 1. Juni 2026: Kilometer, verteilt auf drei Läufe; 0 = keine Einheit. */
function weeks(kms: number[], extra: StoredActivity[] = []): StoredActivity[] {
  const runs = kms.flatMap((k, w) =>
    k === 0 ? [] : [0, 2, 4].map((d) => ({ ...act(0), id: `w${w}-${d}`, day: shiftDay('2026-06-01', w * 7 + d), distanceM: (k * 1000) / 3, movingS: (k * 360) / 3, elapsedS: (k * 360) / 3 })),
  )
  return [...runs, ...extra]
}

test.describe('Kurzer Bestand: Wochen vor der ersten Einheit sind unbekannt, nicht null', () => {
  test('9 Läufe in 3 Wochen: kein Sprung, kein Wochenziel, «2 von 2»', () => {
    const m = computeRunMetrics(weeks([30, 30, 30]))!
    expect(m.jump).toBeNull()
    expect(m.weeklyGoal).toBeNull()
    expect(m.consistency.hitsLastSix).toBe(2)
    expect(m.consistency.weeksLastSix).toBe(2)
    expect(findInsights(m).find((x) => x.key === 'consistency')!.value).toEqual({ type: 'text', text: '2/2' })
  })

  test('ab zwei abgeschlossenen Wochen zählt der Sprung gegen die bekannten Vorwochen, das Wochenziel erst ab vier', () => {
    const lang = computeRunMetrics(weeks([30, 30, 30, 60, 3]))!
    expect(lang.jump).toMatchObject({ km: expect.closeTo(60, 6), pct: 100 })
    const kurz = computeRunMetrics(weeks([20, 60, 3]))!
    expect(kurz.jump).toMatchObject({ km: expect.closeTo(60, 6), pct: 200 })
    expect(kurz.weeklyGoal).toBeNull()
    expect(computeRunMetrics(weeks([60, 3]))!.jump).toBeNull()
    expect(computeRunMetrics(weeks([30, 30, 30, 3]))!.jump).toBeNull()
  })

  test('nur die laufende Woche: kein «0/0» und kein «0 von 0»', () => {
    const m = computeRunMetrics(weeks([3]))!
    expect(m.consistency.weeksLastSix).toBe(0)
    expect(findInsights(m).map((x) => x.key)).not.toContain('consistency')
    const f = findFinding({ ...m, jump: null, form: null, paceAtHr: null, intensity: { ...m.intensity, easyRuns12w: [], hardSessions12w: 0 } })
    expect(f.kind).toBe('steady')
    expect(f.numbers.map((n) => n.key)).not.toContain('weeksHit')
  })

  test('belegte Ruhewochen zählen als 0 und die Warnung bleibt; unbelegte sind kein Vergleich', () => {
    // Registerprüfung Teil M: eine Lücke ist keine Ruhe.
    const acts = weeks([30, 30, 0, 0, 40, 3])
    const ruhe = new Set(Array.from({ length: 14 }, (_, d) => shiftDay('2026-06-15', d)))
    const m = computeRunMetrics(acts, { restDays: ruhe })!
    expect(m.jump).toMatchObject({ km: expect.closeTo(40, 6), pct: 167 })
    expect(m.weeklyGoal).toBeCloseTo(17.5, 6)
    expect(m.consistency.weeksLastSix).toBe(5)
    const offen = computeRunMetrics(acts)!
    expect([offen.jump, offen.weeklyGoal]).toEqual([null, null])
  })

  test('der Bestand beginnt mit der ersten Einheit jeder Sportart', () => {
    const bike = { ...act(0), id: 'bike', sport: 'bike', day: '2026-06-02', gear: null } as StoredActivity
    const ruhe = new Set([7, 21].flatMap((ab) => Array.from({ length: 7 }, (_, d) => shiftDay('2026-06-01', ab + d))))
    const m = computeRunMetrics(weeks([0, 0, 30, 0, 40, 3], [bike]), { restDays: ruhe })!
    expect(m.jump).not.toBeNull()
    expect(m.weeklyGoal).not.toBeNull()
  })
})

test('Kurzer Bestand auf dem Bildschirm: kein Ziel, kein Sprung', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-21T12:00:00'))
  await openDemo(page)
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  const head = csv().split('\n')[0]
  const rows = [head, ...csv().split('\n').slice(1, 10)]
  await page.getByTestId('runs-file').setInputFiles({ name: 'activities.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n'), 'utf-8') })
  await page.getByTestId('runs-apply').click()
  const week = page.getByTestId('runs-week')
  await expect(week).toContainText('Noch kein Schnitt aus vier Wochen')
  await expect(week).toContainText('2/2')
  await expect(week).not.toContainText('/6')
  await expect(week.locator('svg[aria-label*="Schnitts der letzten vier Wochen"]')).toHaveCount(0)
})
