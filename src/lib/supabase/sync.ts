import { getSupabase } from './client'
import { parseAthlete } from '@/lib/store/schema'
import { isWriteLocked, type StoredAthlete, type StoredData } from '@/lib/store/localStore'
import { ATHLETE_DOCUMENT_SCHEMA_VERSION, carriesSeries, mergeSeries, planSeriesPush, seriesEntryKey, seriesRows, stripHealth, stripSeries, withoutLocalTraining, type SeriesRow } from './series'
import { clearCarryChoice, readCarryChoice } from '@/lib/coachStatus'
import { isBlankLegacyPlaceholder, isBlankPlaceholder } from '@/lib/store/placeholder'
import { planDeletions } from './deletions'
import { resolveSensitiveConsent } from './sensitiveConsent'
import { readSensitiveMode, writeSensitiveMode } from '@/lib/sensitiveConsent'
import { athleteWithoutSensitive } from '@/domain/sensitiveData'
import { readAthleteDocuments, readAthleteSeries } from './syncReads'
import { sameJson, writeSeriesChanges } from './seriesWrites'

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
import { readSyncState, writeSyncState, readSyncOwner, writeSyncOwner, EMPTY } from './syncState'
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

const fail = (reason: SyncReport['reason']): SyncReport => ({ ok: false, pushed: 0, pulled: 0, seriesPushed: 0, seriesPulled: 0, conflicts: [], reason })

const SERIES_REPLAY_MS = 60_000
let inFlight: Promise<SyncReport> | null = null

export function syncOnce(...args: Parameters<typeof runSyncOnce>): Promise<SyncReport> {
  if (inFlight) return inFlight
  inFlight = runSyncOnce(...args).catch(() => fail('unknown')).finally(() => { inFlight = null })
  return inFlight
}

/**
 * Einmal abgleichen.
 *
 * Reihenfolge mit Absicht: erst HOLEN, dann SCHREIBEN. Wer auf einem zweiten
 * Gerät etwas eingetragen hat, soll es sehen, bevor sein eigener Stand
 * hochgeht — sonst entstünde bei jedem zweiten Abgleich ein Konflikt, den
 * niemand verursacht hat.
 */
