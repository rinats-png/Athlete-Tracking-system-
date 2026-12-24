/**
 * Aufnahmen der acht Referenzansichten (Spalten C und D) samt Belastungsfällen.
 * Aufruf über `lauf.sh` (siehe README.md).
 *
 * Alle Stände bekommen denselben Bestand aus DIESEM Arbeitsbaum (erfundene
 * Daten), dieselbe Uhr, Sprache und das helle Thema — nur der Bau unterscheidet
 * sich. Die acht Ansichten sind ein Beleglauf; die Layoutbefunde stehen in
 * `<name>.json`. Die Belastungsfälle prüfen die bestätigten Bedienungsfehler
 * und werden rot, solange einer davon besteht.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { buildDemoData } from '../../../src/data/demoSeed'
import type { StoredData } from '../../../src/lib/store/localStore'
import { resetState } from '../../../tests/helpers'
import { abgeschnitteneTexte, querscrollen, schriftgroesse, verdeckteZiele, zerbrocheneWoerter, zuKleineZiele } from '../../../tests/layoutPruefung'
import { trainerDemo } from '../../../tests/trainerDemo'

const OUT = process.env.SHOT ?? ''
/** «Guten Abend» am Mittwoch, 23. Dezember — wie im Entwurf. */
const JETZT = new Date('2026-12-23T19:00:00+01:00')

type Ansicht = {
  name: string
  trainer?: boolean
  groesse?: { width: number; height: number }
  schrift?: number
  uhr?: boolean
  pfad: (d: StoredData) => string
  /** Schritte nach dem Laden bis zum abgebildeten Zustand. */
  zustand?: (page: Page) => Promise<void>
  /** Bestätigte Bedienungsfehler: jede Liste muss leer sein. */
  sperren?: (page: Page) => Promise<Record<string, string[]>>
}

const griffErgebnis = (d: StoredData) =>
  `/ergebnis/${d.athletes[0].results.filter((r) => r.testSlug === 'grip_strength').sort((a, b) => b.performedAt.localeCompare(a.performedAt))[0].id}`

async function satz(page: Page) {
  await page.getByTestId('free-search').fill('Kniebeuge')
  await page.locator('[data-testid^="free-add-EX_"]').first().click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('set-logger').waitFor()
  await page.getByTestId('setlog-0-0-reps').fill('8')
  await page.getByTestId('setlog-0-0-weightKg').fill('80')
  await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0) })
}

const ANSICHTEN: Ansicht[] = [
  { name: '001', pfad: () => '/' },
  { name: '002', pfad: () => '/diagnostik' },
  { name: '007', pfad: griffErgebnis },
  { name: '013', pfad: () => '/tests/cooper_12min/details' },
  { name: '056', pfad: () => '/performance' },
  { name: '098', trainer: true, pfad: () => '/' },
  {
    name: '102',
    uhr: true,
    pfad: () => '/plan/uhr',
    zustand: async (page) => {
      await page.clock.pauseAt(new Date(JETZT.getTime() + 60_000))
      await page.getByTestId('clock-start').click()
      const lauf = page.locator('[data-testid=clock-run][data-phase=work]')
      for (let i = 0; i < 60 && !(await lauf.count()); i++) await page.clock.runFor(500)
      await lauf.waitFor()
      for (let i = 0; i < 40 && !(await lauf.innerText()).includes('2:57'); i++) await page.clock.runFor(250)
    },
  },
  { name: '104', pfad: () => '/plan/frei/neu', zustand: satz },
  {
    name: '098-130',
    trainer: true,
    schrift: 130,
    pfad: () => '/',
    sperren: async (page) => ({ 'Name im Profilwechsel mitten im Wort umbrochen': await zerbrocheneWoerter(page, { wurzel: 'header' }) }),
  },
  {
    name: '104-130',
    schrift: 130,
    pfad: () => '/plan/frei/neu',
    zustand: satz,
    sperren: async (page) => ({
      'Feld Wiederholungen oder Plus/Minus verdeckt': (await verdeckteZiele(page, { lage: 'sicht', ohneDecker: ['nav'] })).filter((b) => /setlog-focus-/.test(b.split(' verdeckt')[0])),
    }),
  },
  {
    name: '104-320',
    groesse: { width: 320, height: 640 },
    pfad: () => '/plan/frei/neu',
    zustand: satz,
    sperren: async (page) => ({
      'Stangenauswahl verdeckt': (await verdeckteZiele(page, { lage: 'sicht', ohneDecker: ['nav'] })).filter((b) => /setlog-bar/.test(b.split(' verdeckt')[0])),
    }),
  },
]

