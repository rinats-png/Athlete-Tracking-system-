import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { REFERENCES } from '../src/data/references'
import type { ReferenceEntry } from '../src/data/referenceModel'
import { evaluateResult, kindOfEntry, rankInterval, type ComparisonEvaluation, type ResultEvaluation } from '../src/domain/evaluation'
import type { RatingContext } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'
import { withReference } from './referenceFixture'

/**
 * Unabhängige Abnahme A18 (docs/sprint/ABNAHMEKRITERIEN-2312.md), nur Fachlogik.
 * Eigene Rechnung und eigene Gegenbeispiele, nicht aus den Fällen des Erbauers.
 */
const SLUG = 'sprint_30m'
const KEY = 'durationSeconds'
const PERSON: RatingContext = { sex: 'male', birthDate: '2000-06-01', disciplineIds: ['mma'] }
const mess = (slug: string, score: number, tag: number, over: Partial<StoredResult> = {}) =>
  ({
    id: `m${tag}`, testSlug: slug, performedAt: new Date(Date.UTC(2026, 0, 1 + tag, 9)).toISOString(), values: {}, metrics: {}, score, bodyWeightKg: null, ageYears: null, sex: null,
    assessmentId: null, attempts: [], attemptSelection: null, protocol: { version: '1.0', method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: '2026-01-01T09:00:00.000Z', ...over,
  }) as unknown as StoredResult
const zeit = (s: number) => mess(SLUG, s, 0, { values: { [KEY]: s } } as Partial<StoredResult>)
type E = Partial<ReferenceEntry>
/** Alle neun Marken, damit jede Stufe etwas hat, das sie verschweigen muss. */
const REIHE: E = { testSlug: SLUG, metricKey: KEY, method: 'percentiles', values: [5.4, 5.2, 5, 4.8, 4.6, 4.4, 4.2], percentileAnchors: [5, 10, 25, 50, 75, 90, 95], median: 4.8 }
const mitGruppe = (n: number, s: number, e: E = {}) =>
  withReference({ ...REIHE, source: { study: 'Erfunden', n, license: 'published_values' }, ...e } as Parameters<typeof withReference>[0], () => { const r = zeit(s); return evaluateResult([r], r, { context: PERSON }) })
const fremd = (e: ResultEvaluation) => [e.norm, e.empirical, e.orientation].flatMap((x) => (Array.isArray(x) ? (x as ComparisonEvaluation[]) : []))
const ARTEN: [string, E][] = [['Norm', { normative: true }], ['Datensatz', {}], ['Wettkampffeld', { fieldRanking: true, orientationOnly: true }], ['Orientierung', { orientationOnly: true }]]

test('B4: Aus Orientierung und Datensatz entsteht nie eine Stufe, bei keiner Grösse und keinem Wert', () => {
  for (const [name, e] of ARTEN.slice(1)) for (const n of [30, 49, 50, 119, 120, 199, 200, 399, 400, 100_000]) for (let s = 3.9; s < 5.7; s += 0.05)
    for (const c of fremd(mitGruppe(n, s, e))) {
      expect(c.level, `${name} n=${n} ${s}`).toBeNull()
      expect([c.comparison.percentile, c.comparison.band, c.comparison.sdFromMean].filter((x) => x != null && c.kind === 'orientation'), `${name} n=${n}`).toEqual([])
    }
})

test('B9: Unter 30 nichts, 30 bis 49 nur der Mittelpunkt, 50 bis 119 Abstand ohne Rang, 120 bis 199 höchstens Viertel, je Art', () => {
  for (const [name, e] of ARTEN) {
    for (const n of [1, 29]) expect(fremd(mitGruppe(n, 4.5, e)), `${name} ${n}`).toEqual([])
    for (const n of [30, 49]) {
      const [c] = fremd(mitGruppe(n, 4.5, e))
      expect(c.place, `${name} ${n}`).toMatchObject({ percentile: null, percentileInterval: null, range: null, quarter: null, band: null, percentFromCenter: null, percentOfAnchor: null })
      expect(c.place.center).toEqual({ kind: 'median', value: 4.8 })
    }
    for (const n of [50, 119]) {
      const [c] = fremd(mitGruppe(n, 4.5, e))
      expect(c.place, `${name} ${n}`).toMatchObject({ percentile: null, percentileInterval: null, range: null, quarter: null, band: null })
      expect(c.place.percentFromCenter).toBeCloseTo(6.25, 6)
    }
    for (const n of [120, 199]) for (const [s, von, bis] of [[5.5, null, 25], [4.9, 25, 50], [4.7, 50, 75], [4.1, 75, null]] as const) {
      const [c] = fremd(mitGruppe(n, s, e))
      expect(c.place, `${name} ${n} ${s}`).toMatchObject({ percentile: null, percentileInterval: null, range: { from: von, to: bis } })
    }
    for (const [n, unten, oben] of [[200, 10, 90], [399, 10, 90], [400, 5, 95]] as const) {
      expect(fremd(mitGruppe(n, 9, e))[0].place, `${name} ${n}`).toMatchObject({ percentile: null, range: { from: null, to: unten } })
      expect(fremd(mitGruppe(n, 1, e))[0].place, `${name} ${n}`).toMatchObject({ percentile: null, range: { from: oben, to: null } })
    }
  }
})

test('B7: Norm nur mit Anspruch der Quelle, passendem Protokoll und Güte A oder B', () => {
  const art = (e: E, n = 5000) => { const x = mitGruppe(n, 4.5, e); return (['norm', 'empirical', 'orientation'] as const).filter((k) => Array.isArray(x[k])) }
  expect(art({ normative: true })).toEqual(['norm'])
  expect(art({})).toEqual(['empirical'])
  expect(art({ normative: true, orientationOnly: true })).toEqual(['orientation'])
  expect(art({ normative: true, fieldRanking: true })).toEqual(['empirical'])
  for (const quality of ['C', 'D'] as const) expect(art({ normative: true, quality })).not.toContain('norm')
  expect(REFERENCES.filter((e) => kindOfEntry(e) === 'norm').map((e) => e.id)).toEqual([])
})

test('B7: Die Art hängt an der Quelle, nicht an der Zahl der Personen', () => {
  for (const e of [{ normative: true }, {}, { fieldRanking: true, orientationOnly: true }] as E[]) expect.soft(fremd(mitGruppe(60, 4.5, e))[0].kind).toBe(fremd(mitGruppe(500, 4.5, e))[0].kind)
})

test('B3: Fällt eine Art weg, bleiben die übrigen unverändert', () => {
  const rs = [5, 4.9, 4.95, 4.92, 4.6].map((s, i) => mess(SLUG, s, i * 20, { values: { [KEY]: s } } as Partial<StoredResult>))
  const alle = (goal?: number) => evaluateResult(rs, rs[4], { context: PERSON, goal })
  const ohne = alle(4.5)
  const drei = withReference({ ...REIHE, normative: true } as never, () => withReference({ ...REIHE, orientationOnly: true } as never, () => alle(4.5)))
  expect(fremd(drei).map((c) => c.kind)).toEqual(['norm', 'orientation'])
  expect(drei.goal).toEqual(ohne.goal)
  expect(drei.measurement).toEqual(ohne.measurement)
  expect(drei.development).toMatchObject({ strength: 'judged', basisKey: (ohne.development as { basisKey: string }).basisKey })
  expect((drei.development as never as { assessment: { reliable: unknown } }).assessment.reliable).toEqual((ohne.development as never as { assessment: { reliable: unknown } }).assessment.reliable)
  const ohneZiel = withReference({ ...REIHE, normative: true } as never, () => alle())
  expect(ohneZiel.goal).toMatchObject({ reason: 'no_goal' })
  expect(fremd(ohneZiel)).toHaveLength(1)
})

test('B8: Zwei Gruppen, die sich in einem Merkmal unterscheiden, werden nie eine', () => {
  const zwei = withReference({ ...REIHE, orientationOnly: true, source: { study: 'a', n: 24, license: 'published_values' } } as never, () => mitGruppe(25, 4.5, { orientationOnly: true }))
  expect(fremd(zwei)).toEqual([])
  const neben = withReference({ ...REIHE, orientationOnly: true, source: { study: 'a', n: 60, license: 'published_values' } } as never, () => mitGruppe(70, 4.5, { orientationOnly: true }))
  expect(fremd(neben).map((c) => c.group.persons).sort()).toEqual([60, 70])
})

test('Schlüssel: Gleicher Schlüssel heisst gleiche Quelle und gleiche Art von Zahl', () => {
  // Die Regel des Erbauers: Nur gleicher Schlüssel darf in ein Diagramm oder einen Mittelwert.
  const s = (e: E) => fremd(mitGruppe(500, 4.5, { orientationOnly: true, ...e }))[0]
  const rang = s({})
  const abstand = s({ method: 'median', values: undefined, percentileAnchors: undefined })
  expect([rang.place.range != null, abstand.place.percentFromCenter != null]).toEqual([true, true])
  expect.soft(abstand.basisKey, 'Rang und Abstand in Prozent').not.toBe(rang.basisKey)
  expect.soft(s({ sex: 'all' }).basisKey, 'anderes Geschlecht').not.toBe(rang.basisKey)
  expect.soft(s({ ageMax: 30 }).basisKey, 'anderes Alter').not.toBe(rang.basisKey)
  expect.soft(s({ source: { study: 'Andere Studie', n: 500, license: 'published_values' } }).basisKey, 'andere Studie, gleicher Gruppenname').not.toBe(rang.basisKey)
})

test('B1, B14: Übersicht vollständig, Zählung der Fremdvergleiche selbst gerechnet', () => {
  const md = readFileSync('docs/forschung/AUSWERTUNGSARTEN.md', 'utf8')
  const [uebersicht, gruende] = md.split('## Übersicht')[1].split('## Gründe und Quellen')
  const zeilen = new Map(uebersicht.split('\n').flatMap((l) => { const m = l.match(/\(`([a-z0-9_]+)`\) \| (.+) \|$/); return m ? [[m[1], m[2].split(' | ')] as const] : [] }))
  expect(TEST_CATALOG).toHaveLength(161)
  expect([...zeilen.keys()].sort()).toEqual(TEST_CATALOG.map((t) => t.slug).sort())
  for (const [slug, u] of zeilen) { expect(u, slug).toHaveLength(5); for (const x of u) expect(['ja', 'bedingt', 'nein', 'unzulässig'], slug).toContain(x) }
  for (const t of TEST_CATALOG) {
    const z = gruende.split('\n').find((l) => l.startsWith(`| \`${t.slug}\` |`))!.split(' | ').slice(1)
    expect(z, t.slug).toHaveLength(4)
    for (const g of z) expect(g.replace(/^(ja|bedingt|nein|unzulässig): /, '').replace(/[ |–]/g, '').length, `${t.slug}: ${g}`).toBeGreaterThan(8)
  }
  // Eigene Zuordnung aus den Rohfeldern der Einträge.
  const personen = (e: ReferenceEntry) => e.persons ?? e.source.n ?? 0
  const feld = new Set(REFERENCES.filter((e) => e.fieldRanking && personen(e) >= 120).map((e) => e.testSlug))
  const sonst = new Set(REFERENCES.filter((e) => !e.fieldRanking && personen(e) >= 30).map((e) => e.testSlug))
  const ja = (i: number) => [...zeilen].filter(([, u]) => u[i] === 'ja').map(([k]) => k).sort()
  expect(ja(1)).toEqual([...feld].sort())
  // Kleine Wettkampfgruppen sind keine Orientierung (BW-2, behoben).
  // Fünf Vergleiche weichen im Ablauf von der Quelle ab: gezeigt mit Hinweis, deshalb «bedingt» und nicht «ja».
  const abweichend = ['judogi_chin_up_reps', 'pull_up_max_reps', 'seated_med_ball_throw', 'shuttle_5x5m', 'vertical_jump_reach']
  for (const s of abweichend) { expect([...sonst], s).toContain(s); expect(zeilen.get(s)![2], s).toBe('bedingt') }
  expect(ja(2)).toEqual([...sonst].filter((s) => !abweichend.includes(s)).sort())
})

test('D: Ziel und Entwicklung, zufällige Reihen in beide Richtungen', () => {
  let z = 7
  const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647
  for (const t of TEST_CATALOG.filter((x) => x.slug !== 'taaa_test')) for (let lauf = 0; lauf < 12; lauf++) {
    const basis = 20 + zufall() * 80
    const rs = Array.from({ length: 1 + Math.floor(zufall() * 7) }, (_, i) => mess(t.slug, Math.round((basis + (zufall() - 0.5) * 20) * 10) / 10, i * 9))
    const r = rs[Math.floor(zufall() * rs.length)]
    const goal = Math.round((basis + (zufall() - 0.5) * 30) * 10) / 10
    const e = evaluateResult([...rs].reverse(), r, { context: PERSON, goal })
    const g = e.goal
    if (!g.available) throw new Error(`${t.slug}: ${g.reason}`)
    const tief = t.direction === 'lower_is_better'
    expect(g.progress.current, t.slug).toBe(r.score)
    expect(g.progress.start, t.slug).toBe(rs[0].score)
    expect(g.progress.reached, t.slug).toBe(tief ? r.score! <= goal : r.score! >= goal)
    expect(g.progress.percent ?? 0).toBeGreaterThanOrEqual(0)
    expect(g.progress.percent ?? 0).toBeLessThanOrEqual(100)
    if (!g.progress.reached) expect(g.progress.percent ?? 0, `${t.slug} ${rs[0].score} ${r.score} ${goal}`).toBeLessThan(100)
    const d = e.development
    expect(d.available, t.slug).toBe(r !== rs[0])
    if (d.available && d.strength === 'judged' && d.assessment.reliable.verdict !== 'within_noise') expect(rs.indexOf(r)).toBeGreaterThanOrEqual(2)
  }
})

test('B10: Bereich des Rangs gegen eine eigene Simulation', () => {
  let z = 99
  const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647
  for (const [p, n] of [[25, 120], [50, 200], [10, 200], [5, 400], [90, 400]]) {
    let drin = 0
    const laeufe = 3000
    for (let i = 0; i < laeufe; i++) {
      let k = 0
      for (let j = 0; j < n; j++) if (zufall() < p / 100) k++
      const [a, b] = rankInterval((k / n) * 100, n)
      if (p >= a && p <= b) drin++
    }
    expect(drin / laeufe, `P${p}, n=${n}`).toBeGreaterThan(0.93)
    expect(drin / laeufe, `P${p}, n=${n}`).toBeLessThan(0.975)
  }
})

test('B4, strenge Lesart: Ab 200 Personen steht der Bereich zwischen zwei Marken, kein errechneter Rang', () => {
  for (const [name, e] of ARTEN) for (const n of [200, 400]) expect.soft(fremd(mitGruppe(n, 4.7, e))[0].place, `${name} ${n}`).toMatchObject({ percentile: null, range: { from: 50, to: 75 } })
})

test('Schlüssel: Prozentabstände verschiedener Tests teilen nie eine Bezugsgrösse', () => {
  const e = { method: 'median', median: 40, orientationOnly: true, source: { study: 'Eine Studie', n: 100, license: 'published_values' } } as const
  const sprung = withReference({ ...e, testSlug: 'countermovement_jump', metricKey: 'jumpHeightCm' } as never, () => {
    const r = mess('countermovement_jump', 44, 0, { values: { jumpHeightCm: 44 }, metrics: { jumpHeightCm: 44 } } as Partial<StoredResult>)
    return fremd(evaluateResult([r], r, { context: PERSON })).find((c) => c.metricKey === 'jumpHeightCm')
  })
  const sprint = fremd(mitGruppe(100, 4.5, { ...e, median: 4.8, values: undefined, percentileAnchors: undefined }))[0]
  expect(sprung?.place.percentFromCenter).toBeCloseTo(10, 6)
  expect(sprint.place.percentFromCenter).toBeCloseTo(6.25, 6)
  expect(sprung?.basisKey).not.toBe(sprint.basisKey)
})

test('Hinweise: Unter 50 Personen ist nie von einem Abstand die Rede', () => {
  const [c] = fremd(mitGruppe(40, 4.5, { orientationOnly: true }))
  expect(c.place.percentFromCenter).toBeNull()
  expect(c.limits).toContain('small_sample')
  expect(c.limits).not.toContain('center_only')
})

test('Netz: Urteil gegen den Ausgangswert und Anteil des Wegs sind zwei Bezugsgrössen und tragen keine Rohwerte', () => {
  const reihe = (slug: string, werte: number[]) => werte.map((s, i) => mess(slug, s, i * 20))
  const netz = (slug: string, werte: number[], goal: number) => { const rs = reihe(slug, werte); return evaluateResult(rs, rs.at(-1)!, { context: PERSON, goal }) }
  const a = netz('sprint_30m', [5, 4.98, 4.99, 5.01, 4.5], 4.4)
  const b = netz('countermovement_jump', [40, 40.2, 39.8, 40.1, 40], 50)
  for (const e of [a, b]) if (!e.development.available || !e.goal.available) throw new Error('nicht verfügbar')
  const [da, db] = [a, b].map((e) => (e.development.available ? e.development.net : null)!)
  const [ga, gb] = [a, b].map((e) => (e.goal.available ? e.goal.net : null)!)
  expect([da.key, ga.key]).toEqual([db.key, gb.key])
  expect(da.key).not.toBe(ga.key)
  expect(da.verdict).toBe('better')
  expect(db.verdict).toBe('within_noise')
  expect(Object.keys(da).sort()).toEqual(['days', 'from', 'key', 'to', 'verdict'])
  expect(ga.percent).toBeCloseTo(83, 0)
  expect(gb.percent).toBe(0)
  // Kein Weg: erste Messung oder Ziel schon am Anfang erfüllt. Nie 100 % ohne erreichtes Ziel.
  for (const [werte, ziel] of [[[5], 4.4], [[4.3, 4.6], 4.4]] as const) { const e = netz('sprint_30m', [...werte], ziel); expect(e.goal.available && e.goal.net).toBeNull() }
  const knapp = netz('sprint_30m', [5, 4.401], 4.4)
  expect(knapp.goal.available && knapp.goal.net!.percent).toBe(99)
})
