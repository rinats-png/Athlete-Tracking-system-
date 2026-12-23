import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { formulaFor } from '../src/domain/formulaRegistry'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { deriveMetrics } from '../src/lib/metrics/derive'
import { loadSpike, loadSummary } from '../src/domain/load'
import { acuteChronic, loadGaps, restDays } from '../src/domain/diary'
import type { StoredDiaryEntry } from '../src/lib/store/localStore'
import { readinessContext } from '../src/domain/readinessContext'
import { criticalSpeed, criticalSpeedIssue, moduleReadout } from '../src/domain/sportModule'
import { criticalSpeedFromRuns } from '../src/domain/fieldPhysiology'
import { assessQuality } from '../src/domain/dataQuality'
import { FUEL_RULES } from '../src/data/fuelRules'
import type { StoredResult } from '../src/lib/store/localStore'
import { weakerSpecificity } from '../src/domain/fuel'

test('Ermüdungszirkel: erster gegen letzten Satz, bei Steigerung kein Wert (Nr. 10)', () => {
  const t = TEST_CATALOG.find((x) => x.slug === 'fatigue_circuit_4x30s')!
  const d = (a: number, b: number, c: number, e: number) => deriveMetrics(t, { repsSet1: a, repsSet2: b, repsSet3: c, repsSet4: e }, { bodyWeightKg: null, ageYears: null, sex: null } as never).fatigue_index_percent
  expect(d(30, 28, 26, 24)).toBeCloseTo(20, 6)
  expect(d(30, 28, 26, 29)).toBeCloseTo(100 / 30, 3)
  expect(d(20, 24, 26, 28)).toBeUndefined()
})

test('Monotonie: ein Tag mit Einheit ohne RPE zählt nicht als Last 0 (Nr. 29)', () => {
  const entry = (i: number, rpe: number | null) => ({ day: `2026-01-0${i + 1}`, sessions: [{ id: `s${i}`, durationMin: 40 + i * 10, rpe }] }) as never
  const voll = [0, 1, 2, 3, 4].map((i) => entry(i, 1))
  const mit = loadSummary([...voll, entry(5, null)], '2026-01-07')
  expect(mit.monotony.value).toBe(loadSummary(voll, '2026-01-07').monotony.value)
})

test('Verpflegung: das Abzeichen nennt die schwächere Nähe (Nr. 14)', () => {
  expect(weakerSpecificity('same_sport', 'general_athlete')).toBe('general_athlete')
  expect(weakerSpecificity('related_sport', 'same_sport')).toBe('related_sport')
})

// --- Gegenprüfung 1 ----------------------------------------------------------

const DAY = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)
const tag = (i: number, rpe: number | null | 'ruhe' = 5) => ({ day: DAY(i), sessions: rpe === 'ruhe' ? [] : [{ id: `d${i}`, durationMin: 60, rpe }], restDay: rpe === 'ruhe' }) as never
const reihe = (from: number, to: number, f: (i: number) => never | null = (i) => tag(i)) => Array.from({ length: to - from + 1 }, (_, k) => f(from + k)).filter((x) => x != null) as never[]

test('S1: unbekannte Tage zählen im Belastungsverhältnis nicht als 0', () => {
  // Lücken in den Wochen 2–4: kein Wert, auch nicht aus dem Mittel der bekannten Tage.
  expect(acuteChronic(reihe(0, 27, (i) => (i <= 20 && i % 2 ? null : tag(i))), DAY(27))).toBeNull()
  // Ältere 21 Tage ohne RPE, oder die letzte Woche ohne RPE: kein Wert.
  expect(acuteChronic(reihe(0, 27, (i) => tag(i, i <= 20 ? null : 5)), DAY(27))).toBeNull()
  expect(acuteChronic(reihe(0, 27, (i) => tag(i, i > 20 ? null : 5)), DAY(27))).toBeNull()
  // Ein ausdrücklich gesetzter Ruhetag zählt 0.
  expect(acuteChronic(reihe(0, 28, (i) => tag(i, i > 24 ? 'ruhe' : 5)), DAY(28))!).toBeLessThan(0.7)
})

