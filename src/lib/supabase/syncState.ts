import { NEXT_KEY } from '@/lib/store/nextSyncBase'
import { parkHealthRun } from './healthRun'
import { rowId } from './healthRowId'
import { fingerprint } from '@/domain/fingerprint'
import { LIST_AREAS, LOCAL_AREAS, type DeletionMark } from '@/domain/syncRecords'
import type { StoredAthlete } from '@/lib/store/localStore'
import { setWithReserve, signedOut, storedUser } from './session'

/**
 * Abgleichsstand auf dem Gerät (`kydon.sync.v1`). Ohne Netz und ohne
 * Supabase-Client, damit der Bestand ihn im Startpaket nutzen kann.
 */

const STATE_KEY = 'kydon.sync.v1'

export interface SyncState {
  lastSyncedAt: string | null
  /** Athleten mit offenen Entscheidungen; die Einzelheiten stehen in `syncBase.ts`. */
  conflicts: string[]
  /** Gegen welchen Bestand zuletzt abgeglichen wurde (owner_id). null = noch nie. */
  pool: string | null
  /**
   * Lokal gelöschte Athleten, deren Grabstein noch nicht auf dem Server steht
   * (Kennung → Zeitpunkt). Bis dahin darf der Abgleich sie nicht zurückholen.
   */
  deleted: Record<string, string>
  /**
   * Stand aus der Zeit vor den Revisionen (bis Bestandsfassung 50). Der erste
   * neue Abgleich liest ihn einmal, damit er nicht alles für fremd hält.
   */
  legacy: LegacyState | null
  /**
   * Ein Lauf hat etwas gespeichert oder gesendet und ist damit nicht fertig
   * geworden. Dann kann hier oder im Konto stehen, wovon der gemeinsame Stand
   * nichts weiss. Wird so ein Eintrag gelöscht, fragt der nächste Abgleich,
   * statt ihn als neuen Eintrag eines anderen Geräts zurückzuholen.
   */
  halfway: boolean
  /**
   * Im Bestand eines Teams: wer dort die eigene erste Person ist, weil der Bestand mitgenommen wurde (`healthRowId.ts`).
   * `''`: niemand, `null`: nicht sicher bekannt, dann ruht der Gesundheitsabgleich (`healthSelf.ts`).
   */
  self: string | null
  /** Dazu ihre Personenkennung (`domain/birth.ts`). Nur an ihr ist sie im Team zu erkennen. */
  selfUid: string | null
  /** Auf die Frage, wer man im Team ist, wurde hier «niemand davon» geantwortet. */
  selfNobody: boolean
  /** Der Mensch hat die Zuordnung hier bestritten. Bis er neu antwortet, ruht der Gesundheitsabgleich. */
  selfWrong: boolean
  /** Diese Personenkennung trägt im Team belegt jemand anderes, obwohl das eigene Konto sie auch trägt (bestrittene Antwort). */
  selfNot: string | null
  /** Beantwortet, ohne dass der Eintrag eine Personenkennung trägt: sein Anlagezeitpunkt. Passt er nicht mehr, gilt die Antwort nicht. */
  selfSince: string | null
  /** Mitgenommen, ehe das eigene Konto sie kannte: Ihre Kennung gehört dort noch an die Zeile der ersten Person. */
  selfLoose: boolean
  /** Weitere Anlagezeitpunkte aus dem eigenen Konto; sie gehören auch ins Team. */
  born: string[]
}

export interface LegacyState {
  /** Zeitstempel des Serverdokuments je Athlet, wie zuletzt gesehen. */
  seen: Record<string, string>
  /** Fingerabdruck des Dokuments je Athlet beim Stand `seen`. */
  base: Record<string, string>
  /** Bis zu welcher Serverzeit Zeitreihen gelesen waren. */
  seriesSyncedAt: string | null
  /** Bis zu welcher Gerätezeit Zeitreihen geschrieben waren. */
  seriesPushedAt: string | null
  deletedEntries: { athlete_id: string; kind: 'diary' | 'workout' | 'decision' | 'meal'; entry_id: string; at: string }[]
}

