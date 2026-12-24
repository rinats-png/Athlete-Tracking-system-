/** Selbsttest der Layout-Helfer an einer Seite mit bekannten Fehlern; braucht keinen App-Stand. */
import { expect, test } from '@playwright/test'
import { abgeschnitteneTexte, querscrollen, verdeckteZiele, zerbrocheneWoerter, zuKleineZiele } from './layoutPruefung'

const seite = (body: string) => `<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px sans-serif}button,input{min-height:48px;min-width:48px}</style>${body}`

test.use({ viewport: { width: 390, height: 600 } })

test('saubere Seite: keine Befunde', async ({ page }) => {
  await page.setContent(seite('<label>Name <input></label><p>Ein <a href="#x">Link</a> im Text.</p><div style="height:900px"></div><button>Unten</button><div style="overflow-x:auto"><div style="width:800px">breit, rollbar</div></div>'))
  expect(await verdeckteZiele(page)).toEqual([])
  expect(await verdeckteZiele(page, { lage: 'sicht' })).toEqual([])
  expect(await querscrollen(page)).toEqual([])
  expect(await abgeschnitteneTexte(page)).toEqual([])
  expect(await zerbrocheneWoerter(page)).toEqual([])
  expect(await zuKleineZiele(page)).toEqual([])
})

test('feste Taste über dem Feld', async ({ page }) => {
  // Unten festgeklemmt und ohne Rollweg: das Feld ist nie zu fassen.
  await page.setContent(seite('<div style="height:520px"></div><input data-testid="reps" style="display:block;width:200px"><button style="position:fixed;bottom:0;left:0;right:0;height:120px">Satz bestätigen</button>'))
  for (const lage of ['sicht', 'erreichbar'] as const) expect((await verdeckteZiele(page, { lage })).join()).toContain('input[reps]')
})

test('quer, abgeschnitten, zerbrochen, zu klein', async ({ page }) => {
  await page.setContent(seite('<div style="width:500px">zu breit</div><div style="width:80px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Kniebeuge mit Langhantel</div><div style="width:60px;overflow-wrap:anywhere" id="n">Brandtstetter</div><button style="min-width:0;min-height:0;width:30px;height:30px">x</button>'))
  expect((await querscrollen(page)).join()).toContain('quer')
  expect(await abgeschnitteneTexte(page)).toEqual(['«Kniebeuge mit Langhantel»'])
  expect((await zerbrocheneWoerter(page, { wurzel: '#n' })).join()).toContain('Brandtstetter')
  expect((await zuKleineZiele(page)).join()).toContain('30×30')
})
