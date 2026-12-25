import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): Eine Person wird anderswo gelöscht, während auf diesem Gerät zu
 * ihr noch eine Frage offen ist. Der hier getippte Wert stand nie im Konto, die löschende Seite hat ihn nie gesehen:
 * er darf nur mit Frage oder Sicherung gehen. Nachgebauter Server, synthetische Daten.
 */
const ok = async (...g: Geraet[]) => { for (const d of g) expect((await d.sync()).reason).toBeNull() }
const TAG = '2026-12-05'
const AT = '2026-12-05T08:00:00.000Z'
const koerper = (id: string, v: number) => ({ biometrics: [{ id, measuredOn: TAG, bodyWeightKg: v, bodyFatPercent: null, restingHr: null, createdAt: AT }] }) as unknown as Partial<StoredAthlete>
const tagebuch = (id: string, v: number) => ({ diary: [{ id, day: TAG, weightKg: v, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }] }) as unknown as Partial<StoredAthlete>

for (const [art, hier, dort] of [
  ['Körperwert', () => koerper('m1', 74.4), () => koerper('m2', 73.9)],
  ['Tagebuch', () => tagebuch('t1', 74.4), () => tagebuch('t2', 73.9)],
] as const) for (const frage of [true, false]) {
  test(`${art}, ${frage ? 'die Frage steht schon' : 'Gegenprobe ohne Frage'}: Person dort gelöscht, der Wert von hier geht nicht still`, async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada'), person('b2', 'Bea')))
    await ok(a)
    const b = await Geraet.neu(server, null)
    await ok(b, a, b)
    a.edit('b2', hier)
    b.edit('b2', dort)
    await ok(b)
    if (frage) {
      await a.sync()
      expect(a.conflicts.map((c) => c.athleteId), 'die Frage steht').toEqual(['b2'])
    }
    b.removeAthlete('b2')
    await ok(b)
    await a.sync()
    await a.sync()
    const gesichert = JSON.stringify([...a.ablage.values()]).includes('74.4')
    const fragt = a.athlete('b2') != null && a.conflicts.some((c) => c.athleteId === 'b2')
    console.log(art, frage, { gesichert, fragt, da: a.athlete('b2') != null, sicherungen: a.k.readUnsent().length })
    expect(gesichert || fragt).toBe(true)
  })
}
