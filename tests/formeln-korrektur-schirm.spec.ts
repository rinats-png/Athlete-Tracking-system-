import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/** Die Hinweise der Nachprüfung am Bildschirm. */
async function saeen(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes[0]
    const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    a.results = [{ id: 'alt-zirkel', createdAt: '2026-10-01T10:00:00.000Z', testSlug: 'fatigue_circuit_4x30s', performedAt: '2026-10-01T10:00:00.000Z', values: { repsSet1: 30, repsSet2: 28, repsSet3: 26, repsSet4: 29 }, metrics: { fatigue_index_percent: 13.33, reps: 113 }, score: 113, deriveVersion: '2026.12.1', bodyWeightKg: 80, sex: 'male', ageYears: 30, note: '' }]
    a.diary = [0, 1, 2].map((n) => ({ id: `d${n}`, createdAt: '2026-10-01T10:00:00.000Z', updatedAt: '2026-10-01T10:00:00.000Z', day: tag(n), sessions: [{ id: `s${n}`, durationMin: 60, rpe: 5 }], weightKg: null, sleepHours: null, energy: null, stress: null, soreness: null, sleepQuality: null, steps: null, adherence: null, note: '' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
}

test('Auswertung: alter Zirkelwert trägt den Hinweis, kein roher Schlüssel', async ({ page }) => {
  await saeen(page)
  await page.goto('/ergebnis/alt-zirkel')
  await expect(page.getByText('nach früherer Rechnung, nicht vergleichbar').first()).toBeVisible()
  await expect(page.getByText(/metrics\./)).toHaveCount(0)
})

test('Belastung: ohne ganz erfasste Wochen steht, warum', async ({ page }) => {
  await saeen(page)
  await page.goto('/belastung')
  await expect(page.getByTestId('load-needs-full-weeks')).toContainText('nur als Ruhetag: im Tagebuch mit einem Tipp')
})

test('Profil: die Formeltexte erscheinen in der gewählten Sprache', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => localStorage.setItem('kydon.locale', 'en'))
  await page.goto('/profil')
  await expect(page.getByText('Weekly load (sRPE, 7 days)', { exact: false }).first()).toBeAttached()
  await expect(page.getByText('Wochenlast (sRPE, 7 Tage)', { exact: false })).toHaveCount(0)
})

for (const [seite, ort] of [['/belastung', 'main'], ['/tagebuch', 'main'], ['/cockpit', 'main']] as const) {
  test(`Lücken: ${seite} sagt, was für den Lastvergleich fehlt`, async ({ page }) => {
    await saeen(page)
    await page.goto(seite)
    await expect(page.locator(ort)).toContainText(/4 (der letzten|von) 4 Wochen fehlen Angaben/)
  })
}

test('Sprung trotz Lücke: «Belastung» sagt «mindestens» und gibt keine Entwarnung', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const stand = '2026-10-01T10:00:00.000Z'
    const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    s.athletes[0].diary = Array.from({ length: 37 }, (_, n) => ({ id: `d${n}`, createdAt: stand, updatedAt: stand, day: tag(n), restDay: n % 7 > 4, sessions: n % 7 > 4 ? [] : [{ id: `s${n}`, durationMin: 60, rpe: n < 7 ? 10 : 5 }], weightKg: null, sleepHours: 7, energy: null, stress: null, soreness: null, sleepQuality: null, steps: null, adherence: null, note: '' })).filter((_, n) => n !== 1)
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.goto('/belastung')
  await expect(page.getByTestId('load-spike')).toContainText('mindestens 60 %')
  await expect(page.getByTestId('load-needs-full-weeks')).not.toContainText('ausschliessen')
})

const gestern = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)

/** 37 Tage, an fünf von sieben eine Einheit; `gestern` ist als Ruhetag gesetzt (womöglich versehentlich). */
async function mitRuhetagen(page: Page) {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const stand = '2026-10-01T10:00:00.000Z'
    const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    s.athletes[0].diary = Array.from({ length: 37 }, (_, n) => ({ id: `d${n}`, createdAt: stand, updatedAt: stand, day: tag(n), restDay: n % 7 === 1 || n % 7 === 5, sessions: n % 7 === 1 || n % 7 === 5 ? [] : [{ id: `s${n}`, durationMin: 60, rpe: 5 }], weightKg: null, sleepHours: 7, energy: null, stress: null, soreness: null, sleepQuality: null, steps: null, adherence: null, note: '' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
}

for (const seite of ['/belastung', '/tagebuch']) {
  test(`H1: ${seite} nennt alle als Ruhetag gezählten Tage, gestern zuerst`, async ({ page }) => {
    await mitRuhetagen(page)
    await page.goto(seite)
    const datum = new Intl.DateTimeFormat('de', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${gestern()}T12:00:00`))
    const liste = page.getByTestId('load-rest-days').first()
    await expect(liste).toContainText(`Wochen): ${datum}`)
    await expect(liste).not.toContainText('…')
    await expect(page.getByTestId('load-rest-days')).toHaveCount(1)
  })
}

test('H3: die Sprungmeldung nennt ihre Bedingung, und «Belastung» zeigt die Ruhetage aller 35 Tage', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const stand = '2026-10-01T10:00:00.000Z'
    const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
    // Laufende Woche doppelt so hoch; Tag 33 ist als Ruhetag gesetzt, womöglich versehentlich.
    s.athletes[0].diary = Array.from({ length: 40 }, (_, n) => ({ id: `d${n}`, createdAt: stand, updatedAt: stand, day: tag(n), restDay: n === 33, sessions: n === 33 ? [] : [{ id: `s${n}`, durationMin: 60, rpe: n < 7 ? 10 : 5 }], weightKg: null, sleepHours: 7, energy: null, stress: null, soreness: null, sleepQuality: null, steps: null, adherence: null, note: '' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.goto('/belastung')
  await expect(page.getByTestId('load-spike')).toContainText('Gilt, wenn in den Vorwochen keine Einheit fehlt.')
  const alt = new Intl.DateTimeFormat('de', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(Date.now() - 33 * 86_400_000))
  await expect(page.getByTestId('load-rest-days')).toContainText(alt)
  await expect(page.getByTestId('load-rest-days')).toContainText('letzte 5 Wochen')
})
