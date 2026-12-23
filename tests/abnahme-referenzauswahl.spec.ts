import { expect, test } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { pruefeHerkunft } from '../src/data/referenceBase/check'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { selectReferences, type SubjectContext } from '../src/domain/referenceSelection'

/**
 * Unabhängige Abnahme A05 (docs/sprint/ABNAHME-PAKETE.md): Referenzschema und Auswahl, gegen
 * Masterauftrag D.5 und die Altersentscheidung der Nachsteuerung 16:00. Reine Fachlogik.
 */

const person = (over: Partial<SubjectContext> = {}): SubjectContext => ({
  sex: 'male', ageYears: 12, disciplineIds: [], method: null, protocolVersion: null, ...over,
})
const griff = (kg: number, s: SubjectContext, posture = 1) => selectReferences('grip_strength', { gripKg: kg, posture }, s)

test('A05-1: Griffkraft nach Dodds nur im genannten Lebensjahr, dazwischen kein Vergleich', () => {
  for (const sex of ['male', 'female'] as const) {
    for (let ageYears = 0; ageYears < 20; ageYears++) {
      const anzahl = griff(22, person({ sex, ageYears })).all.length
      expect(anzahl, `${sex} ${ageYears}`).toBe([5, 10, 15].includes(ageYears) ? 1 : 0)
    }
  }
})

test('Griffkraft: jede Haltung nur mit der Quelle, die so gemessen hat', () => {
  const regeln = (posture: Record<string, number>, ageYears: number) =>
    selectReferences('grip_strength', { gripKg: 45, grip_mean_kg: 45, ...posture }, person({ ageYears })).all.map((c) => c.comparison.entry.id!.split('-')[1])
  expect(regeln({ posture: 1 }, 30)).toEqual(['intl'])
  expect(regeln({ posture: 3 }, 30)).toEqual(['genofit'])
  // Stehend mit gebeugtem Ellbogen und ohne Angabe: keine Quelle passt.
  for (const values of [{ posture: 2 }, {}] as Record<string, number>[]) for (const alter of [5, 10, 15, 30]) expect(regeln(values, alter)).toEqual([])
})

test('A05-1: ein Geburtstag allein macht aus einem guten keinen schwachen Wert', () => {
  // Mit Haltung «sitzend»; ohne sie gibt es bei Kindern keinen Vergleich, und der Fall wäre leer.
  const p = (ageYears: number) => {
    const c = griff(22, person({ ageYears })).all[0]?.comparison
    return c?.orientationPercentile ?? c?.percentile ?? c?.percentileRange?.from ?? c?.percentileRange?.to ?? null
  }
  const spruenge: string[] = []
  for (let a = 3; a < 19; a++) {
    const vor = p(a), nach = p(a + 1)
    if (vor != null && nach != null && Math.abs(vor - nach) >= 25) spruenge.push(`${a}→${a + 1}: P${vor}→P${nach}`)
  }
  expect(spruenge).toEqual([])
})

test('A05-2: jede Regel mit Stufe stammt aus der zweitgelesenen Basis und trägt eine prüfbare Fundstelle', () => {
  const kennungen = new Set(REFERENZBASIS.eintraege.map((e) => e.id))
  // Eigene Auswertungen offener Daten und Behördenberichte haben keine DOI; ihre Fundstelle ist die Adresse.
  const fremd = REFERENCES.filter((e) => !e.id || !kennungen.has(e.id) || !(e.id.startsWith('opl-') ? /https:\/\/www\.openpowerlifting\.org/ : e.source.license === 'public_domain' ? /https:\/\/www\.cdc\.gov\/nchs\// : /doi\.org/).test(e.source.study))
  const sel = griff(45, person({ ageYears: 55, disciplineIds: ['fencing'], mainSport: { disciplineId: 'fencing', performanceLevel: 'recreational', position: '', weightClass: '' } }))
  expect(sel.primary).toBeNull()
  expect(fremd.map((e) => `${e.testSlug}: ${e.source.study}`)).toEqual([])
  // Die Bauprüfung findet solche Werte selbst.
  expect(pruefeHerkunft(REFERENCES, REFERENZBASIS)).toEqual([])
  const erste = REFERENCES[0]
  expect(pruefeHerkunft([{ ...erste, id: undefined }], REFERENZBASIS)).toHaveLength(1)
  expect(pruefeHerkunft([{ ...erste, id: 'von-hand' }], REFERENZBASIS)).toHaveLength(1)
  expect(pruefeHerkunft([{ ...erste, source: { ...erste.source, study: 'Lehrbuch' } }], REFERENZBASIS)).toHaveLength(1)
})

test('A05-3: SJFT-Junioren bis einschliesslich 21, Senioren darüber', () => {
  const alter = REFERENCES.filter((e) => e.testSlug === 'special_judo_fitness_test').map((e) => [e.ageMin, e.ageMax])
  expect(alter.filter(([, max]) => max < 100).every(([, max]) => max === 21)).toBe(true)
  expect(alter.filter(([, max]) => max > 100).every(([min]) => min === 22)).toBe(true)
})

test('A05-4: vermerkte Abweichung sperrt den Vergleich bei jedem Test', () => {
  const offen: string[] = []
  for (const e of REFERENCES) {
    const s: SubjectContext = {
      sex: e.sex === 'all' ? 'male' : e.sex, ageYears: e.ageMin, disciplineIds: e.disciplineIds ?? [],
      mainSport: { disciplineId: e.disciplineIds?.[0] ?? null, performanceLevel: e.requires?.performanceLevels?.[0] ?? 'elite', position: '', weightClass: '' },
      method: e.requires?.methods?.[0] ?? null, protocolVersion: e.requires?.protocolVersions?.[0] ?? null, protocolDeviated: true,
      bodyWeightKg: e.requires?.bodyWeightKg ? e.requires.bodyWeightKg.above + 1 : null,
    }
    const wert = e.values?.[4] ?? e.mean ?? 25
    const treffer = (x: SubjectContext) => selectReferences(e.testSlug, { ...e.requires?.values, [e.metricKey]: wert, reps: 1 }, x).all.length
    expect(treffer({ ...s, protocolDeviated: false }), `${e.id}: Gegenprobe ohne Abweichung`).toBeGreaterThan(0)
    if (treffer(s)) offen.push(e.id ?? e.testSlug)
  }
  expect(offen).toEqual([])
})
