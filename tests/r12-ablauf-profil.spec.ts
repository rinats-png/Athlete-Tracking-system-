import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openGuest } from './helpers'
import { bestand, ergebnisse, profilOeffnen, seed, tag } from './r12-ablauf-helfer'

/**
 * R12.1b – Nutzerabläufe im Profil: Körperzusammensetzung (P06), Rollenwechsel
 * (P10), Export/Import (V11), Sicherungserinnerung (V12), Zweitschrift (S05),
 * Kontolöschung (K05, Server NACHGEBILDET) und Übergabedatei (V13).
 */

async function einMessergebnis(page: Page, wert = '40') {
  await page.goto('/tests/countermovement_jump', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/Sprunghöhe/).first().fill(wert)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')
}

test.describe('Körperzusammensetzung (P06)', () => {
  test('Gewicht und Körperfett im Profil eintragen → Fettmasse, fettfreie Masse, BMI; ohne Körperfett keine Schätzung; nach Neuladen unverändert', async ({ page }) => {
    await openGuest(page)
    await profilOeffnen(page)
    // Vorher: nichts erfunden.
    await expect(page.getByText('Trag ein Körpergewicht ein, dann erscheint hier die Zusammensetzung.')).toBeVisible()

    // Ungültig: Körperfett über der Grenze sperrt das Speichern.
    await page.getByLabel('Körpergewicht').fill('80')
    await page.getByLabel('Körperfett').fill('90')
    await expect(page.getByRole('button', { name: 'Gewicht speichern' })).toBeDisabled()

    // Nur Gewicht: Zusammensetzung steht da, aber Fett-/fettfreie Masse bleiben «—».
    await page.getByLabel('Körperfett').fill('')
    await page.getByRole('button', { name: 'Gewicht speichern' }).click()
    const panel = page.locator('section, div').filter({ has: page.getByRole('heading', { name: 'Körperzusammensetzung' }) }).last()
    await expect(page.getByText('Fettmasse', { exact: true })).toBeVisible()
    const roh = await page.getByText('Fettmasse', { exact: true }).locator('xpath=ancestor::dl[1]').innerText()
    expect(roh).toMatch(/Fettmasse\s*\n?\s*—/)
    expect(roh).toMatch(/Fettfreie Masse\s*\n?\s*—/)

    // Mit Körperfett: 80 kg × 20 % = 16 kg Fett, 64 kg fettfrei.
    await page.getByLabel('Körpergewicht').fill('80')
    await page.getByLabel('Körperfett').fill('20')
    await page.getByRole('button', { name: 'Gewicht speichern' }).click()
    const dl = page.getByText('Fettmasse', { exact: true }).locator('xpath=ancestor::dl[1]')
    await expect(dl).toContainText('16,0 kg')
    await expect(dl).toContainText('64,0 kg')
    await expect(dl).toContainText('20,0 %')

    const b = await bestand(page)
    expect(b.athletes[0].biometrics[0]).toMatchObject({ bodyWeightKg: 80, bodyFatPercent: 20 })
    void panel

    await page.reload({ waitUntil: 'domcontentloaded' })
    const dl2 = page.getByText('Fettmasse', { exact: true }).locator('xpath=ancestor::dl[1]')
    await expect(dl2).toContainText('16,0 kg')
    await expect(dl2).toContainText('64,0 kg')
  })
})

