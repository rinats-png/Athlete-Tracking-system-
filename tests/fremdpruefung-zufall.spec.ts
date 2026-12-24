import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import type { Conflict } from '../src/domain/syncMerge'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): Zufallsläufe, die tests/sync-zufall.spec.ts nicht erzeugt.
 * Dort läuft immer nur EIN Gerät, und während eines Abgleichs trägt niemand etwas ein. Hier:
 *
 * - mehrere Geräte gleichen gleichzeitig ab; welche Anfrage und welche Antwort als nächste
 *   ankommt, entscheidet die Saat, und dazwischen wird eingetragen, geändert und gelöscht;
 * - ein zweites Fenster desselben Geräts (derselbe Gerätespeicher, abgeglichen wird nacheinander);
 * - Uhren, die um Stunden bis Tage falsch gehen.
 *
 * Massstab ist die Herkunft: Jede Eingabe ist einmalig und kennt die Fassung, auf der sie entstand.
 * Am Ende muss jede Eingabe in der geltenden Fassung aufgegangen sein (jemand hat sie gesehen und
 * weitergeschrieben) oder in einer Rückfrage unterlegen haben. Sonst ging sie still verloren.
 *
 * `KYDON_SAAT=79 KYDON_LAEUFE=1 KYDON_ABLAUF=1` zeigt den Ablauf einer Saat. Gegen eine NACHBILDUNG des Servers.
 */
const RUNS = Number(process.env.KYDON_LAEUFE ?? 24)
const START = Number(process.env.KYDON_SAAT ?? 1)
const ABLAUF = process.env.KYDON_ABLAUF === '1'

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

type Bereich = 'workouts' | 'meals' | 'results' | 'diary' | 'biometrics' | 'athlete' | 'profile'
const LISTEN = ['workouts', 'meals', 'results'] as const
const AT = '2026-12-01T10:00:00.000Z'
const mahl = (id: string, note: string): StoredAthlete['meals'][number] => ({ id, day: '2026-12-01', slot: 'snack', items: [], note, createdAt: AT, updatedAt: AT })
/** Der eine Wert je Eintrag, an dem seine Fassung zu erkennen ist. */
const wertVon = (bereich: Bereich, feld: string, e: Record<string, unknown> | null | undefined): string | null => {
  if (!e) return null
  const v = bereich === 'workouts' ? e.title : bereich === 'meals' ? e.note : bereich === 'results' ? (e.values as Record<string, unknown>).distanceM : e[feld]
  return v == null || v === '' ? null : String(v)
}
/** Alle Fassungen eines Athleten: `Bereich/Kennung/Feld` → Wert. */
function fassungen(a: StoredAthlete | undefined): Map<string, string> {
  const out = new Map<string, string>()
  if (!a) return out
  const put = (key: string, v: string | null) => void (v != null && out.set(key, v))
  for (const l of LISTEN) for (const e of a[l]) put(`${l}/${e.id}/wert`, wertVon(l, 'wert', e as never))
  for (const e of a.diary) put(`diary/${e.day}/weightKg`, wertVon('diary', 'weightKg', e as never))
  for (const e of a.biometrics) put(`biometrics/${e.measuredOn}/bodyWeightKg`, wertVon('biometrics', 'bodyWeightKg', e as never))
  put('athlete/athlete/notes', wertVon('athlete', 'notes', a as never))
  for (const f of ['goal', 'position']) put(`profile/profile/${f}`, wertVon('profile', f, a.profile as never))
  return out
}

interface Knoten { eltern: Set<Knoten>; name: string; geloescht: boolean; entschieden: boolean }
interface Platz { g: Geraet; name: string; laeuft: Promise<unknown> | null; versatz: number; sicht: Map<string, Knoten>; speicher: number }

const Echt = Date
let versatz = 0
class Uhr extends Echt {
  constructor(...a: unknown[]) {
    if (a.length === 0) super(Echt.now() + versatz)
    else super(...(a as [number]))
  }
  static now() { return Echt.now() + versatz }
}

