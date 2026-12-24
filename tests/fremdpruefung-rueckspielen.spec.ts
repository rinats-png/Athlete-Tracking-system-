import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Fremdprüfung `97e5a7a2`: Ein neuer Datensatz trägt keine Kennung mehr, ein zurückgeholter nur, wenn das Gerät die
 * Löschung kennt. Was, wenn es sie nicht kennt? Nachgestellter Server, erfundene Daten.
 *   KYDON_NO_SERVER=1 npx playwright test tests/fremdpruefung-rueckspielen.spec.ts --project=phone
 */
type A = StoredAthlete
const ARTEN: Record<string, { mit: (w: string) => Partial<A>; weg: Partial<A>; liest: (a?: A) => string | null }> = {
  Einheit: { mit: (w) => ({ workouts: [workout('x1', w)] }), weg: { workouts: [] }, liest: (a) => a?.workouts.find((x) => x.id === 'x1')?.title ?? null },
  Messergebnis: { mit: (w) => ({ results: [{ ...filledStore().athletes[0].results[0], id: 'x1', notes: w }] }), weg: { results: [] }, liest: (a) => a?.results.find((x) => x.id === 'x1')?.notes ?? null },
}
const ich = 'athlete-1'
const setze = (g: Geraet, p: Partial<A>) => g.edit(ich, () => p)
const ruhe = async (...g: Geraet[]) => { for (let i = 0; i < 3; i++) for (const x of g) await x.sync() }

for (const [name, k] of Object.entries(ARTEN)) {
  const start = async () => {
    const server = new KernServer(); server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person(ich, 'Ich', { ...k.mit('alt'), notes: 'da' }))); await a.sync()
    const b = await Geraet.neu(server); await b.sync()
    expect(k.liest(b.athlete(ich))).toBe('alt')
    return { server, a, b }
  }
  test(`RS1 ${name}: hier ohne Netz gelöscht und aus der Sicherung zurückgeholt, daneben geändert: Es wird gefragt oder der neuere Stand gilt`, async () => {
    const { a, b } = await start()
    setze(b, k.mit('neu')); setze(a, k.weg); setze(a, k.mit('alt')); await b.sync(); await ruhe(a, b)
    const offen = a.conflicts.length + b.conflicts.length
    expect(offen > 0 || [a, b].every((g) => k.liest(g.athlete(ich)) === 'neu'), `A ${k.liest(a.athlete(ich))}, B ${k.liest(b.athlete(ich))}, Fragen ${offen}`).toBe(true)
  })
  test(`RS2 ${name}: anderswo gelöscht, ein neues Gerät spielt die Sicherung zurück, bevor es je abgeglichen hat: Der Eintrag verschwindet nicht still`, async () => {
    const { server, a, b } = await start()
    setze(b, k.weg); await b.sync(); await a.sync(); expect(k.liest(a.athlete(ich))).toBeNull()
    const n = await Geraet.neu(server, storeOf({ ...a.athlete(ich)!, ...k.mit('alt'), deletions: [] }))
    await ruhe(n, a, b)
    expect(k.liest(n.athlete(ich)) === 'alt' || n.conflicts.length > 0, `N ${k.liest(n.athlete(ich))}, Fragen ${n.conflicts.length}`).toBe(true)
  })
  test(`RS4 ${name}: zurückgeholt nach einer bekannten Löschung, ein drittes Gerät hatte den alten Stand ohne Netz geändert: Es wird gefragt`, async () => {
    const { server, a, b } = await start()
    const c = await Geraet.neu(server); await c.sync(); setze(c, k.mit('neu'))
    setze(b, k.weg); await b.sync(); await a.sync(); setze(a, k.mit('alt')); await a.sync()
    await ruhe(c, a, b)
    expect(c.conflicts.length + a.conflicts.length, `A ${k.liest(a.athlete(ich))}, C ${k.liest(c.athlete(ich))}`).toBeGreaterThan(0)
  })
  test(`RS5 ${name}: neu angelegt und zurückgeholt ergeben im Export denselben Bestand`, async () => {
    const { a } = await start()
    const vor = JSON.stringify(a.athlete(ich)); const kopie = structuredClone(a.athlete(ich)!)
    a.edit(ich, () => structuredClone(kopie)); expect(JSON.stringify(a.athlete(ich))).toBe(vor)
    const leer = await Geraet.neu(new KernServer()); leer.act((d) => ({ ...d, athletes: [structuredClone(kopie)] }))
    const { workouts, results } = leer.athlete(ich)!
    expect({ workouts, results }).toEqual({ workouts: kopie.workouts, results: kopie.results })
  })
}
