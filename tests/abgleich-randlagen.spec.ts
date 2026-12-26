import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { localDay } from '../src/domain/diary'
import { dayFields } from '../src/domain/syncDay'
import { hashOf, type Entry } from '../src/domain/syncRecords'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Vier Lagen, die der Zufallslauf nicht kennt: ein Gerät war Monate aus, zwei Zeitzonen, vier Geräte, seitenweises Lesen
 * während ein anderes schreibt. Ohne Browser, gegen eine NACHBILDUNG des Servers: keine Abnahme.
 * Aus der Architekturprüfung (RANDLAGEN.md) übernommen; der letzte Fall kam beim Beheben dazu.
 */
test.beforeEach(() => test.setTimeout(120_000))

const AT = '2026-12-05T10:00:00.000Z'
type Tag = StoredAthlete['diary'][number]
const tag = (id: string, extra: Partial<Tag>, day = '2026-12-05'): Tag => ({ id, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT, ...extra })
const ich = (d: Geraet) => d.athlete('athlete-1')!
/** Zeilen, in denen etwas steht: Ein gelöschter Tag im Tagebuch bleibt als leere Zeile, damit jedes Gerät weiss, was abgelöst ist. */
const lebend = (s: KernServer, id: string) => s.series.filter((r) => r.entry_id === id && !r.deleted_at && (r.kind !== 'diary' || dayFields(r.payload as Entry).size > 0))

async function geraete(n: number, extra: Partial<StoredAthlete> = {}, ...andere: StoredAthlete[]) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const alle = [await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', extra), ...andere))]
  expect(await alle[0].sync()).toMatchObject({ ok: true })
  while (alle.length < n) {
    alle.push(await Geraet.neu(server))
    expect(await alle.at(-1)!.sync()).toMatchObject({ ok: true })
  }
  return { server, alle }
}

/** Der Dienst entfernt Löschvermerke nach 90 Tagen endgültig (`purge_expired`) und merkt sich, bis wohin. */
function entfernt(server: KernServer) {
  for (const liste of ['series', 'documents'] as const) {
    for (const r of server[liste].filter((x) => x.deleted_at)) server.purgedThrough = Math.max(server.purgedThrough, r.revision as number)
    server[liste] = server[liste].filter((x) => !x.deleted_at)
  }
}

/** Alle abgleichen, bis niemand mehr etwas sendet; dann haben alle dasselbe. */
async function ruhe(server: KernServer, alle: Geraet[]) {
  for (let i = 0; i < 4; i++) for (const d of alle) expect(await d.sync()).toMatchObject({ ok: true })
  const vorher = server.writes.length
  for (const d of alle) await d.sync()
  expect(server.writes.length, 'danach schreibt niemand mehr').toBe(vorher)
  // Nach Kennung verglichen: In welcher Folge ein Gerät seine Liste hält, ist nicht zugesagt.
  const jeKennung = (l: { id: string }[]) => l.map((e) => `${e.id} ${hashOf(e)}`).sort()
  for (const d of alle) expect(jeKennung([...ich(d).diary, ...ich(d).workouts]), 'alle Geräte gleich').toEqual(jeKennung([...ich(alle[0]).diary, ...ich(alle[0]).workouts]))
}

// --- Monate aus ---------------------------------------------------------------------------------------------------------

const BEREICHE = {
  Training: { start: { workouts: [workout('x', 'Alt')] }, hier: { workouts: [workout('x', 'Hier')] }, dort: { workouts: [workout('x', 'Dort')] }, neu: { workouts: [workout('x', 'Alt'), workout('neu', 'Neu')] }, leer: { workouts: [] } },
  Tagebuch: { start: { diary: [tag('x', { weightKg: 80 })] }, hier: { diary: [tag('x', { weightKg: 81 })] }, dort: { diary: [tag('x', { weightKg: 82 })] }, neu: { diary: [tag('x', { weightKg: 80 }), tag('neu', { weightKg: 79 }, '2026-12-06')] }, leer: { diary: [] } },
} as const
const hat = (d: Geraet, id: string) => [...ich(d).workouts, ...ich(d).diary].find((e) => e.id === id)
const inhalt = (e: unknown) => { const x = e as { title?: string; weightKg?: number } | undefined; return x?.title ?? x?.weightKg }

