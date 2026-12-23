import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { TEST_BY_SLUG, TEST_CATALOG } from '../src/data/testCatalog'
import { APP_LOCALES } from '../src/i18n/locales'
import { deriveMetrics } from '../src/lib/metrics/derive'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
import { netz } from './ohneNetz'

/** Unabhängige Abnahme A18, B12 und B15 bis B22: was am Bildschirm steht. Erfundene Personen und Werte. */
type Angaben = { values?: Record<string, number>; metrics?: Record<string, number>; method?: string | null; version?: string | null }
function mess(slug: string, i: number, faktor = 1, o: Angaben = {}): StoredResult {
  const t = TEST_BY_SLUG.get(slug)!
  const values: Record<string, number> = {}
  for (const f of t.fields) {
    const [min, max] = [f.min ?? 1, f.max ?? 100]
    // Nur die Hauptgrösse ändert sich: Last und Strecke bleiben, sonst wäre es ein anderer Test.
    const eigen = t.fields.some((x) => x.key === t.primaryMetric) && f.key !== t.primaryMetric ? 1 : faktor
    if (f.required !== false) values[f.key] = Number(Math.min(max, Math.max(min, (min + (max - min) * 0.3) * eigen)).toFixed(2))
  }
  Object.assign(values, o.values)
  const metrics = { ...deriveMetrics(t, values, { sex: 'male', ageYears: 26, bodyWeightKg: 80 } as never), ...o.metrics }
  const at = new Date(Date.UTC(2026, 6, 1 + i * 21, 9)).toISOString()
  return {
    id: `${slug}-${i}`, testSlug: slug, performedAt: at, createdAt: at, values, metrics, score: metrics[t.primaryMetric] ?? values[t.primaryMetric] ?? null,
    bodyWeightKg: 80, ageYears: 26, sex: 'male', assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null,
    protocol: { version: o.version ?? null, method: o.method ?? null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
  } as unknown as StoredResult
}
async function lade(page: Page, results: StoredResult[], profil: object = {}, { role = 'solo', locale = 'de' } = {}) {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2000-03-01', disciplineId: 'mma', ...profil })
  d.athletes[0].results = results
  if (role === 'coach') {
    d.role = 'coach'
    d.athletes.push({ ...d.athletes[0], id: 'zweiter', name: 'Beispiel Eins', isSelf: false }, { ...d.athletes[0], id: 'dritter', name: 'Beispiel Zwei', isSelf: false })
    d.activeAthleteId = 'zweiter'
  }
  await page.evaluate(([x, l]) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string) }, [d, locale] as const)
}
async function text(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'load' })
  const main = page.locator('main').first()
  await expect(main).toHaveText(/\S{3}/, { timeout: 15_000 })
  await page.evaluate(() => new Promise((r) => setTimeout(r, 250)))
  // Auch Zugeklapptes zählt.
  return (await main.evaluate((m) => { m.querySelectorAll('details').forEach((x) => { x.open = true }); return (m as HTMLElement).innerText })) ?? ''
}
const SEITEN = ['/', '/uebersicht', '/performance', '/analyse', '/analyse/jahr', '/verlauf', '/verlauf/werte', '/verlauf/kalender', '/bericht', '/einseiter', '/sportmodul', '/sportanalyse', '/fragen', '/hinweise', '/woche', '/brief', '/diagnostik', '/tests', '/plan', '/profil', '/cockpit', '/belastung']
const TRAINER = ['/trainer', '/trainer/heatmap', '/trainer/vergleich', '/trainer/nachweis', '/trainer/gruppenbericht', '/trainer/wochenbericht', '/trainer/team']
const PUNKTE = Object.fromEntries(['grip_score', 'run_economy_score', 'bike_threshold_score', 'swim_technique_score'].map((k) => [k, 77.7]))
/** Alter Bestand: jede der vier Punktzahlen an jeder Messung, als unverwechselbare Zahl. */
const ALT = ['grip_strength', 'grip_hang_time', 'threshold_run_30min', 'cooper_12min', 'ftp_20min', 'swim_incremental'].flatMap((s) => [0, 1, 2].map((i) => mess(s, i, 1 + i / 20, { metrics: PUNKTE })))

