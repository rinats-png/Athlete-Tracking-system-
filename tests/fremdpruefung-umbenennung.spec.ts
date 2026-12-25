import { expect, test } from '@playwright/test'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import { FakeServer, USER, device, filledStore, syncRun } from './syncServer'

/**
 * Fremdprüfung Zusammenbau (`cloud/kandidat-abgleich-2` 20892101, docs/sprint/FREMDPRUEFUNG-P0.md): Trifft der hiesige
 * Athlet auf den Grabstein eines früher gelöschten gleicher Kennung, gibt ihm der Abgleich eine neue (`separate` in
 * `sync.ts`). Er ist dabei nicht gelöscht. Braucht einen Bau jenes Stands (`KYDON_DIST`).
 */
for (const grabstein of [true, false]) {
  test(`U1 ${grabstein ? 'neue Kennung durch den Abgleich' : 'ohne Grabstein (Kontrolle)'}: die eigene Person gilt nicht als gelöscht, eine Eingabe kommt bei ihr an`, async ({ browser }) => {
    test.setTimeout(90_000)
    const server = new FakeServer()
    if (grabstein) server.documents.push({ owner_id: USER, athlete_id: 'athlete-1', schema_version: CURRENT_SCHEMA_VERSION, document: {}, device_id: 'fremd', deleted_at: '2026-12-01T10:00:00.000Z' } as never)
    const { page } = await device(browser, server, filledStore())
    await syncRun(page)
    const lage = () => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); return { id: d.activeAthleteId as string, werte: (d.athletes[0].results as { score: number }[]).map((r) => r.score) } })
    expect((await lage()).id === 'athlete-1').toBe(!grabstein)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3210')
    await expect.soft(page.getByTestId('gone-person'), 'Hinweis «nicht mehr in deinem Bestand»').toHaveCount(0)
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForTimeout(2_000)
    expect((await lage()).werte, 'Messwerte der Person').toContain(3210)
  })
}
