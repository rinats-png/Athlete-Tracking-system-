import { HEALTH_CATEGORIES, HEALTH_CONSENT_VERSION, type HealthCategory } from '@/lib/store/schema'
import type { StoredHealth } from '@/lib/store/localStore'
import { hashOf } from './syncRecords'

/**
 * Einwilligung und Widerruf je Kategorie: ABSTAMMUNG STATT UHRZEIT.
 *
 * DER FEHLER, DEN DAS BEHEBT: ob eine Einwilligung vor oder nach einem Widerruf
 * lag, entschied der Vergleich zweier Zeiten, und die kamen von zwei Geräten.
 * Ging eine Uhr falsch, lebte Widerrufenes wieder auf oder Gültiges verschwand.
 *
 * JEDE ZUSAGE HAT EINE KENNUNG, ihren Zeitpunkt. Er wird nur auf Gleichheit
 * geprüft. Einträge und Freigaben tragen die Kennung der Zusage, unter der sie
 * entstanden. Ein Widerruf nennt die Zusagen, die das Gerät kannte (`grants`),
 * eine Zusage die Widerrufe, die es kannte (`knew`):
 *
 *   ended   ein Widerruf nennt sie
 *   open    unklar: hier unbekannt, oder es gibt einen Widerruf, von dem sie
 *           nichts wusste. Ihre Einträge bleiben, wo sie sind; nichts wird
 *           gelöscht, gesendet oder freigegeben, bis der Mensch es sagt
 *   valid   sonst
 *
 * Zusammengeführt wird durch Vereinigen. Die Listen wachsen nur, darum ist die
 * Reihenfolge, in der Geräte zusammenkommen, einerlei.
 *
 * ZUSAGEN EINER ÄLTEREN FASSUNG haben drei Stellen nach der Sekunde, neue mehr
 * (`isMarked`). Eine ältere App schreibt `grantedAt` und `withdrawnAt` als Text
 * zurück und lässt nur die Listen weg; die Unterscheidung übersteht das. Nur für
 * die alten gilt noch die Zeit: sie sind widerrufen, wenn sie nicht nach dem
 * Widerruf liegen, denn jede neue Einwilligung überschrieb dort die frühere.
 * Das gilt innerhalb EINES Stands. Kommen Zusage und Widerruf von zwei Seiten,
 * die nichts voneinander wussten, sagt die Uhr nichts: dann ist sie unklar.
 *
 * WAS DIE ÄLTERE APP LIEST, steht in denselben zwei Feldern (`rowFrom`): ihr
 * gilt jeder Widerruf, der dasteht, als letztes Wort. Trägt `withdrawnAt` mehr
 * Stellen, hat diese Fassung es geschrieben, und die Zusage daneben gilt (es
 * liegt davor) oder ist unklar (beide gleich). Ohne die Stellen ist es ein
 * Widerruf dieser Zusage; liegt er vor ihr, ist er es vielleicht nicht, und sie
 * ist unklar.
 */

export type ConsentState = 'missing' | 'granted' | 'withdrawn' | 'outdated' | 'open'
export type Standing = 'valid' | 'open' | 'ended'

type HealthConsent = StoredHealth['consents'][number]
type Grant = NonNullable<HealthConsent['grants']>[number]
type Withdrawal = NonNullable<HealthConsent['withdrawals']>[number]
interface Lists {
  grants: Grant[]
  withdrawals: Withdrawal[]
}
type Entry = { id: string; createdAt: string; updatedAt: string; grant?: string }

/** Welche Liste zu welcher Kategorie gehört. Eine Stelle, damit der Widerruf nichts übersieht. */
export const LIST_OF = {
  lab: 'labs',
  symptoms: 'symptoms',
  cycle: 'cycle',
  selfImage: 'selfImage',
  meds: 'meds',
  photos: 'photos',
} as const satisfies Record<HealthCategory, keyof StoredHealth>

const listOf = (health: StoredHealth, category: HealthCategory) => health[LIST_OF[category]] as unknown as Entry[]
const withList = (health: StoredHealth, category: HealthCategory, list: Entry[]): StoredHealth => ({ ...health, [LIST_OF[category]]: list })
const rowOf = (health: StoredHealth, category: HealthCategory) => health.consents.find((c) => c.category === category)

// --- Kennungen -----------------------------------------------------------------

/** Ob ein Zeitpunkt in dieser Fassung geschrieben ist: mehr als drei Stellen nach der Sekunde. */
export const isMarked = (at: string): boolean => /\.\d{4,}Z$/.test(at)
/**
 * Unter welcher Zusage ein Eintrag entstand, wenn zwei Fassungen es verschieden
 * sagen; `first` ist die, die sonst gilt. Eine ältere App lässt die Kennung weg,
 * und eine alte ist vielleicht nur ergänzt (`labelled`): dann gilt die neue.
 */
