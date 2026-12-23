import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { athleteNames } from '../src/domain/athleteName'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { messung, openStore } from './trainerDemo'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme A13: Gruppen bis 250 (Auftrag F.6, §12 COACHES).
 * Nur synthetische Personen. Befunde nach KYDON_A13_JSON, Aufnahmen nach KYDON_BILDER.
 */

const AUS = process.env.KYDON_A13_JSON ?? 'test-results/a13-befunde.json'
const BILDER = process.env.KYDON_BILDER ?? 'test-results/bilder-a13'

test.describe.configure({ mode: 'default' })
test.use({ actionTimeout: 15_000 })

function merke(schluessel: string, wert: unknown) {
  let alt: Record<string, unknown> = {}
  try {
    alt = JSON.parse(readFileSync(AUS, 'utf8'))
  } catch {
    // erste Meldung
  }
  alt[schluessel] = wert
  writeFileSync(AUS, JSON.stringify(alt, null, 1))
}

const heute = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const SPORT = ['judo', 'marathon', null] as const

/** Zwölf gleiche oder fast gleiche Namen (sichtbar kaum oder gar nicht verschieden). */
const AEHNLICH = [
  'Max Muster', 'Max Muster', 'Max Muster', 'max muster', 'MAX MUSTER', 'Max Muster ',
  'Max  Muster', 'Max Müller', 'Max Müller'.normalize('NFD'), 'Max Muller', 'Max Mustér', 'Max Musters',
]

const pid = (i: number) => `p-${String(i).padStart(4, '0')}-${((i * 2654435761) >>> 0).toString(36)}`

function person(i: number, name: string): StoredAthlete {
  const a = emptyAthlete(pid(i)) as unknown as StoredAthlete
  const disciplineId = SPORT[i % 3]
  return {
    ...a,
    isSelf: false,
    name,
    profile: { ...a.profile, sex: 'male', birthDate: '1998-05-01', disciplineId, onboardingCompletedAt: '2026-01-01T00:00:00.000Z' },
    consent: { grantedAt: '2026-01-01T00:00:00.000Z', grantedBy: 'Athlet', forMinor: false, withdrawnAt: null },
  }
}

/**
 * Bestand: Eigenprofil (mit Messung von heute), n betreute Personen (die ersten
 * bis zu zwölf mit fast gleichen Namen), drei Archivierte (mit Messung von heute).
 */
function bestand(n: number, opt: { namen?: (i: number) => string; testDays?: unknown[] } = {}): StoredData {
  const self = emptyAthlete('selbst-0001') as unknown as StoredAthlete
  self.isSelf = true
  self.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  self.results = [messung('grip_strength', { gripKg: 99 }, 0, 'self-grip')]
  const team = Array.from({ length: n }, (_, i) => person(i, opt.namen?.(i) ?? (n >= 12 && i < 12 ? AEHNLICH[i] : `Person ${String(i).padStart(3, '0')}`)))
  const archiv = [0, 1, 2].map((i) => ({ ...person(900 + i, `Archiv ${i}`), archived: true, results: [messung('grip_strength', { gripKg: 98 }, 0, `arch-${i}`)] }))
  const roh = { ...emptyData(), role: 'coach', athletes: [self, ...team, ...archiv], activeAthleteId: team[0].id, testDays: opt.testDays ?? [] }
  const parsed = parseStoredData(JSON.parse(JSON.stringify(roh)))
  if (parsed.report.rejected.length) throw new Error(`Bestand abgelehnt: ${JSON.stringify(parsed.report.rejected).slice(0, 400)}`)
  return parsed.data as unknown as StoredData
}

const testTag = (athleteIds: string[], extra: Partial<StoredTestDay> = {}) => ({
  id: 'tag-1', title: 'Gruppentag', plannedOn: heute(), testSlugs: ['grip_strength'], athleteIds, createdAt: '2026-04-01T00:00:00.000Z', ...extra,
})

const team = (s: StoredData) => s.athletes.filter((a) => !a.archived && !(a.isSelf && !a.name.trim()))
const lies = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!)) as Promise<StoredData>

async function geh(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor({ timeout: 30_000 })
  await page.waitForTimeout(200)
}
const quer = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Sichtbarer Text so, wie ein Mensch ihn liest: Unicode vereinheitlicht, Leerraum zusammengezogen. */
const gelesen = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim()
const doppelte = (namen: string[]) => {
  const zahl = new Map<string, number>()
  for (const n of namen.map(gelesen)) zahl.set(n, (zahl.get(n) ?? 0) + 1)
  return [...zahl].filter(([, k]) => k > 1)
}

// --- Zahlen ----------------------------------------------------------------------------

