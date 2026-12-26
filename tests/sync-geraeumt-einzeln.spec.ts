import { expect, test } from '@playwright/test'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Von der ausgelieferten App aktualisiert, und im Konto fehlt etwas (Nachprüfung vom 26.12.2026). Drei Zusagen:
 *   Gezählt werden alle Datenarten, nicht nur Zeitreihen, und nichts landet bei einer anderen Person, auch nach «Ja» nicht.
 *   «Deine Daten sind gelöscht» steht nur da, wenn es belegt ist; nach einzelnen Einträgen wird einzeln gefragt.
 *   Was von hier entfernt werden kann, liegt vorher in einer Sicherung.
 * Nachgestellter Server, erfundene Daten.
 */
test.beforeEach(() => { test.setTimeout(180_000) })
const FRAGE = `kydon.sync.askFirst.v1:${USER}`
const frage = (g: Geraet) => g.speicher.getItem(FRAGE)
const ja = (g: Geraet) => g.speicher.removeItem(FRAGE)
const leere = (s: KernServer) => { s.purgedThrough = Math.max(s.revision, s.purgedThrough); s.documents = []; s.series = []; s.health = [] }
const raeume = (s: KernServer) => { s.purgedThrough = s.revision; s.documents = s.documents.filter((r) => !r.deleted_at); s.series = s.series.filter((r) => !r.deleted_at) }
const kopien = (g: Geraet) => (JSON.parse(g.speicher.getItem('kydon.unsent.v1') ?? '[]') as { at: string; print?: string }[]).map((c) => ({ ...c, data: JSON.stringify(g.ablage.get(`unsent:${c.at}`)) }))
const da = (g: Geraet) => JSON.stringify([g.data.athletes, kopien(g).map((c) => c.data)])
const oben = (s: KernServer) => JSON.stringify([...s.documents, ...s.series].filter((r) => !r.deleted_at))
const lauf = async (g: Geraet, n = 3) => { for (let i = 0; i < n; i++) await g.sync() }
const alt = '2026-01-01T08:00:00.000Z'
const gewicht = (day: string, kg: number) => ({ id: `k-${day}`, measuredOn: day, bodyWeightKg: kg, bodyFatPercent: null, restingHr: null, createdAt: alt }) as never
const tag = (day: string, kg: number) => ({ id: `d-${day}`, day, weightKg: kg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: alt, updatedAt: alt }) as never
async function konto(s: KernServer, ...leute: StoredAthlete[]) {
  const a = await Geraet.neu(s, storeOf(...leute))
  expect((await a.sync()).ok).toBe(true)
  return a
}
async function aktualisiert(s: KernServer, leute: StoredAthlete[], stand: Record<string, unknown> = {}) {
  const g = await Geraet.neu(s)
  const { deletions: _d, ...rest } = storeOf(...leute) as StoredData & Record<string, unknown>
  g.speicher.setItem('kydon.data.v1', JSON.stringify({ ...rest, version: 48, athletes: leute.map((a) => { const { deletions: _x, tage: _t, uid: _u, origins: _o, ...x } = a as StoredAthlete & Record<string, unknown>; return x }) }))
  const zeit = '2099-01-01T00:00:00.000Z'
  g.speicher.setItem('kydon.sync.v1', JSON.stringify({ lastSyncedAt: zeit, conflicts: [], pool: USER, deleted: {}, seen: {}, seriesSyncedAt: zeit, ...stand }))
  g.k.claimStore(USER)
  return g
}
const gesehen = (s: KernServer) => ({ seen: { 'athlete-1': String(s.documents[0].updated_at) } })
const w = (...ids: string[]) => ids.map((id) => workout(id, `Einheit ${id}`))

