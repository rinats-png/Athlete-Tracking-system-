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

/**
 * R10: keine stillen Umdeutungen. «92 5» wurde zu 925 — jetzt ungültig,
 * sichtbar markiert und als «kein Wert» gemeldet. Ebenso zwei Trennzeichen,
 * fremde Zeichen und (je Sprache) ein möglicher Tausenderpunkt.
 */
test('R10 Fachlogik: Leerzeichen, Trennzeichen, Sprache, Schritte', async () => {
  const { readInputNumber, decimalSeparator, stepInputNumber } = await import('../src/lib/format')
  const r = (s: string, l?: 'de' | 'en') => readInputNumber(s, l)
  // Leerzeichen in der Zahl: nie zusammenziehen
  expect(r('92 5')).toEqual({ value: null, state: 'invalid' })
  expect(r('92\u00a05')).toEqual({ value: null, state: 'invalid' })
  expect(r('9 2,5')).toEqual({ value: null, state: 'invalid' })
  expect(parseInputNumber('92 5')).toBeNull()
  // Rand-Leerzeichen (auch geschütztes) beim Einfügen sind harmlos
  expect(r(' 92,5 ')).toEqual({ value: 92.5, state: 'ok' })
  expect(r('\u00a092.5\u00a0')).toEqual({ value: 92.5, state: 'ok' })
  // zwei Trennzeichen, fremde Zeichen, Exponent
  for (const s of ['1.234,5', '1,234.5', '9.2.5', '92,,5', '92;5', '92:5', '92 kg', 'kg', 'abc', '1e3', '--5', '5-', '0x10', 'Infinity']) {
    expect(r(s), s).toEqual({ value: null, state: 'invalid' })
  }
  // angefangen
  expect(r('92,')).toEqual({ value: 92, state: 'partial' })
  expect(r('92.')).toEqual({ value: 92, state: 'partial' })
  expect(r('-')).toEqual({ value: null, state: 'partial' })
  expect(r(',')).toEqual({ value: null, state: 'partial' })
  expect(r('')).toEqual({ value: null, state: 'empty' })
  expect(r('   ')).toEqual({ value: null, state: 'empty' })
  // gültig
  expect(r(',5')).toEqual({ value: 0.5, state: 'ok' })
  expect(r('-2,5')).toEqual({ value: -2.5, state: 'ok' })
  expect(r('+3')).toEqual({ value: 3, state: 'ok' })
  expect(r('0,0')).toEqual({ value: 0, state: 'ok' })
  expect(r('1002,5')).toEqual({ value: 1002.5, state: 'ok' })
  // Sprache: fremdes Trennzeichen vor genau drei Ziffern könnte Tausendertrennung sein
  expect(r('1.234', 'de')).toEqual({ value: null, state: 'invalid' })
  expect(r('1,234', 'en')).toEqual({ value: null, state: 'invalid' })
  expect(r('1,234', 'de')).toEqual({ value: 1.234, state: 'ok' })
  expect(r('1.234', 'en')).toEqual({ value: 1.234, state: 'ok' })
  expect(r('92.5', 'de')).toEqual({ value: 92.5, state: 'ok' })
  expect(r('92,5', 'en')).toEqual({ value: 92.5, state: 'ok' })
  expect(r('0.125', 'de')).toEqual({ value: 0.125, state: 'ok' })
  expect(r('1234', 'de')).toEqual({ value: 1234, state: 'ok' })
  // Dezimalzeichen aller acht Sprachen
  for (const l of ['de', 'fr', 'es', 'nl', 'da', 'nb', 'sv'] as const) expect(decimalSeparator(l), l).toBe(',')
  expect(decimalSeparator('en')).toBe('.')
  // Schritte: Stellen des Schritts, Grenzen
  expect(stepInputNumber(92.5, 1, 2.5)).toBe(95)
  expect(stepInputNumber(0.3, -1, 0.1)).toBe(0.2)
  expect(stepInputNumber(null, 1, 1, 80)).toBe(81)
  expect(stepInputNumber(null, 1)).toBe(1)
  expect(stepInputNumber(259, 1, 5, 80, 260)).toBe(260)
  expect(stepInputNumber(81, -1, 5, 80, 260)).toBe(80)
})

