import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo, openGuest, profileEntry } from './helpers'

/**
 * Das Designsystem «Performance OS».
 *
 * Diese Fälle sichern die Festlegungen, die man beim Umbauen am leichtesten
 * verliert: dass die Farbwelt unverändert bleibt, dass der Orb eine
 * fehlende Referenz nicht als schlechte Leistung zeichnet, dass die
 * Referenzachse der Richtung des Tests folgt, und dass sich alles bei
 * `prefers-reduced-motion` beruhigt.
 */

const theme = () => readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf-8')

test.describe('Farbwelt nach den Referenzen 63461 und 63462', () => {
  test('die gedruckten Grundfarben beider Tafeln stehen im System', () => {
    const css = theme()
    // Hell (63461): Green, Amber, Red, Sand, Stone, Ink.
    // Dunkel (63462): Bordeaux, Graphit, Mushroom, Gelb, Grün.
    for (const hex of ['#16A34A', '#F59E0B', '#EF4444', '#F6F4F0', '#E7E5E1', '#0F172A', '#7A3E4E', '#1F2126', '#A89A8E', '#FFC43D', '#22C55E']) {
      expect(css, `${hex} fehlt`).toContain(hex)
    }
  })

  test('der Schatten ist warm getönt, keine erfundene Grauabstufung', () => {
    expect(theme()).toContain('--shadow-hue: 42 37 29')
  })

  for (const mode of ['light', 'dark'] as const) {
    test(`angewandte Rollen im Modus ${mode}`, async ({ page }) => {
      await openGuest(page)
      await page.evaluate((m) => localStorage.setItem('kydon.theme', m), mode)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
      const roles = await page.evaluate(() => {
        const cs = getComputedStyle(document.documentElement)
        const probe = document.createElement('div')
        document.body.appendChild(probe)
        const rgb = (v: string) => { probe.style.color = v; return getComputedStyle(probe).color }
        const out = { plane: rgb(cs.getPropertyValue('--plane')), ink: rgb(cs.getPropertyValue('--ink')), green: rgb(cs.getPropertyValue('--k-green')), body: getComputedStyle(document.body).backgroundColor, font: getComputedStyle(document.body).fontFamily }
        probe.remove()
        return out
      })
      if (mode === 'light') {
        expect(roles.plane).toBe('rgb(246, 244, 240)')
        expect(roles.ink).toBe('rgb(15, 23, 42)')
        expect(roles.green).toBe('rgb(22, 163, 74)')
      } else {
        expect(roles.plane).toBe('rgb(31, 33, 38)')
        expect(roles.ink).toBe('rgb(246, 244, 240)')
        expect(roles.green).toBe('rgb(34, 197, 94)')
      }
      expect(roles.body, 'der Grund ist die Fläche des Modus').toBe(roles.plane)
      expect(roles.font).toMatch(/Inter/)
    })
  }
})

test.describe('Tiefe und Bewegung', () => {
  test('es gibt genau drei Elevationsstufen', () => {
    const css = theme()
    for (const step of ['--elev-1:', '--elev-2:', '--elev-3:']) {
      expect(css).toContain(step)
    }
    expect(css.includes('--elev-4:'), 'vier Stufen wären keine Ordnung mehr').toBe(false)
  })

  test('reduzierte Bewegung wird global respektiert', () => {
    expect(theme()).toContain('prefers-reduced-motion: reduce')
  })

  test('bei reduzierter Bewegung steht der Orb still und zeigt den Wert sofort', async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await openDemo(page)
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })

    const orb = page.getByRole('img', { name: /Leistungsprofil als Form/ })
    await expect(orb).toBeVisible()
    // Zwei Messungen der Form im Abstand: ohne Bewegung sind sie gleich.
    const path = page.locator('svg path').first()
    const first = await path.getAttribute('d')
    await page.waitForTimeout(400)
    expect(await path.getAttribute('d'), 'die Atmung muss stillstehen').toBe(first)
    await context.close()
  })
})

