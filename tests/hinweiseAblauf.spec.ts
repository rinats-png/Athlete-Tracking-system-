import { expect, test, type Page } from '@playwright/test'
import { openDemoGealtert } from './helpers'

/**
 * Hinweise im Nutzerablauf (R11.0: E10).
 *
 * Bisher waren «Erledigt», «Ausblenden» und die Sperrfrist nur als
 * Fachlogik geprüft (insightEngine.spec.ts). Hier läuft derselbe Weg über
 * den Bildschirm /hinweise mit dem Demobestand: dessen Messungen liegen
 * länger als die Wiederholungsfrist zurück, also steht je Test ein Hinweis
 * «… wiederholen» (Regel `stale_test`, Sperrfrist 30 Tage).
 */

const card = (page: Page, title: string) => page.getByTestId('insight').filter({ hasText: title })

async function insightState(page: Page) {
  const store = JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.data.v1'))) ?? '{}')
  return store.athletes[0].insightState as { key: string; acknowledgedAt: string | null; dismissedAt: string | null; cooldownUntil: string | null }[]
}

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

test.describe('Hinweise: Erledigt, Ausblenden, Sperrfrist', () => {
  test('erledigt wandert nach «Erledigt», ausgeblendet ruht — beides übersteht das Neuladen', async ({ page }) => {
    await openDemoGealtert(page)
    await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })

    const cooper = card(page, 'Cooper-Test (12 Minuten) wiederholen')
    const cmj = card(page, 'Countermovement Jump wiederholen')
    await expect(cooper).toHaveCount(1)
    await expect(cmj).toHaveCount(1)
    // Jeder Hinweis nennt, warum jetzt, und führt zum Test.
    await expect(cooper.getByText(/Warum jetzt:.*Die letzte Messung ist \d+ Tage alt/)).toBeVisible()
    await expect(cooper.getByRole('link', { name: 'Zum Test' })).toHaveAttribute('href', '/tests/cooper_12min')
    const offenVorher = await page.getByTestId('insight').count()

    // Erledigt: aus den offenen heraus, unter «Erledigt» ohne Knöpfe.
    await cooper.getByRole('button', { name: 'Erledigt' }).click()
    await expect(page.getByRole('heading', { name: 'Erledigt' })).toBeVisible()
    await expect(cooper).toHaveCount(1)
    await expect(cooper.getByRole('button')).toHaveCount(0)
    await expect(page.getByTestId('hints-data_quality').getByTestId('insight').filter({ hasText: 'Cooper-Test' })).toHaveCount(0)

    // Ausblenden: verschwindet ganz, der Fuss zählt ihn als ruhend.
    await cmj.getByRole('button', { name: 'Ausblenden' }).click()
    await expect(cmj).toHaveCount(0)
    await expect(page.getByText('1 ausgeblendeter Hinweis ruht gerade.')).toBeVisible()
    // Ein erledigter und ein ausgeblendeter weniger in der offenen Liste.
    await expect(page.getByTestId('hints-data_quality').getByTestId('insight')).toHaveCount(offenVorher - 2)

    // Die Sperrfrist der Regel (30 Tage) steht im Bestand — für beide.
    const state = await insightState(page)
    const cooperState = state.find((s) => s.key === 'stale_test:cooper_12min')
    const cmjState = state.find((s) => s.key === 'stale_test:countermovement_jump')
    expect(cooperState?.acknowledgedAt).not.toBeNull()
    expect(cooperState?.cooldownUntil).toBe(inDays(30))
    expect(cmjState?.dismissedAt).not.toBeNull()
    expect(cmjState?.cooldownUntil).toBe(inDays(30))

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Erledigt' })).toBeVisible()
    await expect(card(page, 'Cooper-Test (12 Minuten) wiederholen').getByRole('button')).toHaveCount(0)
    await expect(card(page, 'Countermovement Jump wiederholen')).toHaveCount(0)
    await expect(page.getByText('1 ausgeblendeter Hinweis ruht gerade.')).toBeVisible()
  })

  test('nach Ablauf der Sperrfrist sind beide wieder offen', async ({ page }) => {
    await openDemoGealtert(page)
    await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
    await card(page, 'Cooper-Test (12 Minuten) wiederholen').getByRole('button', { name: 'Erledigt' }).click()
    await card(page, 'Countermovement Jump wiederholen').getByRole('button', { name: 'Ausblenden' }).click()
    await expect(page.getByText('1 ausgeblendeter Hinweis ruht gerade.')).toBeVisible()

    // Die Zeit vorstellen, ohne die Uhr zu verbiegen: die Sperrfrist endete gestern.
    await page.evaluate((yesterday) => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      for (const s of store.athletes[0].insightState) if (s.cooldownUntil) s.cooldownUntil = yesterday
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    }, inDays(-1))
    await page.reload({ waitUntil: 'domcontentloaded' })

    // Befund besteht weiter → der Hinweis ist wieder offen, mit Knöpfen.
    await expect(card(page, 'Cooper-Test (12 Minuten) wiederholen').getByRole('button', { name: 'Erledigt' })).toBeVisible()
    await expect(card(page, 'Countermovement Jump wiederholen').getByRole('button', { name: 'Ausblenden' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Erledigt' })).toHaveCount(0)
    await expect(page.getByText(/ausgeblendete?r? Hinweise? ruht/)).toHaveCount(0)
  })

  test('eine neue Messung beantwortet den Hinweis — er verschwindet ohne Knopfdruck', async ({ page }) => {
    await openDemoGealtert(page)
    await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
    const cooper = card(page, 'Cooper-Test (12 Minuten) wiederholen')
    await expect(cooper).toHaveCount(1)

    await cooper.getByRole('link', { name: 'Zum Test' }).click()
    await expect(page).toHaveURL(/\/tests\/cooper_12min$/)
    await page.getByLabel(/^Distanz/).fill('3050')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')

    await page.goto('/hinweise', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('insight').first()).toBeVisible()
    await expect(card(page, 'Cooper-Test (12 Minuten) wiederholen')).toHaveCount(0)
  })
})
