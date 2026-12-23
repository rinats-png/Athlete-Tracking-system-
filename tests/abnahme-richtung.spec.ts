import { mkdirSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { directionOf } from '../src/data/metricDirection'
import { TEST_CATALOG } from '../src/data/testCatalog'
import * as analytics from '../src/domain/analytics'
import * as performanceScore from '../src/domain/performanceScore'
import { axisCoverage } from '../src/domain/performanceScore'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { changeReport } from '../src/domain/change'
import { radarProfile } from '../src/lib/scoring'
import type { StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { openStore, trainerDemo } from './trainerDemo'
import { netz } from './ohneNetz'

/** Unabhängige Abnahme A04: Richtungsangabe und Netzdiagramm (Auftrag D.2, D.5). Fiktive Daten. */

const SHOTS = '/tmp/claude-0/s/479909395648/scratchpad/bilder/A04'

/* Eigenes fachliches Urteil je Leitwert: alle Zeiten und Zeit-Indizes «kleiner», der Rest «grösser». */
const KLEINER = /^(durationSeconds|slowerSideTimeS|total_time_s|meanSprintTimeS|thresholdPaceS100|css_pace_s_100m|hr_drift_percent|sjft_index|swft_index|dickson_index|rtMedianMs)$/
/* Haltezeiten: länger ist besser, obwohl die Einheit Sekunden sind. */
const HALTEN = /(hang|hold|plank|endurance|ksat|wall_sit)/

test.describe('A04 Fachlogik', () => {
  test('Leitwert jedes Tests: Richtung stimmt mit dem eigenen Urteil', () => {
    expect(TEST_CATALOG.length).toBeGreaterThan(150)
    const falsch = TEST_CATALOG.filter((t) => {
      const key = t.primaryMetric as string
      const soll = KLEINER.test(key) && !HALTEN.test(t.slug) ? 'lower_is_better' : 'higher_is_better'
      return directionOf(t.slug, key) !== soll || t.direction !== soll
    }).map((t) => `${t.slug}:${String(t.primaryMetric)}:${t.direction}`)
    expect(falsch).toEqual([])
  })

  test('Nebenwerte: Abfall, Drift, Asymmetrie, Tempo kleiner; Leistung, Würfe, Geschwindigkeit, Technik grösser', () => {
    const keys = TEST_CATALOG.flatMap((t) => t.derivedMetrics.map((k) => [t.slug, k as string]))
    const klein = keys.filter(([, k]) => /asym|fatigue|decay|drift|decrement|_loss|pace|_index$/i.test(k) && k !== 'reactive_strength_index' && !/rsi|reactive|power_index|strength_index/i.test(k))
    expect(klein.length).toBeGreaterThan(5)
    for (const [slug, key] of klein) expect(directionOf(slug, key), `${slug} ${key}`).toBe('lower_is_better')
    for (const [slug, key] of [['swim_css_test', 'css_speed_m_s'], ['swim_css_test', 'swim_technique_score'], ['special_judo_fitness_test', 'totalThrows'], ['hr_recovery_60s', 'hrDropBpm']]) {
      expect(directionOf(slug, key), key).toBe('higher_is_better')
    }
  })

  test('Schätzfehler der Critical-Speed-Anpassung ist nicht «mehr ist besser»', () => {
    expect(directionOf('critical_speed_run', 'cs_see_m')).not.toBe('higher_is_better')
  })

  const r = (slug: string, score: number, date = '2026-05-01'): StoredResult =>
    ({ id: `${slug}-${date}`, testSlug: slug, performedAt: `${date}T11:00:00.000Z`, values: {}, metrics: slug === 'cooper_12min' ? { vo2max_ml_kg_min: score / 60 } : slug === 'grip_strength' ? { gripKg: score } : { durationSeconds: score }, score, ageYears: null, sex: 'male', bodyWeightKg: null, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] } }) as unknown as StoredResult

  test('«niedriger ist besser»: Vorzeichen der Veränderung folgt der Leistung', () => {
    const all = [r('sprint_30m', 5, '2026-01-01'), r('sprint_30m', 4.5, '2026-02-01')]
    expect(assessPerformance(all, all[1]).observed!.changePercent).toBeCloseTo(10, 6)
    const schlecht = [r('sprint_30m', 5, '2026-01-01'), r('sprint_30m', 5.5, '2026-02-01')]
    expect(assessPerformance(schlecht, schlecht[1]).observed!.changePercent).toBeCloseTo(-10, 6)
    expect(changeReport(all, all[1]).sincePrevious?.changePercent).toBe(10)
    expect(changeReport(schlecht, schlecht[1]).sincePrevious?.changePercent).toBe(-10)
  })

  test('Netz: 0, 1, 2, viele Achsen — belegt zählt richtig, ohne Messung keine Schwäche', () => {
    const asOf = new Date('2026-06-01T12:00:00Z')
    const paar = (slug: string, v: number) => [r(slug, v, '2026-04-01'), r(slug, v, '2026-05-01')]
    // Eine Messung allein ist ihr eigener Massstab und belegt darum keine Achse.
    expect(axisCoverage(radarProfile([r('sprint_30m', 4.5)], 'personal_best', asOf))).toEqual({ rated: 0, measuredUnrated: 1 })
    const faelle = [
      [] as StoredResult[],
      paar('sprint_30m', 4.5),
      [...paar('sprint_30m', 4.5), ...paar('cooper_12min', 2600)],
      [...paar('sprint_30m', 4.5), ...paar('cooper_12min', 2600), ...paar('grip_strength', 45), ...paar('plank_hold', 90), ...paar('t_test_agility', 11)],
    ]
    const belegt = faelle.map((results) => {
      const axes = radarProfile(results, 'personal_best', asOf)
      // Eine Achse ohne Messung trägt keine Zahl, auch keine Null.
      for (const a of axes) if (!a.hasData) expect(a.score, a.axisId).toBeNull()
      const n = axisCoverage(axes).rated
      expect(axes.filter((a) => a.score != null)).toHaveLength(n)
      return n
    })
    expect(belegt[0]).toBe(0)
    expect(belegt[1]).toBe(1)
    expect(belegt[2]).toBe(2)
    expect(belegt[3]).toBeGreaterThanOrEqual(5)
    // Ohne Referenz: im Bevölkerungsvergleich keine Zahl und keine Schwäche.
    const pop = radarProfile(faelle[3], 'population', asOf)
    expect(pop.filter((a) => a.score != null)).toEqual([])
  })

  test('kein Gesamtwert über Achsen in der Fachlogik', () => {
    for (const m of [analytics, performanceScore] as Record<string, unknown>[]) {
      expect(Object.keys(m).filter((k) => /performanceScore|performanceBalance|missingAxes|MIN_AXES_FOR_SCORE/.test(k))).toEqual([])
    }
  })
})

