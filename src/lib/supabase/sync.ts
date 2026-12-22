import { getSupabase } from './client'
import { CURRENT_SCHEMA_VERSION } from '@/lib/store/schema'
import { readAthlete } from '@/lib/store/readAthlete'
import { isWriteLocked, type StoredAthlete, type StoredData } from '@/lib/store/localStore'
import { documentAction, fingerprint, mergeSeries, planSeriesPush, seriesRows, stripSeries, type SeriesRow } from './series'
import { adoptRemote, mergeConflict } from '@/domain/documentMerge'
import { meansSignedOut } from './authError'
import { clearCarryChoice, readCarryChoice } from '@/lib/coachStatus'
import { isBlankPlaceholder, isFreshSetup } from '@/lib/store/placeholder'
import { deletedBefore, planDeletions, type RemoteDocHead } from './deletions'
import { resolveSensitiveConsent } from './sensitiveConsent'
import { readSensitiveMode, writeSensitiveMode } from '@/lib/sensitiveConsent'
import { athleteWithoutSensitive } from '@/domain/sensitiveData'

/**
 * Synchronisierung: der Bestand als Zweitschrift auf dem Server.
 *
 * DIE EINE REGEL, DIE ALLES ANDERE BESTIMMT: es wird nie ein Stand
 * überschrieben, den dieses Gerät nicht kennt (§89 — keine Datenverluste).
 *
 * ZWEI EBENEN, SEIT DER TABELLENTRENNUNG (docs/ausbau.md §6):
 *
 *   1. DAS DOKUMENT — Profil, Messwerte, Notizen, Schwerpunkte. Ein Stand je
 *      Athlet in `athlete_documents`, geschrieben mit Vergleich-und-Setze:
 *      der Server muss noch den Zeitstempel tragen, den dieses Gerät zuletzt
 *      sah, sonst wird der Schreibvorgang ABGELEHNT. Hat dieses Gerät seit
 *      dem letzten Abgleich nichts am Dokument geändert (`SyncState.base`),
 *      übernimmt es den neueren Stand. Haben beide Seiten geändert, ist es
 *      ein Konflikt: der Nutzer entscheidet, welche Angaben gelten; Einträge,
 *      die nur eine Seite hat, bleiben in jedem Fall (`domain/documentMerge`).
 *
 *   2. DIE ZEITREIHEN — Tagebuch, Einheiten, Entscheidungen, Mahlzeiten. Eine
 *      Zeile je Eintrag in `athlete_series`, geschrieben nur, wenn sich der
 *      Eintrag seit dem letzten Abgleich geändert hat. Zwischen Geräten
 *      gewinnt der jüngere Eintrag (sein eigenes `updatedAt`); ein Löschen
 *      ist ein Grabstein, den das andere Gerät beim nächsten Holen sieht.
 *      Hier gibt es keinen Konflikt zur Rückfrage — ein Tagebuchtag, der auf
 *      zwei Geräten ergänzt wurde, ist kein Streitfall, sondern zwei
 *      Ergänzungen.
 *
 * WAS ÜBERTRAGEN WIRD: der geprüfte Bestand je Athlet, so wie er lokal liegt.
 * Also personenbezogene Daten. Die Datenschutzerklärung beschreibt genau das.
 * Der Abgleich läuft mit dem Konto von selbst (`features/shared/useAutoSync`);
 * im Profil lässt er sich ausschalten. Gesundheitsdaten gehen hier nie mit —
 * sie haben ihren eigenen, verschlüsselten Weg mit Einwilligung je Kategorie.
 * GESUNDHEITSNAHE Angaben (Schlaf, Stress, Herzfrequenz, Körperfett,
 * Beschwerden — domain/sensitiveData.ts) gehen nur mit, wenn der Server eine
 * ausdrückliche Einwilligung kennt (Art. 9 Abs. 2 lit. a); sonst filtert der
 * Abgleich sie heraus, bevor er schreibt.
 *
 * DER BESTAND IST NICHT IMMER DER EIGENE. Wer als Trainer in einem Team
 * arbeitet, gleicht gegen den Bestand des Teaminhabers ab (`my_pool_owner`,
 * supabase/migrations/20260925110000_teams.sql). Wechselt der Bestand —
 * Beitritt, Austritt, Entfernung, Ende der Teamstufe —, gilt:
 *
 *   - AUS EINEM TEAM HERAUS wird nie etwas mitgenommen. Die Athleten des
 *     Teams verlassen dieses Gerät, bevor irgendetwas geschrieben wird; sonst
 *     trüge ein ausscheidender Trainer den Teambestand in sein eigenes Konto.
 *   - IN EIN TEAM HINEIN geht der bisherige Bestand nur, wenn der Trainer das
 *     beim Beitritt ausdrücklich gewählt hat (`carry`). Dann zählt er im
 *     Team. Sonst verlässt er dieses Gerät und bleibt im eigenen Konto auf
 *     dem Server, bis der Trainer das Team wieder verlässt.
 *
 * ÜBERGANG: Dokumente von vor der Trennung tragen die Zeitreihen noch im
 * Dokument. Beim ersten Holen werden sie als Einträge übernommen; beim
 * nächsten Schreiben geht das Dokument ohne sie hoch und die Zeilen einzeln.
 * Kein Eintrag geht dabei verloren — der Prüffall dazu steht in
 * tests/sync-series.spec.ts.
 */

