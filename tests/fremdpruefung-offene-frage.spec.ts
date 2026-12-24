import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Fremdprüfung zu `sync-zufall`, Saat 23: Hier steht eine unbeantwortete Rückfrage, der eigene Wert war nie im Konto.
 * Daneben löscht jemand die ganze Person. Der eigene Wert darf nicht still verschwinden: Es wird gefragt, oder er liegt
 * in einer Sicherung. Nachgestellter Server, erfundene Daten.
 *   KYDON_NO_SERVER=1 npx playwright test tests/fremdpruefung-offene-frage.spec.ts --project=phone
 */
type A = StoredAthlete
const D = '2026-12-05', AT = `${D}T08:00:00.000Z`
const erg = (notes: string) => ({ ...filledStore().athletes[0].results[0], id: 'r1', notes })
const ARTEN: Record<string, { area: string; setzt: (w: 'hier' | 'dort') => (a: A) => Partial<A>; liest: (a: A) => unknown; start?: Partial<A> }> = {
  Körperwert: { area: 'biometrics', setzt: (w) => () => ({ biometrics: [{ id: w, measuredOn: D, bodyWeightKg: w === 'hier' ? 74.4 : 73.9, bodyFatPercent: null, restingHr: null, createdAt: AT }] }), liest: (a) => a.biometrics[0]?.bodyWeightKg === 74.4 },
  Notiz: { area: 'athlete', setzt: (w) => () => ({ notes: w }), liest: (a) => a.notes === 'hier' },
  Profil: { area: 'profile', setzt: (w) => (a) => ({ profile: { ...a.profile, heightCm: w === 'hier' ? 181 : 182 } }), liest: (a) => a.profile.heightCm === 181 },
  Messergebnis: { area: 'results', start: { results: [erg('alt')] }, setzt: (w) => () => ({ results: [erg(w)] }), liest: (a) => a.results[0]?.notes === 'hier' },
  Einheit: { area: 'workouts', start: { workouts: [workout('w9', 'alt')] }, setzt: (w) => (a) => ({ workouts: a.workouts.map((x) => ({ ...x, title: w })) }), liest: (a) => a.workouts[0]?.title === 'hier' },
}
for (const [name, art] of Object.entries(ARTEN)) for (const frage of [true, false])
  test(`OF ${name}: ${frage ? 'die Rückfrage dazu steht noch offen' : 'noch gar nicht abgeglichen (Gegenprobe)'}, daneben wird die Person gelöscht: Der Wert geht nicht still verloren`, async () => {
    const server = new KernServer(); server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A')] }), person('u-anna', 'Anna', art.start))); await a.sync()
    const b = await Geraet.neu(server); await b.sync()
    if (frage) { b.edit('u-anna', art.setzt('dort')); await b.sync() }
    a.edit('u-anna', art.setzt('hier'))
    if (frage) { await a.sync(); expect(a.conflicts, 'Ausgangslage: eine Frage').toMatchObject([{ area: art.area }]) }
    b.removeAthlete('u-anna'); await b.sync()
    for (const g of [a, b, a]) await g.sync()
    const da = a.athlete('u-anna')
    const gesichert = JSON.stringify([...(a.ablage?.values() ?? [])]).includes('u-anna')
    expect((da && art.liest(da)) || gesichert, `Person ${da ? 'da' : 'weg'}, Fragen ${a.conflicts.length}`).toBe(true)
  })