export const EMPTY: SyncState = { lastSyncedAt: null, conflicts: [], pool: null, deleted: {}, legacy: null, halfway: false, self: null, selfUid: null, selfNobody: false, selfWrong: false, selfNot: null, selfSince: null, selfLoose: false, born: [] }

const strings = (v: unknown): Record<string, string> =>
  typeof v === 'object' && v ? (Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string')) as Record<string, string>) : {}
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null)

/** Einen alten Stand erkennt man daran, dass er `seen` auf oberster Ebene trägt. */
function legacyOf(parsed: Record<string, unknown>): LegacyState | null {
  const source = (parsed.legacy ?? ('seen' in parsed ? parsed : null)) as Record<string, unknown> | null
  if (!source) return null
  const entries = source.deletedEntries
  return {
    seen: strings(source.seen),
    base: strings(source.base),
    seriesSyncedAt: text(source.seriesSyncedAt),
    seriesPushedAt: text(source.seriesPushedAt),
    deletedEntries: (Array.isArray(entries) ? entries : typeof entries === 'object' && entries ? Object.values(entries) : []) as LegacyState['deletedEntries'],
  }
}

export function readSyncState(): SyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return {
      lastSyncedAt: text(parsed.lastSyncedAt),
      conflicts: Array.isArray(parsed.conflicts) ? parsed.conflicts.filter((c) => typeof c === 'string') : [],
      pool: text(parsed.pool),
      deleted: strings(parsed.deleted),
      legacy: legacyOf(parsed),
      halfway: parsed.halfway === true,
      self: text(parsed.self),
      selfUid: text(parsed.selfUid),
      selfNobody: parsed.selfNobody === true,
      selfWrong: parsed.selfWrong === true,
      selfNot: text(parsed.selfNot),
      selfSince: text(parsed.selfSince),
      selfLoose: parsed.selfLoose === true,
      born: Array.isArray(parsed.born) ? parsed.born.filter((at) => typeof at === 'string') : [],
    }
  } catch {
    return EMPTY
  }
}

export function writeSyncState(state: SyncState): void {
  try {
    setWithReserve(STATE_KEY, JSON.stringify(state))
  } catch {
    /* Ohne Speicher gilt der Stand für diese Sitzung. */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGE_EVENT))
}

const CHANGE_EVENT = 'kydon:sync-state'

/** Meldet jeden neuen Abgleichsstand dieses Tabs — Hinweis und Profil zeigen denselben. */
export function onSyncStateChange(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener)
  return () => window.removeEventListener(CHANGE_EVENT, listener)
}

/** Letzter gemeinsamer Stand je Datensatz; Aufbau und Zugriff in `syncBase.ts`. */
export const BASE_KEY = 'kydon.sync.base.v1'

/** War dieser Bestand schon einmal mit einem Konto abgeglichen? Vor {@link forgetSharedState} zu fragen. */
export function hasSynced(): boolean {
  try {
    const { lastSyncedAt, legacy } = readSyncState()
    return lastSyncedAt != null || legacy != null || localStorage.getItem(BASE_KEY) != null
  } catch {
    return false
  }
}

/**
 * Den gemeinsamen Stand vergessen.
 *
 * Er beschreibt, was dieses Gerät UND der Server hatten. Wird der Bestand
 * dieses Geräts durch einen anderen ersetzt (Zweitschrift nach einer Räumung,
 * alles gelöscht), stimmt das nicht mehr: der nächste Abgleich hielte alles
 * Fehlende für gelöscht und alles Ältere für geändert. Ohne gemeinsamen Stand
 * vergleicht er von vorn — Fehlendes kommt vom Konto, Widersprüche entscheidet
 * ein Mensch.
 */
export function forgetSharedState(): void {
  renewEpoch()
  try {
    localStorage.removeItem(BASE_KEY)
    localStorage.removeItem(NEXT_KEY)
  } catch {
    /* Ohne Speicher gibt es nichts zu vergessen. */
  }
  const state = readSyncState()
  if (state.legacy || state.conflicts.length > 0) writeSyncState({ ...state, legacy: null, conflicts: [] })
}

