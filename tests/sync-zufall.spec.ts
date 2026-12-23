import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { sharedDocument, sharedOf, type Conflict } from '../src/domain/syncMerge'
import { SERIES_AREAS, entriesOf, fieldsOf, hashOf, type Entry, type RecordArea } from '../src/domain/syncRecords'
import { KIND_OF } from '../src/domain/syncSeries'
import { athleteWithoutSensitive, showsNothing } from '../src/domain/sensitiveData'
import { isBlankPlaceholder } from '../src/lib/store/placeholder'
import { parseAthlete } from '../src/lib/store/schema'
import { PROFIL_LEER, PROFIL_WERTE } from './profilFelder'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Zufallsläufe: zwei oder drei Geräte eines Kontos legen an, ändern und löschen
 * durcheinander, setzen und leeren jede Angabe des Profils, dazwischen Abgleiche,
 * die an jeder Stelle abbrechen können. Danach muss gelten: nichts verloren,
 * nichts Gelöschtes zurück, alle Geräte gleich, und irgendwann schreibt niemand
 * mehr. Mitten in manchen Läufen gleicht das andere Gerät ab oder jemand trägt
 * etwas ein. Unterwegs, nach jeder Anfrage und jedem Lauf:
 *
 * - Aus dem Konto verschwindet nur, was ein Mensch gelöscht hat oder was unter
 *   der bleibenden Kennung nachweislich dort steht ({@link waechter}).
 * - «Abgeglichen» meldet ein Gerät nur, wenn sein Bestand dem Konto entspricht
 *   ({@link abweichung}).
 * - Keine Rückfrage bietet zwei leere Fassungen an.
 *
 * Jede Saat ist wiederholbar: `KYDON_SAAT=79 npx playwright test tests/sync-zufall.spec.ts`.
 * Mehr Läufe: `KYDON_LAEUFE=300`. Gegen eine NACHBILDUNG des Servers.
 */

const RUNS = Number(process.env.KYDON_LAEUFE ?? 16)
const START = Number(process.env.KYDON_SAAT ?? 1)
const NOW = '2026-12-20T10:00:00.000Z'
type List = 'workouts' | 'results'

/** Feste Folge je Saat (mulberry32). */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const result = (id: string, n: number): StoredAthlete['results'][number] => ({ ...filledStore().athletes[0].results[0], id, createdAt: new Date(Date.parse(NOW) + n * 1000).toISOString() })
const start = () => storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A'), workout('w2', 'B')], results: [result('r1', 1)] }), person('u-anna', 'Anna'))

/** Alle Angaben des Profils, wie der Abgleich sie vergleicht; ohne Einwilligung ohne die gesundheitsnahen. */
const profileOf = (a: StoredAthlete, sensitive: boolean) => [...fieldsOf('profile', (sensitive ? a : athleteWithoutSensitive(a)).profile as unknown as Entry)].map(([k, v]) => `${k}=${hashOf(v)}`).sort().join()
/** Roh, wie es auf dem Gerät oder im Konto liegt: ein unlesbarer Athlet fehlte sonst einfach. */
const unreadable = (server: KernServer, devices: Geraet[]) => [...server.documents.filter((r) => !r.deleted_at).map((r) => r.document), ...devices.flatMap((d) => (JSON.parse(d.speicher.getItem('kydon.data.v1')!) as { athletes: unknown[] }).athletes)].filter((a) => !parseAthlete(a)).length

/** Eine Rückfrage zu einem Tag, an dem auf keiner Seite etwas steht, das dieses Gerät gerade abgleicht. */
function offersNothing(d: Geraet, c: Conflict): boolean {
  const area = c.area
  if (area !== 'diary' && area !== 'biometrics') return false
  const raw = d.athlete(c.athleteId)
  if (!raw) return false
  const mine = entriesOf(d.k.readSyncBase()?.documents[c.athleteId]?.sensitive ? raw : athleteWithoutSensitive(raw), area).get(c.id)
  return [mine, c.theirs].every((e) => !e || fieldsOf(area, e).size === 0)
}