for (const [name, w] of Object.entries(BEREICHE)) {
  for (const weg of [false, true]) {
    const zusatz = `${name}, Löschvermerk ${weg ? 'endgültig entfernt' : 'noch da'}`
    const lage = async (hier: Partial<StoredAthlete> | null, dort: Partial<StoredAthlete>) => {
      const { server, alle: [a, b] } = await geraete(2, w.start as never)
      if (hier) b.edit('athlete-1', () => hier)
      a.edit('athlete-1', () => dort)
      await a.sync()
      // Endgültig entfernt wird erst nach 90 Tagen: So lange war das Gerät weg. Fehlt der Vermerk früher, ist das Konto geleert.
      if (weg) {
        entfernt(server)
        b.lagAus(91)
      }
      a.edit('athlete-1', () => ({ notes: 'inzwischen' }))
      await a.sync()
      return { server, a, b }
    }
    test(`Monate aus (${zusatz}): dort gelöscht, hier unberührt: weg, ohne Frage`, async () => {
      const { server, a, b } = await lage(null, w.leer as never)
      expect(await b.sync()).toMatchObject({ ok: true })
      expect([hat(b, 'x'), b.conflicts.length, lebend(server, 'x').length]).toEqual([undefined, 0, 0])
      await ruhe(server, [a, b])
    })
    for (const choice of ['mine', 'theirs'] as const)
      test(`Monate aus (${zusatz}): dort gelöscht, hier ungesendet geändert: eine Frage, «${choice === 'mine' ? 'hier' : 'dort'}» gilt überall`, async () => {
        const { server, a, b } = await lage(w.hier as never, w.leer as never)
        await b.sync()
        expect(b.conflicts.map((c) => c.id)).toEqual(['x'])
        // Im Tagebuch steht beides im Konto, das Leere und das Geänderte; auf dem anderen Gerät bleibt der Tag weg, bis jemand entscheidet.
        if (name === 'Training') expect(lebend(server, 'x'), 'vor der Antwort kommt nichts zurück').toEqual([])
        await a.sync()
        expect(hat(a, 'x'), 'dort kommt vor der Antwort nichts zurück').toBeUndefined()
        await b.decide(b.conflicts[0], choice)
        await b.sync()
        await ruhe(server, [a, b])
        expect([a, b].map((d) => inhalt(hat(d, 'x')))).toEqual(Array(2).fill(choice === 'mine' ? inhalt(Object.values(w.hier)[0][0]) : undefined))
      })
    test(`Monate aus (${zusatz}): dort gelöscht, hier ungesendet Neues: das Neue kommt an, das Gelöschte nicht zurück`, async () => {
      const { server, a, b } = await lage(w.neu as never, w.leer as never)
      await b.sync()
      await ruhe(server, [a, b])
      for (const d of [a, b]) expect([!!hat(d, 'x'), !!hat(d, 'neu')]).toEqual([false, true])
    })
  }
  test(`Monate aus (${name}): dort geändert, hier ungesendet gelöscht: gefragt wird, still geht nichts verloren`, async () => {
    const { server, alle: [a, b] } = await geraete(2, w.start as never)
    b.edit('athlete-1', () => w.leer as never)
    a.edit('athlete-1', () => w.dort as never)
    await a.sync()
    await b.sync()
    expect(b.conflicts.map((c) => c.id)).toEqual(['x'])
    expect(lebend(server, 'x')).toHaveLength(1)
  })
}

for (const weg of [false, true])
  test(`Monate aus: dort die ganze Person gelöscht${weg ? ' und endgültig entfernt' : ''}, hier ungesendetes Training für sie: nicht still zurück, nicht still verloren`, async () => {
    const { server, alle: [a, b] } = await geraete(2, {}, person('u-anna', 'Anna', { workouts: [workout('x', 'Alt')] }))
    b.edit('u-anna', (x) => ({ workouts: [...x.workouts, workout('neu', 'Ungesendet')] }))
    a.removeAthlete('u-anna')
    await a.sync()
    if (weg) {
      entfernt(server)
      b.lagAus(91)
    }
    for (const d of [b, a, b]) await d.sync()
    expect(server.documents.filter((d) => d.athlete_id === 'u-anna' && !d.deleted_at), 'im Konto bleibt sie gelöscht').toEqual([])
    const irgendwo = JSON.stringify([...b.ablage.values()]) + JSON.stringify(b.data) + JSON.stringify(b.conflicts)
    expect(irgendwo.includes('Ungesendet'), 'das Ungesendete ist auf dem Gerät noch zu finden').toBe(true)
  })

// --- Zeitzonen ------------------------------------------------------------------------------------------------------------