test.describe('Performance Orb', () => {
  test('er trägt seine Abdeckung als Beschriftung, nicht nur die Zahl', async ({ page }) => {
    await openDemo(page)
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
    const orb = page.getByRole('img', { name: /Leistungsprofil als Form/ })
    const label = await orb.getAttribute('aria-label')
    expect(label, 'sonst wäre die Zahl für Screenreader eine Behauptung').toMatch(
      /von \d+ Achsen mit belegter Referenz|belegte Achsen/,
    )
  })

  test('ohne Messungen erscheint er gar nicht — statt als leere Form', async ({ page }) => {
    await openGuest(page)
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('img', { name: /Leistungsprofil als Form/ })).toHaveCount(0)
  })

  /*
   * Die Zusage des Bauteils: «Der Abstand jedes Knotens vom Mittelpunkt IST
   * sein Wert.» Sie galt nicht: die Kurve lief über die MITTELPUNKTE
   * zwischen den Knoten, und bei einem Profil mit einer starken und vier
   * unbelegten Achsen — dem Regelfall am Anfang — erreichte sie den starken
   * Knoten nie. Der Punkt schwebte sichtbar neben der Fläche.
   */
  test('die Form läuft durch jeden Knoten, nicht daran vorbei', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await openDemo(page)
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
    await page.getByRole('img', { name: /Leistungsprofil als Form/ }).waitFor()

    const offPath = await page.evaluate(() => {
      const svg = document.querySelector('svg[role="img"]')!
      const path = svg.querySelector('path') as SVGPathElement
      return [...svg.querySelectorAll('[data-orb-node]')]
        .filter((node) => {
          const point = new DOMPoint(
            Number(node.getAttribute('cx')),
            Number(node.getAttribute('cy')),
          )
          return !path.isPointInStroke(point)
        })
        .map((node) => node.getAttribute('data-orb-node'))
    })
    expect(offPath, 'diese Knoten liegen nicht auf der Umrisslinie').toEqual([])
    await context.close()
  })

  /*
   * Die Beschriftungen hingen früher am Knoten und wanderten mit kleinem
   * Wert nach innen — dort schoben sie sich übereinander und über den Text
   * in der Mitte. Jetzt liegen sie auf einem festen Ring; dieser Fall hält
   * fest, dass sie einander nicht mehr berühren.
   */
  test('die Achsenbeschriftungen überlappen einander nicht', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await openDemo(page)
    await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
    await page.getByRole('img', { name: /Leistungsprofil als Form/ }).waitFor()

    const collisions = await page.evaluate(() => {
      const labels = [...document.querySelectorAll('[data-orb-label]')] as SVGTextElement[]
      const boxes = labels.map((el) => ({
        name: el.getAttribute('data-orb-label')!,
        box: el.getBBox(),
      }))
      const hits: string[] = []
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].box
          const b = boxes[j].box
          const overlaps =
            a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
          if (overlaps) hits.push(`${boxes[i].name} / ${boxes[j].name}`)
        }
      }
      return hits
    })
    expect(collisions, 'diese Beschriftungen liegen übereinander').toEqual([])
    await context.close()
  })

  /*
   * «Kampfausdauer» ragte links, «Schnellkraft» rechts über die Zeichenfläche
   * und wurde abgeschnitten. Jede Beschriftung liegt ganz in der Fläche — auch
   * in den Sprachen mit den längsten Wörtern.
   */
  for (const lang of ['de', 'fr', 'nl'] as const) {
    test(`keine Achsenbeschriftung wird am Rand abgeschnitten (${lang})`, async ({ browser }) => {
      const context = await browser.newContext({ reducedMotion: 'reduce' })
      const page = await context.newPage()
      await openDemo(page)
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await page.goto('/uebersicht', { waitUntil: 'domcontentloaded' })
      await page.locator('[data-orb-label]').first().waitFor()
      await page.waitForTimeout(300)
      const cut = await page.evaluate(() => {
        const svg = document.querySelector('[data-orb-label]')!.closest('svg')!
        const vb = svg.viewBox.baseVal
        return [...svg.querySelectorAll<SVGTextElement>('[data-orb-label]')]
          .map((el) => ({ name: el.textContent ?? '', b: el.getBBox() }))
          .filter(({ b }) => b.x < vb.x || b.x + b.width > vb.x + vb.width)
          .map(({ name }) => name)
      })
      expect(cut, 'diese Beschriftungen ragen über die Zeichenfläche').toEqual([])
      await context.close()
    })
  }
})