type Areas = readonly RecordArea[]
/** Ein Athlet, wie er im Konto steht: Dokument und Zeilen. */
function inAccount(server: KernServer, id: string): StoredAthlete | null {
  const row = server.documents.find((r) => r.athlete_id === id && !r.deleted_at)
  if (!row) return null
  const lists = Object.fromEntries(SERIES_AREAS.map((area) => [area, server.series.filter((r) => r.athlete_id === id && r.kind === KIND_OF[area] && !r.deleted_at).map((r) => r.payload)]))
  return parseAthlete({ ...(row.document as object), ...lists })
}
/** Alles, was der Abgleich an einem Athleten vergleicht, je Datensatz mit seinem Fingerabdruck. */
function printsOf(athlete: StoredAthlete, sensitive: boolean): Map<string, string> {
  const a = sensitive ? athlete : athleteWithoutSensitive(athlete)
  const out = new Map(Object.entries(sharedDocument(a)).map(([k, v]) => [k, hashOf(v)]))
  for (const area of SERIES_AREAS) for (const [id, e] of entriesOf(a, area)) if (sensitive || area !== 'diary' || !showsNothing('diary', e)) out.set(`${area}/${id}`, hashOf(sharedOf(area, e)))
  return out
}
/** Worin der Bestand eines Geräts vom Konto abweicht, so weit es ihn abgleichen darf. */
function abweichung(server: KernServer, d: Geraet): string[] {
  const out: string[] = []
  const base = d.k.readSyncBase()
  const here = new Map(d.data.athletes.filter((a) => !isBlankPlaceholder(a)).map((a) => [a.id, a]))
  for (const id of new Set([...here.keys(), ...server.documents.filter((r) => !r.deleted_at).map((r) => String(r.athlete_id))])) {
    const [mine, there] = [here.get(id), inAccount(server, id)]
    if (!mine || !there) {
      out.push(`${id} fehlt ${mine ? 'im Konto' : 'hier'}`)
      continue
    }
    const [m, t] = [mine, there].map((a) => printsOf(a, base?.documents[id]?.sensitive ?? false))
    for (const key of new Set([...m.keys(), ...t.keys()])) if (m.get(key) !== t.get(key)) out.push(`${id} ${key} ${!m.has(key) ? 'fehlt hier' : !t.has(key) ? 'fehlt im Konto' : 'verschieden'}`)
  }
  return out
}

/**
 * Sieht jede Anfrage an den Dienst: Was danach im Konto fehlt, muss ein Mensch
 * gelöscht haben (`human`), oder es steht dort noch einmal, an demselben Tag unter
 * der bleibenden Kennung. Fehlt davon ein Wert, muss das Gerät ihn selbst halten
 * und danach fragen. Ohne Einwilligung zählt nur, was dort stehen darf: mit dem
 * Widerruf hat ein Mensch das Übrige räumen lassen.
 */
function waechter(server: KernServer, human: ReadonlySet<string>, sensitive: () => boolean, acting: () => Geraet, problems: string[]) {
  const daily: Areas = ['diary', 'biometrics']
  const lists: Areas = ['results', 'biometrics', ...SERIES_AREAS]
  const snapshot = () => new Map(server.documents.filter((r) => !r.deleted_at).map((r) => [String(r.athlete_id), inAccount(server, String(r.athlete_id))]))
  const request = server.request.bind(server)
  server.request = async (user, input, init) => {
    if ((init?.method ?? 'GET') === 'GET') return request(user, input, init)
    const before = new Map([...snapshot()].map(([id, a]) => [id, a && !sensitive() ? athleteWithoutSensitive(a) : a]))
    const answer = await request(user, input, init)
    const after = snapshot()
    for (const [id, was] of before) {
      if (human.has(id) || !was) continue
      const now = after.get(id)
      if (!now) {
        problems.push(`${id} verschwindet aus dem Konto`)
        continue
      }
      for (const area of lists) {
        const left = entriesOf(now, area as 'diary')
        for (const [key, entry] of entriesOf(was, area as 'diary')) {
          const day = String(entry.day ?? entry.measuredOn)
          if (area === 'diary' && !sensitive() && showsNothing('diary', entry)) continue
          if (left.has(key) || human.has(`${id}/${area}/${daily.includes(area) ? day : key}`)) continue
          if (!daily.includes(area)) {
            problems.push(`${id}/${area}/${key} verschwindet aus dem Konto`)
            continue
          }
          const twin = fieldsOf(area as 'diary', [...left.values()].find((e) => String(e.day ?? e.measuredOn) === day) ?? {})
          const d = acting()
          const asked = d.conflicts.filter((c) => c.athleteId === id && c.area === area && String(c.theirs?.day ?? c.theirs?.measuredOn) === day)
          const held = fieldsOf(area as 'diary', [...entriesOf(d.athlete(id) ?? was, area as 'diary').values()].find((e) => String(e.day ?? e.measuredOn) === day) ?? {})
          for (const [field, value] of fieldsOf(area as 'diary', entry)) {
            if (hashOf(twin.get(field)) === hashOf(value)) continue
            if (asked.some((c) => c.fields.includes(field)) && hashOf(held.get(field)) === hashOf(value)) continue
            problems.push(`${id}/${area}/${key} (${day}) verschwindet, ${field}=${JSON.stringify(value)} steht nirgends mehr im Konto`)
          }
        }
      }
    }
    return answer
  }
}

