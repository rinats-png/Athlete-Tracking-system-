/**
 * Wiederverwendbare Layoutprüfungen. Jede liefert die Befunde als Text; leer
 * heisst «nichts gefunden», nicht «abgenommen».
 *
 *   expect(await verdeckteZiele(page)).toEqual([])
 *
 * `ausser` nimmt CSS-Selektoren für begründete Ausnahmen (samt Inhalt).
 */
import type { Page } from '@playwright/test'

export type Optionen = { wurzel?: string; ausser?: string[] }

const ZIELE =
  'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=option],[role=menuitem]'

/** Grundschrift vergrössern (130/150/200 %). */
export const schriftgroesse = (page: Page, prozent: number) => page.addStyleTag({ content: `html{font-size:${prozent}%!important}` })

/** Bildschirmtastatur nachstellen: der sichtbare Bereich wird niedriger (Emulation, kein Gerät). */
export async function bildschirmtastatur(page: Page, hoehe = 320) {
  const v = page.viewportSize()
  if (v) await page.setViewportSize({ width: v.width, height: v.height - hoehe })
}

/**
 * Trefferflächen, die etwas anderes überdeckt (elementFromPoint an fünf Punkten).
 *
 * `sicht`: an der jetzigen Rollposition, alles, dessen Mitte im Fenster liegt —
 * für feste Flächen über Feldern auf dem ersten Bild. Die Navigationsleiste, unter
 * der Inhalt normal durchrollt, lässt sich mit `ohneDecker: ['nav']` übergehen.
 * `erreichbar`: jedes Ziel wird erst in die Fenstermitte gerollt — was dann noch
 * verdeckt ist, kommt man gar nicht zu fassen. Danach steht die Seite wieder oben.
 */
export async function verdeckteZiele(page: Page, opt: Optionen & { lage?: 'sicht' | 'erreichbar'; ohneDecker?: string[] } = {}): Promise<string[]> {
  return page.evaluate(({ ziele, wurzel, ausser, lage, ohneDecker }) => {
    const name = (e: Element) =>
      `${e.tagName.toLowerCase()}${e.getAttribute('data-testid') ? `[${e.getAttribute('data-testid')}]` : ''} «${(e.getAttribute('aria-label') || (e as HTMLElement).innerText || e.getAttribute('name') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}»`
    const befunde: string[] = []
    for (const e of document.querySelector(wurzel)?.querySelectorAll<HTMLElement>(ziele) ?? []) {
      if (ausser && e.closest(ausser)) continue
      if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || (e as HTMLButtonElement).disabled || e.closest('[inert],[aria-hidden=true]')) continue
      if (lage === 'erreichbar') e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
      const r = e.getBoundingClientRect()
      // Nur für Vorleser (1×1 px) oder Skip-Link ausserhalb: keine Trefferfläche.
      if (r.width <= 1 || r.height <= 1) continue
      const mx = r.x + r.width / 2
      const my = r.y + r.height / 2
      if (mx < 0 || mx > innerWidth || my < 0 || my > innerHeight) {
        if (lage === 'erreichbar') befunde.push(`${name(e)} liegt nach dem Rollen ausserhalb des Fensters`)
        continue
      }
      const dx = r.width * 0.35
      const dy = r.height * 0.35
      const stoerer = new Set<Element>()
      for (const [x, y] of [[mx, my], [mx - dx, my - dy], [mx + dx, my - dy], [mx - dx, my + dy], [mx + dx, my + dy]]) {
        if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) continue
        const t = document.elementFromPoint(x, y)
        if (!t || t === e || e.contains(t) || t.contains(e) || [...((e as HTMLInputElement).labels ?? [])].some((l) => l.contains(t))) continue
        if (ohneDecker && t.closest(ohneDecker)) continue
        stoerer.add(t.closest('button,a,nav,footer,header,[role=dialog]') ?? t)
      }
      if (stoerer.size) befunde.push(`${name(e)} verdeckt von ${[...stoerer].map(name).join(', ')}`)
    }
    if (lage === 'erreichbar') window.scrollTo(0, 0)
    return befunde
  }, { ziele: ZIELE, wurzel: opt.wurzel ?? 'body', ausser: opt.ausser?.join(',') ?? '', lage: opt.lage ?? 'erreichbar', ohneDecker: opt.ohneDecker?.join(',') ?? '' })
}