async function zaehle(page: Page, n: number) {
  const zahlen: Record<string, unknown> = {}
  const store = bestand(n)
  await openStore(page, store)

  await geh(page, '/trainer/gruppentest?test=grip_strength')
  zahlen.gruppentest = await page.locator('main ul li input[inputmode="decimal"]').count()

  await geh(page, '/trainer/kiosk?test=grip_strength')
  zahlen.kiosk = await page.getByTestId('kiosk-list').getByRole('button').count()
  zahlen.kioskText = await page.getByTestId('kiosk-progress').innerText()

  await geh(page, '/trainer/gruppenbericht')
  zahlen.bericht = (await page.locator('main p').filter({ hasText: /von \d+/ }).first().innerText())

  await geh(page, '/trainer/nachweis')
  zahlen.nachweisZeilen = await page.locator('main table tbody tr').count()

  await geh(page, '/trainer/testtag')
  await page.getByRole('button', { name: 'Testtag anlegen' }).first().click()
  zahlen.testtagVorwahl = await page.locator('main input[type="checkbox"]:checked').count()
  zahlen.testtagHaken = await page.locator('main input[type="checkbox"]').count()

  await geh(page, '/trainer')
  zahlen.trainerText = (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 500)
  await geh(page, '/')
  zahlen.heuteText = (await page.locator('main').innerText()).replace(/\s+/g, ' ').match(/\d+ (Athlet\w*|Personen?)( \w+)?/g)
  return zahlen
}

for (const n of [1, 2, 30, 249, 250, 251]) {
  test(`Zahlen bei ${n} betreuten Personen: Eigenprofil und Archivierte zählen nicht`, async ({ page }) => {
    test.setTimeout(180_000)
    const z = await zaehle(page, n)
    merke(`zahlen-${n}`, z)
    expect(z.gruppentest).toBe(n)
    expect(z.kiosk).toBe(n)
    expect(z.kioskText).toContain(String(n))
    expect(z.bericht).toContain(`von ${n}`)
    expect(z.testtagHaken).toBeGreaterThanOrEqual(n)
  })
}

// --- 251: klare Meldung oder funktioniert ---------------------------------------------

test('251: neuer Testtag meldet die Grenze klar und legt nichts an', async ({ page }) => {
  await openStore(page, bestand(251))
  await geh(page, '/trainer/testtag')
  await page.getByRole('button', { name: 'Testtag anlegen' }).first().click()
  await page.locator('main select').filter({ has: page.locator('option[value="judo_performance_check"]') }).selectOption('judo_performance_check')
  await expect(page.getByRole('alert').filter({ hasText: '250' })).toBeVisible()
  await page.screenshot({ path: `${BILDER}/251-grenze.png` })
  await expect(page.getByRole('button', { name: /anlegen/i }).last()).toBeDisabled()
})

test('251: über «Abwesend» lässt sich ein voller Testtag nicht überfüllen (sonst geht er verloren)', async ({ page }) => {
  const ids = team(bestand(251)).map((a) => a.id)
  await openStore(page, bestand(251, { testDays: [testTag(ids.slice(0, 250))] }))
  await geh(page, '/trainer/testtag/tag-1')
  await page.getByTestId('roster-search').last().fill('Person 250')
  const abwesend = page.getByRole('button', { name: /Person 250.*abwesend|abwesend.*Person 250/i })
  await abwesend.click()
  await abwesend.click()
  const vorher = (await lies(page)).testDays.find((d) => d.id === 'tag-1')!
  await geh(page, '/trainer/testtag')
  await page.reload()
  await page.locator('h1').first().waitFor()
  const sichtbar = await page.getByText('Gruppentag').count()
  const nachher = (await lies(page)).testDays.find((d) => d.id === 'tag-1')
  merke('251-abwesend', { vorher: vorher.athleteIds.length, nachNeuladenSichtbar: sichtbar, imSpeicher: nachher?.athleteIds.length ?? null })
  expect(vorher.athleteIds.length).toBeLessThanOrEqual(250)
  expect(sichtbar).toBeGreaterThan(0)
})

test('251: ein schon zu voll gespeicherter Testtag wird beim Laden gekürzt, nicht verworfen', async () => {
  const ids = team(bestand(251)).map((a) => a.id)
  const { data, report } = parseStoredData(JSON.parse(JSON.stringify({ ...bestand(251), testDays: [testTag(ids)] })))
  expect(data?.testDays.find((d) => d.id === 'tag-1')?.athleteIds).toEqual(ids.slice(0, 250))
  // Die Kürzung hinterlässt einen Eintrag mit dem Rohwert.
  expect(report.quarantine.map((q) => [q.kind, q.id, q.reason])).toContainEqual(['testDays', 'tag-1', 'participants_trimmed'])
})

// --- Gruppentest mit 250 ---------------------------------------------------------------

