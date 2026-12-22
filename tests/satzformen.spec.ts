import { expect, test } from '@playwright/test'
import { setFormat, SET_FORMATS } from '../src/data/setFormats'
import { applyFormat, carryFormat, clearFormat, repTotal, shareOf, type FormatRow } from '../src/domain/setFormats'

/** Satzformen (docs/training/): ordnen, nicht urteilen. Kein Feld im Bestand. */
const open = (n: number, weightKg: number | null = null, reps: number | null = null): FormatRow[] => Array.from({ length: n }, () => ({ done: false, values: { weightKg, reps } }))
const steps = (id: string) => setFormat(id)!.steps
/** Satz `n` abhaken, wie der Player es tut: eintragen, Haken, weitergeben. */
const doSet = (rows: FormatRow[], n: number, values: Record<string, number>) => carryFormat(rows.map((r, k) => (k === n ? { ...r, done: true, edited: true, values: { ...r.values, ...values } } : r)), n)

test.describe('Fachlogik', () => {
  test('K-037: 8 × 10 und 2 × 3 sind 86 von 100, Last und Sätze bleiben', () => {
    let rows = applyFormat(open(3, 60), 'gvt_10x10', steps('gvt_10x10'))
    expect(rows).toHaveLength(10)
    expect(rows.every((r) => r.restS === 90 && r.goal === 10)).toBe(true)
    for (let i = 0; i < 8; i++) rows = doSet(rows, i, { reps: 10 })
    expect(repTotal(rows, null)).toEqual({ done: 80, plan: 100, open: 0 })
    rows = doSet(rows, 8, { reps: 3 })
    rows = doSet(rows, 9, { reps: 3 })
    expect(repTotal(rows, null)).toEqual({ done: 86, plan: 100, open: 0 })
    expect(rows.map((r) => r.values.weightKg)).toEqual(Array(10).fill(60))
    expect(rows.map((r) => r.values.reps)).toEqual([...Array(8).fill(10), 3, 3])
  })

  test('Erledigtes bleibt beim Wechsel der Satzform; Lösen lässt Zahlen stehen', () => {
    let rows = open(3, 80, 5)
    rows = doSet(rows, 0, { reps: 5 })
    const gvt = applyFormat(rows, 'volume_5x10', steps('volume_5x10'))
    expect(gvt[0]).toEqual(rows[0])
    expect(gvt).toHaveLength(5)
    const off = clearFormat(gvt)
    expect(off.some((r) => r.fmt || r.restS != null || r.goal != null)).toBe(false)
    expect(off.map((r) => r.values.weightKg)).toEqual(Array(5).fill(80))
    // Alles erledigt: eine offene Zeile kommt dazu, nichts verschwindet.
    const all = open(12, 50, 10).map((r) => ({ ...r, done: true }))
    expect(applyFormat(all, 'pyramid', steps('pyramid'))).toHaveLength(13)
  })

  test('Cluster: 20 s im Block, danach die Pause der Übung; die Last wandert, die Zahl nicht', () => {
    const rows = applyFormat(open(3, 100), 'cluster', steps('cluster'))
    expect(rows.map((r) => r.restS)).toEqual([20, 20, undefined, 20, 20, undefined, 20, 20, undefined])
    expect(rows.reduce((n, r) => n + (r.goal ?? 0), 0)).toBe(18)
    const pyr = doSet(applyFormat(open(3, 50), 'pyramid', steps('pyramid')), 0, { reps: 12, weightKg: 55 })
    expect(pyr.map((r) => r.values.reps)).toEqual([12, 10, 8])
    expect(pyr.map((r) => r.values.weightKg)).toEqual([55, 55, 55])
  })

  test('Reduktionssätze: ohne Pause, Anteil von der vollen Last, nie erfundene Wiederholungen', () => {
    let rows = applyFormat(open(3, 100), 'drop_sets', steps('drop_sets'))
    expect(rows.map((r) => r.values.weightKg)).toEqual([100, 80, 60])
    expect(rows.map((r) => r.kind)).toEqual([undefined, 'drop', 'drop'])
    expect(rows.slice(0, 2).map((r) => r.restS)).toEqual([0, 0])
    expect(rows.every((r) => r.values.reps === null)).toBe(true)
    rows = doSet(rows, 0, { reps: 8, weightKg: 90 })
    expect(rows.map((r) => r.values.weightKg)).toEqual([90, 70, 52.5])
    rows = doSet(rows, 1, { reps: 6 })
    expect(rows[2].values.weightKg).toBe(52.5)
    expect(repTotal(rows, null)).toEqual({ done: 14, plan: null, open: 0 })
    expect([shareOf(2, 0.8), shareOf(3, 0.8), shareOf(50, 0.8)]).toEqual([2, 2.5, 40])
  })

  test('Erledigt ohne Wiederholungen wird gezeigt; Aufwärmen zählt nicht', () => {
    const rows: FormatRow[] = [{ done: true, kind: 'warmup', values: { reps: 10 } }, { done: true, values: { reps: null } }, { done: false, values: { reps: 10 } }]
    expect(repTotal(rows, 10)).toEqual({ done: 0, plan: 20, open: 1 })
  })

  test('Jede Satzform: Quelle, ungeprüft, höchstens 20 Sätze', () => {
    for (const f of SET_FORMATS) {
      expect(f.source.url, f.id).toMatch(/^https:\/\/pubmed/)
      expect(f.status).toBe('unreviewed')
      expect(f.steps.length).toBeLessThanOrEqual(20)
    }
  })
})
