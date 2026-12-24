import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { coachProof } from '../src/domain/coachProof'
import { groupAxisStats } from '../src/domain/groupCompare'
import { KADER, openStore, openTrainerDemo, trainerDemo } from './trainerDemo'
import { openDemo } from './helpers'
import { doddsMitStufe } from './referenceFixture'

/**
 * Die Gruppenflächen des Trainers MIT DATEN (R11.0: C06–C08, C13, C15).
 *
 * Bisher waren Heatmap und Wirksamkeitsnachweis nur im Leerzustand geprüft
 * und der Gruppenbericht nur auf die Benennung seiner Achsen. Diese Fälle
 * laufen auf der Trainer-Demo (tests/trainerDemo.ts): fünf Judoka, deren
 * Werte so gesetzt sind, dass jede Aussage der Flächen einmal vorkommt.
 * Die erwarteten Zahlen stehen in der Beschreibung der Trainer-Demo und sind
 * von Hand nachgerechnet; wo die Fläche eine Rechnung der Fachlogik zeigt,
 * wird zusätzlich gegen dieselbe Funktion verglichen.
 */

/** Druckdialog abfangen: gezählt wird, ob der Knopf ihn öffnet. */
async function catchPrint(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as { __prints: number }).__prints = 0
    window.print = () => {
      ;(window as unknown as { __prints: number }).__prints++
    }
  })
}
const prints = (page: Page) => page.evaluate(() => (window as unknown as { __prints: number }).__prints)

/**
 * Der Kader als 15-jährige Ringer, sitzend gemessen. Ihre Griffkraft liegt am Alterswert
 * 15 von Dodds et al. Im Bestand ist sie nur Orientierung; `doddsMitStufe` gibt ihr
 * für den Prüffall eine Stufe, damit eine Gruppenachse etwas zu zeigen hat. Alex über der Mitte, die vier anderen darunter.
 */
function juniorenRinger() {
  const store = trainerDemo()
  const geburt = new Date()
  geburt.setUTCFullYear(geburt.getUTCFullYear() - 16)
  geburt.setUTCDate(geburt.getUTCDate() + 60)
  for (const a of store.athletes) {
    a.profile = { ...a.profile, disciplineId: 'wrestling', birthDate: geburt.toISOString().slice(0, 10), sex: 'male' }
    const gripKg = a.name === 'Alex Roth' ? 32 : 26
    a.results = a.results.map((r) => (r.testSlug === 'grip_strength' ? { ...r, values: { gripKg, posture: 1 }, metrics: { ...r.metrics, gripKg }, score: gripKg } : r))
  }
  return store
}