/* --- Oberfläche -------------------------------------------------------- */

const reload = (page: Page) => page.reload({ waitUntil: 'domcontentloaded' })

async function seed(page: Page, series: [string, number[]][]) {
  await openGuest(page)
  await page.evaluate((series) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].results = series.flatMap(([slug, vals]) =>
      vals.map((v, i) => {
        const d = i === vals.length - 1 && vals.length > 1 ? '2026-11-05' : `2026-10-0${i + 1}`
        const key = slug === 'countermovement_jump' ? 'jumpHeightCm' : slug === 'cooper_12min' ? 'distanceM' : 'durationSeconds'
        return { id: `${slug}-${i}`, testSlug: slug, performedAt: `${d}T11:00:00.000Z`, values: { [key]: v }, metrics: slug === 'cooper_12min' ? { [key]: v, vo2max_ml_kg_min: (v - 504.9) / 44.73 } : { [key]: v }, score: v, ageYears: null, sex: null, createdAt: `${d}T11:00:00.000Z`, protocol: { version: '1.0', method: slug === 'sprint_30m' ? 'light_gate' : null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] } }
      }),
    )
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, series)
  await reload(page)
}

const open = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })
const shot = async (page: Page, name: string) => {
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
}
const SPRINT_LANGSAMER: [string, number[]][] = [['sprint_30m', [5.0, 5.02, 4.98, 5.01, 5.5]]]
const SPRINT_SCHNELLER: [string, number[]][] = [['sprint_30m', [5.0, 5.02, 4.98, 5.01, 4.5]]]