const imOrt = async <T>(zone: string, tue: () => Promise<T> | T): Promise<T> => {
  const vorher = process.env.TZ
  process.env.TZ = zone
  try {
    return await tue()
  } finally {
    if (vorher === undefined) delete process.env.TZ
    else process.env.TZ = vorher
  }
}
const OST = 'Pacific/Kiritimati', WEST = 'Pacific/Pago_Pago'

test('zwei Zeitzonen: der Abgleich verschiebt keinen Tag und schreibt nichts um', async () => {
  const { server, alle: [a, b] } = await geraete(2, { diary: [tag('d', { weightKg: 80 })], workouts: [workout('w', 'Alt')], notes: 'x' })
  const [stand, zeilen] = [hashOf(ich(a)), server.writes.length]
  for (const zone of [OST, WEST, 'Asia/Kolkata', 'America/St_Johns']) for (const d of [a, b]) await imOrt(zone, () => d.sync())
  expect(server.writes.length).toBe(zeilen)
  for (const d of [a, b]) expect(hashOf(ich(d))).toBe(stand)
})

test('zwei Zeitzonen, derselbe Augenblick, zwei Kalendertage: beide Tage bleiben, jeder an seinem', async () => {
  const jetzt = new Date('2026-12-05T10:30:00.000Z')
  const [ost, west] = [await imOrt(OST, () => localDay(jetzt)), await imOrt(WEST, () => localDay(jetzt))]
  expect([ost, west], 'der Prüffall stellt die Zone wirklich um').toEqual(['2026-12-06', '2026-12-04'])
  const { server, alle: [a, b] } = await geraete(2)
  a.edit('athlete-1', () => ({ diary: [tag('ost', { weightKg: 80 }, ost)] }))
  b.edit('athlete-1', () => ({ diary: [tag('west', { weightKg: 81 }, west)] }))
  for (const d of [a, b, a]) await imOrt(d === a ? OST : WEST, () => d.sync())
  await ruhe(server, [a, b])
  for (const d of [a, b]) {
    expect(d.conflicts).toEqual([])
    expect(ich(d).diary.map((e) => [e.day, e.weightKg]).sort()).toEqual([[west, 81], [ost, 80]])
  }
})

test('zwei Zeitzonen, derselbe Kalendertag zu verschiedener Zeit: ein Tag, nichts verloren', async () => {
  const { server, alle: [a, b] } = await geraete(2)
  a.edit('athlete-1', () => ({ diary: [tag('ost', { weightKg: 80 })] }))
  b.edit('athlete-1', () => ({ diary: [tag('west', { steps: 9000 })] }))
  for (const d of [a, b, a]) await imOrt(d === a ? OST : WEST, () => d.sync())
  await ruhe(server, [a, b])
  for (const d of [a, b]) expect(ich(d).diary.map((e) => [e.day, e.weightKg, e.steps])).toEqual([['2026-12-05', 80, 9000]])
})

// --- Vier Geräte --------------------------------------------------------------------------------------------------------------

const reihen = <T>(l: T[]): T[][] => (l.length < 2 ? [l] : l.flatMap((x, i) => reihen([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])))
const FELDER: Partial<Tag>[] = [{ weightKg: 80 }, { steps: 9000 }, { sleepHours: 7 }, { note: 'vier' }]

test('vier Geräte legen denselben Tag an, jedes ein anderes Feld, in jeder Reihenfolge: ein Tag mit allem', async () => {
  const falsch: string[] = []
  for (const folge of reihen([0, 1, 2, 3])) {
    const { server, alle } = await geraete(4)
    alle.forEach((d, i) => d.edit('athlete-1', () => ({ diary: [tag(`d${i}`, FELDER[i])] })))
    for (const i of folge) await alle[i].sync()
    try {
      await ruhe(server, alle)
      const da = alle.map((d) => ich(d).diary.map((e) => [e.weightKg, e.steps, e.sleepHours, e.note]))
      expect(da).toEqual(Array(4).fill([[80, 9000, 7, 'vier']]))
      expect(alle.flatMap((d) => d.conflicts)).toEqual([])
      expect(server.live('diary')).toHaveLength(1)
    } catch (e) {
      falsch.push(`${folge}: ${String(e).replace(/\s+/g, ' ').slice(0, 300)}`)
    }
  }
  expect(falsch).toEqual([])
})