export const grantLabel = (first: string | undefined, other: string | undefined): string | undefined => (first && (isMarked(first) || !other || !isMarked(other)) ? first : (other ?? first))
/** Millisekunden. Die zusätzlichen Stellen zählen nicht; nicht jeder Browser liest sie gleich. */
const ms = (at: string): number => Date.parse(at.replace(/(\.\d{3})\d+Z$/, '$1Z'))
const canonical = (at: string): string => (isMarked(at) || Number.isNaN(ms(at)) ? at : new Date(at).toISOString())
const marked = (at: string): string => (isMarked(at) ? at : at.replace(/Z$/, '000000Z'))
const unmarked = (at: string): string => at.replace(/000000Z$/, 'Z')

const order = (a: string, b: string): number => ms(a) - ms(b) || (a < b ? -1 : a > b ? 1 : 0)
const newest = (times: string[]): string | null => times.reduce<string | null>((max, t) => (max == null || order(t, max) > 0 ? t : max), null)

/** `at`, aber nach allem in `past`, auch wenn die Uhr des Geräts nachgeht. Der Zufall hält zwei solche Geräte auseinander. */
function after(at: string, past: (string | null | undefined)[]): string {
  const last = newest(past.filter((t): t is string => t != null))
  return last == null || ms(at) > ms(last) ? new Date(ms(at)).toISOString() : new Date(ms(last) + 1 + Math.floor(Math.random() * 500)).toISOString()
}
/** Die Kennung einer neuen Zusage oder einer nachgestellten Fassung: ihr Zeitpunkt und zufällige Stellen. Die erste ist null, damit niemand aufrundet. */
const grantId = (at: string): string => at.replace('Z', `0${String(1 + Math.floor(Math.random() * 99_999)).padStart(5, '0')}Z`)

/**
 * Dieselbe Zusage: gleiche Kennung, oder die eine hat die zusätzlichen Stellen
 * unterwegs verloren (jemand rundete auf Millisekunden) und der Rest ist gleich.
 */
const sameGrant = (a: string, b: string): boolean => a === b || (isMarked(a) !== isMarked(b) && ms(a) === ms(b))

/** Der Zweifel an einer Zusage einer älteren App: unklar zurückgeschrieben, oder neben einem Widerruf, der sie nicht kannte. */
const unclear = (at: string) => `alt:${at}`
/**
 * Der Zweifel an einer Zusage aus einer Datei. Er fällt weg, wenn dieselbe Person
 * sie auf dem Gerät oder im Konto auch ohne Datei hat; dort erfährt sie auch von
 * einem Widerruf. Für eine Kopie unter anderer Kennung gilt das nicht (`recognised`).
 */
const fromAFile = (at: string) => `datei:${at}`
/**
 * Der Zweifel, weil auf diesem Gerät alles fehlt, was es zu der Zusage schon
 * einmal hatte (`doubtMissing`). Er gilt nur hier: auf den Server geht er nicht.
 */
const missingHere = (since: string) => `fehlt:${since}`
const onlyHere = (doubt: string): boolean => doubt.startsWith('fehlt:')

// --- Listen --------------------------------------------------------------------

const union = (...lists: string[][]): string[] => [...new Set(lists.flat())].sort()

/** Was die beiden Felder sagen, die jede Fassung schreibt (siehe oben). */
function derived({ grantedAt, withdrawnAt, version }: HealthConsent): Lists {
  const at = grantedAt && unmarked(canonical(grantedAt))
  const end = withdrawnAt && unmarked(canonical(withdrawnAt))
  if (!at) return { grants: [], withdrawals: end ? [{ at: end, grants: [] }] : [] }
  const grant = (knew: string[], doubts: string[] = []): Grant => ({ at, version, knew, doubts })
  if (!end) return { grants: [grant([])], withdrawals: [] }
  const doubted = grant([], [unclear(at)])
  if (ms(end) === ms(at)) return { grants: [doubted], withdrawals: [] }
  if (isMarked(withdrawnAt)) return { grants: [grant([end])], withdrawals: [{ at: end, grants: [] }] }
  // Ein Widerruf VOR der Zusage: seine Uhr ging nach, oder die zusätzlichen Stellen gingen unterwegs verloren. Beides ist möglich.
  return ms(end) < ms(at) ? { grants: [doubted], withdrawals: [{ at: end, grants: [] }] } : { grants: [grant([])], withdrawals: [{ at: end, grants: [at] }] }
}

/** Ob die Zeile ohne Listen kam: von einer älteren App, oder nie anders. */
const isPlain = (c: HealthConsent): boolean => c.grants == null && c.withdrawals == null
const listsOf = (c: HealthConsent | undefined): Lists => (!c ? { grants: [], withdrawals: [] } : isPlain(c) ? derived(c) : { grants: c.grants ?? [], withdrawals: c.withdrawals ?? [] })

const grantOf = (grants: Grant[], at: string): Grant | undefined => grants.find((g) => g.at === at) ?? grants.find((g) => sameGrant(g.at, at))