/** Querscrollen der Seite und Elemente, die rechts oder links aus dem Fenster ragen. */
export async function querscrollen(page: Page, opt: Optionen = {}): Promise<string[]> {
  return page.evaluate(({ wurzel, ausser }) => {
    const breite = document.documentElement.clientWidth
    const zuviel = document.documentElement.scrollWidth - breite
    const befunde = zuviel > 0 ? [`Seite lässt sich um ${zuviel} px quer rollen`] : []
    // Was in einem eigenen Rollbereich oder beschnittenen Rahmen liegt, ist dort gewollt (Text prüft abgeschnitteneTexte).
    const eingefasst = (e: Element) => {
      for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement)
        if (getComputedStyle(p).overflowX !== 'visible') return true
      return false
    }
    const gemeldet: Element[] = []
    for (const e of document.querySelector(wurzel)?.querySelectorAll<HTMLElement>('*') ?? []) {
      if ((ausser && e.closest(ausser)) || gemeldet.some((g) => g.contains(e))) continue
      if (!e.checkVisibility({ checkVisibilityCSS: true })) continue
      const r = e.getBoundingClientRect()
      if (r.width <= 1 || (r.right <= breite + 1 && r.left >= -1) || r.right <= 0 || r.left >= breite || eingefasst(e)) continue
      gemeldet.push(e)
      befunde.push(`${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}]` : ''} ragt hinaus (${Math.round(r.left)}…${Math.round(r.right)} von ${breite} px)`)
    }
    return befunde
  }, { wurzel: opt.wurzel ?? 'body', ausser: opt.ausser?.join(',') ?? '' })
}

/** Texte, die durch Beschnitt, Auslassungspunkte oder Zeilenbegrenzung nicht ganz zu lesen sind. */
export async function abgeschnitteneTexte(page: Page, opt: Optionen = {}): Promise<string[]> {
  return page.evaluate(({ wurzel, ausser }) => {
    const befunde: string[] = []
    for (const e of document.querySelector(wurzel)?.querySelectorAll<HTMLElement>('*') ?? []) {
      if (ausser && e.closest(ausser)) continue
      if (e.closest('[aria-hidden=true],svg,select') || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
      const texte = [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())
      if (!texte.length) continue
      const eigen = e.getBoundingClientRect()
      if (eigen.width <= 1 || eigen.height <= 1) continue
      const bereich = document.createRange()
      const rechtecke = texte.flatMap((n) => { bereich.selectNodeContents(n); return [...bereich.getClientRects()] })
      // Vom Text nach oben: der erste beschneidende Rahmen entscheidet; Rollbereiche sind kein Verlust.
      for (let p: HTMLElement | null = e; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p)
        const x = s.overflowX === 'hidden' || s.overflowX === 'clip'
        const y = s.overflowY === 'hidden' || s.overflowY === 'clip'
        const rollt = /auto|scroll/.test(s.overflowX + s.overflowY)
        const b = p.getBoundingClientRect()
        if ((x && rechtecke.some((r) => r.right > b.right + 1.5 || r.left < b.left - 1.5)) || (y && rechtecke.some((r) => r.bottom > b.bottom + 2 || r.top < b.top - 2))) {
          befunde.push(`«${texte.map((n) => n.textContent?.trim()).join(' ').slice(0, 60)}»`)
          break
        }
        if (rollt) break
      }
    }
    return befunde
  }, { wurzel: opt.wurzel ?? 'body', ausser: opt.ausser?.join(',') ?? '' })
}

/** Wörter, die ohne Trennstrich im Wort auf zwei Zeilen fallen (z. B. Namen bei grosser Schrift). */
export async function zerbrocheneWoerter(page: Page, opt: Optionen = {}): Promise<string[]> {
  return page.evaluate(({ wurzel, ausser }) => {
    const befunde: string[] = []
    const bereich = document.createRange()
    for (const w of document.querySelectorAll(wurzel)) {
      const lauf = document.createTreeWalker(w, NodeFilter.SHOW_TEXT)
      for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
        const e = n.parentElement
        if (!e || (ausser && e.closest(ausser)) || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
        if (e.getBoundingClientRect().width <= 1) continue
        for (const m of (n.textContent ?? '').matchAll(/[\p{L}\p{N}]{2,}/gu)) {
          bereich.setStart(n, m.index)
          bereich.setEnd(n, m.index + m[0].length)
          const oben = new Set([...bereich.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
          if (oben.size > 1) befunde.push(`«${m[0]}» auf ${oben.size} Zeilen`)
        }
      }
    }
    return befunde
  }, { wurzel: opt.wurzel ?? 'body', ausser: opt.ausser?.join(',') ?? '' })
}

/**
 * Ziele unter `min` × `min` CSS-Pixeln. Links mitten im Fliesstext sind
 * ausgenommen; bei Feldern zählt die Beschriftung mit, wenn man sie antippen kann.
 */
export async function zuKleineZiele(page: Page, opt: Optionen & { min?: number } = {}): Promise<string[]> {
  return page.evaluate(({ ziele, wurzel, ausser, min }) => {
    const befunde: string[] = []
    for (const e of document.querySelector(wurzel)?.querySelectorAll<HTMLElement>(ziele) ?? []) {
      if (ausser && e.closest(ausser)) continue
      if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || (e as HTMLButtonElement).disabled || e.closest('[inert],[aria-hidden=true]')) continue
      let r = e.getBoundingClientRect()
      if (r.width <= 1 || r.height <= 1) continue
      if (e.tagName === 'A' && getComputedStyle(e).display === 'inline' && [...(e.parentElement?.childNodes ?? [])].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) continue
      for (const l of (e as HTMLInputElement).labels ?? []) {
        const b = l.getBoundingClientRect()
        if (b.width * b.height > r.width * r.height) r = b
      }
      if (r.width < min - 0.5 || r.height < min - 0.5)
        befunde.push(`${e.tagName.toLowerCase()}${e.dataset.testid ? `[${e.dataset.testid}]` : ''} «${(e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 40)}» ${Math.round(r.width)}×${Math.round(r.height)} px`)
    }
    return befunde
  }, { ziele: ZIELE, wurzel: opt.wurzel ?? 'body', ausser: opt.ausser?.join(',') ?? '', min: opt.min ?? 44 })
}