test.describe('Gruppen-Heatmap mit Kader (C07)', () => {
  test('vier von fünf unter der Anforderung werden als Muster der Gruppe benannt, mit Nenner', async ({ page }) => {
    const geprueft = await doddsMitStufe(page)
    await openStore(page, juniorenRinger())
    await page.goto('/trainer/heatmap', { waitUntil: 'domcontentloaded' })

    const group = page.getByTestId('heatmap-group')
    await expect(group).toHaveCount(1)
    await expect(group).toContainText('5 Athleten')
    await expect(page.getByTestId('heatmap-pattern')).toHaveCount(1)
    await expect(page.getByTestId('heatmap-pattern')).toContainText('Orientierung aus Gruppenvergleich: 4 von 5 liegen auf «Maxkraft» unter der Mitte der Vergleichsgruppe.')

    // Jede Zeile trägt die Zahl, die offene zusätzlich die Marke — Farbe trägt nie allein.
    const row = (name: string) => group.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) })
    await expect(row('Alex Roth').locator('[data-open="false"]')).toHaveCount(1)
    for (const k of KADER) {
      const cell = row(k.name).locator('[data-open="true"]')
      await expect(cell).toHaveCount(1)
      // Die Referenz ist keine Norm: die Marke heisst Orientierung, nie «offen».
      await expect(cell.getByLabel('Orientierung aus Gruppenvergleich')).toBeVisible()
      await expect(cell.getByLabel('offen', { exact: true })).toHaveCount(0)
    }

    // Fuss: offen von eingeordnet — der Nenner steht daneben.
    await expect(page.getByTestId('heatmap-foot').filter({ hasText: '4 / 5' })).toHaveCount(1)

    // Zahlen im Format der Sprache, auch im Methodensatz.
    await expect(page.getByText(/Offen heißt: Anforderung ab 0,7 und eine geprüfte Norm/)).toBeVisible()
    await expect(page.getByText(/ab 0\.7/)).toHaveCount(0)
    geprueft()
  })

  test('ohne geprüfte Referenz steht «ohne Einstufung» da, kein Muster und keine Null', async ({ page }) => {
    await openTrainerDemo(page)
    await page.goto('/trainer/heatmap', { waitUntil: 'domcontentloaded' })
    const group = page.getByTestId('heatmap-group')
    const row = (name: string) => group.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) })
    await expect(row('Jonas Weber').getByText('ohne Einstufung').first()).toBeVisible()
    // Kampfausdauer ist bei niemandem gemessen: Strich, keine Null.
    await expect(row('Ole Brandt').getByRole('cell').last()).toHaveText('—')
    await expect(group.locator('[data-open="true"]')).toHaveCount(0)
    await expect(page.getByTestId('heatmap-foot').first()).toHaveText('—')
    await expect(page.getByTestId('heatmap-pattern')).toHaveCount(0)
  })

  test('ein archivierter Athlet fällt aus Zeilen und Nenner heraus', async ({ page }) => {
    const store = juniorenRinger()
    store.athletes.find((a) => a.id === 'kader-ole')!.archived = true
    const geprueft = await doddsMitStufe(page)
    await openStore(page, store)
    await page.goto('/trainer/heatmap', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('heatmap-group')).toContainText('4 Athleten')
    await expect(page.getByRole('rowheader', { name: 'Ole Brandt' })).toHaveCount(0)
    await expect(page.getByTestId('heatmap-foot').filter({ hasText: '3 / 4' })).toHaveCount(1)
    // Drei offene reichen nicht für ein Muster (Mindestzahl vier).
    await expect(page.getByTestId('heatmap-pattern')).toHaveCount(0)
    // Ohne geprüfte Norm ist das weder ein Befund noch «kein Muster».
    await expect(page.getByText(/Kein Befund möglich/)).toBeVisible()
    await expect(page.getByText(/Kein Muster/)).toHaveCount(0)
    geprueft()
  })
})

test.describe('Wirksamkeitsnachweis mit Kader (C08)', () => {
  test('Verbesserung, Rückgang und Schwankung stehen nebeneinander, je Athlet und je Test', async ({ page }) => {
    const store = trainerDemo()
    await openStore(page, store)
    await page.goto('/trainer/nachweis', { waitUntil: 'domcontentloaded' })

    // Von Hand: Jonas 50 → 62 kg = +24 %, über seiner Streuung; Tim 50 → 35 kg = −30 %,
    // ebenfalls darüber; Mira 50 → 50,5 kg im Rauschen; Ole hat nur eine Griffkraftmessung.
    const stats = page.getByTestId('proof-stats')
    const stat = (label: string) => stats.locator('div', { hasText: label }).last()
    await expect(stat('Athleten gemessen')).toContainText('5')
    await expect(stat('mit belegter Verbesserung')).toContainText('1')
    await expect(stat('belegte Rückgänge')).toContainText('1')
    await expect(stat('innerhalb der Schwankung')).toContainText('1')
    await expect(stats).not.toContainText('Median')

    const rows = page.getByTestId('proof-row')
    await expect(rows).toHaveCount(5)
    // Sortiert nach belegten Verbesserungen: Jonas zuerst.
    await expect(rows.first().getByRole('rowheader')).toHaveText('Jonas Weber')
    await expect(rows.first()).toContainText('Griffkraft +24,0 %')
    const tim = rows.filter({ has: page.getByRole('rowheader', { name: 'Tim Berger' }) })
    await expect(tim.getByRole('cell').nth(2)).toHaveText('1') // belegte Rückgänge
    await expect(tim.getByRole('cell').last()).toHaveText('—') // keine Verbesserung
    const mira = rows.filter({ has: page.getByRole('rowheader', { name: 'Mira Kaya' }) })
    await expect(mira.getByRole('cell').nth(3)).toHaveText('1') // innerhalb der Schwankung

    // Dieselben Zahlen wie die Fachlogik — die Fläche rechnet nichts selbst.
    const proof = coachProof(store.athletes)
    for (const a of proof.athletes) {
      const r = rows.filter({ has: page.getByRole('rowheader', { name: a.name }) })
      await expect(r.getByRole('cell').nth(0), a.name).toHaveText(String(a.testsCompared))
      await expect(r.getByRole('cell').nth(1), a.name).toHaveText(String(a.gains))
    }
    // Je Test: Griffkraft trägt alle drei Urteile und einen noch offenen Vergleich; die Zeile geht auf.
    const grip = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Griffkraft', exact: true }) })
    await expect(grip.getByRole('cell')).toHaveText(['4', '1', '1', '1', '1'])

    // Die Einschränkung steht dabei: Beobachtung, keine Ursache.
    await expect(page.getByText(/keine Ursache/)).toBeVisible()
  })

  test('der Knopf druckt, und im Ausdruck bleibt der Nachweis ohne Bedienelemente', async ({ page }) => {
    await openTrainerDemo(page)
    await page.goto('/trainer/nachweis', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('proof-stats')).toBeVisible()
    await catchPrint(page)
    await page.getByRole('button', { name: 'Nachweis drucken' }).click()
    expect(await prints(page)).toBe(1)

    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('button', { name: 'Nachweis drucken' })).toBeHidden()
    await expect(page.getByTestId('proof-stats')).toBeVisible()
    await expect(page.getByTestId('proof-row').first()).toBeVisible()
  })
})

