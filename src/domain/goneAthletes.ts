import { sameHere } from './birth'
import type { StoredAthlete, StoredData, StoredTestDay } from '@/lib/store/localStore'
import { emptyAthlete } from '@/lib/store/schema'
import { isBlankPlaceholder } from '@/lib/store/placeholder'
import { ownProfileOf } from './accountAreas'

/**
 * Wer aus dem Bestand verschwunden ist, während dieser Reiter offen war, ohne
 * dass es hier jemand wollte: auf einem anderen Gerät oder in einem anderen
 * Fenster gelöscht, oder mit dem Teambestand gegangen.
 *
 * DER FEHLER, DEN DAS BEHEBT: War es die gewählte Person, rückte still die
 * erste der Liste nach. Eine offene Eingabe blieb stehen, und «Speichern» legte
 * den Wert der einen bei der anderen ab.
 *
 * Deshalb wechselt die App die Person nie von selbst. Gezeigt wird weiter die,
 * die gemeint war, bis jemand weitergeht. Was für sie noch eingetragen wird,
 * nimmt der Bestand nicht an; es liegt danach als Sicherung da
 * (`lib/store/foreignKeep.ts`).
 *
 * Der Bestand, der Abgleich und jeder Export kennen diese Personen nicht mehr.
 * Dass sie fehlen, übersteht aber ein Neuladen (`lib/store/goneMemory.ts`),
 * sonst stünde derselbe Bildschirm danach ohne ein Wort für jemand anderen da.
 * Rein: kein React, kein Speicher.
 */
export interface Gone {
  /** Der zuletzt bekannte Stand, auch derer, die gerade nicht gewählt waren (Gruppentest, Kiosk). */
  people: StoredAthlete[]
  /** Wen dieser Reiter weiter zeigt. */
  shown: string | null
  /**
   * Der leere Platzhalter eines frischen Geräts ist mehreren Personen gewichen.
   * Gezeigt wird schon der neue Bestand. Eine Eingabe, die noch auf demselben
   * Bildschirm steht, hat aber niemand für eine davon begonnen. Gilt, bis
   * jemand weitergeht oder den Bildschirm wechselt.
   */
  unsure: string | null
  /** Für wen zuletzt eine Eingabe abgewiesen wurde. */
  last: string[]
  /**
   * Wem der leere Platzhalter gewichen ist. Was für ihn begonnen wurde, gehört
   * `to`, auch wenn inzwischen jemand anderes gewählt ist. `null`: es kamen
   * mehrere an, und noch hat niemand gesagt, für wen es ist.
   */
  yielded: { from: string; to: string | null } | null
  /** Mit dem ganzen Bestand gegangen (anderes Konto, anderes Team): davon hält das Gerät nichts fest. */
  moved: string[]
  /**
   * Wem der Abgleich eine neue Kennung gab (`separate`, `lib/supabase/sync.ts`): die alte und die neue. Diese Person ist
   * nicht verschwunden. Was noch unter der alten begonnen wurde, gehört ihr.
   */
  renamed: Record<string, string>
}

export const NOBODY: Gone = { people: [], shown: null, unsure: null, last: [], yielded: null, moved: [], renamed: {} }

const has = (store: StoredData, id: string) => store.athletes.some((a) => a.id === id)

/** Name und was eine Messung zum Einordnen braucht: die Angaben selbst gehören einem Bestand, der dieses Gerät verlassen hat. */
const bareOf = (a: StoredAthlete): StoredAthlete => {
  const blank = emptyAthlete(a.id)
  const { onboardingCompletedAt, sex, birthDate } = a.profile
  return { ...blank, name: a.name, isSelf: a.isSelf, createdAt: a.createdAt, ...(a.origins ? { origins: a.origins } : {}), ...(a.uid ? { uid: a.uid } : {}), consent: a.consent, profile: { ...blank.profile, onboardingCompletedAt, sex, birthDate } }
}

/** Wer die Stelle der gewählten Person einnimmt, wenn es sie nicht mehr gibt: im eigenen Bereich das eigene Profil. */
export const nextActive = (athletes: StoredAthlete[], role: StoredData['role']): string => ((role === 'solo' ? ownProfileOf(athletes) : null) ?? athletes.find((a) => !a.archived) ?? athletes[0]).id

/**
 * Alte und neue Kennungen nach einem Schreibvorgang. Dieselbe Person ist, wer dieselbe Personenkennung trägt, sonst: im selben Augenblick angelegt wurde und
 * gleich heisst, und nur, wenn das auf keiner Seite auf eine zweite passt. Sonst gilt sie als verschwunden, und die App fragt.
 */