async function spiele(seed: number): Promise<string[]> {
  const next = random(seed)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)]
  const problems: string[] = []
  const log = (s: string) => void (ABLAUF && console.log(s))
  const server = new KernServer()
  server.time = Echt.now
  server.consentOf(USER, next() < 0.5)
  const falsch = next() < 0.4
  const fehler = next() < 0.7
  let n = 100

  // --- Herkunft ---
  const alle = new Map<string, Map<string, Knoten>>()
  const knoten = (key: string, wert: string) => alle.get(key)?.get(wert)
  const neuer = (key: string, wert: string, eltern: Knoten[], geloescht = false) => {
    const k: Knoten = { eltern: new Set(eltern), name: `${key}=${wert}`, geloescht, entschieden: false }
    if (!alle.has(key)) alle.set(key, new Map())
    alle.get(key)!.set(wert, k)
    return k
  }

  // --- Der Verkehr: jede Anfrage und jede Antwort wartet, bis sie dran ist ---
  const wartend: { p: Platz; weiter: () => void; was: string }[] = []
  const dran = (p: Platz, was: string) => new Promise<void>((weiter) => wartend.push({ p, weiter, was }))
  const blick = (halter: { p?: Platz }): KernServer => Object.assign(Object.create(server) as KernServer, {
    request: async (user: string, input: string | { url: string }, init?: RequestInit) => {
      const p = halter.p!
      const was = `${init?.method ?? 'GET'} ${(typeof input === 'string' ? input : input.url).replace(/^.*\/v1\//, '').slice(0, 40)}`
      const stoerung = fehler && !ruhe && next() < 0.06 ? pick(['weg', 'verloren'] as const) : null
      await dran(p, was)
      if (stoerung === 'weg') { log(`  ${p.name} ✗ ${was}`); throw new TypeError('fetch failed') }
      const antwort = await server.request(user, input, init)
      log(`  ${p.name} → ${was}${stoerung ? ' (Antwort verloren)' : ''}`)
      // Eine Antwort braucht auch ihre Zeit.
      if (next() < 0.5) await dran(p, `Antwort auf ${was}`)
      if (stoerung) throw new TypeError('fetch failed')
      return antwort
    },
  })
  /** Weiter erst, wenn jeder laufende Abgleich wieder auf eine Anfrage wartet: sonst hinge der Ablauf an der Rechenzeit. */
  const absetzen = async () => {
    for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r))
    for (let i = 0; i < 400 && plaetze.some((p) => p.laeuft && !wartend.some((w) => w.p === p)); i++) await new Promise((r) => setTimeout(r, 1))
  }
  let ruhe = false

  const plaetze: Platz[] = []
  const platz = async (von?: Platz): Promise<Platz> => {
    const halter: { p?: Platz } = {}
    const g = von ? await Geraet.neu(blick(halter), null, USER, von.g) : await Geraet.neu(blick(halter), plaetze.length === 0 ? storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A1')], results: [ergebnis('r1', 1)] })) : emptyData())
    const nr = von?.speicher ?? plaetze.length
    const p: Platz = { g, name: `G${nr}${von ? 'b' : ''}`, laeuft: null, versatz: von?.versatz ?? (falsch ? pick([0, 3_600_000, -3_600_000, 3 * 86_400_000, -3 * 86_400_000]) : 0), sicht: new Map(), speicher: nr }
    halter.p = p
    plaetze.push(p)
    return p
  }
  const ergebnis = (id: string, m: number): StoredAthlete['results'][number] => {
    const r = structuredClone(filledStore().athletes[0].results[0]) as unknown as { id: string; values: Record<string, number>; createdAt: string }
    return { ...r, id, values: { ...r.values, distanceM: m }, createdAt: AT } as unknown as StoredAthlete['results'][number]
  }

  const doppelte = new Set<string>()
  /** Was ein Fenster jetzt zeigt: daran hängt, was die nächste Eingabe dort gekannt hat. */
  const schau = () => {
    for (const p of plaetze) {
      const a = p.g.athlete('athlete-1')
      const da = fassungen(a)
      for (const [was, tage] of [['Tagebuch', a?.diary.map((e) => e.day)], ['Körperwerte', a?.biometrics.map((e) => e.measuredOn)]] as const) {
        const doppelt = tage?.find((t, i) => tage.indexOf(t) !== i)
        if (doppelt) doppelte.add(`${p.name}: ${was} ${doppelt} steht zweimal da`)
      }
      for (const [key, wert] of da) {
        const k = knoten(key, wert)
        if (k) p.sicht.set(key, k)
        else if (!knoten(key, wert)) { problems.push(`${p.name}: ${key}=${wert} hat niemand eingetragen`); neuer(key, wert, []) }
      }
    }
  }
  const mitUhr = async <T,>(p: Platz, fn: () => T | Promise<T>): Promise<T> => {
    versatz = p.versatz
    try { return await fn() } finally { await absetzen(); versatz = 0 }
  }

  const eingabe = async (p: Platz) => {
    const a = p.g.athlete('athlete-1')
    if (!a || (a.name === '' && a.workouts.length === 0)) return
    const bereich = pick(['workouts', 'workouts', 'meals', 'results', 'diary', 'diary', 'biometrics', 'athlete', 'profile'] as const)
    const nr = ++n
    const jetzt = () => new Date().toISOString()
    const edit = (patch: (x: StoredAthlete) => Partial<StoredAthlete>) => mitUhr(p, () => p.g.edit('athlete-1', patch))
    const setze = (key: string, wert: string) => {
      const vor = p.sicht.get(key)
      const da = fassungen(p.g.athlete('athlete-1')).get(key)
      const k = neuer(key, wert, da !== undefined && vor ? [vor] : [])
      p.sicht.set(key, k)
      log(`${p.name} trägt ein ${key}=${wert}${vor ? ` (statt ${vor.name.split('=')[1]})` : ''}`)
    }
    if (bereich === 'workouts' || bereich === 'meals' || bereich === 'results') {
      const list = a[bereich] as { id: string }[]
      const act = next()
      const e = list.length > 0 ? pick(list) : null
      if (!e || act < 0.35) {
        const id = `${bereich[0]}${nr}`
        setze(`${bereich}/${id}/wert`, bereich === 'results' ? String(nr) : `T${nr}`)
        return edit((x) => (bereich === 'workouts' ? { workouts: [...x.workouts, workout(id, `T${nr}`)] } : bereich === 'meals' ? { meals: [...x.meals, mahl(id, `T${nr}`)] } : { results: [...x.results, ergebnis(id, nr)] }))
      }
      const key = `${bereich}/${e.id}/wert`
      if (act < 0.75) {
        setze(key, bereich === 'results' ? String(nr) : `T${nr}`)
        return edit((x) => ({ [bereich]: (x[bereich] as { id: string }[]).map((y) => (y.id !== e.id ? y : bereich === 'results' ? { ...y, values: { ...(y as never as { values: object }).values, distanceM: nr } } : { ...y, [bereich === 'workouts' ? 'title' : 'note']: `T${nr}`, updatedAt: jetzt() })) }))
      }
      const vor = p.sicht.get(key)
      log(`${p.name} löscht ${key} (${vor?.name.split('=')[1]})`)
      p.sicht.set(key, neuer(key, `gelöscht ${nr}`, vor ? [vor] : [], true))
      return edit((x) => ({ [bereich]: (x[bereich] as { id: string }[]).filter((y) => y.id !== e.id) }))
    }
    if (bereich === 'diary') {
      const day = pick(['2026-12-05', '2026-12-06'])
      setze(`diary/${day}/weightKg`, String(40 + nr / 10))
      const leer = { id: `d${nr}`, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }
      return edit((x) => ({ diary: [...x.diary.filter((e) => e.day !== day), { ...(x.diary.find((e) => e.day === day) ?? leer), weightKg: 40 + nr / 10, updatedAt: jetzt() }] }))
    }
    if (bereich === 'biometrics') {
      const measuredOn = '2026-12-05'
      setze(`biometrics/${measuredOn}/bodyWeightKg`, String(40 + nr / 10))
      return edit((x) => ({ biometrics: [...x.biometrics.filter((e) => e.measuredOn !== measuredOn), { ...(x.biometrics.find((e) => e.measuredOn === measuredOn) ?? { id: `b${nr}`, measuredOn, bodyFatPercent: null, restingHr: null, createdAt: AT }), bodyWeightKg: 40 + nr / 10 }] }))
    }
    if (bereich === 'athlete') { setze('athlete/athlete/notes', `N${nr}`); return edit(() => ({ notes: `N${nr}` })) }
    const f = pick(['goal', 'position'])
    setze(`profile/profile/${f}`, `P${nr}`)
    return edit((x) => ({ profile: { ...x.profile, [f]: `P${nr}` } }))
  }

  const entscheide = async (p: Platz, c: Conflict) => {
    const wahl = pick(['mine', 'theirs'] as const)
    const a = p.g.athlete(c.athleteId)
    const tag = c.area === 'diary' ? String(c.theirs?.day ?? a?.diary.find((e) => e.id === c.id)?.day) : c.area === 'biometrics' ? String(c.theirs?.measuredOn ?? a?.biometrics.find((e) => e.id === c.id || e.measuredOn === c.id)?.measuredOn) : c.id
    const felder = c.area === 'diary' ? ['weightKg'] : c.area === 'biometrics' ? ['bodyWeightKg'] : c.area === 'athlete' ? ['notes'] : c.area === 'profile' ? ['goal', 'position'] : ['wert']
    const dort: Knoten[] = []
    const hier: Knoten[] = []
    /** Gefragt, und auf der gewählten Seite stand in diesem Feld nie etwas: die andere Fassung unterlag trotzdem. */
    const unterlegen: Knoten[] = []
    for (const f of felder) {
      if (c.fields.length > 0 && !c.fields.includes(f)) continue
      const [d0, h0] = [dort.length, hier.length]
      const key = `${c.area}/${c.area === 'athlete' || c.area === 'profile' ? c.area : tag}/${f}`
      const w = wertVon(c.area as Bereich, f, c.theirs)
      if (w != null && knoten(key, w)) dort.push(knoten(key, w)!)
      if (!c.theirs) dort.push(...[...(alle.get(key)?.values() ?? [])].filter((k) => k.geloescht))
      const m = fassungen(a).get(key)
      if (m != null) hier.push(knoten(key, m)!)
      else hier.push(...[...(alle.get(key)?.values() ?? [])].filter((k) => k.geloescht))
      const [gewaehlt, andere] = wahl === 'mine' ? [hier.slice(h0), dort.slice(d0)] : [dort.slice(d0), hier.slice(h0)]
      if (gewaehlt.length === 0) unterlegen.push(...andere)
    }
    const [bleibt, geht] = wahl === 'mine' ? [hier, dort] : [dort, hier]
    if (!(await mitUhr(p, () => p.g.decide(c, wahl)))) { log(`${p.name} Antwort auf ${c.area}/${c.id} nicht angenommen`); return }
    log(`${p.name} entscheidet ${c.area}/${c.id}: ${wahl}; bleibt ${bleibt.map((k) => k.name)}, geht ${geht.map((k) => k.name)}`)
    // Wer gewinnt, hat die andere Fassung gesehen — auch wenn später anderswo wieder anders entschieden wird.
    for (const k of bleibt) geht.forEach((g) => k.eltern.add(g))
    if (bleibt.length === 0) for (const k of geht) k.entschieden = true
    for (const k of unterlegen) k.entschieden = true
  }

  const frei = (p: Platz) => !plaetze.some((q) => q.speicher === p.speicher && q.laeuft)
  const starte = (p: Platz) => mitUhr(p, () => {
    log(`${p.name} beginnt den Abgleich`)
    const lauf: Promise<unknown> = p.g.sync().then((r) => { log(`${p.name} fertig ${JSON.stringify([r.ok, r.reason, r.conflicts])}`); return r })
    p.laeuft = lauf
    void lauf.then(() => { if (p.laeuft === lauf) p.laeuft = null })
  })
  const weiter = async () => {
    // Je Gerät der Reihe nach, zwischen den Geräten nach der Saat.
    const w = pick([...new Set(wartend.map((x) => x.p))])
    const [x] = wartend.splice(wartend.findIndex((y) => y.p === w), 1)
    await mitUhr(x.p, () => x.weiter())
  }
  const leeren = async () => {
    for (let i = 0; i < 4_000 && (wartend.length > 0 || plaetze.some((p) => p.laeuft)); i++) {
      if (wartend.length > 0) await weiter()
      else await new Promise((r) => setTimeout(r, 1))
      schau()
    }
    if (plaetze.some((p) => p.laeuft)) problems.push('ein Lauf endet nicht')
  }

  neuer('workouts/w1/wert', 'A1', [])
  neuer('results/r1/wert', '1', [])
  ruhe = true
  for (let i = 0; i < 2 + Math.floor(next() * 2); i++) {
    const p = await platz()
    await starte(p)
    await leeren()
  }
  if (next() < 0.35) await platz(pick(plaetze))
  schau()
  ruhe = false

  for (let step = 0; step < 90; step++) {
    const x = next()
    if (x < 0.55 && wartend.length > 0) await weiter()
    else if (x < 0.75) await eingabe(pick(plaetze))
    else if (x < 0.95) {
      const p = pick(plaetze)
      if (frei(p)) {
        const c = p.g.conflicts.filter((y) => y.athleteId === 'athlete-1' && y.area !== 'person')
        if (c.length > 0 && next() < 0.5) await entscheide(p, pick(c))
        else await starte(p)
      }
    } else if (fehler) {
      // Seite geschlossen und neu geöffnet, mitten im Lauf oder nicht.
      const i = Math.floor(next() * plaetze.length)
      const p = plaetze[i]
      p.g.seite.zu = true
      for (let j = wartend.length - 1; j >= 0; j--) if (wartend[j].p === p) wartend.splice(j, 1)
      const halter: { p?: Platz } = {}
      const g = await Geraet.neu(blick(halter), null, USER, p.g)
      plaetze[i] = halter.p = { ...p, g, laeuft: null }
      log(`${p.name} neu geladen`)
    }
    schau()
  }

  ruhe = true
  await leeren()
  for (let round = 0; round < 8; round++) for (const p of plaetze) {
    await starte(p)
    await leeren()
    for (let k = 0; k < 30 && p.g.conflicts.length > 0; k++) {
      const vor = p.g.conflicts.length
      await entscheide(p, p.g.conflicts[0])
      schau()
      if (p.g.conflicts.length === vor) { problems.push(`${p.name}: Rückfrage lässt sich nicht beantworten ${JSON.stringify(p.g.conflicts[0]).slice(0, 200)}`); break }
    }
    // Wie in der App: Nach einer Antwort gleicht sie sofort ab (`SyncPanel.tsx`).
    await starte(p)
    await leeren()
  }
  const still = server.writes.length
  for (const p of plaetze) {
    let bericht: unknown
    await starte(p)
    void p.laeuft?.then((r) => (bericht = r))
    await leeren()
    if (!(bericht as { ok?: boolean })?.ok) problems.push(`${p.name}: ein ruhiger Lauf scheitert ${JSON.stringify(bericht)}`)
  }
  if (server.writes.length !== still) problems.push(`keine Ruhe: ${server.writes.slice(still, still + 5)}`)

  // --- Urteil ---
  const ende = plaetze.map((p) => fassungen(p.g.athlete('athlete-1')))
  for (const [key, liste] of alle) {
    const werte = new Set(ende.map((e) => e.get(key) ?? '—'))
    if (werte.size > 1) { problems.push(`uneinig ${key}: ${ende.map((e, i) => `${plaetze[i].name} ${e.get(key) ?? '—'}`)}`); continue }
    const f = ende[0].get(key)
    const gedeckt = new Set<Knoten>()
    const decke = (k: Knoten) => { if (gedeckt.has(k)) return; gedeckt.add(k); k.eltern.forEach(decke) }
    if (f !== undefined) decke(liste.get(f)!)
    for (const k of liste.values()) if (k.entschieden || (f === undefined && k.geloescht)) decke(k)
    for (const k of liste.values()) if (!gedeckt.has(k)) problems.push(`${k.geloescht ? 'Gelöschtes still zurück' : 'still verloren'}: ${k.name}, es gilt ${f ?? '—'}`)
  }
  problems.push(...doppelte)
  return problems.map((p) => `Saat ${seed}: ${p}`)
}

