import { expect, test } from '@playwright/test'
import { Geraet, KernServer } from './syncKern'
import { USER, filledStore } from './syncServer'
import { emptyAthlete, parseAthlete } from '../src/lib/store/schema'
import { printOf, stampEntries } from '../src/domain/entryStamps'
import { DOC_AREAS, SERIES_AREAS, isFieldArea, type Entry } from '../src/domain/syncRecords'

/**
 * Messergebnis, Trainingseinheit und alles Übrige, das als Ganzes verglichen wird, trägt eine Kennung je Datensatz
 * (`domain/entryStamps.ts`, ab Version 56).
 *
 * Beide kennen «alt». A ändert auf «anders» (oder löscht) und zurück auf «alt», daneben setzt C ohne Netz «neu». Ohne
 * Kennung sah das Konto für C unverändert aus, und «neu» galt ohne Frage. Verloren ging die bewusste Rückkehr zu «alt».
 */
type Person = NonNullable<ReturnType<Geraet['athlete']>>
type Liste = 'results' | 'workouts' | 'meals'
const NOW = '2026-12-05T08:00:00.000Z'
const ARTEN: Record<string, { liste: Liste; feld: string; fehlt?: object }> = {
  Messergebnis: { liste: 'results', feld: 'notes' },
  Trainingseinheit: { liste: 'workouts', feld: 'note' },
  Mahlzeit: { liste: 'meals', feld: 'note', fehlt: { id: 'm1', day: '2026-12-05', slot: 'snack', items: [], note: 'zuerst', createdAt: NOW, updatedAt: NOW } },
}
const eintraege = (x: Person, liste: Liste) => (x as unknown as Record<string, Entry[]>)[liste]

async function lage(art: { liste: Liste; feld: string; fehlt?: object }) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, filledStore())
  if (art.fehlt) a.edit('athlete-1', () => ({ [art.liste]: [art.fehlt] }) as never)
  const id = String(eintraege(a.athlete('athlete-1')!, art.liste)[0].id)
  const setze = (g: Geraet, w: string) => g.edit('athlete-1', (x) => ({ [art.liste]: eintraege(x as Person, art.liste).map((r) => (r.id === id ? { ...r, [art.feld]: w } : r)) }) as never)
  const loesche = (g: Geraet) => g.edit('athlete-1', (x) => ({ [art.liste]: eintraege(x as Person, art.liste).filter((r) => r.id !== id) }) as never)
  const lege = (g: Geraet, r: Entry) => g.edit('athlete-1', (x) => ({ [art.liste]: [...eintraege(x as Person, art.liste), r] }) as never)
  const zeile = (g: Geraet) => eintraege(g.athlete('athlete-1')!, art.liste).find((r) => r.id === id)
  const liest = (g: Geraet) => zeile(g)?.[art.feld]
  setze(a, 'alt')
  await a.sync()
  const c = await Geraet.neu(server)
  await c.sync()
  expect(liest(c), 'Ausgangslage').toBe('alt')
  return { server, a, c, setze, loesche, lege, zeile, liest }
}

