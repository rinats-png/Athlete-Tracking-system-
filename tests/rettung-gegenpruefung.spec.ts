import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import de from '../src/i18n/de.extra.json' with { type: 'json' }
import { exportAthlete, importAthlete } from '../src/lib/store/handover'
import type { StoredData } from '../src/lib/store/localStore'
import { readAthlete } from '../src/lib/store/readAthlete'
import { openDemo, openGuest } from './helpers'
import { changeElsewhere, device, FakeServer, filledStore, syncRun } from './syncServer'
import { messung, openStore, trainerDemo } from './trainerDemo'

/**
 * Mängel aus der Gegenprüfung der Rettung: Fremdes landet nie bei der eigenen
 * Person, jeder Einleseweg meldet, was er leert, der Rohwert übersteht volle
 * Quarantäne und gescheitertes Speichern, und unlesbarer Text geht an keiner
 * Maske still verloren. Grundfälle: `testtag-rettung`, `nebenwerte`.
 */

type Lose = Record<string, any>
const Q = 'kydon.quarantine.v1'
const klon = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const wert = (id: string, temperatureC: unknown = 215): Lose => {
  const r = klon(messung('grip_strength', { gripKg: 43 }, 5, id)) as Lose
  return { ...r, context: { ...r.context, temperatureC } }
}
const abgewiesen = (owner: string, raw: Lose, extra: Lose = {}): Lose => ({
  kind: 'results', id: `${owner}/${raw.id}`, raw, reason: 'context.temperatureC: Too big: expected number to be <=55', savedAt: '2099-01-01T00:00:00.000Z', schemaVersion: 52, ...extra,
})
/** Bestand mit eigener «athlete-1» und auf Wunsch weiteren Personen. */
const bestand = (weitere: number, change: (own: Lose) => void = () => {}): StoredData => {
  const s = klon(trainerDemo())
  const own = { ...klon(s.athletes[s.athletes.length - 1]), id: 'athlete-1', name: 'Eigene Person', results: [], audit: [] } as Lose
  change(own)
  return { ...s, testDays: [], deletions: [], activeAthleteId: 'athlete-1', athletes: [own, ...s.athletes.filter((a) => a.id !== 'athlete-1').slice(0, weitere)] } as unknown as StoredData
}
const lies = (page: Page): Promise<StoredData> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const liesQ = (page: Page): Promise<Lose[]> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), Q)
const eigene = async (page: Page) => (await lies(page)).athletes.find((a) => a.id === 'athlete-1')!.results.map((r) => r.id)
const neuLaden = async (page: Page) => {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
}
const mitQ = async (page: Page, s: StoredData, held: Lose[]) => {
  await openStore(page, s)
  await page.locator('h1').first().waitFor()
  await page.evaluate(([k, h]) => localStorage.setItem(k as string, JSON.stringify(h)), [Q, held] as const)
  await neuLaden(page)
}
const meldung = (page: Page) => page.getByTestId('repaired-notice')

