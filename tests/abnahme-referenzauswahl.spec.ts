import { expect, test } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { selectReferences, type SubjectContext } from '../src/domain/referenceSelection'

/**
 * Unabhängige Abnahme A05 (docs/sprint/ABNAHME-PAKETE.md): Referenzschema und Auswahl, gegen
 * Masterauftrag D.5 und die Altersentscheidung der Nachsteuerung 16:00. Reine Fachlogik.
 */

const person = (over: Partial<SubjectContext> = {}): SubjectContext => ({
  sex: 'male', ageYears: 12, disciplineIds: [], mainSport: null, method: null, protocolVersion: null, ...over,
})
const griff = (kg: number, s: SubjectContext) => selectReferences('grip_strength', { gripKg: kg }, s)

test('A05-1: ein Geburtstag allein macht aus einem guten keinen schwachen Wert', () => {
  test.fail(true, 'Mangel A05-1: Dodds gilt laut Fussnote für exakte Alter, die App legt die Werte über ±2 Jahre')
  const vor = griff(22, person({ ageYears: 12 })), nach = griff(22, person({ ageYears: 13 }))
  const p = (s: typeof vor) => s.all[0]?.comparison.percentile ?? s.all[0]?.comparison.percentileRange?.to ?? null
  expect(Math.abs((p(vor) ?? 0) - (p(nach) ?? 0))).toBeLessThan(25)
})

test('A05-2: jede Regel mit Stufe stammt aus der zweitgelesenen Basis und trägt eine prüfbare Fundstelle', () => {
  test.fail(true, 'Mangel A05-2: Fecht-Griffkraft ohne Zweitlesung, n und Fundstelle trägt eine Stufe')
  const kennungen = new Set(REFERENZBASIS.eintraege.map((e) => e.id))
  const fremd = REFERENCES.filter((e) => !e.id || !kennungen.has(e.id) || !/doi\.org/.test(e.source.study))
  const sel = griff(45, person({ ageYears: 55, disciplineIds: ['fencing'], mainSport: { disciplineId: 'fencing', performanceLevel: 'recreational', position: '', weightClass: '' } }))
  expect(fremd.map((e) => `${e.testSlug}: ${e.source.study}`)).toEqual([])
})

test('A05-3: SJFT-Junioren bis einschliesslich 21, Senioren darüber', () => {
  test.fail(true, 'Mangel A05-3: Altersgrenze 20/21 statt 21/22')
  const alter = REFERENCES.filter((e) => e.testSlug === 'special_judo_fitness_test').map((e) => [e.ageMin, e.ageMax])
  expect(alter.filter(([, max]) => max < 100).every(([, max]) => max === 21)).toBe(true)
  expect(alter.filter(([, max]) => max > 100).every(([min]) => min === 22)).toBe(true)
})

test('A05-4: vermerkte Abweichung sperrt den Vergleich bei jedem Test', () => {
  test.fail(true, 'Mangel A05-4: Abweichung und Abbruch sperren nur den Kraftdreikampf')
  const offen: string[] = []
  for (const e of REFERENCES) {
    const s: SubjectContext = {
      sex: e.sex === 'all' ? 'male' : e.sex, ageYears: e.ageMin, disciplineIds: e.disciplineIds ?? [],
      mainSport: { disciplineId: e.disciplineIds?.[0] ?? null, performanceLevel: e.requires?.performanceLevels?.[0] ?? 'elite', position: '', weightClass: '' },
      method: e.requires?.methods?.[0] ?? null, protocolVersion: e.requires?.protocolVersions?.[0] ?? null, protocolDeviated: true,
    }
    const wert = e.values?.[4] ?? e.mean ?? e.bands?.[1]?.min ?? 25
    if (selectReferences(e.testSlug, { [e.metricKey]: wert, reps: 1 }, s).all.length) offen.push(e.id ?? e.testSlug)
  }
  expect(offen).toEqual([])
})