function standing({ grants, withdrawals }: Lists, at: string): Standing {
  const own = grantOf(grants, at)
  const knew = new Set(own?.knew)
  if (endings({ grants, withdrawals }, at).length > 0) return 'ended'
  if (!own || own.doubts.some((d) => !knew.has(d)) || (isMarked(own.at) && withdrawals.some((w) => !knew.has(w.at)))) return 'open'
  return 'valid'
}
/** Die Widerrufe, die diese Zusage treffen. */
function endings({ grants, withdrawals }: Lists, at: string): string[] {
  const own = grantOf(grants, at)
  const id = own?.at ?? at
  const byTime = !isMarked(id) && !own?.doubts.includes(unclear(id))
  return withdrawals.filter((w) => w.grants.some((g) => sameGrant(g, id)) || (byTime && !own?.knew.includes(w.at) && order(w.at, id) >= 0)).map((w) => w.at)
}
const ofStanding = (lists: Lists, wanted: Standing): Grant[] => lists.grants.filter((g) => standing(lists, g.at) === wanted)
const current = (lists: Lists): Grant | null => {
  const pick = (from: Grant[]) => from.find((g) => g.at === newest(from.map((x) => x.at))) ?? null
  return pick(ofStanding(lists, 'valid')) ?? pick(ofStanding(lists, 'open')) ?? pick(lists.grants)
}

/** Die Zeile zu den Listen, mitsamt den beiden Feldern für ältere Fassungen (siehe oben). */
function rowFrom(category: HealthCategory, { grants, withdrawals }: Lists): HealthConsent {
  const lists: Lists = {
    grants: [...grants].map((g) => ({ ...g, knew: union(g.knew), doubts: union(g.doubts) })).sort((a, b) => order(a.at, b.at)),
    withdrawals: [...withdrawals].map((w) => ({ ...w, grants: union(w.grants) })).sort((a, b) => order(a.at, b.at)),
  }
  const now = current(lists)
  const times = lists.withdrawals.map((w) => w.at)
  let withdrawnAt = newest(times)
  if (now) {
    const state = standing(lists, now.at)
    const before = newest(times.filter((t) => order(t, now.at) < 0))
    withdrawnAt = state === 'valid' ? before && marked(before) : state === 'open' ? marked(now.at) : newest(endings(lists, now.at))
  }
  return { category, grantedAt: now?.at ?? null, withdrawnAt, version: now?.version ?? '', ...lists }
}

/**
 * Die alten Zusagen aus `own`, die `other` nicht kennt, während es von einem Widerruf weiss, den hier niemand kennt:
 * unklar, gleich in welcher Reihenfolge die beiden Uhren sie nennen. Das kostet eine Nachfrage, wenn jemand nach dem
 * Widerruf auf dem älteren Gerät neu eingewilligt hat; ob er davon wusste, sagt die ältere App nicht.
 */
function strangers(own: Lists, other: Lists): Grant[] {
  const news = other.withdrawals.filter((w) => !own.withdrawals.some((x) => x.at === w.at))
  return own.grants.map((g) => {
    const strange = !isMarked(g.at) && !grantOf(other.grants, g.at) && news.some((w) => !g.knew.includes(w.at) && !w.grants.some((x) => sameGrant(x, g.at)))
    return strange ? { ...g, doubts: union(g.doubts, [unclear(g.at)]) } : g
  })
}

function merged(a: Lists, b: Lists): Lists {
  const grants = new Map(strangers(a, b).map((g) => [g.at, g]))
  for (const g of strangers(b, a)) {
    const own = grants.get(g.at) ?? [...grants.values()].find((x) => sameGrant(x.at, g.at))
    if (!own) grants.set(g.at, g)
    else {
      // Die Schreibweise mit den zusätzlichen Stellen ist die genauere. Ihr Fehlen allein ist dann kein Zweifel mehr.
      const at = isMarked(own.at) ? own.at : g.at
      const lost = own.at === g.at ? null : unclear(isMarked(own.at) ? g.at : own.at)
      grants.delete(own.at)
      const doubt = fromAFile(at)
      const vouched = own.doubts.includes(doubt) !== g.doubts.includes(doubt) ? [doubt] : []
      grants.set(at, { at, version: own.version > g.version ? own.version : g.version, knew: union(own.knew, g.knew, vouched), doubts: union(own.doubts, g.doubts).filter((d) => d !== lost) })
    }
  }
  const withdrawals = new Map(a.withdrawals.map((w) => [w.at, w]))
  for (const w of b.withdrawals) withdrawals.set(w.at, { at: w.at, grants: union(withdrawals.get(w.at)?.grants ?? [], w.grants) })
  return { grants: [...grants.values()], withdrawals: [...withdrawals.values()] }
}

/** Zwei Stände derselben Einwilligungen: je Kategorie alles, was der eine oder der andere weiss. */
export function mergeConsents(mine: HealthConsent[], theirs: HealthConsent[]): HealthConsent[] {
  const both = new Map(mine.map((c) => [c.category, c]))
  for (const c of theirs) {
    const own = both.get(c.category)
    both.set(c.category, own ? rowFrom(c.category, merged(listsOf(own), listsOf(c))) : c)
  }
  return [...both.values()]
}
/** Dieselben Einwilligungen mit ausgeschriebenen Listen: so gehen sie auf den Server. */
export const spelledOut = (consents: HealthConsent[]): HealthConsent[] => consents.map((c) => rowFrom(c.category, listsOf(c)))

