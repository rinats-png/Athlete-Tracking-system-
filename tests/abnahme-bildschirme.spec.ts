import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { REFERENCES } from '../src/data/references'
import { TEST_BY_SLUG, TEST_CATALOG } from '../src/data/testCatalog'
import { APP_LOCALES } from '../src/i18n/locales'
import { deriveMetrics } from '../src/lib/metrics/derive'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'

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
for (const [slug, hinweis] of Object.entries(ABWEICHEND))
  test(`Abweichender Ablauf (${slug}): Wo der Vergleich steht, steht die Einzelheit daneben`, async ({ page }) => {
    test.setTimeout(150_000)
    const e = REFERENCES.find((r) => r.testSlug === slug)!
    const q = (e.requires ?? {}) as Record<string, never> & { values?: Record<string, number>; methods?: string[]; protocolVersions?: string[]; performanceLevels?: string[] }
    const alter = Math.floor((e.ageMin + Math.min(e.ageMax, 60)) / 2)
    const mitte = (e.median ?? e.mean ?? 10) as number
    const rs = [0, 1].map((i) => {
      const r = mess(slug, i, 1, { values: { ...q.values, [TEST_BY_SLUG.get(slug)!.primaryMetric]: mitte * (1.05 + i / 50) }, method: q.methods?.[0] ?? null, version: q.protocolVersions?.[0] ?? null })
      return { ...r, sex: e.sex, ageYears: alter } as StoredResult
    })
    await lade(page, rs, { sex: e.sex === 'all' ? 'male' : e.sex, birthDate: `${2026 - alter}-01-15`, disciplineId: e.disciplineIds?.[0] ?? 'mma', performanceLevel: q.performanceLevels?.[0] ?? null })
    const mit: string[] = [], ohne: string[] = []
    for (const pfad of [`/ergebnis/${slug}-1`, `/tests/${slug}/details`, `/tests/${slug}`, `/verlauf/test/${slug}`, ...SEITEN]) {
      const s = await text(page, pfad)
      // Ein Vergleich ist eine Zahl zur Gruppe; Bericht und Einseiter nennen nur ihren Namen und «—».
      if (!s.includes(e.cohortLabel.de) || !/% gegenüber|(über|unter)? ?Perzentil \d|(Median|Mittel|Mittelwert)( der Gruppe)?:? \d/.test(s)) continue
      ;(hinweis.test(s) ? mit : ohne).push(pfad)
    }
    expect(mit, 'Der Vergleich muss überhaupt erscheinen').toEqual(expect.arrayContaining([`/ergebnis/${slug}-1`, `/tests/${slug}/details`]))
    expect(ohne).toEqual([])
  })

test('B13, B15 bis B22: Bestandsaufnahme über alle Tests', async ({ page }) => {
  test.setTimeout(600_000)
  const slugs = TEST_CATALOG.map((t) => t.slug)
  await lade(page, slugs.flatMap((s) => [0, 1, 2, 3, 4].map((i) => mess(s, i, 1 + i / 30))))
  const fehlt: Record<string, string[]> = { wert: [], bedeutung: [], entwicklung: [], vergleich: [], ziel: [], naechstes: [], wiederholung1: [], wiederholung5: [], zuverlaessig: [] }
  const skala: string[] = [], mehrfach: string[] = []
  await page.goto('/ergebnis/cooper_12min-0', { waitUntil: 'load' })
  for (const s of slugs) for (const i of [0, 4]) {
    await page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')) }, `/ergebnis/${s}-${i}`)
    await expect(page.locator('main h1')).toHaveText(TEST_BY_SLUG.get(s)!.name.de!)
    const x = await page.locator('main').evaluate((m) => ({
      alles: (m as HTMLElement).innerText, vergleich: m.querySelector('[data-testid=result-comparison]')?.textContent ?? '', wert: m.querySelector('p.readout')?.textContent ?? '',
      wdh: m.querySelector('[data-testid=development-retest]') != null, meta: [...m.querySelectorAll('*')].map((n) => (n as HTMLElement).textContent ?? '').join(' ').slice(0, 1),
    }))
    const merke = (k: string, ok: boolean) => { if (!ok && !fehlt[k].includes(s)) fehlt[k].push(s) }
    merke('wert', /\d/.test(x.wert))
    merke('bedeutung', /Was die Kennzahl|Was diese|Kennzahl bedeutet/i.test(x.alles))
    merke('entwicklung', /Deine Entwicklung/.test(x.alles) && (i === 0 ? /Ausgangswert/ : /vergleichbare Messungen/).test(x.alles))
    merke('vergleich', x.vergleich.length > 40)
    merke('ziel', /Ziel setzen/.test(x.alles))
    merke('naechstes', /Als Nächstes sinnvoll/.test(x.alles))
    merke(i === 0 ? 'wiederholung1' : 'wiederholung5', x.wdh)
    if (i === 4) merke('zuverlaessig', /übliche Schwankung|Messfehler/.test(x.alles))
    if (i === 0) {
      if (/Schwach\s+Durchschnitt/.test(x.alles) && /Keine zuverlässige Bewertung möglich/.test(x.alles)) skala.push(s)
      if ((x.alles.match(/keine belastbare Referenz|keine publizierte Vergleichsgruppe|Keine belastbare Gesellschaftsreferenz/g) ?? []).length >= 4) mehrfach.push(s)
    }
  }
  console.log(JSON.stringify({ gesamt: slugs.length, skala: skala.length, mehrfach: mehrfach.length, ...Object.fromEntries(Object.entries(fehlt).map(([k, v]) => [k, [v.length, v.slice(0, 6)]])) }))
})
