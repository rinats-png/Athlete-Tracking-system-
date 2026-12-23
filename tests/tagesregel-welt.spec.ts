import { expect, test } from '@playwright/test'
import { antworte, besuche, gleicheAb, neueWelt, pruefe, setze, spiele, zeigt, type Welt } from './tagesregelWelt'

/**
 * Die Tagesregel (docs/sync/TAGESREGEL.md), vollständig durchgerechnet in einer kleinen Welt
 * (`tagesregelWelt.ts`). Ohne Browser, ohne Zufall. `KYDON_TIEFE` rechnet weiter.
 */
const TIEFE = Number(process.env.KYDON_TIEFE ?? 3)

/** Beide Geräte haben denselben Tag für sich angelegt, und beide Zeilen stehen im Konto. Zusammengelegt ist noch nichts. */
function doppelt(wertA: number, wertB: number): Welt {
  const w = neueWelt()
  setze(w, 0, 'weightKg', wertA)
  setze(w, 1, 'weightKg', wertB)
  // Gerät B liest vor der Zeile von A und schreibt danach: Keines weiss vom anderen.
  spiele(w, ['B liest und legt zusammen', 'A gleicht ab', 'B schreibt weiter'])
  expect(w.zeilen.filter((z) => z.value).map((z) => z.id).sort()).toEqual(['a', 'b'])
  return w
}

for (const bIstImBild of [false, true]) {
  test(`Gegenbeispiel 1: hier geleert, Abbruch vor dem Löschen der anderen Zeile — das Geleerte kommt nicht still zurück${bIstImBild ? ' (das andere Gerät kannte beide Zeilen)' : ''}`, () => {
    const w = doppelt(80, 80)
    if (bIstImBild) spiele(w, ['B liest und legt zusammen', 'B bricht ab'])
    spiele(w, ['A liest und legt zusammen', 'A bricht ab', 'A leert weightKg', 'A liest und legt zusammen', 'A schreibt weiter'])
    if (w.geraete[0].lauf) spiele(w, ['A bricht ab'])
    gleicheAb(w, 1)
    const b = w.geraete[1]
    const still = zeigt(b, 'weightKg') === 80 && b.conflicts.length === 0 && b.fertig
    expect(still, 'Gerät B hält das Geleerte für den Stand').toBe(false)
    expect(pruefe(w)).toBeNull()
  })
}

test('Gegenbeispiel 2: zwei antworten gleichzeitig verschieden — die überholte Antwort wird noch einmal gefragt, nicht verworfen', () => {
  const w = doppelt(80, 81)
  gleicheAb(w, 0)
  gleicheAb(w, 1)
  expect(w.geraete.map((g) => g.conflicts.length), 'beide fragen').toEqual([1, 1])
  antworte(w, 0, 'mine')
  antworte(w, 1, 'mine')
  gleicheAb(w, 0)
  gleicheAb(w, 1)
  const b = w.geraete[1]
  expect(b.conflicts.length === 1 || zeigt(b, 'weightKg') === 81, 'die zweite Antwort ist nicht still weg').toBe(true)
  expect(pruefe(w)).toBeNull()
})

const STARTS: Record<string, () => Welt> = {
  'nichts eingetragen': neueWelt,
  'ein Tag, eine Kennung, beide kennen ihn': () => spiele(neueWelt(), ['A trägt weightKg ein', 'A trägt steps ein', 'A gleicht ab', 'B gleicht ab']),
  'zwei Kennungen, verschiedene Felder': () => spiele(neueWelt(), ['A trägt weightKg ein', 'B trägt steps ein', 'B liest und legt zusammen', 'A gleicht ab', 'B schreibt weiter']),
  'zwei Kennungen, derselbe Wert': () => doppelt(50, 50),
  'zwei Kennungen, verschiedene Werte': () => doppelt(50, 51),
}

for (const [name, start] of Object.entries(STARTS)) {
  test(`${name}: alle Reihenfolgen bis ${TIEFE} weitere Handlungen halten`, () => {
    test.setTimeout(3_600_000)
    const t = Date.now()
    const { lagen, funde } = besuche(start(), TIEFE, Number(process.env.KYDON_FUNDE ?? 5))
    console.log(`WELT ${name}: ${lagen} Lagen, ${funde.length} Funde, ${((Date.now() - t) / 1000).toFixed(1)} s`)
    for (const f of funde) console.log(`  FUND ${f.was}\n    ${f.schritte.join('; ')}`)
    expect(funde).toEqual([])
  })
}
