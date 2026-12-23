import { expect, test, type Page } from '@playwright/test'
import { coachProof } from '../src/domain/coachProof'
import { changeSituation, countSituations, situationFacts, situationHeadline } from '../src/domain/changeSituation'
import { mondayBrief } from '../src/domain/mondayBrief'
import { emptyData } from '../src/lib/store/schema'
import type { StoredData, StoredResult } from '../src/lib/store/localStore'
import { yearReview } from '../src/domain/yearReview'
import { weeklyReport } from '../src/domain/weeklyReport'
import { buildPrompt, sanitizeFacts } from '../supabase/functions/_shared/phrase'
import { readDict } from './helpers'
import { messung, openStore, trainerDemo } from './trainerDemo'

/**
 * Die Lagen einer Veränderung (Regel 7): Rückgang belegt, innerhalb der
 * Schwankung, Schwankung noch unbekannt, kein Vergleich möglich. Keine davon
 * darf als «keine Veränderung» erscheinen ausser der zweiten.
 */

// Fester Tag: Jahreswechsel und Uhrzeit ändern nichts am Ergebnis.
const HEUTE = new Date('2026-06-15T12:00:00.000Z')
/** Reihe mit der letzten Messung von gestern, die davor je zehn Tage auseinander. */
const reihe = (slug: string, key: string, werte: number[]): StoredResult[] =>
  werte.map((v, i) => {
    const at = new Date(HEUTE.getTime() - (1 + (werte.length - 1 - i) * 10) * 86_400_000).toISOString()
    return { ...messung(slug, { [key]: v }, 0, `${slug}-${i}`), performedAt: at, createdAt: at }
  })

const cooper = (...w: number[]) => reihe('cooper_12min', 'distanceM', w)
const weit = (...w: number[]) => reihe('standing_broad_jump', 'distanceM', w)
const griff = (...w: number[]) => reihe('grip_strength', 'gripKg', w)

const RUECKGANG = () => cooper(2700, 2710, 2690, 2705, 2695, 2200)
const FORTSCHRITT = () => weit(2, 2.01, 1.99, 2, 2.01, 2.4)
const INNERHALB = () => cooper(2700, 2750, 2650, 2720, 2680, 2705)
const UNBEKANNT = () => griff(50, 45)
const ERSTE = () => reihe('plank_hold', 'durationSeconds', [90])

/** Fünf Messungen auf einem Gerät, die letzte auf einem anderen. */
const GERAETEWECHSEL = () => reihe('flying_sprint_20m', 'durationSeconds', [2.5, 2.51, 2.49, 2.5, 2.5, 2.9]).map((r, i) => ({ ...r, context: { ...r.context, equipment: i < 5 ? 'Gerät A' : 'Gerät B' } }))

const OFF = { remindersEnabled: false, reminderIntervalDays: {} }
const fakten = (results: StoredResult[]) => {
  const a = emptyData().athletes[0]
  return mondayBrief({ athlete: { profile: a.profile, results, workouts: [], diary: [] }, reminders: OFF }, HEUTE).facts
}
const schluessel = (results: StoredResult[]) => fakten(results).map((f) => f.key).filter((k) => !/^(form|load|loadNoBaseline|checkins|next.*)$/.test(k))

