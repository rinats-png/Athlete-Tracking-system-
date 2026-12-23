import { expect, test } from '@playwright/test'
import { PUBLISHED_ERRORS, type PublishedError } from '../src/data/measurementError'
import { methodChoicesFor } from '../src/data/protocolV1'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { procedureKeys } from '../src/domain/protocolMatch'
import type { RatingContext } from '../src/domain/referenceSelection'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Ein veröffentlichter Messfehler gilt nur, wenn Messverfahren, Variante und
 * Gruppe der Messung bekannt sind und zur Quelle passen; ist eines davon
 * unbekannt oder abweichend, gibt es kein Urteil. Je Bedingung ein Prüffall.
 */

const entry = (over: Partial<PublishedError> = {}): PublishedError => ({
  id: 'erfunden', testSlug: 'vertical_jump_reach', sem: 1, review: 'zweitgelesen', expertReviewed: false, sample: 40, retestDays: [7, 7], minEarlier: 2,
  procedure: { method: 'reach_height', variant: { takeOff: 1 }, bestOf: 2 },
  group: { sex: 'male', ageMin: 16, ageMax: 18, levels: ['advanced'], disciplineIds: ['rugby'] },
  source: { title: 'Erfundener Eintrag für die Prüfung', doi: '10.0/0', license: 'CC BY 4.0' },
  ...over,
})

type Over = { equipment?: string; day?: number; method?: string | null; values?: Record<string, number>; deviation?: string; abortReason?: string; attempts?: number; invalid?: number[]; selection?: StoredResult['attemptSelection'] }
const jump = (score: number, i: number, o: Over = {}): StoredResult =>
  ({
    id: `j${i}`, testSlug: 'vertical_jump_reach', performedAt: new Date(Date.UTC(2026, 0, o.day ?? 5 + i * 14, 10)).toISOString(),
    values: { jumpHeightCm: score, ...(o.values ?? { takeOff: 1 }) }, metrics: {}, score, bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null,
    attempts: Array.from({ length: o.attempts ?? 3 }, () => ({ jumpHeightCm: score })), attemptSelection: o.selection === undefined ? 'best' : o.selection,
    protocol: {
      version: null, method: o.method === undefined ? 'reach_height' : o.method, tester: '', deviation: o.deviation ?? '', abortReason: o.abortReason ?? '',
      invalidAttempts: (o.invalid ?? []).map((index) => ({ index, reason: 'other' })),
    },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: o.equipment ?? 'Wandskala', trainingStatus: '' }, photo: null, createdAt: '2026-01-01T10:00:00.000Z',
  }) as unknown as StoredResult

const player = (over: Partial<RatingContext> = {}): RatingContext => ({
  sex: 'male', birthDate: '2008-06-01', disciplineIds: ['rugby'], mainSport: { performanceLevel: 'advanced' } as RatingContext['mainSport'], ...over,
})
/** Drei Messungen 45, 45, 50 cm; `all` gilt für jede, `first` nur für die erste. */
const judge = (all: Over = {}, { context = player(), published = [entry()], first = {} as Over } = {}) => {
  const rs = [45, 45, 50].map((v, i) => jump(v, i, i === 0 ? { ...all, ...first } : all))
  return assessPerformance(rs, rs[2], { context, published }).reliable
}
const none = { verdict: null, basis: null, reason: 'too_few', literature: null }

test('alles bekannt und passend: Urteil mit Grenze 1,96 · √2 · Messfehler', () => {
  const a = judge()
  expect(a).toMatchObject({ verdict: 'better', basis: 'published', literature: { id: 'erfunden' } })
  expect(a.detectable!).toBeCloseTo(2.77, 2)
})

test.describe('Messverfahren', () => {
  test('unbekannt: kein Urteil', () => expect(judge({ method: null })).toMatchObject(none))
  test('abweichend: kein Urteil', () => expect(judge({ method: 'contact_mat' })).toMatchObject(none))
  test('vermerkte Abweichung oder Abbruch: kein Urteil', () => {
    expect(judge({ deviation: 'mit Schuhen auf Matte' })).toMatchObject(none)
    expect(judge({ abortReason: 'Schmerz' })).toMatchObject(none)
  })
  test('anders ausgewertet als in der Quelle: kein Urteil', () => {
    expect(judge({ selection: 'mean' }), 'Mittel').toMatchObject(none)
    expect(judge({ selection: null, attempts: 0 }), 'Versuche unbekannt').toMatchObject(none)
    expect(judge({ attempts: 1 }), 'nur ein Versuch').toMatchObject(none)
    expect(judge({ attempts: 2, invalid: [1] }), 'nur ein gültiger Versuch').toMatchObject(none)
    expect(judge({ attempts: 2 }).verdict, 'zwei Versuche').toBe('better')
    const single = [entry({ procedure: { method: 'reach_height', variant: { takeOff: 1 }, bestOf: 1 } })]
    expect(judge({}, { published: single }), 'Quelle mit einem Versuch').toMatchObject(none)
    expect(judge({ attempts: 1 }, { published: single }).verdict).toBe('better')
    expect(judge({ selection: null, attempts: 0 }, { published: single }).verdict).toBe('better')
  })
})

test.describe('Gerät', () => {
  test('unbekannt: kein Urteil', () => expect(judge({ equipment: '' })).toMatchObject(none))
  test('abweichend: kein Urteil', () => expect(judge({}, { first: { equipment: 'Vertec' } })).toMatchObject(none))
})

