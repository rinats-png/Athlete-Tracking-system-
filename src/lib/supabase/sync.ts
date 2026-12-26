import { getSupabase } from './client'
import { keepSetAside } from '@/domain/keepSetAside'
import { dropQuarantine, heldFor, parkQuarantine } from '@/lib/store/quarantine'
import { markTeamStore, teamOfStore } from '@/lib/store/teamOrigin'
import { isUntouched, markOwner, readOwner, verdictFor } from '@/lib/store/storeOwner'
import { CURRENT_SCHEMA_VERSION, parseAthlete } from '@/lib/store/schema'
import { isWriteLocked, type StoredAthlete, type StoredData } from '@/lib/store/localStore'
import { carriesSeries, mergeSeries, planSeriesPush, seriesRows, stripSeries, type SeriesRow } from './series'
import { clearCarryChoice, readCarryChoice } from '@/lib/coachStatus'
import { clearKnown, FIRST_ID, isSeriesMark, openDeletions, readKnown, settleDeletions, writeKnown } from '@/lib/store/deletions'
import { erasePerson } from './healthErase'
import { noteReplaced, samePerson } from './healthPerson'
import { checkStore } from './storeClaim'
import { pushedThrough, markAthleteDeleted, readSyncState, clearSyncState, writeSyncState, writeSyncOwner, EMPTY, type SyncState } from './syncState'
import { deviceId } from './device'
import { adoptAthletes, carriesHealth, isReplaceable } from '@/lib/store/adopt'
import { holdsNoRecords, isBlankPlaceholder } from '@/lib/store/placeholder'
import { dropReplaced, isKept, keepReplaced } from '@/lib/store/replacedCopy'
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
 *      ist ein Löschvermerk ohne Inhalt, den das andere Gerät beim nächsten
 *      Holen sieht. Er entsteht nur aus einer ausdrücklichen Löschung
 *      (store/deletions.ts), nie daraus, dass hier etwas fehlt.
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
 * NUR MIT BELEGTER ZUGEHÖRIGKEIT. Der Bestand bleibt beim Abmelden liegen;
 * meldet sich danach jemand anderes an, geht nichts davon in dessen Konto
 * (domain/storeOwner.ts). Geprüft wird vor dem ersten Zugriff auf eine Tabelle.
 *
 * ÜBERGANG: Dokumente von vor der Trennung tragen die Zeitreihen noch im
 * Dokument. Beim ersten Holen werden sie als Einträge übernommen; beim
 * nächsten Schreiben geht das Dokument ohne sie hoch und die Zeilen einzeln.
 * Kein Eintrag geht dabei verloren — der Prüffall dazu steht in
 * tests/sync-series.spec.ts.
 */

// Der Abgleichsstand liegt in einer eigenen kleinen Datei: der Bestand
// braucht ihn schon im Startpaket, der Abgleich selbst wird erst nachgeladen.
export { clearSyncState, readSyncState, markAthleteDeleted, type SyncState }

