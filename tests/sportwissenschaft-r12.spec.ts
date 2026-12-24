import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { powerAtLactateThreshold } from '../src/lib/metrics'
import { acuteChronic as diaryAcuteChronic } from '../src/domain/diary'
import { RATING_THRESHOLDS } from '../src/domain/rating'
import { robustScale } from '../src/domain/readinessContext'
import { bmrMifflin, itemFromCore, KCAL_PER_KG_BODY_MASS, observedTdee, OBSERVED_WEIGHT_SPAN_DAYS } from '../src/domain/nutrition'
import { acuteChronic, activityLoad, dailySeries, formWord, monotony, NO_HR_FACTOR, shiftDay, taperProjection, zoneBounds, type DailySeries } from '../src/domain/runMetrics'
import type { MethodRule, ProgramIndex } from '../src/domain/libraryTypes'
import type { StoredActivity, StoredDiaryEntry, StoredMeal } from '../src/lib/store/localStore'

/**
 * R12.15 — sportwissenschaftliche Vertiefung (docs/r12/sportwissenschaft.md,
 * Prüfbögen in docs/r12/abnahmemappe/).
 *
 * Zwei Teile:
 * 1. Quellen der Trainingsbibliothek: was an der Primärquelle (PubMed,
 *    Crossref, doi.org) als falsch erkannt wurde, darf nicht zurückkommen;
 *    der Prüfstatus bleibt «ungeprüft» (Regel 11).
 * 2. Formeln der Klassen B und C aus docs/r11/sportwissenschaft.md,
 *    UNABHÄNGIG vom Code nachgerechnet: geschlossene Form statt Schleife,
 *    Werte aus der Originalarbeit, Rechenweg im Kommentar. Wo eine Zahl eine
 *    Festlegung ohne Quelle ist (C), wird sie nur festgehalten — eine
 *    Änderung soll auffallen, nicht verhindert werden.
 */

const lib = new URL('../src/data/library/', import.meta.url)
const index = JSON.parse(readFileSync(new URL('programIndex.json', lib), 'utf8')) as ProgramIndex
const seedKorr = JSON.parse(readFileSync(new URL('../content/library/kydon_program_seed_korrekturen.json', import.meta.url), 'utf8')) as {
  corrections: { nr: number; rule_id: string; test_id?: string; plan_id?: string; field: string; from: unknown; to: unknown; grund: string }[]
}
const exerciseSources = readdirSync(lib.pathname + 'exerciseTexts').flatMap((f) =>
  Object.entries(JSON.parse(readFileSync(new URL(`exerciseTexts/${f}`, lib), 'utf8')) as Record<string, { sources: { label: string; url: string }[] }>).flatMap(([id, x]) =>
    x.sources.map((s) => ({ id, ...s })),
  ),
)
const rule = (id: string) => index.methodRules.find((r) => r.rule_id === id) as MethodRule