test.describe('Gruppenbericht mit Kader (C06)', () => {
  test('Verteilung je Achse mit Nenner, Median und Spanne im Zahlenformat der Sprache — ohne Namen', async ({ page }) => {
    const store = trainerDemo()
    await openStore(page, store)
    await page.goto('/trainer/gruppenbericht', { waitUntil: 'domcontentloaded' })

    await expect(page.getByRole('heading', { name: 'Gruppenbericht' })).toBeVisible()
    // Alle fünf haben Messungen.
    await expect(page.getByText(/Erstellt am .* · 5 von 5/)).toBeVisible()

    const table = page.getByRole('table')
    const row = (axis: string) => table.getByRole('row').filter({ has: page.getByRole('cell', { name: axis, exact: true }) })
    // Griffkraft: Ole hat nur eine Messung, also keinen Formstand → 4 von 5.
    await expect(row('Griffkraft')).toContainText('4 von 5')
    // Kampfausdauer misst niemand: der Satz statt einer Null.
    await expect(row('Kampfausdauer')).toContainText('0 von 5')
    await expect(row('Kampfausdauer')).toContainText('Für diese Achse liegt in der Gruppe keine Messung vor.')

    // Median und Spanne wie die Fachlogik, im deutschen Zahlenformat.
    const de = (v: number) => new Intl.NumberFormat('de', { minimumFractionDigits: Number.isInteger(v) ? 0 : 1, maximumFractionDigits: Number.isInteger(v) ? 0 : 1 }).format(v)
    const roster = store.athletes.filter((a) => !a.archived)
    for (const axis of groupAxisStats(roster, 'judo')) {
      if (axis.median == null) continue
      const label = axis.label?.de && axis.label.de !== axis.axisId ? axis.label.de : null
      if (!label) continue
      await expect(row(label), label).toContainText(`${de(axis.min!)} – ${de(axis.max!)}`)
    }
    await expect(table).not.toContainText(/\d\.\d/)

    // Eine Gruppenauswertung nennt keinen Letzten.
    for (const name of ['Alex Roth', ...KADER.map((k) => k.name)]) {
      await expect(page.getByRole('main').getByText(name)).toHaveCount(0)
    }
  })

  test('der Knopf druckt, und der Ausdruck zeigt den Bericht ohne Rückweg', async ({ page }) => {
    await openTrainerDemo(page)
    await page.goto('/trainer/gruppenbericht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('table')).toBeVisible()
    await catchPrint(page)
    await page.getByRole('button', { name: 'Bericht drucken' }).click()
    expect(await prints(page)).toBe(1)

    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('button', { name: 'Bericht drucken' })).toBeHidden()
    await expect(page.getByRole('main').getByRole('link', { name: 'Trainerbereich' })).toBeHidden()
    await expect(page.getByRole('table')).toBeVisible()
  })
})