/** Ob zwei Stände dasselbe sagen, in welcher Reihenfolge und Schreibweise auch immer. */
export function sameConsents(a: HealthConsent[], b: HealthConsent[]): boolean {
  const print = (list: HealthConsent[]) => JSON.stringify(spelledOut(list).sort((x, y) => (x.category < y.category ? -1 : 1)))
  return print(a) === print(b)
}

// --- Fragen --------------------------------------------------------------------

export interface CategoryConsent {
  category: HealthCategory
  state: ConsentState
  grantedAt: string | null
  version: string
}

export function consentFor(health: StoredHealth, category: HealthCategory): CategoryConsent {
  const lists = listsOf(rowOf(health, category))
  const now = current(lists)
  if (!now) return { category, state: lists.withdrawals.length > 0 ? 'withdrawn' : 'missing', grantedAt: null, version: '' }
  const its = standing(lists, now.at)
  const state = its === 'ended' ? 'withdrawn' : its === 'open' ? 'open' : now.version !== HEALTH_CONSENT_VERSION ? 'outdated' : 'granted'
  return { category, state, grantedAt: now.at, version: now.version }
}

/** Ob eine Kategorie benutzt werden darf. Alles andere als «granted» heisst nein. */
export function hasConsent(health: StoredHealth, category: HealthCategory): boolean {
  return consentFor(health, category).state === 'granted'
}

export function allConsents(health: StoredHealth): CategoryConsent[] {
  return HEALTH_CATEGORIES.map((c) => consentFor(health, c))
}

/** Ob in dieser Kategorie je etwas widerrufen wurde oder unklar ist. */
export const wasEverWithdrawn = (c: HealthConsent | undefined): boolean => {
  const { grants, withdrawals } = listsOf(c)
  return withdrawals.length > 0 || grants.some((g) => g.doubts.length > 0)
}

/** Die Zusagen, unter denen diese Einträge entstanden. Ohne Kennung kommt jede in Frage. */
export function grantsUnder(health: StoredHealth, category: HealthCategory): string[] {
  const list = listOf(health, category)
  const now = activeGrant(health, category)
  return union(labelsIn(list), now ? [now] : [], list.some((e) => !e.grant) ? listsOf(rowOf(health, category)).grants.map((g) => g.at) : [])
}
/** Wie es um die Zusagen steht, auf die sich etwas beruft. */
export const grantsStanding = (c: HealthConsent | undefined, grants: string[]): Standing[] => grants.map((at) => standing(listsOf(c), at))
/**
 * Ob eine ältere App an dieser Einwilligung geschrieben haben kann (`theirs`
 * kommt ohne Listen zurück) und das mehr ist als alter Bestand: sie nennt eine
 * Zusage, die hier niemand kennt, oder es gab in der Kategorie schon einen
 * Widerruf. Was sie dabei an Freigaben schrieb oder stehen liess, weiss niemand.
 */
export const rewritten = (mine: HealthConsent | undefined, theirs: HealthConsent): boolean =>
  mine != null && isPlain(theirs) && (wasEverWithdrawn(mine) || listsOf(theirs).grants.some((g) => !grantOf(listsOf(mine).grants, g.at)))

/**
 * Ob ein Eintrag gilt. Der Tag, für den er gilt, zählt nie.
 *
 * OHNE KENNUNG kommt er aus einer älteren App, und jedes Gerät muss ihn gleich
 * beurteilen, wann immer er bei ihm ankommt. Gab es in der Kategorie nie einen
 * Widerruf, gilt er wie sie. Sonst zählen die Zusagen älterer Apps, die vor ihm
 * liegen; gibt es keine, die noch gilt, war er entweder bis zum letzten Widerruf
 * erfasst und ist weg, oder danach, ohne von ihm zu wissen: dann ist er unklar.
 * Eine neue Zusage kennt keine ältere App. Unklar ist er auch, wo gar keine
 * Einwilligung steht.
 *
 * Ein Fall bleibt offen, obwohl die Zusage widerrufen ist: hier danach erfasst,
 * ohne vom Widerruf zu wissen, und inzwischen gibt es wieder eine Zusage. Die Uhr
 * entscheidet dabei nur, ob gefragt oder gelöscht wird, nie, ob es gilt.
 */
export function entryStanding(health: StoredHealth, category: HealthCategory, entry: { createdAt?: unknown; grant?: unknown } | null): Standing {
  const lists = listsOf(rowOf(health, category))
  const createdAt = typeof entry?.createdAt === 'string' ? entry.createdAt : null
  const label = typeof entry?.grant === 'string' ? entry.grant : null
  const now = current(lists)
  const state = now ? standing(lists, now.at) : lists.withdrawals.length > 0 ? 'ended' : 'open'
  const by = (times: string[]) => {
    const last = newest(times)
    return last != null && createdAt != null && order(createdAt, last) > 0
  }
  if (!label) {
    if (lists.withdrawals.length === 0) return state
    const old = oldGrants(lists, createdAt).map((g) => standing(lists, g.at))
    if (old.length > 0) return old.includes('valid') ? 'valid' : 'open'
    return state !== 'ended' && (createdAt == null || by(lists.withdrawals.map((w) => w.at))) ? 'open' : 'ended'
  }
  const its = standing(lists, label)
  return its === 'ended' && state !== 'ended' && by(endings(lists, label)) ? 'open' : its
}

