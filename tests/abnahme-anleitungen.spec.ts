import { mkdirSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { TEST_CATALOG, getTest, type TestDefinition } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import { suitabilityOf, timeNeeded } from '../src/domain/testPreparation'
import { openGuest, readDict } from './helpers'
import { netz } from './ohneNetz'

/**
 * Abnahmepaket A08 — Testanleitungen (Auftrag F.3, Sprintauftrag §12
 * «verständliche Testvorbereitung»). Massstab ist der Auftragstext.
 */

const BILDER = '/tmp/claude-0/s/479909395648/scratchpad/bilder/a08'
const LANGS = ['en', 'da', 'es', 'fr', 'nb', 'nl', 'sv'] as const
const ALL = ['de', ...LANGS] as const

/** Verschiedene Arten: Dauer, Versuche, Zeit, Stufen, Protokollphasen, generische Vorschrift. */
const SAMPLE = [
  'cooper_12min', 'copenhagen_adductor_hold', 'countermovement_jump', 'special_judo_fitness_test',
  'special_wrestling_fitness_test', 'plank_hold', 'sprint_10m', 'back_squat_1rm', 'grip_strength',
  'beep_test_20m', 'ftp_20min', 'hyrox_simulation', 'strength_5rm', 'swim_css_test', 'yo_yo_ir1',
  'taaa_test', 'reaction_simple_tap', 'cindy_20min_amrap',
]

/** Hat eine Variante einen eigenen Ablauf, steht der Hinweis dazu offen vor der Kurzanleitung. */
function variantRule(slug: string, lang: string): string {
  const dict = readDict(lang)
  return getTest(slug)!.fields.some((f) => f.choices?.some((c) => dict.variantSteps?.[f.key]?.[c])) ? dict.procedure.variantFirst : ''
}

type Pair = { de: string; en: string }

/** Alle Textpaare, die vor einem Test gezeigt werden (Katalog und Vorschrift). */
function pairs(t: TestDefinition): { path: string; pair: Pair }[] {
  const out: { path: string; pair: Pair }[] = []
  const walk = (node: unknown, path: string): void => {
    if (!node || typeof node !== 'object') return
    const o = node as Record<string, unknown>
    if (typeof o.de === 'string' && typeof o.en === 'string') {
      out.push({ path, pair: o as unknown as Pair })
      return
    }
    for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`)
  }
  walk({ name: t.name, summary: t.summary, instructions: t.instructions, equipment: t.equipment }, 'catalog')
  walk(procedureFor(t).procedure, 'procedure')
  return out
}

const content = (lang: string): Record<string, string> =>
  JSON.parse(readFileSync(`src/i18n/content/${lang}.json`, 'utf8'))

/** Übersetzung eines Paares; aus Sätzen zusammengesetzte Texte (v1.0) Satzteil für Satzteil. */
function translate(table: Record<string, string>, en: string): string | null {
  if (table[en]) return table[en]
  const cut = en.indexOf(' Protocol v1.0')
  if (cut > 0 && table[en.slice(0, cut)] && table[en.slice(cut + 1)]) return `${table[en.slice(0, cut)]} ${table[en.slice(cut + 1)]}`
  return null
}

/** Alle Zahlen eines Textes, Trennzeichen nach den Regeln der Sprache gelesen. */
function numbers(text: string, lang: string): string {
  let x = text.replace(/(\d)[\u00a0\u202f ](?=\d{3}\b)/g, '$1')
  x = lang === 'en' ? x.replace(/(\d),(?=\d{3}\b)/g, '$1') : x.replace(/(\d)\.(?=\d{3}\b)/g, '$1')
  x = x.replace(/(\d),(?=\d)/g, '$1.')
  return (x.match(/\d+(\.\d+)?/g) ?? []).map(Number).sort((a, b) => a - b).join(' ')
}

/* ---------------- Daten über alle Tests ---------------- */

test('alle 162 Tests: Zweck, Material, Anleitung und Abbruchhinweise sind gefüllt', () => {
  expect(TEST_CATALOG.length).toBe(162)
  const missing: string[] = []
  for (const t of TEST_CATALOG) {
    const p = procedureFor(t).procedure
    if (!(p.goal ?? t.summary)?.de?.trim()) missing.push(`${t.slug} Zweck`)
    if (!t.equipment?.de?.trim()) missing.push(`${t.slug} Material`)
    if (!t.instructions?.de?.trim()) missing.push(`${t.slug} Anleitung`)
    if (p.abort.length === 0) missing.push(`${t.slug} Abbruch`)
  }
  expect(missing).toEqual([])
})

/** Alle deutschen Texte der Anleitung eines Tests, so wie die Person sie liest. */
const anleitung = (t: TestDefinition, dazu: unknown[] = []) => JSON.stringify([...dazu, procedureFor(t).procedure, t.instructions, t.protocol], (k, v) => (['en', 'fr', 'es', 'nl', 'da', 'sv', 'nb'].includes(k) ? undefined : v))
// Auch ausgeschrieben: «zehn Minuten locker», «nach einer Minute».
const ZEIT = /(\d\s?(s|sek|min|h)\b)|((\d|ein|einer|zwei|drei|vier|fünf|zehn|fünfzehn|zwanzig|dreissig)\s?(Sekunden?|Minuten?|Stunden?)\b)/i

test('A08-4: Wo die Anleitung eine Zeit nennt, steht vor dem Start eine Dauer', () => {
  // Regel seit dem 23. Dezember: Dauer nur aus dem eigenen Protokoll, sonst keine Zeile. Geprüft an der
  // Anleitung selbst, nicht an der Liste, aus der die Angabe gebaut ist.
  const ohne = TEST_CATALOG.filter((t) => !timeNeeded(t.slug) && !procedureFor(t).procedure.timeSpec?.de)
  expect(ohne.length).toBeGreaterThan(0)
  expect(ohne.filter((t) => ZEIT.test(anleitung(t))).map((t) => t.slug).sort()).toEqual([
    'modified_push_up_test', // «in 40 Sekunden oder ohne Zeitgrenze»: keine bestimmte Dauer
    'peak_punch_force', // nur die Pause zwischen den Schlägen
  ])
  // Umgekehrt: Steht nirgends eine Zeit, auch nicht im Namen, darf keine Minutenzahl dastehen.
  expect(TEST_CATALOG.filter((t) => timeNeeded(t.slug)?.total && !ZEIT.test(anleitung(t, [t.name, t.summary]))).map((t) => t.slug)).toEqual([])
})

test('Uhr: jede Zeit, mit der die Uhr läuft, steht auch im Text; Phasen ergeben die Gesamtzeit', () => {
  const wrong: string[] = []
  for (const t of TEST_CATALOG) {
    const s = t.protocol.durationSeconds
    if (s == null) continue
    if (t.protocol.phases) {
      const sum = t.protocol.phases.reduce((n, p) => n + p.seconds, 0)
      if (sum !== s) wrong.push(`${t.slug}: Phasen ${sum}, Uhr ${s}`)
    }
    const text = pairs(t).map((p) => p.pair.de).join(' ')
    const words = ['', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn']
    const min = s / 60
    const named =
      new RegExp(`\\b${s}[ -]?(s\\b|Sekunden)`).test(text) ||
      (Number.isInteger(min) && new RegExp(`(\\b${min}|\\b${words[min] ?? '—'})([ -]?(min\\b|Minuten)|:00)`, 'i').test(text)) ||
      t.protocol.phases != null
    if (!named) wrong.push(`${t.slug}: Uhr ${s} s steht in keinem Text`)
  }
  expect(wrong).toEqual([])
})

test('7 Sprachen: jeder Anleitungstext ist übersetzt und ohne deutschen Rest', () => {
  const missing: string[] = []
  const german: string[] = []
  for (const lang of LANGS) {
    const table = lang === 'en' ? null : content(lang)
    for (const t of TEST_CATALOG)
      for (const { path, pair } of pairs(t)) {
        const text = table ? translate(table, pair.en) : pair.en
        if (!text) missing.push(`${lang} ${t.slug} ${path}`)
        else if (/ß|\b(und|nicht|oder|wird|werden|Sekunden|Versuche?|dazwischen|Wiederholungen|beim)\b/.test(text))
          german.push(`${lang} ${t.slug} ${path}`)
      }
  }
  expect(missing).toEqual([])
  expect(german).toEqual([])
})

/** Zahlen eines Textes je Sprache gegen Deutsch; Testnamen schreiben Zahlen als Wort aus. */
function numberDiffs(only?: string): string[] {
  const diffs: string[] = []
  for (const lang of LANGS) {
    const table = lang === 'en' ? null : content(lang)
    for (const t of TEST_CATALOG) {
      if (only ? t.slug !== only : t.slug === 'marathon_finish_time') continue
      for (const { path, pair } of pairs(t)) {
        if (path === 'catalog.name') continue
        const text = table ? translate(table, pair.en) : pair.en
        if (text && numbers(pair.de, 'de') !== numbers(text, lang)) diffs.push(`${lang} ${t.slug} ${path}: ${pair.de} ≠ ${text}`)
      }
    }
  }
  return diffs
}

test('7 Sprachen: Zahlen wie im Deutschen (ohne Marathon, siehe A08-3)', () => {
  expect(numberDiffs()).toEqual([])
})

test('Mangel A08-3: Marathonstrecke in da und es als 42,195 km', () => {
  expect(numberDiffs('marathon_finish_time')).toEqual([])
})

/* ---------------- Widersprüche in Zahlen (selbst gelesen) ---------------- */

const de = (slug: string) => pairs(getTest(slug)!).map((p) => p.pair.de).join('\n')

const CONTRADICTIONS: [string, string, () => void][] = [
  ['A08-5', 'plank_hold: eine Abbruchregel', () => {
    expect(de('plank_hold')).toContain('nicht bis zum Abbruch')
    expect(de('plank_hold')).not.toContain('bis die Position aufgegeben wird')
  }],
  ['A08-6', 'squat_jump: eine Haltezeit (Uhr/Anleitung/Ablauf)', () => {
    const text = de('squat_jump')
    expect(/drei Sekunden/.test(text) && /(2 s\b|zwei Sekunden)/.test(text)).toBe(false)
  }],
  ['A08-7', 'grip_strength: eine Pause und eine Drückdauer', () => {
    const text = de('grip_strength')
    expect([/einer Minute Pause/, /30–60 s Pause/, /mindestens 30 Sekunden Pause/].filter((r) => r.test(text)).length).toBe(1)
    expect([/3–5 s/, /zwei bis drei Sekunden/].filter((r) => r.test(text)).length).toBe(1)
  }],
  ['A08-8', '1RM Kniebeuge/Kreuzheben/Bankdrücken: eine Versuchszahl', () => {
    for (const slug of ['back_squat_1rm', 'deadlift_1rm', 'bench_press_1rm'])
      expect(/in 2–5 Versuchen/.test(de(slug)) && /drei bis fünf/.test(de(slug)), slug).toBe(false)
  }],
  ['A08-9', 'hr_recovery_60s: «3 min» passt zu «6 × 10 s hart / 50 s locker» (= 6 min)', () => {
    const text = de('hr_recovery_60s')
    expect(/3 min definierter Intervallbelastung/.test(text) && /6 × 10 s hart \/ 50 s locker/.test(text)).toBe(false)
  }],
  ['A08-10', 'hr_drift_test: Feld lässt nur zu, was die Anleitung verlangt', () => {
    expect(de('hr_drift_test')).toContain('Mindestens 60 Minuten')
    expect(getTest('hr_drift_test')!.fields.find((f) => f.key === 'durationSeconds')!.min).toBeGreaterThanOrEqual(3600)
  }],
  ['A08-11', 'punch_test_180s: verlangte Erholungsherzfrequenz hat ein Feld', () => {
    expect(de('punch_test_180s')).toMatch(/1.min/)
    expect(getTest('punch_test_180s')!.fields.map((f) => f.key)).toContain('hrAfter1min')
  }],
]
for (const [id, title, check] of CONTRADICTIONS) {
  test(`Mangel ${id}: ${title}`, () => {
    check()
  })
}

/* ---------------- Oberfläche ---------------- */

const FIELDS = ['purpose', 'material', 'duration', 'instructions', 'suitability', 'abort', 'context']

async function start(page: Page, locale = 'de', theme = 'dark') {
  await openGuest(page)
  await page.evaluate(([l, t]) => {
    localStorage.setItem('kydon.locale', l)
    localStorage.setItem('kydon.theme', t)
  }, [locale, theme])
}

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('preparation').waitFor({ timeout: 10_000 })
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

test('Detail- und Durchführungsseite: sieben Angaben bei 18 Tests verschiedener Art', async ({ page }) => {
  test.setTimeout(180_000)
  await start(page)
  for (const slug of SAMPLE) {
    for (const path of [`/tests/${slug}/details`, `/tests/${slug}`]) {
      await open(page, path)
      for (const field of FIELDS) {
        const value = page.getByTestId('preparation').locator(`[data-field="${field}"] dd`)
        // Gibt die Anleitung keine Zeit her, fehlt die Zeile (Auftrag vom 23. Dezember).
        if (field === 'duration' && !timeNeeded(slug) && !procedureFor(getTest(slug)!).procedure.timeSpec) {
          await expect(value, path).toHaveCount(0)
          continue
        }
        if (field === 'suitability' && !suitabilityOf(getTest(slug)!)) {
          await expect(value, path).toHaveCount(0)
          continue
        }
        await expect(value, `${path} ${field}`).toBeVisible()
        expect((await value.innerText()).trim().length, `${path} ${field}`).toBeGreaterThan(2)
      }
      await expect(page.getByTestId('preparation').locator('[data-field="instructions"] dd'), path)
        .toHaveText(variantRule(slug, 'de') + getTest(slug)!.instructions.de)
    }
  }
})

test('A08-12: Eignung steht da, wo die Beschreibung sie hergibt, sonst keine leere Zeile', async ({ page }) => {
  test.setTimeout(120_000)
  await start(page)
  for (const slug of ['special_judo_fitness_test', 'wingate_30s', 'strength_3rm', 'vt1_talk_test']) {
    await open(page, `/tests/${slug}/details`)
    const value = page.getByTestId('preparation').locator('[data-field="suitability"] dd')
    await expect(value, slug).toBeVisible()
    await expect(value, slug).not.toContainText('nicht hinterlegt')
  }
  await open(page, '/tests/cooper_12min/details')
  await expect(page.getByTestId('preparation').locator('[data-field="suitability"]')).toHaveCount(0)
})

test('Maximaltest: Uhr erst nach Bestätigung; vorhandenes Ergebnis mit Datum und Methode erfassbar', async ({ page }) => {
  await start(page)
  await open(page, '/tests/cooper_12min')
  await expect(page.getByTestId('effort-gate')).toBeVisible()
  const dict = readDict('de') as { tests: { start: string } }
  const clock = page.getByRole('button', { name: dict.tests.start, exact: true })
  await expect(clock).toBeDisabled()
  await page.getByTestId('effort-gate').getByRole('checkbox').check()
  await expect(clock).toBeEnabled()
  await page.locator('#messdatum').fill('2026-03-01')
  await page.getByLabel(/Distanz/).first().fill('2600')
  await page.getByRole('button', { name: /speichern/i }).click()
  await expect
    .poll(async () => page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0]
      return r ? `${r.testSlug} ${r.performedAt.slice(0, 10)} ${r.values.distanceM}` : ''
    }))
    .toBe('cooper_12min 2026-03-01 2600')
})

/** Gespeicherte Werte des ersten Ergebnisses. */
// A08-1 (Versuchstabelle überschreibt die Eingabe) ist behoben: alle 14 Tests stehen in `abnahme-versuche.spec.ts`.

test('Mangel A08-2: Marsch unter Last über 10 km lässt sich eintragen', async ({ page }) => {
  await start(page)
  await open(page, '/tests/loaded_march')
  const form = page.locator('#ergebnis-erfassen')
  await form.getByRole('spinbutton', { name: 'Zeit' }).fill('95')
  await form.getByRole('spinbutton', { name: 'Gewicht' }).fill('20')
  await form.getByRole('spinbutton', { name: 'Distanz' }).fill('2000')
  // Gegenprobe: mit 2000 m ist die Eingabe gültig.
  await expect(page.getByRole('button', { name: /speichern/i })).toBeEnabled()
  await form.getByRole('spinbutton', { name: 'Distanz' }).fill('10000')
  await page.screenshot({ path: `${BILDER}/marsch-10km.png`, fullPage: true })
  await expect(page.getByRole('button', { name: /speichern/i })).toBeEnabled()
})

for (const lang of ALL) {
  test(`Sprache ${lang}: Vorbereitung ohne deutschen Rest und ohne fehlende Schlüssel`, async ({ page }) => {
    test.setTimeout(90_000)
    await start(page, lang)
    for (const slug of ['cooper_12min', 'special_judo_fitness_test', 'plank_hold', 'strength_5rm']) {
      await open(page, `/tests/${slug}/details`)
      // Inhalte kommen mit der Sprache nachgeladen.
      const expected = lang === 'de' ? getTest(slug)!.instructions.de
        : lang === 'en' ? getTest(slug)!.instructions.en
        : content(lang)[getTest(slug)!.instructions.en]
      await expect(page.getByTestId('preparation').locator('[data-field="instructions"] dd')).toHaveText(variantRule(slug, lang) + expected)
      const text = await page.locator('main').innerText()
      expect(text, slug).not.toMatch(/\b(prep|procedure|testInfo)\.[a-zA-Z]+/)
      if (lang !== 'de')
        expect(text, slug).not.toMatch(/nicht hinterlegt|\b(und|nicht|oder|wird|Sekunden|Versuche?|Dauer|Abbruch|Zweck)\b|ß/)
    }
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`320 px ${theme}: kein Überlauf auf Detail- und Durchführungsseite`, async ({ page }) => {
    test.setTimeout(180_000)
    mkdirSync(BILDER, { recursive: true })
    await page.setViewportSize({ width: 320, height: 720 })
    await start(page, 'de', theme)
    const wide: string[] = []
    for (const slug of SAMPLE)
      for (const path of [`/tests/${slug}/details`, `/tests/${slug}`]) {
        if (path === '/tests/beep_test_20m') continue // eigener Fall A08-13
        await open(page, path)
        const px = await overflow(page)
        if (px > 0) wide.push(`${path} +${px}`)
        if (slug === 'special_judo_fitness_test')
          await page.screenshot({ path: `${BILDER}/sjft-${path.endsWith('details') ? 'details' : 'lauf'}-320-${theme}.png`, fullPage: true })
      }
    expect(wide).toEqual([])
  })
}

test('Mangel A08-13: Durchführungsseite des Beep-Tests passt in 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await start(page, 'de', 'light')
  await open(page, '/tests/beep_test_20m')
  await page.screenshot({ path: `${BILDER}/beep-lauf-320-light.png`, fullPage: true })
  expect(await overflow(page)).toBe(0)
})

test('320 px in 8 Sprachen: kein Überlauf', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 320, height: 720 })
  const wide: string[] = []
  await start(page)
  for (const lang of ALL) {
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    for (const slug of ['special_judo_fitness_test', 'hyrox_simulation', 'copenhagen_adductor_hold']) {
      await open(page, `/tests/${slug}/details`)
      await page.waitForTimeout(300)
      const px = await overflow(page)
      if (px > 0) wide.push(`${lang} ${slug} +${px}`)
    }
  }
  expect(wide).toEqual([])
})

test('ohne Netz: Vorbereitung bleibt nach dem Neuladen lesbar', async ({ page, context }) => {
  await start(page)
  await open(page, '/tests/special_wrestling_fitness_test/details')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await page.getByTestId('preparation').waitFor()
  await netz(context, false)
  await page.reload()
  await expect(page.getByTestId('preparation').locator('[data-field="instructions"] dd'))
    .toHaveText(getTest('special_wrestling_fitness_test')!.instructions.de)
  await open(page, '/tests/plank_hold')
  await expect(page.getByTestId('preparation')).toBeVisible()
})
