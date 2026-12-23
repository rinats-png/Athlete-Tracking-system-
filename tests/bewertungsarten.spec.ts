import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { REFERENCES } from '../src/data/references'
import type { ReferenceEntry } from '../src/data/referenceModel'
import { COMPARISON_LIMITS, comparisonKindsOf, comparisonLimitKey, evaluateResult, evaluationGapKey, kindOfEntry, rankInterval, type ComparisonEvaluation, type EvaluationOptions } from '../src/domain/evaluation'
import { PROTOCOL_DEVIATIONS, protocolAssumed, protocolDeviationKey } from '../src/domain/protocolDeviation'
import { shownRank } from '../src/domain/rankDisplay'
import type { RatingContext } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { withReference } from './referenceFixture'

/**
 * Die fünf Auswertungsarten eines Ergebnisses (docs/BEWERTUNGSARCHITEKTUR.md),
 * reine Rechnung (KYDON_NO_SERVER=1 reicht). Normzahlen sind erfunden, wo sie
 * nicht ausdrücklich aus dem Bestand kommen.
 */

const DAY = 86_400_000
const START = Date.UTC(2026, 0, 5, 10)
const CMJ = 'countermovement_jump'
/** Ein Test ohne jeden Eintrag im Bestand, damit nur der erfundene zählt. */
const LEER = 'sprint_30m'
const LEER_KEY = 'durationSeconds'

/** Ohne Pflichteingaben liesse sich nichts vergleichen. */
const pflicht = (slug: string): Record<string, number> => ({
  ...Object.fromEntries((TEST_CATALOG.find((t) => t.slug === slug)?.fields ?? []).filter((f) => f.required).map((f) => [f.key, f.min ?? 1])),
  ...(slug === 'brick_bike_run' ? { durationSeconds: 3600, runDistanceM: 5000 } : {}),
  // Die Summe der 10RM wird nur mit benanntem Übungspaar verglichen.
  ...(slug === 'strength_10rm' ? { squatExercise: 1, pressExercise: 1 } : {}),
})

