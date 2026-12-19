import { test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { openDemo } from '../tests/helpers'

/**
 * Beleglauf Barrierefreiheit und Glasleistung (docs/redesign.md, R7 Punkt 4).
 * Keine Prüfung mit Urteil — der Lauf misst und schreibt, was er gesehen hat,
 * nach <SHOTS>/*.json; Bilder nur, wo ein Mensch hinsehen muss (erzwungene
 * Farben, Textvergrößerung). Was echte Geräte braucht (TalkBack/VoiceOver,
 * Grafikleistung eines Android-Telefons), misst dieser Lauf NICHT.
 *
 *  1. Struktur je fester Route: Zahl der H1, Bedienelemente ohne Namen,
 *     Bilder ohne alt-Attribut, Landmarken (main, banner, nav).
 *  2. Tastatur: 30 × Tab auf Heute — erreicht, sichtbar markiert?
 *  3. Erzwungene Farben (forced-colors: active) auf sechs Routen.
 *  4. 200 % Zoom: 1280 × 800 bei 200 % = 640 × 400 CSS-Pixel, alle Routen.
 *  5. 200 % Text (Simulation): jede Schriftgröße verdoppelt, 390 px breit.
 *  6. Glas: Bildlauf bei vierfach gedrosselter CPU, Bildzeiten.
 *
 * Aufruf: SHOTS=design/redesign/r7/barriere npx playwright test -c playwright.mockups.config.ts mockups/r7-barriere.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'design/redesign/r7/barriere'
const ROUTES = readFileSync(new URL('../design/redesign/pruefung/routen.csv', import.meta.url), 'utf8')
  .replace(/^\uFEFF/, '')
  .split('\n')
  .slice(1)
  .map((l) => l.split(';')[0]?.replace(/"/g, ''))
  .filter((p): p is string => !!p && !p.includes(':') && !p.startsWith('/trainer') && p !== '/plan/zuweisen' && !p.startsWith('/admin'))
const KEY = ['/', '/woche', '/ernaehrung', '/training', '/diagnostik', '/profil']

async function settle(page: Page) {
  await page.locator('main h1, h1').first().waitFor({ timeout: 6_000 }).catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(350)
}

function save(name: string, data: unknown) {
  mkdirSync(OUT, { recursive: true })
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1))
}

const COACH = readFileSync(new URL('../design/redesign/pruefung/routen.csv', import.meta.url), 'utf8')
  .replace(/^\uFEFF/, '')
  .split('\n')
  .slice(1)
  .map((l) => l.split(';')[0]?.replace(/"/g, ''))
  .filter((p): p is string => !!p && !p.includes(':') && (p.startsWith('/trainer') || p === '/plan/zuweisen'))

/** Trainerbestand wie in tests/coachToday.spec.ts: Demo plus vier Athleten. */
async function asCoach(page: Page) {
  await openDemo(page)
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
  await page.reload({ waitUntil: 'domcontentloaded' })
}

for (const role of ['athlete', 'coach'] as const)
test(`Struktur je Route · ${role}`, async ({ page }) => {
  test.setTimeout(600_000)
  if (role === 'coach') await asCoach(page)
  else await openDemo(page)
  const rows = []
  for (const path of role === 'coach' ? ['/', ...COACH] : ROUTES) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await settle(page)
    rows.push({
      path,
      landed: new URL(page.url()).pathname,
      ...(await page.evaluate(() => {
        const vis = (e: Element) => {
          const r = e.getBoundingClientRect()
          const s = getComputedStyle(e)
          return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[aria-hidden="true"],[inert]')
        }
        const name = (e: Element) => {
          const by = e.getAttribute('aria-labelledby')
          const lab = (e as HTMLInputElement).labels?.[0]?.textContent
          return (
            e.getAttribute('aria-label') ||
            (by ? by.split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ') : '') ||
            lab ||
            (e as HTMLElement).innerText ||
            e.getAttribute('title') ||
            [...e.querySelectorAll('img[alt]')].map((i) => i.getAttribute('alt')).join(' ') ||
            (e as HTMLInputElement).placeholder ||
            ''
          ).trim()
        }
        const controls = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=tab]')].filter(vis)
        const h1 = [...document.querySelectorAll('h1')].filter(vis).map((h) => (h as HTMLElement).innerText.trim().slice(0, 40))
        return {
          h1,
          unnamed: controls.filter((c) => !name(c)).map((c) => `${c.tagName.toLowerCase()}${c.getAttribute('data-testid') ? '#' + c.getAttribute('data-testid') : ''}`),
          imgNoAlt: [...document.querySelectorAll('img:not([alt])')].filter(vis).map((i) => (i as HTMLImageElement).src.split('/').pop()),
          main: document.querySelectorAll('main').length,
          banner: document.querySelectorAll('header, [role=banner]').length,
          nav: [...document.querySelectorAll('nav')].filter(vis).length,
        }
      })),
    })
  }
  save(`struktur-${role}`, rows)
})