/** Zwei Geräte auf gleichem Stand; `dazwischen` läuft auf A, während B zwischen «Köpfe lesen» und «Inhalt lesen» steht. */
async function zwischenKopfUndInhalt(hierB: (a: StoredAthlete) => Partial<StoredAthlete>, dortA: (a: StoredAthlete) => Partial<StoredAthlete>) {
  const server = new KernServer()
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { results: [{ ...filledStore().athletes[0].results[0], id: 'r1' }] })))
  await b.sync()
  const a = await Geraet.neu(server, emptyData())
  await a.sync()
  b.edit('athlete-1', hierB)
  a.edit('athlete-1', dortA)
  let gestoert = false
  const server2 = Object.assign(Object.create(server) as KernServer, {
    request: async (user: string, input: string | { url: string }, init?: RequestInit) => {
      const url = decodeURIComponent(typeof input === 'string' ? input : input.url)
      if (!gestoert && /athlete_documents\?select=athlete_id,\s*document/.test(url)) {
        gestoert = true
        expect((await a.sync()).ok, 'A gleicht ab').toBe(true)
      }
      return server.request(user, input, init)
    },
  })
  const b2 = await Geraet.neu(server2, null, USER, b)
  const bericht = await b2.sync()
  expect(gestoert, 'A schrieb zwischen den beiden Anfragen').toBe(true)
  const fragen = b2.conflicts.length
  await a.sync()
  return { a, b: b2, bericht, fragen }
}

