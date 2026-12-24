import { expect, test } from '@playwright/test'
import { unpackAthletes } from '../src/domain/dayPack'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { sharedDocument, sharedOf, type Conflict } from '../src/domain/syncMerge'
import { SERIES_AREAS, entriesOf, fieldsOf, hashOf, type Entry, type RecordArea } from '../src/domain/syncRecords'
import { dayFields, disputed, type DayLists } from '../src/domain/syncDay'
import { KIND_OF } from '../src/domain/syncSeries'
import { athleteWithoutSensitive, showsNothing } from '../src/domain/sensitiveData'
import { isBlankPlaceholder } from '../src/lib/store/placeholder'
import { parseAthlete } from '../src/lib/store/schema'
import { Getippt, sichtVon } from './getippt'
import { PROFIL_LEER, PROFIL_WERTE } from './profilFelder'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Zufallsläufe: zwei oder drei Geräte eines Kontos legen an, ändern und löschen
 * durcheinander, setzen und leeren jede Angabe des Profils, dazwischen Abgleiche,
 * die an jeder Stelle abbrechen können. Danach muss gelten: nichts verloren,
 * nichts Gelöschtes zurück, alle Geräte gleich, und irgendwann schreibt niemand
 * mehr. In vielen Runden gleichen zwei oder drei Geräte ZUGLEICH ab: Vor jeder
 * Anfrage entscheidet der Zufall, welches weitermacht, und dazwischen trägt
 * manchmal jemand etwas ein.
 *
 * - Jeder getippte Wert steht am Ende im Konto, oder jemand hat ihn abgelöst, der
 *   ihn vor sich hatte: durch Tippen oder als Antwort auf eine Rückfrage
 *   (`getippt.ts`).
 *
 * Unterwegs, nach jeder Anfrage und jedem Lauf:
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
const unreadable = (server: KernServer, devices: Geraet[]) => [...server.documents.filter((r) => !r.deleted_at).map((r) => r.document), ...devices.flatMap((d) => (unpackAthletes((JSON.parse(d.speicher.getItem('kydon.data.v1')!) as { athletes: unknown[] }).athletes) as unknown[]))].filter((a) => !parseAthlete(a)).length

/**
 * Eine Rückfrage zu einem Tag, an dem auf keiner Seite etwas steht, das dieses Gerät gerade abgleicht. Hat jemand den Tag
 * während des Laufs geleert, ist sie in den Listen schon entschieden; sie geht mit dem nächsten Abgleich, der auf jede
 * Eingabe folgt (TB-d). Bliebe sie, meldete es der ruhige Schluss.
 */
function offersNothing(d: Geraet, c: Conflict): boolean {
  const area = c.area
  if (area !== 'diary' && area !== 'biometrics') return false
  const raw = d.athlete(c.athleteId)
  if (!raw) return false
  if (area === 'diary' && c.day && !disputed(raw.tage?.[c.day] ?? {}).some((f) => c.fields.includes(f))) return false
  const mine = entriesOf(d.k.readSyncBase()?.documents[c.athleteId]?.sensitive ? raw : athleteWithoutSensitive(raw), area).get(c.id)
  return [mine, c.theirs].every((e) => !e || fieldsOf(area, e).size === 0)
}