test('Tastatur und Fokus', async ({ page }) => {
  await openDemo(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await settle(page)
  const stops = []
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    stops.push(
      await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null
        if (!e || e === document.body) return { el: 'body', visible: false, ring: false }
        const s = getComputedStyle(e)
        const r = e.getBoundingClientRect()
        const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'
        return {
          el: `${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 30)}»`,
          visible: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight + 2000,
          ring,
          focusVisible: e.matches(':focus-visible'),
        }
      }),
    )
  }
  // Dialog: Schnellaktionen öffnen, mit Escape schließen — Fokus zurück auf den Auslöser?
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await settle(page)
  const orb = page.getByRole('button', { name: 'Schnellaktionen öffnen' }).filter({ visible: true }).first()
  await orb.focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  const opened = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.innerText?.slice(0, 30) ?? '')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  const back = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('aria-label') ?? (document.activeElement as HTMLElement | null)?.tagName)
  save('tastatur', { stops, orb: { focusAfterOpen: opened, focusAfterEscape: back } })
})

test('Erzwungene Farben', async ({ page }) => {
  await openDemo(page)
  const rows = []
  for (const t of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: t, forcedColors: 'active', reducedMotion: 'reduce' })
    await page.evaluate((x) => localStorage.setItem('kydon.theme', x), t)
    for (const path of KEY) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await settle(page)
      const name = `forced-${t}${path === '/' ? '-heute' : path.replace(/\//g, '-')}`
      await page.screenshot({ path: `${OUT}/${name}.png`, scale: 'css' })
      rows.push({ path, theme: t, overflow: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) })
    }
  }
  save('erzwungene-farben', rows)
})

test('200 % Zoom (640 × 400 CSS-Pixel)', async ({ page }) => {
  test.setTimeout(600_000)
  await page.setViewportSize({ width: 640, height: 400 })
  await openDemo(page)
  const rows = []
  for (const path of ROUTES) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await settle(page)
    rows.push({ path, overflow: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) })
  }
  save('zoom-200', rows)
  for (const path of ['/', '/woche']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await settle(page)
    await page.screenshot({ path: `${OUT}/zoom-200${path === '/' ? '-heute' : '-woche'}.png`, scale: 'css' })
  }
})

test('200 % Text (Simulation)', async ({ page }) => {
  test.setTimeout(300_000)
  await openDemo(page)
  const rows = []
  for (const path of KEY) {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await settle(page)
    // Jede berechnete Schriftgröße × 2 (wie die Schriftgrößen-Einstellung
    // eines Telefons; Chromium am Rechner kennt keine reine Textvergrößerung).
    const r = await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>('body *')]
      const sizes = all.map((e) => parseFloat(getComputedStyle(e).fontSize))
      all.forEach((e, i) => (e.style.fontSize = `${sizes[i] * 2}px`))
      return new Promise<{ overflow: number; clipped: string[] }>((res) =>
        requestAnimationFrame(() =>
          res({
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            clipped: all
              .filter((e) => {
                const s = getComputedStyle(e)
                return (s.overflowX === 'hidden' || s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && e.scrollWidth > e.clientWidth + 1 && e.innerText?.trim()
              })
              .slice(0, 12)
              .map((e) => `${e.tagName.toLowerCase()} «${e.innerText.trim().slice(0, 30)}»`),
          }),
        ),
      )
    })
    rows.push({ path, ...r })
    await page.screenshot({ path: `${OUT}/text-200${path === '/' ? '-heute' : path.replace(/\//g, '-')}.png`, scale: 'css' })
  }
  save('text-200', rows)
})

test('Glas: Bildlauf bei gedrosselter CPU', async ({ page }) => {
  await openDemo(page)
  const cdp = await page.context().newCDPSession(page)
  const rows = []
  for (const t of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: t })
    await page.evaluate((x) => localStorage.setItem('kydon.theme', x), t)
    for (const path of ['/', '/woche', '/ernaehrung']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await settle(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      const m = await page.evaluate(async () => {
        const blur = [...document.querySelectorAll('*')].filter((e) => {
          const s = getComputedStyle(e)
          const b = getComputedStyle(e, '::before')
          return (s.backdropFilter && s.backdropFilter !== 'none') || (b.backdropFilter && b.backdropFilter !== 'none')
        }).length
        const frames: number[] = []
        let last = performance.now()
        const end = last + 3000
        await new Promise<void>((res) => {
          const step = (now: number) => {
            frames.push(now - last)
            last = now
            window.scrollBy(0, 6)
            if (now < end) requestAnimationFrame(step)
            else res()
          }
          requestAnimationFrame(step)
        })
        const sorted = [...frames].sort((a, b) => a - b)
        return {
          backdropBlurElements: blur,
          frames: frames.length,
          avgMs: +(frames.reduce((a, b) => a + b, 0) / frames.length).toFixed(1),
          p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(1),
          over50ms: frames.filter((f) => f > 50).length,
        }
      })
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
      rows.push({ path, theme: t, ...m })
    }
  }
  save('glas-leistung', rows)
})
