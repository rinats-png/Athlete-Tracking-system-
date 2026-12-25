import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { ACTIVE_OBSERVATIONS } from '../src/data/observations'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'

/**
 * Personenwechsel in der Kopfzeile bei offener Eingabe, unabhängig vom Erbauer.
 * Bedingung (AthleteSwitcher): Eine Messung darf nicht beim falschen Kunden landen.
 * Fiktive Personen.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const bestand = (page: Page): Promise<Any> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const zweite = async (page: Page) => (await bestand(page)).athletes.find((a: Any) => a.id === 'zweite')

async function zwei(page: Page, beides = false) {
  await openGuest(page)
  await page.evaluate(({ both, version }) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = '2026-01-01T00:00:00.000Z'
    s.role = 'coach'
    const a = s.athletes[0]
    Object.assign(a, { name: 'Erste Person', isSelf: false })
    a.profile = { ...a.profile, birthDate: '1996-01-15', sex: 'male' }
    a.consent = { ...a.consent, grantedAt: at, withdrawnAt: null, forMinor: false }
    a.health = { ...a.health, consents: ['lab', 'symptoms', 'cycle', 'meds', 'photos'].map((category) => ({ category, version, grantedAt: at, withdrawnAt: null })) }
    s.athletes.push({ ...structuredClone(a), id: 'zweite', name: 'Zweite Person' })
    if (both) {
      s.athletes.push({ ...structuredClone(a), id: 'selbst', name: '', isSelf: true })
      const acc = JSON.parse(localStorage.getItem('kydon.account.v1')!)
      localStorage.setItem('kydon.account.v1', JSON.stringify({ ...acc, role: 'coach', tests: true }))
    }
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, { both: beides, version: HEALTH_CONSENT_VERSION })
}
async function wechsle(page: Page) {
  const wahl = page.locator('header button[aria-haspopup=listbox]')
  await wahl.click()
  await page.getByTestId('athlete-sheet').getByRole('option', { name: /Zweite Person/ }).click()
  await expect(wahl).toContainText('Zweite')
}
const geh = (page: Page, pfad: string) => page.goto(pfad, { waitUntil: 'domcontentloaded' })


test('laufender Test: getippter Messwert landet nicht bei der anderen Person', async ({ page }) => {
  await zwei(page)
  await geh(page, '/tests/strength_5rm')
  const form = page.locator('#ergebnis-erfassen')
  for (const [i, v] of ['100', '70', '130'].entries()) await form.getByRole('spinbutton').nth(i).fill(v)
  await wechsle(page)
  const speichern = form.getByRole('button', { name: 'Ergebnis speichern' })
  if (await speichern.isEnabled()) await speichern.click()
  await page.waitForTimeout(700)
  expect((await zweite(page)).results.map((r: Any) => [r.testSlug, r.values])).toEqual([])
})

test('Tagebuch: begonnene Einheit landet nicht bei der anderen Person', async ({ page }) => {
  await zwei(page)
  await geh(page, '/tagebuch')
  await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
  await page.getByRole('group', { name: /Anstrengung/ }).or(page.getByRole('radiogroup', { name: /Anstrengung/ })).getByText('7', { exact: true }).click()
  await wechsle(page)
  const fertig = page.getByRole('button', { name: 'Einheit eintragen', exact: true })
  if (await fertig.count()) await fertig.click()
  await page.waitForTimeout(500)
  expect((await zweite(page)).diary.flatMap((d: Any) => d.sessions.map((s: Any) => s.rpe))).toEqual([])
})

test('Beobachtung: getippter Wert landet nicht bei der anderen Person', async ({ page }) => {
  await zwei(page)
  await geh(page, '/beobachtung')
  await page.getByLabel('Wert', { exact: true }).fill(String((ACTIVE_OBSERVATIONS[0].min + ACTIVE_OBSERVATIONS[0].max) / 2))
  const speichern = page.getByRole('button', { name: 'Wert erfassen' })
  await expect(speichern).toBeEnabled()
  await wechsle(page)
  if (await speichern.isEnabled()) await speichern.click()
  await page.waitForTimeout(500)
  expect((await zweite(page)).observations.map((o: Any) => o.value)).toEqual([])
})

test('Trainingseinheit im Editor landet nicht bei der anderen Person', async ({ page }) => {
  await zwei(page)
  await geh(page, '/training?neu=1')
  const editor = page.getByTestId('workout-editor')
  await editor.getByLabel('Bezeichnung').fill('Einheit von Person eins')
  await editor.getByRole('option').first().click()
  await wechsle(page)
  const speichern = editor.getByRole('button', { name: /speichern/i }).first()
  // Der Editor darf leer neu beginnen, dann ist «Speichern» gesperrt.
  if ((await editor.count()) && (await speichern.isEnabled())) await speichern.click()
  await page.waitForTimeout(500)
  expect((await zweite(page)).workouts.map((w: Any) => w.title ?? w.name)).toEqual([])
})

test('Entscheidung im Cockpit landet nicht bei der anderen Person', async ({ page }) => {
  await zwei(page)
  await geh(page, '/cockpit')
  await page.getByRole('button', { name: /Entscheidung|eintragen|Neue/ }).first().click()
  const form = page.getByTestId('decision-form')
  await form.getByLabel(/^Entscheidung/).fill('Umfang senken')
  await wechsle(page)
  if (await form.count()) await form.getByRole('button', { name: /speichern/i }).first().click()
  await page.waitForTimeout(500)
  expect((await zweite(page)).decisions.map((d: Any) => d.decision)).toEqual([])
})

test('Widerruf der Einwilligung: die offene Rückfrage geht nicht zur anderen Person', async ({ page }) => {
  await zwei(page)
  await geh(page, '/gesundheit')
  await page.getByTestId('consent-lab').getByRole('button', { name: /widerrufen/i }).click()
  await expect(page.getByTestId('consent-lab').getByRole('alert')).toBeVisible()
  await wechsle(page)
  await expect(page.getByTestId('consent-lab').getByRole('alert')).toHaveCount(0)
})

test('Fotoformular: gewähltes Bild und Notiz bleiben bei einer Änderung im Bestand', async ({ page }) => {
  await zwei(page)
  await geh(page, '/gesundheit')
  await page.getByTestId('photo-panel').getByRole('button', { name: 'Foto' }).first().click()
  const notiz = page.getByTestId('photo-form').getByLabel(/Notiz/)
  await notiz.fill('Morgenlicht')
  await page.getByTestId('cycle-panel').getByRole('group').first().getByRole('button').first().click()
  await expect(notiz).toHaveValue('Morgenlicht')
})

test('Labor, Mittel und Symptome: offene Formulare sind nach dem Wechsel leer', async ({ page }) => {
  await zwei(page)
  await geh(page, '/gesundheit')
  await page.getByTestId('lab-panel').getByRole('button', { name: 'Befund eintragen' }).click()
  await page.getByTestId('meds-panel').getByRole('button').first().click()
  await page.getByTestId('symptom-panel').getByRole('button', { name: 'Tag eintragen' }).click()
  const felder = [page.getByTestId('lab-form').getByLabel('Wert', { exact: true }), page.getByTestId('med-form').getByLabel('Name'), page.getByTestId('symptom-form').getByLabel(/Notiz/)]
  for (const f of felder) await f.fill('45')
  await wechsle(page)
  for (const f of felder) if (await f.count()) await expect(f).toHaveValue('')
})

test('Peak Week: offener Tageseintrag geht nicht zur anderen Person', async ({ page }) => {
  await zwei(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const at = '2026-12-01T06:00:00.000Z'
    s.athletes.forEach((a: Any) => (a.peakWeeks = [{ id: 'gleich', name: 'Pokal', eventDate: '2026-12-31', days: [], note: '', createdAt: at, updatedAt: at }]))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await geh(page, '/peakweek')
  await page.getByRole('button', { name: 'Tag eintragen' }).click()
  await page.getByLabel('Gewicht morgens (kg)').fill('82')
  await wechsle(page)
  await expect(page.getByTestId('peak-day-form')).toHaveCount(0)
  expect((await zweite(page)).peakWeeks[0].days).toEqual([])
})

test('Rolle «Beides»: Eingabe im Trainerbereich steht nicht im eigenen Bereich', async ({ page }) => {
  await zwei(page, true)
  await geh(page, '/peakweek')
  await page.getByRole('button', { name: 'Neuer Wettkampf' }).click()
  await page.getByLabel('Name').fill('Pokal')
  // Kundennavigation ohne Neuladen in den eigenen Bereich und zurück zur Peak Week.
  await page.locator('nav').getByRole('button', { name: 'Heute' }).first().click()
  await page.waitForURL((u) => u.pathname !== '/peakweek')
  await page.getByRole('radio', { name: 'Athletenbereich' }).or(page.getByRole('button', { name: 'Athlet', exact: true })).first().click()
  await expect.poll(async () => (await bestand(page)).activeAthleteId).toBe('selbst')
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Neuer Wettkampf' })).toBeVisible()
  await expect(page.getByLabel('Name')).toHaveCount(0)
  for (const a of (await bestand(page)).athletes) expect(a.peakWeeks).toEqual([])
})

/** Alle Bildschirme mit eigener Eingabe oder Messung einer Person; der Trainerbereich führt mehrere zugleich. */
const EINE_PERSON = ['/tests/grip_strength', '/tests/cooper_12min', '/tagebuch', '/ernaehrung', '/fuel', '/gesundheit', '/peakweek', '/cockpit', '/beobachtung', '/training', '/training/laufanalyse', '/hrv-messung', '/plan/eigen', '/plan/uhr', '/plan/lauf', '/plan/kamera', '/plan/hantelweg', '/plan/sprung', '/plan/frei/neu', '/plan/entwicklung', '/analyse/laeufe', '/verlauf/erinnerungen']