function renamedSince(gone: Gone, before: StoredData, after: StoredData): Record<string, string> {
  const same = (a: StoredAthlete) => (b: StoredAthlete) => sameHere(a, b) && a.name === b.name
  const now: Record<string, string> = {}
  for (const a of before.athletes) {
    if (has(after, a.id) || isBlankPlaceholder(a) || before.athletes.filter(same(a)).length > 1) continue
    const heirs = after.athletes.filter(same(a))
    if (heirs.length === 1 && !has(before, heirs[0].id)) now[a.id] = heirs[0].id
  }
  const known = Object.entries(gone.renamed).filter(([from]) => !has(after, from)).map(([from, to]) => [from, now[to] ?? to])
  return { ...Object.fromEntries(known), ...now }
}

/** Nach einem Schreibvorgang, den hier niemand ausgelöst hat. `bare`: der ganze Bestand hat das Gerät verlassen. */
export function departed(gone: Gone, before: StoredData, after: StoredData, bare = false): Gone {
  const renamed = renamedSince(gone, before, after)
  const left = before.athletes.filter((a) => !has(after, a.id) && !renamed[a.id])
  const people = [...gone.people.filter((p) => !has(after, p.id) && !left.some((a) => a.id === p.id)), ...left].map((a) => (bare ? bareOf(a) : a))
  const still = (id: string | null) => (id != null && !has(after, id) ? id : null)
  const active = left.find((a) => a.id === before.activeAthleteId)
  const last = gone.last.filter((id) => !has(after, id))
  // Kommt die Kennung des Platzhalters selbst noch an, ist sie eine Person wie jede andere.
  const yielded = gone.yielded && !has(after, gone.yielded.from) ? gone.yielded : null
  const moved = bare ? people.map((p) => p.id) : gone.moved.filter((id) => !has(after, id))
  if (gone.shown != null || !active) {
    if (people.length === 0) return Object.keys(renamed).length === 0 ? NOBODY : { ...NOBODY, renamed }
    return { people, shown: still(gone.shown), unsure: still(gone.unsure), last, yielded, moved, renamed }
  }
  if (!isBlankPlaceholder(active)) return { people, shown: active.id, unsure: null, last, yielded, moved, renamed }
  const clear = after.athletes.length < 2 || (after.role === 'solo' && ownProfileOf(after.athletes) != null)
  return { people, shown: null, unsure: clear ? null : active.id, last, yielded: { from: active.id, to: clear ? after.activeAthleteId : null }, moved, renamed }
}

/** Was davon ein Neuladen übersteht, je Person mit dem Zeitpunkt ihres Verschwindens. */
export interface GoneNote {
  shown: string | null
  people: { since: string; person: StoredAthlete }[]
  /** Neue Kennungen: ein angefangener Wert und die laufende Einheit nennen noch die alte. */
  renamed: { since: string; from: string; to: string }[]
}
/** So lange gilt der Vermerk: über den Testtag und die Nacht danach, nicht länger. */
export const GONE_NOTE_HOURS = 48

/**
 * Der Vermerk nach einer Änderung. Mehrere Reiter teilen ihn: wen ein anderer
 * noch zeigt, nimmt dieser nicht weg, nur wen er selbst gezeigt und mit
 * «Weiter» verabschiedet hat.
 */
export function noteGone(note: GoneNote, before: Gone, after: Gone, now: string): GoneNote {
  const known = new Map(note.people.map((p) => [p.person.id, p]))
  for (const p of after.people) if (!known.has(p.id) && !after.moved.includes(p.id) && !isBlankPlaceholder(p)) known.set(p.id, { since: now, person: bareOf(p) })
  const mine = after.shown != null && known.has(after.shown) ? after.shown : null
  const renamed = new Map(note.renamed.map((r) => [r.from, r]))
  for (const [from, to] of Object.entries(after.renamed)) if (renamed.get(from)?.to !== to) renamed.set(from, { since: now, from, to })
  return { shown: mine ?? (note.shown != null && note.shown === before.shown ? null : note.shown), people: [...known.values()], renamed: [...renamed.values()] }
}

/** Beim Start: wer noch immer fehlt und noch nicht zu lange. */
export function recalledGone(note: GoneNote, store: StoredData, now: string): Gone {
  const fresh = (since: string) => Date.parse(now) - Date.parse(since) < GONE_NOTE_HOURS * 3_600_000
  const people = note.people.filter((p) => fresh(p.since) && !has(store, p.person.id)).map((p) => bareOf(p.person))
  const renamed = Object.fromEntries(note.renamed.filter((r) => fresh(r.since) && !has(store, r.from) && has(store, r.to)).map((r) => [r.from, r.to]))
  if (people.length === 0 && Object.keys(renamed).length === 0) return NOBODY
  return { ...NOBODY, people, shown: people.some((p) => p.id === note.shown) ? note.shown : null, renamed }
}

/** Trägt den Bestand, auf dem eine verspätete Eingabe rechnet, und wen er wirklich zeigt. */
const SHOWN = Symbol('gezeigt')
type Borrowed = StoredData & { [SHOWN]?: string }