test('Y2 schreibt ein anderes Gerät zwischen «Köpfe lesen» und «Inhalt lesen», bleibt dessen Notiz stehen', async () => {
  const { a, b } = await zwischenKopfUndInhalt((x) => ({ profile: { ...x.profile, goal: 'Ziel von B' } }), () => ({ notes: 'Notiz von A' }))
  for (const g of [a, b]) expect([g.athlete('athlete-1')!.notes, g.athlete('athlete-1')!.profile.goal]).toEqual(['Notiz von A', 'Ziel von B'])
})

test('Y3 dasselbe mit einem Messergebnis: was A eingetragen hat, bleibt', async () => {
  const { a, b } = await zwischenKopfUndInhalt((x) => ({ profile: { ...x.profile, goal: 'Ziel von B' } }), (x) => ({ results: [...x.results, { ...x.results[0], id: 'r2' }] }))
  for (const g of [a, b]) expect(g.athlete('athlete-1')!.results.map((r) => r.id).sort()).toEqual(['r1', 'r2'])
})

test('Y4 dasselbe, beide ändern dieselbe Angabe: jemand wird gefragt', async () => {
  const { a, b, fragen } = await zwischenKopfUndInhalt(() => ({ notes: 'Notiz von B' }), () => ({ notes: 'Notiz von A' }))
  expect(fragen, `A «${a.athlete('athlete-1')!.notes}», B «${b.athlete('athlete-1')!.notes}»`).toBe(1)
})