for (const [disciplineId, sportCategoryId] of [['freestyle', 'swimming'], ['road_race', 'cycling'], ['mma', 'combat']] as const)
  test(`B12: alte Punktwerte stehen auf keiner Seite, die Messwerte schon (${disciplineId})`, async ({ page }) => {
    test.setTimeout(240_000)
    const gefunden: string[] = []
    let messwert = 0
    for (const role of ['solo', 'coach'] as const) {
      await lade(page, ALT, { disciplineId, sportCategoryId }, { role })
      for (const pfad of [...SEITEN, ...(role === 'coach' ? TRAINER : []), ...ALT.filter((r) => r.id.endsWith('-2')).flatMap((r) => [`/ergebnis/${r.id}`, `/verlauf/test/${r.testSlug}`, `/tests/${r.testSlug}/details`])]) {
        const s = await text(page, pfad)
        if (/77[.,]7\b/.test(s)) gefunden.push(`${role} ${pfad}`)
        if (pfad.startsWith('/ergebnis')) messwert += /Dein Wert|Rohdaten/.test(s) ? 1 : 0
      }
    }
    expect(gefunden).toEqual([])
    expect(messwert).toBe(12)
  })

const namen = (locale: string) => Object.keys(PUNKTE).map((k) => (JSON.parse(readFileSync(`src/i18n/${locale}.json`, 'utf8')) as { metrics: Record<string, string> }).metrics[k])
test('B12: in 8 Sprachen keine der vier Punktzahlen an Ergebnis und Bericht', async ({ page }) => {
  test.setTimeout(180_000)
  for (const locale of APP_LOCALES) {
    await lade(page, ALT, { disciplineId: 'freestyle' }, { locale })
    for (const pfad of ['/ergebnis/swim_incremental-2', '/ergebnis/ftp_20min-2', '/ergebnis/grip_strength-2', '/bericht', '/verlauf']) {
      const s = (await text(page, pfad)).toLowerCase()
      expect(s, `${locale} ${pfad}`).not.toMatch(/77[.,]7\b/)
      // Die App rechnet manche Punktzahl beim Laden neu: Auch der Name darf nicht dastehen.
      for (const name of namen(locale)) expect(s, `${locale} ${pfad}`).not.toContain(name.toLowerCase())
    }
  }
})

/** Fünf Vergleiche mit abweichendem Ablauf, aus der Nachricht der Bewertungs-Sitzung und den Quellen, nicht aus dem Code. */
const ABWEICHEND = { pull_up_max_reps: /Balken/, vertical_jump_reach: /Armschwung/, judogi_chin_up_reps: /Ellbogen/, shuttle_5x5m: /Zeitmessung/, seated_med_ball_throw: /zwei Versuchen/ }
async function ladeAbweichend(page: Page, slug: string, locale = 'de') {
  const e = REFERENCES.find((r) => r.testSlug === slug)!
  const q = (e.requires ?? {}) as { values?: Record<string, number>; methods?: string[]; protocolVersions?: string[]; performanceLevels?: string[] }
  const alter = Math.floor((e.ageMin + Math.min(e.ageMax, 60)) / 2)
  const mitte = (e.median ?? e.mean ?? 10) as number
  const rs = [0, 1].map((i) => {
    const r = mess(slug, i, 1, { values: { ...q.values, [TEST_BY_SLUG.get(slug)!.primaryMetric]: mitte * (1.05 + i / 50) }, method: q.methods?.[0] ?? null, version: q.protocolVersions?.[0] ?? null })
    return { ...r, sex: e.sex, ageYears: alter } as StoredResult
  })
  await lade(page, rs, { sex: e.sex === 'all' ? 'male' : e.sex, birthDate: `${2026 - alter}-01-15`, disciplineId: e.disciplineIds?.[0] ?? 'mma', performanceLevel: q.performanceLevels?.[0] ?? null }, { locale })
  return e
}
for (const [slug, hinweis] of Object.entries(ABWEICHEND))
  test(`Abweichender Ablauf (${slug}): Wo der Vergleich steht, steht die Einzelheit daneben`, async ({ page }) => {
    test.setTimeout(150_000)
    const e = await ladeAbweichend(page, slug)
    const mit: string[] = [], ohne: string[] = []
    for (const pfad of [`/ergebnis/${slug}-1`, `/tests/${slug}/details`, `/tests/${slug}`, `/verlauf/test/${slug}`, ...SEITEN]) {
      const s = await text(page, pfad)
      // Ein Vergleich ist eine Zahl zur Gruppe; Bericht und Einseiter nennen nur ihren Namen und «—».
      const details = pfad.endsWith('/details')
      if (!s.includes(e.cohortLabel.de) || (!details && !/% gegenüber|(über|unter)? ?Perzentil \d|(Median|Mittel|Mittelwert)( der Gruppe)?:? \d/.test(s))) continue
      // Die Zeile selbst, nicht das Stichwort: Es steht bei manchen auch in der Protokollnotiz.
      const zeilen = await page.getByTestId('protocol-deviation').allInnerTexts()
      ;(zeilen.some((z) => hinweis.test(z)) ? mit : ohne).push(pfad)
    }
    expect(mit, 'Der Vergleich muss überhaupt erscheinen').toEqual(expect.arrayContaining([`/ergebnis/${slug}-1`, `/tests/${slug}/details`]))
    expect(ohne).toEqual([])
  })

