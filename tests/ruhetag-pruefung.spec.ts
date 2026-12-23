import { expect, test, type Page } from '@playwright/test'
import { mondayBrief } from '../src/domain/mondayBrief'
import { sanitizeFacts } from '../supabase/functions/_shared/phrase'
import { emptyData } from '../src/lib/store/schema'
import { openGuest } from './helpers'

/** Befunde der Prüfung zum Ruhetag: Rückgängig bleibt, nichts wandert zwischen Athleten, Teilsummen sind benannt. */

type Tag = { day: string; restDay?: boolean | null; sessions: unknown[] }
const iso = (n: number) => {
  const d = new Date()
  d.setHours(12)
  d.setDate(d.getDate() - n)
  return d.toLocaleDateString('sv')
}
const eintrag = (n: number, extra: Record<string, unknown> = {}) => {
  const at = new Date().toISOString()
  return { id: `d${n}`, day: iso(n), sessions: [] as unknown[], note: '', createdAt: at, updatedAt: at, ...extra }
}
const einheit = (n: number) => eintrag(n, { sessions: [{ id: `s${n}`, kind: 'strength', durationMin: 60, rpe: 5, note: '' }] })

const tagebuch = (page: Page, id?: string) =>
  page.evaluate((who) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    return s.athletes.find((a: { id: string }) => a.id === (who ?? s.activeAthleteId)).diary as Tag[]
  }, id)

async function bestand(page: Page, diary: unknown[], profile: Record<string, unknown> = {}) {
  await openGuest(page)
  await page.evaluate(({ diary, profile }) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = s.athletes[0]
    a.diary = diary
    a.profile = { ...a.profile, ...profile }
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, { diary, profile })
}

const sammel = async (page: Page) => {
  const panel = page.getByTestId('rest-bulk')
  await panel.getByText('Mehrere Ruhetage bestätigen').click()
  return panel
}

async function bestaetigen(page: Page, tage: number[]) {
  const panel = await sammel(page)
  await panel.getByLabel('Von').fill(iso(4))
  await panel.getByLabel('Bis').fill(iso(1))
  for (const n of tage) await panel.locator(`li[data-day="${iso(n)}"]`).getByRole('checkbox').check()
  await panel.getByRole('button', { name: /als Ruhetag bestätigen/ }).click()
  return panel
}

test('bestätigte Ruhetage lassen sich einzeln zurücknehmen, auch nach dem Neuladen', async ({ page }) => {
  // Tag 3 trägt ausser dem Ruhetag noch Schlaf, Tag 1 nur den Ruhetag.
  await bestand(page, [eintrag(3, { sleepHours: 7 })])
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const erst = await bestaetigen(page, [1, 3])
  await erst.locator(`li[data-day="${iso(2)}"]`).getByRole('checkbox').check()
  await page.reload({ waitUntil: 'domcontentloaded' })
  const panel = await sammel(page)
  await expect(panel.getByRole('listitem')).toHaveCount(2)
  await expect(panel).toContainText('der letzten 92 Tage. Für ältere den Zeitraum oben wählen.')
  const eins = (await tagebuch(page)).find((e) => e.day === iso(1)) as Tag & { id: string }
  for (const n of [3, 1]) await panel.locator(`li[data-day="${iso(n)}"]`).getByRole('button', { name: /Ruhetag zurücknehmen/ }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(0)
  // Mit weiterem Inhalt bleibt `false` stehen; ein Eintrag, der nur der Ruhetag war, geht mit Löschmarke (sonst holte ihn der Abgleich zurück).
  expect((await tagebuch(page)).find((e) => e.day === iso(3))?.restDay).toBe(false)
  expect((await tagebuch(page)).find((e) => e.day === iso(1))).toBeUndefined()
  const marken = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].deletions as { area: string; id: string; gone: boolean }[])
  expect(marken).toContainEqual(expect.objectContaining({ area: 'diary', id: eins.id, gone: true }))
})

