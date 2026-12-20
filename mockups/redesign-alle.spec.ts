import { test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * Abnahme des Redesigns (docs/redesign.md, R5): jede Route aus
 * design/redesign/pruefung/routen.csv in Hell und Dunkel, als Athlet und
 * — für Trainerwege und «/» — als Trainer. Je Aufruf: tatsächlich erreichte
 * Adresse, Überschrift, seitlicher Überlauf, Konsolenfehler und ein Bild
 * bei 390 × 844. Dynamische Pfade bekommen gültige IDs aus der App selbst
 * (erster passender Link der Listenseite). Keine Prüfung, ein Beleglauf:
 * das Ergebnis steht in <SHOTS>/ergebnis.json.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-alle.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups-alle'
const ROUTES = readFileSync(new URL('../design/redesign/pruefung/routen.csv', import.meta.url), 'utf8')
  .replace(/^\uFEFF/, '')
  .split('\n')
  .slice(1)
  .map((l) => l.split(';')[0]?.replace(/"/g, ''))
  .filter((p): p is string => !!p)

/** Dynamische Pfade: Listenseite und Muster des ersten gültigen Links. */
const DYNAMIC: Record<string, [string, RegExp]> = {
  '/diagnostik/bereich/:area': ['/diagnostik', /^\/diagnostik\/bereich\/[^/]+$/],
  '/sport/:id': ['/diagnostik', /^\/sport\/[^/]+$/],
  '/batterie/:slug': ['/diagnostik', /^\/batterie\/[^/]+$/],
  '/ergebnis/:id': ['/verlauf', /^\/ergebnis\/[^/]+$/],
  '/diagnostik/:id': ['/diagnostik/termine', /^\/diagnostik\/(?!neu|termine|bereich)[^/]+$/],
  '/diagnostik/:id/abschluss': ['/diagnostik/termine', /^\/diagnostik\/[^/]+\/abschluss$/],
  '/tests/:slug': ['/tests', /^\/tests\/[^/]+$/],
  '/tests/:slug/details': ['/tests', /^\/tests\/[^/]+\/details$/],
  '/verlauf/test/:slug': ['/verlauf', /^\/verlauf\/test\/[^/]+$/],
  '/plan/vorlagen/:id': ['/plan/vorlagen', /^\/plan\/vorlagen\/[^/]+$/],
  '/plan/vorlagen/:id/anpassen': ['@/plan/vorlagen/:id', /^\/plan\/vorlagen\/[^/]+\/anpassen$/],
  '/plan/uebungen/:id': ['/plan/uebungen', /^\/plan\/uebungen\/[^/]+$/],
  '/plan/programme/:id': ['/plan/programme', /^\/plan\/programme\/[^/]+$/],
  '/trainer/testtag/:id': ['/trainer/testtag', /^\/trainer\/testtag\/[^/]+$/],
  '/bericht/:id': ['/bericht', /^\/bericht\/[^/]+$/],
}
const COACH = (p: string) => p === '/' || p.startsWith('/trainer') || p === '/plan/zuweisen'

async function asCoach(page: Page) {
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const base = store.athletes[0]
    for (const [i, name] of ['Liam', 'Noah', 'Ethan', 'Mason'].entries()) {
      const twin = JSON.parse(JSON.stringify(base))
      twin.id = `a-${i}`
      twin.name = name
      if (i >= 2) twin.results = []
      store.athletes.push(twin)
    }
    store.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
}

/** Pfade, deren ID im lokalen Bestand steht (erstes Ergebnis, erster Termin). */
const FROM_STORE: Record<string, (d: { r?: string; slug?: string; a?: string; day?: string }) => string | null> = {
  '/ergebnis/:id': (d) => (d.r ? `/ergebnis/${d.r}` : null),
  '/verlauf/test/:slug': (d) => (d.slug ? `/verlauf/test/${d.slug}` : null),
  '/bericht/:id': (d) => (d.a ? `/bericht/${d.a}` : null),
  '/diagnostik/:id/abschluss': (d) => (d.a ? `/diagnostik/${d.a}/abschluss` : null),
  '/trainer/testtag/:id': (d) => (d.day ? `/trainer/testtag/${d.day}` : null),
}

async function resolve(page: Page, pattern: string): Promise<string | null> {
  if (FROM_STORE[pattern]) {
    const d = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}')
      const a = s.athletes?.[0] ?? {}
      return { r: a.results?.[0]?.id, slug: a.results?.[0]?.testSlug, a: a.assessments?.[0]?.id, day: s.testDays?.[0]?.id }
    })
    return FROM_STORE[pattern](d)
  }
  const d = DYNAMIC[pattern]
  if (!d) return pattern
  // «@…» = Liste ist selbst ein dynamischer Pfad (Vorlage → Anpassen).
  const list = d[0].startsWith('@') ? await resolve(page, d[0].slice(1)) : d[0]
  if (!list) return null
  await page.goto(list, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))
  return hrefs.find((h) => d[1].test(h.split('?')[0])) ?? null
}