test('vier Geräte gleichen denselben Tag gleichzeitig ab: ein Tag mit allem', async () => {
  const falsch: string[] = []
  for (let n = 0; n < 40; n++) {
    const { server, alle } = await geraete(4)
    let zufall = n * 7919 + 1
    alle.forEach((d, i) => {
      d.edit('athlete-1', () => ({ diary: [tag(`d${(i + n) % 4}`, FELDER[i])] }))
      d.vor = async () => { for (let k = (zufall = (zufall * 48271) % 2147483647) % 6; k > 0; k--) await new Promise((r) => setTimeout(r)) }
    })
    await Promise.all(alle.map((d) => d.sync()))
    for (const d of alle) d.vor = null
    try {
      await ruhe(server, alle)
      expect(alle.map((d) => ich(d).diary.map((e) => [e.weightKg, e.steps, e.sleepHours, e.note]))).toEqual(Array(4).fill([[80, 9000, 7, 'vier']]))
      expect(server.live('diary')).toHaveLength(1)
    } catch (e) {
      falsch.push(`${n}: ${String(e).replace(/\s+/g, ' ').slice(0, 300)}`)
    }
  }
  expect(falsch).toEqual([])
})

test('vier Geräte, vier Gewichte für denselben Tag: gefragt wird, und nach den Antworten sind alle gleich', async () => {
  const falsch: string[] = []
  for (const folge of reihen([0, 1, 2, 3])) {
    const { server, alle } = await geraete(4)
    alle.forEach((d, i) => d.edit('athlete-1', () => ({ diary: [tag(`d${i}`, { weightKg: 80 + i })] })))
    for (const i of folge) await alle[i].sync()
    let gefragt = 0
    for (let runde = 0; runde < 8; runde++) for (const d of alle) {
      await d.sync()
      for (const c of [...d.conflicts]) { gefragt++; await d.decide(c, 'theirs') }
      // Wie in der App: Nach einer Antwort gleicht sie sofort ab (`SyncPanel.tsx`).
      await d.sync()
    }
    const da = alle.map((d) => ich(d).diary.map((e) => e.weightKg))
    if (gefragt === 0 || new Set(da.map(String)).size !== 1 || da[0].length !== 1 || server.live('diary').length !== 1) falsch.push(`${folge}: Fragen ${gefragt}, ${JSON.stringify(da)}, Zeilen ${server.live('diary').length}`)
  }
  expect(falsch).toEqual([])
})

// --- Seitenweises Lesen -----------------------------------------------------------------------------------------------------------

const VIELE = 1203
const viele = () => Array.from({ length: VIELE }, (_, i) => workout(`w${String(i).padStart(4, '0')}`, `Einheit ${i}`))

for (const neu of [true, false]) {
  test(`${VIELE} Einheiten, ${neu ? 'ein neues Gerät liest' : 'ein Gerät liest nach langer Pause'} in Seiten, bei jeder Anfrage schreibt ein anderes: nichts fehlt, nichts kommt zurück`, async () => {
    const { server, alle: [a, alt] } = await geraete(2, neu ? { workouts: viele() } : {})
    if (!neu) {
      a.edit('athlete-1', () => ({ workouts: viele() }))
      expect(await a.sync()).toMatchObject({ ok: true })
    }
    const b = neu ? await Geraet.neu(server) : alt
    let n = 0
    let liest = 0
    b.vor = async (method, url) => {
      if (method === 'GET' && url.includes('athlete_series')) liest++
      if (method !== 'GET' || n >= 6) return
      const i = n++
      // Am Anfang der Liste (schon gelesen), in der Mitte und am Ende; dazu ein neuer Eintrag.
      a.edit('athlete-1', (x) => ({ workouts: [...x.workouts.filter((w) => w.id !== `w${String(i).padStart(4, '0')}` && w.id !== `w${600 + i}`.replace('w', 'w0')).map((w) => (w.id === `w00${20 + i}` || w.id === `w11${20 + i}` ? { ...w, title: `Geändert ${i}` } : w)), workout(`n${i}`, `Neu ${i}`)] }))
      await a.sync()
    }
    const bericht = await b.sync()
    b.vor = null
    expect(bericht.reason === null || bericht.ok === false).toBe(true)
    expect(liest, 'es wurde in Seiten gelesen').toBeGreaterThan(2)
    expect(n).toBe(6)
    await ruhe(server, [a, b])
    expect(b.conflicts).toEqual([])
    expect(ich(b).workouts).toHaveLength(VIELE - 12 + 6)
    expect(ich(b).workouts.filter((w) => w.title.startsWith('Geändert'))).toHaveLength(12)
    expect(server.live('workout')).toHaveLength(VIELE - 12 + 6)
  })
}