for (const [name, art] of Object.entries(ARTEN)) {
  for (const weg of ['geändert', 'gelöscht'] as const)
    test(`${name} ${weg} und gleich wieder wie zuvor, daneben geändert: es wird gefragt, die Antwort gilt überall`, async () => {
      const { server, a, c, setze, loesche, lege, zeile, liest } = await lage(art)
      setze(c, 'neu')
      const vorher = zeile(a)!
      if (weg === 'geändert') setze(a, 'anders')
      else loesche(a)
      await a.sync()
      if (weg === 'geändert') setze(a, 'alt')
      else lege(a, vorher)
      await a.sync()
      for (const g of [c, a, c]) await g.sync()
      expect([a, c].some((g) => g.conflicts.length > 0), `im Konto steht ${String(liest(a))}`).toBe(true)
      expect([liest(a), liest(c)], 'bis zur Antwort behält jede Seite ihren Wert').toEqual(['alt', 'neu'])
      for (const f of c.conflicts) await c.decide(f, 'mine')
      for (const g of [c, a, c]) await g.sync()
      const d = await Geraet.neu(server)
      await d.sync()
      expect([a, c, d].map(liest)).toEqual(['neu', 'neu', 'neu'])
      expect([a, c, d].flatMap((g) => g.conflicts)).toEqual([])
    })

  test(`${name}: nur eine Seite ändert und setzt zurück: keine Frage`, async () => {
    const { a, c, setze, liest } = await lage(art)
    for (const w of ['anders', 'alt']) {
      setze(a, w)
      await a.sync()
    }
    for (const g of [c, a, c]) await g.sync()
    expect([a, c].map(liest)).toEqual(['alt', 'alt'])
    expect([a, c].flatMap((g) => g.conflicts)).toEqual([])
    setze(c, 'neu')
    for (const g of [c, a]) await g.sync()
    expect([a, c].map(liest)).toEqual(['neu', 'neu'])
  })

  test(`${name}: beide tragen zugleich dasselbe ein: keine Frage, und danach ist Ruhe`, async () => {
    const { a, c, setze, liest, zeile } = await lage(art)
    for (const g of [a, c]) setze(g, 'gleich')
    for (const g of [a, c, a, c]) await g.sync()
    expect([a, c].map(liest)).toEqual(['gleich', 'gleich'])
    expect([a, c].flatMap((g) => g.conflicts)).toEqual([])
    expect(printOf(zeile(a)!)).toBe(printOf(zeile(c)!))
    for (const g of [a, c]) expect(await g.sync(), 'kein Hin und Her').toMatchObject({ ok: true, pushed: 0, seriesPushed: 0 })
  })

  test(`${name}: Antwort «hier» auf einen Wert, den ein drittes Gerät kennt: das dritte überschreibt nicht still`, async () => {
    const { server, a, c, setze, liest, zeile } = await lage(art)
    const d = await Geraet.neu(server)
    await d.sync()
    setze(d, 'vom Dritten')
    // C hat selbst wieder «alt» eingetragen, A «anders»; C antwortet mit seinem «alt». Das ist der Wert, den das Dritte kennt.
    setze(c, 'zwischen')
    setze(c, 'alt')
    setze(a, 'anders')
    await a.sync()
    for (const g of [c, a, c]) await g.sync()
    const zuvor = zeile(c)!.eintrag
    expect(c.conflicts).toHaveLength(1)
    for (const f of c.conflicts) await c.decide(f, 'mine')
    expect(zeile(c)!.eintrag, 'eine Antwort ist ein neuer Eintrag').not.toBe(zuvor)
    await c.sync()
    for (const g of [d, a, c, d]) await g.sync()
    expect([a, c].map(liest), 'die Antwort steht im Konto').toEqual(['alt', 'alt'])
    expect(d.conflicts, 'das Dritte fragt').toHaveLength(1)
  })
}

test('Jeder Bereich, der als Ganzes verglichen wird, bekommt bei der Rückkehr nach einer Löschung seine Kennung; das Schema behält sie', () => {
  const store = filledStore()
  const vor = { ...store, athletes: [{ ...store.athletes[0] }] }
  const voll = vor.athletes[0] as unknown as Record<string, Entry[]>
  const belegt = [...DOC_AREAS, ...SERIES_AREAS].filter((area) => !isFieldArea(area) && voll[area]?.length > 0)
  expect(belegt).toEqual(expect.arrayContaining(['results', 'workouts']))
  const leer = { ...vor, athletes: [{ ...vor.athletes[0], ...Object.fromEntries(belegt.map((area) => [area, []])) }] } as typeof store
  expect(stampEntries(leer, vor, () => 'kennung-12345678'), 'neu: keine Kennung, niemand kennt den Eintrag').toBe(vor)
  const deletions = belegt.flatMap((area) => voll[area].map((e) => ({ area, id: String(e.id), at: NOW, n: 1, gone: true })))
  const geloescht = { ...leer, athletes: [{ ...leer.athletes[0], deletions }] } as typeof store
  const nach = stampEntries(geloescht, vor, () => 'kennung-12345678')
  const gelesen = parseAthlete({ ...emptyAthlete(), ...nach.athletes[0] })! as unknown as Record<string, Entry[]>
  for (const area of belegt) expect(gelesen[area].map((e) => e.eintrag), area).toEqual(voll[area].map(() => '12345678'))
})

test('Unlesbare Kennung kostet nur die Kennung, nie das Messergebnis', () => {
  const [result] = filledStore().athletes[0].results
  const gelesen = parseAthlete({ ...emptyAthlete(), results: [{ ...result, eintrag: { x: 1 } as never }] })!
  expect(gelesen.results).toHaveLength(1)
  expect(gelesen.results[0].eintrag).toBeUndefined()
})