test.describe('Zuordnung', () => {
  test('Abgewiesenes aus einer fremden Athletendatei geht nicht an die eigene «athlete-1»', async ({ page }) => {
    await mitQ(page, bestand(1), [abgewiesen('athlete-1', wert('fremd'))])
    expect(await eigene(page)).toEqual([])
    await expect(meldung(page)).toHaveCount(0)
    const q = await liesQ(page)
    expect(q[0].settledAt, 'liegt weiter da, nicht als erledigt abgehakt').toBeUndefined()
    expect(q[0].raw.context.temperatureC).toBe(215)
  })

  test('auch wenn die übernommene Person schon wieder gelöscht ist', async ({ page }) => {
    const s = bestand(0) as unknown as Lose
    s.deletions = [{ area: 'person', id: 'weg', at: '2026-10-12T00:00:00.000Z', n: 1, gone: true }]
    await mitQ(page, s as unknown as StoredData, [abgewiesen('athlete-1', wert('fremd'))])
    expect(await eigene(page)).toEqual([])
  })

  test('«Alles löschen» nimmt auch Abgewiesenes mit: die neue «athlete-1» bekommt nichts davon', async ({ page }) => {
    await openStore(page, bestand(0))
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.locator('h1').first().waitFor()
    await page.evaluate(([k, h]) => localStorage.setItem(k as string, JSON.stringify(h)), [Q, [abgewiesen('athlete-1', wert('alt'))]] as const)
    await page.getByRole('button', { name: de.profile.reset, exact: true }).click()
    await page.getByRole('button', { name: de.profile.resetYes, exact: true }).click()
    await expect.poll(() => liesQ(page)).toEqual([])
    // Die nächste Person beginnt neu, wieder als «athlete-1».
    await page.evaluate((neu) => localStorage.setItem('kydon.data.v1', JSON.stringify(neu)), bestand(0))
    await neuLaden(page)
    expect(await eigene(page)).toEqual([])
  })

  test('sicher Eigenes kommt zurück: einzige Person, oder im Änderungsnachweis', async ({ page }) => {
    await mitQ(page, bestand(0), [abgewiesen('athlete-1', wert('eigen'))])
    expect(await eigene(page)).toEqual(['eigen'])
    const audit = [{ id: 'n1', at: '2026-10-10T10:00:00.000Z', action: 'created', entity: 'result', entityId: 'eigen', label: 'Griffkraft' }]
    await mitQ(page, bestand(1, (a) => { a.audit = audit }), [abgewiesen('athlete-1', wert('eigen')), abgewiesen('athlete-1', wert('fremd'))])
    expect(await eigene(page)).toEqual(['eigen'])
  })

  test('Übergabe: Abgewiesenes und Geleertes stehen unter der neuen Kennung', () => {
    const datei = JSON.parse(exportAthlete(bestand(0), 'athlete-1')!) as Lose
    datei.athlete.results = [wert('leer'), { ...wert('kaputt', 20), performedAt: 5 }]
    const out = importAthlete(JSON.stringify(datei), bestand(0))
    expect(out.athleteId).not.toBe('athlete-1')
    expect(out.repaired.map((e) => e.id)).toEqual([`${out.athleteId}/leer`])
    expect(out.quarantine.map((e) => e.id)).toEqual([`${out.athleteId}/kaputt`])
  })
})

test.describe('Einlesewege melden, was sie leeren', () => {
  test('Import im Profil: gleich, nach dem Neuladen, Rohwert bleibt', async ({ page }) => {
    await openStore(page, bestand(0))
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).first().click()])
    const datei = JSON.parse(readFileSync((await dl.path())!, 'utf8')) as Lose
    datei.data.athletes[0].results = [wert('aus-datei')]
    await page.getByLabel('Importieren').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(datei)) })
    await page.getByTestId('restore-apply').click()
    await expect(meldung(page).first()).toContainText('215 °C')
    expect(await eigene(page)).toEqual(['aus-datei'])
    await expect.poll(async () => (await liesQ(page)).map((e) => e.raw.context.temperatureC)).toEqual([215])
    await neuLaden(page)
    await expect(meldung(page).first()).toContainText('215 °C')
    await meldung(page).first().getByRole('button', { name: 'Verstanden' }).click()
    await neuLaden(page)
    await expect(meldung(page)).toHaveCount(0)
  })

  test('Athletendatei beim Trainer', async ({ page }) => {
    await openStore(page, bestand(1))
    const datei = JSON.parse(exportAthlete(bestand(0), 'athlete-1')!) as Lose
    datei.athlete.results = [wert('aus-datei')]
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.locator('label', { hasText: 'Athlet' }).locator('input[type="file"]').last().setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(datei)) })
    await expect(meldung(page).first()).toContainText('215 °C')
    expect(await eigene(page), 'nicht bei der eigenen Person').toEqual([])
    await neuLaden(page)
    await expect(meldung(page).first()).toContainText('215 °C')
  })

  test('Serverdokument: gelesen, Rohwert gemeldet', () => {
    const a = klon(bestand(0).athletes[0]) as Lose
    a.results = [wert('server')]
    const read = readAthlete(a, 52)
    expect(read.athlete!.results.map((r) => r.id)).toEqual(['server'])
    expect(read.repaired.map((e) => [e.id, (e.raw as Lose).context.temperatureC])).toEqual([['athlete-1/server', 215]])
  })

  test('Abgleich: vom anderen Gerät mit 215 °C, hier ohne die Angabe, mit Meldung beim nächsten Start', async ({ browser }) => {
    test.setTimeout(150_000)
    const server = new FakeServer()
    const { page } = await device(browser, server, filledStore())
    await syncRun(page)
    changeElsewhere(server, (a) => ({ results: [...a.results, wert('drueben') as never] }))
    await syncRun(page)
    await expect.poll(() => eigene(page)).toContain('drueben')
    await expect.poll(async () => (await liesQ(page)).map((e) => [e.id, e.raw.context.temperatureC])).toEqual([['athlete-1/drueben', 215]])
    await neuLaden(page)
    await expect(meldung(page)).toContainText('215 °C')
  })
})

