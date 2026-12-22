import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openColdStart, openDemo, openFirstRun } from './helpers'

/**
 * AP-16: axe auf allen erreichbaren Seiten, Athlet und Trainer, hell und
 * dunkel, 390 und 320 px, normale und doppelte Schrift.
 *
 * Ernste und kritische Befunde sind ein Fehler; mittlere und geringe werden
 * nur gesammelt (docs/sprint/A11Y.md). Mit `A11Y_OUT=<Ordner>` schreibt jeder
 * Fall seine vollständigen Befunde als JSON dorthin.
 */

const STATISCH = [
  '/', '/uebersicht', '/diagnostik', '/diagnostik/termine', '/diagnostik/neu', '/diagnostik/bereich/strength',
  '/sport/judo', '/tests', '/tests/pull_up_max_reps', '/tests/pull_up_max_reps/details',
  '/verlauf', '/verlauf/test/pull_up_max_reps', '/verlauf/werte', '/verlauf/kalender', '/verlauf/erinnerungen',
  '/analyse', '/analyse/laeufe', '/analyse/jahr', '/community', '/fragen', '/brief', '/performance', '/woche', '/checkin',
  '/plan', '/plan/waehlen', '/plan/vorlagen', '/plan/kalender', '/plan/eigen', '/plan/pruefung', '/plan/zuweisen',
  '/plan/entwicklung', '/plan/uebungen', '/plan/programme', '/plan/neu', '/plan/block', '/plan/heute', '/plan/start',
  '/plan/frei', '/plan/frei/katalog', '/plan/frei/neu', '/plan/uhr', '/plan/lauf', '/plan/kamera',
  '/plan/kamera/kalibrierung', '/plan/hantelweg', '/plan/sprung', '/plan/fertig',
  '/suche?q=kraft', '/mehr', '/trainer', '/trainer/team', '/trainer/gruppentest', '/trainer/kiosk', '/trainer/testtag',
  '/trainer/vergleich', '/trainer/wochenbericht', '/trainer/gruppenbericht', '/trainer/heatmap', '/trainer/nachweis',
  '/bericht', '/einseiter', '/hrv-messung', '/beobachtung', '/tagebuch', '/training', '/training/laufanalyse',
  '/cockpit', '/ernaehrung', '/fuel', '/gesundheit', '/peakweek', '/sportmodul', '/freigaben', '/sportanalyse',
  '/belastung', '/hinweise', '/profil', '/profil/pruefmodus', '/profil/import', '/team/beitreten', '/preise',
  '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung',
]

/** Seiten mit Kennung: je Muster der erste Verweis, den eine Liste anbietet. */
const MUSTER: [string, RegExp][] = [
  ['/plan/vorlagen', /^\/plan\/vorlagen\/[^/?]+$/],
  ['/plan/programme', /^\/plan\/programme\/[^/?]+$/],
  ['/plan/uebungen', /^\/plan\/uebungen\/[^/?]+$/],
  ['/diagnostik', /^\/batterie\/[^/?]+$/],
]

const breite = { 390: 844, 320: 693 } as const

async function alsTrainer(page: Page) {
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const base = store.athletes[0]
    for (const [i, name] of ['Liam', 'Maximiliane Oberndorfer-Schwarzenberg', 'Ethan'].entries()) {
      const twin = JSON.parse(JSON.stringify(base))
      twin.id = `a-${i}`
      twin.name = name
      if (i === 2) twin.results = []
      store.athletes.push(twin)
    }
    store.role = 'coach'
    store.testDays = [{ id: 'td-1', title: 'Testtag', plannedOn: '2027-01-15', batterySlug: null, testSlugs: ['sprint_30m', 'run_5k'], athleteIds: store.athletes.map((a: { id: string }) => a.id), stationMinutes: 20 }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
}

async function ruhig(page: Page) {
  await page.locator('h1').first().waitFor({ state: 'attached', timeout: 8000 }).catch(() => {})
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(250)
  await page
    .waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), null, { timeout: 3000 })
    .catch(() => {})
}

