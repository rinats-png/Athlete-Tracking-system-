import { expect, test, type Locator, type Page } from '@playwright/test'
import { openDemo, openGuest } from './helpers'

/**
 * S-12: Zeitfeld in Minuten und Sekunden. Beim Tippen dreistelliger Sekunden wurde nach jeder Ziffer
 * neu zerlegt, und die nächste traf auf verschobene Felder: 600 s wurden 60 s, 755 s wurden 215 s.
 * Getippt wird hier Ziffer für Ziffer, nie mit fill(). Sollwerte stehen von Hand da.
 */
const DATA = 'kydon.data.v1'
const activeAthlete = (page: Page) => page.evaluate((k) => { const d = JSON.parse(localStorage.getItem(k)!); return d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId) ?? d.athletes[0] }, DATA)

/** Tastenfolge drücken; «<» löscht rückwärts, «>» geht vom Minuten- ins Sekundenfeld. */
async function press(page: Page, keys: string) {
  for (const key of keys) await page.keyboard.press(key === '<' ? 'Backspace' : key === '>' ? 'Tab' : key)
}

async function openGoal(page: Page, goal?: number) {
  await openGuest(page)
  await page.evaluate(({ k, goal }) => {
    const s = JSON.parse(localStorage.getItem(k)!)
    const at = new Date().toISOString()
    s.athletes[0].results = [{ id: 'z0', testSlug: 'plank_hold', performedAt: at, createdAt: at, values: { durationSeconds: 90 }, metrics: {}, score: 90 }]
    if (goal != null) s.athletes[0].profile.testGoals = { plank_hold: goal }
    localStorage.setItem(k, JSON.stringify(s))
  }, { k: DATA, goal })
  await page.goto('/ergebnis/z0?ansicht=ziele', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: goal == null ? 'Ziel setzen' : 'Ziel ändern' }).click()
  return { min: page.getByPlaceholder('min'), sek: page.getByPlaceholder('sek'), save: page.getByRole('button', { name: 'Speichern' }) }
}
const fields = async (f: { min: Locator; sek: Locator }) => [await f.min.inputValue(), await f.sek.inputValue()]

// Feld, Tasten, Anzeige während des Tippens, Anzeige nach dem Verlassen, gespeicherte Sekunden
const CASES = [
  ['sek', '600', ['', '600'], ['10', '0'], 600],
  ['sek', '755', ['', '755'], ['12', '35'], 755],
  ['sek', '90', ['', '90'], ['1', '30'], 90],
  ['sek', '59,99', ['', '59,99'], ['0', '59,99'], 59.99],
  ['sek', '100,5', ['', '100,5'], ['1', '40,5'], 100.5],
  ['sek', '3661', ['', '3661'], ['61', '1'], 3661],
  ['sek', '755<<', ['', '7'], ['0', '7'], 7],
  ['sek', '600<<<45', ['', '45'], ['0', '45'], 45],
  ['min', '1>75', ['1', '75'], ['2', '15'], 135],
  ['min', '12>', ['12', ''], ['12', '0'], 720],
  ['min', '10<>30', ['1', '30'], ['1', '30'], 90],
  ['min', '1,5>', ['1,5', ''], ['1', '30'], 90],
  ['min', '1.5>', ['1.5', ''], ['1', '30'], 90],
  ['min', '2,25>10', ['2,25', '10'], ['2', '25'], 145],
] as const

