import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { PATCHED_GET_NEW_ID, reuseGlIds } from '../scripts/mediapipeGl'

/**
 * Speicherwachstum der Videoanalyse (docs/r12/performance.md §13): Das
 * Ladeskript der Erkennung vergibt frei gewordene GL-Nummern wieder. Ohne Seite;
 * die Messung im Browser steht in `tests/r12Belastung.spec.ts`.
 */
const loader = readFileSync('node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', 'utf8')

type Table = unknown[]
/** Die ersetzte Funktion allein, mit eigenem `GL.counter`. */
function idGiver() {
  const GL = { counter: 1 } as { counter: number; getNewId(table: Table): number }
  GL.getNewId = (new Function('GL', `return ({\n${PATCHED_GET_NEW_ID}\n}).getNewId`) as (gl: unknown) => (table: Table) => number)(GL)
  return GL
}

test.describe('GL-Nummern der Erkennung', () => {
  test('die Stelle in der installierten Bibliothek passt; sonst bricht der Bau ab', () => {
    const patched = reuseGlIds(loader)
    expect(patched).toContain(PATCHED_GET_NEW_ID)
    expect(patched).not.toContain('var ret = GL.counter++')
    expect(() => reuseGlIds(patched)).toThrow('0-mal')
    expect(() => reuseGlIds(loader + loader)).toThrow('2-mal')
  })

  test('das ausgelieferte Ladeskript ist das geänderte', () => {
    // `copyMediapipe` (vite.config.ts) legt es bei jedem Start und Bau ab.
    test.skip(!process.env.KYDON_DIST, 'nur gegen einen fertigen Prüfbau')
    expect(readFileSync(`${process.env.KYDON_DIST}/mediapipe/vision_wasm_internal.js`, 'utf8')).toBe(reuseGlIds(loader))
  })

  test('Anlegen und Löschen je Bild: die Tabellen wachsen nicht', () => {
    const GL = idGiver()
    const tables: Table[] = [[], [], []]
    for (let frame = 0; frame < 10_000; frame++) {
      for (const t of tables) {
        const id = GL.getNewId(t)
        t[id] = {}
        t[id] = null
      }
    }
    for (const t of tables) expect(t.length).toBe(2)
  })

  test('lebende Nummern werden nie doppelt vergeben, 0 nie, `counter` liegt darüber', () => {
    const GL = idGiver()
    const t: Table = []
    // Wie `glBindBuffer`: eine Nummer ohne die Funktion belegt.
    t[3] = 'fremd'
    const ids = [0, 1, 2, 3].map((i) => {
      const id = GL.getNewId(t)
      t[id] = { i }
      return id
    })
    expect(ids).toEqual([1, 2, 4, 5])
    t[2] = null
    expect(GL.getNewId(t)).toBe(2)
    // Programmnummern prüft die Bibliothek gegen `GL.counter`.
    expect(GL.counter).toBeGreaterThan(Math.max(...ids))
  })
})