// Der Abgleichsstand liegt in einer eigenen kleinen Datei: der Bestand
// braucht `markAthleteDeleted` schon im Startpaket, der Abgleich selbst wird
// erst nachgeladen.
import { readSyncState, writeSyncState, readSyncOwner, writeSyncOwner, entryKey, EMPTY, type SyncState } from './syncState'
export { readSyncState, clearSyncState, markAthleteDeleted, onSyncStateChange, type SyncState } from './syncState'

/**
 * Kennung dieses Geräts. Nur für die Konfliktmeldung — «auf einem anderen
 * Gerät geändert» ist eine andere Aussage als «du selbst».
 */
function deviceId(): string {
  try {
    const key = 'kydon.device'
    let id = localStorage.getItem(key)
    if (!id) {
      id = Math.random().toString(36).slice(2, 10)
      localStorage.setItem(key, id)
    }
    return id
  } catch {
    return ''
  }
}

export interface SyncReport {
  ok: boolean
  pushed: number
  pulled: number
  /** Zeitreihen-Zeilen: geschrieben und geholt. */
  seriesPushed: number
  seriesPulled: number
  /** Athleten, bei denen der Serverstand des Dokuments fremd ist. */
  conflicts: string[]
  /**
   * `other_account`: der Bestand auf diesem Gerät gehört zu einem anderen
   * Konto (abgemeldet, ohne zu räumen, dann ein anderes Konto angemeldet).
   * Dann wird nichts geschrieben und nichts geholt.
   */
  reason: null | 'offline' | 'not_signed_in' | 'newer_version' | 'other_account' | 'unknown'
  /** Der Bestand hat gewechselt (Team beigetreten oder verlassen). */
  poolSwitched?: boolean
}

/**
 * Holt Athleten in den Bestand. `basis`: Athleten, die ERSETZT werden dürfen —
 * aber nur, solange ihr Dokument noch genau so dasteht wie dort angegeben.
 * Zurück: Kennungen, die nicht übernommen wurden.
 */
export type OnPull = (athletes: StoredAthlete[], basis?: Record<string, StoredAthlete>) => string[] | void

interface RemoteRow {
  athlete_id: string
  schema_version: number
  document: unknown
  updated_at: string
  device_id: string
}

/**
 * Zeilen je Anfrage. Der Dienst kappt jede Antwort still (Vorgabe 1000 Zeilen);
 * ohne Seiten fehlte einem neuen Gerät alles darüber. Die Seite liegt unter der
 * Kappung, damit eine volle Seite erkennbar ist.
 */
const PAGE = 500

/** Alle Zeilen, Seite für Seite. Die Abfrage braucht eine feste Reihenfolge (Primärschlüssel). */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[] | null> {
  const all: T[] = []
  for (;;) {
    const { data, error } = await page(all.length, all.length + PAGE - 1)
    if (error) return null
    const rows = (data ?? []) as T[]
    all.push(...rows)
    if (rows.length < PAGE) return all
  }
}

const SERIES_COLUMNS = 'athlete_id, kind, entry_id, day, payload, device_id, updated_at, deleted_at'
/**
 * Geholt wird mit Überlappung: der Server stempelt eine Zeile zu BEGINN des
 * Schreibvorgangs, sichtbar wird sie erst danach. Doppelt Geholtes schadet nicht.
 */
const OVERLAP_MS = 60_000

