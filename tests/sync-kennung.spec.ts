import { expect, test } from '@playwright/test'
import { packAthletes } from '../src/domain/dayPack'
import { printsOf, stampEntries, stampsOf, withStamps } from '../src/domain/entryStamps'
import { applyRestore, planRestore } from '../src/domain/restore'
import type { Entry } from '../src/domain/syncRecords'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { emptyAthlete, emptyData, parseAthlete, parseStoredData } from '../src/lib/store/schema'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Die Kennung je Eintrag (`domain/entryStamps.ts`): Umstellung, Widerruf, Team, Zurückspielen, alte App daneben. Der
 * Verlust selbst steht in `bekannte-reste.spec.ts`. Gegen den nachgebauten Server: keine Abnahme.
 */
const DAY = '2026-12-05'
const AT = `${DAY}T08:00:00.000Z`
type Wert = StoredAthlete['biometrics'][number]
const wert = (extra: Partial<Wert>): Wert => ({ id: 'b1', measuredOn: DAY, bodyWeightKg: 70, bodyFatPercent: null, restingHr: null, createdAt: AT, ...extra })
const setze = (g: Geraet, extra: Partial<Wert>) => g.edit('athlete-1', (x) => ({ biometrics: x.biometrics.map((b) => ({ ...b, ...extra })) }))
const von = (g: Geraet) => g.athlete('athlete-1')!.biometrics[0]
const dokument = (s: KernServer) => s.documents.find((r) => r.athlete_id === 'athlete-1')! as { document: StoredAthlete; schema_version: number; revision: number }

async function geraete(n: number, extra: Partial<StoredAthlete>, ja = true) {
  const server = new KernServer()
  server.consentOf(USER, ja)
  const erstes = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', extra)))
  await erstes.sync()
  const alle = [erstes]
  while (alle.length < n) {
    const g = await Geraet.neu(server)
    await g.sync()
    alle.push(g)
  }
  return { server, g: alle }
}
const ruhe = async (...g: Geraet[]) => {
  for (let i = 0; i < 2; i++) for (const d of g) expect(await d.sync()).toMatchObject({ ok: true })
}

test('Schreibweise: hin und zurück gleich, und immer dieselbe', () => {
  const b = wert({ bodyFatPercent: 14 }) as unknown as Entry
  for (const [name, stamps] of Object.entries({ alle: { bodyWeightKg: 'a', bodyFatPercent: 'a' }, verschieden: { bodyWeightKg: 'a', bodyFatPercent: 'b' }, 'eine ohne': { bodyFatPercent: 'b' }, geleert: { bodyWeightKg: 'a', bodyFatPercent: 'a', restingHr: 'a' }, 'nur geleert': { restingHr: 'c' } })) {
    const map = new Map(Object.entries(stamps))
    const out = withStamps('biometrics', b, map)
    expect(Object.fromEntries(stampsOf('biometrics', out)), name).toEqual(stamps)
    expect(withStamps('biometrics', out, new Map([...map].reverse())), name).toEqual(out)
  }
  expect(printsOf('biometrics', withStamps('biometrics', b, new Map([['restingHr', 'c']]))).get('restingHr'), 'bewusst geleert steht da').toBe('@c')
})

for (const version of [43, 54])
  test(`Bestand der Fassung ${version}: alles bleibt, wie es ist, und nichts bekommt still eine Kennung`, async () => {
    const block = { id: 'p1', family: null, phase: 'GPP', startDay: DAY, weeks: 4, sessions: [], completions: [{ sessionId: 's1', day: DAY, durationMin: 45, rpe: 5 }], createdAt: AT, updatedAt: AT }
    const { tage: _t, deletions: _d, ...alt } = { ...emptyAthlete(), name: 'Ich', notes: 'Notiz', biometrics: [wert({ bodyFatPercent: 14, restingHr: 52 })], trainingBlocks: [block] }
    const roh = { ...emptyData(), version, athletes: [{ ...alt, profile: { ...alt.profile, firstName: 'A', heightCm: 180 } }] }
    const { data, report } = parseStoredData(JSON.parse(JSON.stringify(roh)))
    expect(report).toMatchObject({ rejected: [], quarantine: [], repaired: [] })
    const [a] = data!.athletes
    expect(a).toMatchObject({ name: 'Ich', notes: 'Notiz', profile: { firstName: 'A', heightCm: 180 }, biometrics: roh.athletes[0].biometrics, trainingBlocks: [{ completions: [{ durationMin: 45, rpe: 5 }] }] })
    expect(JSON.stringify(data)).not.toContain('eintrag')
    // Und im Abgleich: zwei Geräte mit dem alten Stand, eine Änderung, keine Frage.
    const { server, g } = await geraete(2, { ...a, isSelf: true })
    expect(JSON.stringify(server.documents)).not.toContain('eintrag')
    setze(g[0], { bodyFatPercent: 15 })
    await ruhe(...g)
    expect(g.map((d) => von(d).bodyFatPercent)).toEqual([15, 15])
    expect(g.flatMap((d) => d.conflicts)).toEqual([])
  })

