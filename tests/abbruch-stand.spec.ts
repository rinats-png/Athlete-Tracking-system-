import { expect, test } from '@playwright/test'
import { Geraet, KernServer } from './syncKern'
import { filledStore } from './syncServer'

/**
 * Der Bestand und der gemeinsame Stand liegen unter zwei Schlüsseln. Schliesst die Seite dazwischen, gilt Geholtes danach
 * als hier entstanden; was ein anderes Gerät leert, kommt zurück (docs/sync/KORREKTURVORSCHLAG.md, A7).
 * Geschlossen wird nach jedem einzelnen Schreibvorgang im Gerätespeicher.
 */
for (const danach of ['nichts eingetragen', 'gleich etwas anderes eingetragen'] as const)
  test(`geholt, die Seite schliesst nach irgendeinem Speichern, ${danach}, dort geleert: es bleibt leer, ohne Frage`, async () => {
    const falsch: string[] = []
    let zu = true
    for (let nach = 1; zu; nach++) {
      expect(nach, 'der Lauf endet irgendwann vor dem Schliessen').toBeLessThan(60)
      const server = new KernServer()
      const b = await Geraet.neu(server, filledStore())
      await b.sync()
      let a = await Geraet.neu(server)
      await a.sync()
      b.edit('athlete-1', () => ({ notes: 'geholt' }))
      await b.sync()
      const schluss = new Promise<void>((r) => Object.assign(a.seite, { schritte: nach, beiZu: () => setTimeout(r, 5) }))
      await Promise.race([a.sync(), schluss])
      zu = a.seite.zu
      a.seite.schritte = Infinity
      if (zu) a = await a.neuGeladen()
      if (danach !== 'nichts eingetragen') a.edit('athlete-1', () => ({ name: 'Umbenannt' }))
      b.edit('athlete-1', () => ({ notes: '' }))
      await b.sync()
      for (const d of [a, b, a]) await d.sync()
      const notizen = [a, b].map((d) => d.athlete('athlete-1')!.notes)
      if (notizen.some((n) => n) || a.conflicts.length + b.conflicts.length > 0) falsch.push(`nach ${nach} Speichern: ${JSON.stringify(notizen)}, Fragen ${a.conflicts.length + b.conflicts.length}`)
    }
    expect(falsch).toEqual([])
  })

test('der Vermerk kostet nie einen Abgleich: was ohne ihn in den Speicher passt, passt auch mit ihm', async () => {
  /** Ein Gerät holt viel Neues; frei sind nur so viele Zeichen über das hinaus, was am Ende belegt ist. */
  const mit = async (frei: number) => {
    const server = new KernServer()
    const b = await Geraet.neu(server, filledStore())
    await b.sync()
    const a = await Geraet.neu(server)
    await a.sync()
    b.edit('athlete-1', (x) => ({ diary: Array.from({ length: 25 }, (_, i) => ({ ...tag(i), id: `d-${i}` })), notes: `${x.notes}neu` }) as never)
    await b.sync()
    a.speicher.max = ende + frei
    const { ok } = await a.sync()
    return { ok: ok && a.athlete('athlete-1')!.diary.length === 25, belegt: a.speicher.used }
  }
  const tag = (i: number) => ({ day: `2026-11-${String(i + 1).padStart(2, '0')}`, weightKg: 70 + i, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: 1000 + i, adherence: null, sessions: [], note: '', createdAt: '2026-11-30T08:00:00.000Z', updatedAt: '2026-11-30T08:00:00.000Z' })
  let ende = Infinity
  // Fingerabdrücke sind verschieden lang: dieselbe Lage belegt mal ein paar Zeichen mehr oder weniger.
  ende = (await mit(Infinity)).belegt + 20
  const passt: number[] = []
  for (const frei of [0, 100, 400, 1000, 2000, 4000, 8000]) if ((await mit(frei)).ok) passt.push(frei)
  expect(passt).toEqual([0, 100, 400, 1000, 2000, 4000, 8000])
})
