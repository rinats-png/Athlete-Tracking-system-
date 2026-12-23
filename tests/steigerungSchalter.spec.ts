import { expect, test } from '@playwright/test'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import { openGuest, PLAN_OFF_REASON, PLAN_ON } from './helpers'

/**
 * Betreiberentscheidung 07, Abschnitt 2: Eine ungeprüfte KYDON-Regel schlägt
 * ausserhalb der Vorschau mit Vorschlags-Schalter (`VITE_PLAN_ADVICE`) von sich
 * aus nichts vor. Entlasten und der
 * eigene Wunsch bleiben in `on` und `preview` möglich; in `off` gibt es gar keinen
 * Vorschlag (`offEigenePlaene.spec.ts`).
 */
const ADVICE = process.env.VITE_TRAINING_PLAN === 'preview' && process.env.VITE_PLAN_ADVICE !== 'off'
const day = (off: number) => new Date(Date.now() + off * 86_400_000).toISOString().slice(0, 10)
const NOW = `${day(-10)}T08:00:00.000Z`

function rated(feedback: number) {
  const r = addOwnSession(
    createOwnBlock({ id: 'b-rate', name: 'Eigen', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-10), now: NOW }),
    { id: 's-a', day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
  if (!r.ok) throw new Error(r.error)
  const done = (n: number) => ({ sessionId: 's-a', day: day(n), diarySessionId: null, rpe: 7, durationMin: 60, sets: [], feedback, pain: false, avgHr: null, maxHr: null, planDay: null, swaps: [] })
  return { ...r.block, completions: [done(-6), done(-3)] }
}

for (const [name, feedback] of [['leicht', 1], ['schwer', 5]] as const) {
  test(`Rückmeldung «${name}»: Vorschlag nur in der Vorschau mit Schalter, eigener Wunsch immer`, async ({ page }) => {
    test.skip(!PLAN_ON, PLAN_OFF_REASON)
    await openGuest(page)
    await page.evaluate((b) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const a = s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId)
      a.trainingBlocks = [b]
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
      // Ohne Einwilligung hielte schon die unbekannte Schmerzangabe den Vorschlag zurück.
      localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' }))
    }, rated(feedback) as unknown as Record<string, unknown>)
    await page.goto('/plan/block')
    await expect(page.getByTestId('own-adjust-panel')).toBeVisible()
    const suggested = page.getByTestId('own-adjust-suggested')
    if (!ADVICE) {
      await expect(page.getByTestId('own-adjust-review')).toContainText(feedback === 5 ? 'schlägt hier daraus nichts vor' : 'keine Steigerung')
      await expect(suggested).toHaveCount(0)
    } else await expect(suggested).toContainText(feedback === 5 ? '-10' : '+10')
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
  })
}