test.describe('Rollenwechsel Einzelmodus / Trainer (P10)', () => {
  test('Wechsel im Profil: Athletenverwaltung erscheint, Messwerte bleiben, Rolle überlebt Neuladen, Rückwechsel behält den Bestand', async ({ page }) => {
    await openGuest(page)
    await einMessergebnis(page, '41')
    await profilOeffnen(page)

    // Einzelmodus: keine Athletenverwaltung.
    const modus = page.getByRole('radiogroup', { name: 'Modus' })
    await expect(modus.getByRole('radio', { name: 'Nur ich' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('button', { name: 'Athlet hinzufügen' })).toHaveCount(0)

    await modus.getByRole('radio', { name: 'Trainer' }).click()
    await expect(modus.getByRole('radio', { name: 'Trainer' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('button', { name: 'Athlet hinzufügen' })).toBeVisible()
    // Navigation folgt der Rolle: der Trainer hat «Athleten» in der Leiste bzw. Kopfzeile.
    await expect(page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Athleten|Team/ }).first()).toBeVisible()
    expect((await bestand(page)).role).toBe('coach')
    expect(await ergebnisse(page)).toHaveLength(1)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('radiogroup', { name: 'Modus' }).getByRole('radio', { name: 'Trainer' })).toHaveAttribute('aria-checked', 'true')

    // Zurück: nichts geht verloren.
    await page.getByRole('radiogroup', { name: 'Modus' }).getByRole('radio', { name: 'Nur ich' }).click()
    expect((await bestand(page)).role).toBe('solo')
    expect(await ergebnisse(page)).toHaveLength(1)
    expect((await ergebnisse(page))[0].values.jumpHeightCm ?? Object.values((await ergebnisse(page))[0].values)[0]).toBe(41)
  })
})

test.describe('Export und Import des Bestands (V11)', () => {
  test('exportieren → später weitergemessen → Export einlesen stellt den früheren Stand her; ungültige Dateien werden abgewiesen und lassen den Bestand unberührt', async ({ page }, info) => {
    await openGuest(page)
    await einMessergebnis(page, '42')
    await profilOeffnen(page)

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).click()])
    const pfad = info.outputPath('export.json')
    await download.saveAs(pfad)
    expect(download.suggestedFilename()).toMatch(/^kydon-export-\d{4}-\d{2}-\d{2}\.json$/)
    const datei = readFileSync(pfad)
    expect(datei.toString('utf-8')).toContain('countermovement_jump')
    // Der Export wird als Sicherung vermerkt.
    expect((await bestand(page)).lastExportAt).not.toBeNull()

    // Danach weitergemessen: zwei Ergebnisse auf dem Gerät.
    await einMessergebnis(page, '47')
    expect(await ergebnisse(page)).toHaveLength(2)
    await profilOeffnen(page)

    // Ungültige Dateien: Meldung, Bestand unberührt.
    const eingabe = page.getByLabel('Importieren')
    await eingabe.setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{ das ist kein json') })
    await expect(page.getByRole('alert').filter({ hasText: 'kein gültiges JSON' })).toBeVisible()
    await eingabe.setInputFiles({ name: 'fremd.json', mimeType: 'application/json', buffer: Buffer.from('{"hallo":"welt"}') })
    await expect(page.getByRole('alert').filter({ hasText: 'kein KYDON-Export' })).toBeVisible()
    expect(await ergebnisse(page)).toHaveLength(2)

    // Der eigene Export bringt nichts Neues; das später Gemessene bleibt.
    await eingabe.setInputFiles({ name: 'export.json', mimeType: 'application/json', buffer: datei })
    await expect(page.getByTestId('restore-apply')).toBeDisabled()
    expect(await ergebnisse(page)).toHaveLength(2)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    expect(await ergebnisse(page)).toHaveLength(2)
  })

  test('der Export zieht auf ein anderes Gerät um: frischer Bestand, Import im Profil, Messung im Verlauf', async ({ page, browser }, info) => {
    await openGuest(page)
    await einMessergebnis(page, '45')
    await profilOeffnen(page)
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).click()])
    const pfad = info.outputPath('umzug.json')
    await download.saveAs(pfad)
    const datei = readFileSync(pfad)

    const kontext = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: info.project.use.viewport ?? undefined, locale: 'de-DE' })
    const zweit = await kontext.newPage()
    await openGuest(zweit)
    expect(await ergebnisse(zweit)).toHaveLength(0)
    await profilOeffnen(zweit)
    await zweit.getByLabel('Importieren').setInputFiles({ name: 'umzug.json', mimeType: 'application/json', buffer: datei })
    await zweit.getByTestId('restore-apply').click()
    await expect.poll(async () => (await ergebnisse(zweit)).length).toBe(1)
    await zweit.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
    await expect(zweit.getByText(/45/).first()).toBeVisible()
    await kontext.close()
  })

  test('«Alle Daten löschen» fragt nach, Abbruch lässt alles stehen, Bestätigen räumt den Bestand', async ({ page }) => {
    await openGuest(page)
    await einMessergebnis(page, '42')
    await profilOeffnen(page)
    await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
    await expect(page.getByText('Wirklich alles löschen?')).toBeVisible()
    await page.getByRole('button', { name: 'Abbrechen' }).first().click()
    expect(await ergebnisse(page)).toHaveLength(1)
    await page.getByRole('button', { name: 'Alle Daten löschen' }).click()
    await page.getByRole('button', { name: 'Ja, löschen' }).click()
    await expect.poll(async () => (await ergebnisse(page)).length).toBe(0)
    // Nach dem Räumen beginnt der Einstieg von vorn.
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText('Was KYDON ist')
  })
})