test('Abweichender Ablauf: Hinweiszeile in 8 Sprachen übersetzt, bei 320 px ganz lesbar, hell und dunkel, ohne Netz', async ({ page, context }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 320, height: 700 })
  for (const slug of Object.keys(ABWEICHEND)) {
    const texte = new Set<string>()
    for (const locale of APP_LOCALES) for (const thema of ['light', 'dark']) {
      await ladeAbweichend(page, slug, locale)
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), thema)
      await page.goto(`/ergebnis/${slug}-1`, { waitUntil: 'load' })
      const zeile = page.getByTestId('protocol-deviation').first()
      await expect(zeile, `${slug} ${locale}`).toBeVisible()
      const m = await zeile.evaluate((n) => {
        const r = n.getBoundingClientRect()
        return { text: (n as HTMLElement).innerText, links: r.left, rechts: r.right, breit: document.documentElement.scrollWidth, abgeschnitten: n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible' }
      })
      expect(m.text, `${slug} ${locale}`).not.toMatch(/evaluation\.|\{\{/)
      expect([m.links >= 0, m.rechts <= 320, m.breit <= 320, m.abgeschnitten], `${slug} ${locale} ${thema}`).toEqual([true, true, true, false])
      texte.add(m.text)
    }
    expect(texte.size, slug).toBe(APP_LOCALES.length)
  }
})

test('Hinweiszeile zum abweichenden Ablauf auch ohne Netz', async ({ page, context }) => {
  // Zuerst den Service Worker fertig einrichten lassen: Wird die Seite mitten darin neu geladen, bleibt er in WebKit
  // stehen (docs/sprint/ABNAHME-PAKETE.md, Lauf 51268170927). Vorher war WebKit hier ausgenommen.
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await ladeAbweichend(page, 'pull_up_max_reps')
  await page.goto('/ergebnis/pull_up_max_reps-1', { waitUntil: 'load' })
  await expect(page.getByTestId('protocol-deviation').first()).toBeVisible()
  await netz(context, false)
  await page.reload({ waitUntil: 'load' })
  await expect(page.getByTestId('protocol-deviation').first()).toBeVisible()
  await netz(context, true)
})