test.describe('S-12 Zeitfeld Ziffer für Ziffer', () => {
  for (const [field, keys, typed, left, seconds] of CASES) {
    test(`${field === 'min' ? 'Minuten' : 'Sekunden'} «${keys}» sind ${seconds} s`, async ({ page }) => {
      const f = await openGoal(page)
      await f[field].focus()
      await press(page, keys)
      expect(await fields(f)).toEqual(typed)
      await f.save.focus()
      expect(await fields(f)).toEqual(left)
      await f.save.click()
      expect((await activeAthlete(page)).profile.testGoals.plank_hold).toBeCloseTo(seconds, 9)
    })
  }

  test('zwischen beiden Feldern wird nichts umgelegt: erst 75 Sekunden, dann 2 Minuten sind 195 s', async ({ page }) => {
    const f = await openGoal(page)
    await f.sek.focus()
    await press(page, '75')
    await page.keyboard.press('Shift+Tab')
    expect(await fields(f)).toEqual(['', '75'])
    await press(page, '2')
    await f.save.click()
    expect((await activeAthlete(page)).profile.testGoals.plank_hold).toBe(195)
  })

  test('vorhandener Wert steht aufgeteilt da; geändert wird nur, was getippt ist; alles gelöscht ist kein Wert', async ({ page }) => {
    const f = await openGoal(page, 402)
    expect(await fields(f)).toEqual(['6', '42'])
    await f.sek.focus()
    await page.keyboard.press('End')
    await press(page, '<<5')
    expect(await fields(f)).toEqual(['6', '5'])
    await page.keyboard.press('End')
    await press(page, '<')
    await f.min.focus()
    await page.keyboard.press('End')
    await press(page, '<')
    expect(await fields(f)).toEqual(['', ''])
    await expect(f.save).toBeDisabled()
  })

  test('Verlassen allein ändert einen Wert mit mehr als zwei Nachkommastellen nicht', async ({ page }) => {
    const f = await openGoal(page, 100.123)
    expect(await fields(f)).toEqual(['1', '40,12'])
    await f.sek.focus()
    await f.save.click()
    expect((await activeAthlete(page)).profile.testGoals.plank_hold).toBe(100.123)
  })

  test('von aussen gesetzt: mitten im Tippen gilt der neue Wert, null leert beide Felder', async ({ page }) => {
    const f = await openGoal(page)
    // Kein Bildschirm setzt heute eine Zeit, während das Feld offen ist: hier direkt über die Elternfunktion.
    const set = (value: number | null) => f.sek.evaluate((el, value) => {
      let node = (el as any)[Object.keys(el).find((k) => k.startsWith('__reactFiber$'))!]
      while (node && !(node.memoizedProps?.label && 'value' in node.memoizedProps && node.memoizedProps.onChange)) node = node.return
      node.memoizedProps.onChange(value)
    }, value)
    await f.sek.focus()
    await press(page, '75')
    await set(402)
    await expect.poll(() => fields(f)).toEqual(['6', '42'])
    await set(null)
    await expect.poll(() => fields(f)).toEqual(['', ''])
    await press(page, '600')
    await f.save.click()
    expect((await activeAthlete(page)).profile.testGoals.plank_hold).toBe(600)
  })

  test('119,999 s stehen als 2:00 da, nicht als 1:60', async ({ page }) => {
    expect(await fields(await openGoal(page, 119.999))).toEqual(['2', '0'])
  })

  test('negative Minuten und unklare Sekunden sind kein Wert, das Getippte bleibt stehen', async ({ page }) => {
    const f = await openGoal(page)
    await f.min.focus()
    await press(page, '-1>70')
    await expect(f.save).toBeDisabled()
    const g = await openGoal(page)
    await g.min.focus()
    await press(page, '2>1.234') // auf Deutsch: Tausenderpunkt oder Komma?
    await expect(g.save).toBeDisabled()
    expect(await fields(g)).toEqual(['2', '1.234'])
  })
})

test.describe('S-12 Unlesbares wird am Feld gemeldet, nicht verworfen', () => {
  const NOT_A_NUMBER = 'Keine eindeutige Zahl'
  for (const [name, keys, typed] of [['Pluszeichen', '+>30', ['+', '30']], ['Minus allein', '->30', ['-', '30']], ['zwei Kommas', '1,2,3>30', ['1,2,3', '30']], ['Tausenderpunkt', '1.234>', ['1.234', '']]] as const) {
    test(`Minuten, ${name}`, async ({ page }) => {
      const f = await openGoal(page)
      await f.min.focus()
      await press(page, keys)
      await page.getByRole('button', { name: /Abbrechen|Schliessen|Schließen/ }).first().focus()
      expect(await fields(f)).toEqual(typed)
      await expect(f.save).toBeDisabled()
      await expect(f.min).toHaveAttribute('aria-invalid', 'true')
      await expect(page.getByRole('alert').filter({ hasText: NOT_A_NUMBER })).toBeVisible()
      // Berichtigt verschwindet die Meldung, der Wert gilt.
      await f.min.focus()
      await page.keyboard.press('ControlOrMeta+a')
      await press(page, '2')
      await expect(page.getByRole('alert').filter({ hasText: NOT_A_NUMBER })).toHaveCount(0)
      await expect(f.save).toBeEnabled()
    })
  }

  // Getippt fiel jedes fremde Zeichen still weg: «1'5» wurde 15 min, «1:30» wurde 130 min.
  for (const typed of ["1'5", '1:30', '2e', '5min']) {
    test(`Minuten, getippt «${typed}»: bleibt stehen, gemeldet, nicht speicherbar`, async ({ page }) => {
      const f = await openGoal(page)
      await f.min.focus()
      await press(page, typed)
      await page.getByRole('button', { name: /Abbrechen|Schliessen|Schließen/ }).first().focus()
      expect(await fields(f)).toEqual([typed, ''])
      await expect(f.save).toBeDisabled()
      await expect(page.getByRole('alert').filter({ hasText: NOT_A_NUMBER })).toBeVisible()
    })
  }

  test('eingefügter Text bleibt sichtbar stehen', async ({ page }) => {
    const f = await openGoal(page)
    await f.min.evaluate((el: HTMLInputElement) => {
      el.focus()
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '2e')
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: '2e' }))
    })
    expect(await fields(f)).toEqual(['2e', ''])
    await expect(f.save).toBeDisabled()
    await expect(f.min).toHaveAttribute('aria-invalid', 'true')
  })

  test('negative Minuten: Meldung mit der Untergrenze', async ({ page }) => {
    const f = await openGoal(page)
    await f.min.focus()
    await press(page, '-1>30')
    await page.getByRole('button', { name: /Abbrechen|Schliessen|Schließen/ }).first().focus()
    expect(await fields(f)).toEqual(['-1', '30'])
    await expect(page.getByRole('alert').filter({ hasText: 'Mindestens 0' })).toBeVisible()
  })
})

