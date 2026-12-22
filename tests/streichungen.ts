import { expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

/**
 * Gemeinsames Gerüst für gestrichene Aussagen in Inhaltstexten: verbotene
 * Wendungen über Quelldaten und alle acht Sprachen, und jeder neue Text ist
 * in allen Sprachen übersetzt.
 */
export const INHALTSSPRACHEN = ['es', 'fr', 'nl', 'sv', 'da', 'nb'] as const
export const SPRACHEN = ['de', 'en', ...INHALTSSPRACHEN] as const
export type Sprache = (typeof SPRACHEN)[number]

export interface Text { de: string; en: string }

const lies = <T>(pfad: string): T => JSON.parse(readFileSync(new URL(`../src/i18n/${pfad}`, import.meta.url), 'utf-8')) as T

/** Inhaltstabelle einer Sprache (en: Export mit { en, de } je Schlüssel). */
export const inhalte = (sprache: string) => lies<Record<string, string | Text>>(`content/${sprache}.json`)

/** Alle { de, en }-Paare unter den übergebenen Datenwurzeln, wie in `scripts/exportContent.ts`. */
export function texte(...wurzeln: unknown[]): Text[] {
  const gefunden: Text[] = []
  const besucht = new WeakSet<object>()
  const gehe = (node: unknown): void => {
    if (!node || typeof node !== 'object' || besucht.has(node)) return
    besucht.add(node)
    if (node instanceof Map) return node.forEach(gehe)
    const o = node as Record<string, unknown>
    if (typeof o.de === 'string' && typeof o.en === 'string') return void gefunden.push(o as unknown as Text)
    Object.values(o).forEach(gehe)
  }
  wurzeln.forEach(gehe)
  return gefunden
}

/** Keine der Wendungen steht in den Quelldaten oder in einer Inhaltstabelle. */
export function pruefeVerboten(quelle: Text[], verboten: Partial<Record<Sprache, string[]>>) {
  for (const sprache of SPRACHEN) {
    const wendungen = verboten[sprache]
    expect(wendungen?.length, `Wendungen für ${sprache}`).toBeGreaterThan(0)
    const alle =
      sprache === 'de' ? [...quelle.map((t) => t.de), ...Object.values(inhalte('en') as Record<string, Text>).map((t) => t.de)]
      : sprache === 'en' ? [...quelle.map((t) => t.en), ...Object.keys(inhalte('en'))]
      : (Object.values(inhalte(sprache)) as string[])
    for (const wendung of wendungen!) {
      expect.soft(alle.filter((s) => s.includes(wendung)), `${sprache}: «${wendung}»`).toEqual([])
    }
  }
}

/** Jeder neue deutsche Text steht in den Quelldaten und ist in allen Sprachen übersetzt. */
export function pruefeUebersetzt(quelle: Text[], neu: string[]) {
  const en = inhalte('en')
  for (const de of neu) {
    const treffer = quelle.filter((t) => t.de.includes(de))
    expect(treffer.length, `Quelltext «${de}»`).toBeGreaterThan(0)
    for (const t of treffer) {
      expect(en[t.en], `content/en.json: ${t.en}`).toEqual({ en: t.en, de: t.de })
      for (const sprache of INHALTSSPRACHEN) {
        const uebersetzt = inhalte(sprache)[t.en]
        expect(typeof uebersetzt === 'string' && uebersetzt.trim() !== '' && uebersetzt !== t.en, `${sprache}: ${t.en}`).toBe(true)
      }
    }
  }
}