/**
 * Der Räumungsstand: ein Zufallswert, der wechselt, sobald der Bestand dieses
 * Geräts durch einen anderen ersetzt wird, und mit dem Räumen des Geräts
 * verschwindet. Daran erkennt ein Abgleich, der gerade unterwegs ist — auch in
 * einem anderen Tab —, dass sein gemeinsamer Stand nicht mehr zum Bestand
 * passt: ein leerer Bestand sähe für ihn aus wie lauter gelöschte Angaben.
 */
export const EPOCH_KEY = 'kydon.sync.epoch'

export function readEpoch(): string | null {
  try {
    return localStorage.getItem(EPOCH_KEY)
  } catch {
    return null
  }
}

export function renewEpoch(): string | null {
  try {
    setWithReserve(EPOCH_KEY, Math.random().toString(36).slice(2, 12))
  } catch {
    /* Kein Platz: dann trägt die Besitzermarke allein. */
  }
  return readEpoch()
}

/**
 * Einen lokal gelöschten Athleten für den nächsten Abgleich vormerken. Ohne
 * diese Marke hielte der Abgleich das Serverdokument für «auf diesem Gerät
 * noch nicht vorhanden» und holte den Athleten zurück.
 */
export function markAthleteDeleted(athleteId: string, at = new Date().toISOString()): void {
  const state = readSyncState()
  // Nie abgeglichen: nichts auf dem Server. Der Besitzer steht schon, während der erste Abgleich läuft.
  if (state.pool == null && readSyncOwner() == null) return
  writeSyncState({ ...state, deleted: { ...state.deleted, [athleteId]: at } })
}

/** Einen gelöschten Athleten ausdrücklich zurückholen: die Vormerkung entfällt. */
export function unmarkAthleteDeleted(athleteId: string): void {
  const state = readSyncState()
  if (!(athleteId in state.deleted)) return
  const { [athleteId]: _gone, ...deleted } = state.deleted
  writeSyncState({ ...state, deleted })
}

/**
 * Zu welchem Konto der Bestand auf diesem Gerät gehört.
 *
 * Der Abgleich läuft von selbst. Meldet sich auf demselben Gerät ein anderes
 * Konto an, ohne den Bestand vorher zu räumen, darf der fremde Bestand nicht
 * in dieses Konto wandern. Die Marke überlebt das Abmelden (der Bestand bleibt
 * ja liegen) und geht erst mit dem Räumen des Geräts (`wipeDevice`).
 *
 * MIT IHR ÜBERLEBT DER GANZE ABGLEICHSSTAND: aus welchem Bestand die Daten
 * stammen (`pool`), was gemeinsam war (`syncBase.ts`) und was noch gelöscht
 * werden muss (`deleted`). Vergässe das Abmelden ihn, hielte der nächste
 * Abgleich den Teambestand für den eigenen und Gelöschtes für neu.
 */
export const OWNER_KEY = 'kydon.sync.user'

export function readSyncOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY) ?? unnoted
  } catch {
    return null
  }
}

/** Fingerabdruck des Kontos, zu dem der Bestand gehört — für Exportdateien, ohne die Kennung zu verraten. */
export function ownerPrint(): string | null {
  const owner = readSyncOwner()
  return owner && printOf(owner)
}

export const printOf = (userId: string): string => fingerprint(`kydon-owner:${userId}`)

export function writeSyncOwner(userId: string): void {
  try {
    setWithReserve(OWNER_KEY, userId)
  } catch {
    /* Ohne Speicher gilt die Marke für diese Sitzung. */
  }
}

/**
 * Kennungen für einen Bestand, der kein Konto nennt (`store/unowned.ts`). Sie
 * stehen, wo sonst das Konto steht: So gilt er überall schon als der eines
 * anderen und wird weder gezeigt noch gesendet, bis jemand geantwortet hat. Je
 * Bestand eine eigene, damit zwei davon nebeneinander liegen können. Die Form
 * ist die eines Kontos (`accountOf`), die Versionsziffer 0 hat aber keines.
 */