const ergebnis = (slug: string, score: number | null, i = 0, over: Partial<StoredResult> = {}) =>
  ({
    id: `${slug}-${i}`, testSlug: slug, performedAt: new Date(START + i * 30 * DAY).toISOString(), values: {}, metrics: {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: '1.0', method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null, createdAt: '2026-01-01T10:00:00.000Z', ...over,
  }) as unknown as StoredResult
const reihe = (slug: string, werte: number[], over: (i: number) => Partial<StoredResult> = () => ({})) => werte.map((w, i) => ergebnis(slug, w, i, over(i)))

const PERSON: RatingContext = { sex: 'male', birthDate: '2000-06-01', disciplineIds: ['mma'] }
const werte = (rs: StoredResult[], over: Partial<EvaluationOptions> = {}, r = rs[rs.length - 1]) => evaluateResult(rs, r, { context: PERSON, ...over })
const quelle = (n: number | null) => ({ study: 'Erfundener Eintrag für die Prüfung', n, license: 'published_values' as const })
type Eintrag = Parameters<typeof withReference>[0]
const VERTEILUNG: Eintrag = { testSlug: LEER, metricKey: LEER_KEY, method: 'percentiles', values: [5.2, 5, 4.8, 4.6, 4.4, 4.2, 4], percentileAnchors: [5, 10, 25, 50, 75, 90, 95], normative: true }
const messung = (zeit: number) => [ergebnis(LEER, zeit, 0, { values: { [LEER_KEY]: zeit } })]
const mit = (e: Partial<ReferenceEntry>, zeit = 4.5, person = PERSON) => withReference({ ...VERTEILUNG, ...e } as Eintrag, () => werte(messung(zeit), { context: person }))
const erste = <K extends 'norm' | 'empirical' | 'orientation'>(x: ComparisonEvaluation<K>[] | { reason: string }) => {
  if (!Array.isArray(x)) throw new Error(`nicht verfügbar: ${x.reason}`)
  return x[0]
}

test.describe('Fremdvergleich: jede Gruppe gehört zu genau einer Art', () => {
  test('geprüfte Verteilung bei passendem Protokoll ist eine Norm, mit Stufe', () => {
    const e = mit({})
    const n = erste(e.norm)
    expect(n.place).toMatchObject({ range: { from: 50, to: 75 } })
    expect(n.level).toBe('good')
    expect(n.limits).toEqual([])
    expect(e.empirical).toEqual({ kind: 'empirical', available: false, reason: 'no_dataset' })
    expect(e.orientation).toEqual({ kind: 'orientation', available: false, reason: 'no_reference' })
  })

  test('Wettkampffeld ist ein empirischer Vergleich, nie eine Norm und nie mit Stufe', () => {
    const e = mit({ orientationOnly: true, fieldRanking: true })
    const f = erste(e.empirical)
    expect(f).toMatchObject({ level: null, place: { quarters: [3] }, limits: ['competition_field'] })
    expect(e.norm).toMatchObject({ available: false, reason: 'field_only' })
  })

  test('viele Personen machen keine Norm: ohne Normanspruch der Quelle empirisch und ohne Stufe', () => {
    const e = mit({ normative: undefined, source: quelle(5000) })
    expect(erste(e.empirical)).toMatchObject({ level: null, group: { persons: 5000 } })
    expect(e.norm).toMatchObject({ available: false })
  })

  test('Verteilung geringer Güte ist keine Norm und trägt hier keine Stufe', () => {
    const e = mit({ quality: 'C' })
    expect(erste(e.empirical)).toMatchObject({ level: null, limits: ['low_source_quality'] })
    expect(Array.isArray(e.norm)).toBe(false)
  })

  test('abweichendes Protokoll: Orientierung zwischen zwei Marken, ohne Stufe', () => {
    const e = mit({ orientationOnly: true })
    const o = erste(e.orientation)
    expect(o.place).toMatchObject({ range: { from: 50, to: 75 } })
    expect(o).toMatchObject({ level: null, limits: ['protocol_differs'] })
    expect(e.norm).toMatchObject({ available: false, reason: 'orientation_only' })
  })

  test('Mittel mit Streuung ergibt keinen Rang', () => {
    for (const method of ['mean', 'mean_sd'] as const) {
      const o = erste(mit({ method, values: undefined, percentileAnchors: undefined, mean: 5, sd: 0.2 }).orientation)
      expect(o.place).toMatchObject({ center: { kind: 'mean', value: 5 } })
      expect(o.level).toBeNull()
      expect(o.limits).toContain('center_only')
    }
  })

  test('Gruppengrössen: 29 nichts, 30 Mittelpunkt, 50 Abstand, 120 Viertel, 200 zwischen den Marken', () => {
    expect(mit({ source: quelle(29) }).norm).toMatchObject({ available: false })
    expect(mit({ source: quelle(null) }).norm).toMatchObject({ available: false })
    expect(erste(mit({ source: quelle(30) }).norm)).toMatchObject({ limits: ['small_sample'], place: { percentFromCenter: null } })
    expect(erste(mit({ source: quelle(50) }).norm).place.percentFromCenter).toBeCloseTo(((4.6 - 4.5) / 4.6) * 100, 6)
    expect(erste(mit({ source: quelle(120) }).norm)).toMatchObject({ place: { range: { from: 50, to: 75 } }, level: null, limits: ['coarse_rank'] })
    expect(erste(mit({ source: quelle(200) }, 4.3).norm)).toMatchObject({ place: { range: { from: 75, to: 90 } }, limits: [] })
    // Auf einer Marke lässt sich nicht sagen, auf welcher Seite der Wert liegt: beide Seiten.
    const marke = erste(mit({ source: quelle(200) }, 4.6).norm).place
    expect(marke.range).toEqual({ from: 25, to: 75 })
  })

  test('ausserhalb der belegten Reihe: Bereich, kein Rang', () => {
    expect(erste(mit({}, 3.6).norm)).toMatchObject({ place: { range: { from: 95, to: null } }, level: null, limits: ['outside_range'] })
  })

  test('die Art hängt an der Quelle, nie an der Zahl der Personen', () => {
    for (const [e, art] of [[{}, 'norm'], [{ normative: undefined }, 'empirical'], [{ fieldRanking: true, orientationOnly: true }, 'empirical'], [{ orientationOnly: true }, 'orientation']] as const) {
      for (const n of [30, 60, 150, 250, 5000]) expect(kindOfEntry({ ...VERTEILUNG, quality: 'A', ...e, source: quelle(n) } as ReferenceEntry), `${art} ${n}`).toBe(art)
    }
  })

  test('Schlüssel: andere Studie, anderes Geschlecht, Alter, Gewicht oder andere Sorte Zahl heisst anderer Schlüssel', () => {
    const o = { orientationOnly: true } as const
    const key = (e: Partial<ReferenceEntry>) => erste(mit({ ...o, ...e }, 4.5, { ...PERSON }).orientation).basisKey
    const alle = [
      key({}), key({ source: { ...quelle(500), study: 'Andere Studie' } }), key({ sex: 'all' }), key({ ageMin: 20, ageMax: 29 }),
      key({ method: 'median', values: undefined, percentileAnchors: undefined, median: 4.6 }), key({ method: 'mean', values: undefined, percentileAnchors: undefined, mean: 4.6 }),
      key({ source: quelle(60) }), key({ source: quelle(40) }),
    ]
    // Der reine Median und die Verteilung unter 120 Personen zeigen dieselbe Sorte Zahl: Abstand zum Median.
    expect(alle[6]).toBe(alle[4])
    expect(new Set(alle).size).toBe(alle.length - 1)
  })

  test('Schlüssel zweier Tests: Platz in derselben Gruppe gemeinsam, Abstand zur Mitte nie', () => {
    const key = (slug: string, metricKey: string, wert: number, e: Partial<ReferenceEntry>) =>
      withReference({ ...VERTEILUNG, testSlug: slug, metricKey, orientationOnly: true, ...e } as Eintrag, () => {
        const liste = werte([ergebnis(slug, wert, 0, { values: { [metricKey]: wert }, metrics: { [metricKey]: wert } })]).orientation
        if (!Array.isArray(liste)) throw new Error(liste.reason)
        return liste.find((c) => c.group.source.study === quelle(500).study)!.basisKey
      })
    const sprung = [30, 33, 36, 40, 44, 47, 50]
    const paar = (n: number) => [key(LEER, LEER_KEY, 4.5, { source: quelle(n) }), key(CMJ, 'jumpHeightCm', 42, { source: quelle(n), values: sprung })]
    for (const n of [150, 500]) { const [a, b] = paar(n); expect(a, `${n}`).toBe(b) }
    for (const n of [40, 60]) { const [a, b] = paar(n); expect(a, `${n}`).not.toBe(b) }
  })

  test('zwei Gruppen verschiedener Art stehen nebeneinander und teilen keinen Schlüssel', () => {
    const e = withReference({ ...VERTEILUNG } as Eintrag, () => mit({ orientationOnly: true, fieldRanking: true, cohortLabel: { de: 'Feld (erfunden)', en: 'Field (invented)' } }))
    expect(erste(e.norm).basisKey).not.toBe(erste(e.empirical).basisKey)
  })
})

test.describe('Gründe, wenn ein Vergleich fehlt', () => {
  test('eine fehlende Angabe wird nur genannt, wenn sie diesen Vergleich öffnen würde', () => {
    const ohne = { ...PERSON, sex: null }
    const e = mit({}, 4.5, ohne)
    expect(e.norm).toMatchObject({ reason: 'no_sex' })
    expect(e.empirical).toMatchObject({ reason: 'no_dataset' })
    expect(mit({}, 4.5, { ...PERSON, birthDate: null }).norm).toMatchObject({ reason: 'no_age' })
    expect(mit({ requires: { performanceLevels: ['elite'] } }).norm).toMatchObject({ reason: 'no_level' })
  })

  test('andere Person: kein Vergleich, kein Ersatz durch eine andere Gruppe', () => {
    const e = mit({ sex: 'female' })
    expect([e.norm, e.empirical, e.orientation].some(Array.isArray)).toBe(false)
    expect(e.norm).toMatchObject({ reason: 'no_reference' })
  })

  test('ohne jede Quelle', () => {
    expect(werte(messung(4.5))).toMatchObject({ norm: { reason: 'no_norm' }, empirical: { reason: 'no_dataset' }, orientation: { reason: 'no_reference' } })
  })

  test('unmöglicher Wert: kein Fremdvergleich', () => {
    expect(mit({}, -1).norm).toMatchObject({ reason: 'implausible_value' })
  })
})

test.describe('Rangunsicherheit', () => {
  test('nur belegte Marken und Bereiche, nie ein gerechneter Rang', () => {
    const rang = (n: number, zeit: number, over: Partial<ReferenceEntry> = {}) =>
      shownRank(erste(mit({ orientationOnly: true, source: quelle(n), ...over }, zeit).orientation).comparison)
    expect(rang(400, 4.5).range).toEqual({ from: 50, to: 75 })
    expect(rang(400, 4.6).range).toEqual({ from: 25, to: 75 })
    expect(rang(400, 3.6).range).toEqual({ from: 95, to: null })
    for (const n of [60, 40]) expect(rang(n, 4.5).range, `${n}`).toBeNull()
    expect(rang(400, 4.5, { method: 'mean', values: undefined, percentileAnchors: undefined, mean: 4.6, sd: 0.2 })).toEqual({ range: null, quarters: [] })
  })

  test('Wilson-Intervall gegen von Hand gerechnete Werte', () => {
    // n = 400, P50: 50 ± 1,96·√(0,25/400 + 3,8416/640000)/(1 + 3,8416/400) = 50 ± 4,876
    const [a, b] = rankInterval(50, 400)
    expect(a).toBeCloseTo(45.124, 2)
    expect(b).toBeCloseTo(54.876, 2)
  })

  test('enger mit mehr Personen, nie ausserhalb 0 bis 100, enthält den Rang', () => {
    for (const p of [0, 5, 10, 50, 90, 95, 100]) {
      let vorher = Infinity
      for (const n of [30, 50, 120, 200, 400, 10_000]) {
        const [a, b] = rankInterval(p, n)
        expect(a).toBeGreaterThanOrEqual(0)
        expect(b).toBeLessThanOrEqual(100)
        expect(a).toBeLessThanOrEqual(p + 1e-9)
        expect(b).toBeGreaterThanOrEqual(p - 1e-9)
        expect(b - a).toBeLessThan(vorher)
        vorher = b - a
      }
    }
  })
})

test.describe('Persönliche Entwicklung', () => {
  const stand = (zeiten: number[]) => werte(reihe(LEER, zeiten)).development
  test('erste Messung: nicht möglich; zweite: nur beobachtet', () => {
    expect(stand([4.5])).toEqual({ kind: 'development', available: false, reason: 'first' })
    expect(stand([4.5, 4.4])).toMatchObject({ available: true, strength: 'observed', limits: expect.arrayContaining(['too_few']) })
  })

  test('ab fünf Messungen beurteilt, auch wenn das Urteil «innerhalb der Schwankung» lautet', () => {
    expect(stand([4.5, 4.52, 4.49, 4.51, 4.5])).toMatchObject({ strength: 'judged', limits: expect.arrayContaining(['within_noise']) })
    const besser = stand([4.5, 4.52, 4.49, 4.51, 4.2])
    expect(besser).toMatchObject({ strength: 'judged', assessment: { reliable: { verdict: 'better' } } })
  })

  test('Netz: Urteil gegen den Ausgangswert mit Zeitraum, ein Schlüssel für alle Tests, keine Einheit', () => {
    const d = stand([4.5, 4.52, 4.49, 4.51, 4.2])
    if (!d.available) throw new Error(d.reason)
    expect(d.net).toEqual({ key: 'development|own_baseline', verdict: 'better', from: new Date(START).toISOString(), to: new Date(START + 120 * DAY).toISOString(), days: 120 })
    const cmj = werte(reihe(CMJ, [40, 40.5, 39.8, 40.2, 46])).development
    if (!cmj.available) throw new Error(cmj.reason)
    expect(cmj.net!.key).toBe(d.net!.key)
    expect(cmj.basisKey).not.toBe(d.basisKey)
    // Zwei Messungen: noch kein Messfehler, also offen statt besser.
    const zwei = stand([4.5, 4.2])
    expect(zwei.available && zwei.net!.verdict).toBe('unknown_error')
  })

  test('ohne Wert keine Entwicklung und kein Ziel', () => {
    expect(werte([ergebnis(LEER, null)], { goal: 4 })).toMatchObject({ development: { reason: 'no_value' }, goal: { reason: 'no_value' } })
  })

  test('ein alter Wert ohne Rechenregel trägt weder Entwicklung noch Ziel, der Rest bleibt', () => {
    const e = werte(reihe('taaa_test', [10, 20, 30], (i) => ({ values: { taaaScore: [10, 20, 30][i] } })), { goal: 40 })
    expect(e.development).toEqual({ kind: 'development', available: false, reason: 'undefined_measure' })
    expect(e.goal).toEqual({ kind: 'goal', available: false, reason: 'undefined_measure' })
    expect(e.measurement).toBeTruthy()
  })

  test('spätere Messungen ändern eine alte Auswertung nicht', () => {
    const rs = reihe(LEER, [4.5, 4.52, 4.49, 4.51, 4.2, 3.9])
    const alt = rs.slice(0, 5)
    // Einzige Ausnahme: ob die nächste Messung den Unterschied stützt. Urteil, Grenze und Zahlen bleiben.
    const staende: unknown[] = []
    const ohneStand = (e: unknown) => JSON.parse(JSON.stringify(e, (k, v) => (k === 'confirmation' ? void staende.push(v) : v)))
    expect(ohneStand(werte(rs, { goal: 4 }, rs[4]))).toEqual(ohneStand(werte(alt, { goal: 4 })))
    expect([...new Set(staende)]).toEqual(['confirmed', 'pending'])
  })
})

test.describe('Individuelle Zielerreichung', () => {
  const ziel = (zeiten: number[], goal?: number, slug = LEER) => werte(reihe(slug, zeiten), { goal }).goal
  test('ohne Ziel nicht möglich; mit Ziel schon ab der ersten Messung, Sicherheit unbekannt', () => {
    expect(ziel([4.5])).toMatchObject({ available: false, reason: 'no_goal' })
    expect(ziel([4.5], 4.3)).toMatchObject({ available: true, certainty: 'unknown', detectable: null, progress: { reached: false, percent: null }, limits: ['too_few'] })
  })

  test('knapp erreicht liegt in der Schwankung, deutlich erreicht nicht', () => {
    const vorher = [4.5, 4.52, 4.49, 4.51]
    expect(ziel([...vorher, 4.49], 4.5)).toMatchObject({ progress: { reached: true }, certainty: 'within_noise' })
    expect(ziel([...vorher, 4.2], 4.5)).toMatchObject({ progress: { reached: true }, certainty: 'clear' })
    expect(ziel([...vorher, 4.5], 4)).toMatchObject({ progress: { reached: false }, certainty: 'clear' })
  })

  test('Netz: Anteil des eigenen Wegs, 100 nur wenn erreicht, null ohne Weg', () => {
    const netz = (zeiten: number[], goal: number, slug = LEER) => { const g = ziel(zeiten, goal, slug); return g.available ? g.net : g.reason }
    expect(netz([5, 4.75], 4.5)).toEqual({ key: 'goal|own_path_share', percent: 50 })
    expect(netz([20, 30], 40, CMJ)).toEqual({ key: 'goal|own_path_share', percent: 50 })
    expect(netz([5, 5.2], 4.5)).toMatchObject({ percent: 0 })
    expect(netz([5, 4.4], 4.5)).toMatchObject({ percent: 100 })
    expect(netz([5000, 4001], 4000)).toMatchObject({ percent: 99 })
    expect(netz([5], 4.5)).toBeNull()
    expect(netz([4.4, 4.3], 4.5)).toBeNull()
  })

  test('mehr ist besser: dieselbe Regel in die andere Richtung', () => {
    expect(ziel([40, 40.5, 39.8, 40.2, 46], 42, CMJ)).toMatchObject({ progress: { reached: true, percent: 100 }, certainty: 'clear' })
    expect(ziel([40, 40.5, 39.8, 40.2, 40], 46, CMJ)).toMatchObject({ progress: { reached: false }, certainty: 'clear' })
  })
})

test.describe('Bestand', () => {
  test('eine Orientierung oder ein Mittelwert wird nirgends zur Norm', () => {
    for (const e of REFERENCES) {
      const kind = kindOfEntry(e)
      if (kind === 'norm') expect(e.orientationOnly, e.id).toBeFalsy()
      // Ein modellierter Median allein (Griffkraft mit 5 Jahren) bleibt eine modellierte Referenz.
      if (kind !== 'orientation') expect(kind === 'modelled' ? ['percentiles', 'bands', 'median'] : ['percentiles', 'bands'], e.id).toContain(e.method)
      if (e.fieldRanking && kind) expect(kind, e.id).toBe('empirical')
      if (kind === 'empirical' && e.orientationOnly) expect(e.fieldRanking, e.id).toBe(true)
    }
  })

  test('jeder Test: Entwicklung und Ziel lassen sich rechnen, ohne Absturz und ohne Stufe ausserhalb der Norm', () => {
    for (const { slug } of TEST_CATALOG.filter((t) => t.slug !== 'fv_profile_jump')) { // Sprungprofil: nie verglichen.
      const rs = reihe(slug, [10, 11, 10.5, 10.8, 12], () => ({ values: pflicht(slug) }))
      const e = werte(rs, { goal: 13 })
      expect(e.development, slug).toMatchObject({ available: true, strength: 'judged' })
      expect(e.goal, slug).toMatchObject({ available: true })
      for (const k of ['empirical', 'orientation'] as const) {
        const x = e[k]
        if (Array.isArray(x)) for (const c of x) expect(c.level, slug).toBeNull()
      }
      expect(comparisonKindsOf(slug).length).toBeLessThanOrEqual(3)
    }
  })

  test('Gründe und Einschränkungen des Fremdvergleichs haben Texte in allen 8 Sprachen', () => {
    for (const lang of ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']) {
      const lesen = (datei: string) => JSON.parse(readFileSync(`src/i18n/${datei}.json`, 'utf8'))
      const [kern, extra] = [lesen(lang), lesen(`${lang}.extra`)]
      const text = (key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], key.startsWith('evaluation.') ? extra : kern)
      const keys = [
        ...COMPARISON_LIMITS.map((l) => comparisonLimitKey(l)!),
        ...(['no_norm', 'no_dataset', 'first', 'no_goal', 'undefined_measure', 'no_reference', 'license_pending'] as const).map((g) => evaluationGapKey(LEER, g)),
        ...PROTOCOL_DEVIATIONS.map((d) => `evaluation.deviation.${d.key}`),
        'evaluation.deviationAssumed', 'evaluation.levelAssigned',
      ]
      for (const k of keys) expect(typeof text(k), `${lang}: ${k}`).toBe('string')
    }
    expect(comparisonLimitKey('within_noise')).toBeNull()
  })

  test('abweichender oder angenommener Ablauf: jede Angabe trifft Einträge im Bestand, eine andere Quelle erbt sie nicht', () => {
    for (const d of PROTOCOL_DEVIATIONS) {
      const own = REFERENCES.filter((e) => e.testSlug === d.test && e.source.study.includes(d.source))
      expect(own.length, `${d.test} ${d.source}`).toBeGreaterThan(0)
      for (const e of own) {
        expect(protocolDeviationKey(e), e.id).toBe(`evaluation.deviation.${d.key}`)
        expect(protocolAssumed(e), e.id).toBe(d.assumed)
        // Gesetzte Bedingungen: nur Orientierung, nie Stufe oder Rang.
        expect(e.orientationOnly, e.id).toBe(true)
      }
      expect(protocolDeviationKey({ testSlug: d.test, source: quelle(500) })).toBeNull()
    }
    // Schweigt die Quelle laut Hinweis zum Ablauf, steht der Satz auch sichtbar da (Ausnahmen: anderes Thema des Hinweises).
    const offen = REFERENCES.filter((e) => /(nennt|sagt|beschreibt) die Quelle (nicht|kaum)/.test(e.protocolNote?.de ?? '') && !protocolDeviationKey(e))
    // VO₂max ab 70: Der Satz betrifft die Altersverteilung, nicht den Ablauf.
    expect([...new Set(offen.map((e) => e.id))].sort()).toEqual(['vo2max-hunt3-female-70plus', 'vo2max-hunt3-male-70plus'])
  })

  test('zugeordnetes Leistungsniveau: nur zur Orientierung', () => {
    const own = REFERENCES.filter((e) => e.requires?.performanceLevels)
    expect(own.length).toBeGreaterThan(0)
    for (const e of own) expect(e.orientationOnly, e.id).toBe(true)
  })

  test('die Übersicht je Test passt zum Code (npm run status:auswertungen -- --stand)', () => {
    const aus = execFileSync('node', ['scripts/auswertungsarten.mjs', '--pruefen'], { encoding: 'utf8' })
    expect(aus).toContain(`Tests: ${TEST_CATALOG.length}`)
  })
})

test('Oberfläche: der abweichende Ablauf steht sichtbar am Vergleich, auch auf Dänisch', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '2007-01-01' })
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/tests/pull_up_max_reps')
  await page.getByTestId('variant-pullGrip').selectOption('1')
  await page.locator('main input[inputmode="decimal"], main input[inputmode="numeric"], main input[type="number"]').first().fill('9')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
  const hinweis = page.getByTestId('protocol-deviation').filter({ visible: true }).first()
  await expect(hinweis).toContainText('an einem Balken gezogen')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.evaluate(() => localStorage.setItem('kydon.locale', 'da'))
  await page.reload()
  await expect(hinweis).toContainText('ikke i en stang')
})