test('Gruppentest 250: jeder Wert bei der richtigen Person, doppeltes Speichern ohne Doppel', async ({ page }) => {
  test.setTimeout(300_000)
  const store = bestand(250)
  const personen = team(store)
  const namen = athleteNames(store.athletes, 'ohne Namen')
  await openStore(page, store)
  await geh(page, '/trainer/gruppentest?test=grip_strength')
  const soll = new Map(personen.map((a, i) => [a.id, 20 + i / 10]))
  const zeilen = page.locator('main ul li input[inputmode="decimal"]')
  await expect(zeilen).toHaveCount(250)
  const reihenfolge = await zeilen.evaluateAll((els) => els.map((e) => e.closest('li')!.querySelector('span')!.textContent!))
  expect(reihenfolge).toEqual(personen.map((a) => namen.get(a.id)))
  for (let i = 0; i < 250; i++) await zeilen.nth(i).fill(String(soll.get(personen[i].id)!.toFixed(1)).replace('.', ','))
  // Zweimal in derselben Aufgabe auslösen (prellender Finger).
  await page.getByRole('button', { name: /250.*speichern|speichern.*250/i }).evaluate((b: HTMLButtonElement) => {
    b.click()
    b.click()
  })
  await page.getByRole('status').filter({ hasText: '250' }).first().waitFor()
  const d = await lies(page)
  const falsch: string[] = []
  for (const a of d.athletes) {
    const neu = a.results.filter((r) => r.testSlug === 'grip_strength' && !/^(self|arch)-/.test(r.id))
    const erwartet = soll.get(a.id)
    if (erwartet == null ? neu.length !== 0 : neu.length !== 1 || Math.abs(neu[0].values.gripKg - erwartet) > 1e-9) falsch.push(`${a.name || a.id}: ${neu.map((r) => r.values.gripKg)} statt ${erwartet}`)
  }
  expect(falsch).toEqual([])

  // Dieselben Werte gleich noch einmal: kein zweiter Eintrag. Anderer Wert: Neuversuch bleibt erhalten.
  await page.getByRole('button', { name: /Nächste Station/ }).click()
  // Ein weiterer Wert am selben Tag darf eine ausdrückliche Bestätigung verlangen; ohne sie wird sichtbar nichts gespeichert.
  const nochmal = async () => {
    const haken = page.getByTestId('group-again')
    if (!(await haken.count())) return
    await expect(haken).not.toBeChecked()
    await expect(page.getByRole('button', { name: /1.*speichern|speichern.*1/i })).toHaveCount(0)
    await haken.check()
  }
  await zeilen.nth(0).fill('20,0')
  await nochmal()
  await page.getByRole('button', { name: /1.*speichern|speichern.*1/i }).click()
  const nach = (await lies(page)).athletes.find((a) => a.id === personen[0].id)!.results.filter((r) => r.testSlug === 'grip_strength')
  expect(nach.length).toBe(1)
  await page.getByRole('button', { name: /Nächste Station/ }).click()
  await zeilen.nth(0).fill('33')
  await nochmal()
  await page.getByRole('button', { name: /1.*speichern|speichern.*1/i }).click()
  const neuversuch = (await lies(page)).athletes.find((a) => a.id === personen[0].id)!.results.filter((r) => r.testSlug === 'grip_strength')
  expect(neuversuch.map((r) => r.values.gripKg).sort()).toEqual([20, 33])
})

test('Korrektur aus der Werteliste öffnet das Ergebnis der gewählten von zwei gleichnamigen Personen', async ({ page }) => {
  const store = bestand(30)
  const [a, b] = team(store)
  a.results = [messung('grip_strength', { gripKg: 41 }, 0, 'korr-a')]
  b.results = [messung('grip_strength', { gripKg: 57 }, 0, 'korr-b')]
  const namen = athleteNames(store.athletes, 'ohne Namen')
  await openStore(page, store)
  await geh(page, `/trainer/gruppentest?test=grip_strength&tag=${heute()}`)
  await page.getByTestId('group-values').click()
  const zeile = page.getByTestId('station-results-grip_strength').locator('li').filter({ hasText: namen.get(b.id)! })
  await expect(zeile).toHaveCount(1)
  await zeile.getByRole('button', { name: 'Korrigieren' }).click()
  await page.waitForURL('**/ergebnis/korr-b')
  expect((await lies(page)).activeAthleteId).toBe(b.id)
})

// --- Testtag: abwesend, ausgelassen, Neuversuch, Bericht-Nenner -------------------------

test('Testtag 250: abwesend und ausgelassen; Bericht mit richtigem Nenner, auch je Sportart', async ({ page }) => {
  test.setTimeout(240_000)
  const basis = bestand(250)
  const p = team(basis)
  // 248 anwesend, 2 abwesend; Personen 0..99 gemessen; eine ausgelassen; der Rest offen.
  const present = p.slice(0, 248)
  present.slice(0, 100).forEach((a, i) => (a.results = [messung('grip_strength', { gripKg: 30 + i / 10 }, 0, `tt-${i}`)]))
  const tag = testTag(present.map((a) => a.id), { absentIds: [p[248].id, p[249].id], skipped: [{ athleteId: present[100].id, testSlug: 'grip_strength' }] })
  basis.testDays = [tag as unknown as StoredTestDay]
  await openStore(page, basis)
  await geh(page, '/trainer/gruppenbericht?testtag=tag-1')
  const station = page.getByTestId('report-station-grip_strength')
  const alle = await station.innerText()
  const anwesend = await page.getByTestId('report-attendance').innerText()
  await page.getByTestId('roster-sport').selectOption('judo')
  const judo = present.filter((a) => a.profile.disciplineId === 'judo')
  const judoGemessen = present.slice(0, 100).filter((a) => a.profile.disciplineId === 'judo').length
  const judoAus = present[100].profile.disciplineId === 'judo' ? 1 : 0
  const gefiltert = await station.innerText()
  const auswahl = await page.getByTestId('report-selection').innerText()
  merke('bericht-nenner', { anwesend, alle: alle.slice(0, 200), auswahl, gefiltert: gefiltert.slice(0, 200), erwartetJudo: [judoGemessen, judo.length - judoAus] })
  expect(anwesend).toContain('248')
  expect(alle).toContain('100 von 247')
  expect(gefiltert).toContain(`${judoGemessen} von ${judo.length - judoAus}`)
  expect(auswahl).toContain('Judo')
  await page.setViewportSize({ width: 320, height: 700 })
  await page.screenshot({ path: `${BILDER}/bericht-320-dunkel.png` })
  expect(await quer(page)).toBeLessThanOrEqual(1)
})