/** Die Zelle «Veränderung» der jüngsten Messung in «Alle Ergebnisse». */
const tableChange = async (page: Page) => {
  await open(page, '/verlauf/werte')
  const cell = page.getByRole('main').locator('table').last().locator('tbody tr').first().locator('td').nth(3)
  await expect(cell).toContainText('%')
  return cell
}

test.describe('A04 Oberfläche', () => {
  for (const [name, series, sign, verdict, word] of [
    ['langsamer', SPRINT_LANGSAMER, '-', 'declined', 'Verschlechtert'],
    ['schneller', SPRINT_SCHNELLER, '+', 'improved', 'Verbessert'],
  ] as const) {
    test(`Sprint ${name}: Ergebnis und Verlauf nennen Vorzeichen und Richtung gleich`, async ({ page }) => {
      await seed(page, series)
      await open(page, '/ergebnis/sprint_30m-4')
      await expect(page.getByRole('main')).toContainText(new RegExp(`\\${sign}(9,9|10,0)\\s?%`))
      await expect(page.getByRole('main')).toContainText('Weniger ist besser')
      await open(page, '/verlauf/test/sprint_30m')
      await expect(page.getByTestId('history-verdict')).toHaveAttribute('data-verdict', verdict)
      await expect(page.getByTestId('history-verdict')).toHaveText(word)
      await expect(page.getByTestId('history-trend')).toContainText(`${sign}10,0 %`)
    })

    test(`Sprint ${name}: Tabelle «Alle Ergebnisse» widerspricht dem Ergebnis nicht`, async ({ page }) => {
      await seed(page, series)
      const cell = await tableChange(page)
      mkdirSync(SHOTS, { recursive: true })
      await cell.screenshot({ path: `${SHOTS}/zelle-${name}.png` })
      await expect(cell).toContainText(sign, { timeout: 3000 })
      // Die Tabelle zeigt die Zahl ohne Farbe; ob sie mehr ist als Schwankung, steht am Ergebnis.
      expect(await cell.innerHTML()).not.toContain('text-delta')
    })
  }

  test('«höher ist besser» (CMJ): Tabelle, Ergebnis und Verlauf einig', async ({ page }) => {
    await seed(page, [['countermovement_jump', [35, 35.4, 34.8, 35.2, 30]]])
    const cell = await tableChange(page)
    await expect(cell).toContainText('-14,8 %')
    expect(await cell.innerHTML()).not.toContain('text-delta')
    await open(page, '/ergebnis/countermovement_jump-4')
    // Das Ergebnis misst gegen das Mittel der vier Messungen davor (35,1 cm), die Tabelle gegen die letzte.
    await expect(page.getByRole('main')).toContainText('-14,5 %')
    await open(page, '/verlauf/test/countermovement_jump')
    // Erste gegen letzte Messung: −14,3 %; das Urteil hängt am Messfehler, das Vorzeichen nicht.
    await expect(page.getByTestId('history-trend')).toContainText('-14,3 %')
    await expect(page.getByTestId('history-verdict')).not.toHaveAttribute('data-verdict', 'improved')
  })

  test('Verlauf: die absolute Differenz steht auch bei negativem Vorzeichen da', async ({ page }) => {
    await seed(page, SPRINT_SCHNELLER)
    await open(page, '/verlauf/test/sprint_30m')
    await expect(page.getByTestId('history-trend')).toContainText(/[−-]0,5\s?s/, { timeout: 3000 })
  })

  test('Analyse: Prozentzahlen in deutscher Schreibweise', async ({ page }) => {
    await seed(page, SPRINT_LANGSAMER)
    await open(page, '/analyse')
    await expect(page.getByRole('main')).toContainText('Verschlechterung')
    await expect(page.getByRole('main')).not.toContainText(/\d\.\d %/, { timeout: 3000 })
  })

  for (const [name, series, rated] of [
    ['leer', [] as [string, number[]][], 0],
    ['eine', [['sprint_30m', [4.5, 4.5]]] as [string, number[]][], 1],
    ['zwei', [['sprint_30m', [4.5, 4.5]], ['cooper_12min', [2600, 2600]]] as [string, number[]][], 2],
  ] as const) {
    test(`Netz mit ${name} Achse(n): Bevölkerung ohne Referenz ohne Netz, Bestleistung zählt ${rated}`, async ({ page }) => {
      await seed(page, series)
      await open(page, '/performance')
      const main = page.getByRole('main')
      await expect(main).toContainText(/Leistungsprofil|Messung/)
      if (rated === 0) {
        await expect(main.locator('svg[role=img][aria-label^="Leistungsprofil"]')).toHaveCount(0)
        return
      }
      // Ohne Fremdvergleich beginnt das Profil bei der Entwicklung; die Aussage zur Bevölkerung steht unter «Vergleich».
      await main.getByRole('radio', { name: 'Vergleich' }).click()
      await expect(main.getByTestId('radar-none').first()).toBeVisible()
      await expect(main).toContainText('0 von 6 Achsen belegt')
      await main.getByRole('radio', { name: 'Bestleistung' }).or(main.getByRole('button', { name: 'Bestleistung', exact: true })).first().click()
      await expect(main).toContainText(`${rated} von 6 Achsen belegt`)
      await shot(page, `netz-${name}`)
    })
  }

  for (const theme of ['light', 'dark'] as const) {
    test(`320 px ${theme}, ohne Netz: Verlauf, Tabelle und Netz ohne Seitenüberlauf`, async ({ page, context }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      await seed(page, [...SPRINT_LANGSAMER, ['cooper_12min', [2600]]])
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
      await reload(page)
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
      await reload(page)
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      for (const url of ['/verlauf/test/sprint_30m', '/verlauf/werte', '/performance']) await page.goto(url, { waitUntil: 'load' })
      await netz(context, false)
      for (const [url, name] of [['/verlauf/test/sprint_30m', 'verlauf'], ['/verlauf/werte', 'werte'], ['/performance', 'profil']]) {
        await open(page, url)
        await expect(page.getByRole('main')).toContainText(/\d/)
        await page.waitForTimeout(500)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), url).toBeLessThanOrEqual(0)
        await shot(page, `${name}-320-${theme}`)
      }
    })
  }

  test('8 Sprachen: Richtungshinweis und Urteil im Verlauf übersetzt, 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await seed(page, SPRINT_LANGSAMER)
    const seen = new Set<string>()
    for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'da', 'nb', 'sv']) {
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await open(page, '/verlauf/test/sprint_30m')
      const verdict = page.getByTestId('history-verdict')
      await expect(verdict).toHaveAttribute('data-verdict', 'declined')
      await expect(page.getByRole('main')).not.toContainText(/historyHome\.|change\./)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), lang).toBeLessThanOrEqual(0)
      seen.add((await verdict.textContent())!)
    }
    expect(seen.size).toBeGreaterThanOrEqual(6)
  })
})