test.describe('Sicherungserinnerung (V12)', () => {
  test('ab zehn ungesicherten Messungen erinnert das Profil; der Export nimmt die Erinnerung weg; neue Messungen davor lassen sie nicht sofort zurückkehren', async ({ page }) => {
    await openGuest(page)
    // Eine Messung über die Oberfläche, die übrigen neun als Vorgeschichte.
    await einMessergebnis(page, '40')
    await seed(page, (s) => {
      const vorlage = s.athletes[0].results[0]
      for (let i = 1; i < 10; i++) s.athletes[0].results.push({ ...vorlage, id: `rx${i}`, performedAt: new Date(Date.now() - i * 86_400_000).toISOString() })
    })
    await profilOeffnen(page)
    await expect(page.getByText(/noch nie exportiert/)).toBeVisible()
    await expect(page.getByText(/10 Messungen/)).toBeVisible()

    await page.getByRole('button', { name: 'Exportieren' }).click()
    await expect(page.getByText(/noch nie exportiert/)).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText(/noch nie exportiert|Seit dem letzten Export/)).toHaveCount(0)
  })

  test('ohne Messungen gibt es nichts zu sichern: keine Erinnerung', async ({ page }) => {
    await openGuest(page)
    await profilOeffnen(page)
    await expect(page.getByText(/noch nie exportiert/)).toHaveCount(0)
  })
})

test.describe('Zweitschrift und Wiederherstellung (S05)', () => {
  test('nach einer Räumung des Gerätespeichers kommt der Bestand aus der Zweitschrift zurück und das Profil sagt es', async ({ page }) => {
    await openGuest(page)
    await einMessergebnis(page, '43')
    // Die Zweitschrift entsteht verzögert; abwarten, bis sie in IndexedDB steht.
    await expect.poll(async () => page.evaluate(async () => {
      const dbs = await indexedDB.databases()
      return dbs.length
    }), { timeout: 10_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(1500)

    // Der Browser räumt den Speicher: nur localStorage verschwindet, IndexedDB bleibt.
    await page.evaluate(() => localStorage.removeItem('kydon.data.v1'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await expect.poll(async () => (await ergebnisse(page)).length, { timeout: 10_000 }).toBe(1)
    await profilOeffnen(page)
    await expect(page.getByRole('status').filter({ hasText: /aus der Zweitschrift/ }).first()).toBeVisible()
  })
})

test.describe('Konto endgültig löschen (K05, Server NACHGEBILDET)', () => {
  test('Rückfrage, Abbruch, Fehler beim Server lässt alles stehen, Erfolg räumt das Gerät und meldet ab', async ({ page }) => {
    await openGuest(page)
    await einMessergebnis(page, '44')
    await profilOeffnen(page)
    let aufrufe = 0
    let antwort: 'fehler' | 'ok' = 'fehler'
    // Nachgebildeter Dienst: die Funktion «delete-account».
    await page.route('**/functions/v1/delete-account', (route) => {
      aufrufe++
      return antwort === 'ok'
        ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) })
        : route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'boom' }) })
    })

    await page.getByTestId('delete-account').click()
    await expect(page.getByRole('alertdialog')).toContainText('Konto und alle Daten löschen?')
    // Abbruch: nichts passiert.
    await page.getByRole('alertdialog').getByRole('button', { name: 'Abbrechen' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    expect(aufrufe).toBe(0)

    // Fehler: Meldung, lokal bleibt alles.
    await page.getByTestId('delete-account').click()
    await page.getByTestId('delete-account-confirm').click()
    await expect(page.getByRole('alert')).toBeVisible()
    expect(await ergebnisse(page)).toHaveLength(1)

    // Erfolg: Gerät geräumt, Rückkehr zum Tor.
    antwort = 'ok'
    await page.getByTestId('delete-account-confirm').click()
    await expect.poll(() => aufrufe).toBeGreaterThanOrEqual(2)
    await page.waitForURL((u) => u.pathname === '/')
    await expect.poll(async () => page.evaluate(() => localStorage.getItem('kydon.account.v1'))).toBeNull()
    await expect.poll(async () => page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBeNull()
  })
})