test('Kiosk: Neuversuch ist möglich, doppeltes Speichern erzeugt keinen Doppeleintrag, Auslassen zählt', async ({ page }) => {
  const basis = bestand(30)
  const p = team(basis)
  basis.testDays = [testTag(p.map((a) => a.id)) as unknown as StoredTestDay]
  await openStore(page, basis)
  await geh(page, '/trainer/kiosk?test=grip_strength&testtag=tag-1')
  await page.getByTestId(`kiosk-athlete-${p[1].id}`).click()
  await page.getByTestId('kiosk-input-1').fill('44')
  await page.getByTestId('kiosk-save').evaluate((b: HTMLButtonElement) => {
    b.click()
    b.click()
  })
  await page.getByTestId('kiosk-back').click()
  await page.getByTestId(`kiosk-athlete-${p[1].id}`).click()
  await page.getByTestId('kiosk-input-1').fill('46')
  await page.getByTestId('kiosk-save').click()
  await page.getByTestId('kiosk-back').click()
  await page.getByTestId(`kiosk-athlete-${p[3].id}`).click()
  await page.getByTestId('kiosk-skip').click()
  await page.getByTestId('kiosk-back').click()
  const d = await lies(page)
  expect(d.athletes.find((a) => a.id === p[1].id)!.results.map((r) => r.values.gripKg).sort()).toEqual([44, 46])
  await expect(page.getByTestId('kiosk-progress')).toContainText('1')
  await expect(page.getByTestId('kiosk-progress')).toContainText('29')
  for (const a of d.athletes.filter((x) => x.id !== p[1].id && !x.archived && !x.isSelf)) expect(a.results, a.name).toHaveLength(0)
})

// --- Gleichnamige sicher unterscheidbar -----------------------------------------------

type Flaeche = { wo: string; namen: (page: Page) => Promise<string[]> }
const texte = (page: Page, sel: string) => page.locator(sel).allInnerTexts()

const FLAECHEN: Flaeche[] = [
  // Zeilen ausserhalb des Bildes überspringt der Browser (content-visibility); `innerText` ist dort in Firefox und WebKit leer.
  { wo: 'Gruppentest', namen: async (p) => { await geh(p, '/trainer/gruppentest?test=grip_strength'); return p.locator('main ul li > span:first-child').allTextContents() } },
  { wo: 'Kiosk', namen: async (p) => { await geh(p, '/trainer/kiosk?test=grip_strength'); return texte(p, '[data-testid="kiosk-list"] button > span:first-child') } },
  { wo: 'Testtag neu', namen: async (p) => { await geh(p, '/trainer/testtag'); await p.getByRole('button', { name: 'Testtag anlegen' }).first().click(); return texte(p, 'main label:has(input[type="checkbox"])') } },
  { wo: 'Testtag Anwesenheit', namen: async (p) => { await geh(p, '/trainer/testtag/tag-1'); return texte(p, 'main label:has(input[type="checkbox"])') } },
  { wo: 'Nachweis', namen: async (p) => { await geh(p, '/trainer/nachweis'); return texte(p, 'main table tbody th') } },
  { wo: 'Heatmap', namen: async (p) => { await geh(p, '/trainer/heatmap'); return texte(p, 'main table tbody th') } },
  {
    wo: 'Testtagbericht (offene Personen)',
    namen: async (p) => {
      await geh(p, '/trainer/gruppenbericht?testtag=tag-1')
      const zelle = await p.getByTestId('report-station-grip_strength').locator('td').nth(2).innerText()
      return zelle.replace(/^\d+:\s*/, '').split(', ')
    },
  },
]

test('Gleiche und fast gleiche Namen sind in jeder Liste unterscheidbar', async ({ page }) => {
  test.setTimeout(240_000)
  const basis = bestand(14)
  const p = team(basis)
  p.forEach((a, i) => (a.results = [messung('grip_strength', { gripKg: 30 + i }, 30, `g1-${i}`), messung('grip_strength', { gripKg: 31 + i }, 60, `g2-${i}`)]))
  basis.testDays = [testTag(p.map((a) => a.id)) as unknown as StoredTestDay]
  await openStore(page, basis)
  const befund: Record<string, unknown> = {}
  for (const f of FLAECHEN) {
    let namen: string[] = []
    // Die Liste kann beim Lesen noch laden (Firefox, WebKit); fehlen danach Namen, bleibt der Fall rot.
    await expect
      .poll(async () => (namen = (await f.namen(page)).map(gelesen).filter((s) => /max/i.test(s))).length, { timeout: 15_000, message: f.wo })
      .toBeGreaterThanOrEqual(12)
    befund[f.wo] = { zahl: namen.length, doppelt: doppelte(namen), ohneUnterscheidung: doppelte(namen.map((n) => n.toLocaleLowerCase())), namen }
  }
  merke('namen', befund)
  // Jede Fläche zeigt wirklich alle zwölf.
  for (const [wo, v] of Object.entries(befund)) expect((v as { zahl: number }).zahl, wo).toBeGreaterThanOrEqual(12)
  // Mit Ausnahme der eigenen Fälle unten: gleich geschriebene Namen tragen eine Kennung.
  for (const [wo, v] of Object.entries(befund)) {
    const rest = (v as { doppelt: [string, number][] }).doppelt.filter(([n]) => !['Max Muster', 'Max Müller'].includes(n))
    expect(rest, wo).toEqual([])
  }
})

