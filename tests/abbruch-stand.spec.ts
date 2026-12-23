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
    test.fail(true, 'Offen: Entwurf in docs/sync/entwurf-abbruch.patch, noch nicht eingebaut.')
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
