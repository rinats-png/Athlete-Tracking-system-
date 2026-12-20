import { expect, test } from '@playwright/test'
import { RIEGEL_EXPONENTS } from '../src/data/paceRules'
import { riegelExponent, riegelGroup, riegelTime } from '../src/domain/riegel'
import { paceFromTest } from '../src/domain/targetPace'
import { riegel } from '../src/domain/runMetrics'
import { PACE_RULES } from '../src/data/paceRules'

/**
 * Riegel mit Exponent je Gruppe (Entscheidung 28.10.2026, data/paceRules.ts):
 * Männer, Frauen, Männer ab 40 aus Riegels Tabelle; Frauen ab 40 ohne eigene
 * Gruppe → Wert der Frauen; ohne Geschlecht die Näherung 1,06.
 */
test.describe('Riegel je Gruppe', () => {
  test('Werte der Tabelle', () => {
    expect(RIEGEL_EXPONENTS).toEqual({ men: 1.07732, women: 1.08283, men_over_40: 1.05352, unknown: 1.06 })
  })

  test('Gruppe aus Geschlecht und Alter', () => {
    expect(riegelGroup('male', 25)).toBe('men')
    expect(riegelGroup('male', 39)).toBe('men')
    expect(riegelGroup('male', 40)).toBe('men_over_40')
    expect(riegelGroup('male', null)).toBe('men')
    expect(riegelGroup('female', 30)).toBe('women')
    expect(riegelGroup('female', 55)).toBe('women')
    expect(riegelGroup('other', 30)).toBe('unknown')
    expect(riegelGroup(null, 30)).toBe('unknown')
  })

  test('Rechnung mit dem Exponenten der Gruppe', () => {
    expect(riegelTime(1200, 5000, 10000, riegelExponent('women'))).toBe(Math.round(1200 * 2 ** 1.08283))
    expect(riegel(1200, 5000, 10000)).toBe(Math.round(1200 * 2 ** 1.06))
    expect(riegel(1200, 5000, 10000, 1.05352)).toBe(Math.round(1200 * 2 ** 1.05352))
  })

  test('Zielpace aus dem Test nutzt den übergebenen Exponenten', () => {
    const trials = [{ testSlug: 'run_5k', day: '2026-10-01', distanceM: 5000, seconds: 1200 }]
    const rule = PACE_RULES[0]
    const men = paceFromTest(trials, 10000, rule, 'preview', '2026-10-28', riegelExponent('men'))!
    const vet = paceFromTest(trials, 10000, rule, 'preview', '2026-10-28', riegelExponent('men_over_40'))!
    expect(men.exponent).toBe(1.07732)
    expect(men.paceSPerKm).toBe(Math.round(((1200 * 2 ** 1.07732) / 10000) * 1000))
    expect(vet.paceSPerKm).toBeLessThan(men.paceSPerKm)
    expect(paceFromTest(trials, 10000, rule, 'preview', '2026-10-28')!.exponent).toBe(rule.exponent)
  })
})