test('M5: Strain nur aus einer ganz bekannten Woche', () => {
  const s = loadSummary([...reihe(0, 4, (i) => tag(i, 3 + (i % 3))), tag(5, null)], DAY(6))
  expect(s.strain.value).toBeNull()
})

test('M6: Vorwochen mit Einheiten ohne RPE erzeugen keinen Lastsprung', () => {
  const s = loadSummary(reihe(0, 34, (i) => tag(i, i < 28 && i % 7 < 3 ? null : 5)), DAY(34))
  expect(loadSpike(s).spike).toBe(false)
})

test('M7: Wochenlast ohne RPE ist unbekannt, nicht «unter dem Band»', () => {
  const load = (d: never[], day: number) => readinessContext(d, [], DAY(day)).components.find((c) => c.key === 'load7')!
  expect(load(reihe(0, 13), 13).status).toBe('insufficient')
  expect(load(reihe(0, 41, (i) => tag(i, i > 34 ? null : 5)), 41).current).toBeNull()
})

test('S3: unmögliche Paare ergeben keine kritische Geschwindigkeit', () => {
  const run = (testSlug: string, values: Record<string, number>) => ({ testSlug, values, performedAt: '2026-10-01T10:00:00.000Z', metrics: {}, score: 1 }) as unknown as StoredResult
  expect(criticalSpeed([run('run_1_5_mile', { durationSeconds: 600 }), run('cooper_12min', { distanceM: 2500 })])).toBeNull()
  expect(criticalSpeedFromRuns([{ meters: 2400, seconds: 520 }, { meters: 2500, seconds: 600 }])).toBeNull()
  // Drei Läufe: Ausgleichsgerade über alle (Soll aus der Gegenprüfung: 3,354 m/s, D′ 412,7 m).
  const cs = criticalSpeed([run('run_1_5_mile', { durationSeconds: 600 }), run('run_2_mile', { durationSeconds: 840 }), run('cooper_12min', { distanceM: 2850 })])!
  expect(cs.speed).toBeCloseTo(3.354, 2)
  expect(cs.reserve).toBeCloseTo(412.7, 0)
  expect(cs.from).toHaveLength(3)
})

test('M9: ein Lauf ausserhalb 2–15 min wird am Ergebnis genannt', () => {
  const r = { testSlug: 'critical_speed_run', score: 4, values: { run1Seconds: 240, run2Seconds: 960, run3Seconds: 520 }, performedAt: '2026-10-01T10:00:00.000Z', sex: 'male', ageYears: 30, protocol: {} } as never
  expect(assessQuality(r, { sex: 'male', birthDate: '1996-01-01' } as never).reasons).toContain('quality.runOutside')
})

test('Nr. 14: übertragene Disziplinspannen heissen nicht Konsensuspapier', () => {
  expect(FUEL_RULES.filter((r) => r.evidence.type === 'consensus' && r.evidence.specificity === 'general_athlete')).toEqual([])
})

// --- Nachprüfung -------------------------------------------------------------

/** Fünfmal 300 je Woche; die Tage i % 7 = 5 und 6 sind Ruhetage. */
const fuenf = (to: number, offen: number[] = []) => reihe(0, to, (i) => (offen.includes(i) ? null : tag(i, i % 7 > 4 ? 'ruhe' : 5)))
const band = (d: never[], day: number) => readinessContext(d, [], DAY(day)).components.find((c) => c.key === 'load7')!

test('N1: fehlende Tage werden weder als 0 noch als Durchschnitt gerechnet', () => {
  // Alles eingetragen: 1,00 und kein Sprung.
  expect(acuteChronic(fuenf(34), DAY(34))).toBeCloseTo(1, 6)
  expect(loadSummary(fuenf(34), DAY(34)).weeklyChangePct.value).toBe(0)
  // Nur heute noch offen: das Fenster endet gestern.
  const heute = fuenf(34, [34])
  expect(acuteChronic(heute, DAY(34))).toBeCloseTo(1, 6)
  expect(loadSpike(loadSummary(heute, DAY(34))).pct).toBe(0)
  expect(band(heute, 34).status).not.toBe('above')
  // Heute nur ein Check-in ohne Einheit, gestern war ein Trainingstag: auch offen.
  const checkin = fuenf(28)
  expect(acuteChronic([...checkin.slice(0, 28), { day: DAY(28), sessions: [] }] as never[], DAY(28))).toBeCloseTo(1, 6)
  // Zwei Ruhetage fehlen: kein Vergleich.
  const luecke = fuenf(34, [33, 34])
  const s = loadSummary(luecke, DAY(34))
  expect(acuteChronic(luecke, DAY(34))).toBeNull()
  expect(loadSpike(s)).toEqual({ spike: false, pct: null, atLeast: false })
  expect(s.weeklyChangePct.value).toBeNull()
  expect(s.monotony.value).toBeNull()
  expect(s.strain.value).toBeNull()
  expect(band(luecke, 34).current).toBeNull()
})