for (const pfad of EINE_PERSON) {
  test(`${pfad}: beim Personenwechsel beginnt der Bildschirm neu`, async ({ page }) => {
    await zwei(page)
    await geh(page, pfad)
    await expect(page.locator('main h1, main h2, main button').first()).toBeVisible()
    await page.waitForTimeout(800)
    // Jedes Element merken: Bleibt eines stehen, bleibt auch sein Zustand stehen.
    const n = await page.evaluate(() => {
      const alle = [...document.querySelectorAll('main input, main button, main textarea, main select, main h1')]
      alle.forEach((e) => ((e as Any).__vorher = true))
      return alle.length
    })
    expect(n).toBeGreaterThan(0)
    await wechsle(page)
    await page.waitForTimeout(500)
    const alt = await page.evaluate(() => [...document.querySelectorAll('main input, main button, main textarea, main select, main h1')].filter((e) => (e as Any).__vorher).map((e) => e.textContent || e.getAttribute('aria-label')))
    expect(alt).toEqual([])
    expect(new URL(page.url()).pathname).toBe(pfad)
  })
}

test('/profil: Felder der Person beginnen neu, Athletenliste und Geräteeinstellungen bleiben', async ({ page }) => {
  await zwei(page)
  await geh(page, '/profil')
  await expect(page.getByTestId('competition-settings')).toBeVisible()
  const titel = ['profile.person', 'profile.bodyWeight', 'profile.competition.title', 'profile.weeklyTarget.title', 'profile.context']
  const dateien = ['de', 'de.extra'].map((d) => JSON.parse(readFileSync(`src/i18n/${d}.json`, 'utf8')))
  const texte = titel.flatMap((k) => dateien.map((d) => k.split('.').reduce((o: Any, s) => o?.[s], d))).filter((x) => typeof x === 'string')
  expect(texte.length).toBeGreaterThanOrEqual(5)
  const lies = (merken: boolean) =>
    page.evaluate(
      ([namen, setzen]) => {
        const felder = [...document.querySelectorAll('main h2, main h3')].filter((h) => (namen as string[]).includes(h.textContent!.trim())).flatMap((h) => {
          let k: Element = h
          while (k.parentElement && !k.querySelector('input, select, textarea')) k = k.parentElement
          return [...k.querySelectorAll('input, select, textarea')]
        })
        if (setzen) felder.forEach((e) => ((e as Any).__vorher = true))
        return [felder.length, felder.filter((e) => (e as Any).__vorher).length]
      },
      [texte, merken] as const,
    )
  const [n] = await lies(true)
  expect(n).toBeGreaterThan(12)
  await wechsle(page)
  await expect.poll(async () => (await lies(false))[1]).toBe(0)
  expect((await lies(false))[0]).toBeGreaterThan(12)
})