test('Y5 dasselbe, A berichtigt ein vorhandenes Messergebnis: die Berichtigung bleibt', async () => {
  const { a, b } = await zwischenKopfUndInhalt((x) => ({ profile: { ...x.profile, goal: 'Ziel von B' } }), (x) => ({ results: x.results.map((r) => ({ ...r, values: { ...r.values, distanceM: 1234 } })) }))
  for (const g of [a, b]) expect((g.athlete('athlete-1')!.results[0].values as Record<string, unknown>).distanceM).toBe(1234)
})

for (const wahl of ['mine', 'theirs'] as const) {
  test(`Y6 drei Geräte tragen denselben Tag ein, zwei davon gleichzeitig: ein Eintrag je Tag, und C wird nach dem Wert gefragt (${wahl === 'mine' ? 'hiesige' : 'dortige'} Fassung)`, async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich')))
    await a.sync()
    let gestoert = false
    const vonB = Object.assign(Object.create(server) as KernServer, {
      request: async (user: string, input: string | { url: string }, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.url
        const push = url.includes('push_series')
        // A schreibt seinen Tag, nachdem B gelesen und bevor B geschrieben hat; danach ist B ohne Netz.
        if (push && !gestoert) await a.sync()
        else if (gestoert) throw new TypeError('fetch failed')
        if (push) gestoert = true
        return server.request(user, input, init)
      },
    })
    const b0 = await Geraet.neu(server, emptyData())
    const c = await Geraet.neu(server, emptyData())
    await b0.sync()
    await c.sync()
    const tag = (g: Geraet, id: string, weightKg: number) => g.edit('athlete-1', () => ({ diary: [{ id, day: '2026-12-05', weightKg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }] }))
    tag(a, 'd1', 71)
    tag(b0, 'd2', 72)
    tag(c, 'd3', 73)
    const b = await Geraet.neu(vonB, null, USER, b0)
    await b.sync()
    expect(gestoert, 'B hat geschrieben').toBe(true)
    const tage = (g: Geraet) => g.athlete('athlete-1')!.diary.map((e) => `${e.day} ${e.weightKg}`)
    const verlauf: string[] = []
    const lauf = async (name: string, g: Geraet) => {
      await g.sync()
      verlauf.push(`${name} ${JSON.stringify(tage(g))} Fragen ${JSON.stringify(g.conflicts.map((x) => [x.id, x.fields, x.theirs?.weightKg ?? 'dort gelöscht']))}`)
      expect.soft(tage(g).length, `je Tag ein Eintrag — ${verlauf.join(' | ')}`).toBe(1)
    }
    await lauf('C', c)
    const b2 = await Geraet.neu(server, null, USER, b)
    await lauf('B', b2)
    for (let i = 0; i < 4 && b2.conflicts.length > 0; i++) await b2.decide(b2.conflicts[0], 'theirs')
    await lauf('B', b2)
    await lauf('C', c)
    // C hat 73 eingetragen und nie eine andere Fassung gesehen: die Frage muss zeigen, was sonst gilt.
    expect.soft(c.conflicts.map((x) => x.theirs?.weightKg ?? 'dort gelöscht'), verlauf.join(' | ')).toEqual([71])
    for (let i = 0; i < 4 && c.conflicts.length > 0; i++) await c.decide(c.conflicts[0], wahl)
    for (let i = 0; i < 2; i++) for (const [name, g] of [['C', c], ['A', a], ['B', b2]] as const) {
      await lauf(name, g)
      // Fragt danach noch ein Gerät, gilt die Fassung aus dem Konto: entschieden hat C.
      for (let k = 0; k < 4 && g.conflicts.length > 0; k++) await g.decide(g.conflicts[0], 'theirs')
    }
    for (const g of [a, b2, c]) expect.soft(tage(g), verlauf.join(' | ')).toEqual([`2026-12-05 ${wahl === 'mine' ? 73 : 71}`])
  })
}

