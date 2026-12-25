import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { answer } from '../src/domain/askKydon'
import { emptyData } from '../src/lib/store/schema'
import { blockFonts } from './helpers'

/** Vorschlag 19: Achsen, für die KYDON keinen Messwert hat, heissen nicht «grösste Unbekannte». */

const athlete = () => {
  const a = emptyData().athletes[0]
  a.profile.disciplineId = 'run_10k_discipline'
  return a
}

test('die Frage nach dem Fehlenden zählt eine Achse ohne Messwert nicht als ungemessen', () => {
  const { facts } = answer('missing', { athlete: athlete(), reminders: { remindersEnabled: false, reminderIntervalDays: {} } }, new Date('2026-06-01T12:00:00Z'))
  // Ausdauer ist offen, «Laufökonomie» speichert kein Test.
  expect(facts.find((f) => f.key === 'dimsUnmeasured')?.params).toEqual({ count: 1 })
})

test('die neuen Zeilen stehen in allen Sprachen', () => {
  for (const sprache of ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']) {
    const lies = (name: string) => JSON.parse(readFileSync(new URL(`../src/i18n/${name}.json`, import.meta.url), 'utf-8')) as { lever?: { pending?: string }; performance?: { dimensions?: { pending?: string } } }
    // Seit der Startpaketgrenze im Nachladeteil; wo sie liegt, ist gleich, fehlen darf sie nirgends.
    expect.soft(lies(sprache).lever?.pending ?? lies(`${sprache}.extra`).lever?.pending, sprache).toBeTruthy()
    expect.soft(lies(`${sprache}.extra`).performance?.dimensions?.pending, sprache).toBeTruthy()
  }
})

async function open10k(page: Page) {
  await blockFonts(page)
  await page.context().route('**/*.supabase.co/**', (route) => route.abort())
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const seeded = emptyData()
  seeded.athletes[0] = athlete()
  seeded.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  seeded.athletes[0].profile.sex = 'male'
  seeded.athletes[0].profile.birthDate = '1998-01-01'
  await page.evaluate((store) => {
    localStorage.clear()
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' } }))
    localStorage.setItem('kydon.sync.enabled', 'off')
  }, seeded)
  await page.reload({ waitUntil: 'domcontentloaded' })
}

test('10 km: die Leistungsseite sagt, dass KYDON die Achse noch nicht misst', async ({ page }) => {
  await open10k(page)
  await page.goto('/performance?ansicht=vergleich', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('KYDON misst das noch nicht')).toBeVisible()
})