const UNOWNED = 'ffffffff-ffff-0000-0000-'
export const isUnowned = (id: string | null | undefined): boolean => id?.startsWith(UNOWNED) ?? false
export const newUnowned = (): string => UNOWNED + Math.random().toString(16).slice(2, 14).padEnd(12, '0')
/** Passt sie nicht mehr auf das Gerät, gilt sie bis zum Neuladen. Dann passt auch keine Anmeldung darauf, und der nächste Start vermerkt von neuem. */
let unnoted: string | null = null
export function noteUnownedAs(id: string): void {
  writeSyncOwner(id)
  if (readSyncOwner() == null) unnoted = id
}
/** Nur eine solche Kennung: Den Besitzer eines Kontos nimmt niemand weg. */
export function releaseUnowned(): void {
  unnoted = null
  if (isUnowned(readSyncOwner())) localStorage.removeItem(OWNER_KEY)
}

/**
 * Der Bestand gehört dem, der ihn anlegt — nicht erst dem, der ihn als Erster
 * abgleicht. Ohne Besitzer und nur für das Konto, das hier angemeldet ist.
 * `true`: er war noch ohne.
 */
export function claimStore(userId: string | undefined = storedUser()?.id): boolean {
  if (!userId || readSyncOwner() != null || storedUser()?.id !== userId || foreignHere() != null) return false
  writeSyncOwner(userId)
  // Von hier an ist die Herkunft bekannt. Ein Besitzer ohne Bestand heisst: eine
  // ältere Fassung hat sie beim Abmelden vergessen (`sync.ts`).
  const state = readSyncState()
  if (state.pool == null) writeSyncState({ ...state, pool: userId })
  return true
}

/** Wer sich die Beispieldaten ansieht: Sie haben sonst keinen Besitzer, und was darin jemand einträgt, liest der Nächste nicht. */
const DEMO_KEY = 'kydon.demo.user.v1'
export function noteDemo(): void {
  const user = storedUser()?.id
  try {
    if (user && occupant() == null) setWithReserve(DEMO_KEY, user)
  } catch {
    /* Dann gehören die Beispieldaten niemandem und weichen dem nächsten Konto. */
  }
}

/** Wem gehört, was gerade im Gerätespeicher liegt? */
export function occupant(): string | null {
  try {
    return readSyncOwner() ?? localStorage.getItem(DEMO_KEY)
  } catch {
    return null
  }
}

/** Angemeldet ist ein anderes Konto als das, dem der Bestand gehört. */
export function storeIsForeign(): boolean {
  const here = occupant()
  const user = storedUser()
  return here != null && user != null && here !== user.id
}

/** Ein Wechsel des Platzes ist begonnen und vielleicht nicht zu Ende (`store/parkedStore.ts`). */
export const MOVING_KEY = 'kydon.moving.v1'
/** Der Gerätespeicher ist fertig; nur der Eintrag in IndexedDB steht vielleicht noch. */
export const MOVED = 'done'
/**
 * Mitten im Wechsel steht im Gerätespeicher nichts Ganzes: schon geräumt, noch
 * nicht eingeräumt, vielleicht ohne Besitzer. Liegt der Bestand des Angemeldeten
 * dabei ganz da, brach der Wechsel vorher ab oder ist so gut wie fertig: das
 * sperrt niemanden aus, auch wenn IndexedDB ihn gerade nicht zu Ende bringt.
 */
function midMove(): boolean {
  try {
    const moving = localStorage.getItem(MOVING_KEY)
    if (moving == null || moving === MOVED) return false
    return occupant() !== storedUser()?.id || localStorage.getItem('kydon.data.v1') == null
  } catch {
    return false
  }
}

let openedBy: string | null = null
let openedOwn = false
/** Das Konto, unter dem dieser Reiter geöffnet wurde. Was er zeigt und im Arbeitsspeicher hält, gehört jenem. */
export const tabAccount = (): string | null => openedBy
/** Einmal beim Start (`store/foreignStore.ts`). */
export function openTabFor(user: string | null): void {
  openedBy = user
  openedOwn = user != null && !storeIsForeign() && !midMove()
}

/**
 * Wem gehört, was dieser Reiter gerade zeigt? `null`: dem angemeldeten Konto
 * (oder noch niemandem). `window`: in einem anderen Reiter hat sich sein Konto
 * abgemeldet oder ein anderes angemeldet. Hat nur der Dienst die Sitzung beendet,
 * arbeitet noch derselbe Mensch hier. `store`: der Bestand gehört einem anderen Konto.
 *
 * Kommt das Konto dieses Reiters zurück, ist sein Bestand noch nicht wieder da:
 * Erst liegt der andere hier, dann räumt der Wechsel um. Der Reiter bleibt so
 * lange verdeckt. DER FEHLER, DEN DAS BEHEBT: er deckte mit der Anmeldung auf,
 * übernahm den halben Stand, und eine begonnene Eingabe war weg.
 */