/** Der Server, wie ihn ein Gerät sieht, dem vor seiner ersten passenden Anfrage etwas dazwischenkommt. */
const mitZwischenfall = (server: KernServer, passt: (url: string, method: string) => boolean, dann: () => Promise<unknown>) => {
  const zustand = { da: false }
  const blick = Object.assign(Object.create(server) as KernServer, {
    request: async (user: string, input: string | { url: string }, init?: RequestInit) => {
      if (!zustand.da && passt(typeof input === 'string' ? input : input.url, init?.method ?? 'GET')) {
        zustand.da = true
        await dann()
      }
      return server.request(user, input, init)
    },
  })
  return { blick, zustand }
}

test('Y7 eine Frage zum Tag ist offen, da kommt ein dritter Wert: der erste wird nicht still überschrieben', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich')))
  await a.sync()
  const b = await Geraet.neu(server, emptyData())
  await b.sync()
  const c0 = await Geraet.neu(server, emptyData())
  await c0.sync()
  const tag = (g: Geraet, id: string, weightKg: number) => g.edit('athlete-1', () => ({ diary: [{ id, day: '2026-12-05', weightKg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }] }))
  tag(a, 'd1', 71)
  tag(b, 'd2', 72)
  tag(c0, 'd3', 73)
  const { blick, zustand } = mitZwischenfall(server, (url) => url.includes('push_series'), async () => {
    await a.sync()
    await b.sync()
    expect(b.conflicts.map((x) => x.theirs?.weightKg), 'B wird nach 71 gefragt').toEqual([71])
  })
  const c = await Geraet.neu(blick, null, USER, c0)
  await c.sync()
  expect(zustand.da).toBe(true)
  // Alle gleichen weiter ab, noch hat niemand geantwortet. Sehen oder gefragt werden muss man nach jedem der drei Werte.
  const geraete = [['B', b], ['A', a], ['C', c]] as const
  for (let i = 0; i < 3; i++) for (const [, g] of geraete) await g.sync()
  const stand = geraete.map(([name, g]) => `${name} ${g.athlete('athlete-1')!.diary.map((e) => e.weightKg)} Fragen ${g.conflicts.map((x) => x.theirs?.weightKg ?? 'dort gelöscht')}`)
  const zuSehen = new Set(geraete.flatMap(([, g]) => [...g.athlete('athlete-1')!.diary.map((e) => e.weightKg), ...g.conflicts.map((x) => x.theirs?.weightKg)]))
  expect([71, 72, 73].filter((w) => !zuSehen.has(w)), stand.join(' | ')).toEqual([])
})