test.describe('Notizen je Athlet (C13)', () => {
  test('jede Notiz gehört genau einem Athleten und übersteht das Neuladen', async ({ page }) => {
    await openTrainerDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const notes = page.getByRole('textbox', { name: 'Notizen' })
    await expect(notes).toHaveValue('')
    await notes.fill('Linke Schulter schonen, Absprache mit Physio am Freitag.')

    // Zum zweiten Athleten wechseln: seine Notiz ist leer, nicht die des ersten.
    const switcher = page.locator('header').getByRole('button', { name: /Alex Roth/ })
    await switcher.click()
    await page.getByRole('option', { name: /Jonas Weber/ }).click()
    await expect(page.locator('header').getByRole('button', { name: /Jonas Weber/ })).toBeVisible()
    await expect(notes).toHaveValue('')
    await notes.fill('Griffkraft-Retest im Januar.')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('textbox', { name: 'Notizen' })).toHaveValue('Griffkraft-Retest im Januar.')
    await page.locator('header').getByRole('button', { name: /Jonas Weber/ }).click()
    await page.getByRole('option', { name: /Alex Roth/ }).click()
    await expect(page.getByRole('textbox', { name: 'Notizen' })).toHaveValue('Linke Schulter schonen, Absprache mit Physio am Freitag.')

    // Im Bestand an der richtigen Stelle — und nirgends sonst.
    const store = JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.data.v1'))) ?? '{}')
    const byId = Object.fromEntries(store.athletes.map((a: { id: string; notes: string }) => [a.id, a.notes]))
    expect(byId['demo-athlete']).toBe('Linke Schulter schonen, Absprache mit Physio am Freitag.')
    expect(byId['kader-jonas']).toBe('Griffkraft-Retest im Januar.')
    expect(byId['kader-mira']).toBe('')
  })

  test('die Notiz ist auf 4000 Zeichen begrenzt', async ({ page }) => {
    await openTrainerDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const notes = page.getByRole('textbox', { name: 'Notizen' })
    await notes.fill('x'.repeat(4100))
    await expect(notes).toHaveValue('x'.repeat(4000))
  })
})

test.describe('Eigenes Branding im Bericht (C15)', () => {
  const LOGO = readFileSync(new URL('./fixtures/r11-logo.png', import.meta.url))

  test('Organisation, Logo und Fusszeile aus dem Profil stehen im Bericht', async ({ page }) => {
    await openDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Name / Praxis / Studio').fill('Judoclub Nord')
    await page.getByLabel('Fusszeile').fill('Kontakt: trainer@judoclub-nord.test')
    await page.locator('input[type="file"][accept^="image/png"]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: LOGO })
    await expect(page.getByRole('img', { name: 'Logo' })).toBeVisible()

    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    const logo = page.getByRole('img', { name: 'Judoclub Nord' })
    await expect(logo).toBeVisible()
    expect(await logo.getAttribute('src')).toMatch(/^data:image\/png;base64,/)
    await expect(page.getByText('Judoclub Nord', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Kontakt: trainer@judoclub-nord.test')).toBeVisible()

    // Im Ausdruck bleibt das Logo: es steht auf dem Deckblatt, nicht im Bildschirmkopf.
    await page.emulateMedia({ media: 'print' })
    await expect(logo).toBeVisible()
  })

  test('ein falscher Dateityp wird abgelehnt, und ein entferntes Logo verschwindet aus dem Bericht', async ({ page }) => {
    await openDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const file = page.locator('input[type="file"][accept^="image/png"]')
    await file.setInputFiles({ name: 'notiz.txt', mimeType: 'text/plain', buffer: Buffer.from('kein Bild') })
    await expect(page.getByRole('alert')).toContainText('Nur PNG, JPEG, SVG oder WebP.')
    await expect(page.getByText('Kein Logo hinterlegt')).toBeVisible()

    await file.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: LOGO })
    await expect(page.getByRole('img', { name: 'Logo' })).toBeVisible()
    await page.getByRole('button', { name: 'Logo entfernen' }).click()
    await expect(page.getByText('Kein Logo hinterlegt')).toBeVisible()

    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('img[src^="data:image"]')).toHaveCount(0)
  })
})
