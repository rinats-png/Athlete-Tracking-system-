import { expect, test, type Page } from '@playwright/test'
import { confirmationOf } from '../src/domain/change'
import { kindOfEntry } from '../src/domain/evaluation'
import { recommendations } from '../src/domain/insights'
import { staerkenProfil, type Aussage } from '../src/domain/staerken'
import { REFERENCES } from '../src/data/references'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { withReference } from './referenceFixture'

/**
 * Unabhängige Prüfung STK-U der Stärken- und Schwächenanalyse, eigene Fälle.
 * Die Fälle beschreiben das SOLL. Was mit «Befund» beginnt, war am zuerst
 * geprüften Stand 2ea79129 rot. Befund 1 bleibt rot, bis «Veränderung hält an»
 * (`heldChange`, Zweig cloud/b-gestuetzt) übernommen und hier angeschlossen ist.
 */

const HEUTE = new Date('2026-05-01T12:00:00Z')
const TAGE = ['2026-01-10', '2026-02-01', '2026-02-20', '2026-03-10', '2026-04-01', '2026-04-20']
const m = (testSlug: string, tag: string, score: number | null, over: Record<string, unknown> = {}): StoredResult =>
  ({
    id: `${testSlug}-${tag}`, testSlug, performedAt: `${tag}T12:00:00.000Z`, createdAt: `${tag}T12:00:00.000Z`, values: {}, metrics: {}, score,
    bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, ...over,
  }) as unknown as StoredResult
const reihe = (slug: string, werte: number[]) => werte.map((w, i) => m(slug, TAGE[i], w))
const profil = (over: Record<string, unknown> = {}) => ({ sex: 'male', birthDate: '1996-01-01', disciplineId: null, testGoals: {}, ...over }) as unknown as StoredAthlete['profile']
const lies = (results: StoredResult[], over: Record<string, unknown> = {}) => staerkenProfil({ profile: profil(over), results }, HEUTE)
const kurz = (l: Aussage[]) => l.map((a) => `${a.grundlage}:${a.art}`)