export interface HeldEntries {
  category: HealthCategory
  /** Die Kennungen der Einträge. */
  entries: string[]
}
/** Je Kategorie die Einträge, die zurückgehalten sind, bis jemand antwortet. */
export function heldEntries(health: StoredHealth): HeldEntries[] {
  return HEALTH_CATEGORIES.flatMap((category) => {
    const entries = listOf(health, category).flatMap((e) => (entryStanding(health, category, e) === 'open' ? [e.id] : []))
    return entries.length > 0 ? [{ category, entries }] : []
  })
}

/** Die Zusagen älterer Apps, unter denen ein Eintrag ohne Kennung entstanden sein kann und die niemand widerrufen hat. */
const oldGrants = (lists: Lists, createdAt: string | null): Grant[] =>
  lists.grants.filter((g) => !isMarked(g.at) && (createdAt == null || order(createdAt, g.at) >= 0) && standing(lists, g.at) !== 'ended')

/** Je Kategorie, was unklar ist: wie viele Einträge hier darauf warten. Leer, wenn es nichts zu fragen gibt. */
export function openConsents(health: StoredHealth): { category: HealthCategory; count: number }[] {
  const held = new Map(heldEntries(health).map((h) => [h.category, h.entries.length]))
  return HEALTH_CATEGORIES.flatMap((category) => {
    const count = held.get(category) ?? 0
    return count > 0 || consentFor(health, category).state === 'open' ? [{ category, count }] : []
  })
}

/** Nur die Einträge, deren Zusage `wanted` erfüllt. Dasselbe Objekt, wenn keiner wegfällt. */
function only(health: StoredHealth, wanted: (s: Standing) => boolean): StoredHealth {
  let next = health
  for (const category of HEALTH_CATEGORIES) {
    const list = listOf(health, category)
    const kept = list.filter((e) => wanted(entryStanding(health, category, e)))
    if (kept.length < list.length) next = withList(next, category, kept)
  }
  return next
}
/** Die Gesundheitsschicht ohne das, was widerrufen ist. */
export const withoutWithdrawn = (health: StoredHealth): StoredHealth => only(health, (s) => s !== 'ended')
/** Alles, was je widerrufen wurde. Leer: niemand hat etwas widerrufen. */
export const withdrawalsOf = (health: StoredHealth): string[] => health.consents.flatMap((c) => listsOf(c).withdrawals.map((w) => `${c.category}/${w.at}`))
/** Eine Kopie von früher, gemessen an dem, was inzwischen widerrufen ist. Dasselbe Objekt, wenn nichts wegfällt. */
export function withoutWithdrawnSince(copy: StoredHealth, now: StoredHealth): StoredHealth {
  const known = { ...copy, consents: mergeConsents(copy.consents, now.consents) }
  const left = withoutWithdrawn(known)
  return left === known ? copy : left
}
/** Was gezeigt, gerechnet, gesendet und freigegeben werden darf. */
export const withoutHeld = (health: StoredHealth): StoredHealth => only(health, (s) => s === 'valid')

/** Listen ohne gültige Einwilligung, die es einmal gab: aus einer Sicherung kommt dorthin nichts zurück. */
export function withdrawnLists(health: StoredHealth): ReadonlySet<string> {
  return new Set(health.consents.filter((c) => ['withdrawn', 'open'].includes(consentFor(health, c.category).state)).map((c) => LIST_OF[c.category]))
}

/** Wie viele Einträge eine Kategorie trägt — für den Satz vor dem Widerruf. */
export function entryCount(health: StoredHealth, category: HealthCategory): number {
  const list = health[LIST_OF[category]]
  return Array.isArray(list) ? list.length : 0
}

// --- Handlungen ----------------------------------------------------------------

const replaceRow = (health: StoredHealth, row: HealthConsent): StoredHealth => ({ ...health, consents: [...health.consents.filter((c) => c.category !== row.category), row] })
const labelsIn = (list: Entry[]): string[] => list.flatMap((e) => (e.grant ? [e.grant] : []))

/** Die Zusage, unter der hier gerade erfasst wird. */
const activeGrant = (health: StoredHealth, category: HealthCategory): string | null => current(listsOf(rowOf(health, category)))?.at ?? null

/**
 * Einträge einer älteren Fassung bekommen die Zusage, unter der sie entstanden.
 * Vor allem, was neue Widerrufe bringt. Kommt mehr als eine in Frage, bleiben sie
 * ohne: sonst ergänzte jedes Gerät die, die es gerade kennt, und zwei Geräte
 * beurteilten denselben Eintrag verschieden.
 */