type Befund = { seite: string; id: string; impact: string; ziel: string; text: string }

async function pruefe(page: Page, seite: string, out: Befund[]) {
  const r = await new AxeBuilder({ page }).analyze()
  for (const v of r.violations) {
    for (const n of v.nodes) out.push({ seite, id: v.id, impact: v.impact ?? 'minor', ziel: n.target.join(' '), text: `${n.failureSummary ?? ''} ${n.html.slice(0, 200)}` })
  }
  // Umfluss kennt axe nicht: seitliches Überlaufen der ganzen Seite zählt als mittlerer Befund.
  const ueber = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (ueber > 1) out.push({ seite, id: 'seitenueberlauf', impact: 'moderate', ziel: 'html', text: `${ueber} px` })
}

function abschluss(name: string, befunde: Befund[]) {
  const dir = process.env.A11Y_OUT
  if (dir) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}/${name}.json`, JSON.stringify(befunde, null, 1))
  }
  const schwer = befunde.filter((b) => b.impact === 'serious' || b.impact === 'critical')
  expect(schwer.map((b) => `${b.seite} ${b.id}: ${b.ziel}`)).toEqual([])
}

async function einstellen(page: Page, theme: string, w: keyof typeof breite, schrift: number) {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme as 'light' | 'dark' })
  await page.setViewportSize({ width: w, height: breite[w] })
  await page.addInitScript(
    ({ theme, schrift }) => {
      localStorage.setItem('kydon.theme', theme)
      if (schrift !== 100) document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = `${schrift}%`))
    },
    { theme, schrift },
  )
}

test.describe('axe auf allen Seiten', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'die Breiten setzt der Fall selbst'))

  for (const rolle of ['athlet', 'trainer'] as const)
    for (const theme of ['light', 'dark'])
      for (const w of [390, 320] as const)
        for (const schrift of [100, 200]) {
          const name = `${rolle}-${theme}-${w}-${schrift}`
          test(name, async ({ page }) => {
            test.setTimeout(900_000)
            await einstellen(page, theme, w, schrift)
            await openDemo(page)
            await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
            if (rolle === 'trainer') await alsTrainer(page)
            const befunde: Befund[] = []
            const ids = await page.evaluate(() => {
              const a = JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0]
              return { r: a.results[0]?.id, d: a.assessments[0]?.id }
            })
            const seiten = [...STATISCH]
            if (ids.r) seiten.push(`/ergebnis/${ids.r}`)
            if (ids.d) seiten.push(`/diagnostik/${ids.d}`, `/diagnostik/${ids.d}/abschluss`, `/bericht/${ids.d}`)
            if (rolle === 'trainer') seiten.push('/trainer/testtag/td-1')
            for (let i = 0; i < seiten.length; i++) {
              const seite = seiten[i]
              await page.goto(seite, { waitUntil: 'domcontentloaded' })
              await ruhig(page)
              await pruefe(page, seite, befunde)
              for (const [liste, muster] of MUSTER) {
                if (liste !== seite) continue
                const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!))
                const treffer = hrefs.find((h) => muster.test(h) && !STATISCH.includes(h))
                if (treffer) seiten.push(treffer, ...(liste === '/plan/vorlagen' ? [`${treffer}/anpassen`] : []))
              }
            }
            abschluss(name, befunde)
          })
        }

  for (const theme of ['light', 'dark'])
    for (const w of [390, 320] as const)
      for (const schrift of [100, 200]) {
        const name = `tor-${theme}-${w}-${schrift}`
        test(name, async ({ page }) => {
          await einstellen(page, theme, w, schrift)
          const befunde: Befund[] = []
          await openColdStart(page)
          await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
          await page.reload({ waitUntil: 'domcontentloaded' })
          await ruhig(page)
          await pruefe(page, 'anmeldung', befunde)
          await openFirstRun(page)
          await ruhig(page)
          await pruefe(page, 'einstieg', befunde)
          abschluss(name, befunde)
        })
      }
})