/** Was gesundheitsnah ist und ohne Einwilligung nie oben stehen darf. */
const LEAK = /sleep_|"(sleepHours|stress)":\d|"(bodyFatPercent|restingHr)":\d/

async function play(seed: number): Promise<string[]> {
  const next = random(seed)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)]
  const server = new KernServer()
  // Ein Drittel ohne Einwilligung, ein Drittel mit, ein Drittel wechselt unterwegs.
  const mode = pick(['ohne', 'mit', 'wechselt'] as const)
  /** In der Hälfte der Durchgänge schreiben alle vor allem am selben Tag: zwei Kennungen, ein Tag. */
  const days = next() < 0.5
  /** Was gerade gilt; ohne Zeile gilt nichts. */
  let sensitive = false
  const consent = (yes: boolean) => server.consentOf(USER, (sensitive = yes))
  if (mode !== 'ohne') consent(true)
  const devices = [await Geraet.neu(server, start())]
  await devices[0].sync()
  for (let i = 0; i < 1 + Math.floor(next() * 2); i++) {
    const d = await Geraet.neu(server)
    await d.sync()
    devices.push(d)
  }
  let n = 100
  const made = new Map<string, string>([['workouts/w1', 'athlete-1'], ['workouts/w2', 'athlete-1'], ['results/r1', 'athlete-1']])
  /** Gelöscht; und dabei: von jemandem geändert oder nach einer Rückfrage ausdrücklich behalten. */
  const killed = new Set<string>()
  const decided = new Set<string>()
  const buried = new Set<string>()
  const problems: string[] = []
  /** Was ein Mensch gelöscht oder zu einer Rückfrage entschieden hat: Athlet, `Athlet/Bereich/Kennung`, bei Tagesangaben der Tag. */
  const human = new Set<string>()

  let running = devices[0]
  /** So viele Zeilen nimmt der Dienst noch an, dann bricht die Verbindung: wie zwischen zwei Teilsendungen. */
  let rows = Infinity
  const request = server.request.bind(server)
  server.request = async (user, input, init) => {
    const url = typeof input === 'string' ? input : input.url
    if (rows === Infinity || !url.includes('push_series')) return request(user, input, init)
    const body = JSON.parse(String(init!.body)) as { p_rows: unknown[] }
    await request(user, input, { ...init, body: JSON.stringify({ ...body, p_rows: body.p_rows.slice(0, rows) }) })
    throw new TypeError('fetch failed')
  }
  waechter(server, human, () => sensitive, () => running, problems)

  /** Ein Handgriff eines Menschen an diesem Gerät; `false`: jetzt ist ein Abgleich dran. */
  const hand = (d: Geraet): boolean => {
    // Meist derselbe Athlet: gestritten wird nur, wo beide Geräte dasselbe anfassen.
    const a = next() < 0.5 ? (d.athlete('athlete-1') ?? pick(d.data.athletes)) : pick(d.data.athletes)
    const what = days && next() < 0.4 ? 0.5 : next()
    const list: List = next() < 0.6 ? 'workouts' : 'results'
    const entry = a[list].length > 0 ? pick(a[list] as { id: string }[]) : null
    const now = new Date().toISOString()
    if (what < 0.2) {
      const id = `${list[0]}${++n}`
      made.set(`${list}/${id}`, a.id)
      d.edit(a.id, (x) => (list === 'workouts' ? { workouts: [...x.workouts, workout(id, `T${n}`)] } : { results: [...x.results, result(id, n)] }))
    } else if (what < 0.28 && a.workouts.length > 0) {
      const { id } = pick(a.workouts)
      decided.add(`workouts/${id}`)
      d.edit(a.id, (x) => ({ workouts: x.workouts.map((w) => (w.id === id ? { ...w, title: `E${++n}`, updatedAt: now } : w)) }))
    } else if (what < 0.41 && entry) {
      killed.add(`${list}/${entry.id}`)
      human.add(`${a.id}/${list}/${entry.id}`)
      d.edit(a.id, (x) => ({ [list]: (x[list] as { id: string }[]).filter((e) => e.id !== entry.id) }))
    } else if (what < 0.45) {
      d.act((x) => ({ ...x, athletes: [...x.athletes, person(`u-${++n}`, `N${n}`)] }))
    } else if (what < 0.48 && a.id !== 'athlete-1' && d.data.athletes.length > 1) {
      buried.add(a.id)
      human.add(a.id)
      d.removeAthlete(a.id)
    } else if (what < 0.61) {
      // Ein Tag im Tagebuch oder ein Körperwert: eintragen, ein Feld leeren, ganz löschen.
      const day = days ? '2026-12-05' : pick(['2026-12-05', '2026-12-06'])
      const body = next() < 0.3
      const act = next()
      const field = body ? pick(['bodyWeightKg', 'bodyFatPercent', 'restingHr'] as const) : pick(['weightKg', 'weightKg', 'sleepHours', 'stress'] as const)
      const small = { bodyFatPercent: 30, sleepHours: 5, stress: 5 }[field as string]
      const value = act < 0.35 ? null : small ? 1 + (++n % small) : 60 + (++n % 40)
      if (value === null) human.add(`${a.id}/${body ? 'biometrics' : 'diary'}/${day}`)
      const fresh = { id: `d${++n}`, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: now, updatedAt: now }
      const empty = { id: `b${n}`, measuredOn: day, bodyWeightKg: null, bodyFatPercent: null, restingHr: null, createdAt: now }
      d.edit(a.id, (x) => {
        const diary = x.diary.filter((e) => e.day !== day)
        const biometrics = x.biometrics.filter((e) => e.measuredOn !== day)
        if (act < 0.2) return body ? { biometrics } : { diary }
        if (body) return { biometrics: [{ ...(x.biometrics.find((e) => e.measuredOn === day) ?? empty), [field]: value }, ...biometrics] }
        return { diary: [...diary, { ...(x.diary.find((e) => e.day === day) ?? fresh), [field]: value, updatedAt: now }] }
      })
    } else if (what < 0.66) {
      // Jede Angabe des Profils, gesetzt, geändert oder wieder geleert; mehrere auf einmal wie im Formular.
      const some = Array.from({ length: 4 }, () => pick(Object.keys(PROFIL_WERTE)))
      const to = Object.fromEntries(some.map((key) => [key, pick([...PROFIL_WERTE[key], PROFIL_LEER[key]])]))
      d.edit(a.id, (x) => ({ profile: { ...x.profile, ...to } }))
    } else if (what < 0.69) {
      const ruleId = pick(['sleep_deviation', 'stale_test'])
      const key = `${ruleId}:${pick(['a', 'b'])}`
      d.edit(a.id, (x) => ({ insightState: [{ key, ruleId, ruleVersion: '1', firstSeenAt: now, lastSeenAt: now, acknowledgedAt: null, dismissedAt: null, cooldownUntil: null }, ...x.insightState.filter((s) => s.key !== key)] }))
    } else if (what < 0.73) {
      const id = a.decisions[0]?.id ?? `e${++n}`
      const trigger = pick(['sleep_below_baseline', 'plateau'] as const)
      const base = { id, decidedOn: '2026-12-05', area: 'other' as const, observation: '', rationale: '', expected: '', reviewOn: null, actual: '', status: 'open' as const, metric: null, createdAt: now, reviewedAt: null }
      d.edit(a.id, (x) => ({ decisions: [{ ...base, trigger, decision: `D${++n}`, updatedAt: now }, ...x.decisions.filter((e) => e.id !== id)] }))
    } else if (what < 0.75 && mode === 'wechselt') consent(next() < 0.5)
    else return false
    return true
  }

  /** Vor der soundsovielten Anfrage geschieht etwas anderes: ein fremder Lauf, oder ein Handgriff an diesem Gerät. */
  let between: { after: number; what: () => Promise<void> | void } | null = null
  const guarded = server.request.bind(server)
  server.request = async (user, input, init) => {
    if (between && between.after-- === 0) {
      const { what } = between
      between = null
      await what()
    }
    return guarded(user, input, init)
  }

  const run = async (i: number, faulty: boolean, alone = false) => {
    const d = (running = devices[i])
    // Vor, während und nach jeder Anfrage, zwischen zwei Zeilen, und nach jedem Schreiben im Gerätespeicher.
    const at = Math.floor(next() * 15)
    const kind = pick(['offline', 'lost', 'stop', 'stopAfter', 500, 'voll', 'gesperrt', 'zeilen', 'schritt', 'schritt'] as const)
    let moved = false
    if (!alone && next() < 0.35) {
      const other = devices[(i + 1) % devices.length]
      const what = async () => {
        moved = true
        // Was der volle Speicher oder die geschlossene Seite nicht annimmt, ist nie entstanden.
        if (next() < 0.4) return void (d.seite.zu || (faulty && (kind === 'voll' || kind === 'gesperrt')) || hand(d))
        running = other
        const report = await other.sync()
        if (report.ok) for (const w of abweichung(server, other)) problems.push(`meldet mittendrin «abgeglichen» (${mode}): ${w}`)
        running = d
      }
      between = { after: Math.floor(next() * 10), what }
    }
    let closed!: () => void
    const close = new Promise<'zu'>((r) => (closed = () => r('zu')))
    d.n = 0
    d.plan = null
    if (faulty && kind === 'voll') d.speicher.max = d.speicher.used + at * 1500
    else if (faulty && kind === 'gesperrt') d.speicher.gesperrt = ['kydon.data.v1', 'kydon.sync.base.v1', 'kydon.sync.v1'][at % 3]
    else if (faulty && kind === 'zeilen') rows = at % 4
    else if (faulty && kind === 'schritt') Object.assign(d.seite, { schritte: 1 + at, beiZu: () => setTimeout(closed, 5) })
    else if (faulty) {
      // Die Hälfte trifft gezielt ein Schreiben: dort hängt mehr daran als an einem Lesen.
      const writes = next() < 0.5
      let nth = 0
      d.plan = (k, method): Fehler | undefined => {
        if (writes ? method === 'GET' || nth++ !== at % 4 : k !== at) return undefined
        if (kind === 'stop') closed()
        if (kind === 'stopAfter') setTimeout(closed, 5)
        return kind as Fehler
      }
    }
    const ended = await Promise.race([d.sync(), close])
    // Mit dem letzten Schreiben geschlossen: was der Lauf noch meldete, hat niemand gesehen.
    const outcome = d.seite.zu ? 'zu' : ended
    d.plan = null
    d.speicher.max = Infinity
    d.speicher.gesperrt = null
    d.seite.schritte = rows = Infinity
    between = null
    // Was während des Laufs dazukam, holt oder bringt erst der nächste.
    if (outcome !== 'zu' && outcome.ok && !moved) for (const w of abweichung(server, d)) problems.push(`meldet «abgeglichen» (${mode}): ${w}`)
    if (outcome !== 'zu' && outcome.reason === 'unreadable') problems.push(`unlesbar im Konto (${mode})`)
    if (outcome === 'zu') devices[i] = await d.neuGeladen()
    for (const c of devices[i].conflicts) if (offersNothing(devices[i], c)) problems.push(`leere Rückfrage (${mode}): ${JSON.stringify(c)}`)
  }

  for (let step = 0; step < 30; step++) {
    const d = pick(devices)
    if (!hand(d)) await run(devices.indexOf(d), next() < 0.6)
  }
  if (mode === 'wechselt') consent(false)

  // Alles zur Ruhe kommen lassen; Rückfragen beantwortet der Zufall.
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < devices.length; i++) {
      await run(i, false, true)
      for (const c of devices[i].conflicts) {
        const choice = pick(['mine', 'theirs'] as const)
        const day = c.area === 'diary' ? (c.theirs?.day ?? devices[i].athlete(c.athleteId)?.diary.find((e) => e.id === c.id)?.day) : c.id
        if (c.area === 'person') decided.add(`person/${c.athleteId}`)
        human.add(c.area === 'person' ? c.athleteId : `${c.athleteId}/${c.area}/${String(day)}`)
        if ((c.mineGone && choice === 'theirs') || (!c.theirs && choice === 'mine')) decided.add(`${c.area}/${c.id}`)
        await devices[i].decide(c, choice)
      }
    }
  }
  const quiet = server.writes.length
  for (const d of [...devices, ...devices]) {
    const report = await d.sync()
    if (!report.ok) problems.push(`ein ruhiger Lauf scheitert (${mode}): ${JSON.stringify(report)}`)
  }
  if (server.writes.length !== quiet) problems.push(`keine Ruhe: ${server.writes.slice(quiet, quiet + 5)}`)
  for (const d of devices) for (const c of d.conflicts) problems.push(`Rückfrage bleibt: ${c.area}/${c.id}`)

  for (const [key, owner] of made) {
    if (buried.has(owner)) continue
    const [area, id] = key.split('/') as [List, string]
    const there = devices.map((d) => d.data.athletes.some((a) => (a[area] as { id: string }[]).some((e) => e.id === id)))
    if (new Set(there).size > 1) problems.push(`uneinig: ${key} ${there}`)
    else if (!there[0] && !killed.has(key)) problems.push(`verloren: ${key}`)
    else if (there[0] && killed.has(key) && !decided.has(key)) problems.push(`Gelöschtes zurück: ${key}`)
  }
  for (const id of buried) {
    if (decided.has(`person/${id}`)) continue
    if (inAccount(server, id)) problems.push(`gelöschter Athlet noch im Konto: ${id}`)
    if (devices.some((d) => d.athlete(id))) problems.push(`gelöschter Athlet zurück: ${id}`)
  }
  const shown = devices.map((d) => d.data.athletes.map((a) => `${a.id}:${a.name}:${profileOf(a, mode === 'mit')}:${a.decisions.map((e) => e.decision).sort()}:${a.diary.filter((e) => e.weightKg != null).map((e) => e.day + e.weightKg).sort()}`).sort().join(' '))
  if (new Set(shown).size > 1) problems.push(`Geräte verschieden: ${shown.join(' || ')}`)
  if (unreadable(server, devices) > 0) problems.push('unlesbarer Athlet')
  if (mode !== 'mit' && LEAK.test(JSON.stringify([server.documents, server.series]))) problems.push(`gesundheitsnah ohne Einwilligung im Konto (${mode})`)
  return problems.map((p) => `Saat ${seed}: ${p}`)
}