for (const gleichzeitig of [false, true]) {
  test(`Y8 Person hier gelöscht, dort inzwischen ein Training erfasst${gleichzeitig ? ', während die Löschung hochgeht' : ' (nacheinander)'}: jemand wird gefragt`, async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich'), person('p2', 'Zweite', { workouts: [workout('w1', 'Alt')] })))
    await a.sync()
    const b0 = await Geraet.neu(server, emptyData())
    await b0.sync()
    b0.removeAthlete('p2')
    const erfasst = async () => {
      a.edit('p2', (x) => ({ workouts: [...x.workouts, workout('w2', 'Neu')] }))
      expect((await a.sync()).ok).toBe(true)
    }
    if (!gleichzeitig) await erfasst()
    const { blick, zustand } = mitZwischenfall(server, (url, method) => method === 'PATCH' && url.includes('athlete_documents'), gleichzeitig ? erfasst : async () => {})
    const b = await Geraet.neu(blick, null, USER, b0)
    await b.sync()
    if (gleichzeitig) expect(zustand.da, 'A schrieb, bevor die Löschung ankam').toBe(true)
    await a.sync()
    const da = a.athlete('p2')?.workouts.map((w) => w.title) ?? []
    expect(da.includes('Neu') || a.conflicts.length + b.conflicts.length > 0, `A zeigt ${JSON.stringify(da)}, Fragen A ${a.conflicts.length}, B ${b.conflicts.length}`).toBe(true)
  })
}