/** Das Dokument einer Serverzeile, oder `null`, wenn diese Fassung es nicht vollständig lesen kann. */
function readRemote(row: RemoteRow): StoredAthlete | null {
  /*
   * Ein Bestand aus einer NEUEREN App-Fassung wird nicht angefasst. Ihn
   * herunterzurechnen hiesse, Felder wegzuwerfen, die diese Fassung nicht
   * kennt — und das wäre ein Datenverlust auf dem Server, den niemand
   * bemerkt.
   */
  if (row.schema_version > CURRENT_SCHEMA_VERSION) return null
  // Geprüft, nicht geglaubt: ältere Fassungen angehoben, fehlende Felder mit Vorgaben.
  const { athlete, quarantine } = readAthlete(row.document, row.schema_version)
  // Unlesbares nicht übernehmen: das nächste Schreiben löschte es auch auf dem Server.
  return quarantine.length > 0 ? null : athlete
}

const fail = (reason: SyncReport['reason']): SyncReport => ({ ok: false, pushed: 0, pulled: 0, seriesPushed: 0, seriesPulled: 0, conflicts: [], reason })

/**
 * Einmal abgleichen.
 *
 * Reihenfolge mit Absicht: erst HOLEN, dann SCHREIBEN. Wer auf einem zweiten
 * Gerät etwas eingetragen hat, soll es sehen, bevor sein eigener Stand
 * hochgeht — sonst entstünde bei jedem zweiten Abgleich ein Konflikt, den
 * niemand verursacht hat.
 *
 * Immer nur EIN Abgleich zugleich, über alle Tabs dieses Geräts
 * (`navigator.locks`, R11.6): Zwei gleichzeitige Läufe teilen sich `seen`
 * im Gerätespeicher; ein Lauf mit älterem Bestand konnte sonst ein Dokument
 * mit älterem Inhalt überschreiben, nachdem der andere `seen` schon
 * nachgezogen hatte. Deshalb wird der Bestand auch erst IN der Sperre
 * gelesen — `store` darf eine Funktion sein, die den aktuellen Stand liefert.
 */
export async function syncOnce(
  store: StoredData | (() => StoredData),
  onPull: OnPull,
  onSeries: (rows: SeriesRow[]) => number = () => 0,
  onPoolSwitch?: () => StoredData,
  /** Athleten, die ein anderes Gerät gelöscht hat: lokal entfernen. */
  onRemoteDelete: (athleteIds: string[]) => void = () => {},
): Promise<SyncReport> {
  return withSyncLock(() => {
    // Bestand und Löschvormerkungen im selben Augenblick lesen: was während
    // des Laufs gelöscht wird, gehört erst zum nächsten.
    const current = typeof store === 'function' ? store() : store
    const { deletedEntries: marks, restoredAt: restoredAtStart } = readSyncState()
    // 1 ms Luft: ein Eintrag aus derselben Millisekunde soll nicht durchfallen.
    const readAt = new Date(Date.now() - 1).toISOString()
    return syncUnlocked(current, { marks, readAt, restoredAtStart }, onPull, onSeries, onPoolSwitch ?? (() => current), onRemoteDelete)
  })
}

/** Sperre für Abgleich und Konfliktauflösung; ohne `navigator.locks` (alte Browser) ungesperrt wie bisher. */
function withSyncLock<T>(run: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined
  if (!locks?.request) return run()
  return locks.request('kydon-sync', () => run()) as Promise<T>
}

/**
 * Offene Vormerkungen am Ende eines Laufs: was der Lauf erledigt hat, fällt
 * weg; was WÄHREND des Laufs dazukam, bleibt. Ein Schreiben des Standes vom
 * Anfang hätte es gelöscht — der Eintrag wäre auf dem Server geblieben.
 */
function stillOpen<T>(now: Record<string, T>, atStart: Record<string, T>, left: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(now).filter(([key]) => !(key in atStart) || key in left))
}