export interface SyncReport {
  ok: boolean
  pushed: number
  pulled: number
  /** Zeitreihen-Zeilen: geschrieben und geholt. */
  seriesPushed: number
  seriesPulled: number
  /** Athleten, bei denen der Serverstand des Dokuments fremd ist. */
  conflicts: string[]
  /** Auf dem Server gelöscht: Personen und Einträge. */
  erased: number
  /** Personen, die hier liegen und auf dem Server inzwischen gelöscht sind. */
  gone: string[]
  /** Vom Server abgewiesen. Sein Stand bleibt, die Änderung hier auch. */
  refused: string[]
  /** `foreign`: Der Bestand gehört zu einem anderen Konto. Dann wird nichts geschrieben und nichts geholt. */
  reason: null | 'offline' | 'not_signed_in' | 'newer_version' | 'unknown' | 'unknown_store' | 'foreign' | 'team' | 'unsaved'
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

const fail = (reason: SyncReport['reason']): SyncReport => ({ ok: false, pushed: 0, pulled: 0, seriesPushed: 0, seriesPulled: 0, conflicts: [], erased: 0, gone: [], refused: [], reason })

/**
 * Einmal abgleichen.
 *
 * Reihenfolge mit Absicht: erst HOLEN, dann SCHREIBEN. Wer auf einem zweiten
 * Gerät etwas eingetragen hat, soll es sehen, bevor sein eigener Stand
 * hochgeht — sonst entstünde bei jedem zweiten Abgleich ein Konflikt, den
 * niemand verursacht hat.
 */
export async function syncOnce(
  initialStore: StoredData,
  /** Gibt die Kennungen zurück, die nicht übernommen wurden, weil dort inzwischen etwas steht. */
  onPull: (athletes: StoredAthlete[], adopt: typeof adoptAthletes) => string[] | void,
  onSeries: (rows: SeriesRow[]) => number = () => 0,
  onPoolSwitch: () => StoredData = () => initialStore,
  /** Für diesen namenlosen Athleten hat der Mensch den Serverstand gewählt. */
  take?: string,
  /** Athleten, die ein anderes Gerät gelöscht hat: lokal entfernen. */
  onRemoteDelete: (athleteIds: string[]) => void = () => {},
): Promise<SyncReport> {
  // Was später entsteht, kennt dieser Lauf nicht: Es geht beim nächsten hinauf.
  const begun = new Date().toISOString()
  // Liegt auf dem Gerät ein Bestand aus einer neueren Fassung, ist der
  // Bestand dieser Sitzung ein leerer Platzhalter: ihn hochzuladen hiesse,
  // einen Leerathleten auf den Server zu schreiben.
  if (isWriteLocked()) return fail('newer_version')
  const supabase = await getSupabase()
  if (!supabase) return fail('offline')

  const { data: auth } = await supabase.auth.getUser()
  const me = auth.user?.id
  if (!me) return fail('not_signed_in')

  // In welchem Bestand arbeite ich? Ohne Antwort (alte Datenbank, Fehler):
  // im eigenen — das ist der Stand vor den Teams und nie ein fremder.
  const { data: poolData, error: poolError } = await supabase.rpc('my_pool_owner')
  const uid: string = !poolError && typeof poolData === 'string' ? poolData : me

  let state = readSyncState()
  let store = initialStore
  let poolSwitched = false
  const verdict = verdictFor(me, uid, state.pool, isUntouched(store))
  if (verdict !== 'own') return fail(verdict === 'unknown' ? 'unknown_store' : verdict)
  // Kopien fremder Konten und verlassener Teams bleiben nicht liegen.
  dropReplaced((c) => c.owner === me && (c.pool === me || c.pool === uid))

  // Dürfen gesundheitsnahe Angaben in diesem Lauf mit? Nur mit Einwilligung
  // auf dem Server. Wechselt die Antwort gegenüber dem letzten Lauf, gehen
  // alle Zeitreihen neu hoch: nach einem Widerruf ohne die Angaben, nach
  // einer Einwilligung mit ihnen.
  const withSensitive = await resolveSensitiveConsent(supabase, me, auth.user?.email ?? null)
  const sensitiveMode = withSensitive ? 'with' : 'without'
  const rewriteSeries = readSensitiveMode() !== sensitiveMode
  const shape = (athlete: StoredAthlete): StoredAthlete => (withSensitive ? athlete : athleteWithoutSensitive(athlete))

  const previous = state.pool ?? me
  if (previous !== uid) {
    // Aus einem fremden Bestand heraus (previous ≠ ich): nie mitnehmen.
    // In einen fremden hinein: nur, wenn beim Beitritt so gewählt.
    const carry = previous === me && readCarryChoice() === 'carry'
    // Nie abgeglichen: Der hiesige Bestand liegt noch nirgends sonst. Der Wechsel ins Team würde ihn ersetzen.
    if (!carry && previous === me && state.pool == null && store.athletes.some((a) => !isBlankPlaceholder(a) || carriesHealth(a))) return fail('unsaved')
    if (!carry) store = onPoolSwitch()
    clearCarryChoice()
    state = { ...EMPTY }
    poolSwitched = true
    // Ersetzt durch den eigenen: kein Team-Bestand mehr auf diesem Gerät.
    if (!carry && uid === me) markTeamStore(null)
    // Beiseitegelegtes aus dem Team geht mit; Eigenes wartet, bis man zurück ist.
    if (previous !== me || teamOfStore() === uid) dropQuarantine()
    if (!carry) parkQuarantine(uid !== me)
  }
  // Ab hier belegt. Der Vermerk übersteht das Abmelden, der Stand nicht.
  // Der zweite Schlüssel ist der, den die Fassung davor liest: Auch nach einem Rückschritt bleibt der Bestand geschützt.
  writeSyncOwner(me)
  if ((previous === me || uid === me) && (poolSwitched || isUntouched(store) || (readOwner()?.id ?? me) === me)) markOwner(me, true)
  if (uid === me && isUntouched(store)) markTeamStore(null)
  // Vor dem ersten Holen: auch ein abgebrochener Abgleich bringt Team-Daten.
  if (uid !== me) markTeamStore(uid)
  // Gleich festhalten, wessen Bestand hier jetzt liegt: Bricht der Lauf ab, geht der nächste von hier weiter.
  if (poolSwitched) writeSyncState(state = { ...EMPTY, pool: uid })
  const seen = { ...state.seen }
  const conflicts: string[] = []
  const refused: string[] = []
  const device = deviceId()
  let pushed = 0
  let pulled = 0
  let seriesPushed = 0
  let seriesPulled = 0
  let erased = 0
  const gone: string[] = []

  // --- 1. Dokumente holen -----------------------------------------------------
  const { data: rows, error: readError } = await supabase
    .from('athlete_documents')
    .select('athlete_id, schema_version, document, updated_at, device_id, deleted_at')
    .eq('owner_id', uid)
  if (readError) return fail('unknown')

  // --- 1a. Löschungen: Grabsteine anderer Geräte übernehmen ---------------------
  //
  // Eigene schreibt der Abschnitt darunter aus den Löschvermerken. Aus
  // `state.deleted` kommen nur noch Vormerkungen der Fassung davor.
  const deletions = planDeletions((rows ?? []) as RemoteDocHead[], store.athletes.map((a) => a.id), state.deleted)
  const pendingDeleted = { ...state.deleted }
  for (const id of deletions.clearPending) delete pendingDeleted[id]
  for (const t of deletions.pushTombstones) {
    const { error } = await supabase
      .from('athlete_documents')
      .update({ deleted_at: t.at, device_id: device })
      .eq('owner_id', uid)
      .eq('athlete_id', t.id)
    if (error) return fail('unknown')
    delete pendingDeleted[t.id]
    pushed += 1
  }
  // Der Grabstein gilt der Person, die dieses Gerät als diese vom Server kennt.
  // Seither neu angelegt, oder ausdrücklich behalten: Sie geht wieder hinauf.
  // Weder noch, etwa nach einem Abmelden: Der Mensch entscheidet.
  const known = readKnown(uid)
  const revived = new Set<string>()
  const drop: string[] = []
  for (const id of deletions.dropLocally) {
    const mine = store.athletes.find((a) => a.id === id)
    const at = (rows ?? []).find((r) => r.athlete_id === id)?.deleted_at ?? ''
    if (!mine) continue
    if (state.kept.includes(id) || mine.createdAt > at) revived.add(id)
    else if (!state.gone.includes(id) && (state.seen[id] || known[id] === mine.createdAt)) drop.push(id)
    else if (!isBlankPlaceholder(mine) || carriesHealth(mine)) gone.push(id)
  }
  if (drop.length > 0) {
    onRemoteDelete(drop)
    store = { ...store, athletes: store.athletes.filter((a) => !drop.includes(a.id)) }
  }
  for (const id of deletions.skipPull) delete seen[id]

  const remote = new Map<string, RemoteRow>(
    (rows ?? []).filter((r) => !deletions.skipPull.has(r.athlete_id)).map((r) => [r.athlete_id, r as RemoteRow]),
  )
  const local = new Map(store.athletes.map((a) => [a.id, a]))

  // --- Gelöschtes zuerst: Sonst käme es mit dem Holen gleich wieder herein. ---
  const marks = openDeletions(uid, store)
  for (const m of marks.filter((x) => x.k === 'person')) {
    const row = remote.get(m.a)
    const createdAt = (row?.document as { createdAt?: unknown } | null | undefined)?.createdAt
    // Nur dieselbe Person, und nur der Inhaber des Bestands. Alles andere bleibt auf dem Server.
    if (uid === me && (row ? createdAt === m.c : m.a !== FIRST_ID)) {
      // Das Dokument zuletzt: Bricht es vorher ab, ist die Person beim nächsten Mal noch erkennbar.
      // Die Gesundheitszeilen nur, wenn sie derselben Person gehören: Ihr Profil kann hier ersetzt worden sein.
      const owner = await samePerson(supabase, uid, null, m.a, m.c)
      if (owner === null || (owner === 'same' && !(await erasePerson(supabase, uid, m.a)))) return fail('unknown')
      // Grabstein statt leerer Stelle: Fehlte die Zeile ganz, lüde ein zweites Gerät die Person als neu wieder hoch.
      const at = new Date().toISOString()
      const { error: seriesGone } = await supabase.from('athlete_series').update({ payload: {}, day: '1970-01-01', deleted_at: at, device_id: device }).eq('owner_id', uid).eq('athlete_id', m.a)
      if (seriesGone) return fail('unknown')
      if (row) {
        const { error } = await supabase.from('athlete_documents').update({ document: {}, deleted_at: at, device_id: device }).eq('owner_id', uid).eq('athlete_id', m.a)
        if (error) return fail('unknown')
      }
      remote.delete(m.a)
      delete seen[m.a]
      if (row) erased += 1
    }
    settleDeletions([m])
  }
  for (const m of marks.filter(isSeriesMark)) {
    const kind = m.k.slice(0, m.k.indexOf(':'))
    // Übrig bleibt der Vermerk, dass es diesen Eintrag nicht mehr gibt: ohne Inhalt und ohne Tag.
    const { data, error } = await supabase
      .from('athlete_series')
      .update({ payload: {}, day: '1970-01-01', deleted_at: new Date().toISOString(), device_id: device })
      .eq('owner_id', uid)
      .eq('athlete_id', m.a)
      .eq('kind', kind)
      .eq('entry_id', m.k.slice(kind.length + 1))
      .select('entry_id')
    if (error) return { ...fail('unknown'), erased }
    settleDeletions([m])
    // Nur, was der Server bestätigt: Nie Hochgeladenes zählt nicht.
    erased += data?.length ?? 0
  }

  // Während dieses Laufs gelöscht: `store` ist älter und trägt es noch. Es geht nicht wieder hinauf.
  const erasedHere = new Set(marks.map((m) => `${m.a}/${m.c}/${m.k}`))

  const incoming: StoredAthlete[] = []
  // Ersetzt einen Platzhalter: Seine Zeitreihen müssen ganz kommen, auch wenn
  // der Abgleichstand schon weiter ist.
  const again = new Set<string>()
  // Hier steht jemand anderes unter derselben Kennung: Zeitreihen nicht mischen.
  const apart = new Set<string>()
  // Eben als dieselbe Person bestätigt: Beide Seiten kommen einmal ganz zusammen.
  const joined = new Set<string>()
  for (const [id, row] of remote) {
    // Der leere Platzhalter heisst wie der erste Athlet jedes Kontos. Er ist
    // kein Stand, den es zu schützen gälte. In ein Team geht er nur ohne
    // eigene Gesundheitsangaben: Die gehören dort zu niemandem.
    const mine = local.get(id)
    // Die Wahl «vom Server holen» ersetzt nur, was leer ist oder vorher gesichert wurde.
    const kept = mine != null && take === id && isKept(mine)
    if (mine && !isBlankPlaceholder(mine) && !(take === id && holdsNoRecords(mine)) && !kept) {
      // Die erste Person heisst überall gleich. Solange der Mensch nicht gesagt hat, dass es dieselbe ist, mischt sich nichts.
      const other = id === FIRST_ID && mine.createdAt !== (row.document as { createdAt?: unknown } | null)?.createdAt
      // Ein neues Gerät nach dem Einstieg ersetzt kein volles Dokument, auch nicht auf «hochladen»: Die Frage bleibt offen.
      const doc = row.document as Partial<StoredAthlete>
      if (other && known[id] !== mine.createdAt && holdsNoRecords(mine) && !holdsNoRecords(doc)) delete seen[id]
      if (other) (seen[id] === row.updated_at ? joined : apart).add(id)
      continue
    }
    // Schon geholt und mit demselben Anlagezeitpunkt: derselbe Athlet, hier geleert.
    // Ihn zu holen brächte den zuletzt gelöschten Eintrag zurück.
    if (mine && take !== id && seen[id] && mine.createdAt === (row.document as { createdAt?: unknown } | null)?.createdAt) continue
    if (mine && uid !== me && carriesHealth(mine) && !kept) {
      apart.add(id)
      continue
    }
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
    // Selbst Eingetragenes wird nie still ersetzt.
    if (mine && take !== id && !isReplaceable(mine, athlete)) {
      conflicts.push(id)
      apart.add(id)
      continue
    }
    if (mine) again.add(id)
    incoming.push(athlete)
    seen[id] = row.updated_at
    pulled += 1
  }
  // Nicht Übernommenes gilt als ungesehen und wird unten zur Rückfrage.
  const declined = new Set(incoming.length > 0 ? (onPull(incoming, (current, rows) => adoptAthletes(current, rows, take)) ?? []) : [])
  // Abgelehntes wurde nicht übernommen: Hier gilt weiter der alte Stand, und die Frage bleibt offen.
  for (const id of declined) {
    delete seen[id]
    apart.add(id)
    again.delete(id)
    if (store.athletes.some((a) => a.id === id)) conflicts.push(id)
    pulled -= 1
  }
  // Schon hier festhalten, solange noch keine Zeitreihen geholt sind: Bricht der Lauf jetzt ab, ist das Geholte beim nächsten Mal kein fremder Stand.
  if (incoming.length > 0 && state.seriesSyncedAt == null) writeSyncState({ ...state, seen, pool: uid })
  // Schon einmal hochgeladen und jetzt nicht mehr da: auf einem anderen Gerät gelöscht. Der Mensch entscheidet.
  for (const id of revived) {
    const row = (rows ?? []).find((r) => r.athlete_id === id) as RemoteRow
    remote.set(id, row)
    seen[id] = row.updated_at
  }
  for (const a of store.athletes) if (!remote.has(a.id) && !gone.includes(a.id) && (state.seen[a.id] || known[a.id] === a.createdAt)) gone.push(a.id)
  // Der Bestand, den die Zeitreihen gleich treffen: lokal plus eben Geholtes.
  // Ein leerer Athlet geht nur hinauf, wenn er dort noch trägt, was hier gelöscht wurde.
  const emptiedHere = (a: StoredAthlete) => seen[a.id] != null && a.createdAt === (remote.get(a.id)?.document as { createdAt?: unknown } | null | undefined)?.createdAt
  // Was gerade ersetzt wurde, zählt nur noch in der geholten Fassung: Sonst ginge das Geleerte über den eben gewählten Stand.
  const athletesNow: StoredAthlete[] = [...store.athletes.filter((a) => !again.has(a.id)), ...incoming].filter((a) => !declined.has(a.id) && !gone.includes(a.id) && !erasedHere.has(`${a.id}/${a.createdAt}/person`) && (!isBlankPlaceholder(a) || emptiedHere(a)))

  // --- 2. Zeitreihen holen ----------------------------------------------------
  //
  // Alles seit dem letzten Mal — über alle Athleten in einer Abfrage. Ohne
  // Stand (erster Abgleich, neues Gerät) kommt alles; das ist beabsichtigt.
  const whole = new Set([...again, ...joined])
  let seriesQuery = supabase
    .from('athlete_series')
    .select('athlete_id, kind, entry_id, day, payload, device_id, updated_at, deleted_at')
    .eq('owner_id', uid)
  if (state.seriesSyncedAt && whole.size === 0) seriesQuery = seriesQuery.gt('updated_at', state.seriesSyncedAt)
  const { data: seriesRowsRemote, error: seriesError } = await seriesQuery
  if (seriesError) return { ok: false, pushed, pulled, seriesPushed, seriesPulled, conflicts, erased, gone, refused, reason: 'unknown' }
  const remoteSeries = ((seriesRowsRemote ?? []) as SeriesRow[]).filter((r) => !apart.has(r.athlete_id) && !revived.has(r.athlete_id) && !gone.includes(r.athlete_id) && (whole.has(r.athlete_id) || (r.updated_at ?? '') > (state.seriesSyncedAt ?? '')))

  let newestServerTime = state.seriesSyncedAt
  for (const r of remoteSeries) if (r.updated_at && (!newestServerTime || r.updated_at > newestServerTime)) newestServerTime = r.updated_at

  // Zeilen, die NICHT von diesem Gerät stammen, in den Bestand einarbeiten.
  // Eigene Zeilen kämen unverändert zurück — nur Arbeit, keine Information.
  const foreign = remoteSeries.filter((r) => r.device_id !== device || whole.has(r.athlete_id))
  if (foreign.length > 0) seriesPulled = onSeries(foreign)

  // --- 3. Dokumente schreiben -------------------------------------------------
  for (const athlete of athletesNow) {
    const row = remote.get(athlete.id)
    const expected = seen[athlete.id] ?? null

    if (row && row.updated_at !== expected) {
      // Fremder Stand: nicht schreiben, sondern melden.
      conflicts.push(athlete.id)
      continue
    }

    // Übergang: trug das Serverdokument noch Zeitreihen, gehen sie jetzt
    // als Zeilen hoch — der Bestand lokal hat sie ja (siehe planSeriesPush
    // unten, das ohne Stand alles schreibt).
    // Hier beiseitegelegt, auf dem Server noch heil: Diese Stellen behält er. Was
    // ohne Einwilligung nicht mitdarf, fällt danach auch aus ihnen heraus.
    const kept = row && row.schema_version === CURRENT_SCHEMA_VERSION ? keepSetAside(athlete, row.document, heldFor(athlete.id), (d) => parseAthlete(d) != null) : athlete
    const payload = {
      owner_id: uid,
      athlete_id: athlete.id,
      schema_version: CURRENT_SCHEMA_VERSION,
      document: stripSeries(shape(kept)),
      device_id: device,
      ...(revived.has(athlete.id) ? { deleted_at: null } : {}),
    }

    if (!row) {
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
    if (!carriesSeries(row.document) && JSON.stringify(row.document) === JSON.stringify(payload.document)) continue

    /*
     * Vergleich-und-Setze: die Bedingung `updated_at = expected` steht IN der
     * Abfrage. Eine Prüfung davor und ein Schreiben danach wären zwei
     * Vorgänge, und dazwischen passt genau der fremde Schreibvorgang, den es
     * zu verhindern gilt.
     */
    const { data, error, status } = await supabase
      .from('athlete_documents')
      .update(payload)
      .eq('owner_id', uid)
      .eq('athlete_id', athlete.id)
      .eq('updated_at', expected as string)
      .select('updated_at')
      .maybeSingle()

    // Eine abgewiesene Person hält die übrigen nicht auf.
    if (error && status === 403) {
      refused.push(athlete.id)
      continue
    }
    if (error) return { ok: false, pushed, pulled, seriesPushed, seriesPulled, conflicts, erased, gone, refused, reason: 'unknown' }
    if (!data) {
      conflicts.push(athlete.id)
      continue
    }
    seen[athlete.id] = data.updated_at
    pushed += 1
  }

  // --- 4. Zeitreihen schreiben ------------------------------------------------
  //
  // Nur Geänderte, in Paketen; Gelöschtes ist oben schon erledigt. Auch
  // für Athleten mit Dokumentkonflikt: eine Tagebuchzeile hat keinen
  // Streitfall, und sie zurückzuhalten hiesse, sie zu verlieren, wenn der
  // Konflikt zugunsten des Servers aufgelöst wird. Ausser unter der Kennung
  // steht vielleicht jemand anderes: Dann wartet sie auf die Antwort.
  //
  // Verglichen wird die Zeit dieses Geräts, nicht nur die des Servers: Die ist
  // am Ende eines Laufs jünger als alles, was währenddessen erfasst wurde.
  const pushedUntil = state.seriesSyncedAt != null && state.seriesPushedAt != null && state.seriesPushedAt < state.seriesSyncedAt ? state.seriesPushedAt : state.seriesSyncedAt
  const changedAt: unknown[] = []
  for (const athlete of athletesNow.filter((a) => !apart.has(a.id))) {
    // Der Bestand nach dem Einarbeiten der fremden Zeilen — sonst würden
    // eben geholte Einträge gleich wieder hochgeschrieben.
    const merged = mergeSeries(athlete, foreign).athlete
    changedAt.push(...seriesRows(merged, device).map((r) => (r.payload as { updatedAt?: unknown }).updatedAt))
    const plan = planSeriesPush(shape(merged), remoteSeries, rewriteSeries || joined.has(athlete.id) || revived.has(athlete.id) ? null : pushedUntil, device)
    const upserts = plan.upserts.filter((r) => !erasedHere.has(`${athlete.id}/${athlete.createdAt}/${r.kind}:${r.entry_id}`))
    for (let i = 0; i < upserts.length; i += 200) {
      const batch = upserts.slice(i, i + 200).map((r) => ({ owner_id: uid, ...r, deleted_at: null }))
      const { error } = await supabase.from('athlete_series').upsert(batch, { onConflict: 'owner_id,athlete_id,kind,entry_id' })
      if (error) return { ok: false, pushed, pulled, seriesPushed, seriesPulled, conflicts, erased, gone, refused, reason: 'unknown' }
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
  // Nach Abgelehntem steht der Stand still, sonst kämen dessen Zeitreihen nie mehr.
  const seriesSyncedAt = declined.size > 0 ? state.seriesSyncedAt : (newest?.updated_at ?? newestServerTime ?? state.seriesSyncedAt)

  writeSyncState({ seen, lastSyncedAt: new Date().toISOString(), seriesSyncedAt, seriesPushedAt: pushedThrough(begun, changedAt), conflicts, gone, kept: state.kept.filter((id) => refused.includes(id) || conflicts.includes(id)), pool: uid, deleted: pendingDeleted })
  writeSensitiveMode(sensitiveMode)
  writeKnown(uid, Object.fromEntries([...athletesNow.filter((a) => seen[a.id]).map((a) => [a.id, a.createdAt]), ...store.athletes.filter((a) => gone.includes(a.id) && !deletions.dropLocally.includes(a.id)).map((a) => [a.id, a.createdAt])]))
  return { ok: conflicts.length + gone.length === 0, pushed, pulled, seriesPushed, seriesPulled, conflicts, erased, gone, refused,
    reason: null, poolSwitched }
}

/**
 * Einen Konflikt auflösen, indem der lokale Stand gewinnt.
 *
 * Der Serverstand wird dabei überschrieben — deshalb ist das eine
 * ausdrückliche Handlung des Nutzers und nichts, was von selbst passiert.
 * Der Weg in die andere Richtung ist der Export plus «alles löschen» plus
 * Abgleich; er steht im Profil und ist bewusst länger.
 */
export async function resolveWithLocal(athleteId: string): Promise<boolean | 'unsaved'> {
  const supabase = await getSupabase()
  if (!supabase) return false
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user?.id) return false
  const uid = readSyncState().pool ?? auth.user.id

  const { data } = await supabase
    .from('athlete_documents')
    .select('updated_at, document')
    .eq('owner_id', uid)
    .eq('athlete_id', athleteId)
    .maybeSingle()
  if (!data?.updated_at) return false
  // Erst die Kopie dessen, was gleich ersetzt wird. Ohne sie geht nichts hinauf.
  if (!keepReplaced({ owner: auth.user.id, pool: uid, side: 'server', athlete: data.document })) return 'unsaved'
  if (athleteId === FIRST_ID) noteReplaced(uid, (data.document as { createdAt?: unknown } | null)?.createdAt)

  const state = readSyncState()
  writeSyncState({
    ...state,
    seen: { ...state.seen, [athleteId]: data.updated_at },
    conflicts: state.conflicts.filter((c) => c !== athleteId),
  })
  return true
}

/** Vor «vom Server holen»: den Stand dieses Geräts sichern. `false`: nicht ersetzen. */
export function keepBeforeTake(athlete: StoredAthlete): boolean {
  const owner = readOwner()?.id
  return owner != null && keepReplaced({ owner, pool: readSyncState().pool ?? owner, side: 'local', athlete })
}

/**
 * Eine anderswo gelöschte Person soll bleiben: Der nächste Abgleich lädt sie
 * wieder hoch, als wäre sie neu. Nur auf ausdrücklichen Wunsch.
 */
export function keepGone(athleteId: string): void {
  const state = readSyncState()
  const { [athleteId]: _seen, ...seen } = state.seen
  // Seine Einträge sind auf dem Server ebenfalls weg: Beide Abgleiche beginnen von vorn.
  localStorage.removeItem('kydon.health.sync.v1')
  writeSyncState({ ...state, seen, seriesSyncedAt: null, gone: state.gone.filter((id) => id !== athleteId), kept: [...new Set([...state.kept, athleteId])] })
  if (!state.pool) return
  const { [athleteId]: _known, ...known } = readKnown(state.pool)
  writeKnown(state.pool, known)
}

/** Hier ebenfalls gelöscht: Der Abgleich muss nicht mehr danach fragen. */
export function settleGone(athleteId: string): void {
  const state = readSyncState()
  writeSyncState({ ...state, gone: state.gone.filter((id) => id !== athleteId) })
}

/**
 * Den Serverstand dieses Kontos löschen, ohne das Konto aufzugeben. Dieses
 * Gerät behält alles. Nie mit fremdem Bestand auf dem Gerät: Dann läge die
 * eigene Kopie nur auf dem Server. Nie, solange ein Team ihn benutzt.
 */
export async function dropDocumentsOnServer(store: StoredData): Promise<'ok' | 'team' | 'blocked' | 'failed'> {
  const supabase = await getSupabase()
  const status = await checkStore(store)
  if (!supabase || !status) return 'failed'
  if (status.verdict !== 'own') return 'blocked'
  const uid = status.me
  const { data: pool, error: poolError } = await supabase.rpc('my_pool_owner')
  if (poolError) return 'failed'
  if (typeof pool === 'string' && pool !== uid) return 'team'
  const { data: members, error: memberError } = await supabase.from('team_members').select('user_id')
  if (memberError) return 'failed'
  if ((members ?? []).some((m) => m.user_id !== uid)) return 'team'
  for (const table of ['shared_checkins', 'athlete_series', 'athlete_documents']) {
    const { error } = await supabase.from(table).delete().eq('owner_id', uid)
    // Auf diesem Server gibt es keine geteilten Check-ins: Dann liegt dort auch keiner.
    if (error?.code === 'PGRST205' && table === 'shared_checkins') continue
    if (error) return 'failed'
    // Nachgesehen, nicht geglaubt.
    const { data: left, error: leftError } = await supabase.from(table).select('owner_id').eq('owner_id', uid).limit(1)
    if (leftError || (left ?? []).length > 0) return 'failed'
  }
  settleDeletions(openDeletions(uid, store).filter(isSeriesMark))
  clearKnown()
  writeSyncState({ ...EMPTY, pool: uid })
  return 'ok'
}