test.describe('Montagsbrief: jede Lage ein eigener Fakt', () => {
  test('belegter Rückgang wird genannt, nicht verneint', () => {
    expect(schluessel(RUECKGANG())).toEqual(['declined', 'changedOf'])
    expect(fakten(RUECKGANG()).find((f) => f.key === 'declined')!.params).toMatchObject({ slug: 'cooper_12min', unit: '%' })
    expect(fakten(RUECKGANG()).find((f) => f.key === 'changedOf')!.params).toEqual({ better: 0, worse: 1, count: 1 })
  })
  test('innerhalb, unbekannt, erste Messung und keine Messung sind vier verschiedene Aussagen', () => {
    expect(schluessel(INNERHALB())).toEqual(['allWithin'])
    expect(schluessel(UNBEKANNT())).toEqual(['variationUnknown'])
    expect(schluessel(ERSTE())).toEqual(['noComparison'])
    expect(schluessel([])).toEqual(['noFinding'])
  })
  test('alle Lagen in einer Woche stehen nebeneinander und gehen auf', () => {
    const alle = [...RUECKGANG(), ...FORTSCHRITT(), ...UNBEKANNT(), ...ERSTE()]
    expect(schluessel(alle)).toEqual(['finding', 'declined', 'changedOf', 'variationUnknown', 'noComparison'])
    const n = (k: string) => Number(fakten(alle).find((f) => f.key === k)!.params.count)
    expect(n('changedOf') + n('variationUnknown') + n('noComparison')).toBe(4)
  })
  test('der Bericht des Trainers nennt den Rückgang jedem Empfänger', () => {
    const a = emptyData().athletes[0]
    for (const to of ['athlete', 'parents', 'association'] as const) {
      const r = weeklyReport({ athlete: { profile: a.profile, results: RUECKGANG(), workouts: [], diary: [] }, reminders: OFF }, to, HEUTE)
      expect(r.facts.map((f) => f.key), to).toContain('declined')
    }
  })
  test('Server: die Fakten kommen durch, und offen heisst nicht «innerhalb»', () => {
    const f = fakten([...RUECKGANG(), ...UNBEKANNT(), ...ERSTE()])
    expect(sanitizeFacts(f)).toEqual(f)
    const { system } = buildPrompt('brief', 'de', f as never)
    expect(system).not.toMatch(/otherwise say the change is within measurement error/)
    expect(system).toMatch(/variationUnknown/)
    expect(system).toMatch(/noComparison/)
    expect(system).toMatch(/declined/)
  })
})

function bestand(results: StoredResult[]): StoredData {
  const d = trainerDemo()
  // Der erste Athlet des Bestands ist der gewählte; nur er trägt die Messungen.
  for (const a of d.athletes) a.results = a.id === d.activeAthleteId ? results : []
  return d
}

async function gemalt(page: Page) {
  await page.clock.setFixedTime(HEUTE)
  await page.addInitScript(() => {
    const w = window as unknown as { gemalt: string[] }
    w.gemalt = []
    const f = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, t: string, ...r: [number, number]) {
      w.gemalt.push(String(t))
      return f.call(this, t, ...r)
    }
  })
}
const karte = (page: Page) => page.evaluate(() => (window as unknown as { gemalt: string[] }).gemalt.join(' '))

const KEINE = /keine Veränderung über/i

