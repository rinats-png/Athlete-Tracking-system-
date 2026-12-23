import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import index from '../src/data/library/programIndex.json' with { type: 'json' }
import { textKey } from '../src/domain/libraryI18n'
import { fuelNoteFor, namesProteinAmount, showsNewsItem } from '../src/domain/minor'
import { openGuest } from './helpers'

/**
 * Proteinmengen nur für belegt Erwachsene (KYDON-Regel, nicht wissenschaftlich
 * geprüft): in jedem Plan, in jeder Sprache, auch im Vorschaubau.
 */

const TODAY = '2026-09-26'
const MENGE = /\d\s*g\s*\/\s*kg/
const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf-8'))
const tabellen = ['de', ...readdirSync(new URL('../src/data/library/i18n', import.meta.url))].map((lang) => [lang, lang === 'de' ? {} : read(`src/data/library/i18n/${lang}/index.json`)] as const)

test('kein Verpflegungssatz nennt ohne belegtes Erwachsenenalter eine Proteinmenge, in 8 Sprachen', () => {
  let mitMenge = 0
  for (const [lang, table] of tabellen)
    for (const plan of index.plans) {
      const note = (table as Record<string, string>)[textKey(plan.fuel_note)] ?? plan.fuel_note
      if (lang !== 'de') expect.soft(note, `${lang} ${plan.plan_id} übersetzt`).not.toBe(plan.fuel_note)
      if (MENGE.test(note)) mitMenge++
      for (const born of [null, '', '2011-01-01', '2008-09-27']) expect.soft(fuelNoteFor(note, plan.plan_id, born, TODAY) ?? '', `${lang} ${plan.plan_id} ${born}`).not.toMatch(MENGE)
      expect.soft(fuelNoteFor(note, plan.plan_id, '1995-01-01', TODAY), `${lang} ${plan.plan_id}`).toBe(note)
    }
  expect(mitMenge).toBeGreaterThanOrEqual(8 * 8)
})

test('der schützende Teil des Satzes bleibt stehen', () => {
  const combat = index.plans.find((p) => p.plan_id === 'PLN_COMBAT_GRAPPLING_BASE_8W')!
  expect(fuelNoteFor(combat.fuel_note, combat.plan_id, null, TODAY)).toBe('Kohlenhydrate um Sparringstage; bei Gewichtsklasse: keine aktive Gewichtsmanipulation in diesem Plan (Coach-Aufgabe).')
})

test('jede Neuerungen-Zeile mit Proteinmenge ist Erwachsenen vorbehalten, in 8 Sprachen', () => {
  for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']) {
    const items = { ...read(`src/i18n/${lang}.json`).whatsNew?.items, ...read(`src/i18n/${lang}.extra.json`).whatsNew?.items } as Record<string, string>
    expect(namesProteinAmount(items.protein ?? ''), `${lang} protein`).toBe(true)
    for (const [key, text] of Object.entries(items)) {
      expect.soft(showsNewsItem(key, null, TODAY), `${lang} ${key}`).toBe(!namesProteinAmount(text))
      expect.soft(showsNewsItem(key, '1995-01-01', TODAY)).toBe(true)
    }
  }
})

const year = new Date().getUTCFullYear()
for (const [name, born, sieht] of [['16 Jahre', `${year - 16}-01-01`, false], ['ohne Geburtsdatum', null, false], ['erwachsen', `${year - 30}-01-01`, true]] as const) {
  test(`Programmseite und Neuerungen, ${name}`, async ({ page }) => {
    await openGuest(page)
    await page.evaluate((b) => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[0].profile.birthDate = b
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
      localStorage.setItem('kydon.whatsnew.seen', '2000-01-01')
    }, born)
    await page.goto('/plan/programme/PLN_HYP_GK_8W', { waitUntil: 'domcontentloaded' })
    const news = page.getByTestId('whats-new')
    await expect(news).toBeVisible()
    await expect(news.getByText(MENGE)).toHaveCount(sieht ? 1 : 0)
    await news.getByRole('button').click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByTestId('prog-about')).toHaveCount(1)
    await expect(page.getByTestId('prog-about')).toContainText(sieht ? '1,6–2,2 g/kg' : /./)
    if (!sieht) await expect(page.locator('main')).not.toContainText(MENGE)
  })
}