async function runSyncOnce(
  initialStore: StoredData,
  onPull: (athletes: StoredAthlete[]) => boolean | void,
  onSeries: (rows: SeriesRow[]) => number = () => 0,
  onPoolSwitch: () => StoredData | null = () => initialStore,
  /** Athleten, die ein anderes Gerät gelöscht hat: lokal entfernen. */
  onRemoteDelete: (athleteIds: string[]) => boolean | void = () => {},
): Promise<SyncReport> {
  const seriesPushStartedAt = new Date().toISOString()
  let state = readSyncState()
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
  if (!owner && !writeSyncOwner(me)) return fail('unknown')
  const stillOwned = () => readSyncOwner() === me

  // Dürfen gesundheitsnahe Angaben in diesem Lauf mit? Nur mit Einwilligung
  // auf dem Server. Wechselt die Antwort gegenüber dem letzten Lauf, gehen
  // alle Zeitreihen neu hoch: nach einem Widerruf ohne die Angaben, nach
  // einer Einwilligung mit ihnen.
  const withSensitive = await resolveSensitiveConsent(supabase, me, auth.user?.email ?? null)
  const sensitiveMode = withSensitive ? 'with' : 'without'
  const rewriteSeries = readSensitiveMode() !== sensitiveMode
  const shape = (athlete: StoredAthlete): StoredAthlete => (withSensitive ? athlete : athleteWithoutSensitive(athlete))

  // Ein Netz- oder Berechtigungsfehler ist kein Team-Austritt. Nur eine
  // nachweislich alte Datenbank ohne Team-RPC kann den eigenen Pool ersetzen.
  const previous = state.pool ?? me
  const { data: poolData, error: poolError } = await supabase.rpc('my_pool_owner')
  const uid = !poolError && typeof poolData === 'string' ? poolData
    : poolError?.code === 'PGRST202' && previous === me ? me : null
  if (!uid) return fail('unknown')

  const { data: rows, error: readError } = await readAthleteDocuments(supabase, uid)
  if (readError || !rows) return fail('unknown')
  if (!stillOwned()) return fail('other_account')

  let store = initialStore
  let poolSwitched = false
  if (previous !== uid) {
    // Aus einem fremden Bestand heraus (previous ≠ ich): nie mitnehmen.
    // In einen fremden hinein: nur, wenn beim Beitritt so gewählt.
    const carry = previous === me && readCarryChoice() === 'carry'
    if (!carry) {
      const replacement = onPoolSwitch()
      if (!replacement) return fail('unknown')
      store = replacement
    }
    clearCarryChoice()
    state = { ...EMPTY, pool: uid }
    writeSyncState(state)
    poolSwitched = true
  }
  const seen = { ...state.seen }
  const conflicts: string[] = []
  const device = deviceId()
  let pushed = 0
  let pulled = 0
  let seriesPushed = 0
  let seriesPulled = 0

  // --- 1a. Löschungen: Grabsteine anderer Geräte übernehmen, eigene schreiben ---
  const localIds = new Set(store.athletes.map((a) => a.id))
  const committedDeletes = Object.fromEntries(Object.entries(state.deleted).filter(([id]) => !localIds.has(id)))
  const deletions = planDeletions(
    rows.filter((row) => row.schema_version <= ATHLETE_DOCUMENT_SCHEMA_VERSION),
    [...localIds], committedDeletes,
  )
  const pendingDeleted = { ...committedDeletes }
  const unsupported = new Set(rows.filter((row) => row.schema_version > ATHLETE_DOCUMENT_SCHEMA_VERSION).map((row) => row.athlete_id))
  for (const id of deletions.clearPending) if (!unsupported.has(id)) delete pendingDeleted[id]
  for (const t of deletions.pushTombstones) {
    const { data: removed, error } = await supabase
      .from('athlete_documents')
      .update({ deleted_at: t.at, device_id: device })
      .eq('owner_id', uid)
      .eq('athlete_id', t.id)
      .lte('schema_version', ATHLETE_DOCUMENT_SCHEMA_VERSION)
      .is('deleted_at', null)
      .select('athlete_id')
      .maybeSingle()
    if (error) return fail('unknown')
    if (removed) {
      delete pendingDeleted[t.id]
      pushed += 1
    }
  }
  if (!stillOwned()) return fail('other_account')
  if (deletions.dropLocally.length > 0) {
    if (onRemoteDelete(deletions.dropLocally) === false) return fail('unknown')
    store = { ...store, athletes: store.athletes.filter((a) => !deletions.dropLocally.includes(a.id)) }
  }
  for (const id of deletions.skipPull) delete seen[id]

  const remote = new Map(rows.filter((r) => !deletions.skipPull.has(r.athlete_id)).map((r) => [r.athlete_id, r]))
  const local = new Set(store.athletes.filter((athlete) => !isBlankPlaceholder(athlete)).map((athlete) => athlete.id))

  const incoming: StoredAthlete[] = []
  for (const [id, row] of remote) {
    if (local.has(id)) continue
    /*
     * Ein Bestand aus einer NEUEREN App-Fassung wird nicht angefasst. Ihn
     * herunterzurechnen hiesse, Felder wegzuwerfen, die diese Fassung nicht
     * kennt — und das wäre ein Datenverlust auf dem Server, den niemand
     * bemerkt.
     */
    if (row.schema_version > ATHLETE_DOCUMENT_SCHEMA_VERSION) continue
    // Geprüft, nicht geglaubt: fehlende Felder bekommen ihre Vorgaben.
    const athlete = parseAthlete(row.document)
    if (!athlete || athlete.id !== id) {
      conflicts.push(id)
      continue
    }
    const compatible = parseAthlete(withoutLocalTraining(stripHealth(athlete)))
    if (!compatible) continue
    incoming.push(compatible)
    seen[id] = row.updated_at
    pulled += 1
  }
  if (incoming.length > 0 && onPull(incoming) === false) return fail('unknown')
  // Der Bestand, den die Zeitreihen gleich treffen: lokal plus eben Geholtes.
  const athletesNow: StoredAthlete[] = [...store.athletes, ...incoming].filter((a) => !isBlankPlaceholder(a))

  // --- 2. Zeitreihen holen ----------------------------------------------------
  //
  // Alles seit dem letzten Mal — über alle Athleten in einer Abfrage. Ohne
  // Stand (erster Abgleich, neues Gerät) kommt alles; das ist beabsichtigt.
  const pulledThrough = Date.parse(state.seriesSyncedAt ?? '')
  // Überlappung für ungefähr zeitgleiche Transaktionen. Der Zeiger folgt nur
  // gelesenen Seiten und überspringt keine zwischen Abruf und Schreiben hinzugekommene Zeile.
  // Ein neues Dokument kann nach der letzten Dokumentabfrage entstanden sein,
  // seine Zeitreihen aber bereits vor dem bisherigen Zeiger. Es holt die volle Historie.
  const needsBootstrap = athletesNow.some((athlete) => {
    const row = remote.get(athlete.id)
    return row && !unsupported.has(athlete.id) && !state.seen[athlete.id] && parseAthlete(row.document)?.id === athlete.id
  })
  const since = !needsBootstrap && Number.isFinite(pulledThrough) ? new Date(pulledThrough - SERIES_REPLAY_MS).toISOString() : null
  const { data: remoteSeries, error: seriesError } = await readAthleteSeries(supabase, uid, since)
  if (seriesError || !remoteSeries) return { ok: false, pushed, pulled, seriesPushed, seriesPulled, conflicts, reason: 'unknown' }
  if (!stillOwned()) return fail('other_account')

  const pendingDuringRead = readSyncState().seriesDeleted
  const plannedSeriesDeletes = state.seriesDeleted
  const knownAthletes = new Set(athletesNow.map((athlete) => athlete.id))
  const usableSeries = remoteSeries.filter((row) => knownAthletes.has(row.athlete_id)
    && !unsupported.has(row.athlete_id) && !deletions.skipPull.has(row.athlete_id))
  const newestServerTime = usableSeries.at(-1)?.updated_at ?? state.seriesSyncedAt

  // Zeilen, die NICHT von diesem Gerät stammen, in den Bestand einarbeiten.
  // Eigene Zeilen kämen unverändert zurück — nur Arbeit, keine Information.
  const foreign = usableSeries.filter((r) => (r.device_id !== device || r.deleted_at)
    && !pendingDuringRead[seriesEntryKey(r)] && !plannedSeriesDeletes[seriesEntryKey(r)])
  if (foreign.length > 0) seriesPulled = onSeries(foreign)
  if (seriesPulled < 0) return fail('unknown')

  // --- 3. Dokumente schreiben -------------------------------------------------
  const legacyDocumentWrites: (() => Promise<boolean>)[] = []
  for (const athlete of athletesNow) {
    const row = remote.get(athlete.id)
    const expected = seen[athlete.id] ?? null

    if (row && (row.schema_version > ATHLETE_DOCUMENT_SCHEMA_VERSION || row.updated_at !== expected)) {
      // Ein reiner Zeitreihenlauf bleibt unabhängig von einem geänderten Dokument.
      if (row.schema_version <= ATHLETE_DOCUMENT_SCHEMA_VERSION && sameJson(row.document, stripSeries(shape(athlete)))) {
        seen[athlete.id] = row.updated_at
        continue
      }
      // Fremder Stand: nicht schreiben, sondern melden.
      conflicts.push(athlete.id)
      continue
    }

    // Übergang: trug das Serverdokument noch Zeitreihen, gehen sie jetzt
    // als Zeilen hoch — der Bestand lokal hat sie ja (siehe planSeriesPush
    // unten, das ohne Stand alles schreibt).
    const payload = {
      owner_id: uid,
      athlete_id: athlete.id,
      schema_version: ATHLETE_DOCUMENT_SCHEMA_VERSION,
      document: stripSeries(shape(athlete)),
      device_id: device,
    }

    if (!row) {
      if (isBlankLegacyPlaceholder(athlete)) continue
      const { data, error } = await supabase.from('athlete_documents').insert(payload).select('updated_at').maybeSingle()
      // Ein Doppelschlüssel heisst: ein anderes Gerät war schneller.
      if (error) {
        conflicts.push(athlete.id)
        continue
      }
      if (data?.updated_at) seen[athlete.id] = data.updated_at
      pushed += 1
      continue
    }

    // Unverändertes Dokument nicht neu schreiben: ein Schreibvorgang ohne
    // Änderung wäre nur ein neuer Zeitstempel, der auf dem zweiten Gerät als
    // Konflikt erscheint.
    if (!carriesSeries(row.document) && sameJson(row.document, payload.document)) continue

    /*
     * Vergleich-und-Setze: die Bedingung `updated_at = expected` steht IN der
     * Abfrage. Eine Prüfung davor und ein Schreiben danach wären zwei
     * Vorgänge, und dazwischen passt genau der fremde Schreibvorgang, den es
     * zu verhindern gilt.
     */
    const updateDocument = async () => {
      const { data, error } = await supabase.from('athlete_documents').update(payload)
        .eq('owner_id', uid).eq('athlete_id', athlete.id)
        .eq('updated_at', expected as string).lte('schema_version', ATHLETE_DOCUMENT_SCHEMA_VERSION)
        .is('deleted_at', null).select('updated_at').maybeSingle()

      if (error) return false
      if (data) {
        seen[athlete.id] = data.updated_at
        pushed += 1
      } else conflicts.push(athlete.id)
      return true
    }

    // Die einzig gespeicherte alte Historie bleibt bis zum bestätigten Schreiben der Serien erhalten.
    if (carriesSeries(row.document)) legacyDocumentWrites.push(updateDocument)
    else if (!await updateDocument()) return { ok: false, pushed, pulled, seriesPushed, seriesPulled, conflicts, reason: 'unknown' }
  }

  // --- 4. Zeitreihen schreiben ------------------------------------------------
  //
  // Nur Geänderte, in Paketen; Grabsteine aus lokalen Löschabsichten. Auch
  // für Athleten mit Dokumentkonflikt: eine Tagebuchzeile hat keinen
  // Streitfall, und sie zurückzuhalten hiesse, sie zu verlieren, wenn der
  // Konflikt zugunsten des Servers aufgelöst wird.
  const handledSeriesDeletes = new Set<string>()
  let seriesOk = true
  for (const athlete of athletesNow) {
    if (unsupported.has(athlete.id) || deletions.skipPull.has(athlete.id) || !seen[athlete.id]) continue
    const pending = Object.values(plannedSeriesDeletes).filter((entry) => entry.athlete_id === athlete.id)
    const source = rewriteSeries ? mergeSeries(athlete, foreign).athlete : athlete
    const writesLegacy = carriesSeries(remote.get(athlete.id)?.document)
    const upserts = planSeriesPush(shape(source), rewriteSeries || writesLegacy ? null : state.seriesPushStartedAt, device)
      .filter((entry) => !plannedSeriesDeletes[seriesEntryKey(entry)])
    const liveLocal = new Set(seriesRows(athlete).map(seriesEntryKey))
    const result = await writeSeriesChanges(supabase, uid, athlete.id, device, upserts,
      pending.filter((entry) => !liveLocal.has(seriesEntryKey(entry))), rewriteSeries)
    seriesPushed += result.written
    if (!result.ok) {
      seriesOk = false
      break
    }
    for (const entry of pending) handledSeriesDeletes.add(seriesEntryKey(entry))
  }
  if (seriesOk) {
    for (const updateDocument of legacyDocumentWrites) {
      if (!await updateDocument()) {
        seriesOk = false
        break
      }
    }
  }

  // Löschungen, die während eines laufenden Abgleichs vorgemerkt wurden, gehören in den nächsten Lauf.
  if (!stillOwned()) return fail('other_account')
  const latest = readSyncState()
  for (const [id, at] of Object.entries(latest.deleted)) if (state.deleted[id] !== at) pendingDeleted[id] = at
  const seriesDeleted = { ...latest.seriesDeleted }
  for (const [key, entry] of Object.entries(seriesDeleted)) {
    if ((handledSeriesDeletes.has(key) || deletions.skipPull.has(entry.athlete_id)) && plannedSeriesDeletes[key]?.at === entry.at) delete seriesDeleted[key]
  }
  if (!writeSyncState({
    seen, lastSyncedAt: seriesOk ? new Date().toISOString() : state.lastSyncedAt,
    seriesSyncedAt: seriesOk ? newestServerTime : state.seriesSyncedAt,
    seriesPushStartedAt: seriesOk ? seriesPushStartedAt : state.seriesPushStartedAt,
    conflicts, pool: uid, deleted: pendingDeleted, seriesDeleted,
  })) return fail('unknown')
  if (seriesOk) writeSensitiveMode(sensitiveMode)
  return { ok: seriesOk && conflicts.length === 0, pushed, pulled, seriesPushed, seriesPulled, conflicts, reason: seriesOk ? null : 'unknown', poolSwitched }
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
  const supabase = await getSupabase()
  if (!supabase) return false
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user?.id) return false
  if (readSyncOwner() !== auth.user.id) return false
  const uid = readSyncState().pool ?? auth.user.id

  const { data } = await supabase
    .from('athlete_documents')
    .select('updated_at')
    .eq('owner_id', uid)
    .eq('athlete_id', athleteId)
    .lte('schema_version', ATHLETE_DOCUMENT_SCHEMA_VERSION)
    .is('deleted_at', null)
    .maybeSingle()
  if (!data?.updated_at) return false

  const state = readSyncState()
  return writeSyncState({
    ...state,
    seen: { ...state.seen, [athleteId]: data.updated_at },
    conflicts: state.conflicts.filter((c) => c !== athleteId),
  })
}