test('M5: fast gleiche Belastung ergibt keine Monotonie', () => {
  const s = loadSummary([...reihe(0, 5), { day: DAY(6), sessions: [{ id: 'x', durationMin: 43, rpe: 7 }] } as never], DAY(6))
  expect(s.monotony.value).toBeNull()
  expect(s.strain.value).toBeNull()
})

const lauf = (testSlug: string, values: Record<string, number>, day = '2026-10-01') => ({ testSlug, values, performedAt: `${day}T10:00:00.000Z`, metrics: {}, score: 1 }) as unknown as StoredResult

test('N2: je Strecke zählt nur der jüngste Lauf', () => {
  const neu = [lauf('run_1_5_mile', { durationSeconds: 540 }), lauf('cooper_12min', { distanceM: 3000 })]
  const cs = criticalSpeed([...neu, lauf('cooper_12min', { distanceM: 2600 }, '2026-07-15')])!
  expect(cs.speed).toBeCloseTo(3.256, 2)
  expect(cs.from).toHaveLength(2)
})

test('M9: auch ohne Wert wird gesagt, warum', () => {
  expect(criticalSpeedIssue([lauf('run_1_5_mile', { durationSeconds: 1000 }), lauf('cooper_12min', { distanceM: 2500 })])).toEqual({ outside: 1, implausible: false })
  expect(criticalSpeedIssue([lauf('run_1_5_mile', { durationSeconds: 600 }), lauf('cooper_12min', { distanceM: 2500 })])).toEqual({ outside: 0, implausible: true })
  const t = (values: Record<string, number>) => assessQuality({ testSlug: 'critical_speed_run', score: null, values, performedAt: '2026-10-01T10:00:00.000Z', protocol: {} } as never).reasons
  expect(t({ run1DistanceM: 800, run1Seconds: 100, run2DistanceM: 2400, run2Seconds: 520 })).toContain('quality.runOutside')
  expect(t({ run1DistanceM: 2400, run1Seconds: 520, run2DistanceM: 2500, run2Seconds: 600 })).toContain('quality.csImplausible')
})

test('S2: ein alter Zirkelwert heisst nicht «noch nicht gemessen»', () => {
  const alt = { testSlug: 'fatigue_circuit_4x30s', values: {}, metrics: { fatigue_index_percent: 13.3 }, deriveVersion: '2026.12.1', performedAt: '2026-10-01T10:00:00.000Z', protocol: {}, score: 1 } as unknown as StoredResult
  const m = moduleReadout([alt], 'combat')!.metrics.find((x) => x.key === 'fatigue_index_percent')!
  expect(m).toMatchObject({ latest: null, outdated: true })
})

// --- M4: Registertexte in acht Sprachen --------------------------------------

const ZEHN = ['one_rm_kg', 'fight_endurance_score', 'fatigue_index_percent', 'load_spike', 'durability_retention_pct', 'fuel_sport_carbs_g_per_kg', 'load_monotony', 'acute_chronic_ratio', 'readiness_band', 'critical_speed_m_s']
const zahlen = (text: string) => (text.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) ?? []).sort().join(' ')

