import { expect, test } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { selectReferences, type SubjectContext } from '../src/domain/referenceSelection'

/**
 * Unabhängige Abnahme A05 (docs/sprint/ABNAHME-PAKETE.md): Referenzschema und Auswahl, gegen
 * Masterauftrag D.5 und die Altersentscheidung der Nachsteuerung 16:00. Reine Fachlogik.
 */

const person = (over: Partial<SubjectContext> = {}): SubjectContext => ({
  sex: 'male', ageYears: 12, disciplineIds: [], method: null, protocolVersion: null, ...over,
})
const griff = (kg: number, s: SubjectContext) => selectReferences('grip_strength', { gripKg: kg, posture: 1 }, s)

test('A05-1: ein Geburtstag allein macht aus einem guten keinen schwachen Wert', () => {
  test.fail(true, 'Mangel A05-1: Dodds gilt laut Fussnote für exakte Alter, die App legt die Werte über ±2 Jahre')
  // Mit Haltung «sitzend»; ohne sie gibt es bei Kindern keinen Vergleich, und der Fall wäre leer.
  const p = (ageYears: number) => {
    const c = selectReferences('grip_strength', { gripKg: 22, posture: 1 }, person({ ageYears })).all[0]?.comparison
    return c?.percentile ?? c?.percentileRange?.from ?? c?.percentileRange?.to ?? null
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
  const fremd = REFERENCES.filter((e) => !e.id || !kennungen.has(e.id) || !/doi\.org/.test(e.source.study))
  const sel = griff(45, person({ ageYears: 55, disciplineIds: ['fencing'], mainSport: { disciplineId: 'fencing', performanceLevel: 'recreational', position: '', weightClass: '' } }))
  expect(sel.primary).toBeNull()
  expect(fremd.map((e) => `${e.testSlug}: ${e.source.study}`)).toEqual([])
})

test('A05-3: SJFT-Junioren bis einschliesslich 21, Senioren darüber', () => {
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
    const wert = e.values?.[4] ?? e.mean ?? 25
    if (selectReferences(e.testSlug, { [e.metricKey]: wert, reps: 1 }, s).all.length) offen.push(e.id ?? e.testSlug)
  }
  expect(offen).toEqual([])
})