// --- 1: alle Datenarten, und nie bei jemand anderem ---------------------------------------------
for (const [art, name, eigen, spur] of [
  ['Körperwerte', 'Ada', { biometrics: [gewicht('2026-02-02', 58.3)] }, '58.3'],
  ['Körperwerte, ohne Namen', '', { biometrics: [gewicht('2026-02-02', 58.3)] }, '58.3'],
  ['Notizen', 'Ada', { notes: 'Adas Notiz' }, 'Adas Notiz'],
  ['Körperwerte und Einheiten', 'Ada', { biometrics: [gewicht('2026-02-02', 58.3)], workouts: w('w-1') }, '58.3'],
  ['Tagebuch', 'Ada', { diary: [tag('2026-02-03', 58.3)] }, '58.3'],
] as const)
  test(`geleert, jemand anderes unter derselben Kennung, hier nur ${art}: gefragt, nichts hinauf, nach «Ja» als eigene Person`, async () => {
    const s = new KernServer()
    const hier = person('athlete-1', name, eigen as Partial<StoredAthlete>)
    await konto(s, person('athlete-1', 'Ada', eigen as Partial<StoredAthlete>))
    const stand = name ? gesehen(s) : {}
    leere(s)
    await konto(s, person('athlete-1', 'Cem', { workouts: w('w-c') }))
    const b = await aktualisiert(s, [hier], stand)
    await lauf(b)
    expect(frage(b)).toBe('server')
    expect(oben(s)).not.toContain(spur)
    expect(da(b)).toContain(spur)
    ja(b)
    await lauf(b)
    expect(frage(b)).toBeNull()
    const cem = b.data.athletes.find((p) => p.name === 'Cem')!
    expect(JSON.stringify(cem)).not.toContain(spur)
    expect(JSON.stringify([s.documents, s.series].flat().filter((r) => r.athlete_id === cem.id))).not.toContain(spur)
    expect(JSON.stringify(b.data.athletes.filter((p) => p !== cem))).toContain(spur)
    expect(oben(s)).toContain(spur)
  })

test('geleert, dieselbe Person neu begonnen: gefragt, die alten Körperwerte gehen nicht von selbst hinauf', async () => {
  const s = new KernServer()
  const eigen = { biometrics: [gewicht('2026-02-02', 58.3), gewicht('2026-03-02', 59.3)] }
  await konto(s, person('athlete-1', 'Ada', eigen))
  const stand = gesehen(s)
  leere(s)
  await konto(s, person('athlete-1', 'Ada', { createdAt: '2026-12-20T08:00:00.000Z' }))
  const b = await aktualisiert(s, [person('athlete-1', 'Ada', eigen)], stand)
  await lauf(b)
  expect([frage(b), oben(s).includes('58.3')]).toEqual(['server', false])
})

// --- 2: einzelne Einträge ------------------------------------------------------------------------
for (const [art, mehr, spur, bereich] of [
  ['eine eingespielte Einheit', { workouts: w('w-1', 'w-2', 'w-neu') }, 'Einheit w-neu', 'workouts'],
  ['ein Tagebuchtag', { workouts: w('w-1', 'w-2'), diary: [tag('2026-02-03', 61.7)] }, '61.7', 'diary'],
  ['ein Körperwert', { workouts: w('w-1', 'w-2'), biometrics: [gewicht('2026-02-04', 61.7)] }, '61.7', 'biometrics'],
] as const)
  for (const wahl of ['mine', 'theirs'] as const)
    test(`das Konto lebt, hier steht ${art} mehr: einzeln gefragt, vorher gesichert, «${wahl}» gilt`, async () => {
      const s = new KernServer()
      const a = await konto(s, person('athlete-1', 'Ada', { workouts: w('w-1', 'w-2', 'w-x') }))
      a.edit('athlete-1', (p) => ({ workouts: p.workouts.filter((x) => x.id !== 'w-x') }))
      await a.sync()
      raeume(s)
      const b = await aktualisiert(s, [person('athlete-1', 'Ada', mehr as Partial<StoredAthlete>)], { seen: { 'athlete-1': '2026-02-01T00:00:00+00:00' } })
      await lauf(b, 4)
      expect(frage(b)).toBeNull()
      expect(b.conflicts.map((c) => c.area)).toEqual([bereich])
      expect(JSON.stringify(b.data.athletes)).toContain(spur)
      expect(oben(s)).not.toContain(spur)
      expect(kopien(b).filter((c) => c.print && c.data.includes(spur))).toHaveLength(1)
      // Ein weiterer Lauf ändert daran nichts, auch wenn alles neu gelesen wird.
      s.purgedThrough = s.revision
      await lauf(b, 2)
      expect([b.conflicts.length, oben(s).includes(spur), kopien(b).length]).toEqual([1, false, 1])
      expect(await b.decide(b.conflicts[0], wahl)).toBe(true)
      await lauf(b, 3)
      expect(b.conflicts).toEqual([])
      expect([JSON.stringify(b.data.athletes).includes(spur), oben(s).includes(spur)]).toEqual([wahl === 'mine', wahl === 'mine'])
      expect(da(b)).toContain(spur)
      await lauf(a, 2)
      expect(JSON.stringify(a.data.athletes).includes(spur)).toBe(wahl === 'mine')
    })

test('das Konto lebt, der einzige Eintrag hier ist dort gewöhnlich gelöscht und geräumt: keine Frage nach dem ganzen Konto', async () => {
  const s = new KernServer()
  const a = await konto(s, person('athlete-1', 'Ada', { workouts: w('w-x') }))
  a.edit('athlete-1', () => ({ workouts: [] }))
  await a.sync()
  raeume(s)
  const b = await aktualisiert(s, [person('athlete-1', 'Ada', { workouts: w('w-x') })], { seen: { 'athlete-1': '2026-02-01T00:00:00+00:00' } })
  await lauf(b, 4)
  expect([frage(b), b.conflicts.map((c) => c.id), oben(s).includes('w-x'), da(b).includes('w-x')]).toEqual([null, ['w-x'], false, true])
})