/**
 * Die schwebende Leiste ist der Weg auf Touch-Geräten. Ab `lg` übernimmt die
 * Kopfzeile — dort gibt es sie bewusst nicht, und diese Fälle überspringen
 * sich selbst, statt eine Leiste zu verlangen, die es nicht geben soll.
 */
async function floatingNav(page: import('@playwright/test').Page) {
  // Kopfzeile und Leiste tragen dieselbe Beschriftung. Unterschieden wird
  // über das, was die schwebende Leiste ausmacht: sie ist `fixed`. Nach
  // Sichtbarkeit allein zu gehen griff auf dem Desktop die Kopfzeile ab.
  const navs = page.getByRole('navigation', { name: 'Hauptnavigation' })
  for (let i = 0; i < (await navs.count()); i++) {
    const candidate = navs.nth(i)
    if (!(await candidate.isVisible())) continue
    const fixed = await candidate.evaluate((el) => getComputedStyle(el).position === 'fixed')
    if (fixed) return candidate
  }
  return null
}

test.describe('Schwebende Navigation', () => {
  test('Dock nach Vorlage: Übersicht, Messen, Plus, Leistungsprofil, Entwickeln — Plus in der Mitte, aktiver Eintrag markiert, Antippen wechselt', async ({ page }) => {
    await openDemo(page)
    const nav = await floatingNav(page)
    test.skip(nav == null, 'ab lg trägt die Kopfzeile die Navigation')

    const buttons = nav!.getByRole('button')
    await expect(buttons).toHaveCount(5)
    const plan = ['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? '')
    const names = await buttons.evaluateAll((els) => els.map((el) => (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\u00ad/g, '')))
    expect(names).toEqual(['Übersicht', 'Messen', 'Schnellaktionen öffnen', 'Leistungsprofil', plan ? 'Entwickeln' : 'Profil'])
    // Treffflächen mindestens 44 px und überlappungsfrei.
    const boxes = await buttons.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right, r.width, r.height] }))
    for (const [, , w, h] of boxes) expect(Math.min(w, h)).toBeGreaterThanOrEqual(43.5)
    for (let i = 1; i < boxes.length; i++) expect(boxes[i][0] + 0.5).toBeGreaterThanOrEqual(boxes[i - 1][1])
    // Plus in der Mitte des Docks.
    const dock = (await page.getByTestId('nav-dock').boundingBox())!
    const mid = (boxes[2][0] + boxes[2][1]) / 2
    expect(Math.abs(mid - (dock.x + dock.width / 2)), 'Plus sitzt mittig').toBeLessThan(6)

    await expect(nav!.getByRole('button', { name: 'Übersicht' })).toHaveAttribute('aria-current', 'page')
    await profileEntry(page).click()
    await expect(page).toHaveURL(/\/profil$/)
    await expect(profileEntry(page)).toHaveAttribute('aria-current', 'page')
    // Vom Profil direkt zu allen weiteren Bereichen.
    await page.getByTestId('profile-more').getByRole('link').click()
    await expect(page).toHaveURL(/\/mehr$/)
    await expect(profileEntry(page), 'Mehr gehört zum Profil').toHaveAttribute('aria-current', 'page')
  })

  test('was nicht mehr im Dock steht, bleibt erreichbar: Plus führt zur Diagnose, Mehr zu Plan, Tagebuch, Belastung, Gesundheit, Freigaben', async ({ page }) => {
    await openDemo(page)
    const nav = await floatingNav(page)
    test.skip(nav == null, 'ab lg trägt die Kopfzeile die Navigation')
    await page.getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
    await page.getByRole('button', { name: 'Test durchführen' }).click()
    await expect(page).toHaveURL(/\/diagnostik$/)
    await expect(nav!.locator('[aria-current="page"]'), 'Diagnostik gehört zu «Messen»').toHaveAttribute('data-testid', 'dock-athleteTest')
    await page.goto('/mehr', { waitUntil: 'domcontentloaded' })
    for (const to of ['/tagebuch', '/belastung', '/gesundheit', '/freigaben', '/diagnostik', '/tests']) {
      await expect(page.locator(`main a[href="${to}"]`), to).toHaveCount(1)
    }
  })

  test('bei «Bewegung reduzieren» wählt Antippen sofort', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openDemo(page)
    const nav = await floatingNav(page)
    test.skip(nav == null, 'ab lg trägt die Kopfzeile die Navigation')
    await nav!.getByRole('button', { name: 'Leistungsprofil' }).click()
    await expect(page).toHaveURL(/performance/, { timeout: 300 })
  })

  test('Ton: standardmäßig an, unter Mehr abschaltbar, bleibt nach dem Neuladen aus', async ({ page }) => {
    await openDemo(page)
    await page.goto('/mehr', { waitUntil: 'domcontentloaded' })
    const sw = page.getByTestId('nav-sound')
    await expect(sw).toBeChecked()
    await sw.click()
    await expect(sw).not.toBeChecked()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('nav-sound')).not.toBeChecked()
    expect(await page.evaluate(() => localStorage.getItem('kydon.navSound'))).toBe('off')
  })
})