/**
 * Nach der Position gelesen fällt eine Zeile aus, sobald davor eine endgültig verschwindet: `purge_expired` räumt nachts
 * die Löschvermerke von Personen, die vor mehr als 90 Tagen gelöscht wurden. Wer auf der zweiten Seite als Erstes stand,
 * fehlte in der Liste und galt als «dort endgültig entfernt».
 */
for (const eigenes of [false, true])
  test(`mehr als 500 Personen, zwischen zwei Seiten räumt der Dienst einen alten Löschvermerk: niemand verschwindet${eigenes ? ', auch nicht mit Ungesendetem' : ''}`, async () => {
    const alle = Array.from({ length: 520 }, (_, i) => person(`p${String(i).padStart(3, '0')}`, `Person ${i}`, { workouts: i === 501 ? [workout('w', 'Bleibt')] : [] }))
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, { ...storeOf(...alle.slice(0, 130)), role: 'coach' })
    expect(await a.sync()).toMatchObject({ ok: true })
    for (let i = 130; i < alle.length; i += 130) {
      for (const x of alle.slice(i, i + 130)) a.bringBack(x)
      expect(await a.sync()).toMatchObject({ ok: true })
    }
    // Eine Löschung ist längst geräumt, die zweite steht noch als Vermerk da.
    a.removeAthlete('p001')
    expect(await a.sync()).toMatchObject({ ok: true })
    entfernt(server)
    a.removeAthlete('p000')
    expect(await a.sync()).toMatchObject({ ok: true })
    const vorher = a.data.athletes.map((x) => x.id)
    expect(vorher).toHaveLength(518)
    if (eigenes) a.edit('p501', (x) => ({ workouts: [...x.workouts, workout('neu', 'Ungesendet')] }))
    let seiten = 0
    a.vor = async (method, url) => {
      if (method === 'GET' && url.includes('athlete_documents') && !url.includes('athlete_id=in.') && ++seiten === 2) entfernt(server)
    }
    for (let i = 0; i < 3; i++) {
      await a.sync()
      expect(a.conflicts, `Lauf ${i + 1}: gelöscht hat niemand etwas`).toEqual([])
      expect(a.data.athletes.map((x) => x.id), `Lauf ${i + 1}: alle Personen sind noch da`).toEqual(vorher)
    }
    a.vor = null
    expect(seiten, 'es wurde in Seiten gelesen').toBeGreaterThan(1)
    expect(server.documents.filter((d) => !d.deleted_at)).toHaveLength(518)
    expect(lebend(server, 'w')).toHaveLength(1)
    expect(lebend(server, 'neu')).toHaveLength(eigenes ? 1 : 0)
  })

for (const was of ['Körperwert', 'Einheit'] as const)
  test(`${was}: dort gelöscht, hier geändert und während des Laufs auch hier gelöscht: Danach steht keine Frage ohne Inhalt da, und ein neuer Eintrag kommt an`, async () => {
    const wert = (kg: number) => ({ id: 'k', measuredOn: '2026-12-05', bodyWeightKg: kg, bodyFatPercent: null, restingHr: null, createdAt: '2026-12-05T06:00:00.000Z' })
    const leer = was === 'Körperwert' ? { biometrics: [] } : { workouts: [] }
    const voll = (n: number) => (was === 'Körperwert' ? { biometrics: [wert(n)] } : { workouts: [workout('w', `T${n}`)] })
    const { server, alle: [a, b] } = await geraete(2, voll(80))
    b.edit('athlete-1', () => voll(81))
    a.edit('athlete-1', () => leer)
    await a.sync()
    let gefragt = false
    b.vor = async () => {
      if (gefragt || b.conflicts.length === 0) return
      gefragt = true
      b.edit('athlete-1', () => leer)
    }
    // Etwas zum Senden: So gibt es nach dem Vergleich noch eine Anfrage, vor der gelöscht wird.
    b.edit('athlete-1', () => ({ notes: 'dazu' }))
    await b.sync()
    b.vor = null
    expect(gefragt, 'die Lage ist eingetreten').toBe(true)
    expect(b.conflicts).toEqual([])
    b.edit('athlete-1', () => voll(82))
    await ruhe(server, [a, b])
    for (const g of [a, b]) {
      expect(g.conflicts).toEqual([])
      expect(was === 'Körperwert' ? ich(g).biometrics.map((e) => e.bodyWeightKg) : ich(g).workouts.map((w) => w.title)).toEqual(was === 'Körperwert' ? [82] : ['T82'])
    }
  })