test.describe('Rechnung', () => {
  test('Messfehlergrenze von Hand: 150, 151, 149, 150 → s = 1, df = 2,25, Grenze 4,39 kg', () => {
    const basis = [150, 151, 149, 150]
    for (const [wert, art] of [[145.5, 'moeglichkeit'], [145.7, 'unveraendert'], [154.3, 'unveraendert'], [154.5, 'fortschritt']] as const) {
      const p = lies(reihe('back_squat_1rm', [...basis, wert]))
      expect([...p.moeglichkeiten, ...p.fortschritte, ...p.verlauf].map((a) => a.art), String(wert)).toEqual([art])
      expect(p.staerken).toEqual([])
    }
  })

  test('weniger ist besser: langsamerer Sprint ist Möglichkeit, schnellerer Fortschritt', () => {
    expect(kurz(lies(reihe('sprint_30m', [4.2, 4.22, 4.19, 4.21, 4.6])).moeglichkeiten)).toEqual(['entwicklung:moeglichkeit'])
    expect(kurz(lies(reihe('sprint_30m', [4.2, 4.22, 4.19, 4.21, 3.8])).fortschritte)).toEqual(['entwicklung:fortschritt'])
  })

  test('zwei bis vier Messungen: nie ein Urteil', () => {
    for (const werte of [[150, 100], [150, 151, 100], [150, 151, 149, 100]]) {
      const p = lies(reihe('back_squat_1rm', werte))
      expect(kurz(p.verlauf)).toEqual(['entwicklung:ohne_urteil'])
      expect([...p.staerken, ...p.moeglichkeiten, ...p.fortschritte]).toEqual([])
    }
  })

  test('Grundlagen bleiben getrennt: Ziel und Entwicklung stehen nebeneinander, nichts wird verrechnet', () => {
    // Der Ausgangswert liegt unter dem Ziel: ein von Anfang an erfülltes Ziel zählt nicht (Befund 5).
    const erreicht = lies(reihe('back_squat_1rm', [150, 151, 149, 150, 170]), { testGoals: { back_squat_1rm: 160 } })
    expect(kurz(erreicht.staerken)).toEqual(['ziel:staerke'])
    expect(kurz(erreicht.fortschritte)).toEqual(['entwicklung:fortschritt'])
    expect(erreicht.moeglichkeiten).toEqual([])
    const gesunken = lies(reihe('back_squat_1rm', [150, 151, 149, 150, 120]), { testGoals: { back_squat_1rm: 160 } })
    expect(kurz(gesunken.moeglichkeiten).sort()).toEqual(['entwicklung:moeglichkeit', 'ziel:moeglichkeit'])
    expect(gesunken.staerken).toEqual([])
  })

  test('Gruppe: Etikett nur aus einer Norm, in beiden Richtungen; der Bestand hat keine Norm', () => {
    expect(REFERENCES.length).toBeGreaterThan(0)
    expect(REFERENCES.filter((e) => kindOfEntry(e) === 'norm')).toEqual([])
    const verteilung = { testSlug: 'sprint_30m', metricKey: 'durationSeconds', method: 'percentiles', values: [5.2, 5, 4.8, 4.6, 4.4, 4.2, 4], percentileAnchors: [5, 10, 25, 50, 75, 90, 95], disciplineIds: undefined } as const
    const lage = (zeit: number, extra: Record<string, unknown>) =>
      withReference({ ...verteilung, ...extra } as never, () => {
        const p = lies([m('sprint_30m', '2026-04-20', zeit, { values: { durationSeconds: zeit } })])
        return kurz([...p.staerken, ...p.moeglichkeiten, ...p.lagen])
      })
    expect(lage(4.1, { normative: true })).toEqual(['vergleich:staerke'])
    expect(lage(4.9, { normative: true })).toEqual(['vergleich:moeglichkeit'])
    expect(lage(4.5, { normative: true })).toEqual(['vergleich:lage'])
    for (const extra of [{}, { normative: true, quality: 'C' }, { orientationOnly: true }]) {
      expect(lage(4.1, extra)).toEqual(['vergleich:lage'])
      expect(lage(4.9, extra)).toEqual(['vergleich:lage'])
    }
  })

  test('Anforderung: ungemessen oder zu alt ist nie Schwäche', () => {
    const leer = lies([], { disciplineId: 'judo' })
    expect(leer.offen.length).toBeGreaterThan(0)
    expect([...leer.staerken, ...leer.moeglichkeiten]).toEqual([])
  })

  test('Befund 1: ein von der nächsten Messung bestätigter Rückgang heisst nicht «keine Veränderung»', () => {
    const results = reihe('back_squat_1rm', [150, 151, 149, 150, 120, 121])
    expect(confirmationOf(results, results[4])).toBe('confirmed')
    const p = lies(results)
    expect(kurz(p.verlauf)).not.toContain('entwicklung:unveraendert')
  })

  test('Befund 5: ein schon beim Ausgangswert erfülltes Ziel ist keine Stärke', () => {
    // Zielanzeige am Test: «Schon beim Ausgangswert erfüllt ist kein Erfolg» (GoalBlock.tsx).
    const p = lies(reihe('back_squat_1rm', [150, 130]), { testGoals: { back_squat_1rm: 100 } })
    expect(kurz(p.staerken)).toEqual([])
  })

  test('Befund 7: Empfehlung und Liste beruhen auf derselben neuesten Messung', () => {
    const results = [m('plank_hold', '2026-04-20', 90), m('plank_hold', '2026-04-25', null)]
    const testGoals = { plank_hold: 120 }
    expect(lies(results, { testGoals }).moeglichkeiten).toEqual([])
    expect(recommendations(results, profil({ testGoals }), HEUTE).filter((r) => r.kind === 'address_limiter')).toEqual([])
  })
})