test.describe('Quellen der Trainingsbibliothek (R12.15)', () => {
  /** An der Primärquelle geprüft und falsch: 404, fremde Arbeit, nicht in PubMed oder zurückgezogen. */
  const FALSCH = [
    '10.1007/s40279-013-0029-y', // 404; Buchheit & Laursen 2013 Part I ist …-x
    '10.1016/j.jesf.2018.03.002', // Sum et al. 2018, nicht Kotarsky
    '10.1016/j.jshs.2023.10.003', // Farrell et al. 2024 (Schlaganfall), nicht Konrad
    '10.1016/j.jshs.2024.03.005', // Clarkson et al. 2024 (Blutflussrestriktion), nicht Nunes
    '10.1007/s40279-014-0159-6', // 404
    '10.1080/02640414.2020.1800927', // 404
    '10.1136/bjsports-2018-099661', // 404
    'scholarworks.sjsu.edu/etd_theses/4542', // fachfremde Abschlussarbeit
    'pubmed.ncbi.nlm.nih.gov/28614062', // PMID nicht vorhanden
    'PMC12363431', // Quintana-Cepedal et al. 2025: zurückgezogen
  ]

  test('Regression: keine der als falsch erkannten Quellen kommt in Regeln, Tests oder Übungen vor', () => {
    const ruleDois = index.methodRules.flatMap((r) => (r.evidence_refs ?? []).map((x) => `${r.rule_id} ${x.doi}`))
    const testDois = index.tests.map((t) => `${t.test_id} ${t.typical_error?.source_ref?.doi ?? ''}`)
    const exUrls = exerciseSources.map((s) => `${s.id} ${s.url}`)
    for (const bad of FALSCH) for (const line of [...ruleDois, ...testDois, ...exUrls]) expect(line, bad).not.toContain(bad)
  })

  test('Regression: Buchheit & Laursen 2013 mit gültiger DOI an allen vier Regeln', () => {
    for (const id of ['MR_K4', 'MR_L3', 'MR_TS7', 'MR_K1']) {
      expect(rule(id).evidence_refs?.map((r) => r.doi), id).toContain('10.1007/s40279-013-0029-x')
    }
  })

  test('jede Seed-Korrektur ist im Bau angekommen; keine berührt Prüfstatus oder Kennung (Regel 11)', () => {
    expect(seedKorr.corrections.length).toBeGreaterThan(0)
    for (const c of seedKorr.corrections) {
      expect(['review_status', 'rule_id', 'method_id', 'test_id', 'plan_id'], `${c.nr}`).not.toContain(c.field)
      const ziel = c.plan_id ? index.plans.find((x) => x.plan_id === c.plan_id) : c.test_id ? index.tests.find((x) => x.test_id === c.test_id) : rule(c.rule_id)
      expect((ziel as unknown as Record<string, unknown>)[c.field], `${c.nr} ${c.plan_id ?? c.test_id ?? c.rule_id}.${c.field}`).toEqual(c.to)
      expect(c.grund.length, `${c.nr}: Begründung`).toBeGreaterThan(20)
    }
    for (const r of index.methodRules) expect(r.review_status, r.rule_id).toBe('DRAFT_UNREVIEWED')
  })

  test('M1: kein «typischer Messfehler (Literatur)» ohne tragende Quelle — bis zur Entscheidung ausgeblendet (Regel 6)', () => {
    // Hopkins 2000 ist eine Methodenarbeit; testspezifische Werte stehen dort nicht.
    for (const x of index.tests) expect(x.typical_error ?? null, x.test_id).toBeNull()
    const m1 = seedKorr.corrections.filter((c) => c.test_id && c.field === 'typical_error')
    expect(m1.length).toBe(10)
    for (const c of m1) expect((c.from as { source_ref: { doi: string } }).source_ref.doi).toBe('10.2165/00007256-200030010-00001')
  })

  test('neu eingetragene Quellen: DOI-Form, eindeutig je Regel, Volltext nur mit Beleg als geprüft ausgegeben', () => {
    const audit = JSON.parse(readFileSync(new URL('../docs/training-engine-pruefung.json', import.meta.url), 'utf8')) as { regeln: { id: string; quellen: { doi: string; fulltext_geprueft: boolean }[] }[] }
    const belegt = new Set(audit.regeln.flatMap((r) => r.quellen.filter((q) => q.fulltext_geprueft).map((q) => `${r.id} ${q.doi}`)))
    for (const c of seedKorr.corrections.filter((x) => x.field === 'evidence_refs')) {
      const alt = new Set((c.from as { doi: string }[]).map((x) => x.doi))
      const refs = c.to as { doi: string; cite: string; fulltext_checked: boolean }[]
      expect(new Set(refs.map((x) => x.doi)).size, c.rule_id).toBe(refs.length)
      for (const ref of refs) {
        expect(ref.doi).toMatch(/^10\.\d{4,}\//)
        expect(ref.cite).toMatch(/\b(19|20)\d\d\b/)
        // Neu eingetragen oder korrigiert: «Volltext geprüft» nur, wo die Quellenprüfung es belegt.
        if (!alt.has(ref.doi)) expect(ref.fulltext_checked, `${c.rule_id} ${ref.doi}`).toBe(belegt.has(`${c.rule_id} ${ref.doi}`))
      }
    }
  })

  test('ohne Studienquelle bleiben genau die drei Regeln, für die keine tragende Quelle gefunden wurde', () => {
    // MR_H3 (Stationsausdauer): nur eine beobachtende Bedarfsanalyse; MR_TS5 (Deload): keine Wirksamkeitsquelle,
    // ein RCT spricht eher dagegen; MR_TS25 (Priming): die Literatur nennt andere Lasten und Zeitfenster.
    // Begründung und Vorschlag: docs/r12/abnahmemappe/methodenregeln.md.
    const ohne = index.methodRules.filter((r) => !(r.evidence_refs ?? []).length).map((r) => r.rule_id).sort()
    expect(ohne).toEqual(['MR_H3', 'MR_TS25', 'MR_TS5'])
  })

  test('Regression: Evidenzhinweis passt zur Regel — kein Supersatz-Text bei Drop Sets, Deload-Hinweis nicht doppelt', () => {
    expect(rule('MR_TS13').evidence_note ?? '').not.toMatch(/Supersatz/)
    expect(rule('MR_TS15').evidence_note ?? '').toMatch(/Supersatz/)
    expect(rule('MR_TS15').evidence_note ?? '').not.toMatch(/Cluster/)
    const ts5 = rule('MR_TS5').evidence_note ?? ''
    expect(ts5.split('v4.1').length - 1).toBe(1)
  })

  test('Regression: Übungsquellen nennen die richtige Arbeit', () => {
    const src = (id: string, url: string) => exerciseSources.find((s) => s.id === id && s.url === url)
    // Kotarsky et al. 2018, J Strength Cond Res 32(3):651–659 (PMID 29466268)
    expect(src('EX_BW_034_LIEGESTUTZ', 'https://doi.org/10.1519/JSC.0000000000002345')?.label).toBe('Kotarsky et al., J Strength Cond Res')
    // Falatic et al. 2015, J Strength Cond Res 29(7):1943–1947 (PMID 26102260)
    expect(src('EX_KB_078_KETTLEBELL_SWING', 'https://doi.org/10.1519/JSC.0000000000000845')).toBeTruthy()
    // Konrad et al. 2024, J Sport Health Sci 13(2):186–194 (PMID 37301370) — chronisches Dehnen
    expect(src('EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION', 'https://doi.org/10.1016/j.jshs.2023.06.002')).toBeTruthy()
    // Behm et al. 2016 (PMID 26642915) — akute Wirkung, passend zur Aussage im Aufwärmen
    expect(src('EX_MOB_097_WORLD_S_GREATEST_STRETCH', 'https://doi.org/10.1139/apnm-2015-0235')).toBeTruthy()
    // Carvajal-Espinoza et al. 2025 statt «Nimphius»: die verlinkte Meta-Analyse
    expect(src('EX_SPD_091_REAKTIVE_AGILITAT', 'https://doi.org/10.1007/s42978-025-00333-z')?.label).toMatch(/^Carvajal-Espinoza/)
  })
})

test.describe('Laktatschwelle in Stufenfolge (V6)', () => {
  test('Regression: erhöhter Anfangswert verschiebt die 4-mmol-Schwelle nicht auf eine frühere Stufe', () => {
    // Stufe 150 W mit 4,2 mmol/l (z. B. nach dem Einfahren), danach 2,0 → 3,0 → 3,9 → 6,0.
    // Erster Anstieg über 4 mmol/l zwischen 300 W (3,9) und 350 W (6,0):
    // 300 + (4 − 3,9) / (6,0 − 3,9) · 50 = 300 + 0,1/2,1 · 50 = 302,381 W.
    // Nach Laktat sortiert (bis R12.15) kam 300 + (0,1/0,3)·(150 − 300) = 250 W heraus.
    const stages = [
      { powerWatts: 150, lactateMmolL: 4.2 },
      { powerWatts: 200, lactateMmolL: 2.0 },
      { powerWatts: 250, lactateMmolL: 3.0 },
      { powerWatts: 300, lactateMmolL: 3.9 },
      { powerWatts: 350, lactateMmolL: 6.0 },
    ]
    expect(powerAtLactateThreshold(stages)).toBeCloseTo(300 + (0.1 / 2.1) * 50, 6)
    // Reihenfolge der Eingabe spielt keine Rolle: gelesen wird nach Belastung.
    expect(powerAtLactateThreshold([...stages].reverse())).toBeCloseTo(302.381, 3)
    // Laufband: dieselbe Logik über die Geschwindigkeit.
    const run = [
      { speedKmh: 10, lactateMmolL: 1.5 },
      { speedKmh: 12, lactateMmolL: 2.5 },
      { speedKmh: 14, lactateMmolL: 3.5 },
      { speedKmh: 16, lactateMmolL: 5.5 },
    ]
    // 14 + (4 − 3,5)/(5,5 − 3,5) · 2 = 14,5 km/h
    expect(powerAtLactateThreshold(run, 4, 'speedKmh')).toBeCloseTo(14.5, 6)
    // Genau 4,0 an einer Stufe → diese Stufe.
    expect(powerAtLactateThreshold([{ powerWatts: 200, lactateMmolL: 2 }, { powerWatts: 250, lactateMmolL: 4 }])).toBe(250)
    // Schwelle nur am Anfang überschritten, danach nie wieder → kein Wert.
    expect(powerAtLactateThreshold([{ powerWatts: 150, lactateMmolL: 4.5 }, { powerWatts: 200, lactateMmolL: 2 }, { powerWatts: 250, lactateMmolL: 3 }])).toBeNull()
  })
})

/** Ein Lauf ohne Puls: Last = Stunden · 0,75² · 100 (NO_HR_FACTOR.run). */
let nAct = 0
function run(day: string, minutes: number): StoredActivity {
  return {
    id: `r${nAct++}`, source: 'strava', startedAt: `${day}T07:00:00.000Z`, day, hour: 7, sport: 'run', name: 'Lauf',
    distanceM: 10000, movingS: minutes * 60, elapsedS: minutes * 60, avgHr: null, maxHr: null, elevM: 0, gear: null, calories: null, cadence: null,
  } as unknown as StoredActivity
}
const series = (load: number[]): DailySeries => ({ days: load.map((_, i) => shiftDay('2026-01-01', i)), load, fitness: load.map(() => 0), fatigue: load.map(() => 0), form: load.map(() => 0) })

test.describe('Belastungsmodell: unabhängig nachgerechnet (E8, E9, E11, U3)', () => {
  const L = 0.75 * 0.75 * 100 // 1 h Lauf ohne Puls = 56,25

  test('Last ohne Puls: Stunden · Faktor² · 100 (C, Faktoren ohne Quelle); mit Puls: Stunden · Anteil² · 100 (an TRIMP angelehnt)', () => {
    expect(activityLoad(run('2026-01-01', 60), { restHr: 50, thresholdHr: null }).load).toBeCloseTo(L, 9)
    // Festgehalten (C): die Faktoren je Sportart. Eine Änderung muss im Formelregister und in der Abnahmemappe stehen.
    expect(NO_HR_FACTOR).toEqual({ strength: 0.55, bike: 0.65, hike: 0.6, run: 0.75, trail: 0.8, swim: 0.6, other: 0.6 })
    // 1 h bei 150 Schlägen, Ruhe 50, Schwelle 170: (100/120)² · 100 = 69,444
    const withHr = { ...run('2026-01-01', 60), avgHr: 150 } as StoredActivity
    expect(activityLoad(withHr, { restHr: 50, thresholdHr: 170 }).load).toBeCloseTo((100 / 120) ** 2 * 100, 9)
  })

  test('Fitness/Ermüdung nach Banister (EWMA 1/42 und 1/7): geschlossene Form nach Belastungsstopp', () => {
    // 28 Tage täglich L, dann 14 Tage nichts. Start = Mittel der ersten 28 Tage = L → bis Tag 28 bleibt alles L.
    // Nach k Ruhetagen: Fitness = L·(41/42)^k, Ermüdung = L·(6/7)^k (geometrischer Zerfall des EWMA).
    const start = '2026-01-01'
    const acts = Array.from({ length: 28 }, (_, i) => run(shiftDay(start, i), 60))
    const s = dailySeries(acts, { restHr: 50, thresholdHr: null }, shiftDay(start, 27 + 14))!
    const k = 14
    const fit = L * (41 / 42) ** k
    const fat = L * (6 / 7) ** k
    expect(s.fitness.at(-1)).toBeCloseTo(fit, 9)
    expect(s.fatigue.at(-1)).toBeCloseTo(fat, 9)
    // (41/42)^14 = 0,71368; (6/7)^14 = 0,11557 → Form = 56,25 · 0,59811 = 33,64
    expect(s.form.at(-1)).toBeCloseTo(33.64, 2)
    expect(formWord(s.form.at(-1)!)).toBe('very_fresh')
  })

  test('Wortgrenzen der Form −25/−10/+5/+15 (C, festgehalten)', () => {
    expect([-25.01, -25, -10, -9.99, 5, 5.01, 15, 15.01].map(formWord)).toEqual(['very_loaded', 'building', 'building', 'balanced', 'balanced', 'fresh', 'fresh', 'very_fresh'])
  })

  test('Taper-Projektion: 55 % Restlast liegt im Band von Bosquet 2007 (Umfang −41 bis −60 %), Formwert in geschlossener Form', () => {
    // Bosquet et al. 2007 (PMID 17762369): Umfang um 41–60 % senken → Restanteil 0,40–0,59.
    expect(0.55).toBeGreaterThanOrEqual(1 - 0.6)
    expect(0.55).toBeLessThanOrEqual(1 - 0.41)
    // Gleichgewicht: 28+ Tage konstant L, Fitness = Ermüdung = L. Dann 13 Tage 0,55·L (bis zum Vortag):
    // Form = 0,45·L·((41/42)^13 − (6/7)^13) = 0,45 · 56,25 · 0,59625 = 15,09
    const s = series(Array.from({ length: 35 }, () => L))
    s.fitness = s.load.map(() => L)
    s.fatigue = s.load.map(() => L)
    const t = taperProjection(s, shiftDay(s.days.at(-1)!, 14))!
    expect(t.formOnRaceDay).toBeCloseTo(0.45 * L * ((41 / 42) ** 13 - (6 / 7) ** 13), 9)
    expect(t.formOnRaceDay).toBeCloseTo(15.09, 2)
  })

  test('A:C entkoppelt (Läufe) und gekoppelt (Tagebuch) liefern für dieselben Lasten verschiedene Zahlen (Lolli 2019)', () => {
    // 28 Tage je 10, dann 7 Tage je 20.
    const loads = [...Array.from({ length: 28 }, () => 10), ...Array.from({ length: 7 }, () => 20)]
    // Entkoppelt: 140 / (280 / 4) = 2,0
    expect(acuteChronic(series(loads))).toBeCloseTo(2.0, 9)
    // Gekoppelt (die letzten 7 Tage stecken im 28-Tage-Mittel): 20 / ((21·10 + 7·20)/28) = 20 / 12,5 = 1,6
    const diary = loads.map((l, i) => ({ day: shiftDay('2026-01-01', i), sessions: [{ durationMin: l, rpe: 1 }] })) as unknown as StoredDiaryEntry[]
    expect(diaryAcuteChronic(diary, shiftDay('2026-01-01', 34))).toBeCloseTo(1.6, 9)
  })

  test('Monotonie nach Foster 1998: Mittel/SD, SD durch n (die Quelle lässt n oder n−1 offen)', () => {
    const w = [300, 0, 400, 0, 500, 200, 0]
    const m = w.reduce((a, b) => a + b, 0) / 7
    const sdN = Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / 7)
    const sdN1 = Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / 6)
    expect(monotony(series(w))).toBeCloseTo(m / sdN, 9)
    // Mit n−1 wäre der Wert um √(6/7) kleiner: festgehalten, damit die Wahl sichtbar bleibt.
    expect((m / sdN1) / (m / sdN)).toBeCloseTo(Math.sqrt(6 / 7), 9)
  })
})