test('unlesbare Kennungen kosten nur sich selbst', () => {
  const a = { ...emptyAthlete(), eintrag: 7, biometrics: [{ ...wert({ bodyFatPercent: 14 }), eintrag: { '': 5 } }] }
  expect(parseAthlete(a)).toMatchObject({ biometrics: [{ bodyWeightKg: 70, bodyFatPercent: 14 }] })
  expect(JSON.stringify(parseAthlete(a))).not.toContain('"eintrag":')
})

test('derselbe Wert unabhängig auf zwei Geräten: keine Frage, und beide Einträge gelten', async () => {
  const { g } = await geraete(3, { biometrics: [wert({ bodyFatPercent: 14 })] })
  for (const d of [g[0], g[1]]) setze(d, { bodyFatPercent: 15 })
  await ruhe(g[0], g[1])
  expect(g.slice(0, 2).flatMap((d) => d.conflicts)).toEqual([])
  expect(von(g[0]).eintrag).toEqual(von(g[1]).eintrag)
  expect(stampsOf('biometrics', von(g[0]) as unknown as Entry).get('bodyFatPercent')).toMatch(/^.+\+.+$/)
})

test('Antwort «meine Fassung» ist ein neuer Eintrag: ein drittes Gerät überschreibt sie nicht still', async () => {
  const { g: [a, b, c] } = await geraete(3, { biometrics: [wert({ bodyFatPercent: 14 })] })
  setze(c, { bodyWeightKg: 71 })
  setze(b, { bodyFatPercent: 15 })
  a.edit('athlete-1', () => ({ biometrics: [] }))
  await a.sync()
  await b.sync()
  expect(b.conflicts, 'dort gelöscht, hier geändert').toMatchObject([{ area: 'biometrics', theirs: null }])
  await b.decide(b.conflicts[0], 'mine')
  await b.sync()
  await c.sync()
  expect(c.conflicts, 'B hat die 70 eben bestätigt, C kennt das nicht').toMatchObject([{ area: 'biometrics', fields: ['bodyWeightKg'] }])
  await c.decide(c.conflicts[0], 'mine')
  await ruhe(c, a, b)
  expect([a, b, c].map((d) => [von(d).bodyWeightKg, von(d).bodyFatPercent])).toEqual([[71, 15], [71, 15], [71, 15]])
})

test('Widerruf: mit den Angaben gehen auch ihre Kennungen, hier bleiben beide', async () => {
  const { server, g: [a, b] } = await geraete(2, { biometrics: [wert({})] })
  setze(a, { bodyFatPercent: 14 })
  a.edit('athlete-1', (x) => ({ profile: { ...x.profile, restingHr: 51 } }))
  await ruhe(a, b)
  const fett = stampsOf('biometrics', von(a) as unknown as Entry).get('bodyFatPercent')!
  const puls = stampsOf('profile', a.athlete('athlete-1')!.profile as unknown as Entry).get('restingHr')!
  expect(JSON.stringify(server.documents), 'mit Einwilligung reist sie mit').toContain(fett)
  server.consentOf(USER, false)
  await ruhe(a, b)
  const oben = JSON.stringify(server.documents)
  for (const id of [fett, puls]) expect(oben).not.toContain(id)
  expect(oben).not.toMatch(/bodyFatPercent":\d|restingHr":\d/)
  for (const d of [a, b]) {
    expect(von(d).bodyFatPercent).toBe(14)
    expect(stampsOf('biometrics', von(d) as unknown as Entry).get('bodyFatPercent')).toBe(fett)
  }
  // Ohne Einwilligung geändert, geht weder Wert noch Kennung hinaus, auch nicht für ein geleertes Feld.
  setze(a, { bodyFatPercent: null })
  const neu = stampsOf('biometrics', von(a) as unknown as Entry).get('bodyFatPercent')!
  expect(neu).not.toBe(fett)
  setze(a, { bodyWeightKg: 72 })
  await ruhe(a, b)
  expect(JSON.stringify(server.documents)).not.toContain(neu)
  expect(von(b)).toMatchObject({ bodyWeightKg: 72, bodyFatPercent: 14 })
  expect([a, b].flatMap((d) => d.conflicts)).toEqual([])
})