test('Gramm in der Lebensmittelsuche: 37,5 bleibt 37,5 und wird nicht 375', async ({ page }) => {
  await openGuest(page)
  await page.goto('/ernaehrung', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Mahlzeit eintragen' }).click()
  await page.getByRole('button', { name: '+ Frühstück' }).click()
  await page.getByLabel('Lebensmittel suchen').fill('hafer')
  await page.getByRole('option', { name: /Haferflocken \(zart\)/ }).click()
  const grams = page.getByLabel('Gramm', { exact: true })
  await grams.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await press(page, '37,5')
  await expect(grams).toHaveValue('37,5')
  // 80 g sind 297,6 kcal (nutrition.spec.ts), 37,5 g also 139,5.
  await expect(page.getByTestId('food-preview')).toContainText(/1(39|40) kcal/)
})

test('Temperatur am Testtag: 21,5 wird als 21,5 gespeichert, nicht als 215', async ({ page }) => {
  await openDemo(page)
  await page.evaluate((k) => {
    const store = JSON.parse(localStorage.getItem(k)!)
    store.role = 'coach'
    localStorage.setItem(k, JSON.stringify(store))
  }, DATA)
  await page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Testtag anlegen' }).click()
  await page.getByLabel('Batterie').selectOption({ label: 'Allgemeine Fitness' })
  await page.getByRole('button', { name: 'Anlegen', exact: true }).click()
  await page.getByRole('link', { name: 'Öffnen' }).first().click()
  const field = page.getByLabel(/Temperatur/)
  await field.focus()
  await press(page, '21,5')
  await expect(field).toHaveValue('21,5')
  const stored = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).testDays.map((d: any) => d.conditions.temperatureC), DATA)
  await expect.poll(stored).toEqual([21.5])
  await page.keyboard.press('ControlOrMeta+a')
  await press(page, '-3')
  await expect.poll(stored).toEqual([-3])
})

test('S-12 Testerfassung: 1255 getippte Sekunden werden als 1255 s gespeichert', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/run_5k', { waitUntil: 'domcontentloaded' })
  await page.getByPlaceholder('sek', { exact: true }).first().focus()
  await press(page, '1255')
  await page.getByRole('button', { name: /speichern/i }).first().click()
  await expect.poll(async () => (await activeAthlete(page)).results.length).toBe(1)
  expect((await activeAthlete(page)).results[0].values.durationSeconds).toBe(1255)
})

test('S-12 Gruppentest: 100 getippte Sekunden bleiben 100 s', async ({ page }) => {
  await openDemo(page)
  await page.evaluate((k) => {
    const store = JSON.parse(localStorage.getItem(k)!)
    store.role = 'coach'
    localStorage.setItem(k, JSON.stringify(store))
  }, DATA)
  await page.goto('/trainer/gruppentest?test=sled_push', { waitUntil: 'domcontentloaded' })
  const row = page.locator('[data-testid^="group-row-"]').first()
  await row.getByPlaceholder('sek').focus()
  await press(page, '100')
  await row.getByLabel(/Last|Gewicht/).focus()
  await press(page, '102')
  // Die Strecke ist Pflicht (Betreiberentscheidung 23); das Beispielteam hat noch keine zum Vorbelegen.
  await row.getByLabel(/Distanz|Strecke/).fill('20')
  expect(await fields({ min: row.getByPlaceholder('min'), sek: row.getByPlaceholder('sek') })).toEqual(['1', '40'])
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect.poll(() => page.evaluate((k) => {
    const store = JSON.parse(localStorage.getItem(k)!)
    return store.athletes.flatMap((a: any) => a.results).filter((r: any) => r.testSlug === 'sled_push').map((r: any) => r.values.durationSeconds)
  }, DATA)).toContainEqual(100)
})