/** Derselbe Bestand für jeden Stand. */
function bestand(trainer: boolean): StoredData {
  const echt = Date.now
  Date.now = () => JETZT.getTime() // trainerDemo rechnet seine Messtage relativ zu «heute»
  try {
    const store = trainer ? trainerDemo() : buildDemoData()
    store.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
    store.athletes[0].profile.competition = { name: 'Landesmeisterschaft', on: '2027-03-03' }
    if (trainer) {
      store.testDays = [{
        id: 'vergleich-testtag', title: 'Judoteam', plannedOn: '2026-12-23', batterySlug: null,
        testSlugs: ['grip_strength', 'countermovement_jump'], athleteIds: store.athletes.map((a) => a.id),
        absentIds: [], skipped: [], stationMinutes: 20, startTime: null, breakMinutes: 0,
        conditions: { surface: '', temperatureC: null, equipment: '' },
        createdAt: '2026-12-01T09:00:00.000Z', completedAt: null,
      }]
    }
    return store
  } finally {
    Date.now = echt
  }
}

test.use({
  deviceScaleFactor: 2,
  hasTouch: true,
  locale: 'de-DE',
  timezoneId: 'Europe/Berlin',
  colorScheme: 'light',
  contextOptions: { reducedMotion: 'reduce' },
  serviceWorkers: 'block',
})

const nur = process.env.NUR?.split(',')

for (const a of ANSICHTEN) {
  if (nur && !nur.includes(a.name)) continue
  test(a.name, async ({ page }) => {
    test.skip(!OUT, 'SHOT (Ausgabeordner) fehlt')
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize(a.groesse ?? { width: 390, height: 844 })
    // Nie einen Dienst ausserhalb des Rechners ansprechen.
    await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort())
    const fehler: string[] = []
    page.on('pageerror', (e) => fehler.push(e.message.slice(0, 200)))
    // Der Timer braucht eine steuerbare Uhr, alle anderen nur ein festes Datum.
    if (a.uhr) await page.clock.install({ time: JETZT })
    else await page.clock.setFixedTime(JETZT)
    await resetState(page)
    const store = bestand(!!a.trainer)
    await page.evaluate((s) => {
      localStorage.setItem('kydon.data.v1', s)
      localStorage.setItem('kydon.mode', 'own')
      localStorage.setItem('kydon.theme', 'light')
      localStorage.setItem('kydon.workout.startCard', 'on')
    }, JSON.stringify(store))
    await page.goto(a.pfad(store), { waitUntil: 'domcontentloaded' })
    await page.locator('h1').first().waitFor({ timeout: 10_000 }).catch(() => {})
    await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {})
    const info: Record<string, unknown> = { name: a.name, fehler }
    try {
      await a.zustand?.(page)
    } catch (e) {
      // Trotzdem aufnehmen: die Tafel zeigt den erreichten Zustand mit Hinweis.
      info.zustandNichtErreicht = String((e as Error).message).split('\n')[0]
    }
    if (a.schrift) await schriftgroesse(page, a.schrift)
    await page.evaluate(() => document.fonts.ready)
    if (!a.uhr) {
      await page.waitForFunction(() => [...document.images].every((b) => b.complete || b.getBoundingClientRect().top > innerHeight), null, { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(600)
    }
    await page.screenshot({ path: `${OUT}/${a.name}.png`, animations: 'disabled' })
    info.pfad = new URL(page.url()).pathname
    info.querscrollen = await querscrollen(page)
    info.abgeschnitten = await abgeschnitteneTexte(page)
    info.verdecktImErstenBild = await verdeckteZiele(page, { lage: 'sicht', ohneDecker: ['nav'] })
    info.zuKleineZiele = await zuKleineZiele(page)
    const sperren = a.sperren && !info.zustandNichtErreicht ? await a.sperren(page) : {}
    info.sperren = Object.entries(sperren).filter(([, b]) => b.length).map(([k, b]) => `${k}: ${b.join('; ')}`)
    info.nichtErreichbar = await verdeckteZiele(page, { lage: 'erreichbar' })
    writeFileSync(`${OUT}/${a.name}.json`, JSON.stringify(info, null, 1))
    expect(info.zustandNichtErreicht, 'Zustand erreicht').toBeUndefined()
    for (const [regel, befunde] of Object.entries(sperren)) expect.soft(befunde, regel).toEqual([])
  })
}