/** Ein Tagebuchtag, an dem nur ein Gewicht steht. */
const dayOf = (id: string, weightKg: number): StoredAthlete['diary'][number] => ({ id, day: '2026-12-05', weightKg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW })

const PARTS = 4
for (let part = 0; part < PARTS; part++) {
  test(`durcheinander und mit Abbrüchen: nichts verloren, nichts zurück, danach Ruhe (${part + 1}/${PARTS})`, async () => {
    const seeds = Array.from({ length: RUNS }, (_, i) => START + i).filter((_, i) => i % PARTS === part)
    test.setTimeout(60_000 + seeds.length * 20_000)
    const problems: string[] = []
    for (const seed of seeds) problems.push(...(await play(seed)))
    expect(problems).toEqual([])
  })
}

test('die Liste der Prüffälle deckt jede Angabe des Profils ab', () => {
  expect(Object.keys(PROFIL_WERTE).sort()).toEqual(Object.keys(PROFIL_LEER).sort())
})

/**
 * Zufall findet nur, was oft genug vorkommt; hier kommt jede Angabe dran. Ändert
 * nur EINE Seite, gibt es nichts zu fragen und nichts zu melden: Eine Rückfrage
 * hiesse, dass das Zusammengeführte unlesbar geworden wäre (`syncMerge.ts`).
 */