type Areas = readonly RecordArea[]
/** Ein geleerter oder gelöschter Tag: Seine Zeile bleibt, damit jedes Gerät weiss, was abgelöst ist. */
const leererTag = (r: { kind?: unknown; payload?: unknown }) => r.kind === 'diary' && dayFields(r.payload as Entry).size === 0
/** Was in den Listen der lebenden Tagebuchzeilen steht. */
const dayLists = (server: KernServer) => server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => ({ id: r.athlete_id, day: r.day, lists: (r.payload as { felder?: DayLists }).felder ?? {} }))
/** Ob der Wert an diesem Tag im Konto noch gilt, auch neben einem anderen, oder belegt abgelöst ist: Dann hat ihn jemand gesehen und ersetzt. */
function accounted(before: ReturnType<typeof dayLists>, after: ReturnType<typeof dayLists>, id: string, day: string, field: string, value: unknown) {
  const of = (rows: ReturnType<typeof dayLists>) => rows.filter((r) => r.id === id && r.day === day).flatMap((r) => r.lists[field] ?? [])
  const now = of(after)
  if (now.some((f) => f.live.some((e) => hashOf(e.v) === hashOf(value)))) return true
  const ids = of(before).flatMap((f) => f.live.filter((e) => hashOf(e.v) === hashOf(value)).map((e) => e.id))
  return ids.length > 0 && ids.every((x) => now.some((f) => f.over.includes(x)))
}
/** Ein Athlet, wie er im Konto steht: Dokument und Zeilen. */
function inAccount(server: KernServer, id: string): StoredAthlete | null {
  const row = server.documents.find((r) => r.athlete_id === id && !r.deleted_at)
  if (!row) return null
  const lists = Object.fromEntries(SERIES_AREAS.map((area) => [area, server.series.filter((r) => r.athlete_id === id && r.kind === KIND_OF[area] && !r.deleted_at && !leererTag(r)).map((r) => r.payload)]))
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
    const listsBefore = dayLists(server)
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
            // Strittig: Im Klartext steht nur einer der Werte, in den Listen des Tages stehen alle.
            if (area === 'diary' && accounted(listsBefore, dayLists(server), id, day, field, value)) continue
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
  /** So viele Zeilen nimmt der Dienst von diesem Gerät noch an, dann bricht die Verbindung: wie zwischen zwei Teilsendungen. */
  const limit = new Map<Geraet, number>()
  const request = server.request.bind(server)
  server.request = async (user, input, init) => {
    const url = typeof input === 'string' ? input : input.url
    const rows = limit.get(running)
    if (rows === undefined || !url.includes('push_series')) return request(user, input, init)
    const body = JSON.parse(String(init!.body)) as { p_rows: unknown[] }
    await request(user, input, { ...init, body: JSON.stringify({ ...body, p_rows: body.p_rows.slice(0, rows) }) })
    throw new TypeError('fetch failed')
  }
  waechter(server, human, () => sensitive, () => running, problems)

  const book = new Getippt(mode === 'mit')
  const seen = (d: Geraet) => sichtVon(d.data.athletes, mode === 'mit')
  const account = () => sichtVon(server.documents.flatMap((r) => (r.deleted_at ? [] : (inAccount(server, String(r.athlete_id)) ?? []))), mode === 'mit')

  /** Ein Handgriff eines Menschen an diesem Gerät; `false`: jetzt ist ein Abgleich dran. */
  const hand = (i: number): boolean => {
    const before = seen(devices[i])
    const did = act(devices[i])
    book.tippt(i, before, seen(devices[i]))
    return did
  }
  const act = (d: Geraet): boolean => {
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
      d.removeAthlete(a.id)
      // Schloss die Seite zwischen Löschvermerk und Bestand, ist die Person noch da, und jeder sieht sie: nichts gelöscht.
      if (!d.athlete(a.id)) {
        buried.add(a.id)
        human.add(a.id)
      }
    } else if (what < 0.61) {
      // Ein Tag im Tagebuch oder ein Körperwert: eintragen, ein Feld leeren, ganz löschen.
      const day = days ? '2026-12-05' : pick(['2026-12-05', '2026-12-06'])
      const body = next() < 0.3
      const how = next()
      const today = a.biometrics.find((e) => e.measuredOn === day)
      // Das Gewicht lässt sich in der App ändern, aber nicht leeren: Ein Körperwert ohne Gewicht wird nicht gespeichert.
      const field = body ? pick(how < 0.35 ? (['bodyFatPercent', 'restingHr'] as const) : (['bodyWeightKg', 'bodyFatPercent', 'restingHr'] as const)) : pick(['weightKg', 'weightKg', 'sleepHours', 'steps'] as const)
      // Kein Wert kommt zweimal vor: sonst hielte das Buch einen gleichen von anderswo für gesehen.
      const value = how < 0.35 ? null : { bodyWeightKg: 60 + ++n / 10, weightKg: 60 + n / 10, bodyFatPercent: 3 + n / 100, restingHr: 20 + n / 10, sleepHours: 1 + n / 100, steps: 5000 + n }[field]
      if (value === null) human.add(`${a.id}/${body ? 'biometrics' : 'diary'}/${day}`)
      const fresh = { id: `d${++n}`, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: now, updatedAt: now }
      const empty = { id: `b${n}`, measuredOn: day, bodyWeightKg: 60 + ++n / 10, bodyFatPercent: null, restingHr: null, createdAt: now }
      d.edit(a.id, (x) => {
        const diary = x.diary.filter((e) => e.day !== day)
        const biometrics = x.biometrics.filter((e) => e.measuredOn !== day)
        if (how < 0.2) return body ? { biometrics } : { diary }
        if (body) return { biometrics: [{ ...(today ?? empty), [field]: value }, ...biometrics] }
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

  /** Eine Rückfrage beantworten; der Zufall wählt. */
  const answer = async (i: number, c: Conflict) => {
    const d = devices[i]
    const choice = pick(['mine', 'theirs'] as const)
    const day = String(c.area === 'diary' ? (c.theirs?.day ?? d.athlete(c.athleteId)?.diary.find((e) => e.id === c.id)?.day) : c.id)
    const [before, there] = [seen(d), account()]
    if (!(await d.decide(c, choice))) return
    book.antwortet(i, c, choice === 'mine' ? 'hier' : 'dort', before, seen(d), there, day)
    if (c.area === 'person') decided.add(`person/${c.athleteId}`)
    human.add(c.area === 'person' ? c.athleteId : `${c.athleteId}/${c.area}/${day}`)
    if ((c.mineGone && choice === 'theirs') || (!c.theirs && choice === 'mine')) decided.add(`${c.area}/${c.id}`)
  }

  /** Läufe, bei denen ein anderer schrieb oder tippte: dann ist der Bestand am Ende zu Recht nicht der des Kontos. */
  const disturbed = new Set<number>()
  /** Hier nimmt der Speicher gerade nichts an: was jemand tippte, wäre nie entstanden. */
  const full = new Set<number>()

  const run = async (i: number, faulty: boolean) => {
    const d = devices[i]
    disturbed.delete(i)
    // Vor, während und nach jeder Anfrage, zwischen zwei Zeilen, und nach jedem Schreiben im Gerätespeicher.
    const at = Math.floor(next() * 15)
    const kind = pick(['offline', 'lost', 'stop', 'stopAfter', 500, 'voll', 'gesperrt', 'zeilen', 'schritt', 'schritt'] as const)
    let closed!: () => void
    const close = new Promise<'zu'>((r) => (closed = () => r('zu')))
    d.n = 0
    d.plan = null
    if (faulty && (kind === 'voll' || kind === 'gesperrt')) full.add(i)
    if (faulty && kind === 'voll') d.speicher.max = d.speicher.used + at * 1500
    else if (faulty && kind === 'gesperrt') d.speicher.gesperrt = ['kydon.data.v1', 'kydon.sync.base.v1', 'kydon.sync.v1'][at % 3]
    else if (faulty && kind === 'zeilen') limit.set(d, at % 4)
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
    d.vor = d.plan = null
    d.speicher.max = d.seite.schritte = Infinity
    d.speicher.gesperrt = null
    limit.delete(d)
    full.delete(i)
    if (outcome !== 'zu' && outcome.ok && !disturbed.has(i)) for (const w of abweichung(server, d)) problems.push(`meldet «abgeglichen» (${mode}): ${w}`)
    if (outcome !== 'zu' && outcome.reason === 'unreadable') problems.push(`unlesbar im Konto (${mode})`)
    if (outcome === 'zu') devices[i] = await d.neuGeladen()
    book.zeigt(i, seen(devices[i]))
    for (const c of devices[i].conflicts) if (offersNothing(devices[i], c)) problems.push(`leere Rückfrage (${mode}): ${JSON.stringify(c)}`)
  }

  /** Diese Geräte gleichen zugleich ab: Vor jeder Anfrage wartet jedes, bis der Zufall es weiterlässt. */
  const together = async (list: number[], faulty: () => boolean, busy: boolean) => {
    const waiting = new Map<number, (() => void)[]>(list.map((i) => [i, []]))
    let wake = () => {}
    for (const i of list) devices[i].vor = () => new Promise<void>((go) => (waiting.get(i)!.push(go), wake()))
    for (const i of list) void run(i, faulty()).then(() => (waiting.delete(i), wake()))
    let writes = server.writes.length
    let last = -1
    while (waiting.size > 0) {
      while ([...waiting.values()].some((w) => w.length === 0)) await new Promise<void>((r) => (wake = r))
      if (server.writes.length > writes) for (const i of waiting.keys()) if (i !== last) disturbed.add(i)
      writes = server.writes.length
      if (waiting.size === 0) break
      last = pick([...waiting.keys()])
      if (busy && next() < 0.1 && !full.has(last) && !devices[last].seite.zu && hand(last)) disturbed.add(last)
      running = devices[last]
      waiting.get(last)!.shift()!()
    }
  }

  for (let step = 0; step < 30; step++) {
    const i = Math.floor(next() * devices.length)
    if (devices[i].conflicts.length > 0 && next() < 0.1) await answer(i, pick(devices[i].conflicts))
    else if (!hand(i)) {
      const others = devices.map((_, j) => j).filter((j) => j !== i)
      await together([i, ...others.slice(0, Math.floor(next() * (others.length + 1)))], () => next() < 0.5, true)
    }
  }
  if (mode === 'wechselt') consent(false)

  // Alles zur Ruhe kommen lassen; Rückfragen beantwortet der Zufall.
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < devices.length; i++) {
      await together([i], () => false, false)
      const asked = devices[i].conflicts
      for (const c of asked) await answer(i, c)
      // Wie in der App: Nach einer Antwort gleicht sie sofort ab (`SyncPanel.tsx`).
      if (asked.length > 0) await devices[i].sync()
    }
  }
  const quiet = server.writes.length
  for (const d of [...devices, ...devices]) {
    const report = await d.sync()
    if (!report.ok) problems.push(`ein ruhiger Lauf scheitert (${mode}): ${JSON.stringify(report)}`)
  }
  if (server.writes.length !== quiet) problems.push(`keine Ruhe: ${server.writes.slice(quiet, quiet + 5)}`)
  for (const d of devices) for (const c of d.conflicts) problems.push(`Rückfrage bleibt: ${c.area}/${c.id}`)
  problems.push(...book.verloren(account()).map((w) => `still verloren (${mode}): ${w}`))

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
 * Der eine offene Fall der Gegenprüfung («gelöschtes Ergebnis zurück», Saat 79).
 * Gerät A sendet, erfährt davon nichts mehr und löscht; inzwischen hat B dasselbe
 * Dokument weitergeschrieben. Früher konnte A nicht wissen, ob das Ergebnis dort
 * von ihm ist, und fragte. Jetzt hält es fest, was es gesendet hat
 * (`SyncBase.sent`): Steht genau das dort, ist die Löschung eindeutig. Hat B aber
 * das Ergebnis selbst geändert, entscheidet ein Mensch.
 */
for (const other of ['unverändert', 'dort geändert, hier', 'dort geändert, dort'] as const) {
  test(`gesendet, Antwort verloren, gelöscht (${other}): ${other === 'unverändert' ? 'es bleibt gelöscht, ohne Frage' : 'eine Rückfrage, und die Antwort gilt überall'}`, async () => {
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
    b.edit('athlete-1', (x) => ({ results: [...x.results.map((r) => (r.id === 'r102' && other !== 'unverändert' ? { ...r, score: 3333 } : r)), result('r109', 109)] }))
    await b.sync()
    await a.sync()
    expect(a.athlete('athlete-1')!.results.map((r) => r.id)).not.toContain('r102')
    if (other !== 'unverändert') {
      expect(a.conflicts).toMatchObject([{ area: 'results', id: 'r102', mineGone: true }])
      await a.decide(a.conflicts[0], other === 'dort geändert, hier' ? 'mine' : 'theirs')
    }
    for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    for (const d of [a, b]) expect(d.athlete('athlete-1')!.results.map((r) => r.id).sort()).toEqual(other === 'dort geändert, dort' ? ['r1', 'r102', 'r109'] : ['r1', 'r109'])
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
    const there = () => server.series.filter((r) => r.entry_id === id && !r.deleted_at && !leererTag(r)).length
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

  // Saat 52372: Der Eintrag bleibt, nur steht nichts mehr darin. Das ist geleert, nicht «hier nie gesehen».
  if (area === 'diary') for (const how of ['lost', 'stopAfter'] as const) for (const schlaf of [null, 7]) for (const fremd of [false, true]) {
    test(`Tag geschrieben, ${how === 'lost' ? 'Antwort verloren' : 'Seite geschlossen'}${fremd ? ', dort geändert' : ''}, hier die einzige sichtbare Angabe geleert${schlaf ? ' (Schlaf steht noch da, ohne Einwilligung)' : ''}: ${fremd ? 'es wird gefragt' : 'es bleibt geleert, ohne Frage'}`, async () => {
      const { a, b } = await sent(how)
      const kg = (d: Geraet) => d.athlete('athlete-1')!.diary[0]?.weightKg ?? null
      if (fremd) {
        await b.sync()
        b.edit('athlete-1', change)
        await b.sync()
      }
      a.edit('athlete-1', (x) => ({ diary: x.diary.map((e) => ({ ...e, weightKg: null, sleepHours: schlaf })) }))
      if (fremd) {
        await a.sync()
        expect(a.conflicts).toMatchObject([{ area, id, theirs: { weightKg: 87 } }])
        await a.decide(a.conflicts[0], 'mine')
      }
      for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
      const dort = a.server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => (r.payload as { weightKg: number | null }).weightKg)
      expect([kg(a), kg(b), dort.find((v) => v !== null) ?? null]).toEqual([null, null, null])
      expect(a.athlete('athlete-1')!.diary[0]?.sleepHours ?? null, 'der Schlaf bleibt auf dem Gerät').toBe(schlaf)
    })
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
      expect(server.series.filter((r) => r.entry_id === id && !r.deleted_at && !leererTag(r)), `nach ${after} mal Speichern`).toEqual([])
    }
    // Auch nicht, wenn der Bestand gespeichert war und der gemeinsame Stand noch nicht: Er ist vorgemerkt.
    expect(asked).toBe(0)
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
        // Es bleibt die Zeile, die im Konto schon steht: So braucht es kein zweites Schreiben.
        const bleibt = vorher === 'beide neu' ? 'd2' : 'd1'
        a.edit('athlete-1', () => ({ diary: [dayOf('d1', 82)] }))
        a.plan = (_n, _method, url) => (url.includes('push_series') ? 'offline' : undefined)
        await a.sync()
        a.plan = null
        expect(a.conflicts).toMatchObject([{ area: 'diary', id: bleibt, fields: ['weightKg'] }])
        if (erst === 'abgeglichen, dann geantwortet') {
          await a.sync()
          expect(a.conflicts).toHaveLength(1)
          await b.sync()
          expect(b.athlete('athlete-1')!.diary.map((e) => e.weightKg), 'solange gefragt wird, bleibt dort alles').toEqual([87])
        }
        expect(await a.decide(a.conflicts[0], choice)).toBe(true)
        for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
        const kg = choice === 'mine' ? 82 : 87
        for (const d of [a, b]) expect(d.athlete('athlete-1')!.diary.map((e) => [e.id, e.weightKg])).toEqual([[bleibt, kg]])
        expect(server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => [r.entry_id, (r.payload as { weightKg: number }).weightKg])).toEqual([[bleibt, kg]])
      })
    }
  }
}