async function syncUnlocked(
  initialStore: StoredData,
  { marks: marksAtStart, readAt, restoredAtStart }: { marks: SyncState['deletedEntries']; readAt: string; restoredAtStart: string | null },
  onPull: OnPull,
  onSeries: (rows: SeriesRow[]) => number,
  onPoolSwitch: () => StoredData,
  onRemoteDelete: (athleteIds: string[]) => void,
): Promise<SyncReport> {
  // Liegt auf dem Gerät ein Bestand aus einer neueren Fassung, ist der
  // Bestand dieser Sitzung ein leerer Platzhalter: ihn hochzuladen hiesse,
  // einen Leerathleten auf den Server zu schreiben.
  if (isWriteLocked()) return fail('newer_version')
  const supabase = await getSupabase()
  if (!supabase) return fail('offline')

  const { data: auth, error: authError } = await supabase.auth.getUser()
  const me = auth.user?.id
  if (!me) return fail(meansSignedOut(authError) ? 'not_signed_in' : 'offline')

  // Wem gehört der Bestand auf diesem Gerät? Beim ersten Abgleich dem, der
  // angemeldet ist; danach nur noch ihm.
  const owner = readSyncOwner()
  if (owner && owner !== me) return fail('other_account')
  if (!owner) writeSyncOwner(me)

  // Dürfen gesundheitsnahe Angaben in diesem Lauf mit? Nur mit Einwilligung
  // auf dem Server. Wechselt die Antwort gegenüber dem letzten Lauf, gehen
  // alle Zeitreihen neu hoch: nach einem Widerruf ohne die Angaben, nach
  // einer Einwilligung mit ihnen.
  const consent = await resolveSensitiveConsent(supabase, me, auth.user?.email ?? null)
  // Keine Auskunft, obwohl die Angaben bisher mitgingen: diesen Lauf auslassen.
  // «Ohne» weiterzumachen löschte sie auf dem Server, ohne dass jemand widerrufen hat.
  if (consent == null && readSensitiveMode() === 'with') return fail('unknown')
  const withSensitive = consent === true
  const sensitiveMode = withSensitive ? 'with' : 'without'
  const rewriteSeries = readSensitiveMode() !== sensitiveMode
  const shape = (athlete: StoredAthlete): StoredAthlete => (withSensitive ? athlete : athleteWithoutSensitive(athlete))

  // In welchem Bestand arbeite ich? Ohne Antwort (alte Datenbank, Fehler):
  // im eigenen — das ist der Stand vor den Teams und nie ein fremder.
  const { data: poolData, error: poolError } = await supabase.rpc('my_pool_owner')
  const uid: string = !poolError && typeof poolData === 'string' ? poolData : me

  let state = readSyncState()
  // Arbeitet dieses Gerät in einem Team, ist «keine Antwort» kein Austritt:
  // der Teambestand verliesse sonst wegen eines Serverfehlers das Gerät,
  // samt allem, was noch nicht oben ist.
  if (poolError && state.pool != null && state.pool !== me) return fail('unknown')
  let store = initialStore
  let poolSwitched = false
  const previous = state.pool ?? me
  if (previous !== uid) {
    // Aus einem fremden Bestand heraus (previous ≠ ich): nie mitnehmen.
    // In einen fremden hinein: nur, wenn beim Beitritt so gewählt.
    const carry = previous === me && readCarryChoice() === 'carry'
    if (!carry) store = onPoolSwitch()
    clearCarryChoice()
    state = { ...EMPTY }
    poolSwitched = true
  }
  const seen = { ...state.seen }
  const base = { ...state.base }
  const { restoredAt } = state
  /** Was dieses Gerät mit dem Serverdokument vergleicht: ohne Zeitreihen, ohne Zurückgehaltenes. */
  const documentOf = (athlete: StoredAthlete) => stripSeries(shape(athlete))
  /** Athleten, deren Einträge der Server noch nie vollständig bekommen hat. */
  const unsent = new Set<string>()
  const conflicts: string[] = []
  const device = deviceId()
  let pushed = 0
  let pulled = 0
  let seriesPushed = 0
  let seriesPulled = 0
  /**
   * Bei einem Abbruch mittendrin (Netz weg, Serverfehler) das bis dahin
   * Gesehene trotzdem festhalten (R11.6). Sonst hielte dieses Gerät beim
   * nächsten Mal die eigenen, eben geschriebenen Stände für fremde — und
   * meldete Konflikte, die es selbst verursacht hat. Auch der Bestandswechsel
   * gilt dann als erledigt und wird nicht ein zweites Mal ausgeführt.
   */
  // Offene eigene Löschungen; was hochgeht, fällt heraus (siehe 1a).
  const pendingDeleted = { ...state.deleted }
  const pendingEntries = poolSwitched ? {} : { ...marksAtStart }
  const openMarks = () => {
    // Nach einem Bestandswechsel gehören die Vormerkungen zum alten Bestand.
    if (poolSwitched) return { deleted: pendingDeleted, deletedEntries: pendingEntries }
    const now = readSyncState()
    return {
      deleted: stillOpen(now.deleted, state.deleted, pendingDeleted),
      deletedEntries: stillOpen(now.deletedEntries, marksAtStart, pendingEntries),
    }
  }
  const commit = (next: SyncState) => {
    const now = readSyncState()
    // Während des Laufs wurde eine Sicherung zurückgespielt: was der Lauf
    // gesehen hat, gilt für den ersetzten Bestand (`markRestored`).
    writeSyncState(now.restoredAt === restoredAtStart ? next : { ...now, pool: uid })
  }
  const failAfter = (report: Omit<SyncReport, 'ok' | 'reason'>): SyncReport => {
    // Fehlen dem Server noch alte Einträge eines Athleten, geht beim nächsten
    // Mal alles hoch — `seen` kennt den Athleten dann schon.
    const seriesPushedAt = unsent.size > 0 ? null : state.seriesPushedAt
    commit({ ...state, seen, base, seriesPushedAt, pool: uid, ...openMarks() })
    return { ...report, ok: false, reason: 'unknown' }
  }

  // --- 1. Dokumente holen -----------------------------------------------------
  const rows = await readAll<RemoteRow & RemoteDocHead>((from, to) =>
    supabase
      .from('athlete_documents')
      .select('athlete_id, schema_version, document, updated_at, device_id, deleted_at')
      .eq('owner_id', uid)
      .order('athlete_id')
      .range(from, to),
  )
  if (!rows) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })

  // --- 1a. Löschungen: Grabsteine anderer Geräte übernehmen, eigene schreiben ---
  const deletions = planDeletions(rows, store.athletes.map((a) => a.id), state.deleted, restoredAt)
  for (const id of deletions.clearPending) delete pendingDeleted[id]
  for (const t of deletions.pushTombstones) {
    const { error } = await supabase
      .from('athlete_documents')
      .update({ deleted_at: t.at, device_id: device })
      .eq('owner_id', uid)
      .eq('athlete_id', t.id)
    if (error) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
    delete pendingDeleted[t.id]
    pushed += 1
  }
  if (deletions.dropLocally.length > 0) {
    onRemoteDelete(deletions.dropLocally)
    store = { ...store, athletes: store.athletes.filter((a) => !deletions.dropLocally.includes(a.id)) }
  }
  for (const id of deletions.skipPull) {
    delete seen[id]
    delete base[id]
  }

  const remote = new Map(rows.filter((r) => !deletions.skipPull.has(r.athlete_id)).map((r) => [r.athlete_id, r]))
  // Gelöscht, dann aus einer Sicherung zurückgeholt: der Grabstein wird überschrieben.
  for (const r of remote.values()) if (r.deleted_at) seen[r.athlete_id] = r.updated_at
  // Was nur ein frischer Bestand ist, verdeckt den Stand vom Konto nicht:
  // jeder frische Bestand heisst `athlete-1`. Ein leerer Platzhalter weicht
  // immer, ein nur eingerichteter nur, wenn dieses Gerät den Athleten noch
  // nicht vom Konto kennt — und nur im eigenen Bestand: im Team ist
  // `athlete-1` eine andere Person, ihre Körpermasse gehören nicht dorthin.
  const yields = (a: StoredAthlete) => isBlankPlaceholder(a) || (uid === me && !(a.id in seen) && isFreshSetup(a))
  const local = new Map(store.athletes.filter((a) => !yields(a)).map((a) => [a.id, a]))

  let incoming: StoredAthlete[] = []
  for (const [id, row] of remote) {
    if (local.has(id)) continue
    const athlete = readRemote(row)
    if (athlete) incoming.push(athlete)
  }

  // Die Vorgeschichte eben geholter Athleten liegt womöglich vor dem letzten
  // Stand. Geholt wird sie VOR der Übernahme: scheitert das, kommt beim
  // nächsten Mal beides.
  let history: SeriesRow[] = []
  if (incoming.length > 0 && state.seriesSyncedAt) {
    const wanted = incoming.map((a) => a.id)
    const found = await readAll<SeriesRow>((from, to) =>
      supabase
        .from('athlete_series')
        .select(SERIES_COLUMNS)
        .eq('owner_id', uid)
        .in('athlete_id', wanted)
        .order('athlete_id')
        .order('kind')
        .order('entry_id')
        .range(from, to),
    )
    if (!found) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
    history = found
  }
  const arriving = new Set(incoming.map((a) => a.id))
  if (incoming.length > 0) {
    const refused = new Set(onPull(incoming) ?? [])
    incoming = incoming.filter((a) => !refused.has(a.id))
    for (const athlete of incoming) {
      seen[athlete.id] = remote.get(athlete.id)!.updated_at
      base[athlete.id] = fingerprint(documentOf(athlete))
      pulled += 1
    }
  }
  // Der Bestand, den die Zeitreihen gleich treffen: lokal plus eben Geholtes.
  // Ein abgelehnter Athlet (lokal inzwischen gefüllt) wartet auf den nächsten Lauf.
  const athletesNow: StoredAthlete[] = [...store.athletes.filter((a) => !arriving.has(a.id)), ...incoming].filter((a) => !isBlankPlaceholder(a))

  // --- 2. Zeitreihen holen ----------------------------------------------------
  //
  // Alles seit dem letzten Mal — über alle Athleten in einer Abfrage. Ohne
  // Stand (erster Abgleich, neues Gerät) kommt alles; das ist beabsichtigt.
  // Erster Lauf nach einem Schemawechsel: alles holen (siehe `seriesSchema`).
  const since = state.seriesSyncedAt && state.seriesSchema === CURRENT_SCHEMA_VERSION ? new Date(Date.parse(state.seriesSyncedAt) - OVERLAP_MS).toISOString() : null
  const remoteSeries = await readAll<SeriesRow>((from, to) => {
    const query = supabase.from('athlete_series').select(SERIES_COLUMNS).eq('owner_id', uid)
    return (since ? query.gt('updated_at', since) : query).order('athlete_id').order('kind').order('entry_id').range(from, to)
  })
  if (!remoteSeries) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })

  // Bis hierher hat dieses Gerät geholt. Nur GEHOLTES zählt: fragte man am
  // Ende des Laufs nach der jüngsten Zeile des Servers, bliebe für immer
  // liegen, was ein anderes Gerät während des Laufs geschrieben hat.
  let newestServerTime = state.seriesSyncedAt
  for (const r of remoteSeries) if (r.updated_at && (!newestServerTime || r.updated_at > newestServerTime)) newestServerTime = r.updated_at

  // Zeilen, die NICHT von diesem Gerät stammen, in den Bestand einarbeiten.
  // Eigene Zeilen kämen unverändert zurück — nur Arbeit, keine Information.
  // Vorgemerkt Gelöschtes kommt nicht zurück — der Grabstein folgt unten.
  const marked = poolSwitched ? {} : readSyncState().deletedEntries
  // Bei eben geholten Athleten und beim ersten Holen zählen auch eigene Zeilen
  // (nach «alles löschen» oder einer zurückgespielten Sicherung fehlen sie hier).
  // Löschungen von vor dem Zurückspielen nehmen nichts aus der Sicherung.
  const fetched = [...history, ...remoteSeries]
  const foreign = fetched.filter(
    (r) =>
      (r.device_id !== device || ((arriving.has(r.athlete_id) || !since) && !r.deleted_at)) &&
      !(entryKey(r) in marked) &&
      !(r.deleted_at && deletedBefore(r.deleted_at, restoredAt)),
  )
  if (foreign.length > 0) seriesPulled = onSeries(foreign)
  /** Eben gesehene Zeilen: Zeitstempel ihres Inhalts, leer bei Grabsteinen. */
  const onServer = new Map(fetched.map((r) => [entryKey(r), r.deleted_at ? '' : ((r.payload as { updatedAt?: string }).updatedAt ?? '')]))

  // --- 3. Dokumente schreiben -------------------------------------------------
  for (const athlete of athletesNow) {
    const row = remote.get(athlete.id)
    const expected = seen[athlete.id] ?? null
    const document = documentOf(athlete)
    const action = documentAction(row, expected, document)
    const mark = fingerprint(document)
    if (!(athlete.id in state.seen) && !state.conflicts.includes(athlete.id)) unsent.add(athlete.id)

    if (action === 'conflict') {
      // Fremder Stand. Hier unverändert seit dem letzten Abgleich: übernehmen.
      const theirs = row && base[athlete.id] === mark ? readRemote(row) : null
      if (row && theirs) {
        const refused = onPull([adoptRemote(athlete, theirs, withSensitive)], { [athlete.id]: athlete }) ?? []
        // Abgelehnt: während des Laufs hier geändert. Der nächste Lauf entscheidet neu.
        if (refused.includes(athlete.id)) continue
        seen[athlete.id] = row.updated_at
        base[athlete.id] = fingerprint(documentOf(theirs))
        pulled += 1
        continue
      }
      // Beide Seiten geändert: nicht schreiben, sondern melden.
      conflicts.push(athlete.id)
      continue
    }
    if (action === 'adopt' && row) {
      // Derselbe Inhalt unter fremdem Zeitstempel: die eigene Antwort ging verloren.
      seen[athlete.id] = row.updated_at
      base[athlete.id] = mark
      continue
    }

    // Übergang: trug das Serverdokument noch Zeitreihen, gehen sie jetzt
    // als Zeilen hoch — der Bestand lokal hat sie ja (siehe planSeriesPush
    // unten, das ohne Stand alles schreibt).
    const payload = {
      owner_id: uid,
      athlete_id: athlete.id,
      schema_version: CURRENT_SCHEMA_VERSION,
      document,
      device_id: device,
      ...(row?.deleted_at ? { deleted_at: null } : {}),
    }

    if (!row) {
      const { data, error } = await supabase.from('athlete_documents').insert(payload).select('updated_at').maybeSingle()
      // Ein Doppelschlüssel heisst: ein anderes Gerät war schneller. Jeder
      // andere Fehler (Netz, Server) ist kein Konflikt, sondern ein Abbruch —
      // beim nächsten Abgleich wird erneut eingefügt.
      if (error) {
        if ((error as { code?: string }).code === '23505') {
          conflicts.push(athlete.id)
          continue
        }
        return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
      }
      if (data?.updated_at) {
        seen[athlete.id] = data.updated_at
        base[athlete.id] = mark
      }
      pushed += 1
      continue
    }

    // Unverändertes Dokument nicht neu schreiben: ein Schreibvorgang ohne
    // Änderung wäre nur ein neuer Zeitstempel, der auf dem zweiten Gerät als
    // Konflikt erscheint. Verglichen wird der INHALT (`documentAction`), nicht
    // die Zeichenfolge — jsonb ordnet die Schlüssel um.
    if (action === 'skip') {
      base[athlete.id] = mark
      continue
    }

    /*
     * Vergleich-und-Setze: die Bedingung `updated_at = expected` steht IN der
     * Abfrage. Eine Prüfung davor und ein Schreiben danach wären zwei
     * Vorgänge, und dazwischen passt genau der fremde Schreibvorgang, den es
     * zu verhindern gilt.
     */
    const { data, error } = await supabase
      .from('athlete_documents')
      .update(payload)
      .eq('owner_id', uid)
      .eq('athlete_id', athlete.id)
      .eq('updated_at', expected as string)
      .select('updated_at')
      .maybeSingle()

    if (error) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
    if (!data) {
      conflicts.push(athlete.id)
      continue
    }
    seen[athlete.id] = data.updated_at
    base[athlete.id] = mark
    pushed += 1
  }

  // --- 4. Zeitreihen schreiben ------------------------------------------------
  //
  // Erst die Grabsteine der vorgemerkten Löschungen. Steht der Eintrag wieder
  // im Bestand (neu angelegt, zurückgespielt), gilt er und nicht die Marke.
  const present = new Set(athletesNow.flatMap((a) => seriesRows(a)).map(entryKey))
  for (const [key, mark] of Object.entries(pendingEntries)) {
    if (!present.has(key)) {
      const { error } = await supabase
        .from('athlete_series')
        .update({ deleted_at: mark.at, device_id: device })
        .eq('owner_id', uid)
        .eq('athlete_id', mark.athlete_id)
        .eq('kind', mark.kind)
        .eq('entry_id', mark.entry_id)
      if (error) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
      seriesPushed += 1
    }
    delete pendingEntries[key]
  }

  // Dann nur Geänderte, in Paketen. Auch
  // für Athleten mit Dokumentkonflikt: eine Tagebuchzeile hat keinen
  // Streitfall, und sie zurückzuhalten hiesse, sie zu verlieren, wenn der
  // Konflikt zugunsten des Servers aufgelöst wird.
  for (const athlete of athletesNow) {
    // Der Bestand nach dem Einarbeiten der fremden Zeilen — sonst würden
    // eben geholte Einträge gleich wieder hochgeschrieben.
    const merged = mergeSeries(athlete, foreign).athlete
    // Ohne Serverzeilen: Grabsteine kommen aus den Vormerkungen (oben).
    // Stände ohne `seriesPushedAt` (vor der Marke) schieben einmal alles hoch
    // und holen damit auch nach, was bisher durchgefallen ist.
    // Ein eben aufgenommener Athlet (Übergabe, Sicherung) bringt Einträge mit,
    // die älter sind als der letzte Lauf: auch sie gehen hoch.
    const shaped = shape(merged)
    const planned = new Set(planSeriesPush(shaped, [], rewriteSeries || unsent.has(athlete.id) ? null : state.seriesPushedAt).upserts.map(entryKey))
    const upserts = seriesRows(shaped, device).filter((r) => {
      const theirs = onServer.get(entryKey(r))
      const mine = (r.payload as { updatedAt?: string }).updatedAt
      if (theirs === undefined || mine === undefined) return planned.has(entryKey(r))
      // Steht der Eintrag schon so oben, nicht noch einmal; ist er dort älter, immer.
      return mine > theirs || (rewriteSeries && mine === theirs)
    })
    for (let i = 0; i < upserts.length; i += 200) {
      const batch = upserts.slice(i, i + 200).map((r) => ({ owner_id: uid, ...r, deleted_at: null }))
      const { error } = await supabase.from('athlete_series').upsert(batch, { onConflict: 'owner_id,athlete_id,kind,entry_id' })
      if (error) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
      seriesPushed += batch.length
    }
  }

  // Der Stand für das nächste Mal: die jüngste GEHOLTE Serverzeit. Die eben
  // selbst geschriebenen Zeilen kommen dadurch einmal zurück; das Holen filtert
  // sie nach device_id (oben).
  commit({ seen, base, lastSyncedAt: new Date().toISOString(), seriesSyncedAt: newestServerTime, seriesPushedAt: readAt, seriesSchema: CURRENT_SCHEMA_VERSION, conflicts, pool: uid, ...openMarks(), restoredAt: null })
  writeSensitiveMode(sensitiveMode)
  return { ok: conflicts.length === 0, pushed, pulled, seriesPushed, seriesPulled, conflicts, reason: null, poolSwitched }
}