test.describe('Bildschirme', () => {
  test('Rückgang: Woche, Brief, Jahr und Jahreskarte nennen ihn', async ({ page }) => {
    await gemalt(page)
    await openStore(page, bestand(RUECKGANG()))
    await page.goto('/woche')
    const woche = page.getByTestId('week-win')
    await expect(woche).toContainText('Cooper')
    await expect(woche).toContainText('Rückgang')
    await expect(woche).toContainText('Wiederholung')
    await expect(woche).not.toContainText(KEINE)
    await page.goto('/brief')
    const brief = page.getByTestId('brief-finding')
    await expect(brief).toContainText(/Cooper.*schlechter/)
    await expect(brief).toContainText('Wiederholung')
    await expect(brief).not.toContainText(KEINE)
    await page.goto('/analyse/jahr')
    const jahr = page.getByTestId('year-development')
    await expect(jahr).toContainText(/Rückgang.*Cooper/)
    await expect(jahr).toContainText('Wiederholung')
    await expect(jahr).not.toContainText(KEINE)
    await expect(jahr).not.toContainText('Bei keinem beurteilten Test')
    expect(await karte(page)).toMatch(/Rückgang/)
    expect(await karte(page)).not.toMatch(KEINE)
  })

  test('unbekannt, erste Messung, innerhalb: jede Seite sagt genau das', async ({ page }) => {
    await gemalt(page)
    await openStore(page, bestand(UNBEKANNT()))
    for (const [weg, id] of [['/woche', 'week-win'], ['/brief', 'brief-finding']] as const) {
      await page.goto(weg)
      await expect(page.getByTestId(id)).toContainText(/Schwankung noch unbekannt/)
      await expect(page.getByTestId(id)).not.toContainText(/keine Veränderung|Kein beurteilter/i)
    }
    await openStore(page, bestand(ERSTE()))
    for (const [weg, id] of [['/woche', 'week-win'], ['/brief', 'brief-finding'], ['/analyse/jahr', 'year-development']] as const) {
      await page.goto(weg)
      await expect(page.getByTestId(id)).toContainText(/kein Vergleich/i)
      await expect(page.getByTestId(id)).not.toContainText(/keine Veränderung|Kein beurteilter/i)
    }
    expect(await karte(page)).toMatch(/noch kein Vergleich möglich/)
    await openStore(page, bestand(INNERHALB()))
    for (const [weg, id] of [['/woche', 'week-win'], ['/brief', 'brief-finding']] as const) {
      await page.goto(weg)
      await expect(page.getByTestId(id)).toContainText('Kein beurteilter Test')
    }
  })

  test('Gerätewechsel: das Jahr nennt keinen Vergleich, keine Zahl und keinen falschen Grund', async ({ page }) => {
    const jahr = yearReview(GERAETEWECHSEL(), [], 2026)
    expect(jahr.changes).toEqual([])
    expect(jahr.situations).toMatchObject({ incomparable: 1, unknown: 0, total: 1 })
    await gemalt(page)
    await openStore(page, bestand(GERAETEWECHSEL()))
    await page.goto('/analyse/jahr')
    const k = page.getByTestId('year-development')
    await expect(k).toContainText(/kein Vergleich/i)
    await expect(k).not.toContainText(/mindestens fünf/)
    const gezeichnet = await karte(page)
    expect(gezeichnet).toMatch(/noch kein Vergleich möglich/)
    expect(gezeichnet).not.toMatch(/16,0|Schwankung noch unbekannt/)
  })

  test('nur die erste Messung des Jahres unter anderen Bedingungen: der belegte Rückgang danach steht im Jahr', async ({ page }) => {
    const versuche = reihe('standing_broad_jump', 'distanceM', [2.0, 2.1, 2.11, 2.09, 2.1, 2.11, 1.8]).map((r, i) => ({ ...r, attempts: Array.from({ length: i === 0 ? 2 : 5 }, () => r.values) }))
    const geraet = reihe('flying_sprint_20m', 'durationSeconds', [2.4, 2.5, 2.51, 2.49, 2.5, 2.5, 2.9]).map((r, i) => ({ ...r, context: { ...r.context, equipment: i === 0 ? 'Gerät A' : 'Gerät B' } }))
    for (const [liste, erste] of [[versuche, 2.1], [geraet, 2.5]] as const) {
      const jahr = yearReview(liste, [], 2026)
      expect(jahr.situations).toMatchObject({ drop: 1, incomparable: 0, total: 1 })
      // Verglichen wird ab der zweiten Messung, der ersten unter gleichen Bedingungen.
      expect(jahr.biggestDrop).toMatchObject({ first: erste, proven: true })
      const nachweis = coachProof([bestand(liste).athletes[0]], HEUTE)
      expect(nachweis).toMatchObject({ totalDrops: 1, totalUnknown: 0, totalCompared: 1 })
    }
    // Nur die letzte anders: der Test bleibt im Nachweis als «noch kein Urteil».
    const zuletzt = versuche.map((r, i) => ({ ...r, attempts: Array.from({ length: i === 6 ? 2 : 5 }, () => r.values) }))
    expect(coachProof([bestand(zuletzt).athletes[0]], HEUTE)).toMatchObject({ totalDrops: 0, totalUnknown: 1, totalCompared: 1 })
    expect(yearReview(zuletzt, [], 2026).situations).toMatchObject({ incomparable: 1, total: 1 })
    await gemalt(page)
    await openStore(page, bestand(versuche))
    await page.goto('/analyse/jahr')
    await expect(page.getByTestId('year-development')).not.toContainText(/kein Vergleich/i)
    await expect(page.getByTestId('year-development')).toContainText('Standweitsprung')
  })

  test('alle Lagen zusammen in einer Woche und auf der Jahreskarte', async ({ page }) => {
    await gemalt(page)
    await openStore(page, bestand([...RUECKGANG(), ...FORTSCHRITT(), ...UNBEKANNT(), ...ERSTE()]))
    for (const [weg, id] of [['/woche', 'week-win'], ['/brief', 'brief-finding']] as const) {
      await page.goto(weg)
      const k = page.getByTestId(id)
      for (const w of [/Cooper/, /Standweitsprung/, /besser: 1 von 2, schlechter: 1 von 2/, /Schwankung noch unbekannt/, /Kein Vergleich/]) await expect(k).toContainText(w)
      await expect(k).not.toContainText(/Kein beurteilter|keine Veränderung/i)
    }
    await page.goto('/analyse/jahr')
    await expect(page.getByTestId('year-development')).toContainText('Cooper')
    const k = await karte(page)
    expect(k).toMatch(/über die eigene Schwankung hinaus/)
    expect(k).toMatch(/Rückgang/)
  })

  test('Wochenbericht des Trainers nennt den Rückgang', async ({ page }) => {
    await page.clock.setFixedTime(HEUTE)
    await openStore(page, bestand(RUECKGANG()))
    await page.goto('/trainer/wochenbericht')
    const d = bestand([])
    await page.getByTestId('report-athlete').selectOption(d.activeAthleteId!)
    await expect(page.getByTestId('report-body')).toContainText(/Cooper.*schlechter/)
    await expect(page.getByTestId('report-body')).not.toContainText(KEINE)
  })

  test('Trainernachweis: eigene Spalte, und jede Zeile geht auf', async ({ page }) => {
    await page.clock.setFixedTime(HEUTE)
    const d = trainerDemo()
    d.athletes[0].results = [...RUECKGANG(), ...FORTSCHRITT(), ...UNBEKANNT()]
    const p = coachProof(d.athletes, HEUTE)
    expect(p.totalUnknown).toBeGreaterThan(0)
    await openStore(page, d)
    await page.goto('/trainer/nachweis')
    await expect(page.getByTestId('proof-stats')).toContainText('noch unbekannt')
    await expect(page.getByRole('columnheader', { name: 'noch unbekannt' })).toHaveCount(2)
    for (const id of ['proof-row', 'proof-test-row']) {
      const zeilen = page.getByTestId(id)
      expect(await zeilen.count()).toBeGreaterThan(0)
      for (const z of await zeilen.all()) {
        const [verglichen, ...rest] = (await z.getByRole('cell').allInnerTexts()).slice(0, 5).map(Number)
        expect(rest.reduce((a, b) => a + b, 0), id).toBe(verglichen)
      }
    }
  })
})