/**
 * Eine Eingabe, die für `id` begonnen hat und erst fertig wird, nachdem der
 * Bildschirm schon jemand anderen zeigt (eine Datei wird noch gelesen, eine
 * Antwort steht noch aus). Sie gehört weiter `id`; die Anzeige bleibt, wo sie ist.
 */
export const begunFor = (store: StoredData, id: string): StoredData => ({ ...store, activeAthleteId: id, [SHOWN]: store.activeAthleteId }) as Borrowed

/** Vor dem Schreiben: wieder die Person wählen, die der Reiter zeigt. */
export function handedBack(next: StoredData): StoredData {
  const { [SHOWN]: shown, ...rest } = next as Borrowed
  return shown === undefined ? next : { ...rest, activeAthleteId: shown }
}

/** Der Bestand, wie ihn dieser Reiter zeigt: mit der Person, die er noch zeigt. */
export function shownStore(store: StoredData, gone: Gone): StoredData {
  const person = gone.people.find((p) => p.id === gone.shown)
  return person ? { ...store, athletes: [...store.athletes, person], activeAthleteId: person.id } : store
}

/** Der Bestand, auf dem eine Eingabe rechnet: mit allen, für die sie gemeint sein kann. */
export function aimedStore(store: StoredData, gone: Gone): StoredData {
  if (gone.people.length === 0) return store
  return { ...store, athletes: [...store.athletes, ...gone.people], activeAthleteId: gone.shown ?? gone.unsure ?? store.activeAthleteId }
}

/** Für wen gilt, was für `id` begonnen wurde. */
export function heirOf(gone: Gone, id: string): string {
  const who = id === gone.yielded?.from ? (gone.yielded.to ?? id) : id
  return gone.renamed[who] ?? who
}

/** Ein Testtag, auf dem jede Person unter der Kennung steht, die `of` ihr gibt. */
export const withIds = (day: StoredTestDay, of: (id: string) => string): StoredTestDay => ({ ...day, athleteIds: day.athleteIds.map(of), absentIds: day.absentIds.map(of), skipped: day.skipped.map((x) => ({ ...x, athleteId: of(x.athleteId) })) })

/** Werte mehrerer Personen, je Kennung (`Kennung` oder `Kennung|Feld`): unter der, die jetzt gilt. Was dort schon steht, bleibt. */
export function ownValues<T>(gone: Gone, values: Record<string, T>): Record<string, T> {
  const old = Object.keys(values).filter((key) => gone.renamed[key.split('|')[0]])
  if (old.length === 0) return values
  const out = Object.fromEntries(Object.entries(values).filter(([key]) => !old.includes(key)))
  for (const key of old) {
    const [id, ...field] = key.split('|')
    const now = [gone.renamed[id], ...field].join('|')
    out[now] ??= values[key]
  }
  return out
}

/**
 * «Weiter» nach einer abgewiesenen Eingabe, die für niemanden begonnen war: jemand
 * hat nachgesehen, wer gewählt ist. Erst damit gehört ihr, was noch offen ist.
 */
export const decided = (gone: Gone, chosen: string): Gone => (gone.yielded != null && gone.yielded.to == null && gone.last.includes(gone.yielded.from) ? { ...gone, yielded: { ...gone.yielded, to: chosen } } : gone)

/** Eine Person, von der nur noch die Kennung bekannt ist (laufende Einheit nach dem Neuladen). */
export const withPerson = (gone: Gone, id: string): Gone => (gone.people.some((p) => p.id === id) ? gone : { ...gone, people: [...gone.people, emptyAthlete(id)] })

/**
 * Trennt, was eine Handlung in den Bestand schreibt, von dem, was sie für eine
 * verschwundene Person einträgt. `next: null`: für den Bestand ist nichts dabei.
 */
export function splitGone(store: StoredData, gone: Gone, wanted: StoredData): { next: StoredData | null; refused: { before: StoredData; next: StoredData } | null; gone: Gone } {
  if (gone.people.length === 0) return { next: wanted, refused: null, gone }
  const strays = wanted.athletes.filter((a) => !has(store, a.id) && gone.people.some((p) => p.id === a.id))
  const rest = wanted.athletes.filter((a) => !strays.includes(a))
  const athletes = rest.length === store.athletes.length && rest.every((a, i) => a === store.athletes[i]) ? store.athletes : rest
  const next = { ...wanted, athletes, activeAthleteId: athletes.some((a) => a.id === wanted.activeAthleteId) ? wanted.activeAthleteId : store.activeAthleteId }
  const same = (Object.keys(next) as (keyof StoredData)[]).every((key) => next[key] === store[key])
  const changed = strays.filter((a) => !gone.people.includes(a))
  if (changed.length === 0) return { next: same ? null : next, refused: null, gone }
  const people = gone.people.map((p) => changed.find((a) => a.id === p.id) ?? p)
  return {
    next: same ? null : next,
    refused: { before: { ...store, athletes: gone.people }, next: { ...store, athletes: people } },
    gone: { ...gone, people, last: changed.map((a) => a.id) },
  }
}
