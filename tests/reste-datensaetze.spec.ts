import { expect, test } from '@playwright/test'
import { Geraet, KernServer } from './syncKern'
import { USER, filledStore } from './syncServer'

/**
 * Bekannter Rest: Messergebnis und Trainingseinheit werden als Ganzes
 * verglichen und tragen keine Kennung je Eintrag (`domain/entryStamps.ts`
 * gilt nur für Datensätze, die Feld für Feld verglichen werden).
 *
 * Beide kennen «alt». A ändert auf «anders» und zurück auf «alt», daneben
 * setzt C ohne Netz «neu». Für C sieht das Konto unverändert aus, «neu» gilt
 * ohne Frage. Verloren geht dabei die bewusste Rückkehr zu «alt».
 *
 * `test.fail`: Die Fälle werden rot, sobald die Lücke geschlossen ist.
 */
type Person = NonNullable<ReturnType<Geraet['athlete']>>
const ARTEN: Record<string, { setze: (x: Person, w: string) => Partial<Person>; liest: (x: Person) => unknown }> = {
  Messergebnis: { setze: (x, w) => ({ results: x.results.map((r) => ({ ...r, notes: w })) }), liest: (x) => x.results[0]?.notes },
  Trainingseinheit: { setze: (x, w) => ({ workouts: x.workouts.map((r) => (r.id === 'w1' ? { ...r, note: w } : r)) }), liest: (x) => x.workouts.find((r) => r.id === 'w1')?.note },
}

for (const [name, art] of Object.entries(ARTEN)) {
  const ablauf = (zurueck: boolean) => async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const setze = (g: Geraet, w: string) => g.edit('athlete-1', (x) => art.setze(x as Person, w) as never)
    const liest = (g: Geraet) => art.liest(g.athlete('athlete-1')!)
    const a = await Geraet.neu(server, filledStore())
    setze(a, 'alt')
    await a.sync()
    const c = await Geraet.neu(server)
    await c.sync()
    expect(liest(c), 'Ausgangslage').toBe('alt')
    setze(c, 'neu')
    setze(a, 'anders')
    await a.sync()
    if (zurueck) {
      setze(a, 'alt')
      await a.sync()
    }
    for (const g of [c, a, c]) await g.sync()
    expect([a, c].some((g) => g.conflicts.length > 0), `im Konto steht ${String(liest(a))}`).toBe(true)
  }
  test.fail(`${name} geändert und gleich zurückgesetzt, daneben geändert: es wird gefragt`, ablauf(true))
  test(`Gegenprobe: ${name} auf zwei Geräten verschieden geändert: es wird gefragt`, ablauf(false))
}
