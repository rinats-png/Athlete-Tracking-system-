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

test('Abweichender Ablauf: Hinweiszeile in 8 Sprachen übersetzt, bei 320 px ganz lesbar, hell und dunkel', async ({ page }) => {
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
async function reihe(page: Page, i: 0 | 4, pruefe: (slug: string, text: string, m: { wert: string; vergleich: string; wdh: boolean; misst: string }) => void) {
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
      misst: m.querySelector('[data-testid=result-measures] p')?.textContent?.trim() ?? '',
    }))
    pruefe(s, x.text, x)
  }
}
/** Ohne Hauptwert aus einem einzelnen Feld: Die erfundenen Eingaben ergeben hier keinen Wert. */
const OHNE_WERT = ['critical_speed_run', 'drop_jump_rsi']
/** Hier ändern die erfundenen Eingaben auch die Bedingungen; die App vergleicht dann zu Recht nicht. */
const ANDERE_BEDINGUNG = ['combat_rounds', 'submax_efficiency_bike']

test('B15, B17 bis B20, B22: jeder Test des Katalogs beantwortet die Fragen bei erster und fünfter Messung', async ({ page }) => {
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

test('B16: zu jedem Test steht am Ergebnis, was der Wert misst, mit eigenem Satz', async ({ page }) => {
  test.setTimeout(240_000)
  const ohne: string[] = []
  for (const i of [0, 4] as const) await reihe(page, i, (s, text, m) => {
    if (m.misst.length < 15 || m.misst === TEST_BY_SLUG.get(s)!.name.de || !/Was diese Kennzahl ist/i.test(text)) ohne.push(`${s} ${i + 1}: ${m.misst}`)
  })
  expect(ohne).toEqual([])
})

test('B16: der Satz zur Kennzahl steht in allen 8 Sprachen übersetzt am Ergebnis', async ({ page }) => {
  test.setTimeout(400_000)
  const je: Record<string, string[]> = {}
  for (const locale of APP_LOCALES) {
    await lade(page, TEST_CATALOG.map((t) => mess(t.slug, 0)), {}, { locale })
    await page.goto('/ergebnis/cooper_12min-0', { waitUntil: 'load' })
    await expect(page.getByTestId('result-measures')).toBeVisible()
    for (const t of TEST_CATALOG) {
      if (test.info().project.name === 'webkit') await page.evaluate(() => new Promise((r) => setTimeout(r, 110)))
      await page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate')) }, `/ergebnis/${t.slug}-0`)
      await expect(page.locator(`main a[href*="test=${t.slug}"]`).first()).toBeAttached()
      ;(je[t.slug] ??= []).push((await page.getByTestId('result-measures').locator('p').first().innerText()).trim())
    }
  }
  // Gleiche Sätze zweier Sprachen heissen: nicht übersetzt. Dänisch, Schwedisch und Norwegisch dürfen untereinander gleich lauten.
  const nordisch = ['da', 'sv', 'nb']
  const gleich = Object.entries(je).flatMap(([s, x]) => APP_LOCALES.filter((l, i) => x[i].length < 8 || APP_LOCALES.some((m, k) => k < i && x[k] === x[i] && !(nordisch.includes(l) && nordisch.includes(m)))).map((l) => `${s} ${l}`))
  expect(Object.keys(je)).toHaveLength(TEST_CATALOG.length)
  expect(gleich).toEqual([])
})

/** Leer ist eine Karte, die ausser ihrer Überschrift nichts oder nur «—» zeigt. */
const leereKarten = (page: Page) => page.locator('main').evaluate((m) => [...m.querySelectorAll('h2, h3')].filter((h) => {
  const karte = h.closest('section, [class*="rounded"]')
  const rest = (karte?.textContent ?? '').replace(h.textContent ?? '', '').replace(/[—\s]/g, '')
  return karte != null && rest === ''
}).map((h) => h.textContent))

for (const [i, wort] of [[0, 'ersten'], [4, 'fünften']] as const)
  test(`B13: fehlt jede Vergleichsgruppe, steht der Grund bei der ${wort} Messung genau einmal da, ohne leere Skala und Karte`, async ({ page }) => {
    test.setTimeout(150_000)
    const falsch: string[] = [], skala: string[] = []
    let gesehen = 0
    await reihe(page, i, (s, text) => {
      if (!/keine belastbare Referenz/.test(text)) return
      gesehen++
      const n = (text.match(/keine belastbare Referenz|keine publizierte Vergleichsgruppe|Keine belastbare Gesellschaftsreferenz|Keine zuverlässige Bewertung möglich/g) ?? []).length
      if (n !== 1) falsch.push(`${s} ${n}`)
      if (/Schwach\s+Durchschnitt/.test(text)) skala.push(s)
    })
    expect(gesehen).toBeGreaterThan(60)
    expect.soft(falsch).toEqual([])
    expect(skala).toEqual([])
    await page.goto(`/ergebnis/farmers_carry-${i}`, { waitUntil: 'load' })
    await expect(page.getByTestId('result-comparison')).toBeVisible()
    expect(await leereKarten(page)).toEqual([])
  })

test('B13: ohne Geburtsdatum und Geschlecht nennt die Seite, was fehlt, statt zu schweigen', async ({ page }) => {
  const r = mess('countermovement_jump', 0, 1, { values: { jumpHeightCm: 35 } })
  await lade(page, [{ ...r, sex: null, ageYears: null } as unknown as StoredResult], { sex: null, birthDate: null })
  await page.goto('/ergebnis/countermovement_jump-0', { waitUntil: 'load' })
  await expect(page.getByTestId('result-comparison')).toContainText(/Geschlecht|Geburtsdatum|Alter/)
})

/** Das Kriterium verlangt einen Abstand mit Quelle oder als eigene Regel benannt. Belegt ist für keinen Test einer. */
const abstand = (page: Page) => page.getByTestId('outlook-retest')
test('B21: nach erster und fünfter Messung steht der Abstand da, offen als unbelegte KYDON-Vorgabe', async ({ page }) => {
  test.setTimeout(240_000)
  const falsch: string[] = []
  for (const i of [0, 4] as const) await reihe(page, i, (s, text) => {
    if (OHNE_WERT.includes(s)) return
    const teil = text.match(/Wann erneut testen\s*\n+([\s\S]{0,200})/i)?.[1] ?? ''
    if (!/KYDON-Vorgabe: alle \d+ Tage – nicht wissenschaftlich belegt/.test(teil) || !/Ab \d|Fällig seit \d|Erinnerung ist ausgeschaltet/.test(teil)) falsch.push(`${s} ${i + 1}: ${teil.slice(0, 60)}`)
  })
  expect(falsch).toEqual([])
})

const vorTagen = (tage: number) => new Date(Date.now() - tage * 86_400_000).toISOString()
test('B21: eigener Abstand steht als eigener da, mit demselben Termin wie bei den Erinnerungen; ausgeschaltet ohne Datum', async ({ page }) => {
  const rs = [{ ...mess('farmers_carry', 1), performedAt: vorTagen(10) } as StoredResult]
  const termin = new Date(Date.now() + 30 * 86_400_000)
  const kurz = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', year: 'numeric' }).format(termin)
  await lade(page, rs, { remindersEnabled: true, reminderIntervalDays: { farmers_carry: 40 } })
  await page.goto('/ergebnis/farmers_carry-1', { waitUntil: 'load' })
  await expect(abstand(page)).toContainText('Dein Abstand: alle 40 Tage.')
  await expect(abstand(page)).toContainText(`Ab ${kurz}`)
  await expect(abstand(page)).not.toContainText('KYDON-Vorgabe')
  await page.goto('/verlauf/erinnerungen?test=farmers_carry', { waitUntil: 'load' })
  await expect(page.locator('main')).toContainText(kurz)

  await lade(page, rs, { remindersEnabled: false, reminderIntervalDays: { farmers_carry: 40 } })
  await page.goto('/ergebnis/farmers_carry-1', { waitUntil: 'load' })
  await expect(abstand(page)).toContainText('ausgeschaltet')
  await expect(abstand(page)).not.toContainText(/\d{4}/)
})

test.describe('Ortszeit', () => {
  test.use({ timezoneId: 'America/New_York' })
  test('B21: der Termin ist der Kalendertag vor Ort, auch bei einer Messung am Abend', async ({ page }) => {
    test.fail(true, 'Mangel BW-10: dueTests nimmt den Tag aus der Weltzeit, der Termin liegt einen Tag daneben')
    // 1. Juli, 21 Uhr in New York; 42 Tage später ist der 12. August.
    const r = { ...mess('farmers_carry', 0), performedAt: '2026-07-02T01:00:00.000Z' } as StoredResult
    await lade(page, [r], { remindersEnabled: true, reminderIntervalDays: { farmers_carry: 42 } })
    await page.goto('/ergebnis/farmers_carry-0', { waitUntil: 'load' })
    await expect(page.locator('main')).toContainText('01. Juli 2026')
    await expect(abstand(page)).toContainText('12. Aug')
  })
})

test('Ergebnis ohne und mit Vergleichsgruppe bei 320 px in 8 Sprachen, hell und dunkel: nichts abgeschnitten, 44 px', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 320, height: 700 })
  for (const locale of APP_LOCALES) for (const theme of ['light', 'dark'] as const) {
    await lade(page, [0, 1].flatMap((i) => [mess('farmers_carry', i), mess('countermovement_jump', i, 1, { values: { jumpHeightCm: 35 + i } })]), {}, { locale })
    await page.evaluate((x) => localStorage.setItem('kydon.theme', x), theme)
    for (const slug of ['farmers_carry', 'countermovement_jump']) {
      await page.goto(`/ergebnis/${slug}-1`, { waitUntil: 'load' })
      await expect(page.getByTestId('outlook-retest')).toBeVisible()
      const m = await page.evaluate(() => {
        const teile = [...document.querySelectorAll('[data-testid=result-measures], [data-testid=result-comparison], [data-testid=development-retest], [data-testid=outlook]')]
        return {
          breit: document.documentElement.scrollWidth,
          ueber: teile.flatMap((x) => [x, ...x.querySelectorAll('p, a, h3, button')]).filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > 320.5 || r.left < -0.5) }).map((x) => x.textContent?.slice(0, 40)),
          klein: teile.flatMap((x) => [...x.querySelectorAll('a, button')]).filter((x) => x.getBoundingClientRect().height > 0 && x.getBoundingClientRect().height < 43.5).map((x) => `${x.textContent?.slice(0, 40)} ${x.getBoundingClientRect().height}`),
          roh: teile.map((x) => (x as HTMLElement).innerText).join(' ').match(/\{\{|\b(outlook|development|result|metricMeaning)\.[a-z]/)?.[0] ?? '',
        }
      })
      expect.soft(m, `${locale} ${theme} ${slug}`).toEqual({ breit: 320, ueber: [], klein: [], roh: '' })
    }
  }
})

