import { NEXT_KEY } from '@/lib/store/nextSyncBase'
import { fingerprint } from '@/domain/fingerprint'
import { LOCAL_AREAS, type DeletionMark } from '@/domain/syncRecords'
import type { StoredAthlete } from '@/lib/store/localStore'
import { parkHealthRun } from './healthRun'
import { setWithReserve, storedUser } from './session'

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

export const EMPTY: SyncState = { lastSyncedAt: null, conflicts: [], pool: null, deleted: {}, legacy: null, halfway: false }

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
const EPOCH_KEY = 'kydon.sync.epoch'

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
const OWNER_KEY = 'kydon.sync.user'

export function readSyncOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY)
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
 * Der Bestand gehört dem, der ihn anlegt — nicht erst dem, der ihn als Erster
 * abgleicht. Ohne Besitzer und nur für das Konto, das hier angemeldet ist.
 * `true`: er war noch ohne.
 */
export function claimStore(userId: string | undefined = storedUser()?.id): boolean {
  if (!userId || readSyncOwner() != null || storedUser()?.id !== userId) return false
  writeSyncOwner(userId)
  // Von hier an ist die Herkunft bekannt. Ein Besitzer ohne Bestand heisst: eine
  // ältere Fassung hat sie beim Abmelden vergessen (`sync.ts`).
  const state = readSyncState()
  if (state.pool == null) writeSyncState({ ...state, pool: userId })
  return true
}

/** Angemeldet ist ein anderes Konto als das, dem der Bestand gehört. */
export function storeIsForeign(): boolean {
  const owner = readSyncOwner()
  const user = storedUser()
  return owner != null && user != null && owner !== user.id
}

let openedBy: string | null = null
/** Das Konto, unter dem dieser Reiter geöffnet wurde. Was er zeigt und im Arbeitsspeicher hält, gehört jenem. */
export const tabAccount = (): string | null => openedBy
/** Dasselbe, auch bevor der Reiter eines kennt: ohne Netz beantwortet, für alles, was hier einem Konto zugeschrieben wird. */
export const accountHere = (): string | null => openedBy ?? storedUser()?.id ?? readSyncOwner()
/** Gehört ein an ein Konto gebundener Gerätewert dem Konto dieses Reiters? Ohne Bindung: ja. */
export const mine = (owner: string | null | undefined): boolean => !owner || owner === accountHere()
/** Einmal beim Start (`store/foreignStore.ts`). */
export function openTabFor(user: string | null): void {
  openedBy = user
}

/**
 * Wem gehört, was dieser Reiter gerade zeigt? `null`: dem angemeldeten Konto
 * (oder noch niemandem). `window`: in einem anderen Reiter hat sich seither
 * jemand anderes angemeldet. `store`: der Bestand gehört einem anderen Konto.
 */