test('einzelne Einträge mehr, und der Abgleich reisst an jeder Stelle ab: Er bleibt hier und geht nie von selbst hinauf', async () => {
  const s = new KernServer()
  const a = await konto(s, person('athlete-1', 'Ada', { workouts: w('w-1', 'w-2', 'w-3', 'w-x') }))
  a.edit('athlete-1', (p) => ({ workouts: p.workouts.filter((x) => x.id !== 'w-x') }))
  await a.sync()
  raeume(s)
  const b = await aktualisiert(s, [person('athlete-1', 'Ada', { workouts: w('w-1', 'w-2', 'w-3', 'w-neu'), diary: [tag('2026-02-03', 61.7)], biometrics: [gewicht('2026-02-04', 72.7)] })], { seen: { 'athlete-1': '2026-02-01T00:00:00+00:00' } })
  for (const art of ['offline', 'lost'] as const)
    for (let aus = 0; aus < 14; aus++) {
      b.n = 0
      b.plan = (n) => (n === aus ? art : undefined)
      await b.sync()
      for (const x of ['w-neu', '61.7', '72.7']) {
        expect(oben(s), `${art} ${aus}`).not.toContain(x)
        expect(JSON.stringify(b.data.athletes), `${art} ${aus}`).toContain(x)
      }
    }
  b.plan = null
  await lauf(b)
  expect([frage(b), b.conflicts.length, kopien(b).length]).toEqual([null, 3, 1])
})

test('geleert, nach der Person gefragt: «dort» entfernt sie erst, wenn sie in einer Sicherung liegt', async () => {
  const s = new KernServer()
  const ada = person('athlete-1', 'Ada', { workouts: w('w-1'), biometrics: [gewicht('2026-02-02', 58.3)] })
  await konto(s, ada)
  const stand = gesehen(s)
  leere(s)
  const b = await aktualisiert(s, [ada, person('p2', 'Bea')], { seen: { ...stand.seen, p2: '2026-02-01T00:00:00+00:00' } })
  await lauf(b)
  const c = b.conflicts.find((x) => x.area === 'person' && x.id === 'athlete-1')!
  expect([frage(b), c.revision, s.documents.length]).toEqual([null, null, 0])
  b.fenster.__voll = true
  expect(await b.decide(c, 'theirs')).toBe(false)
  expect([b.athlete('athlete-1')?.name, kopien(b).length]).toEqual(['Ada', 0])
  b.fenster.__voll = false
  expect(await b.decide(c, 'theirs')).toBe(true)
  await lauf(b)
  expect(b.athlete('athlete-1')?.name).not.toBe('Ada')
  expect(kopien(b).filter((k) => k.print && k.data.includes('58.3') && k.data.includes('w-1'))).toHaveLength(1)
  expect(oben(s)).not.toContain('58.3')
})

// --- Nachprüfung von 4bba4c783 ---------------------------------------------------------------------
const cem = () => person('athlete-1', 'Cem', { workouts: w('w-c') })
const adaVoll = (name = 'Ada') => person('athlete-1', name, { biometrics: [gewicht('2026-02-02', 58.3)], workouts: w('w-1') })
/** Nach «Ja»: Was von Ada ist, steht im Konto, aber nicht bei Cem, und Ada gibt es einmal. */
async function getrennt(s: KernServer, g: Geraet, was: string) {
  ja(g)
  for (let i = 0; i < 4; i++) {
    await lauf(g)
    ja(g)
  }
  const dort = s.documents.filter((d) => !d.deleted_at)
  const id = dort.find((d) => (d.document as { name: string }).name === 'Cem')!.athlete_id
  expect(dort, was).toHaveLength(2)
  expect(JSON.stringify([...s.documents, ...s.series].filter((r) => r.athlete_id === id)), was).not.toMatch(/58\.3|Einheit w-1/)
  expect(oben(s), was).toContain('Einheit w-1')
}

