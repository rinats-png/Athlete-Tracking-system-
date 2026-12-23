import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { CLOCK_FORMATS, CLOCK_TIMERS, NAMED_PRESETS } from '../src/data/clockFormats'
import { methodSelectable } from '../src/domain/methodClass'

/**
 * Methoden 17, 20 und 63: freies Werkzeug, Studienprotokoll und automatische
 * Empfehlung bleiben getrennt (docs/training/EBENEN-17-20-63.md).
 */
const IDS = ['steady_60_60', 'sprints_30m', 'kick_bursts']
const FORMATS = [...NAMED_PRESETS, ...CLOCK_FORMATS]
const SRC = fileURLToPath(new URL('../src/', import.meta.url))
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]))

test('Empfehlung: ausser dem Vorlagenkatalog und den Texten nennt kein Teil der App eine der drei Vorlagen', () => {
  const hits = files(SRC)
    .filter((f) => !relative(SRC, f).startsWith('i18n') && /\.(ts|tsx|json)$/.test(f))
    .filter((f) => new RegExp(IDS.join('|')).test(readFileSync(f, 'utf8')))
    .map((f) => relative(SRC, f))
  expect(hits).toEqual(['data/clockFormats.ts'])
})

test('Studienprotokoll: 17 und 20 nur mit Startsperre, 63 ausserhalb der Vorschau nicht wählbar', () => {
  const state = IDS.map((id) => {
    const f = FORMATS.find((x) => x.id === id)!
    return [id, methodSelectable(f.klass, 'off', f.released === true && f.guard != null), f.guard != null, f.sources.length > 0]
  })
  expect(state).toEqual([['steady_60_60', true, true, true], ['sprints_30m', true, true, true], ['kick_bursts', false, false, true]])
})

test('Freies Werkzeug: die neutralen Zeitgeber tragen weder Studie noch Sperre', () => {
  for (const id of Object.keys(CLOCK_TIMERS)) expect(FORMATS.find((f) => f.id === id), id).toBeUndefined()
})