test('M4: die zehn Registertexte gibt es in acht Sprachen mit denselben Zahlen', () => {
  for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']) {
    const d = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).formulaText
    for (const key of ZEHN) {
      const de = formulaFor(key)!
      for (const feld of ['formula', 'note'] as const) {
        const text: string = d?.[key]?.[feld] ?? ''
        expect(text, `${lang} ${key}.${feld}`).not.toBe('')
        if (lang === 'de') expect(text).toBe(de[feld])
        else {
          expect(text, `${lang} ${key}.${feld} ist unübersetzt`).not.toBe(de[feld])
          expect(zahlen(text), `${lang} ${key}.${feld}`).toBe(zahlen(de[feld]))
        }
      }
    }
  }
})

test('Lücken: fehlende Tage und betroffene Wochen werden gezählt', () => {
  const heute = '2026-12-22'
  const tage = Array.from({ length: 28 }, (_, n) => new Date(Date.parse(heute) - n * 86_400_000).toISOString().slice(0, 10))
  const eintrag = (day: string) => ({ day, sessions: [], restDay: true }) as unknown as StoredDiaryEntry
  const eintragMit = (day: string) => ({ day, sessions: [{ durationMin: 60, rpe: 5 }] }) as unknown as StoredDiaryEntry
  // Einheit heute und am ältesten Tag, dazwischen lauter gesetzte Ruhetage.
  const alle = tage.map((d, n) => (n === 0 || n === 27 ? eintragMit(d) : eintrag(d)))
  expect(loadGaps(alle, heute)).toMatchObject({ weeks: 0, days: 0 })
  expect(loadGaps(alle.filter((_, n) => n !== 3 && n !== 4 && n !== 20), heute)).toMatchObject({ weeks: 2, days: 3, missing: [tage[3], tage[4], tage[20]] })
})

// --- Zweite Nachprüfung ------------------------------------------------------

const HEUTE = '2026-12-22'
const vorTagen = (n: number) => new Date(Date.parse(HEUTE) - n * 86_400_000).toISOString().slice(0, 10)
/** n Tage zurück: fünf Einheiten zu 300, zwei Ruhetage je Woche. */
const woche = (n: number) =>
  ({ day: vorTagen(n), sessions: n % 7 === 5 || n % 7 === 6 ? [] : [{ durationMin: 60, rpe: 5 }], restDay: n % 7 === 5 || n % 7 === 6, sleepHours: 7, energy: null, stress: null, soreness: null }) as unknown as StoredDiaryEntry
const nurSchlaf = (n: number) => ({ ...woche(n), sessions: [], restDay: undefined }) as unknown as StoredDiaryEntry

test('N3: ein Check-in am Morgen setzt die Wochenlast nicht «darunter»', () => {
  const bisGestern = Array.from({ length: 45 }, (_, i) => woche(i + 1))
  const last = readinessContext([...bisGestern, nurSchlaf(0)], [], HEUTE).components.find((c) => c.key === 'load7')!
  expect(last.current).toBe(1500)
  expect(last.status).not.toBe('below')
})

test('N4: Einträge ohne Einheit und ohne Erklärung sind keine Ruhetage', () => {
  const tagebuch = [...Array.from({ length: 21 }, (_, i) => nurSchlaf(i + 7)), ...Array.from({ length: 7 }, (_, i) => woche(i))]
  expect(acuteChronic(tagebuch, HEUTE)).toBeNull()
})

test('N4: ein Tag mit importierter Aktivität und ohne Einheit ist unbekannt', () => {
  const tagebuch = Array.from({ length: 40 }, (_, i) => woche(i))
  expect(acuteChronic(tagebuch, HEUTE)).not.toBeNull()
  expect(acuteChronic(tagebuch, HEUTE, new Set([vorTagen(5)]))).toBeNull()
})

test('N5: bei fast gleicher Last nennt die Monotonie nicht «zu wenig Daten»', () => {
  const gleich = Array.from({ length: 40 }, (_, i) => ({ ...woche(i), sessions: [{ durationMin: 60, rpe: 5 }] }) as unknown as StoredDiaryEntry)
  const m = loadSummary(gleich, HEUTE).monotony
  expect(m.value).toBeNull()
  expect(m.warnings).not.toContain('insufficient_data')
})