/** Gefunden mit `KYDON_SAAT=147 tests/sync-zufall.spec.ts` (dort sonst grün). */
for (const antwort of ['tippt denselben Wert', 'mine', 'theirs'] as const) {
  test(`Y9 Frage zum Schlaf offen, das eigene Stressfeld ist schon oben; die Antwort (${antwort}) löscht es dort nicht`, async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich')))
    await a.sync()
    const b = await Geraet.neu(server, emptyData())
    await b.sync()
    const leer = { id: 'd1', day: '2026-12-05', weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: AT }
    a.edit('athlete-1', () => ({ diary: [{ ...leer, sleepHours: 2 }] }))
    await a.sync()
    b.edit('athlete-1', () => ({ diary: [{ ...leer, id: 'd2', sleepHours: 3, stress: 5 }] }))
    await b.sync()
    const imKonto = () => server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => r.payload as { sleepHours: number | null; stress: number | null; weightKg: number | null })
    // Im Klartext steht einer der beiden Werte, in den Listen stehen beide.
    expect(imKonto(), 'Stress ist oben, der Schlaf wird gefragt').toMatchObject([{ stress: 5 }])
    const schlaf = (server.live('diary')[0].payload as { felder: Record<string, { live: { v: unknown }[] }> }).felder.sleepHours.live.map((e) => e.v)
    expect(schlaf.sort()).toEqual([2, 3])
    expect(b.conflicts).toMatchObject([{ area: 'diary', fields: ['sleepHours'] }])
    b.edit('athlete-1', (x) => ({ diary: x.diary.map((e) => ({ ...e, weightKg: 95, ...(antwort === 'tippt denselben Wert' ? { sleepHours: 2 } : {}) })) }))
    if (antwort !== 'tippt denselben Wert') await b.decide(b.conflicts[0], antwort)
    const report = await b.sync()
    expect(report).toMatchObject({ ok: true, conflicts: [] })
    expect(imKonto(), 'B meldet «abgeglichen»').toMatchObject([{ sleepHours: antwort === 'mine' ? 3 : 2, stress: 5, weightKg: 95 }])
  })
}

const TEILE = 4
for (let teil = 0; teil < TEILE; teil++) {
  test(`Y1 Geräte gleichzeitig, Eingaben während des Abgleichs, zweites Fenster, falsche Uhren: keine Eingabe geht still verloren (${teil + 1}/${TEILE})`, async () => {
    const saaten = Array.from({ length: RUNS }, (_, i) => START + i).filter((_, i) => i % TEILE === teil)
    test.setTimeout(60_000 + saaten.length * 20_000)
    const problems: string[] = []
    globalThis.Date = Uhr as unknown as DateConstructor
    try {
      for (const s of saaten) problems.push(...(await spiele(s)))
    } finally {
      globalThis.Date = Echt
    }
    if (problems.length > 0) console.log(problems.slice(0, 60).join('\n'))
    expect(problems).toEqual([])
  })
}
