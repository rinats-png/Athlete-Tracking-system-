import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { formatInputNumber, parseInputNumber } from '../src/lib/format'

/**
 * R9: Dezimaleingabe mit deutschem Komma. `type="number"` verlor in Chromium
 * das Komma («92,5» → 925) und zeigte «92.5» statt «92,5». Geprüft wird mit
 * deutschem Browser-Locale (playwright.config: de-DE), Eingabe Zeichen für
 * Zeichen wie auf der Gerätetastatur, eine und zwei Nachkommastellen.
 */

test('Fachlogik: Komma und Punkt lesen, im Format der Sprache schreiben', () => {
  expect(parseInputNumber('92,5')).toBe(92.5)
  expect(parseInputNumber('92.5')).toBe(92.5)
  expect(parseInputNumber('92,25')).toBe(92.25)
  expect(parseInputNumber('92,')).toBe(92)
  expect(parseInputNumber(' 102,5 ')).toBe(102.5)
  expect(parseInputNumber('')).toBeNull()
  expect(parseInputNumber('-')).toBeNull()
  expect(parseInputNumber('1.234,5')).toBeNull()
  expect(parseInputNumber('-2,5')).toBe(-2.5)
  expect(formatInputNumber(92.5, 'de')).toBe('92,5')
  expect(formatInputNumber(92.25, 'de')).toBe('92,25')
  expect(formatInputNumber(1002.5, 'de')).toBe('1002,5')
  expect(formatInputNumber(92.5, 'en')).toBe('92.5')
  expect(formatInputNumber(100, 'de')).toBe('100')
  expect(formatInputNumber(null, 'de')).toBe('')
})

test('Satzlogger: «92,5» und «92,25» über die Tastatur, Anzeige mit Komma, gespeichert als Zahl', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-stage')).toBeVisible()
  await page.getByTestId('setlog-stage-close').click()

  const kg = page.getByTestId('setlog-focus-weightKg')
  await expect(kg).toHaveAttribute('inputmode', 'decimal')
  await kg.fill('')
  await kg.pressSequentially('92,5')
  await expect(kg).toHaveValue('92,5')
  // Plus rechnet mit der Zahl, nicht mit dem Text — und schreibt wieder mit Komma.
  await page.getByTestId('setlog-focus-plus-weightKg').click()
  await expect(kg).not.toHaveValue('92,5')
  await expect(kg).toHaveValue(/^\d+(,\d+)?$/)

  await kg.fill('')
  await kg.pressSequentially('92,25')
  await expect(kg).toHaveValue('92,25')
  // Punkt aus einer englischen Tastatur gilt ebenso.
  await page.getByTestId('setlog-focus-reps').fill('')
  await page.getByTestId('setlog-focus-reps').pressSequentially('5')

  // Nach dem Neuladen kommt der gespeicherte Wert zurück — als Zahl 92,25, nicht 9225.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('setlog-focus-weightKg')).toHaveValue('92,25')

  await page.getByTestId('setlog-focus-weightKg').fill('92.5')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('setlog-focus-weightKg')).toHaveValue('92,5')
})