test('Namen, die nur in Leerzeichen oder Unicode-Form abweichen, sehen nicht identisch aus', async ({ page }) => {
  test.fail(true, 'Mangel A13-2: «Max  Muster» (zwei Leerzeichen) und zerlegtes «ü» erscheinen ohne Kennung genau wie ein anderer Eintrag')
  const namen = ['Max Muster', 'Max  Muster', 'Max Müller', 'Max Müller'.normalize('NFD')]
  await openStore(page, bestand(4, { namen: (i) => namen[i] }))
  await geh(page, '/trainer/gruppentest?test=grip_strength')
  const sicht = (await texte(page, 'main ul li > span:first-child')).map(gelesen)
  expect(sicht).toHaveLength(4)
  expect(doppelte(sicht)).toEqual([])
})

/** Kennung am Namensende: ist sie auf dem schmalen Telefon noch zu sehen? */
async function abgeschnitten(page: Page, sel: string) {
  return page.locator(sel).evaluateAll((els) =>
    els
      .filter((e) => /#[0-9A-Z]+/.test(e.textContent ?? ''))
      .map((e) => {
        const t = e.textContent!
        // Die Kennung darf in einem eigenen Element stehen.
        const lauf = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
        let knoten = lauf.nextNode()!
        while (!knoten.textContent!.includes('#')) knoten = lauf.nextNode()!
        const r = document.createRange()
        const ab = knoten.textContent!.indexOf('#')
        r.setStart(knoten, ab)
        r.setEnd(knoten, knoten.textContent!.length)
        return { t, verdeckt: r.getBoundingClientRect().right > Math.min(e.getBoundingClientRect().right, document.documentElement.clientWidth) + 1 }
      }),
  )
}

test('Lange gleiche Namen bei 320 px: die Kennung bleibt sichtbar', async ({ page }) => {
  const basis = bestand(14, { namen: (i) => `Maximiliane Alexandra Mustermann-Beispiel` + (i > 11 ? ` ${i}` : '') })
  basis.testDays = [testTag(team(basis).map((a) => a.id)) as unknown as StoredTestDay]
  await openStore(page, basis)
  await page.setViewportSize({ width: 320, height: 700 })
  const befund: Record<string, { zahl: number; verdeckt: number; quer: number }> = {}
  for (const [wo, pfad, sel] of [
    // Gruppentest nicht: dort steht der volle Name samt Kennung zusätzlich über dem Eingabefeld.
    ['kiosk', '/trainer/kiosk?test=grip_strength', '[data-testid="kiosk-list"] button > span:first-child'],
    ['testtag', '/trainer/testtag/tag-1', 'main label:has(input[type="checkbox"]) > span'],
  ]) {
    await geh(page, pfad)
    const liste = await abgeschnitten(page, sel)
    befund[wo] = { zahl: liste.length, verdeckt: liste.filter((x) => x.verdeckt).length, quer: await quer(page) }
    await page.screenshot({ path: `${BILDER}/gleichnamig-320-${wo}.png` })
  }
  merke('kennung-320', befund)
  for (const v of Object.values(befund)) expect(v.zahl).toBeGreaterThanOrEqual(12)
  expect(Object.entries(befund).filter(([, v]) => v.verdeckt > 0)).toEqual([])
})

// --- Suche und Sportartfilter an allen Listen -------------------------------------------

test('Suche und Sportartfilter: welche Personenlisten haben sie, und filtern sie richtig', async ({ page }) => {
  test.setTimeout(300_000)
  const basis = bestand(30)
  const p = team(basis)
  p.forEach((a, i) => (a.results = [messung('grip_strength', { gripKg: 30 + i }, 30, `g1-${i}`), messung('grip_strength', { gripKg: 31 + i }, 60, `g2-${i}`)]))
  basis.testDays = [testTag(p.map((a) => a.id)) as unknown as StoredTestDay]
  await openStore(page, basis)
  const seiten: [string, string, ((pg: Page) => Promise<void>)?][] = [
    ['Trainerübersicht', '/trainer'],
    ['Profil/Athletenverwaltung', '/profil'],
    ['Gruppentest', '/trainer/gruppentest?test=grip_strength'],
    ['Kiosk', '/trainer/kiosk?test=grip_strength'],
    ['Testtag neu', '/trainer/testtag', async (pg) => pg.getByRole('button', { name: 'Testtag anlegen' }).first().click()],
    ['Testtag Anwesenheit', '/trainer/testtag/tag-1'],
    ['Testtagbericht', '/trainer/gruppenbericht?testtag=tag-1'],
    ['Vergleich', '/trainer/vergleich'],
    ['Heatmap', '/trainer/heatmap'],
    ['Nachweis', '/trainer/nachweis'],
    ['Wochenbericht', '/trainer/wochenbericht'],
    ['Heute', '/'],
    ['CSV-Import (Zielperson)', '/profil/import'],
  ]
  const befund: Record<string, unknown> = {}
  for (const [wo, pfad, vor] of seiten) {
    await geh(page, pfad)
    await vor?.(page)
    const personen = ((await page.locator('main').innerText()) + (await page.locator('main select').allInnerTexts()).join('\n') + (await page.locator('main input[type="text"]').evaluateAll((e) => e.map((x) => (x as HTMLInputElement).value).join('\n')))).match(/Person \d{3}|Max M\w+/gi)?.length ?? 0
    const suche = page.getByTestId('roster-search')
    const e: Record<string, unknown> = { personenImText: personen, suche: await suche.count(), sport: await page.getByTestId('roster-sport').count() }
    if ((await suche.count()) > 0) {
      await suche.first().fill('Person 020')
      await page.waitForTimeout(150)
      e.nachSuche = await page.getByTestId('roster-count').first().innerText()
      await suche.first().fill('')
      await page.getByTestId('roster-sport').first().selectOption('judo')
      e.nachJudo = await page.getByTestId('roster-count').first().innerText()
    }
    befund[wo] = e
  }
  merke('filter', befund)
  const erwartet = p.filter((a) => a.profile.disciplineId === 'judo').length
  for (const [wo, v] of Object.entries(befund)) {
    const e = v as { nachSuche?: string; nachJudo?: string }
    if (e.nachSuche) expect(e.nachSuche, wo).toMatch(/^1 von/)
    // Die Verwaltungsliste führt auch Archivierte (eine davon Judo) und das Eigenprofil.
    if (e.nachJudo) expect(e.nachJudo, wo).toContain(wo === 'Profil/Athletenverwaltung' ? `${erwartet + 1} von 34` : `${erwartet} von 30`)
  }
  for (const wo of ['Trainerübersicht', 'Gruppentest', 'Kiosk', 'Testtag neu', 'Testtag Anwesenheit', 'Testtagbericht', 'Vergleich', 'Profil/Athletenverwaltung']) {
    expect((befund[wo] as { suche: number }).suche, wo).toBeGreaterThan(0)
  }
})

test('Auch Heatmap, Nachweis und CSV-Zielperson bieten Suche und Sportartfilter', async ({ page }) => {
  test.fail(true, 'Mangel A13-4: diese Listen mit bis zu 250 Personen haben weder Suche noch Sportartfilter')
  const basis = bestand(30)
  team(basis).forEach((a, i) => (a.results = [messung('grip_strength', { gripKg: 30 + i }, 30, `g1-${i}`), messung('grip_strength', { gripKg: 31 + i }, 60, `g2-${i}`)]))
  await openStore(page, basis)
  for (const pfad of ['/trainer/heatmap', '/trainer/nachweis', '/trainer/wochenbericht', '/profil/import']) {
    await geh(page, pfad)
    await expect(page.locator('main input[type="search"]').first(), pfad).toBeVisible({ timeout: 2000 })
  }
})

// --- Mehrfachaufnahme und Import mit Vorschau ---------------------------------------------

test('Mehrfachaufnahme: Vorschau, Hinweis auf Gleichnamige und Grenze, erst dann angelegt', async ({ page }) => {
  await openStore(page, bestand(2))
  await geh(page, '/profil')
  await page.getByTestId('bulk-toggle').click()
  const vorher = (await lies(page)).athletes.length
  const feld = page.getByTestId('bulk-toggle').locator('..').locator('textarea')
  await feld.fill('Neu Eins\n\nPerson 000\nNeu Eins\n  Neu Zwei  ')
  const vorschau = await page.getByTestId('bulk-preview').innerText()
  expect((await lies(page)).athletes.length).toBe(vorher)
  await feld.fill(Array.from({ length: 260 }, (_, i) => `Zugang ${i}`).join('\n'))
  const grenze = await page.getByTestId('bulk-preview').innerText()
  merke('mehrfach', { vorschau, grenze: grenze.slice(-200) })
  expect(vorschau).toContain('Neu Eins')
  expect(vorschau).toMatch(/2/)
  expect(grenze).toContain('10')
  await page.getByRole('button', { name: /250.*(anlegen|hinzufügen)/i }).click()
  expect((await lies(page)).athletes.length).toBe(vorher + 250)
})

test('CSV-Import mit Vorschau geht an die gewählte von zwei gleichnamigen Personen', async ({ page }) => {
  const store = bestand(30)
  const [, b] = team(store)
  const namen = athleteNames(store.athletes, 'ohne Namen')
  await openStore(page, store)
  await geh(page, '/profil/import')
  // Die Kennung darf vor oder hinter dem Namen stehen; der Eintrag muss eindeutig sein.
  const [, name, kennung] = /^(.*) (#[A-Z0-9]+)$/s.exec(namen.get(b.id)!)!
  const eintrag = (await page.locator('main select').first().locator('option').allTextContents()).filter((o) => o.includes(name) && o.includes(kennung))
  expect(eintrag).toHaveLength(1)
  await page.locator('main select').first().selectOption({ label: eintrag[0] })
  await page.setInputFiles('input[type="file"]', { name: 'werte.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;Griffkraft (Handdynamometer)\n01.05.2026;52,5\n') })
  await expect(page.getByText(/1 Wert/).first()).toBeVisible()
  expect((await lies(page)).athletes.flatMap((a) => a.results).filter((r) => r.values.gripKg === 52.5)).toHaveLength(0)
  await page.getByRole('button', { name: 'Werte übernehmen' }).click()
  const d = await lies(page)
  expect(d.athletes.filter((a) => a.results.some((r) => r.values.gripKg === 52.5)).map((a) => a.id)).toEqual([b.id])
})

// --- Bedienzeiten, Sprachen, Breite, Farbschema, ohne Netz -----------------------------

test('Bedienzeiten bei 250 Personen mit 4-fach gedrosselter CPU', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'die Drosselung der CPU gibt es nur in Chromium')
  test.setTimeout(400_000)
  const basis = bestand(250)
  const p = team(basis)
  p.forEach((a, i) => (a.results = [messung('grip_strength', { gripKg: 30 + i / 10 }, 30, `g1-${i}`), messung('grip_strength', { gripKg: 31 + i / 10 }, 60, `g2-${i}`)]))
  basis.testDays = [testTag(p.map((a) => a.id)) as unknown as StoredTestDay]
  await openStore(page, basis)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const ms: Record<string, number> = {}
  const miss = async (name: string, f: () => Promise<unknown>) => {
    const t = Date.now()
    await f()
    ms[name] = Date.now() - t
    merke('zeiten-250-cpu4', ms)
  }
  const inputs = page.locator('main ul li input[inputmode="decimal"]')
  await miss('Trainerübersicht laden', async () => { await page.goto('/trainer'); await page.getByTestId('roster-search').waitFor({ timeout: 60_000 }) })
  await miss('Trainerübersicht Suche', async () => { await page.getByTestId('roster-search').fill('Person 200'); await page.getByTestId('roster-count').waitFor() })
  await miss('Gruppentest laden', async () => { await page.goto('/trainer/gruppentest?test=grip_strength&tag=2026-05-02'); await inputs.nth(249).waitFor({ state: 'attached', timeout: 60_000 }) })
  await miss('Gruppentest 5 Zeichen tippen', async () => { await inputs.nth(100).pressSequentially('45,55'); await expect(inputs.nth(100)).toHaveValue('45,55') })
  await miss('Gruppentest speichern (1 Wert)', async () => { await page.getByRole('button', { name: /speichern/i }).first().click(); await page.getByRole('button', { name: /Nächste Station/ }).waitFor() })
  await miss('Kiosk laden', async () => { await page.goto('/trainer/kiosk?test=grip_strength&testtag=tag-1'); await page.getByTestId('kiosk-next-open').waitFor({ timeout: 60_000 }) })
  await miss('Kiosk Person öffnen', async () => { await page.getByTestId('kiosk-next-open').click(); await page.getByTestId('kiosk-input-1').waitFor() })
  await miss('Kiosk speichern', async () => { await page.getByTestId('kiosk-input-1').fill('40'); await page.getByTestId('kiosk-save').click(); await page.getByTestId('kiosk-flash').waitFor() })
  await miss('Testtag öffnen', async () => { await page.goto('/trainer/testtag/tag-1'); await page.getByTestId('testday-present').waitFor({ timeout: 60_000 }) })
  await miss('Testtagbericht laden', async () => { await page.goto('/trainer/gruppenbericht?testtag=tag-1'); await page.getByTestId('report-station-grip_strength').waitFor({ timeout: 60_000 }) })
  await miss('Heatmap laden', async () => { await page.goto('/trainer/heatmap'); await page.locator('main table tbody tr').first().waitFor({ timeout: 60_000 }) })
  await miss('Athletenwahl öffnen', async () => { await page.locator('header [aria-haspopup="listbox"]').click(); await page.getByRole('listbox').waitFor({ timeout: 60_000 }) })
  // Grosszügige Obergrenzen; die Zahlen selbst stehen in der Befunddatei.
  for (const [name, t] of Object.entries(ms)) expect(t, name).toBeLessThan(10_000)
})

