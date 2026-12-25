import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { workout } from './syncServer'

/**
 * Die Seite schliesst, während ein Lauf Geholtes speichert, und für den Vermerk, der beides zusammenhält
 * (`nextSyncBase.ts`), fehlte der Platz: Der Eintrag steht schon hier, der gemeinsame Stand kennt ihn noch nicht. Löscht
 * ihn dann jemand, darf er nicht still zurückkommen. Dafür merkt sich der Abgleich den halben Lauf (`halfway`).
 */
test('Geholtes gespeichert, Seite zu, dann hier gelöscht: es kommt nicht ungefragt zurück', async () => {
  let traf = 0
  let ende = false
  for (let n = 0; !ende; n++) {
    expect(n, 'der Lauf endet irgendwann').toBeLessThan(80)
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(person('p1', 'Anna', { workouts: [workout('w1', 'Alt')] })))
    await a.sync()
    let b = await Geraet.neu(server)
    await b.sync()
    a.edit('p1', (x) => ({ workouts: [...x.workouts, workout('w2', 'Neu')] }))
    await a.sync()

    b.seite.schritte = n
    const zu = new Promise<'zu'>((r) => (b.seite.beiZu = () => r('zu')))
    ende = (await Promise.race([b.sync(), zu])) !== 'zu'
    b.speicher.removeItem('kydon.sync.next.v1')
    b = await b.neuGeladen()
    if (!b.athlete('p1')!.workouts.some((w) => w.id === 'w2')) continue
    if (!ende) traf += 1
    b.edit('p1', (x) => ({ workouts: x.workouts.filter((w) => w.id !== 'w2') }))
    await b.sync()
    const zurueck = b.athlete('p1')!.workouts.some((w) => w.id === 'w2')
    expect(!zurueck || b.conflicts.some((c) => c.id === 'w2'), `geschlossen nach ${n} Schritten`).toBe(true)
  }
  expect(traf, 'mindestens einmal stand der Eintrag da und der Lauf war nicht fertig').toBeGreaterThan(0)
})