/* --- Kein Punktwert, keine Ausgewogenheit --------------------------------- */

/** Frühere Beschriftungen je Sprache: Kachel «Ausgewogenheit», Spalte «Gesamtleistung», Sätze zur Zusammenfassung. */
const FRUEHER: Record<string, { kachel: string; spalte: string; saetze: string[] }> = {
  de: { kachel: 'Ausgewogenheit', spalte: 'Gesamtleistung', saetze: ['Für eine Zusammenfassung fehlen', 'Mittel der Perzentile'] },
  en: { kachel: 'Balance', spalte: 'Overall performance', saetze: ['A summary still needs', 'mean of the percentiles'] },
  fr: { kachel: 'Équilibre', spalte: 'Performance globale', saetze: ['Une synthèse demande encore', 'moyenne des percentiles'] },
  es: { kachel: 'Equilibrio', spalte: 'Rendimiento global', saetze: ['Un resumen necesita todavía', 'media de los percentiles'] },
  nl: { kachel: 'Balans', spalte: 'Totaalprestatie', saetze: ['Een samenvatting vereist nog', 'gemiddelde van de percentielen'] },
  da: { kachel: 'Balance', spalte: 'Samlet præstation', saetze: ['En sammenfatning kræver stadig', 'Gennemsnittet af percentilerne'] },
  sv: { kachel: 'Balans', spalte: 'Samlad prestation', saetze: ['En sammanfattning kräver ännu', 'Medelvärdet av percentilerna'] },
  nb: { kachel: 'Balanse', spalte: 'Samlet prestasjon', saetze: ['Et sammendrag trenger fortsatt', 'Gjennomsnittet av persentilene'] },
}