export function labelled(health: StoredHealth): StoredHealth {
  let next = health
  for (const row of health.consents) {
    const lists = listsOf(row)
    const list = listOf(health, row.category)
    if (list.every((e) => e.grant)) continue
    const labels = list.map((e) => {
      const grants = e.grant ? [] : lists.withdrawals.length === 0 ? lists.grants : oldGrants(lists, e.createdAt)
      return grants.length === 1 ? { ...e, grant: grants[0].at } : e
    })
    if (labels.some((e, i) => e !== list[i])) next = withList(next, row.category, labels)
  }
  return next
}

/** Neu erfasst: unter der geltenden Zusage, und auch mit nachgehender Uhr nach dem letzten Widerruf (ältere Apps lesen das daran). */
function captured(health: StoredHealth, category: HealthCategory, { grant: _, ...entry }: Entry): Entry {
  const grant = activeGrant(health, category)
  const last = newest(listsOf(rowOf(health, category)).withdrawals.map((w) => w.at))
  return { ...entry, createdAt: last && order(entry.createdAt, last) <= 0 ? after(entry.createdAt, [last]) : entry.createdAt, ...(grant ? { grant } : {}) }
}

/** Eine neue Zusage. Sie weiss von jedem Widerruf, den dieses Gerät kennt. */
export function grantConsent(health: StoredHealth, category: HealthCategory, at: string): StoredHealth {
  const lists = listsOf(rowOf(health, category))
  const known = lists.withdrawals.map((w) => w.at)
  const grant: Grant = { at: grantId(after(at, [...known, ...lists.grants.map((g) => g.at)])), version: HEALTH_CONSENT_VERSION, knew: known, doubts: [] }
  return replaceRow(labelled(health), rowFrom(category, { ...lists, grants: [...lists.grants, grant] }))
}

/**
 * Widerruf: die Einwilligung wird als zurückgezogen vermerkt UND die Einträge
 * der Kategorie werden gelöscht — sofort, nicht später. Er trifft jede Zusage,
 * von der dieses Gerät weiss, auch eine unklare.
 *
 * Der Vermerk bleibt, die Daten nicht. Das ist der Unterschied zwischen
 * «wir wissen, dass du widerrufen hast» und «wir haben deine Blutwerte noch».
 */
export function withdrawConsent(health: StoredHealth, category: HealthCategory, at: string): StoredHealth {
  const lists = listsOf(rowOf(health, category))
  const list = listOf(health, category)
  const grants = union(lists.grants.map((g) => g.at), labelsIn(list))
  const withdrawal: Withdrawal = { at: after(at, [...grants, ...lists.withdrawals.map((w) => w.at), ...list.map((e) => e.createdAt)]), grants }
  return withList(replaceRow(health, rowFrom(category, { ...lists, withdrawals: [...lists.withdrawals, withdrawal] })), category, [])
}

/**
 * Die Antwort auf «Gilt diese Einwilligung noch?».
 *
 * JA ist eine neue Zusage, die von allem weiss, was hier bekannt ist; die
 * unklaren gelten damit, auf jedem Gerät. NEIN ist ein Widerruf, der nur sie
 * trifft: eine Zusage, die gilt, gilt weiter.
 */
export function answerConsent(health: StoredHealth, category: HealthCategory, keeps: boolean, at: string): StoredHealth {
  const before = labelled(health)
  const lists = listsOf(rowOf(before, category))
  const list = listOf(before, category)
  const asked = list.filter((e) => entryStanding(before, category, e) === 'open')
  const known = lists.withdrawals.map((w) => w.at)
  const idOf = (g: string) => grantOf(lists.grants, g)?.at ?? g
  const open = union([...lists.grants.map((g) => g.at), ...labelsIn(list).map(idOf)].filter((g) => standing(lists, g) === 'open'))
  const past = [...known, ...lists.grants.map((g) => g.at), ...open, ...list.map((e) => e.createdAt)]
  if (keeps) {
    const fresh: Grant = { at: grantId(after(at, past)), version: HEALTH_CONSENT_VERSION, knew: known, doubts: [] }
    const settled = open.map((id): Grant => {
      const own = grantOf(lists.grants, id) ?? { at: id, version: HEALTH_CONSENT_VERSION, knew: [], doubts: [] }
      return { ...own, knew: union(own.knew, known, own.doubts, [unclear(id)]) }
    })
    const row = rowFrom(category, { ...lists, grants: [...lists.grants.filter((g) => !open.includes(g.at)), ...settled, fresh] })
    // Erfasst unter einer widerrufenen Zusage: der Eintrag wechselt sie, und das ist eine Änderung, die andere Geräte erfahren.
    const moved = (e: Entry): Entry => (asked.includes(e) && !open.includes(idOf(e.grant ?? '')) ? { ...e, grant: fresh.at, updatedAt: grantId(after(at, [e.updatedAt])) } : e)
    return withList(replaceRow(before, row), category, list.map(moved))
  }
  const withdrawal: Withdrawal = { at: after(at, past), grants: union(open, labelsIn(asked)) }
  const kept = lists.grants.map((g) => (standing(lists, g.at) === 'valid' ? { ...g, knew: union(g.knew, [withdrawal.at]) } : g))
  return withList(replaceRow(before, rowFrom(category, { grants: kept, withdrawals: [...lists.withdrawals, withdrawal] })), category, list.filter((e) => !asked.includes(e)))
}