/** Bestand mit Sprint langsamer, knapp verfehltem Zeitziel und einem Vergleich aus dem echten Bestand. */
async function bestand(page: Page, lang: string, trainer = false) {
  await page.setViewportSize({ width: 320, height: 700 })
  await openGuest(page)
  await page.evaluate(({ lang, trainer }) => {
    localStorage.setItem('kydon.locale', lang)
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const mess = (slug: string, tage: number, score: number, values: Record<string, number>, metrics: Record<string, number> = values) => {
      const at = new Date(Date.now() - tage * 864e5).toISOString()
      return {
        id: `${slug}-${tage}`, testSlug: slug, performedAt: at, createdAt: at, values, metrics, score, bodyWeightKg: 82, ageYears: 25, sex: 'male', assessmentId: null,
        attempts: [], attemptSelection: null, photo: null, protocol: { version: '1.0', method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
      }
    }
    const a = trainer ? { ...structuredClone(d.athletes[0]), id: 'pruef-2', isSelf: false, name: 'Prüfperson' } : d.athletes[0]
    a.profile = { ...a.profile, firstName: 'Prüfperson', sex: 'male', birthDate: `${new Date().getFullYear() - 25}-01-01`, disciplineId: 'judo', testGoals: { sprint_10m: 1.7 } }
    a.results = [
      ...[4.2, 4.22, 4.19, 4.21, 4.6].map((v, i) => mess('sprint_30m', 60 - i * 12, v, { durationSeconds: v })),
      mess('sprint_10m', 5, 1.704, { durationSeconds: 1.704 }),
      mess('grip_strength', 5, 48, { leftKg: 47, rightKg: 49, posture: 3 }, { grip_mean_kg: 48, grip_max_kg: 49 }),
    ]
    if (trainer) { d.role = 'coach'; d.athletes.push(a) }
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, { lang, trainer })
}

const WORTE = {
  de: { sinkt: /Gesunken/, rest: /Noch 0(,0+)?\s*s/, kurz: /30 m Sprint \(gesunken\)/ },
  fr: { sinkt: /En baisse/, rest: /reste 0(,0+)?\s*s/, kurz: /Sprint 30 m \(en baisse\)/ },
} as const

for (const lang of ['de', 'fr'] as const) {
  test.describe(`Bildschirm 320 px, ${lang}`, () => {
    test('kein Querrollen, keine rohen Schlüssel, jede Aussage mit Grundlage', async ({ page }) => {
      await bestand(page, lang)
      for (const pfad of ['/uebersicht', '/analyse', '/bericht']) {
        await page.goto(pfad, { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('aussage-entwicklung-moeglichkeit').first()).toBeVisible()
        await expect(page.locator('main')).not.toContainText(/staerken\.[a-z]/)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), pfad).toBeLessThanOrEqual(0)
      }
    })

    test('Befund 2: eine grössere Sprintzeit heisst nicht «gesunken»', async ({ page }) => {
      await bestand(page, lang)
      await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
      const zeile = page.getByTestId('aussage-entwicklung-moeglichkeit').first()
      await expect(zeile).toBeVisible()
      await expect(zeile).not.toContainText(WORTE[lang].sinkt)
    })

    test('Befund 3: der Hinweis nennt den Test statt eines Platzhalters', async ({ page }) => {
      await bestand(page, lang)
      await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
      const hinweis = page.locator('[data-rule="benchmark_gap"]').first()
      await expect(hinweis).toBeVisible()
      await expect(page.locator('main')).not.toContainText('{{')
    })

    test('Befund 4: kein offenes Ziel mit Abstand null', async ({ page }) => {
      await bestand(page, lang)
      await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
      const zeile = page.getByTestId('aussage-ziel-moeglichkeit').first()
      await expect(zeile).toBeVisible()
      await expect(zeile).not.toContainText(WORTE[lang].rest)
    })

    test('Befund 6: die Lage in einer Gruppe nennt die Quelle', async ({ page }) => {
      await bestand(page, lang)
      await page.goto('/analyse', { waitUntil: 'domcontentloaded' })
      const zeile = page.getByTestId('aussage-vergleich-lage').first()
      await expect(zeile).toBeVisible()
      await expect(zeile).toContainText(/doi\.org|\(\d{4}\)/)
    })

    test('Befund 2, Trainerliste: grössere Sprintzeit heisst nicht «gesunken»', async ({ page }) => {
      await bestand(page, lang, true)
      await page.goto('/trainer', { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toContainText('30 m')
      await expect(page.locator('main')).not.toContainText(WORTE[lang].kurz)
    })
  })
}