/** Alles, was man sieht oder vorgelesen bekommt, als einzelne Texte. */
const texte = (page: Page) => page.evaluate(() => {
  const out: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent!.trim() && !n.parentElement!.closest('script, style')) out.push(n.textContent!.trim())
  for (const e of document.querySelectorAll('*')) {
    for (const a of ['aria-label', 'aria-description', 'aria-valuetext', 'title', 'alt']) if (e.getAttribute(a)) out.push(e.getAttribute(a)!)
    if (e.children.length && e.children.length < 6 && e.textContent!.length < 60) out.push(e.textContent!.replace(/\s+/g, ' ').trim())
  }
  return out
})

const SEITEN = ['/', '/uebersicht', '/analyse', '/performance', '/bericht', '/analyse/jahr', '/trainer']

for (const [lang, alt] of Object.entries(FRUEHER)) {
  test(`weder Punktwert noch Ausgewogenheit, sichtbar oder vorgelesen (${lang})`, async ({ page }) => {
    test.setTimeout(120_000)
    // Was auf die Jahreskarte gemalt wird, steht nicht im Dokument: mitschreiben.
    await page.addInitScript(() => {
      const w = window as unknown as { gemalt: { text: string; px: number }[] }
      w.gemalt = []
      const f = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, t: string, ...r: [number, number]) {
        w.gemalt.push({ text: String(t), px: Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 0) })
        return f.call(this, t, ...r)
      }
    })
    await openStore(page, trainerDemo())
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    for (const seite of SEITEN) {
      await open(page, seite)
      await expect(page.locator('main h1').first()).toBeVisible()
      await page.waitForLoadState('networkidle').catch(() => {})
      const t = await texte(page)
      expect(t.length, seite).toBeGreaterThan(15)
      expect(t.filter((x) => x.toLowerCase() === alt.kachel.toLowerCase()), `${seite}: Kachel`).toEqual([])
      expect(t.filter((x) => x.toLowerCase().includes(alt.spalte.toLowerCase())), `${seite}: Spalte`).toEqual([])
      expect(t.filter((x) => alt.saetze.some((s) => x.toLowerCase().includes(s.toLowerCase()))), `${seite}: Sätze`).toEqual([])
// Erlaubt ist nur die «Belastbarkeit»: Sie sagt, wie gut das Profil belegt ist, nicht wie gut jemand ist.
const wort = JSON.parse(readFileSync(new URL(`../src/i18n/${lang}.extra.json`, import.meta.url), 'utf8')).analysis.confidence
      const fremd = await page.evaluate((wort) => {
        // Kleinstes Element mit «Zahl / 100», dann das engste Umfeld, das noch weitere Wörter enthält.
        const treffer = [...document.querySelectorAll('body *')].filter((e) => /\d\s*\/\s*100(\D|$)/.test(e.textContent!) && ![...e.children].some((c) => /\d\s*\/\s*100(\D|$)/.test(c.textContent!)) && !e.closest('script, style'))
        return treffer.map((e) => { let p: Element = e; while (p.parentElement && !/\p{L}{4}/u.test(p.textContent!)) p = p.parentElement; 
          if (p.textContent!.toLowerCase().includes(wort.toLowerCase())) return null
          // Oder die Karte, in der die Zahl steht, ist so überschrieben.
          let k: Element | null = e; while (k && !k.querySelector('h2, h3')) k = k.parentElement
          return k?.querySelector('h2, h3')?.textContent?.trim() === wort ? null : p.textContent!.trim().slice(0, 120) }).filter(Boolean)
      }, wort)
      expect(fremd, `${seite}: Wert von 100`).toEqual([])
      if (seite === '/analyse/jahr') {
        const g = await page.evaluate(() => (window as unknown as { gemalt: { text: string; px: number }[] }).gemalt)
        expect(g.length, 'Jahreskarte gemalt').toBeGreaterThan(5)
        // Früher stand hier eine einzelne Zahl in 168 px.
        expect(g.filter((x) => x.px >= 60 && /^\d+$/.test(x.text.trim())), 'grosse Zahl auf der Karte').toEqual([])
        expect(g.filter((x) => alt.saetze.some((s) => x.text.toLowerCase().includes(s.toLowerCase())))).toEqual([])
      }
    }
  })
}