for (const art of ['neue App', 'aktualisiert'])
  for (const wie of ['voll', 'Abriss'])
    test(`geleert, ${art}, ${wie} an jeder Stelle des Fragens: Ohne Antwort geht nichts hinauf, danach steht jede Person für sich`, async () => {
      const stellen = new Set<string>()
      for (let k = 1; k <= (wie === 'voll' ? 1 : 16); k++) {
        const s = new KernServer()
        const a = await konto(s, adaVoll())
        let b = await Geraet.neu(s)
        await lauf(b)
        const stand = gesehen(s)
        // Der Zähler steht über dem, was dieses Gerät zuletzt las.
        a.edit('athlete-1', () => ({ notes: 'mehr' }))
        await a.sync()
        leere(s)
        await konto(s, cem())
        if (art === 'aktualisiert') b = await aktualisiert(s, [adaVoll()], stand)
        if (wie === 'voll') {
          b.speicher.gesperrt = FRAGE
          await b.sync()
          await b.sync()
          expect(oben(s)).not.toContain('Einheit w-1')
          b.speicher.gesperrt = null
        } else {
          b.seite.schritte = k
          await Promise.race([b.sync(), new Promise((r) => { b.seite.beiZu = () => r(null) }), new Promise((r) => setTimeout(r, 3000))])
          b.seite.zu = true
          b = await b.neuGeladen()
        }
        stellen.add(String(frage(b)))
        await lauf(b)
        expect(frage(b), `Stelle ${k}`).toBe('server')
        expect(oben(s), `Stelle ${k}`).not.toMatch(/58\.3|Einheit w-1/)
        expect(da(b), `Stelle ${k}`).toContain('Einheit w-1')
        await getrennt(s, b, `Stelle ${k}`)
      }
      // Die Abrisse trafen beide Seiten der gespeicherten Frage.
      if (wie === 'Abriss') expect([...stellen].sort()).toEqual(['null', 'server'])
    })

for (const name of ['Ada', ''])
  for (const spaet of [false, true])
    test(`der Server meldet das Leeren, hier «${name}», jemand Neues beginnt ${spaet ? 'erst nach der Frage' : 'davor'}: nach «Ja» steht jede Person für sich`, async () => {
      const s = new KernServer()
      s.deletedAt = null
      await konto(s, adaVoll())
      const stand = name ? gesehen(s) : {}
      leere(s)
      s.deletedAt = s.now()
      if (!spaet) await konto(s, cem())
      const b = await aktualisiert(s, [adaVoll(name)], stand)
      await lauf(b)
      expect([frage(b), oben(s).includes('58.3')]).toEqual(['server', false])
      if (spaet) await konto(s, cem())
      await getrennt(s, b, name)
    })

for (const hier of [['w-1', 'w-neu'], ['w-x']])
  test(`das Konto lebt, die Person ist dort umbenannt, hier ${hier.join(' und ')}: keine Löschmeldung, keine zweite Person`, async () => {
    const s = new KernServer()
    const a = await konto(s, person('athlete-1', 'Ada', { workouts: w('w-1', 'w-x') }))
    a.edit('athlete-1', (p) => ({ name: 'Ada Muster', workouts: p.workouts.slice(0, 1) }))
    await a.sync()
    raeume(s)
    const b = await aktualisiert(s, [person('athlete-1', 'Ada', { workouts: w(...hier) })], { seen: { 'athlete-1': '2026-02-01T00:00:00+00:00' } })
    await lauf(b, 4)
    expect([frage(b), b.data.athletes.map((p) => p.id), s.documents.length]).toEqual([null, ['athlete-1'], 1])
    expect(b.conflicts.map((c) => c.id)).toContain(hier.at(-1))
    expect(oben(s)).not.toContain(`Einheit ${hier.at(-1)}`)
  })

test('Gegenprobe: im Konto fehlte nie etwas, dann geht ein eingespielter Eintrag ohne Frage hinauf', async () => {
  const s = new KernServer()
  await konto(s, person('athlete-1', 'Ada', { workouts: w('w-1') }))
  const b = await aktualisiert(s, [person('athlete-1', 'Ada', { workouts: w('w-1', 'w-neu') })], gesehen(s))
  await lauf(b)
  expect([frage(b), b.conflicts.length, kopien(b).length, oben(s).includes('w-neu')]).toEqual([null, 0, 0, true])
})

test('Gegenprobe: überwiegend fehlt es dort, dann gilt die Frage dem ganzen Konto', async () => {
  const s = new KernServer()
  const a = await konto(s, person('athlete-1', 'Ada', { workouts: w('w-1', 'w-2', 'w-3', 'w-4') }))
  a.edit('athlete-1', () => ({ workouts: w('w-1') }))
  await a.sync()
  raeume(s)
  const b = await aktualisiert(s, [person('athlete-1', 'Ada', { workouts: w('w-1', 'w-2', 'w-3', 'w-4') })], { seen: { 'athlete-1': '2026-02-01T00:00:00+00:00' } })
  await lauf(b)
  expect([frage(b), oben(s).includes('w-2')]).toEqual(['server', false])
})