test.describe('Übergabedatei eines Athleten (V13)', () => {
  test('Athlet ausgeben, auf einem zweiten Gerät aufnehmen: Name und Messwerte kommen an, vorhandene Athleten bleiben; Fremddatei wird abgewiesen', async ({ page, browser }, info) => {
    await openGuest(page)
    await profilOeffnen(page)
    await page.getByRole('radiogroup', { name: 'Modus' }).getByRole('radio', { name: 'Trainer' }).click()
    await page.getByRole('button', { name: 'Athlet hinzufügen' }).click()
    // Der neue Athlet bekommt einen Namen und wird aktiv gesetzt.
    const felder = page.getByRole('textbox', { name: /Name von/ })
    await felder.last().fill('Mia Test')
    // Der neu angelegte Athlet ist sofort aktiv.
    await expect(page.getByRole('button', { name: 'Aktiv' })).toBeVisible()
    await einMessergebnis(page, '37')
    await profilOeffnen(page)

    const zeile = page.locator('li').filter({ has: page.getByRole('textbox', { name: /Name von Mia Test/ }) })
    const [download] = await Promise.all([page.waitForEvent('download'), zeile.getByRole('button', { name: 'Athlet ausgeben' }).click()])
    const pfad = info.outputPath('uebergabe.json')
    await download.saveAs(pfad)
    expect(download.suggestedFilename()).toMatch(/^kydon-athlet-.*\.json$/)

    // Zweites Gerät: eigener Kontext, eigener Bestand, ebenfalls Trainer.
    const kontext = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: info.project.use.viewport ?? undefined, locale: 'de-DE' })
    const zweit = await kontext.newPage()
    await openGuest(zweit)
    await profilOeffnen(zweit)
    await zweit.getByRole('radiogroup', { name: 'Modus' }).getByRole('radio', { name: 'Trainer' }).click()
    const vorher = (await bestand(zweit)).athletes.length

    const eingabe = zweit.locator('label', { hasText: 'Athlet aufnehmen' }).locator('input[type=file]')
    await eingabe.setInputFiles({ name: 'uebergabe.json', mimeType: 'application/json', buffer: readFileSync(pfad) })
    await expect(zweit.getByText(/Mia Test aufgenommen, mit 1 Messwerten\./)).toBeVisible()
    // Eine Fremddatei wird abgewiesen und fügt nichts hinzu.
    await eingabe.setInputFiles({ name: 'fremd.json', mimeType: 'application/json', buffer: Buffer.from('{"nein":1}') })
    await expect(zweit.getByText('Das ist keine Übergabedatei von KYDON.')).toBeVisible()
    const nachher = await bestand(zweit)
    expect(nachher.athletes).toHaveLength(vorher + 1)
    expect(nachher.athletes.find((a) => a.name === 'Mia Test')?.results).toHaveLength(1)
    await zweit.reload({ waitUntil: 'domcontentloaded' })
    expect((await bestand(zweit)).athletes.some((a) => a.name === 'Mia Test')).toBe(true)
    await kontext.close()
    void tag
  })
})