test('Zählung: die Lagen ergeben zusammen immer die Gesamtzahl, verneint wird nur bei lauter Beurteilten', () => {
  const alle = ['gain', 'drop', 'within', 'unknown', 'incomparable'] as const
  for (let n = 0; n < 5 ** 4; n++) {
    const s = Array.from({ length: n % 5 }, (_, i) => alle[Math.floor(n / 5 ** i) % 5])
    const c = countSituations(s)
    expect(c.gain + c.drop + c.within + c.unknown + c.incomparable).toBe(c.total)
    const h = situationHeadline(c)
    expect(h === 'changed').toBe(s.some((x) => x === 'gain' || x === 'drop'))
    expect(h === 'all_within').toBe(s.length > 0 && s.every((x) => x === 'within'))
    expect(situationFacts(c).filter((f) => f.key !== 'noFinding').reduce((a, f) => a + Number(f.params.count), 0)).toBe(c.total)
  }
  expect(changeSituation({ verdict: 'unknown_error', reason: 'too_few' })).toBe('unknown')
  expect(changeSituation({ verdict: 'unknown_error', reason: 'equipment' })).toBe('incomparable')
  expect(changeSituation({ verdict: 'unknown_error', reason: null })).toBe('incomparable')
  expect(changeSituation({ verdict: 'first', reason: null })).toBe('incomparable')
})

test('Texte: in jeder Sprache eigene Sätze je Lage', () => {
  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
    const c = readDict(lang).change ?? {}
    const s = ['within', 'unknown', 'incomparable', 'noResult', 'repeat'].map((k) => c[k])
    expect(s.every((x) => typeof x === 'string' && x.length > 10), lang).toBe(true)
    expect(new Set(s).size, lang).toBe(5)
  }
})
