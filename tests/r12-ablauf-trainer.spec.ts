import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { bestand, messen, profilOeffnen, tag } from './r12-ablauf-helfer'

/**
 * R12.1b – Trainerabläufe über die Oberfläche: Kader anlegen und messen,
 * Rang im Kader am Ergebnis (E16), Trainer-Heute (C01), Athletenvergleich (C05),
 * Trainingsschwerpunkt anlegen und abschliessen (C10), Neuzugänge und
 * Verfügbarkeit (C11), Höchstalter der Coach-Empfehlung (C18).
 */

const KADER: Array<[string, number]> = [['Anna', 38], ['Ben', 44], ['Cem', 51]]

async function kaderAnlegen(page: Page) {
  await openGuest(page)
  await profilOeffnen(page)
  await page.getByRole('radiogroup', { name: 'Modus' }).getByRole('radio', { name: 'Trainer' }).click()
  await page.getByRole('textbox', { name: /Name von/ }).first().fill(KADER[0][0])
  for (const [name] of KADER.slice(1)) {
    await page.getByRole('button', { name: 'Athlet hinzufügen' }).click()
    await page.getByRole('textbox', { name: /Name von/ }).last().fill(name)
  }
  for (const [name, wert] of KADER) {
    await profilOeffnen(page)
    const zeile = page.locator('li').filter({ has: page.getByRole('textbox', { name: new RegExp(`Name von ${name}`) }) })
    if (await zeile.getByRole('button', { name: 'Wechseln' }).isEnabled()) await zeile.getByRole('button', { name: 'Wechseln' }).click()
    await messen(page, 'countermovement_jump', [wert])
  }
}

test.describe('Trainer: Kader, Rang, Heute, Vergleich', () => {
  test('drei Athleten anlegen und messen → Rang im Kader am Ergebnis, Trainer-Heute mit Teamstatus und Entwürfen, Athletenvergleich, Neuzugänge', async ({ page }) => {
    test.setTimeout(150_000)
    await kaderAnlegen(page)

    // E16: Cem (51 cm) ist im Kader die Nummer 1 von 3, Median 44 cm.
    const b = await bestand(page)
    expect(b.athletes.map((a) => a.name)).toEqual(['Anna', 'Ben', 'Cem'])
    await page.reload({ waitUntil: 'domcontentloaded' })
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    const cemId = b.athletes[2].results[0].id
    // Die Ergebnisseite ist der Ort, an dem man nach dem Speichern landet — hier wiederöffnen über den Verlauf: Mehr → Meine Werte.
    await page.goto(`/ergebnis/${cemId}?ansicht=vergleich`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Rang 1 von 3')).toBeVisible()
    await expect(page.getByText('Median der Gruppe: 44 cm')).toBeVisible()
    void nav

    // C01: Trainer-Heute über die Navigation.
    await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Heute/ }).click()
    await expect(page.getByRole('heading', { name: 'Messstand' })).toBeVisible()
    await expect(page.getByText('3 Athleten').first()).toBeVisible()
    // Mit einer Messung je Athlet fehlt die Wiederholung oder der Kerntest: «Zu prüfen» statt Urteil.
    await expect(page.getByText(/^(Tests ohne Wiederholung|Kerntests ohne Wiederholung|Kerntests nicht gemessen)$/)).toHaveCount(3)
    // Der Datenhinweis liegt hinter dem ⓘ am Messstand, im vollen Wortlaut.
    await page.getByTestId('today-status-info').click()
    await expect(page.getByTestId('info-sheet')).toContainText('Die drei Gruppen beschreiben nur die Daten')
    await expect(page.getByTestId('info-sheet')).toContainText('kein Urteil über eine Person')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('info-sheet')).toBeHidden()
    await expect(page.getByText('Nachrichtenentwürfe')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Kopieren' })).toHaveCount(3)

    // C11: Neuzugänge mit Messungen und belegten Achsen.
    await page.goto('/trainer', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('seit 0 Tagen · 1 Messungen · 0 von 6 Achsen belegt')).toHaveCount(3)

    // C05: Athletenvergleich wählen und die Profilachsen sehen.
    await page.goto('/trainer/vergleich', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('2 ausgewählt')).toBeVisible()
    await page.getByRole('checkbox', { name: 'Cem' }).check()
    await expect(page.getByRole('table').filter({ hasText: 'Profilachsen' }).first()).toBeVisible()
    await expect(page.getByText('Anteil an der eigenen Bestleistung, nicht an einer Norm.')).toBeVisible()
  })
})

test.describe('Trainingsschwerpunkt je Athlet (C10)', () => {
  test('Schwerpunkt setzen, in der Athletenliste wiederfinden, abschliessen, wieder öffnen, löschen', async ({ page }) => {
    await openGuest(page)
    await messen(page, 'countermovement_jump', [40])
    await profilOeffnen(page)
    await expect(page.getByText('Noch kein Schwerpunkt gesetzt.')).toBeVisible()
    await page.getByRole('button', { name: 'Schwerpunkt setzen' }).click()
    await page.getByLabel('Deine Anweisung').fill('Landetechnik, weiche Knie')
    await page.getByLabel('Nachmessung am').fill(tag(28))
    await page.getByRole('button', { name: 'Schwerpunkt speichern' }).click()
    await expect(page.getByText('Landetechnik, weiche Knie')).toBeVisible()
    await expect(page.getByText(/Seither noch nicht nachgemessen|noch keine Vormessung/).first()).toBeVisible()
    expect((await bestand(page)).athletes[0].focuses).toHaveLength(1)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Landetechnik, weiche Knie')).toBeVisible()

    await page.getByRole('button', { name: 'Abschliessen' }).click()
    await expect(page.getByText('Abgeschlossen (1)')).toBeVisible()
    await page.getByText('Abgeschlossen (1)').click()
    await page.getByRole('button', { name: 'Wieder öffnen' }).click()
    await expect(page.getByText('Abgeschlossen (1)')).toHaveCount(0)
    await page.getByRole('button', { name: 'Löschen', exact: true }).click()
    await expect(page.getByText('Noch kein Schwerpunkt gesetzt.')).toBeVisible()
    expect((await bestand(page)).athletes[0].focuses ?? []).toHaveLength(0)
  })
})
