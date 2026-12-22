import { getSupabase } from './client'
import { CURRENT_SCHEMA_VERSION, parseAthlete } from '@/lib/store/schema'
import { isWriteLocked, type StoredAthlete, type StoredData } from '@/lib/store/localStore'
import { documentAction, mergeSeries, planSeriesPush, seriesRows, stripSeries, type SeriesRow } from './series'
import { clearCarryChoice, readCarryChoice } from '@/lib/coachStatus'
import { isBlankPlaceholder, isFreshSetup } from '@/lib/store/placeholder'
import { planDeletions, type RemoteDocHead } from './deletions'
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
 *      sah, sonst wird der Schreibvorgang ABGELEHNT und als Konflikt
 *      gemeldet. Der Nutzer entscheidet; beide Stände bleiben unversehrt.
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
export { readSyncState, clearSyncState, markAthleteDeleted, type SyncState } from './syncState'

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

interface RemoteRow {
  athlete_id: string
  schema_version: number
  document: unknown
  updated_at: string
  device_id: string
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
  /** Holt Athleten in den Bestand. Zurück: Kennungen, die nicht übernommen wurden. */
  onPull: (athletes: StoredAthlete[]) => string[] | void,
  onSeries: (rows: SeriesRow[]) => number = () => 0,
  onPoolSwitch?: () => StoredData,
  /** Athleten, die ein anderes Gerät gelöscht hat: lokal entfernen. */
  onRemoteDelete: (athleteIds: string[]) => void = () => {},
): Promise<SyncReport> {
  return withSyncLock(() => {
    // Bestand und Löschvormerkungen im selben Augenblick lesen: was während
    // des Laufs gelöscht wird, gehört erst zum nächsten.
    const current = typeof store === 'function' ? store() : store
    const marks = readSyncState().deletedEntries
    // 1 ms Luft: ein Eintrag aus derselben Millisekunde soll nicht durchfallen.
    const readAt = new Date(Date.now() - 1).toISOString()
    return syncUnlocked(current, { marks, readAt }, onPull, onSeries, onPoolSwitch ?? (() => current), onRemoteDelete)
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
  { marks: marksAtStart, readAt }: { marks: SyncState['deletedEntries']; readAt: string },
  onPull: (athletes: StoredAthlete[]) => string[] | void,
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

  const { data: auth } = await supabase.auth.getUser()
  const me = auth.user?.id
  if (!me) return fail('not_signed_in')

  // Wem gehört der Bestand auf diesem Gerät? Beim ersten Abgleich dem, der
  // angemeldet ist; danach nur noch ihm.
  const owner = readSyncOwner()
  if (owner && owner !== me) return fail('other_account')
  if (!owner) writeSyncOwner(me)

  // Dürfen gesundheitsnahe Angaben in diesem Lauf mit? Nur mit Einwilligung
  // auf dem Server. Wechselt die Antwort gegenüber dem letzten Lauf, gehen
  // alle Zeitreihen neu hoch: nach einem Widerruf ohne die Angaben, nach
  // einer Einwilligung mit ihnen.
  const withSensitive = await resolveSensitiveConsent(supabase, me, auth.user?.email ?? null)
  const sensitiveMode = withSensitive ? 'with' : 'without'
  const rewriteSeries = readSensitiveMode() !== sensitiveMode
  const shape = (athlete: StoredAthlete): StoredAthlete => (withSensitive ? athlete : athleteWithoutSensitive(athlete))

  // In welchem Bestand arbeite ich? Ohne Antwort (alte Datenbank, Fehler):
  // im eigenen — das ist der Stand vor den Teams und nie ein fremder.
  const { data: poolData, error: poolError } = await supabase.rpc('my_pool_owner')
  const uid: string = !poolError && typeof poolData === 'string' ? poolData : me

  let state = readSyncState()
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
  const failAfter = (base: Omit<SyncReport, 'ok' | 'reason'>): SyncReport => {
    writeSyncState({ ...state, seen, pool: uid, ...openMarks() })
    return { ...base, ok: false, reason: 'unknown' }
  }

  // --- 1. Dokumente holen -----------------------------------------------------
  const { data: rows, error: readError } = await supabase
    .from('athlete_documents')
    .select('athlete_id, schema_version, document, updated_at, device_id, deleted_at')
    .eq('owner_id', uid)
  if (readError) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })

  // --- 1a. Löschungen: Grabsteine anderer Geräte übernehmen, eigene schreiben ---
  const deletions = planDeletions((rows ?? []) as RemoteDocHead[], store.athletes.map((a) => a.id), state.deleted)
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
  for (const id of deletions.skipPull) delete seen[id]

  const remote = new Map<string, RemoteRow>(
    (rows ?? []).filter((r) => !deletions.skipPull.has(r.athlete_id)).map((r) => [r.athlete_id, r as RemoteRow]),
  )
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
    /*
     * Ein Bestand aus einer NEUEREN App-Fassung wird nicht angefasst. Ihn
     * herunterzurechnen hiesse, Felder wegzuwerfen, die diese Fassung nicht
     * kennt — und das wäre ein Datenverlust auf dem Server, den niemand
     * bemerkt.
     */
    if (row.schema_version > CURRENT_SCHEMA_VERSION) continue
    // Geprüft, nicht geglaubt: fehlende Felder bekommen ihre Vorgaben.
    const athlete = parseAthlete(row.document)
    if (!athlete) continue
    incoming.push(athlete)
  }

  // Die Vorgeschichte eben geholter Athleten liegt womöglich vor dem letzten
  // Stand. Geholt wird sie VOR der Übernahme: scheitert das, kommt beim
  // nächsten Mal beides.
  let history: SeriesRow[] = []
  if (incoming.length > 0 && state.seriesSyncedAt) {
    const { data, error } = await supabase
      .from('athlete_series')
      .select('athlete_id, kind, entry_id, day, payload, device_id, updated_at, deleted_at')
      .eq('owner_id', uid)
      .in('athlete_id', incoming.map((a) => a.id))
    if (error) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
    history = (data ?? []) as SeriesRow[]
  }
  const arriving = new Set(incoming.map((a) => a.id))
  if (incoming.length > 0) {
    const refused = new Set(onPull(incoming) ?? [])
    incoming = incoming.filter((a) => !refused.has(a.id))
    for (const athlete of incoming) {
      seen[athlete.id] = remote.get(athlete.id)!.updated_at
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
  let seriesQuery = supabase
    .from('athlete_series')
    .select('athlete_id, kind, entry_id, day, payload, device_id, updated_at, deleted_at')
    .eq('owner_id', uid)
  // Erster Lauf nach einem Schemawechsel: alles holen (siehe `seriesSchema`).
  const upgraded = state.seriesSyncedAt != null && state.seriesSchema !== CURRENT_SCHEMA_VERSION
  if (state.seriesSyncedAt && !upgraded) seriesQuery = seriesQuery.gt('updated_at', state.seriesSyncedAt)
  const { data: seriesRowsRemote, error: seriesError } = await seriesQuery
  if (seriesError) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
  const remoteSeries = (seriesRowsRemote ?? []) as SeriesRow[]

  // Der Serverstand, gegen den die Grabsteine gerechnet werden: was der
  // Server jetzt hat (mindestens das eben Geholte). Bei einem bestehenden
  // Stand reicht «seitdem»; Zeilen davor sind lokal bekannt oder schon
  // Grabstein.
  let newestServerTime = state.seriesSyncedAt
  for (const r of remoteSeries) if (r.updated_at && (!newestServerTime || r.updated_at > newestServerTime)) newestServerTime = r.updated_at

  // Zeilen, die NICHT von diesem Gerät stammen, in den Bestand einarbeiten.
  // Eigene Zeilen kämen unverändert zurück — nur Arbeit, keine Information.
  // Vorgemerkt Gelöschtes kommt nicht zurück — der Grabstein folgt unten.
  const marked = poolSwitched ? {} : readSyncState().deletedEntries
  // Bei eben geholten Athleten zählen auch eigene Zeilen (nach «alles
  // löschen» fehlen sie hier), ebenso nach einem Schemawechsel: die alte
  // Fassung hat geholte Zeilen womöglich unter eigener Kennung neu geschrieben.
  const foreign = [...history, ...remoteSeries].filter(
    (r) => (r.device_id !== device || ((upgraded || arriving.has(r.athlete_id)) && !r.deleted_at)) && !(entryKey(r) in marked),
  )
  if (foreign.length > 0) seriesPulled = onSeries(foreign)

  // --- 3. Dokumente schreiben -------------------------------------------------
  for (const athlete of athletesNow) {
    const row = remote.get(athlete.id)
    const expected = seen[athlete.id] ?? null
    const action = documentAction(row, expected, stripSeries(shape(athlete)))

    if (action === 'conflict') {
      // Fremder Stand: nicht schreiben, sondern melden.
      conflicts.push(athlete.id)
      continue
    }
    if (action === 'adopt' && row) {
      // Derselbe Inhalt unter fremdem Zeitstempel: die eigene Antwort ging verloren.
      seen[athlete.id] = row.updated_at
      continue
    }

    // Übergang: trug das Serverdokument noch Zeitreihen, gehen sie jetzt
    // als Zeilen hoch — der Bestand lokal hat sie ja (siehe planSeriesPush
    // unten, das ohne Stand alles schreibt).
    const payload = {
      owner_id: uid,
      athlete_id: athlete.id,
      schema_version: CURRENT_SCHEMA_VERSION,
      document: stripSeries(shape(athlete)),
      device_id: device,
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
      if (data?.updated_at) seen[athlete.id] = data.updated_at
      pushed += 1
      continue
    }

    // Unverändertes Dokument nicht neu schreiben: ein Schreibvorgang ohne
    // Änderung wäre nur ein neuer Zeitstempel, der auf dem zweiten Gerät als
    // Konflikt erscheint. Verglichen wird der INHALT (`documentAction`), nicht
    // die Zeichenfolge — jsonb ordnet die Schlüssel um.
    if (action === 'skip') continue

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
    const plan = planSeriesPush(shape(merged), [], rewriteSeries ? null : state.seriesPushedAt, device)
    for (let i = 0; i < plan.upserts.length; i += 200) {
      const batch = plan.upserts.slice(i, i + 200).map((r) => ({ owner_id: uid, ...r, deleted_at: null }))
      const { error } = await supabase.from('athlete_series').upsert(batch, { onConflict: 'owner_id,athlete_id,kind,entry_id' })
      if (error) return failAfter({ pushed, pulled, seriesPushed, seriesPulled, conflicts })
      seriesPushed += batch.length
    }
  }

  // Der Stand für das nächste Mal: die jüngste Serverzeit, die dieses
  // Gerät gesehen hat — plus die eigenen Schreibvorgänge, deren Zeit der
  // Server setzt. Damit die eigenen Zeilen nicht beim nächsten Mal als
  // «fremd» zurückkommen, filtert das Holen nach device_id (oben).
  const { data: newest } = await supabase
    .from('athlete_series')
    .select('updated_at')
    .eq('owner_id', uid)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const seriesSyncedAt = newest?.updated_at ?? newestServerTime ?? state.seriesSyncedAt

  writeSyncState({ seen, lastSyncedAt: new Date().toISOString(), seriesSyncedAt, seriesPushedAt: readAt, seriesSchema: CURRENT_SCHEMA_VERSION, conflicts, pool: uid, ...openMarks() })
  writeSensitiveMode(sensitiveMode)
  return { ok: conflicts.length === 0, pushed, pulled, seriesPushed, seriesPulled, conflicts, reason: null, poolSwitched }
}

/**
 * Einen Konflikt auflösen, indem der lokale Stand gewinnt.
 *
 * Der Serverstand wird dabei überschrieben — deshalb ist das eine
 * ausdrückliche Handlung des Nutzers und nichts, was von selbst passiert.
 * Der Weg in die andere Richtung ist der Export plus «alles löschen» plus
 * Abgleich; er steht im Profil und ist bewusst länger.
 */
export async function resolveWithLocal(athleteId: string): Promise<boolean> {
  return withSyncLock(() => resolveUnlocked(athleteId))
}

async function resolveUnlocked(athleteId: string): Promise<boolean> {
  const supabase = await getSupabase()
  if (!supabase) return false
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user?.id) return false
  const uid = readSyncState().pool ?? auth.user.id

  const { data } = await supabase
    .from('athlete_documents')
    .select('updated_at')
    .eq('owner_id', uid)
    .eq('athlete_id', athleteId)
    .maybeSingle()
  if (!data?.updated_at) return false

  const state = readSyncState()
  writeSyncState({
    ...state,
    seen: { ...state.seen, [athleteId]: data.updated_at },
    conflicts: state.conflicts.filter((c) => c !== athleteId),
  })
  return true
}