test('volle Quarantäne: der alte Wert der frischen Ausbesserung bleibt lesbar', async ({ page }) => {
  await openStore(page, bestand(0))
  await page.locator('h1').first().waitFor()
  await page.evaluate(([k, r]) => {
    const alt = { kind: 'plan', id: 'x/alt', reason: 'name: Required', raw: '', savedAt: '2026-01-01T00:00:00.000Z', schemaVersion: 40 }
    const leer = JSON.stringify([alt]).length
    localStorage.setItem(k as string, JSON.stringify([{ ...alt, raw: 'x'.repeat(1_500_000 - leer) }]))
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].results = [r]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, [Q, wert('frisch')] as const)
  await neuLaden(page)
  const q = await liesQ(page)
  expect(q).toHaveLength(2)
  expect(q[0].raw.length, 'der alte Eintrag ist ganz geblieben').toBeGreaterThan(1_400_000)
  expect(q[1].raw).toEqual({ id: 'frisch', context: { temperatureC: 215 } })
  await neuLaden(page)
  await expect(meldung(page)).toContainText('215 °C')
})

test('Speichern scheitert beim Laden einmal: die Meldung kommt beim nächsten Start wieder', async ({ page }) => {
  await openStore(page, bestand(0))
  await page.locator('h1').first().waitFor()
  await page.evaluate(([k, h]) => localStorage.setItem(k as string, JSON.stringify(h)), [Q, [abgewiesen('athlete-1', wert('eigen'))]] as const)
  // Nur der erste Schreibversuch des Bestands scheitert.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('gescheitert')) return
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'kydon.data.v1' && !sessionStorage.getItem('gescheitert')) {
        set.call(sessionStorage, 'gescheitert', '1')
        throw new DOMException('voll', 'QuotaExceededError')
      }
      return set.call(this, key, value)
    }
  })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
  expect(await eigene(page), 'der erste Versuch ist gescheitert').toEqual([])
  // Irgendein späteres Speichern bringt den Eintrag in den Bestand.
  await page.getByLabel('Vorname').fill('Ada')
  await expect.poll(() => eigene(page)).toEqual(['eigen'])
  await neuLaden(page)
  expect(await eigene(page)).toEqual(['eigen'])
  await expect(meldung(page)).toContainText('215 °C')
})