test('Athletenwechsel: «Rückgängig», Auswahl und offene Eingabe bleiben nicht stehen', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = new Date().toISOString()
    s.role = 'coach'
    const a = s.athletes[0]
    a.consent = { ...a.consent, grantedAt: at, withdrawnAt: null, forMinor: false }
    Object.assign(a, { name: 'Anna Eins', isSelf: false })
    s.athletes.push({ ...structuredClone(a), id: 'zwei', name: 'Berta Zwei' })
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const panel = await bestaetigen(page, [1])
  await expect(panel.getByTestId('rest-bulk-done')).toBeVisible()
  await panel.locator(`li[data-day="${iso(2)}"]`).getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await expect(page.getByRole('button', { name: 'Einheit eintragen' })).toBeVisible()

  const wahl = page.locator('header button[aria-haspopup=listbox]')
  await wahl.click()
  await page.locator('header').getByRole('option', { name: /Berta/ }).click()
  await expect(wahl).toContainText('Berta')

  await expect(page.getByTestId('rest-bulk-done')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Einheit eintragen' })).toHaveCount(0)
  await sammel(page).then(async (p) => {
    await expect(p.getByLabel('Von')).toHaveValue('')
    await expect(p.getByRole('listitem')).toHaveCount(0)
  })
})

test('Wochenziel: ein Ruhetag neben importierter Aktivität ist keine 0', () => {
  const athlete = emptyData().athletes[0]
  const brief = mondayBrief({
    athlete: { ...athlete, profile: { ...athlete.profile, weeklyTarget: { sessions: null, loadAU: 500 } }, diary: [eintrag(1, { restDay: true })] as never, activities: [{ day: iso(1) }] as never },
    reminders: { enabled: false } as never,
  })
  expect(brief.facts.find((f) => f.key === 'plan')!.params.load).toBeUndefined()
})

test('Sprachmodell: unbekannte Werte und Ziele gehen nicht als −1 mit', () => {
  // Dieselbe Bereinigung wie in `phraseFacts`: das Ergebnis ist, was gesendet würde. Kein Dienstaufruf.
  const gesendet = (weeklyTarget: { sessions: number | null; loadAU: number | null }) => {
    const athlete = emptyData().athletes[0]
    const brief = mondayBrief({ athlete: { ...athlete, profile: { ...athlete.profile, weeklyTarget } }, reminders: { enabled: false } as never })
    return Object.fromEntries(sanitizeFacts(brief.facts)!.map((f) => [f.key, f.params]))
  }
  const nurLast = gesendet({ sessions: null, loadAU: 500 })
  expect(nurLast.loadNoBaseline).toEqual({ days: 0 })
  expect(nurLast.plan).toEqual({ sessions: 0, loadTarget: 500 })
  expect(gesendet({ sessions: 3, loadAU: null }).plan).toEqual({ sessions: 0, sessionsTarget: 3 })
})

test('Montagsbrief: die Zielzeile nennt die belegten Tage einer Teilsumme', async ({ page }) => {
  await bestand(page, [einheit(0), einheit(1), einheit(2), einheit(3)], { weeklyTarget: { sessions: null, loadAU: 500 } })
  await page.goto('/brief', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('brief-plan-load')).toContainText('4 von 7 Tagen belegt')
})

test('Zwölf Wochen: eine Teilwoche nennt ihre belegten Tage', async ({ page }) => {
  await bestand(page, [0, 1, 2, 3, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 19, 20].map(einheit))
  await page.goto('/belastung', { waitUntil: 'domcontentloaded' })
  const partial = page.getByTestId('load-weeks-partial').getByRole('listitem')
  // Die volle dritte Woche steht nicht dabei.
  await expect(partial).toHaveCount(2)
  await expect(partial.nth(0)).toContainText('4 von 7 Tagen belegt')
  await expect(partial.nth(1)).toContainText('5 von 7 Tagen belegt')
})