/**
 * Eine geänderte Fassung trägt immer eine spätere Zeit als die, die sie ersetzt, auch wenn die Uhr des Geräts steht oder
 * zurückgestellt wurde. Der Abgleich erkennt eine Fassung an ihrer Zeit: Bei gleicher hielte er die neue für die alte (H2).
 * Die zufälligen Stellen halten zwei Geräte auseinander, die dieselbe Fassung ersetzen: Mit «eine Millisekunde später»
 * trugen beide dieselbe Zeit, und eine der zwei Fassungen ging still verloren (GZ-1).
 */
function later<T extends { updatedAt?: string }>(entry: T, before: T | undefined): T {
  if (!before || entry === before || !entry.updatedAt || !before.updatedAt || entry.updatedAt > before.updatedAt) return entry
  const { updatedAt: _a, ...now } = entry
  const { updatedAt: _b, ...then } = before
  return hashOf(now) === hashOf(then) ? entry : { ...entry, updatedAt: grantId(after(before.updatedAt, [before.updatedAt])) }
}

/**
 * Jede Änderung an der Gesundheitsschicht geht hier durch. Neues kommt unter die
 * geltende Zusage, Bearbeitetes behält seine. Was zurückgehalten ist, sieht
 * niemand; also kann es auch niemand mit gemeint haben, der eine Liste ersetzt.
 */
export function changeHealth(before: StoredHealth, fn: (health: StoredHealth) => StoredHealth, at: string): StoredHealth {
  let next = fn(before)
  for (const category of HEALTH_CATEGORIES) {
    const old = listOf(before, category)
    if (listOf(next, category) === old) continue
    const known = new Map(old.map((e) => [e.id, e.grant]))
    const list = listOf(next, category).map((e) => (e.grant || (known.has(e.id) && !known.get(e.id)) ? e : known.has(e.id) ? { ...e, grant: known.get(e.id) } : captured(next, category, e)))
    const versions = new Map(old.map((e) => [e.id, e]))
    const dated = list.map((e) => later(e, versions.get(e.id)))
    const here = new Set(list.map((e) => e.id))
    const held = old.filter((e) => !here.has(e.id) && entryStanding(before, category, e) === 'open' && entryStanding(next, category, e) === 'open')
    next = withList(next, category, [...dated, ...held])
  }
  return { ...labelled(next), updatedAt: at }
}

/** In welchen Kategorien zwischen zwei Ständen etwas widerrufen wurde: was davon freigegeben ist, muss weg. */
export function newWithdrawals(before: StoredHealth, after: StoredHealth): HealthCategory[] {
  return after.consents.flatMap((c) => {
    const old = new Set(listsOf(rowOf(before, c.category)).withdrawals.map((w) => w.at))
    return listsOf(c).withdrawals.some((w) => !old.has(w.at)) ? [c.category] : []
  })
}

/** Welche Einträge eine Handlung einzeln gelöscht hat, ohne die Kategorie zu widerrufen. */
export function removedEntries(before: StoredHealth, after: StoredHealth): { category: HealthCategory; ids: string[] }[] {
  const withdrawn = newWithdrawals(before, after)
  return HEALTH_CATEGORIES.flatMap((category) => {
    if (withdrawn.includes(category) || listOf(before, category) === listOf(after, category)) return []
    const left = new Set(listOf(after, category).map((e) => e.id))
    const ids = listOf(before, category).flatMap((e) => (left.has(e.id) ? [] : [e.id]))
    return ids.length > 0 ? [{ category, ids }] : []
  })
}

/** Aus einer Sicherung geholt, deren Zusage nicht mehr gilt: das zählt als neu erfasst. `area`: die Liste im Bestand. */
export function takenBack<T extends object>(health: StoredHealth, area: string, entry: T, at: string): T {
  const category = HEALTH_CATEGORIES.find((c) => LIST_OF[c] === area)
  if (!category || entryStanding(health, category, entry) === 'valid') return entry
  return captured(health, category, { ...(entry as unknown as Entry), createdAt: at, updatedAt: at }) as unknown as T
}

/**
 * Nach einem neuen Schlüssel am Konto: von einer Zusage, die dort nicht (mehr)
 * steht, weiss dieses Gerät nicht, ob sie inzwischen widerrufen wurde. Sie ist
 * unklar, nicht gültig. `doubt` ist je Schlüssel überall dieselbe Kennung.
 */