test('R10 Satzlogger: «92 5» bleibt markiert und wird nie 925; Buchstaben, Einfügen, Pfeiltasten, Bildschirmleser', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.getByTestId('free-add-EX_STR_BAR_001_KNIEBEUGE').click()
  await page.getByTestId('free-build-start').click()
  await expect(page.getByTestId('setlog-stage')).toBeVisible()
  await page.getByTestId('setlog-stage-close').click()
  const kg = page.getByTestId('setlog-focus-weightKg')

  // «92 5»: Text bleibt stehen, Feld ungültig, kein Wert
  await kg.fill('')
  await kg.pressSequentially('92 5')
  await expect(kg).toHaveValue('92 5')
  await expect(kg).toHaveAttribute('aria-invalid', 'true')
  await expect(kg).toHaveAttribute('data-number-state', 'invalid')
  await expect(kg).toHaveAttribute('title', /92,5/)
  const hint = await kg.getAttribute('aria-describedby')
  expect(hint).toBeTruthy()
  await expect(page.locator(`[id="${hint!.split(' ').pop()}"]`)).toHaveText(/92,5/)
  // Pfeiltaste rät nicht
  await kg.press('ArrowUp')
  await expect(kg).toHaveValue('92 5')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('setlog-focus-weightKg')).not.toHaveValue(/925/)

  // Getippte fremde Zeichen bleiben stehen und gelten nicht: still gestrichen würde aus «1'5» 15
  await kg.fill('')
  await kg.pressSequentially('9a2b,5')
  await expect(kg).toHaveValue('9a2b,5')
  await expect(kg).toHaveAttribute('aria-invalid', 'true')
  await kg.fill('')
  await kg.pressSequentially('92,5')
  await expect(kg).not.toHaveAttribute('aria-invalid', 'true')
  // Bildschirmleser: Zahlenfeld mit Wert im Format der Sprache
  await expect(kg).toHaveAttribute('role', 'spinbutton')
  await expect(kg).toHaveAttribute('aria-valuenow', '92.5')
  await expect(kg).toHaveAttribute('aria-valuetext', '92,5')

  // Pfeil hoch/runter: derselbe Schritt wie Plus/Minus (2,5 kg), mit Komma geschrieben
  await expect(kg).toHaveAttribute('aria-valuemin', '0')
  await kg.press('ArrowUp')
  await expect(kg).toHaveValue('95')
  await kg.press('ArrowDown')
  await kg.press('ArrowDown')
  await expect(kg).toHaveValue('90')

  // Angefangen «92,» wird beim Verlassen zu «92»
  await kg.fill('92,')
  await expect(kg).not.toHaveAttribute('aria-invalid', 'true')
  await page.getByTestId('setlog-focus-reps').focus()
  await expect(kg).toHaveValue('92')

  // Einfügen: «1.234,5» bleibt sichtbar stehen und ist ungültig; «92,5 kg» ebenso
  for (const pasted of ['1.234,5', '92,5 kg', '1.234']) {
    await kg.evaluate((el: HTMLInputElement, v) => {
      el.focus()
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      set.call(el, v)
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: v }))
    }, pasted)
    await expect(kg, pasted).toHaveValue(pasted)
    await expect(kg, pasted).toHaveAttribute('aria-invalid', 'true')
  }
  // Leeren hebt die Markierung auf
  await kg.fill('')
  await expect(kg).not.toHaveAttribute('aria-invalid', 'true')
  await expect(kg).toHaveAttribute('data-number-state', 'empty')
})

test('R10 Profil: Grenzen werden markiert statt still begrenzt, Pfeiltasten bleiben in den Grenzen', async ({ page }) => {
  await openDemo(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const height = page.getByRole('spinbutton', { name: /Körpergrösse/ })
  await expect(height).toHaveAttribute('aria-valuemin', '80')
  await expect(height).toHaveAttribute('aria-valuemax', '260')
  await height.fill('300')
  await expect(height).toHaveValue('300')
  await expect(height).toHaveAttribute('aria-invalid', 'true')
  await expect(height).toHaveAttribute('data-number-state', 'range')
  await height.fill('259')
  await expect(height).not.toHaveAttribute('aria-invalid', 'true')
  await height.press('ArrowUp')
  await height.press('ArrowUp')
  await expect(height).toHaveValue('260')
  await height.fill('')
  await height.press('ArrowUp')
  await expect(height).toHaveValue('81')
})