type Row = { pattern: string; role: string; theme: string; url: string | null; landed: string; h1: string; overflow: number; wide?: string; errors: string[]; shot: string | null }

for (const role of ['athlete', 'coach'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Alle Routen · ${role} · ${theme}`, async ({ page }) => {
      test.setTimeout(900_000)
      page.setDefaultTimeout(8_000)
      await page.setViewportSize({ width: 390, height: 844 })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)))
      // «Failed to load resource» nennt die Adresse nicht; fehlgeschlagene
      // Anfragen deshalb mit Adresse festhalten, die Konsolenzeile weglassen.
      page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text().slice(0, 160)) })
      page.on('requestfailed', (r) => errors.push(`Anfrage ${r.failure()?.errorText ?? ''}: ${r.url().slice(0, 120)}`))
      await openDemo(page)
      if (role === 'coach') await asCoach(page)
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
      const dir = `${OUT}/${role}-${theme}`
      mkdirSync(dir, { recursive: true })
      const rows: Row[] = []
      for (const pattern of ROUTES.filter((p) => role === 'athlete' || COACH(p))) {
        errors.length = 0
        let url: string | null = null
        try {
          url = await resolve(page, pattern)
        } catch { url = null }
        if (!url) {
          rows.push({ pattern, role, theme, url: null, landed: '', h1: '', overflow: 0, errors: [], shot: null })
          continue
        }
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded' })
          await page.locator('main h1, [role="dialog"] h2, h1').first().waitFor({ timeout: 6_000 }).catch(() => undefined)
          await page.evaluate(() => document.fonts.ready)
          await page.waitForTimeout(500)
          const info = await page.evaluate(() => ({
            landed: location.pathname + location.search,
            h1: (document.querySelector('main h1') ?? document.querySelector('h1'))?.textContent?.trim().slice(0, 80) ?? '',
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            // breitestes Element jenseits des rechten Rands, für die Ursachensuche
            wide: [...document.querySelectorAll('main *')]
              .map((e) => ({ e, r: e.getBoundingClientRect().right }))
              .filter((x) => x.r > document.documentElement.clientWidth + 1)
              .sort((a, b) => a.r - b.r)
              .slice(0, 1)
              .map((x) => `${x.e.tagName.toLowerCase()}.${String(x.e.className).slice(0, 80)}`)[0] ?? '',
            theme: document.documentElement.getAttribute('data-theme'),
          }))
          const name = pattern.replace(/[/:]+/g, '_').replace(/^_|_$/g, '') || 'start'
          const shot = `${dir}/${name}.png`
          await page.screenshot({ path: shot, scale: 'css' })
          rows.push({ pattern, role, theme: info.theme ?? theme, url, landed: info.landed, h1: info.h1, overflow: info.overflow, wide: info.wide, errors: [...errors], shot })
        } catch (e) {
          rows.push({ pattern, role, theme, url, landed: 'Fehler', h1: String(e).slice(0, 120), overflow: 0, errors: [...errors], shot: null })
        }
      }
      writeFileSync(`${dir}/ergebnis.json`, JSON.stringify(rows, null, 1))
    })
  }
}