/**
 * Einen Konflikt auflösen. `keep` sagt, wessen Angaben gelten, wo beide Seiten
 * etwas anderes sagen. Einträge, die nur eine Seite hat, bleiben in beiden
 * Fällen — auch die Wahl «dieses Gerät» wirft keine Messung vom anderen weg.
 *
 * Geschrieben wird hier nur der Bestand; hoch geht er mit dem nächsten
 * Abgleich, wieder mit Vergleich-und-Setze gegen genau den Stand, der hier
 * eingearbeitet wurde.
 */
export async function resolveConflict(athleteId: string, keep: 'local' | 'server', currentStore: () => StoredData, onPull: OnPull): Promise<boolean> {
  return withSyncLock(() => resolveUnlocked(athleteId, keep, currentStore, onPull))
}

async function resolveUnlocked(athleteId: string, keep: 'local' | 'server', currentStore: () => StoredData, onPull: OnPull): Promise<boolean> {
  if (isWriteLocked()) return false
  const supabase = await getSupabase()
  if (!supabase) return false
  const { data: auth } = await supabase.auth.getUser()
  const me = auth.user?.id
  const owner = readSyncOwner()
  if (!me || (owner && owner !== me)) return false
  const uid = readSyncState().pool ?? me

  const { data } = await supabase
    .from('athlete_documents')
    .select('athlete_id, schema_version, document, updated_at, device_id, deleted_at')
    .eq('owner_id', uid)
    .eq('athlete_id', athleteId)
    .maybeSingle()
  const row = data as (RemoteRow & RemoteDocHead) | null
  if (!row || row.deleted_at) return false
  const theirs = readRemote(row)
  const mine = currentStore().athletes.find((a) => a.id === athleteId)
  if (!theirs || !mine) return false

  const withSensitive = readSensitiveMode() === 'with'
  const remote = adoptRemote(mine, theirs, withSensitive)
  const merged = keep === 'local' ? mergeConflict(mine, remote) : mergeConflict(remote, mine)
  if ((onPull([merged], { [athleteId]: mine }) ?? []).includes(athleteId)) return false

  const state = readSyncState()
  writeSyncState({
    ...state,
    seen: { ...state.seen, [athleteId]: row.updated_at },
    base: { ...state.base, [athleteId]: fingerprint(stripSeries(withSensitive ? theirs : athleteWithoutSensitive(theirs))) },
    conflicts: state.conflicts.filter((c) => c !== athleteId),
  })
  return true
}
