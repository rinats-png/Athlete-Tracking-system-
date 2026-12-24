import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer } from './syncKern'
import { filledStore } from './syncServer'
import { USER } from './syncServer'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): Kennung je Eintrag (Schema 55). Drei Geräte setzen dieselben Felder aus
 * nur ZWEI Werten und leer, also ständig zurück auf Bekanntes. Massstab: Schreibt ein Gerät ohne Netz einen Wert über
 * einen, den es nie gesehen hat und der sich davon unterscheidet, muss irgendwo gefragt worden sein.
 */
const LAEUFE = Number(process.env.KYDON_LAEUFE ?? 40)
const SAAT = Number(process.env.KYDON_SAAT ?? 1)
type Person = StoredAthlete & Record<string, unknown>
const FELDER: Record<string, { setze: (x: Person, w: number | null) => Partial<Person>; liest: (x: Person) => unknown }> = {
  Gewicht: {
    setze: (x, w) => ({ biometrics: x.biometrics.map((b) => (b.measuredOn === '2026-05-05' ? { ...b, bodyWeightKg: w } : b)) as never }),
    liest: (x) => x.biometrics.find((b) => b.measuredOn === '2026-05-05')?.bodyWeightKg ?? null,
  },
  Körpergrösse: { setze: (x, w) => ({ profile: { ...x.profile, heightCm: w == null ? null : 100 + w } }) as never, liest: (x) => (x.profile.heightCm == null ? null : x.profile.heightCm - 100) },
  Notiz: { setze: (_x, w) => ({ notes: w == null ? '' : String(w) }) as never, liest: (x) => (x.notes ? Number(x.notes) : null) },
}
function zufall(seed: number) {
  let s = seed >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

for (const [name, feld] of Object.entries(FELDER))
  test(`Kennung ${name}: ${LAEUFE} Zufallsläufe ab ${SAAT}, nichts Ungesehenes still überschrieben`, async () => {
    test.setTimeout(20 * 60_000)
    const schlecht: string[] = []
    let gefragt = 0
    for (let i = 0; i < LAEUFE; i++) {
      const rnd = zufall(SAAT + i)
      const server = new KernServer()
      server.consentOf(USER, true)
      const start = filledStore()
      const person = start.athletes[0] as Person
      start.athletes[0] = { ...person, biometrics: [...person.biometrics.filter((b) => b.measuredOn !== '2026-05-05'), { id: 'kennung', measuredOn: '2026-05-05', bodyWeightKg: 70, bodyFatPercent: null, restingHr: 50, createdAt: '2026-05-05T08:00:00.000Z' }] } as never
      const g: Geraet[] = [await Geraet.neu(server, start)]
      await g[0].sync()
      for (let k = 0; k < 2; k++) { const d = await Geraet.neu(server); await d.sync(); g.push(d) }
      const liest = (d: Geraet) => feld.liest(d.athlete('athlete-1') as Person)
      const weg: string[] = []
      let frage = false
      /** Eine Runde: jeder ist auf demselben Stand, dann schreiben zwei Geräte ohne Netz verschiedene Endwerte. */
      for (let runde = 0; runde < 3 && !frage; runde++) {
        const [x, y] = rnd() < 0.5 ? [g[0], g[1]] : [g[2], g[1]]
        const dritt = g.find((d) => d !== x && d !== y)!
        const vorher = liest(x)
        const geschrieben = new Set<string>()
        const folge = (d: Geraet, wer: string) => {
          const n = 1 + Math.floor(rnd() * 3)
          for (let k = 0; k < n; k++) {
            const w = [70, 71, null][Math.floor(rnd() * 3)]
            if (w === liest(d)) continue
            d.edit('athlete-1', (p) => feld.setze(p as Person, w) as never)
            weg.push(`${wer}=${w}`)
            geschrieben.add(wer === 'y' ? 'y' : 'x')
          }
        }
        folge(x, 'x')
        // Das Zwischenstück geht mal hoch, mal nicht; auch das dritte Gerät kann dazwischen weiterschreiben.
        if (rnd() < 0.5) await x.sync()
        let andere = x
        if (rnd() < 0.4) { await x.sync(); await dritt.sync(); folge(dritt, 'd'); await dritt.sync(); andere = dritt }
        folge(y, 'y')
        const [ex, ey] = [liest(andere), liest(y)]
        const beide = geschrieben.size === 2
        weg.push(`(${vorher} → ${ex} | ${ey})`)
        for (let r = 0; r < 3; r++) for (const d of g) { await d.sync(); if (d.conflicts.length > 0) frage = true }
        const ende = new Set(g.map((d) => liest(d)))
        if (frage) gefragt++
        if (!frage && ende.size > 1) schlecht.push(`${SAAT + i}: Geräte uneins ${[...ende]} nach ${weg.join(' ')}`)
        if (!frage && beide && ex !== ey) schlecht.push(`${SAAT + i}: still ${[...ende]} nach ${weg.join(' ')}`)
      }
    }
    console.log(`${name}: ${LAEUFE} Läufe, ${gefragt} mit Frage, ${schlecht.length} still`)
    expect(schlecht.slice(0, 12)).toEqual([])
  })