test('jede Angabe des Profils: gesetzt, geändert und geleert kommt sie auf dem anderen Gerät an, ohne Rückfrage', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, start())
  await a.sync()
  const b = await Geraet.neu(server)
  await b.sync()
  const problems: string[] = []
  for (const [key, [one, other]] of Object.entries(PROFIL_WERTE)) {
    for (const [what, value] of [['gesetzt', one], ['geändert', other], ['geleert', PROFIL_LEER[key]]] as const) {
      // Der Einstieg geht nie zurück: der weitere Stand gilt.
      if (key === 'onboardingStep' && what === 'geleert') continue
      a.edit('athlete-1', (x) => ({ profile: { ...x.profile, [key]: value } }))
      // Das andere Gerät hat zugleich etwas Eigenes: so wird wirklich zusammengeführt.
      b.edit('athlete-1', (x) => ({ notes: `${key} ${what}`, results: x.results }))
      for (const d of [a, b, a]) {
        const report = await d.sync()
        if (!report.ok) problems.push(`${key} ${what}: ${JSON.stringify(report)}`)
        for (const c of d.conflicts) await d.decide(c, 'mine')
      }
      const seen = [a, b].map((d) => (d.athlete('athlete-1')?.profile as unknown as Entry | undefined)?.[key])
      for (const v of seen) if (hashOf(v) !== hashOf(value)) problems.push(`${key} ${what}: ${JSON.stringify(v)} statt ${JSON.stringify(value)}`)
      if (unreadable(server, [a, b]) > 0) problems.push(`${key} ${what}: unlesbar`)
    }
  }
  expect(problems).toEqual([])
})