test('N5, N6, M4: Texte nennen keine alten Regeln und die neuen überall', () => {
  for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']) {
    const d = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
    expect(d.load.detail.method, lang).toContain('5 %')
    expect(d.load.detail.method, lang).not.toMatch(/(^|[^\d])5 (erfassten|recorded)/)
    expect(d.load.evenLoad, lang).toContain('5 %')
    expect(d.formulaText.critical_speed_m_s.formula, lang).toContain('90')
    expect(d.formulaText.one_rm_kg.reference, lang).toContain('Reynolds')
    expect(d.formulaText.acute_chronic_ratio.reference, lang).toContain('Lolli')
    if (lang !== 'de') {
      expect(d.formulaText.one_rm_kg.reference, lang).not.toContain('Gültigkeitsgrenze')
      expect(d.formulaText.acute_chronic_ratio.reference, lang).not.toContain('Kritik:')
    }
  }
})

test('N4: die als Ruhetag gezählten Tage lassen sich benennen', () => {
  const tagebuch = Array.from({ length: 40 }, (_, i) => woche(i))
  const tage = restDays(tagebuch, HEUTE)
  expect(tage).toContain(vorTagen(5))
  expect(tage).not.toContain(vorTagen(4))
  expect(restDays(tagebuch, HEUTE, new Set([vorTagen(5)]))).not.toContain(vorTagen(5))
})

// --- Sprung trotz Lücken -----------------------------------------------------

/** Vier Vorwochen zu 1500, die laufende mit `rpe` je Einheit; `fehlt` sind Tage zurück ohne Eintrag. */
const sprung = (rpe: number, fehlt: number[]) =>
  loadSpike(
    loadSummary(
      Array.from({ length: 37 }, (_, i) => (i < 7 && woche(i).sessions.length ? ({ ...woche(i), sessions: [{ durationMin: 60, rpe }] } as unknown as StoredDiaryEntry) : woche(i))).filter(
        (_, i) => !fehlt.includes(i),
      ),
      HEUTE,
    ),
  )

test('Sprung: Lücke nur in der laufenden Woche, bekannte Tage reichen allein', () => {
  // Vier bekannte Einheiten zu 600 = 2400 gegen 1500: mindestens 60 %.
  expect(sprung(10, [1])).toEqual({ spike: true, pct: 60, atLeast: true })
  // Vier zu 360 = 1440: kein Urteil, weder Sprung noch Entwarnung.
  expect(sprung(6, [1])).toEqual({ spike: false, pct: null, atLeast: false })
})

test('Sprung: Lücke im Vergleichszeitraum allein ändert die Rechnung der vollen Woche nicht', () => {
  expect(sprung(10, [10])).toEqual({ spike: true, pct: 100, atLeast: false })
})

test('Sprung: Lücke in beiden Zeiträumen meldet nichts', () => {
  expect(sprung(10, [1, 10])).toEqual({ spike: false, pct: null, atLeast: false })
})

test('H2 und Registertexte: 90 Tage vor dem jüngsten Lauf; Regel zum Ruhetag bei Nr. 11, 29, 30, 34', () => {
  const de = JSON.parse(readFileSync('src/i18n/de.extra.json', 'utf8')).formulaText
  expect(de.critical_speed_m_s.formula).toContain('höchstens 90 Tage vor dem jüngsten Lauf')
  for (const key of ['load_spike', 'load_monotony', 'acute_chronic_ratio', 'readiness_band']) expect(formulaFor(key)!.formula, key).toContain('nur als ausdrücklich gesetzter Ruhetag')
})

test('H3: Sprungtexte in acht Sprachen tragen die Bedingung; Strain nennt bei gleicher Last keine fehlende Angabe', () => {
  for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']) {
    const d = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
    const bedingung: string = d.load.detail.spikeCondition
    expect(bedingung, lang).toBeTruthy()
    for (const r of ['load_spike_review', 'load_plus_recovery']) for (const k of ['body', 'body_atLeast']) expect(d.hints.rule[r][k], `${lang} ${r}.${k}`).toContain(bedingung)
  }
  const gleich = Array.from({ length: 40 }, (_, i) => ({ ...woche(i), sessions: [{ durationMin: 60, rpe: 5 }] }) as unknown as StoredDiaryEntry)
  const strain = loadSummary(gleich, HEUTE).strain
  expect(strain.value).toBeNull()
  expect(strain.warnings).not.toContain('missing_input')
})