test('Laufende Uhr: nach dem Wechsel gehört sie weiter der ersten Person und erscheint nicht bei der zweiten', async ({ page }) => {
  await zwei(page)
  await geh(page, '/plan/uhr')
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  const lauf = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.workout.active.v1')!))
  const vorher = await lauf()
  const erste = (await bestand(page)).activeAthleteId
  expect(vorher.athleteId).toBe(erste)
  // Die laufende Uhr verdeckt die Kopfzeile: Wechsel auf einer anderen Seite, dann zurück.
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await wechsle(page)
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(800)
  expect(await lauf()).toMatchObject({ athleteId: erste, startedAt: vorher.startedAt })
  await expect(page.getByTestId('clock-run')).toHaveCount(0)
  await expect(page.locator('main')).toContainText('Erste Person')
  expect((await zweite(page)).diary).toEqual([])
})

test('CSV-Import: gelesene Datei geht nach dem Wechsel an die Person, die als Ziel dasteht', async ({ page }) => {
  await zwei(page)
  await geh(page, '/profil/import')
  await page.locator('main input[type=file]').setInputFiles({ name: 'w.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;Griffkraft\n2026-12-01;52\n') })
  await expect(page.getByTestId('import-target')).toBeVisible()
  await wechsle(page)
  await expect(page.getByTestId('import-target')).toHaveValue('zweite')
  const vor = (await bestand(page)).athletes.map((a: Any) => a.results.length)
  expect(vor).toEqual([0, 0])
  const knopf = page.locator('main').getByRole('button', { name: /übernehmen|importieren/i })
  await knopf.first().click()
  await page.waitForTimeout(500)
  expect((await bestand(page)).athletes.map((a: Any) => a.results.length)).toEqual([0, 1])
})

test('Profil: Auswahl in der Athletenliste lässt Zeile und Suche stehen', async ({ page }) => {
  await zwei(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    for (let i = 0; i < 40; i++) s.athletes.push({ ...structuredClone(s.athletes[1]), id: `p${i}`, name: `Testperson ${i}` })
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await geh(page, '/profil')
  const suche = page.locator('main input[type=search]').first()
  await suche.fill('Testperson 3')
  const zeile = page.locator('main li').filter({ has: page.locator('input[value="Testperson 37"]') })
  await zeile.scrollIntoViewIfNeeded()
  // Erst den Knopf ins Bild holen: sonst rollt der Klick selbst (flaches Querformat) und verfälscht die Messung.
  await zeile.getByRole('button').first().scrollIntoViewIfNeeded()
  const y = (await zeile.boundingBox())!.y
  await zeile.getByRole('button').first().click()
  await expect.poll(async () => (await bestand(page)).activeAthleteId).toBe('p37')
  await page.waitForTimeout(700)
  await expect(suche).toHaveValue('Testperson 3')
  expect(Math.abs((await zeile.boundingBox())!.y - y)).toBeLessThan(80)
})
