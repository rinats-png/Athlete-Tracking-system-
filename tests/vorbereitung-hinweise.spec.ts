import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import { heatKey } from '../src/features/tests/preparation'
import { openDetails, openGuest } from './helpers'

/**
 * Neue Vorbereitungsseite: kein Sicherheits- oder Abbruchhinweis geht verloren.
 *
 * `fixtures/vorbereitung-hinweise.json` wurde am Bau VOR dem Umbau (9b5fa8502)
 * von jeder Vorbereitungsseite abgelesen (Deutsch, ohne Messung): `warnung`
 * sind die Zeilen der Hinweiskästen, `text` alle Sätze der Vorbereitung.
 */
const OLD = JSON.parse(readFileSync('tests/fixtures/vorbereitung-hinweise.json', 'utf8')) as {
  pool: string[]
  tests: Record<string, { warnung: number[]; text: number[] }>
}
const DE = JSON.parse(readFileSync('src/i18n/de.extra.json', 'utf8')) as { prep: Record<string, string> }
/** Seit der Fassung «Hitzehinweis nach Ort» stehen statt der zwei alten Hitzesätze die nach Umgebung getrennten. */
const HEAT_OLD = ['KYDON-Regel, nicht wissenschaftlich geprüft: Verschiebe diesen Test bei grosser Hitze.', 'Bei Verwirrtheit in der Hitze sofort abbrechen, kühlen und den Notruf wählen.']
const current = (item: (typeof TEST_CATALOG)[number], line: string) => {
  const key = HEAT_OLD.includes(line) ? heatKey(item) : null
  return key ? DE.prep[key.replace('prep.', '')] : line
}
/** Ohne Zwischenräume und Grossschreibung: `innerText` übernimmt Versalien aus dem Stil. */
const flat = (s: string) => s.replace(/\s+/g, '').toLocaleLowerCase('de')

test('die Aufnahme deckt jeden Test und die Abbruchhinweise des Katalogs', () => {
  expect(Object.keys(OLD.tests).sort()).toEqual(TEST_CATALOG.map((t) => t.slug).sort())
  for (const item of TEST_CATALOG) {
    const seen = flat(OLD.tests[item.slug].warnung.map((i) => OLD.pool[i]).join(' '))
    for (const stop of procedureFor(item).procedure.abort) expect(seen, item.slug).toContain(flat(stop.de))
  }
})

test('je Test stehen alle bisherigen Hinweise noch da, die Sicherheitshinweise offen vor dem Start', async ({ page }) => {
  test.setTimeout(900_000)
  await openGuest(page)
  await page.goto('/tests/cooper_12min/details', { waitUntil: 'domcontentloaded' })
  const missing: string[] = []
  for (const item of TEST_CATALOG) {
    await page.evaluate((to) => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')) }, `/tests/${item.slug}/details`)
    await expect(page.getByRole('heading', { level: 1, name: item.name.de, exact: true })).toBeVisible()
    await expect(page.getByTestId('safety-notice')).toBeVisible()
    const open = await page.evaluate(() => {
      const start = [...document.querySelectorAll('main a')].find((a) => a.textContent?.trim() === 'Start vorbereiten')
      return [...document.querySelectorAll<HTMLElement>('[data-testid="safety-urgent"], [data-testid="safety-notice"]')]
        .filter((n) => !n.closest('details') && n.offsetParent !== null && !!start && !!(n.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING))
        .map((n) => n.textContent ?? '').join(' ')
    })
    for (const i of OLD.tests[item.slug].warnung) if (!flat(open).includes(flat(current(item, OLD.pool[i])))) missing.push(`${item.slug} (offen): ${OLD.pool[i]}`)
    await openDetails(page)
    const all = flat((await page.getByTestId('preparation').textContent()) ?? '')
    for (const i of OLD.tests[item.slug].text) if (!all.includes(flat(current(item, OLD.pool[i])))) missing.push(`${item.slug}: ${OLD.pool[i]}`)
  }
  expect(missing).toEqual([])
})