export function foreignHere(): 'window' | 'store' | null {
  const user = storedUser()?.id
  if (openedBy && (user ? user !== openedBy : signedOut())) return 'window'
  return storeIsForeign() || midMove() ? (openedOwn ? 'window' : 'store') : null
}

/**
 * Einwilligung in den Abgleich gesundheitsnaher Angaben (`lib/sensitiveConsent.ts`):
 * je Konto ein Eintrag, denn am selben Gerät wählt nicht immer derselbe Mensch.
 * Ohne Kennung im Schlüssel steht nur eine Wahl aus der Registrierung, die ihr
 * Konto noch nicht kennt.
 */
export const CONSENT_KEY = 'kydon.sensitive.consent.v1'
export const consentKey = (userId: string): string => `${CONSENT_KEY}:${userId}`
export const AI_CONSENT_KEY = 'kydon.ai.consent.v1'
export const aiConsentKey = (userId: string): string => `${AI_CONSENT_KEY}:${userId}`
export const SENSITIVE_MODE_KEY = 'kydon.sync.sensitiveMode'

/**
 * Bis zum 22.12.2026 stand auch eine Wahl aus dem Profil ohne Konto da. Sie
 * gehört dem Besitzer des Bestands. Ausser einer Einwilligung, die der Server
 * noch nicht hat: wer sie gegeben hat, weiss niemand sicher, also gilt sie für
 * niemanden, und das Profil fragt wieder.
 */
export function adoptOldConsent(): void {
  const owner = readSyncOwner()
  try {
    const raw = localStorage.getItem(CONSENT_KEY)
    const old = JSON.parse(raw ?? 'null') as { state?: unknown; pending?: unknown; email?: unknown } | null
    if (!owner || !raw || !old || old.email) return
    if (localStorage.getItem(consentKey(owner)) == null && !(old.state === 'granted' && old.pending === true)) setWithReserve(consentKey(owner), raw)
    localStorage.removeItem(CONSENT_KEY)
  } catch {
    /* Unlesbar oder kein Platz: der Eintrag bleibt liegen und gilt für niemanden. */
  }
}

/**
 * Dasselbe für die Einwilligung in KI-Texte (`lib/aiConsent.ts`): der Eintrag
 * ohne Konto gehört dem Besitzer des Bestands. Ein Widerruf, der darin noch auf
 * den Server wartet, ist also seiner, nicht der des Nächsten an diesem Gerät.
 */
export function adoptOldAiConsent(): void {
  const owner = readSyncOwner()
  try {
    const raw = localStorage.getItem(AI_CONSENT_KEY)
    if (!owner || raw == null) return
    if (localStorage.getItem(aiConsentKey(owner)) == null) setWithReserve(aiConsentKey(owner), raw)
    localStorage.removeItem(AI_CONSENT_KEY)
  } catch {
    /* Kein Platz: der Eintrag bleibt liegen und gilt weiter nur für ihn. */
  }
}

/** Abgewiesene Rohdaten (`store/quarantine.ts`). */
export const QUARANTINE_KEY = 'kydon.quarantine.v1'
/** «Alle Daten löschen». */
export function forgetQuarantine(): void {
  try {
    localStorage.removeItem(QUARANTINE_KEY)
  } catch {
    /* Nichts zu löschen. */
  }
}

/**
 * Was hier gelöscht ist und im Konto vielleicht noch steht, wartet auf sein
 * Konto, wenn dessen Bestand dieses Gerät verlässt:
 *
 *   deleted  Personen, gelöscht im Bestand `pool` ({@link SyncState.deleted});
 *   marks    je Person die Löschmarken der Angaben, die nicht mit dem Bestand
 *            abgeglichen werden, vor allem der Gesundheitseinträge. Nur Kennung
 *            und Zeitpunkt. Aus der Sofortkorrektur auch die der Zeitreihen
 *            (`store/legacySofort.ts`).
 *
 * DER FEHLER, DEN DAS BEHEBT: eine Löschung steht in keiner Sicherung. Kam das
 * Konto zurück, holte der Abgleich das Gelöschte still wieder, und auf dem
 * Server blieb es stehen.
 */