test.describe('Action Orb', () => {
  test('er öffnet einen Fächer mit beschrifteten Aktionen und schliesst auf Escape', async ({
    page,
  }) => {
    await openDemo(page)
    const orb = page.getByRole('button', { name: 'Schnellaktionen öffnen' })
    await expect(orb).toBeVisible()
    await orb.click()

    // Beschriftet, nicht nur Symbol: ein Symbolfächer ist beim ersten Mal
    // ein Rätsel.
    await expect(page.getByRole('button', { name: 'Test durchführen' })).toBeVisible()
    await expect(page.getByTestId('orb-timer').filter({ visible: true })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Test durchführen' })).toBeHidden()
  })

  test('er sitzt in der Mitte des Docks, innerhalb der Leiste', async ({ page }) => {
    await openDemo(page)
    const nav = await floatingNav(page)
    test.skip(nav == null, 'ab lg sitzt er in der Kopfzeile')
    const orbBox = (await page.getByRole('button', { name: 'Schnellaktionen öffnen' }).boundingBox())!
    const dock = (await page.getByTestId('nav-dock').boundingBox())!
    expect(orbBox.y).toBeGreaterThanOrEqual(dock.y - 1)
    expect(orbBox.y + orbBox.height).toBeLessThanOrEqual(dock.y + dock.height + 1)
    expect(Math.abs(orbBox.x + orbBox.width / 2 - (dock.x + dock.width / 2))).toBeLessThan(6)
  })

  test('er überdeckt keinen Inhalt der Seite, auch nicht beim Scrollen', async ({ page }) => {
    await openDemo(page)
    const nav = await floatingNav(page)
    test.skip(nav == null, 'ab lg sitzt er in der Kopfzeile, ausserhalb des Inhalts')
    await page.goto('/suche?q=kraft', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('search-screen')).toBeVisible()
    // Das Dock ist deckendes Glas: was darunter durchläuft, stört die Symbole nicht.
    // Seit R6 liegt das Glas auf ::before (Weichzeichner isoliert vom Element,
    // damit das Dock kein Bezugsrahmen für position: fixed wird) — gemessen
    // wird die deckendere der beiden Ebenen.
    const alpha = await page.getByTestId('nav-dock').evaluate((e) => {
      const a = (c: string) => Number(c.match(/rgba?\(([^)]+)\)/)?.[1].split(',')[3] ?? (c.startsWith('rgb(') ? 1 : 0))
      return Math.max(a(getComputedStyle(e).backgroundColor), a(getComputedStyle(e, '::before').backgroundColor))
    })
    expect(alpha, 'das Dock ist nicht durchsichtig').toBeGreaterThanOrEqual(0.8)
    const dock = (await page.getByTestId('nav-dock').boundingBox())!
    // Ganz unten bleibt Platz: kein Treffer liegt unter dem Dock.
    await page.evaluate(() => window.scrollTo(0, 1e6))
    const last = await page.evaluate(() => {
      const items = [...document.querySelectorAll('main a, main button')].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0)
      return Math.max(...items.map((r) => r.bottom))
    })
    expect(last, 'letzter Inhalt endet über dem Dock').toBeLessThanOrEqual(dock.y)
  })
})