/**
 * Der eine offene Fall der Gegenprüfung («gelöschtes Ergebnis zurück», Saat 79):
 * kein Fehler, sondern eine Antwort. Gerät A sendet, erfährt davon nichts mehr
 * und löscht; inzwischen hat B dasselbe Dokument weitergeschrieben. A kann nicht
 * wissen, ob das Ergebnis dort von ihm ist — also fragt es, und was gewählt
 * wird, gilt auf beiden Geräten.
 */
for (const choice of ['mine', 'theirs'] as const) {
  test(`gesendet, Antwort verloren, gelöscht: eine Rückfrage, und «${choice === 'mine' ? 'hier' : 'dort'}» gilt überall`, async () => {
    const server = new KernServer()
    let a = await Geraet.neu(server, start())
    await a.sync()
    const b = await Geraet.neu(server)
    await b.sync()
    a.edit('athlete-1', (x) => ({ results: [...x.results, result('r102', 102)] }))
    let closed!: () => void
    const close = new Promise<void>((r) => (closed = r))
    a.plan = (_n, method) => {
      if (method !== 'PATCH') return undefined
      setTimeout(closed, 5)
      return 'stopAfter'
    }
    await Promise.race([a.sync(), close])
    a = await a.neuGeladen()
    a.edit('athlete-1', (x) => ({ results: x.results.filter((r) => r.id !== 'r102') }))
    await b.sync()
    b.edit('athlete-1', (x) => ({ results: [...x.results, result('r109', 109)] }))
    await b.sync()
    expect(await a.sync()).toMatchObject({ ok: false, conflicts: ['athlete-1'] })
    expect(a.conflicts).toMatchObject([{ area: 'results', id: 'r102', mineGone: true }])
    expect(a.athlete('athlete-1')!.results.map((r) => r.id)).not.toContain('r102')
    await a.decide(a.conflicts[0], choice)
    for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    for (const d of [a, b]) expect(d.athlete('athlete-1')!.results.map((r) => r.id).sort()).toEqual(choice === 'mine' ? ['r1', 'r109'] : ['r1', 'r102', 'r109'])
  })
}