export function foreignHere(): 'window' | 'store' | null {
  const user = storedUser()?.id
  if (user && openedBy && user !== openedBy) return 'window'
  return storeIsForeign() ? 'store' : null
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

/**
 * Was neben dem Bestand liegt und zu ihm gehört, steht unter seinem Schlüssel
 * ohne Konto. Macht der Bestand von `owner` dem von `user` Platz, wartet es mit
 * der Kennung am Ende, und was `user` hier schon hat, rückt nach.
 */
export function handOverKey(key: string, owner: string, user: string | null): void {
  try {
    const theirs = localStorage.getItem(key)
    if (theirs) localStorage.setItem(`${key}:${owner}`, theirs)
    const mine = user && localStorage.getItem(`${key}:${user}`)
    if (mine) localStorage.setItem(key, mine)
    else localStorage.removeItem(key)
    if (user) localStorage.removeItem(`${key}:${user}`)
  } catch {
    /* Kein Platz: es bleibt, wo es ist. */
  }
}
/** Wo dieser Reiter liest und schreibt, was {@link handOverKey} übergibt: vor dem Bestand eines anderen Kontos unter dem eigenen. */
export function keyHere(key: string): string {
  const owner = readSyncOwner()
  const account = tabAccount()
  return account && owner && owner !== account ? `${key}:${account}` : key
}
/** Abgewiesene Rohdaten (`store/quarantine.ts`). */
export const QUARANTINE_KEY = 'kydon.quarantine.v1'
/** «Alle Daten löschen»: auch, was für andere Konten wartet, wie bei den Sicherungen. */
export function forgetQuarantine(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(QUARANTINE_KEY)) localStorage.removeItem(key)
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
 *            und Zeitpunkt.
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
const isLocalMark = (m: DeletionMark): boolean => (LOCAL_AREAS as readonly string[]).includes(m.area) && typeof m.id === 'string' && typeof m.at === 'string' && Number.isInteger(m.n) && typeof m.gone === 'boolean'
function readLeft(user: string): Left {
  try {
    const left = JSON.parse(localStorage.getItem(`${LEFT_KEY}:${user}`) ?? '{}') as Record<string, unknown> | null
    const marks = Object.entries((left?.marks ?? {}) as Record<string, DeletionMark[]>).map(([id, list]) => [id, list.filter(isLocalMark)] as const)
    return { pool: text(left?.pool), deleted: strings(left?.deleted), marks: Object.fromEntries(marks) }
  } catch {
    return { pool: null, deleted: {}, marks: {} }
  }
}
function writeLeft(user: string, left: Left): void {
  const key = `${LEFT_KEY}:${user}`
  try {
    if (Object.keys(left.deleted).length + Object.keys(left.marks).length === 0) localStorage.removeItem(key)
    else setWithReserve(key, JSON.stringify(left))
  } catch {
    /* Kein Platz: dann kommt es zurück und lässt sich noch einmal löschen. */
  }
}
/** Der Bestand von `owner` verlässt dieses Gerät, oder es wird geleert. */
export function leaveDeletions(owner: string, athletes: StoredAthlete[]): void {
  const state = readSyncState()
  const left = readLeft(owner)
  const persons = Object.keys(state.deleted).length === 0 ? left : { pool: state.pool, deleted: { ...(left.pool === state.pool ? left.deleted : {}), ...state.deleted } }
  const marks = athletes.flatMap((a) => {
    const own = a.deletions.filter(isLocalMark)
    return own.length > 0 ? [[a.id, own] as const] : []
  })
  writeLeft(owner, { pool: persons.pool, deleted: persons.deleted, marks: { ...left.marks, ...Object.fromEntries(marks) } })
}
/** Der Abgleich gegen `pool` beginnt: wer dort noch zu löschen ist, gilt wieder als gelöscht, ausser jemand holte ihn inzwischen zurück (`here`). */
export function takeBackDeletions(user: string, pool: string, here: string[]): void {
  const left = readLeft(user)
  if ((left.pool ?? user) !== pool || Object.keys(left.deleted).length === 0) return
  const state = readSyncState()
  writeSyncState({ ...state, deleted: { ...Object.fromEntries(Object.entries(left.deleted).filter(([id]) => !here.includes(id))), ...state.deleted } })
  writeLeft(user, { ...left, deleted: {} })
}
/** Die gemerkten Löschmarken einer Person, die eben wieder auf dieses Gerät kommt. */
export const leftMarks = (user: string, athleteId: string): DeletionMark[] => readLeft(user).marks[athleteId] ?? []
/** Sie stehen wieder im Bestand. */
export function dropLeftMarks(user: string, here: string[]): void {
  const left = readLeft(user)
  const marks = Object.fromEntries(Object.entries(left.marks).filter(([id]) => !here.includes(id)))
  if (Object.keys(marks).length < Object.keys(left.marks).length) writeLeft(user, { ...left, marks })
}

/** Der Bestand eines anderen Kontos ist von diesem Gerät gelöscht: es gehört keinem mehr. */
export function releaseStore(athletes: StoredAthlete[]): void {
  adoptOldConsent()
  adoptOldAiConsent()
  const owner = readSyncOwner()
  if (owner) leaveDeletions(owner, athletes)
  try {
    // Mit dem Bestand geht, was das Gerät über die Einwilligung seines Kontos wusste; der Server weiss es auch.
    // Nur ein Widerruf, den er noch nicht hat, bleibt: er geht hinaus, sobald sich das Konto wieder anmeldet.
    localStorage.removeItem(SENSITIVE_MODE_KEY)
    parkHealthRun(owner, athletes)
    if (owner) {
      const choice = JSON.parse(localStorage.getItem(consentKey(owner)) ?? 'null') as { state?: unknown; pending?: unknown } | null
      if (choice?.state !== 'withdrawn' || choice.pending !== true) localStorage.removeItem(consentKey(owner))
      const ai = JSON.parse(localStorage.getItem(aiConsentKey(owner)) ?? 'null') as { state?: unknown; serverPending?: unknown } | null
      if (ai?.state !== 'withdrawn' || ai.serverPending !== true) localStorage.removeItem(aiConsentKey(owner))
    }
  } catch {
    /* Unlesbar: der Eintrag gilt ohnehin nur für sein Konto. */
  }
  try {
    localStorage.removeItem(OWNER_KEY)
  } catch {
    /* Nichts freizugeben. */
  }
  writeSyncState(EMPTY)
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