const SPRACHEN = ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']

test('8 Sprachen, 320 px, hell und dunkel: 250 Personen ohne waagrechtes Rollen', async ({ page }) => {
  test.setTimeout(500_000)
  const basis = bestand(250)
  basis.testDays = [testTag(team(basis).map((a) => a.id)) as unknown as StoredTestDay]
  await openStore(page, basis)
  await page.setViewportSize({ width: 320, height: 700 })
  const befund: Record<string, number> = {}
  const fehler: string[] = []
  page.on('pageerror', (e) => fehler.push(String(e)))
  const roh: Record<string, string[]> = {}
  for (const [i, sprache] of SPRACHEN.entries()) {
    const thema = i % 2 ? 'dark' : 'light'
    await page.evaluate(([s, t]) => { localStorage.setItem('kydon.locale', s); localStorage.setItem('kydon.theme', t) }, [sprache, thema])
    for (const pfad of ['/trainer', '/trainer/gruppentest?test=grip_strength', '/trainer/kiosk?test=grip_strength', '/trainer/testtag/tag-1', '/trainer/gruppenbericht?testtag=tag-1', '/trainer/gruppenbericht']) {
      await geh(page, pfad)
      befund[`${sprache} ${pfad}`] = await quer(page)
      const schluessel = (await page.locator('main').innerText()).match(/\b(coach|coachDash|testDay|group|kiosk|compare)\.[a-z][A-Za-z.]+/g)
      if (schluessel) roh[`${sprache} ${pfad}`] = schluessel
    }
    await geh(page, '/trainer/gruppentest?test=grip_strength')
    await page.screenshot({ path: `${BILDER}/320-${sprache}-${thema}.png` })
  }
  for (const thema of ['light', 'dark']) {
    await page.evaluate((t) => { localStorage.setItem('kydon.locale', 'de'); localStorage.setItem('kydon.theme', t) }, thema)
    await geh(page, '/trainer/kiosk?test=grip_strength')
    await page.screenshot({ path: `${BILDER}/320-de-${thema}-kiosk.png` })
  }
  merke('sprachen-320', { quer: Object.entries(befund).filter(([, v]) => v > 1), roh, fehler })
  expect(Object.entries(befund).filter(([, v]) => v > 1)).toEqual([])
  expect(roh).toEqual({})
  expect(fehler).toEqual([])
})