/** Behoben, die ersten fünf im Tagebuch mit der Tagesregel (docs/sync/TAGESREGEL.md): bleiben als Regression. */
for (const [saat, art] of [
  [52463, 'ein eingetragener Wert war still weg'],
  [8000087, 'ein geleerter Wert war still wieder da'],
  [8000037, 'ein ganzer Tag verschwand'],
  [8000520, '«abgeglichen», obwohl hier ein Eintrag fehlte'],
  [52477, 'eine Rückfrage ohne Inhalt'],
  // Körperwerte (`sync-person-frage.spec.ts`).
  [8000717, 'ein Körpergewicht war still weg: Person mit offener Frage gelöscht'],
  [920960, 'ein gelöschter Körperwert war ohne Frage wieder da'],
  [920377, 'ein Körpergewicht war still weg: Person dort gelöscht, während hier die Frage offen war'],
] as const)
  test(`behoben, Startwert ${saat}: ${art}`, async () => {
    expect(await play(saat)).toEqual([])
  })

/** Das Buch selbst: «Person behalten» hebt die Löschung der ganzen Person auf, aber kein einzeln geleertes Feld. */
for (const ganz of [true, false]) {
  test(`Buch: ${ganz ? 'Person gelöscht' : 'nur der Wert geleert'}, anderswo «Person behalten», der Wert kommt zurück: ${ganz ? 'kein Verlust' : 'gemeldet'}`, () => {
    const ort = 'u-1/biometrics/2026-12-05/bodyWeightKg'
    const [voll, ohne, weg] = [new Map([['u-1/athlete//name', '"Anna"'], [ort, '71']]), new Map([['u-1/athlete//name', '"Anna"']]), new Map<string, string>()]
    const buch = new Getippt()
    buch.tippt(1, ohne, voll)
    buch.tippt(1, voll, ganz ? weg : ohne)
    const frage = { athleteId: 'u-1', area: 'person', id: 'u-1', fields: [], theirs: null, mineGone: false } as unknown as Conflict
    buch.antwortet(2, frage, 'hier', ohne, ohne, ganz ? weg : ohne, 'u-1')
    expect(buch.verloren(voll)).toHaveLength(ganz ? 0 : 1)
  })
}