/** Jeder Test des Katalogs mit einer und mit fünf Messungen am Ergebnisbildschirm. */
async function reihe(page: Page, i: 0 | 4, pruefe: (slug: string, text: string, m: { wert: string; vergleich: string; wdh: boolean }) => void) {
  const slugs = TEST_CATALOG.map((t) => t.slug)
  await lade(page, slugs.flatMap((s) => (i === 0 ? [0] : [0, 1, 2, 3, 4]).map((k) => mess(s, k, 1 + k / 30))))
  await page.goto(`/ergebnis/cooper_12min-${i}`, { waitUntil: 'load' })
  for (const s of slugs) {
    // WebKit lässt höchstens 100 Seitenwechsel in 10 s zu.
    if (test.info().project.name === 'webkit') await page.evaluate(() => new Promise((r) => setTimeout(r, 110)))
    await page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')) }, `/ergebnis/${s}-${i}`)
    await expect(page.locator('main h1')).toHaveText(TEST_BY_SLUG.get(s)!.name.de!)
    const x = await page.locator('main').evaluate((m) => ({
      text: (m as HTMLElement).innerText, vergleich: m.querySelector('[data-testid=result-comparison]')?.textContent ?? '', wert: m.querySelector('p.readout')?.textContent ?? '', wdh: m.querySelector('[data-testid=development-retest]') != null,
    }))
    pruefe(s, x.text, x)
  }
}
/** Ohne Hauptwert aus einem einzelnen Feld: Die erfundenen Eingaben ergeben hier keinen Wert. */
const OHNE_WERT = ['critical_speed_run', 'drop_jump_rsi']
/** Hier ändern die erfundenen Eingaben auch die Bedingungen; die App vergleicht dann zu Recht nicht. */
const ANDERE_BEDINGUNG = ['combat_rounds', 'submax_efficiency_bike']

test('B15, B17 bis B20, B22: jeder der 161 Tests beantwortet die Fragen bei erster und fünfter Messung', async ({ page }) => {
  test.setTimeout(240_000)
  const fehlt: string[] = []
  for (const i of [0, 4] as const) await reihe(page, i, (s, text, m) => {
    const merke = (frage: string, ok: boolean) => { if (!ok) fehlt.push(`${s} ${i + 1}: ${frage}`) }
    merke('Ziel', /Ziel setzen/.test(text))
    merke('Vergleich oder Grund', m.vergleich.length > 40)
    merke('Nächstes', /Als Nächstes sinnvoll/.test(text))
    if (OHNE_WERT.includes(s)) return
    merke('Wert', /\d/.test(m.wert))
    merke('Entwicklung', i === 0 ? /Ausgangswert/.test(text) && m.wdh : /vergleichbare Messung/.test(text))
    if (i === 4 && !ANDERE_BEDINGUNG.includes(s)) merke('Zuverlässigkeit', /übliche Schwankung|Messfehler/.test(text))
  })
  expect(fehlt).toEqual([])
})

test('B16: zu jedem Test steht am Ergebnis, was der Wert misst', async ({ page }) => {
  test.fail(true, 'Mangel BW-7: Bei 134 von 161 Tests steht am Ergebnis nicht, was der Wert misst, und auch kein Grund dafür.')
  test.setTimeout(120_000)
  const ohne: string[] = []
  await reihe(page, 0, (s, text) => { if (!/Was diese Kennzahl ist/i.test(text)) ohne.push(s) })
  expect(ohne).toEqual([])
})

test('B13: fehlt jede Vergleichsgruppe, steht das höchstens zweimal da und ohne leere Stufenskala', async ({ page }) => {
  test.fail(true, 'Mangel BW-8: Ohne Vergleichsgruppe steht dieselbe Absage bis zu viermal da, dazu eine leere Stufenskala.')
  test.setTimeout(120_000)
  const wiederholt: string[] = [], skala: string[] = []
  await reihe(page, 0, (s, text) => {
    if ((text.match(/keine belastbare Referenz|keine publizierte Vergleichsgruppe|Keine belastbare Gesellschaftsreferenz/g) ?? []).length > 2) wiederholt.push(s)
    if (/Schwach\s+Durchschnitt/.test(text) && /Keine zuverlässige Bewertung möglich/.test(text)) skala.push(s)
  })
  expect.soft(wiederholt).toEqual([])
  expect(skala).toEqual([])
})

test('B21: auch nach der fünften Messung steht da, wann die nächste sinnvoll ist', async ({ page }) => {
  test.fail(true, 'Mangel BW-9: Ab der zweiten Messung nennt das Ergebnis keinen Abstand bis zur nächsten.')
  test.setTimeout(120_000)
  const ohne: string[] = []
  await reihe(page, 4, (s, text) => { if (!/nach etwa \d+ Tagen|in etwa \d+ Tagen|alle \d+ Tage/.test(text)) ohne.push(s) })
  expect(ohne).toEqual([])
})