export function doubtUnconfirmed(consents: HealthConsent[], confirmed: HealthConsent[], doubt: string): HealthConsent[] {
  return consents.map((c) => {
    const lists = listsOf(c)
    const there = listsOf(confirmed.find((x) => x.category === c.category)).grants
    const grants = lists.grants.map((g) => (grantOf(there, g.at) || standing(lists, g.at) === 'ended' ? g : { ...g, doubts: union(g.doubts, [doubt]) }))
    return rowFrom(c.category, { ...lists, grants })
  })
}

/**
 * Von diesen Kategorien ist hier nichts mehr da, obwohl das Gerät schon etwas
 * davon hatte. Vielleicht war es ein Widerruf: die Fassungen bis Schema 42
 * verloren ihn wieder, wenn ein anderes Gerät inzwischen die Einwilligungen neu
 * geschrieben hatte. Bis jemand antwortet, gelten sie auf diesem Gerät nicht.
 */
export function doubtMissing(health: StoredHealth, categories: HealthCategory[], since: string): StoredHealth {
  const doubt = missingHere(since)
  let next = health
  for (const category of categories) {
    const lists = listsOf(rowOf(health, category))
    // Schon gefragt, vielleicht auch schon beantwortet.
    if (lists.grants.some((g) => g.doubts.includes(doubt) || g.knew.includes(doubt))) continue
    if (!lists.grants.some((g) => standing(lists, g.at) === 'valid')) continue
    next = replaceRow(next, rowFrom(category, { ...lists, grants: lists.grants.map((g) => (standing(lists, g.at) === 'valid' ? { ...g, doubts: union(g.doubts, [doubt]) } : g)) }))
  }
  return next
}
/** Was andere Geräte davon wissen sollen: ohne den Zweifel, der nur hier gilt. */
export const sharedConsents = (consents: HealthConsent[]): HealthConsent[] =>
  consents.map((c) => {
    const lists = listsOf(c)
    if (!lists.grants.some((g) => g.doubts.some(onlyHere))) return c
    return rowFrom(c.category, { ...lists, grants: lists.grants.map((g) => ({ ...g, doubts: g.doubts.filter((d) => !onlyHere(d)) })) })
  })

/** Das Gegenstück auf dem Gerät, das den Schlüssel wechselt: was hier gilt, gilt danach ohne Rückfrage. */
export const confirmGrants = (consents: HealthConsent[], doubt: string): HealthConsent[] =>
  consents.map((c) => {
    const lists = listsOf(c)
    return rowFrom(c.category, { ...lists, grants: lists.grants.map((g) => (standing(lists, g.at) === 'valid' ? { ...g, knew: union(g.knew, [doubt]) } : g)) })
  })

/**
 * Gesundheitsangaben aus einer Datei. Sie kann älter sein als ein Widerruf, von
 * dem hier niemand weiss: ihre Zusagen gelten nicht von selbst, sie sind unklar.
 */
export function fromFile(health: StoredHealth): StoredHealth {
  if (health.consents.length === 0) return health
  const consents = health.consents.map((c) => {
    const lists = listsOf(c)
    return rowFrom(c.category, { ...lists, grants: lists.grants.map((g) => (standing(lists, g.at) === 'valid' ? { ...g, doubts: union(g.doubts, [fromAFile(g.at)]), knew: g.knew.filter((k) => k !== fromAFile(g.at)) } : g)) })
  })
  return { ...labelled(health), consents }
}

/** Ob hier noch eine Zusage aus einer Datei auf ihre Antwort wartet. */
export const waitsFromFile = (consents: HealthConsent[]): boolean =>
  consents.some((c) => {
    const lists = listsOf(c)
    return lists.grants.some((g) => g.doubts.includes(fromAFile(g.at)) && standing(lists, g.at) === 'open')
  })

/**
 * Was `known`, die Einwilligungen ANDERER Personen auf diesem Gerät, von denselben
 * Zusagen weiss: eine Datei legt die Person vielleicht unter neuer Kennung an.
 * Übernommen werden Widerrufe und was die Zusagen von ihnen wussten, nie eine
 * Zusage und nie die Antwort auf die Nachfrage. Gälte die Kopie, weil das Original
 * gilt, erführe sie von dessen Widerruf nichts mehr.
 */
export function recognised(consents: HealthConsent[], known: HealthConsent[][]): HealthConsent[] {
  const next = consents.map((c) => {
    const own = listsOf(c)
    const others = known.flat().flatMap((k) => (k.category === c.category && listsOf(k).grants.some((g) => grantOf(own.grants, g.at)) ? [listsOf(k)] : []))
    if (others.length === 0) return c
    const grants = own.grants.map((g) => {
      const same = others.flatMap((l) => grantOf(l.grants, g.at) ?? [])
      return { ...g, knew: union(g.knew, ...same.map((x) => x.knew.filter((k) => k !== fromAFile(x.at)))), doubts: union(g.doubts, ...same.map((x) => x.doubts)) }
    })
    const { withdrawals } = others.reduce((all, l) => merged(all, { grants: [], withdrawals: l.withdrawals }), { grants: [], withdrawals: own.withdrawals })
    return rowFrom(c.category, { grants, withdrawals })
  })
  return sameConsents(next, consents) ? consents : next
}