test('Ohne Netz: Gruppentest und Kiosk speichern bei 250 Personen', async ({ page, context }) => {
  test.setTimeout(200_000)
  await openStore(page, bestand(250))
  await geh(page, '/trainer')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.waitForTimeout(4000)
  await netz(context, false)
  await geh(page, '/trainer/gruppentest?test=grip_strength')
  const inputs = page.locator('main ul li input[inputmode="decimal"]')
  await inputs.nth(249).fill('47')
  await page.getByRole('button', { name: /speichern/i }).first().click()
  await page.getByRole('button', { name: /Nächste Station/ }).waitFor()
  await geh(page, '/trainer/kiosk?test=grip_strength&tag=2026-05-02')
  await page.getByTestId('kiosk-next-open').click()
  await page.getByTestId('kiosk-input-1').fill('48')
  await page.getByTestId('kiosk-save').click()
  await page.getByTestId('kiosk-flash').waitFor()
  await page.reload()
  await page.locator('h1').first().waitFor()
  const werte = (await lies(page)).athletes.flatMap((a) => a.results.map((r) => r.values.gripKg))
  expect(werte).toContain(47)
  expect(werte).toContain(48)
})

test.beforeAll(() => mkdirSync(BILDER, { recursive: true }))

test('Kiosk bei 320 px mit langen Namen: kein waagrechtes Rollen', async ({ page }) => {
  await openStore(page, bestand(14, { namen: (i) => `Maximiliane Alexandra Mustermann-Beispiel ${i}` }))
  await page.setViewportSize({ width: 320, height: 700 })
  await geh(page, '/trainer/kiosk?test=grip_strength')
  await expect(page.getByTestId('kiosk-list').getByRole('button')).toHaveCount(14)
  expect(await quer(page)).toBeLessThanOrEqual(1)
})