test.describe('Beide Seiten des Vergleichs', () => {
  const cases: [string, Over][] = [
    ['Verfahren unbekannt', { method: null }], ['Verfahren abweichend', { method: 'contact_mat' }],
    ['Variante unbekannt', { values: {} }], ['Variante abweichend', { values: { takeOff: 2 } }],
    ['nur ein Versuch', { attempts: 1 }], ['Gerät unbekannt', { equipment: '' }],
  ]
  for (const [name, first] of cases) test(`frühere Messung, ${name}: kein Urteil`, () => expect(judge({}, { first })).toMatchObject({ verdict: null, literature: null }))
  test('frühere Messung ausserhalb der Altersgruppe: kein Urteil', () => {
    // 16. Geburtstag am 10. Januar 2026: die erste Messung liegt davor, die beiden übrigen danach.
    expect(judge({}, { context: player({ birthDate: '2010-01-10' }) })).toMatchObject(none)
    expect(judge({}, { context: player({ birthDate: '2010-01-01' }) }).verdict).toBe('better')
  })
})

test('fehlende Angaben werden benannt, abweichende nicht', () => {
  const gaps = (all: Over = {}, o: Parameters<typeof judge>[1] = {}) => judge(all, o).literatureMissing
  expect(gaps()).toEqual([])
  expect(gaps({ method: null })).toEqual(['method'])
  expect(gaps({ values: {} })).toEqual(['variant'])
  expect(gaps({ equipment: '' })).toEqual(['equipment'])
  expect(gaps({ selection: null, attempts: 0 })).toEqual(['attempts'])
  expect(gaps({}, { context: player({ birthDate: null }) })).toEqual(['age'])
  expect(gaps({}, { context: player({ sex: null }) })).toEqual(['sex'])
  expect(gaps({}, { context: player({ mainSport: undefined }) })).toEqual(['level'])
  expect(gaps({}, { context: player({ disciplineIds: [] }) })).toEqual(['discipline'])
  // Passt etwas anderes ohnehin nicht, hülfe auch die Angabe nichts.
  expect(gaps({ method: null }, { context: player({ sex: 'female' }) })).toEqual([])
  expect(gaps({ method: null }, { published: [entry({ procedure: { method: 'reach_height', variant: null, bestOf: 2 } })] })).toEqual([])
})

test.describe('Variante', () => {
  test('unbekannt: kein Urteil', () => expect(judge({ values: {} })).toMatchObject(none))
  test('abweichend: kein Urteil', () => expect(judge({ values: { takeOff: 2 } })).toMatchObject(none))
  test('vom Test geführt, von der Quelle nicht genannt: kein Urteil', () => {
    expect(judge({}, { published: [entry({ procedure: { method: 'reach_height', variant: {}, bestOf: 2 } })] })).toMatchObject(none)
  })
  test('von der App nicht erfasst: kein Urteil', () => {
    expect(judge({}, { published: [entry({ procedure: { method: 'reach_height', variant: null, bestOf: 2 } })] })).toMatchObject(none)
  })
})

test.describe('Gruppe', () => {
  const cases: [string, Partial<RatingContext>][] = [
    ['Geschlecht unbekannt', { sex: null }], ['Geschlecht abweichend', { sex: 'female' }],
    ['Alter unbekannt', { birthDate: null }], ['Alter abweichend', { birthDate: '2000-06-01' }],
    ['Sportart unbekannt', { disciplineIds: [] }], ['Sportart abweichend', { disciplineIds: ['handball'] }],
    ['Niveau unbekannt', { mainSport: undefined }], ['Niveau abweichend', { mainSport: { performanceLevel: 'recreational' } as RatingContext['mainSport'] }],
  ]
  for (const [name, over] of cases) test(`${name}: kein Urteil`, () => expect(judge({}, { context: player(over) })).toMatchObject(none))
})

test('Reichhöhe im Bestand: gilt für die Gruppe der Quelle, sonst für niemanden', () => {
  const at = (all: Over = {}, context = player()) => judge(all, { context, published: PUBLISHED_ERRORS })
  // 1,96 · √2 · 0,97 = 2,69 cm; 45 auf 50 cm liegt darüber.
  expect(at()).toMatchObject({ verdict: 'better', literature: { id: 'reach_chiwaridzo_2021', sample: 41 } })
  expect(at().detectable!).toBeCloseTo(2.69, 2)
  expect(at({ method: 'contact_mat' }), 'Matte').toMatchObject(none)
  expect(at({ values: { takeOff: 2 } }), 'Anlaufschritt').toMatchObject(none)
  expect(at({}, player({ sex: 'female' })), 'Frau').toMatchObject(none)
  expect(at({}, player({ birthDate: '2011-06-01' })), '14 Jahre').toMatchObject(none)
  expect(at({}, player({ birthDate: '2000-06-01' })), '25 Jahre').toMatchObject(none)
  expect(at({}, player({ disciplineIds: ['football'] })), 'Fussball').toMatchObject(none)
})

test('Bestand: jeder Eintrag kann greifen oder ist ausdrücklich als nicht erfassbar geführt', () => {
  for (const { id, testSlug, procedure } of PUBLISHED_ERRORS) {
    if (procedure.variant == null) continue
    expect(methodChoicesFor(testSlug), id).toContain(procedure.method)
    expect(Object.keys(procedure.variant).sort(), id).toEqual(procedureKeys(testSlug).sort())
  }
  // Beide verlieren ihr Urteil: weder Verfahren noch Ausführung stehen am Ergebnis.
  expect(PUBLISHED_ERRORS.filter((e) => e.procedure.variant == null).map((e) => e.id)).toEqual(['burpee_tai_2022', 'ift_cheng_2025'])
})