test.describe('Unlesbares geht an keiner Maske still verloren', () => {
  /** Freie Einheit «Probe» mit einer Übung starten, zurück aus dem Vollbild zur Liste. */
  const starte = async (page: Page) => {
    await openDemo(page)
    await page.addInitScript(() => localStorage.setItem('kydon.workout.startCard', 'on'))
    await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('free-name').fill('Probe')
    await page.getByTestId('free-search').fill('Kniebeuge')
    await page.locator('[data-testid^="free-add-EX_"]').first().click()
    await page.getByTestId('free-build-start').click()
    await ausVollbild(page)
  }
  const ausVollbild = async (page: Page) => {
    await expect(page.getByTestId('free-player')).toBeVisible()
    const zu = page.getByTestId('setlog-stage-close').first()
    if (await zu.isVisible().catch(() => false)) await zu.click()
  }
  const speichere = async (page: Page) => {
    await page.getByTestId('free-minutes').fill('10')
    await page.getByTestId('free-rpe-5').click()
    await page.getByTestId('free-save').click()
  }
  const zwischenstand = (page: Page) => page.evaluate(() => localStorage.getItem('kydon.workout.active.v1') ?? '')
  const saetze = async (page: Page) => (await lies(page)).athletes[0].workouts.find((w) => w.title === 'Probe')!.exercises.flatMap((e) => e.sets.map((x) => [x.weightKg, x.reps]))

  test('Trainingslog: abgehakter Satz mit «90kg» hält das Speichern auf; berichtigt steht der Haken wieder', async ({ page }) => {
    await starte(page)
    const kg = page.getByTestId('setlog-0-0-weightKg')
    await kg.fill('80')
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await kg.fill('90kg')
    await expect(page.getByTestId('setlog-invalid-0-0')).toBeVisible()
    await speichere(page)
    await expect(kg).toBeFocused()
    await expect(kg).toHaveValue('90kg')
    await expect(page.getByTestId('workout-summary')).toHaveCount(0)
    await kg.fill('90')
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
    await page.getByTestId('free-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    expect(await saetze(page)).toEqual([[90, 5]])
  })

  test('Trainingslog: «90kg» und 1500 stehen nach dem Neuladen noch da und halten das Speichern auf', async ({ page }) => {
    await starte(page)
    const kg = (n: number) => page.getByTestId(`setlog-0-${n}-weightKg`)
    for (const n of [0, 1]) {
      await kg(n).fill('80')
      await page.getByTestId(`setlog-0-${n}-reps`).fill('5')
      await page.getByTestId(`setlog-tick-0-${n}`).click()
    }
    await kg(0).fill('90kg')
    await kg(1).fill('1500')
    // Offener Satz: ohne den Text stünde er nach dem Neuladen leer da und liesse sich ohne Gewicht abhaken.
    await kg(2).fill('70kg')
    await expect.poll(() => zwischenstand(page)).toContain('70kg')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await ausVollbild(page)
    await expect(kg(0)).toHaveValue('90kg')
    await expect(kg(2)).toHaveValue('70kg')
    await page.getByTestId('setlog-tick-0-2').click()
    await expect(page.getByTestId('setlog-tick-0-2')).toHaveAttribute('aria-pressed', 'false')
    await speichere(page)
    await expect(kg(0)).toBeFocused()
    await kg(0).fill('90')
    await page.getByTestId('free-save').click()
    await expect(kg(1)).toBeFocused()
    await kg(1).fill('100')
    await page.getByTestId('free-save').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    expect(await saetze(page)).toEqual([[90, 5], [100, 5]])
  })

  test('Trainingslog: im Vollbild berichtigt zählt der Satz; bis dahin hält er den Übungstausch auf', async ({ page }) => {
    await starte(page)
    const kg = page.getByTestId('setlog-0-0-weightKg')
    const haken = page.getByTestId('setlog-tick-0-0')
    await kg.fill('80')
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await haken.click()
    await kg.fill('90kg')
    await page.getByTestId('setlog-swap-0').click()
    await page.locator('[data-testid^="setlog-option-"]').first().click()
    await expect(kg).toBeFocused()
    await expect(page.getByTestId('setlog-swapped-0')).toHaveCount(0)
    await page.getByTestId('setlog-stage-open').click()
    // Die Bühne ist modal und hat kein Textfeld: sie zeigt den Text wörtlich, Plus führt zurück ans Feld.
    await expect(page.getByTestId('setlog-stage-weightKg')).toContainText('90kg')
    await page.getByTestId('setlog-stage-weightKg').click()
    await page.getByTestId('setlog-stage-plus-weightKg').click()
    const gross = page.getByTestId('setlog-focus-weightKg')
    await expect(gross).toBeFocused()
    await expect(gross).toHaveValue('90kg')
    await gross.fill('90')
    await expect(haken).toHaveAttribute('aria-pressed', 'true')
    // Aus- und wieder einhaken geht mit je einem Tipp.
    await haken.click()
    await expect(haken).toHaveAttribute('aria-pressed', 'false')
    await haken.click()
    await expect(haken).toHaveAttribute('aria-pressed', 'true')
    await speichere(page)
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    expect(await saetze(page)).toEqual([[90, 5]])
  })

  /** Satz 1 mit 80 kg × 5 abhaken, Unlesbares hineinschreiben und in der Fokuskarte berichtigen. */
  const imFokusBerichtigt = async (page: Page) => {
    await starte(page)
    await page.getByTestId('setlog-0-0-weightKg').fill('80')
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
    await page.getByTestId('setlog-focus-weightKg').fill('90')
    // Der Fokus bleibt beim bearbeiteten Satz, obwohl der Haken schon wieder steht.
    await expect(page.getByTestId('setlog-focus-weightKg')).toHaveValue('90')
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
  }

  test('Satzzustand: im Fokus berichtigt, dann Übung getauscht', async ({ page }) => {
    await imFokusBerichtigt(page)
    await page.getByTestId('setlog-swap-0').click()
    await page.locator('[data-testid^="setlog-option-"]').first().click()
    await expect(page.getByTestId('setlog-was-0-0')).toBeVisible()
    await speichere(page)
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    expect(await saetze(page)).toEqual([[90, 5]])
  })

  test('Satzzustand: im Fokus berichtigt, dann Satzform gewählt', async ({ page }) => {
    await imFokusBerichtigt(page)
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-gvt_10x10').click()
    await speichere(page)
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    expect(await saetze(page)).toEqual([[90, 5]])
  })

  test('Satzzustand: im Fokus Wiederholungen leeren und neu tippen', async ({ page }) => {
    await imFokusBerichtigt(page)
    const reps = page.getByTestId('setlog-focus-reps')
    await reps.fill('')
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'false')
    await reps.pressSequentially('12')
    await expect(page.getByTestId('setlog-0-0-reps')).toHaveValue('12')
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
    // «Satz fertig» hakt nicht aus, sondern geht weiter.
    await page.getByTestId('setlog-done-set').click()
    await page.getByTestId('setlog-rest-skip').click()
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
    await speichere(page)
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    expect(await saetze(page)).toEqual([[90, 12]])
  })

  test('Satzzustand: Plus rät bei «90kg» nicht, weder in der Karte noch im Vollbild; der Text übersteht das Neuladen', async ({ page }) => {
    await starte(page)
    await page.getByTestId('setlog-0-0-reps').fill('5')
    const kg = page.getByTestId('setlog-focus-weightKg')
    await kg.fill('90kg')
    await page.getByTestId('setlog-focus-plus-weightKg').click()
    await expect(kg).toHaveValue('90kg')
    await expect(kg).toBeFocused()
    // Das Vollbild zeigt den Text; Plus und «Satz fertig» führen zurück zum Feld.
    for (const knopf of ['setlog-stage-plus-weightKg', 'setlog-stage-done']) {
      await page.getByTestId('setlog-stage-open').click()
      await expect(page.getByTestId('setlog-stage-weightKg')).toContainText('90kg')
      if (knopf !== 'setlog-stage-done') await page.getByTestId('setlog-stage-weightKg').click()
      await page.getByTestId(knopf).click()
      await expect(page.getByTestId('setlog-stage')).toHaveCount(0)
      await expect(kg).toHaveValue('90kg')
    }
    await page.reload({ waitUntil: 'domcontentloaded' })
    await ausVollbild(page)
    await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('90kg')
    await page.getByTestId('setlog-tick-0-0').click()
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'false')
  })

  test('Satzzustand: Wiederholungen geleert, dann Tausch oder Satzform: das Gewicht bleibt, der Satz will erst ergänzt sein', async ({ page }) => {
    await starte(page)
    const reps = page.getByTestId('setlog-0-0-reps')
    await page.getByTestId('setlog-0-0-weightKg').fill('85')
    await reps.fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await reps.fill('')
    await page.getByTestId('setlog-swap-0').click()
    await page.locator('[data-testid^="setlog-option-"]').first().click()
    await expect(reps).toBeFocused()
    await expect(page.getByTestId('setlog-swapped-0')).toHaveCount(0)
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-gvt_10x10').click()
    await expect(reps).toBeFocused()
    await expect(page.getByTestId('setlog-missing-0-0')).toBeVisible()
    await expect(page.getByTestId('setlog-0-0-weightKg')).toHaveValue('85')
  })

  test('Satzzustand: aus 1500 kg macht kein Plus, Minus oder Pfeil still 1000', async ({ page }) => {
    await starte(page)
    await page.getByTestId('setlog-0-0-weightKg').fill('80')
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    const kg = page.getByTestId('setlog-focus-weightKg')
    await page.getByTestId('setlog-0-0-weightKg').fill('1500')
    for (const k of ['plus', 'minus']) {
      await page.getByTestId(`setlog-focus-${k}-weightKg`).click()
      await expect(kg).toBeFocused()
      await expect(kg).toHaveValue('1500')
    }
    await kg.press('ArrowUp')
    await expect(kg).toHaveValue('1500')
    await page.getByTestId('setlog-stage-open').click()
    await page.getByTestId('setlog-stage-weightKg').click()
    await page.getByTestId('setlog-stage-plus-weightKg').click()
    await expect(page.getByTestId('setlog-stage')).toHaveCount(0)
    await expect(kg).toHaveValue('1500')
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'false')
  })

  test('Satzzustand: Satz löschen, im Fokus tippen, Rückgängig: der Fokus bleibt bei einem offenen Satz', async ({ page }) => {
    await starte(page)
    for (const [n, kg] of [[0, '80'], [1, '85']] as const) {
      await page.getByTestId(`setlog-0-${n}-weightKg`).fill(kg)
      await page.getByTestId(`setlog-0-${n}-reps`).fill('5')
      await page.getByTestId(`setlog-tick-0-${n}`).click()
    }
    await page.getByTestId('setlog-menu-0-0').click()
    await page.getByTestId('setlog-delete-0-0').click()
    await page.getByTestId('setlog-focus-weightKg').fill('77')
    await page.getByTestId('setlog-undo-0').getByRole('button').click()
    await expect(page.getByTestId('setlog-0-2-weightKg')).toHaveValue('77')
    await expect(page.getByTestId('setlog-focus-weightKg')).toHaveValue('77')
  })

  test('«Alles löschen»: auch Zielwerte der letzten Einheit und Entwürfe des Gruppentests', async ({ page }) => {
    await openStore(page, bestand(0))
    await page.goto('/profil')
    await page.locator('h1').first().waitFor()
    await page.evaluate(() => {
      localStorage.setItem('kydon.workout.targets.v1', '{"x":{"reps":5}}')
      sessionStorage.setItem('kydon.draft.group.station', '{"athlete-1":12}')
    })
    await page.getByRole('button', { name: de.profile.reset, exact: true }).click()
    await page.getByRole('button', { name: de.profile.resetYes, exact: true }).click()
    await expect.poll(() => page.evaluate(() => [localStorage.getItem('kydon.workout.targets.v1'), sessionStorage.getItem('kydon.draft.group.station')])).toEqual([null, null])
  })

  test('Trainingslog: vergessene Einheit nennt den unlesbaren Satz in der Notiz', async ({ page }) => {
    await starte(page)
    for (const n of [0, 1]) {
      await page.getByTestId(`setlog-0-${n}-weightKg`).fill('80')
      await page.getByTestId(`setlog-0-${n}-reps`).fill('5')
      await page.getByTestId(`setlog-tick-0-${n}`).click()
    }
    await page.getByTestId('setlog-0-0-weightKg').fill('90kg')
    await expect.poll(() => zwischenstand(page)).toContain('90kg')
    // Vier Stunden ohne Aktivität. Beim Verlassen schreibt die Seite noch einmal: darum erst danach ändern.
    // Ganz laden lassen: Firefox bricht ein Neuladen ab, solange die vorige Seite noch lädt.
    await page.goto('/heute')
    await page.locator('h1').first().waitFor()
    await page.evaluate(() => {
      const k = 'kydon.workout.active.v1'
      const w = JSON.parse(localStorage.getItem(k)!)
      const alt = Date.now() - 4 * 3_600_000
      localStorage.setItem(k, JSON.stringify({ ...w, startedAt: alt, lastActiveAt: alt + 600_000 }))
    })
    // Kommen die Texte nicht an, wartet das Sichern: sonst stünden Schlüssel in der Notiz.
    const texte = /\/de\.extra-[^/]*\.js$/
    let gesperrt = 0
    await page.context().route(texte, (r) => (gesperrt++, r.abort()))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => gesperrt).toBeGreaterThan(0)
    await page.waitForTimeout(1_500)
    expect((await lies(page)).athletes[0].workouts.find((w) => w.title === 'Probe')?.note ?? '').toBe('')
    expect(await zwischenstand(page)).toContain('90kg')
    await page.context().unroute(texte)
    await page.waitForLoadState('load')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await lies(page)).athletes[0].workouts.find((w) => w.title === 'Probe')?.note ?? '').toMatch(/keine gültige Zahl: .* 1: 90kg/)
    expect(await saetze(page)).toEqual([[80, 5]])
  })

  for (const text of ['55kg', '-']) {
    test(`Gruppentest: «${text}» bei einer ausgefilterten Person hält das Speichern auf`, async ({ page }) => {
      const s = klon(trainerDemo())
      for (const a of s.athletes) a.results = []
      // Der Personenfilter steht erst ab einer grösseren Gruppe da.
      const vorlage = s.athletes[s.athletes.length - 1]
      s.athletes = Array.from({ length: 30 }, (_, i) => ({ ...klon(vorlage), id: `p-${i}`, name: `Person ${String(i + 1).padStart(2, '0')}` }))
      s.activeAthleteId = 'p-0'
      s.testDays = []
      await openStore(page, s)
      await page.goto('/trainer/gruppentest?test=grip_strength', { waitUntil: 'domcontentloaded' })
      const eins = page.getByRole('spinbutton', { name: /Person 01/ })
      await eins.fill(text)
      await page.getByRole('spinbutton', { name: /Person 02/ }).fill('41')
      await page.getByTestId('roster-filter').locator('input').first().fill('Person 02')
      await expect(page.getByRole('spinbutton', { name: /Person 03/ })).toHaveCount(0)
      await expect(eins, 'die Zeile bleibt stehen').toHaveValue(text)
      await page.getByRole('button', { name: /Werte? speichern/ }).click()
      await expect(eins).toBeFocused()
      expect((await lies(page)).athletes.flatMap((a) => a.results)).toEqual([])
      await eins.fill('55')
      await page.getByRole('button', { name: /Werte? speichern/ }).click()
      await expect.poll(async () => (await lies(page)).athletes.flatMap((a) => a.results.map((r) => r.score)).sort()).toEqual([41, 55])
    })
  }

  test('Einzeltest: Versuch «42x» nennt den Grund, Temperatur 215 hält Einklappen und Speichern auf', async ({ page }) => {
    await openStore(page, bestand(0))
    await page.goto('/tests/countermovement_jump', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Versuch', exact: true }).click()
    const versuch = page.getByRole('spinbutton', { name: /Versuch 1/ })
    await versuch.fill('42x')
    await expect(page.getByRole('alert').filter({ hasText: /Zahl/ })).toBeVisible()
    await versuch.fill('42')
    const bedingungen = page.getByRole('button', { name: /Bedingungen/ })
    await bedingungen.click()
    const grad = page.getByLabel('Temperatur (°C)')
    await grad.fill('215')
    await bedingungen.click()
    await expect(grad).toBeFocused()
    await page.getByRole('button', { name: /speichern/i }).first().click()
    await expect(grad).toBeFocused()
    expect(await eigene(page)).toEqual([])
    await grad.fill('21,5')
    await page.getByRole('button', { name: /speichern/i }).first().click()
    await expect.poll(async () => (await lies(page)).athletes[0].results.map((r) => r.context.temperatureC)).toEqual([21.5])
  })

  test('Trainingslog-Maske: 1500 kg wird gemeldet statt zu 1000', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/start', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-log').click()
    const maske = page.getByTestId('workout-editor')
    await page.getByRole('searchbox').first().fill('Bankdrücken')
    await page.getByRole('option').first().click()
    const kg = maske.getByRole('spinbutton', { name: /Gewicht/ }).first()
    await kg.fill('1500')
    await kg.blur()
    await expect(kg).toHaveValue(/1[.’' ]?500/)
    await expect(maske.getByRole('alert').first()).toContainText('1000')
    await expect(maske.getByRole('button', { name: 'Speichern' })).toBeDisabled()
  })
})