test('A13-3: 12 gleiche lange Namen bei 320 px – die Kennung ist überall ganz zu lesen', async ({ page }) => {
  const name = 'Maximiliane Alexandra Mustermann-Beispielhausen'
  const store = bestand(12, { namen: () => name })
  const ids = store.athletes.filter((a) => !a.isSelf && !a.archived).map((a) => a.id)
  await openStore(page, bestand(12, { namen: () => name, testDays: [testTag(ids)] }))
  await page.setViewportSize({ width: 320, height: 700 })
  for (const pfad of ['/trainer/kiosk?test=grip_strength', '/trainer/testtag/tag-1', '/trainer/gruppentest?test=grip_strength']) {
    await geh(page, pfad)
    // Jedes Vorkommen einer Kennung: weder abgeschnitten noch rechts aus dem Bild.
    const messen = () => page.locator('main span, main p').evaluateAll((els) => {
      // Nur Dargestelltes: Texte für den Ausdruck haben auf dem Bildschirm keine Fläche.
      const da = els.filter((e) => e.children.length === 0 && /#[0-9A-Z]{4}/.test(e.textContent ?? '') && e.getClientRects().length > 0)
      const schlecht = da.filter((e) => {
        // Bei Inline-Elementen ist clientWidth immer 0; dort zählt, ob ein Elternteil abschneidet.
        if (getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1) return true
        const r = e.getBoundingClientRect()
        if (r.right > innerWidth) return true
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = p.getBoundingClientRect()
          if (/hidden|clip/.test(getComputedStyle(p).overflowX) && (r.right > o.right + 1 || r.left < o.left - 1)) return true
        }
        return false
      })
      return { sichtbar: da.length, schlecht: schlecht.length }
    })
    const m = await messen()
    expect(m.sichtbar, pfad).toBeGreaterThanOrEqual(12)
    expect(m.schlecht, pfad).toBe(0)
    expect(await quer(page), pfad).toBeLessThanOrEqual(1)
    if (!pfad.includes('kiosk')) continue
    // Gegenprobe: schneidet die Zeile ab wie vor der Behebung, meldet die Messung alle zwölf.
    await page.addStyleTag({ content: '[data-testid="kiosk-list"] button span { white-space: nowrap; overflow: hidden }' })
    expect((await messen()).schlecht, 'Gegenprobe').toBeGreaterThanOrEqual(12)
  }
})