test.describe('Performance Journey', () => {
  test('sie zeigt Ereignisse, nicht jede Messung', async () => {
    const { journey, MAX_NODES } = await import('../src/domain/journey')
    const base = {
      testSlug: 'grip_strength',
      values: {},
      metrics: {},
      bodyWeightKg: null,
      ageYears: null,
      sex: null,
      assessmentId: null,
      attempts: [],
      attemptSelection: null,
      context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
      photo: null,
    }
    // Zwanzig Messungen, jede besser als die vorige: zwanzig Bestwerte.
    const results = Array.from({ length: 20 }, (_, i) => ({
      ...base,
      id: `r${i}`,
      performedAt: new Date(Date.UTC(2026, 0, 5 + i * 14)).toISOString(),
      score: 40 + i,
      createdAt: '2026-01-01T00:00:00.000Z',
    }))
    const nodes = journey(results as never, [])
    expect(nodes.length, 'eine Achse mit zwanzig Punkten ist eine Liste').toBeLessThanOrEqual(
      MAX_NODES,
    )
    expect(nodes[0].kind, 'der Anfang bleibt immer stehen').toBe('start')
    expect(nodes[nodes.length - 1].kind).toBe('now')
  })

  test('die allererste Messung ist ein Anfang, kein Bestwert', async () => {
    const { journey } = await import('../src/domain/journey')
    const one = [
      {
        id: 'r0',
        testSlug: 'grip_strength',
        performedAt: '2026-02-01T10:00:00.000Z',
        values: {},
        metrics: {},
        score: 50,
        bodyWeightKg: null,
        ageYears: null,
        sex: null,
        assessmentId: null,
        attempts: [],
        attemptSelection: null,
        context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
        photo: null,
        createdAt: '2026-02-01T10:00:00.000Z',
      },
    ]
    const nodes = journey(one as never, [])
    expect(nodes.filter((n) => n.kind === 'personal_best')).toHaveLength(0)
  })

  test('ohne Messungen gibt es keine Journey statt einer leeren Achse', async () => {
    const { journey } = await import('../src/domain/journey')
    expect(journey([], [])).toHaveLength(0)
  })

  test('im Verlauf steht sie vor den Zahlen', async ({ page }) => {
    await openDemo(page)
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Deine Journey')).toBeVisible()
    await expect(page.locator('main').getByText('Heute').first()).toBeVisible()
  })
})

test('Leiste: jeder Eintrag führt auf seine eigene Adresse, für Athlet und Trainer', async () => {
  const { dockItemsFor, pathForNavKey } = await import('../src/features/dashboard/BottomNav')
  for (const role of ['solo', 'coach'] as const) {
    const items = dockItemsFor(role)
    for (const item of items) expect(pathForNavKey(item.key), `${role} ${item.key}`).toBe(item.path)
    expect(new Set(items.map((i) => i.path)).size, `${role}: keine Adresse doppelt`).toBe(items.length)
    expect(items).toHaveLength(4)
    expect(items.at(-1)!.path, 'Profil rechts, mit Zugang zu Mehr').toBe('/profil')
    expect(items.at(-1)!.alsoMatches).toContain('/mehr')
  }
})

test.describe('Aktionsfläche als Verlauf', () => {
  /*
   * --k-action ist ein Verlauf, keine Farbe. Als background-color gesetzt
   * (bg-[var(--k-action)]) ist er ungültig und die Fläche durchsichtig — die
   * gewählte Stufe einer Skala sah dann aus wie keine, im Dunkeln stand
   * dunkle Schrift auf dunklem Glas.
   */
  for (const scheme of ['light', 'dark'] as const) {
    test(`die gewählte Stufe der Tagebuchskala trägt den Verlauf (${scheme})`, async ({ page }) => {
      await openDemo(page)
      await page.emulateMedia({ colorScheme: scheme })
      await page.evaluate((s) => localStorage.setItem('kydon.theme', s), scheme)
      await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
      const step = page.getByTestId('diary-focus').getByRole('radio', { name: /: 3$/ })
      if ((await step.getAttribute('aria-checked')) !== 'true') await step.click()
      await expect(step).toHaveAttribute('aria-checked', 'true')
      const bg = await step.evaluate((el) => getComputedStyle(el).backgroundImage)
      expect(bg).toContain('gradient')
    })
  }
})