/**
 * Dasselbe bei den Einträgen in eigenen Zeilen (Saat 10041 und 30293). Dort kam
 * der gelöschte Eintrag ohne Frage zurück: Der gemeinsame Stand kannte die Zeile
 * nicht, also galt sie als neu von einem anderen Gerät.
 */
const alone = () => storeOf(person('athlete-1', 'Ich'))
const ROWS: { area: 'workouts' | 'diary'; id: string; add: Partial<StoredAthlete>; change: (a: StoredAthlete) => Partial<StoredAthlete>; empty: Partial<StoredAthlete> }[] = [
  { area: 'workouts', id: 'w9', add: { workouts: [workout('w9', 'Neu')] }, change: (a) => ({ workouts: a.workouts.map((w) => ({ ...w, title: 'Dort geändert', updatedAt: NOW })) }), empty: { workouts: [] } },
  { area: 'diary', id: 'd9', add: { diary: [dayOf('d9', 82)] }, change: (a) => ({ diary: a.diary.map((e) => ({ ...e, weightKg: 87 })) }), empty: { diary: [] } },
]
for (const { area, id, add, change, empty } of ROWS) {
  /** A hat den Eintrag geschrieben, aber keine Antwort bekommen. */
  const sent = async (how: 'lost' | 'stopAfter') => {
    const server = new KernServer()
    const first = await Geraet.neu(server, alone())
    await first.sync()
    const b = await Geraet.neu(server)
    await b.sync()
    first.edit('athlete-1', () => add)
    let closed!: () => void
    const close = new Promise<void>((r) => (closed = r))
    first.plan = (_n, _method, url) => {
      if (!url.includes('push_series')) return undefined
      if (how === 'stopAfter') setTimeout(closed, 5)
      return how
    }
    await Promise.race([first.sync(), close])
    first.plan = null
    const a = how === 'lost' ? first : await first.neuGeladen()
    const there = () => server.series.filter((r) => r.entry_id === id && !r.deleted_at).length
    const here = (d: Geraet) => entriesOf(d.athlete('athlete-1')!, area).has(id)
    expect(there()).toBe(1)
    return { a, b, here, there }
  }
  for (const how of ['lost', 'stopAfter'] as const) {
    test(`${area}: geschrieben, ${how === 'lost' ? 'Antwort verloren' : 'Seite geschlossen'}, hier gelöscht: es bleibt gelöscht, ohne Frage`, async () => {
      const { a, b, here, there } = await sent(how)
      a.edit('athlete-1', () => empty)
      for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      expect([here(a), here(b), there()]).toEqual([false, false, 0])
    })
    for (const choice of ['mine', 'theirs'] as const) {
      test(`${area}: geschrieben, ${how === 'lost' ? 'Antwort verloren' : 'Seite geschlossen'}, dort geändert, hier gelöscht: eine Frage, und «${choice === 'mine' ? 'hier' : 'dort'}» gilt überall`, async () => {
        const { a, b, here, there } = await sent(how)
        await b.sync()
        b.edit('athlete-1', change)
        await b.sync()
        a.edit('athlete-1', () => empty)
        await a.sync()
        expect(a.conflicts).toMatchObject([{ area, id, mineGone: true }])
        expect([here(a), there()]).toEqual([false, 1])
        await a.decide(a.conflicts[0], choice)
        for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
        expect([here(a), here(b), there()]).toEqual(choice === 'mine' ? [false, false, 0] : [true, true, 1])
      })
    }
  }

  test(`${area}: geholt, die Seite schliesst nach irgendeinem Speichern, gelöscht: nichts kommt ohne Frage zurück`, async () => {
    let asked = 0
    for (let after = 1; after <= 12; after++) {
      const server = new KernServer()
      const b = await Geraet.neu(server, alone())
      await b.sync()
      let a = await Geraet.neu(server)
      await a.sync()
      b.edit('athlete-1', () => add)
      await b.sync()
      const close = new Promise<void>((r) => Object.assign(a.seite, { schritte: after, beiZu: () => setTimeout(r, 5) }))
      await Promise.race([a.sync(), close])
      a.seite.schritte = Infinity
      if (a.seite.zu) a = await a.neuGeladen()
      if (!entriesOf(a.athlete('athlete-1')!, area).has(id)) continue
      a.edit('athlete-1', () => empty)
      await a.sync()
      asked += a.conflicts.length
      expect(entriesOf(a.athlete('athlete-1')!, area).has(id), `nach ${after} mal Speichern`).toBe(false)
      for (const c of a.conflicts) await a.decide(c, 'mine')
      for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      expect(server.series.filter((r) => r.entry_id === id && !r.deleted_at), `nach ${after} mal Speichern`).toEqual([])
    }
    // Der Fall kam vor: der Bestand war gespeichert, der gemeinsame Stand noch nicht.
    expect(asked).toBeGreaterThan(0)
  })

  test(`${area}: gelöscht und angekommen, auf dem anderen Gerät zurückgeholt: er ist ohne Frage wieder da`, async () => {
    const server = new KernServer()
    const a = await Geraet.neu(server, alone())
    a.edit('athlete-1', () => add)
    await a.sync()
    const b = await Geraet.neu(server)
    await b.sync()
    a.edit('athlete-1', () => empty)
    for (const d of [a, b]) await d.sync()
    b.edit('athlete-1', () => add)
    for (const d of [b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    expect(entriesOf(a.athlete('athlete-1')!, area).has(id)).toBe(true)
  })
}

/**
 * Zwei Geräte legen denselben Tag an, jedes unter eigener Kennung und mit anderem
 * Gewicht (Saat 172), oder eines ersetzt den gemeinsamen Tag durch einen neuen,
 * während das andere ihn ändert (Saat 100732). Dieses führt zusammen, fragt, und
 * der Lauf bricht ab, bevor der Tag unter der bleibenden Kennung im Konto steht.
 * Die andere Kennung darf danach nicht gelöscht werden, ohne dass es ihn dort gibt.
 */
for (const vorher of ['beide neu', 'dort ersetzt, hier geändert'] as const) {
  for (const erst of ['abgeglichen, dann geantwortet', 'geantwortet, dann abgeglichen'] as const) {
    for (const choice of ['mine', 'theirs'] as const) {
      test(`derselbe Tag unter zwei Kennungen (${vorher}), Gewicht strittig, das Schreiben bricht ab, ${erst} mit «${choice === 'mine' ? 'hier' : 'dort'}»: der Tag steht überall`, async () => {
        const server = new KernServer()
        const a = await Geraet.neu(server, start())
        if (vorher === 'dort ersetzt, hier geändert') a.edit('athlete-1', () => ({ diary: [dayOf('d1', 80)] }))
        await a.sync()
        const b = await Geraet.neu(server)
        await b.sync()
        b.edit('athlete-1', () => ({ diary: [dayOf('d2', 87)] }))
        await b.sync()
        // Die Kennung hier ist die kleinere und bleibt.
        a.edit('athlete-1', () => ({ diary: [dayOf('d1', 82)] }))
        a.plan = (_n, _method, url) => (url.includes('push_series') ? 'offline' : undefined)
        await a.sync()
        a.plan = null
        expect(a.conflicts).toMatchObject([{ area: 'diary', id: 'd1', fields: ['weightKg'] }])
        if (erst === 'abgeglichen, dann geantwortet') {
          await a.sync()
          expect(a.conflicts).toHaveLength(1)
          await b.sync()
          expect(b.athlete('athlete-1')!.diary.map((e) => e.weightKg), 'solange gefragt wird, bleibt dort alles').toEqual([87])
        }
        expect(await a.decide(a.conflicts[0], choice)).toBe(true)
        for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
        const kg = choice === 'mine' ? 82 : 87
        for (const d of [a, b]) expect(d.athlete('athlete-1')!.diary.map((e) => [e.id, e.weightKg])).toEqual([['d1', kg]])
        expect(server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => [r.entry_id, (r.payload as { weightKg: number }).weightKg])).toEqual([['d1', kg]])
      })
    }
  }
}