/** Standardnormalverteilung über erf (Abramowitz & Stegun 7.1.26, Fehler < 1,5·10⁻⁷). */
function phi(z: number): number {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2
}

test.describe('Statistische Konventionen: nachgerechnet (D6, U4)', () => {
  test('Einordnungsgrenzen sind ganze SD-Abstände der Normalverteilung: Φ(−1), Φ(0), Φ(1), Φ(2)', () => {
    const z = { average: -1, good: 0, very_good: 1, elite: 2 } as const
    for (const [level, zz] of Object.entries(z)) {
      const p = RATING_THRESHOLDS.find((x) => x.level === level)!.minPercentile
      expect(Math.abs(p - 100 * phi(zz)), level).toBeLessThan(0.05)
    }
  })

  test('robuster Massstab: MAD · 1,4826, und 1/1,4826 ist das 75-%-Quantil der Normalverteilung', () => {
    expect(phi(1 / 1.4826)).toBeCloseTo(0.75, 4)
    // Median 3, Abweichungen 2,1,0,1,97 → Median 1 → 1,4826; der Ausreisser zählt nicht.
    expect(robustScale([1, 2, 3, 4, 100])).toBeCloseTo(1.4826, 9)
  })
})

test.describe('Ernährung (U6)', () => {
  test('Mifflin 1990: vereinfachte Geschlechtsform weicht von der vollen Regressionsgleichung um < 1 % ab', () => {
    // Abstract (PMID 2305711): REE = 9,99·kg + 6,25·cm − 4,92·Jahre + 166·Geschlecht − 161;
    // vereinfacht: Männer 10·kg + 6,25·cm − 5·Jahre + 5, Frauen … − 161.
    const full = (kg: number, cm: number, y: number, male: boolean) => 9.99 * kg + 6.25 * cm - 4.92 * y + (male ? 166 : 0) - 161
    for (const [kg, cm, y, male] of [[80, 180, 30, true], [60, 165, 50, false], [100, 190, 70, true]] as const) {
      const app = bmrMifflin({ weightKg: kg, heightCm: cm, ageYears: y, sex: male ? 'male' : 'female' })!
      expect(app).toBeCloseTo(10 * kg + 6.25 * cm - 5 * y + (male ? 5 : -161), 9)
      expect(Math.abs(app - full(kg, cm, y, male)) / full(kg, cm, y, male)).toBeLessThan(0.01)
    }
  })

  test('Regression: beobachteter Umsatz verteilt die Gewichtsänderung auf 21 Tage (Abstand der Wochenmittel), nicht auf 28', () => {
    // 28 Tage gleiche Zufuhr, Gewicht fällt linear um 0,1 kg/Tag. Wahres Defizit: 0,1 · 7700 = 770 kcal/Tag.
    // Wochenmittel Tag 1–7 gegen Tag 22–28: Δ = −0,1 · 21 = −2,1 kg. Durch 21: +770; durch 28 wären es nur +577,5.
    const end = '2026-02-28'
    const days = Array.from({ length: 28 }, (_, i) => shiftDay(end, i - 27))
    const meals = days.map((d, i) => ({ id: `m${i}`, day: d, slot: 'lunch', items: [itemFromCore('haferflocken_zart', 500, `i${i}`)!], note: '', createdAt: `${d}T12:00:00.000Z`, updatedAt: `${d}T12:00:00.000Z` })) as unknown as StoredMeal[]
    const diary = days.map((d, i) => ({ day: d, weightKg: 80 - 0.1 * i, sessions: [] })) as unknown as StoredDiaryEntry[]
    const o = observedTdee(meals, diary, end)!
    expect(OBSERVED_WEIGHT_SPAN_DAYS).toBe(21)
    expect(o.weightDelta).toBeCloseTo(-2.1, 9)
    expect(o.tdee).toBe(Math.round(o.intakeMean + 0.1 * KCAL_PER_KG_BODY_MASS))
  })
})

test.describe('Zonen und Schwellen (E12, festgehalten)', () => {
  test('Zonen 85/90/95/100 % der Schwellenherzfrequenz (Lauf-Zonierung nach Friel, Buch, nicht gegengelesen)', () => {
    // 170 · 0,85 = 144,5 → 145; 153; 161,5 → 162; 170
    expect(zoneBounds(170)).toEqual([145, 153, 162, 170])
  })
})