/** Aus der Handprüfung von 15 Tests mit realistischen Werten. */
test('B16: die Laborspiroergometrie nennt ihren gemessenen Wert nicht «geschätzt»', async ({ page }) => {
  test.fail(true, 'Mangel BW-11: Am Laborwert steht «Die geschätzte Sauerstoffaufnahme … Aus einem Feldtest … nicht gemessen, ein Laborwert wäre ein anderer»')
  await lade(page, [mess('vo2max_ergospirometry', 0, 1, { values: { vo2max_ml_kg_min: 52 } })])
  await page.goto('/ergebnis/vo2max_ergospirometry-0', { waitUntil: 'load' })
  await expect(page.getByTestId('result-measures')).toBeVisible()
  await expect(page.getByTestId('result-measures')).not.toContainText(/geschätzt|Feldtest/, { timeout: 2000 })
})

test('B15: abgeleitete Werte stehen mit Einheit da, Anzahlen ohne Nachkommastellen', async ({ page }) => {
  test.fail(true, 'Mangel BW-12: «Seitenunterschied Griffkraft 10,20», «Spitzenleistung 3.875,60», «Würfe gesamt 27,00»: ohne Einheit, immer zwei Nachkommastellen')
  await lade(page, [mess('grip_strength', 0, 1, { values: { gripKg: 49, gripLeftKg: 44 } }), mess('countermovement_jump', 0, 1, { values: { jumpHeightCm: 38 } }), mess('special_judo_fitness_test', 0, 1, { values: { throwsA: 6, throwsB: 11, throwsC: 10, hrEnd: 181, hrAfter1min: 150 } })])
  const wert = async (slug: string, name: string) => {
    await page.goto(`/ergebnis/${slug}-0`, { waitUntil: 'load' })
    return (await page.locator('dt', { hasText: name }).first().locator('+ dd').innerText()).trim()
  }
  const gelesen = [await wert('grip_strength', 'Seitenunterschied Griffkraft'), await wert('countermovement_jump', 'Spitzenleistung (geschätzt)'), await wert('special_judo_fitness_test', 'Würfe gesamt')]
  expect(gelesen).toEqual([expect.stringMatching(/%/), expect.stringMatching(/W/), expect.stringMatching(/^27(\D|$)(?!\d)/)])
})

test('D9: der grosse Messwert ist nicht gröber gerundet als Vergleich und Tabelle darunter', async ({ page }) => {
  test.fail(true, 'Mangel BW-13: oben «12 Index», darunter «SJFT-Index 12,26», «−1,22 Index» gegenüber «13,5»')
  await lade(page, [mess('special_judo_fitness_test', 0, 1, { values: { throwsA: 6, throwsB: 11, throwsC: 10, hrEnd: 181, hrAfter1min: 150 } })])
  await page.goto('/ergebnis/special_judo_fitness_test-0', { waitUntil: 'load' })
  await expect(page.locator('main p.readout').first()).toContainText(/\d/)
  await expect(page.locator('main p.readout').first()).toContainText(/12,[23]/, { timeout: 2000 })
})