test('Team: Wer nicht eingewilligt hat, gibt Wert und Kennung des anderen unverändert zurück', async () => {
  const { server, g: [a] } = await geraete(1, { biometrics: [wert({})] })
  server.pools = { [USER]: USER, [TRAINER]: USER }
  const t = await Geraet.neu(server, null, TRAINER)
  await t.sync()
  setze(a, { bodyFatPercent: 14 })
  await ruhe(a, t)
  expect(von(t).bodyFatPercent, 'sieht sie nicht').toBeNull()
  const vorher = stampsOf('biometrics', dokument(server).document.biometrics[0] as unknown as Entry).get('bodyFatPercent')
  expect(vorher).toBeTruthy()
  setze(t, { bodyWeightKg: 73 })
  await ruhe(t, a)
  const oben = dokument(server).document.biometrics[0]
  expect(oben).toMatchObject({ bodyWeightKg: 73, bodyFatPercent: 14 })
  expect(stampsOf('biometrics', oben as unknown as Entry).get('bodyFatPercent')).toBe(vorher)
  expect(von(a)).toMatchObject({ bodyWeightKg: 73, bodyFatPercent: 14 })
  expect([a, t].flatMap((d) => d.conflicts)).toEqual([])
})

test('Zurückspielen: Der alte Wert ist ein neuer Eintrag, ein Gerät ohne Netz überschreibt ihn nicht still', async () => {
  const { g: [a, b, c] } = await geraete(3, { biometrics: [wert({ bodyFatPercent: 14 })] })
  const sicherung = structuredClone(a.data)
  setze(c, { bodyFatPercent: 16 })
  setze(a, { bodyFatPercent: 15 })
  await a.sync()
  const plan = planRestore(a.data, sicherung, { createdAt: AT })
  a.act((d) => applyRestore(d, sicherung, plan, new Set(plan.items.map((i) => i.key)), new Date().toISOString()).data)
  expect(von(a).bodyFatPercent).toBe(14)
  await a.sync()
  await b.sync()
  await c.sync()
  expect(von(b).bodyFatPercent).toBe(14)
  expect(c.conflicts).toMatchObject([{ area: 'biometrics', fields: ['bodyFatPercent'] }])
})

test('Eine App ohne Kennungen schreibt das Dokument zurück: nichts verloren, die Kennungen kommen wieder', async () => {
  const { server, g: [a, b, c] } = await geraete(3, { biometrics: [wert({})] })
  setze(a, { bodyFatPercent: 14 })
  for (const d of [a, b, c]) await d.sync()
  setze(c, { bodyFatPercent: 16 })
  // Die alte App ändert das Gewicht und kennt `eintrag` nicht.
  const row = dokument(server)
  const nackt = JSON.parse(JSON.stringify(row.document, (key, v: unknown) => (key === 'eintrag' ? undefined : v))) as StoredAthlete
  nackt.biometrics[0].bodyWeightKg = 71
  Object.assign(row, { document: nackt, schema_version: 54, revision: Math.max(...server.documents.map((r) => Number(r.revision)), ...server.series.map((r) => Number(r.revision))) + 1 })
  await b.sync()
  expect(von(b)).toMatchObject({ bodyWeightKg: 71, bodyFatPercent: 14 })
  expect(stampsOf('biometrics', dokument(server).document.biometrics[0] as unknown as Entry).get('bodyFatPercent'), 'B hat sie wieder eingesetzt').toBeTruthy()
  await ruhe(c, a, b)
  expect(von(c), 'geändert war nur hier').toMatchObject({ bodyWeightKg: 71, bodyFatPercent: 16 })
  expect([a, b, c].map((d) => [von(d).bodyFatPercent, von(d).bodyWeightKg])).toEqual([[16, 71], [16, 71], [16, 71]])
})

test('Platz: zwölf Personen mit einem Jahr Körperwerten wachsen um höchstens ein Fünftel', () => {
  const tage = Array.from({ length: 365 }, (_, i) => new Date(Date.parse('2026-01-01') + i * 86_400_000).toISOString().slice(0, 10))
  const leer = { ...emptyData(), athletes: Array.from({ length: 12 }, (_, i) => emptyAthlete(`a${i}`)) }
  let voll = leer
  for (const day of tage) voll = stampEntries(voll, { ...voll, athletes: voll.athletes.map((a) => ({ ...a, biometrics: [...a.biometrics, { ...wert({ bodyFatPercent: 14, restingHr: 52 }), id: crypto.randomUUID(), measuredOn: day }] })) }, () => crypto.randomUUID())
  const laenge = (x: unknown) => JSON.stringify(x).length
  const ohne = laenge(voll.athletes.map((a) => ({ ...a, biometrics: a.biometrics.map(({ eintrag: _e, ...b }) => b) })))
  expect(laenge(packAthletes(voll.athletes)) / ohne).toBeLessThan(1.2)
})