const LEFT_KEY = 'kydon.sync.deleted.v1'
interface Left {
  pool: string | null
  deleted: Record<string, string>
  marks: Record<string, DeletionMark[]>
}
const isMark = (m: DeletionMark): boolean => (LIST_AREAS as readonly string[]).includes(m.area) && typeof m.id === 'string' && typeof m.at === 'string' && Number.isInteger(m.n) && typeof m.gone === 'boolean'
const isLocalMark = (m: DeletionMark): boolean => (LOCAL_AREAS as readonly string[]).includes(m.area) && isMark(m)
export function readLeft(user: string): Left {
  try {
    const left = JSON.parse(localStorage.getItem(`${LEFT_KEY}:${user}`) ?? '{}') as Record<string, unknown> | null
    const marks = Object.entries((left?.marks ?? {}) as Record<string, DeletionMark[]>).map(([id, list]) => [id, list.filter(isMark)] as const)
    return { pool: text(left?.pool), deleted: strings(left?.deleted), marks: Object.fromEntries(marks) }
  } catch {
    return { pool: null, deleted: {}, marks: {} }
  }
}
export function writeLeft(user: string, left: Left): void {
  const key = `${LEFT_KEY}:${user}`
  try {
    if (Object.keys(left.deleted).length + Object.keys(left.marks).length === 0) localStorage.removeItem(key)
    else setWithReserve(key, JSON.stringify(left))
  } catch {
    /* Kein Platz: dann kommt es zurück und lässt sich noch einmal löschen. */
  }
}
/** Der Bestand von `owner` macht auf diesem Gerät einem anderen Platz («Alle Daten löschen», ein Wechsel ins Team). */
export function leaveDeletions(owner: string, athletes: StoredAthlete[]): void {
  const state = readSyncState()
  const left = readLeft(owner)
  const persons = Object.keys(state.deleted).length === 0 ? left : { pool: state.pool, deleted: { ...(left.pool === state.pool ? left.deleted : {}), ...state.deleted } }
  writeLeft(owner, { pool: persons.pool, deleted: persons.deleted, marks: withMarks(left.marks, athletes) })
  parkHealthRun(owner, athletes)
}
/** Unter der Kennung im Konto: Dieselbe Person heisst im Team vielleicht anders. */
export function withMarks(marks: Left['marks'], athletes: StoredAthlete[]): Left['marks'] {
  const own = athletes.flatMap((a): [string, DeletionMark[]][] => {
    const here = a.deletions.filter(isLocalMark)
    const row = rowId(a.id)
    const waiting = (marks[row] ?? []).filter((m) => !here.some((x) => x.area === m.area && x.id === m.id))
    return here.length > 0 ? [[row, [...waiting, ...here]]] : []
  })
  return { ...marks, ...Object.fromEntries(own) }
}
/** Wem ein Bestand gehört — reist mit der Zweitschrift, die eine Räumung des Gerätespeichers überlebt. */
export interface Ownership {
  /** Konto; `null`, wenn beim Speichern niemand angemeldet war. */
  user: string | null
  /** Bestand, gegen den zuletzt abgeglichen wurde — im Team nicht der eigene. */
  pool: string | null
  lastSyncedAt: string | null
}

export function readOwnership(): Ownership {
  const { pool, lastSyncedAt } = readSyncState()
  const owner = readSyncOwner()
  const user = owner ?? storedUser()?.id ?? null
  return { user, pool: owner == null ? (pool ?? user) : pool, lastSyncedAt }
}

/**
 * Einem wiederhergestellten Bestand seinen Besitzer zurückgeben. `false`: auf
 * diesem Gerät arbeitet inzwischen ein anderes Konto — dann gehört er nicht hierher.
 */
export function adoptOwnership({ user, pool, lastSyncedAt }: Ownership): boolean {
  const known = readSyncOwner()
  if (known || !user) return !user || known === user
  writeSyncOwner(user)
  writeSyncState({ ...readSyncState(), pool, lastSyncedAt })
  return true
}
