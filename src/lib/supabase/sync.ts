import type { SupabaseClient } from '@supabase/supabase-js'
import { askFirst, askingFirst } from './askFirst'
import { syncEnabled } from './syncPreference'
import { deletionStamp, heedServerDeletion } from './serverDeletion'
import { REFUSED, asRun, getSupabase, runStopped, versionRefusals } from './client'
import { CURRENT_SCHEMA_VERSION, emptyAthlete, parseAthlete, parseDayLists } from '@/lib/store/schema'
import { readAthlete } from '@/lib/store/readAthlete'
import { followRenamedAthletes } from '@/lib/pendingReports'
import { isWriteLocked, newId, type StoredAthlete, type StoredData } from '@/lib/store/localStore'
import { SETUP, isBlankPlaceholder, isDemoOnly, isFreshSetup, sameAs } from '@/lib/store/placeholder'
import { birthsIn, birthsOf, isSomeoneElse, joinBirths, namedOther, withUid } from '@/domain/birth'
import { canonicalJson, fingerprint, sameDocument } from '@/domain/fingerprint'
import { adoptRemote, keepHidden, withPrivateDecision } from '@/domain/documentMerge'
import { enterFields, restamp, stampId } from '@/domain/entryStamps'
import { athleteWithoutSensitive, sensitiveRule, type SensitiveRule } from '@/domain/sensitiveData'
import {
  DOC_AREAS,
  LOCAL_AREAS,
  SERIES_AREAS,
  entriesOf,
  idOf,
  listOf,
  remark,
  withList,
  type Entry,
  type ListArea,
  type RecordArea,
  type SeriesArea,
} from '@/domain/syncRecords'
import { GONE, OPEN, canKeepBoth, changedInDocument, conflictKey, copyOf, holdsDisputed, isOpen, isShared, learnedDocument, mergeDocuments, settleShared, sharedAsFarAsKnown, sharedDocument, sharedOf, standing, takeTheirs, type Choice, type Conflict, type Shared } from '@/domain/syncMerge'
import { KIND_OF, markPending, reconcileSeries, type ReadRow, type SeriesBase, type SeriesPush } from '@/domain/syncSeries'
import { askHeld, heldArea, heldIsDone, heldKey, settledBy, keepDay, takeHeldDay, type HeldEntry } from '@/domain/heldEntries'
import { answerDay, dayStamp, hiddenLists, reconcileDays, stampDay, unsentDays, visibleQuestion, withHiddenLists } from '@/domain/syncDays'
import { LISTS, disputed, isSensitiveKey, listsHash, listsOfRow, only, union, type DayLists } from '@/domain/syncDay'
import { onlyHere, unsentKeys, unsentOnly } from '@/domain/unsent'
import { nextActive, withIds } from '@/domain/goneAthletes'
import { dropUnsent, keepUnsent, readUnsent, type UnsentCopy } from '@/lib/store/unsent'
import { carriesSeries, stripSeries } from './series'
import { meansSignedOut } from './authError'
import { clearCarryChoice, readCarryChoice } from '@/lib/coachStatus'
import { markCleared, pushPending, resolveSensitiveConsent, type ConsentState } from './sensitiveConsent'
import { readSensitiveMode, writeSensitiveMode } from '@/lib/sensitiveConsent'
import { announceSyncBase, dropAnnounced } from '@/lib/store/nextSyncBase'
import { emptyBase, readSyncBase, writeSyncBase, type SyncBase } from './syncBase'
import { deviceId } from './device'
import { NOTHING, healthAfter, healthSeen, type HealthSeen } from './healthKnown'
import { clearGonePeople } from './healthPerson'
import { rememberWithdrawals } from './healthMemory'
import { FIRST } from './healthRowId'
import { answerSelf, dropWrongSelf, findSelf, namedInTeam, ownUid, rootSelf } from './healthSelf'
import { lacksUid } from './personUid'
import { storedUser } from './session'
import { claimStore, foreignHere, forgetSharedState, leaveDeletions, printOf, readEpoch, readSyncOwner, readSyncState, renewEpoch, storeIsForeign, writeSyncState, type LegacyState } from './syncState'
import { dropLeftMarks, leaveTeamMarks, leftMarks, takeBackDeletions } from './leftDeletions'

/**
 * Synchronisierung: der Bestand als Zweitschrift auf dem Server.
 *
 * DIE EINE REGEL, DIE ALLES ANDERE BESTIMMT: es wird nie ein Stand
 * überschrieben, den dieses Gerät nicht kennt (§89 — keine Datenverluste).
 *
 * WER WAS ZULETZT GEÄNDERT HAT, SAGT DER SERVER, NICHT EINE GERÄTEUHR. Jeder
 * Schreibvorgang bekommt dort eine Revision (Migration
 * 20261222100000_sync_revisions). Das Gerät liest «alles über Revision N»,
 * vergleicht jeden Datensatz mit dem letzten gemeinsamen Stand (`syncBase.ts`)
 * und schreibt nur gegen die Revision, die es kennt:
 *
 *   - Nur anderswo geändert → übernehmen. Nur hier geändert → schreiben.
 *   - Verschiedene Einträge auf beiden Seiten → beide bleiben.
 *   - Derselbe Datensatz verschieden geändert → KONFLIKT. Hier bleibt die
 *     hiesige Fassung, dort die dortige, bis ein Mensch entscheidet; alles
 *     andere gleicht weiter ab (`domain/syncMerge.ts`).
 *
 * DER ABLAUF EINES LAUFS: lesen → in einem Zug ohne Unterbrechung vergleichen
 * und auf dem Gerät speichern → den gemeinsamen Stand speichern → schreiben.
 * Bricht er irgendwo ab, wiederholt der nächste Lauf den Rest; Wiederholtes
 * ändert nichts. War jemand schneller, beginnt er von vorn.
 *
 * WAS ÜBERTRAGEN WIRD: der geprüfte Bestand je Athlet, so wie er lokal liegt.
 * Also personenbezogene Daten. Die Datenschutzerklärung beschreibt genau das.
 * Der Abgleich läuft mit dem Konto von selbst (`features/shared/useAutoSync`);
 * im Profil lässt er sich ausschalten. Gesundheitsdaten gehen hier nie mit —
 * sie haben ihren eigenen, verschlüsselten Weg mit Einwilligung je Kategorie.
 * GESUNDHEITSNAHE Angaben (Schlaf, Stress, Herzfrequenz, Körperfett,
 * Beschwerden — domain/sensitiveData.ts) gehen nur mit, wenn der Server eine
 * ausdrückliche Einwilligung kennt (Art. 9 Abs. 2 lit. a). Sonst vergleicht
 * der Abgleich beide Seiten ohne sie und lässt sie dort, wo sie stehen: was
 * ein Gerät nicht senden darf, darf es auch nie löschen — im Team hat für
 * denselben Bestand vielleicht ein anderer eingewilligt. Nur der ausdrückliche
 * Widerruf räumt, und nur den eigenen Bestand (`sensitiveRule`).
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
 *   - WAS NOCH NICHT OBEN IST, geht dabei nicht verloren: nur diese Einträge
 *     bleiben als getrennte Sicherung auf dem Gerät (`store/unsent.ts`), die
 *     sich als Datei speichern oder verwerfen lässt. Aus dem eigenen Konto
 *     heraus geht vorher alles dorthin, auch Löschungen; kommt es nicht an,
 *     wird noch nicht gewechselt.
 *
 * EIN LAUF GILT NUR, SOLANGE NIEMAND DAZWISCHENKOMMT. Er ist an das Konto, den
 * Bestand und den Räumungsstand gebunden, mit denen er begann ({@link Binding}).
 * «Alle Daten löschen», abmelden oder das Gerät leeren — auch in einem anderen
 * Tab — beenden ihn vor dem nächsten Vergleichen, Speichern oder Schreiben.
 *
 * ZEITREIHEN — Tagebuch, Einheiten, Entscheidungen, Mahlzeiten — liegen als je
 * eine Zeile in `athlete_series`, alles andere im Dokument des Athleten.
 */

// Der Abgleichsstand liegt in einer eigenen kleinen Datei: der Bestand
// braucht `markAthleteDeleted` schon im Startpaket, der Abgleich selbst wird
// erst nachgeladen.
export { readSyncState, markAthleteDeleted, onSyncStateChange, type SyncState } from './syncState'

export interface SyncReport {
  ok: boolean
  pushed: number
  pulled: number
  /** Zeitreihen-Zeilen: geschrieben und geholt. */
  seriesPushed: number
  seriesPulled: number
  /** Athleten, bei denen jemand entscheiden muss. */
  conflicts: string[]
  /**
   * `other_account`: der Bestand auf diesem Gerät gehört zu einem anderen
   * Konto (abgemeldet, ohne zu räumen, dann ein anderes Konto angemeldet).
   * Dann wird nichts geschrieben und nichts geholt.
   *
   * `storage_full`: der gemeinsame Stand oder das Geholte passt nicht in den
   * Gerätespeicher. Der hiesige Bestand bleibt, wie er war.
   *
   * `update_required`: der Server nimmt von dieser App-Fassung nichts mehr an.
   * Hier bleibt alles vorgemerkt und geht nach dem Aktualisieren hinaus.
   *
   * `ask_first`: nach einer Löschung ist offen, ob dieses Gerät hochladen oder
   * holen soll (`askFirst.ts`). Bis zur Antwort geschieht beides nicht.
   *
   * `held`: ein anderes Fenster hält den Abgleich seit über zwei Minuten. Hier
   * wurde nichts gesendet und nichts geholt.
   */
  reason: null | 'ask_first' | 'held' | 'update_required' | 'offline' | 'not_signed_in' | 'newer_version' | 'other_account' | 'unreadable' | 'storage_full' | 'unknown'
  /** Der Bestand hat gewechselt (Team beigetreten oder verlassen). */
  poolSwitched?: boolean
}

/** Der Bestand, wie ihn der Abgleich braucht (`AppDataProvider`). */
export interface SyncTarget {
  /** Der jüngste gespeicherte Stand. */
  read: () => StoredData
  /** Speichern, ohne Löschungen vorzumerken. `false`: nicht dauerhaft gespeichert. */
  write: (next: StoredData) => boolean
  /** Der Bestand gehört ab jetzt einem anderen Konto: hier räumen. */
  switchPool: () => void
}

interface DocumentHead {
  athlete_id: string
  schema_version: number
  revision: number
  updated_at: string
  device_id: string
  deleted_at: string | null
  /** Personenkennung (`domain/birth.ts`); fehlt an Zeilen von früher und an einem Server ohne die Spalte. */
  person_uid?: string | null
}
interface DocumentRow extends DocumentHead {
  document: unknown
}

interface SeriesRow {
  athlete_id: string
  kind: string
  entry_id: string
  /** Bleibt auch an einer gelöschten Zeile stehen. */
  day: string | null
  payload: unknown
  device_id: string
  revision: number
  schema_version: number
  updated_at: string
  deleted_at: string | null
}

/** Eine aufgehobene Eingabe (`domain/heldEntries.ts`). */
interface HeldRow {
  id: string
  athlete_id: string
  kind: string
  entry_id: string
  day: string
  payload: unknown
  held_at: string
}
/** Mit dieser Bestandsfassung schrieb die App, deren Eingaben der Server aufhebt. */
const HELD_VERSION = 42

/**
 * Zeilen je Anfrage. Der Dienst kappt jede Antwort still (Vorgabe 1000 Zeilen);
 * ohne Seiten fehlte einem neuen Gerät alles darüber. Die Seite liegt unter der
 * Kappung, damit eine volle Seite erkennbar ist.
 */
const PAGE = 500
const HEAD_COLUMNS = 'athlete_id, schema_version, revision, updated_at, device_id, deleted_at'
const DOCUMENT_COLUMNS = 'athlete_id, document, schema_version, revision, updated_at, device_id, deleted_at'
/** So lange dauert ein Lauf der ausgelieferten App höchstens. */
const LEGACY_RUN_MS = 10 * 60_000
const SERIES_COLUMNS = 'athlete_id, kind, entry_id, day, payload, device_id, revision, schema_version, updated_at, deleted_at'
/** Schreibpakete: höchstens so viele Zeilen und so viele Zeichen je Anfrage. */
const PUSH_ROWS = 200
const PUSH_CHARS = 1_500_000
/**
 * Zeichen für Kennungen je Anfrage, so gezählt, wie sie in der Adresse stehen.
 * Der Dienst lehnt lange Adressen ab (414, zwischen 200 und 250 Kennungen);
 * mit dem Rest der Anfrage bleibt jede deutlich unter 4000.
 */
const ID_CHARS = 3000
/** War jemand schneller, beginnt der Lauf von vorn — so oft höchstens. */
const ROUNDS = 4

/** Ein Serverfehler mitten im Lauf. Was bis dahin geschafft ist, ist gespeichert. */
class Interrupted extends Error {}

/** Auf dem Gerät ist kein Platz. Der Lauf hört auf, bevor etwas verloren geht, und sagt es. */
class StorageFull extends Interrupted {}

/** Mitten im Lauf dem Team beigetreten oder daraus entfernt: was gelesen wurde, gilt nicht mehr. */
class PoolChanged extends Interrupted {}

/** Abgemeldet, geräumt oder alles gelöscht: der Lauf rührt nichts mehr an, auch nicht den Abgleichsstand. */
class Superseded extends Interrupted {}

/** Wofür ein Lauf gilt: Konto, Bestand (owner_id) und Räumungsstand. */
interface Binding {
  me: string
  uid: string
  epoch: string | null
}

const holds = ({ me, uid, epoch }: Binding): boolean =>
  readEpoch() === epoch && foreignHere() == null && readSyncOwner() === me && storedUser()?.id === me && (readSyncState().pool ?? me) === uid
/** Zeitreihen, deren Einträge gesundheitsnahe Angaben tragen können. */
const HIDING = ['diary', 'decisions'] as const
const hides = (area: RecordArea): area is (typeof HIDING)[number] => (HIDING as readonly string[]).includes(area)
type Decision = StoredAthlete['decisions'][number]

const AREA_OF = Object.fromEntries(SERIES_AREAS.map((a) => [KIND_OF[a], a])) as Record<string, SeriesArea>

const fail = (reason: SyncReport['reason']): SyncReport => ({ ok: false, pushed: 0, pulled: 0, seriesPushed: 0, seriesPulled: 0, conflicts: [], reason })

/**
 * Einmal abgleichen.
 *
 * Immer nur EIN Abgleich zugleich, über alle Tabs dieses Geräts
 * (`navigator.locks`, R11.6): zwei gleichzeitige Läufe teilen sich den
 * gemeinsamen Stand im Gerätespeicher. Kommt der andere nicht voran (vom
 * Browser eingefroren), endet das Warten mit `held`; an der Sperre vorbei
 * geht nichts.
 */
export async function syncOnce(target: SyncTarget): Promise<SyncReport> {
  return withSyncLock(() => asRun(async (): Promise<SyncReport> => {
    // Wer auf die Sperre gewartet hat, während gelöscht wurde, findet den Abgleich ausgeschaltet vor.
    if (!syncEnabled()) return fail('unknown')
    if (askingFirst()) return fail('ask_first')
    const client = await getSupabase()
    const before = versionRefusals()
    // Auch diese erste Frage kann an einer zu alten Fassung scheitern: dann gehört das gesagt.
    const seen = client ? await heedServerDeletion(client, () => target.read().athletes.some((a) => !isBlankPlaceholder(a) && !isDemoOnly(a))) : { stamp: null }
    if (!seen) return fail(versionRefusals() > before ? 'update_required' : 'unknown')
    if (askingFirst()) return fail('ask_first')
    const report = await syncUnlocked(target, seen.stamp)
    // Erst der Lauf selbst sah, dass das Konto geleert ist.
    if (askingFirst()) return fail('ask_first')
    // Wen das Konto nicht mehr hat, von dem bleiben auch keine Gesundheitszeilen. Misslingt es, dann beim nächsten Mal.
    if (report.reason == null) await clearGonePeople(target.read).catch(() => false)
    // Eine Abweisung sieht an ihrer Stelle aus wie ein Serverfehler oder eine abgelaufene Anmeldung.
    const hidden = report.reason == null || report.reason === 'unknown' || report.reason === 'offline' || report.reason === 'not_signed_in'
    return hidden && versionRefusals() > before ? { ...report, ok: false, reason: 'update_required' } : report
  })).catch((error: unknown) => {
    if (error instanceof SyncHeld) return fail('held')
    throw error
  })
}

/** Ein anderes Fenster hält die Sperre und gibt sie nicht frei. Ausgeführt wurde nichts. */
export class SyncHeld extends Error {}

/** So lange wartet ein Lauf auf ein anderes Fenster. Länger als ein langer erster Abgleich dort, sonst wäre es ein Fehlalarm. */
const HELD_AFTER_MS = 120_000

/**
 * Sperre für Abgleich, Entscheidungen und den Beitritt zu einem Team; ohne `navigator.locks` (alte Browser) ungesperrt wie bisher.
 * Nach {@link HELD_AFTER_MS} ohne Sperre: {@link SyncHeld}. Wer sie einmal hat, wird nicht mehr unterbrochen.
 */
export function withSyncLock<T>(run: () => Promise<T>): Promise<T> {
  const locks = lockManager()
  if (!locks?.request) return run()
  const waiting = new AbortController()
  let entered = false
  const timer = setTimeout(() => waiting.abort(), HELD_AFTER_MS)
  const locked = locks.request('kydon-sync', { signal: waiting.signal }, () => {
    entered = true
    clearTimeout(timer)
    return run()
  }) as Promise<T>
  return locked.catch((error: unknown) => {
    clearTimeout(timer)
    throw entered || !waiting.signal.aborted ? error : new SyncHeld()
  })
}

/**
 * NUR FÜRS LÖSCHEN: höchstens so lange auf die Sperre warten, dann ohne sie. Ein hängender Lauf darf das
 * Löschen nicht für immer aufhalten; er schreibt danach nichts mehr (Laufmarke, `stopRuns`). Ein Abgleich
 * geht nie ohne Sperre.
 */
export function lockForDeletion<T>(run: () => Promise<T>, waitMs: number): Promise<T> {
  const locks = lockManager()
  if (!locks?.request) return run()
  let entered = false
  const locked = locks.request('kydon-sync', { signal: AbortSignal.timeout(waitMs) }, () => {
    entered = true
    return run()
  }) as Promise<T>
  return locked.catch((error: unknown) => {
    if (entered) throw error
    return run()
  })
}

const lockManager = (): LockManager | undefined => (typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined)

/** `deletions`: der Stand der Löschungen aus der Antwort VOR diesem Lauf (`heedServerDeletion`); `null`: der Lauf fragt selbst. */
async function syncUnlocked(target: SyncTarget, deletions: string | null, again = true): Promise<SyncReport> {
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
  if (owner && owner !== me) {
    // Der Bestand geht dieses Konto nichts an; seine eigene Wahl zur Einwilligung schon — vor allem ein
    // Widerruf, der hier liegen blieb, bevor das Gerät jemand anderem gehörte.
    await pushPending(supabase, me, auth.user?.email ?? null).catch(() => {})
    return fail('other_account')
  }
  // Während der Antwort abgemeldet oder gewechselt.
  if (storedUser()?.id !== me) return fail('unknown')
  // Bis zum 22.12.2026 vergass das Abmelden, aus welchem Bestand die Daten stammen.
  const strayed = owner === me && readSyncState().pool == null
  claimStore(me)
  const epoch = readEpoch() ?? renewEpoch()
  const here = (): Binding => ({ me, uid: readSyncState().pool ?? me, epoch })

  // Dürfen gesundheitsnahe Angaben in diesem Lauf mit? Nur mit Einwilligung
  // auf dem Server. Wechselt die Antwort, liest der Lauf jeden Athleten neu.
  const consent = await resolveSensitiveConsent(supabase, me, auth.user?.email ?? null)
  if (!holds(here())) return fail('unknown')
  // Keine Auskunft, obwohl die Angaben bisher mitgingen: diesen Lauf auslassen.
  if (consent.answer == null && readSensitiveMode() === 'with') return fail('unknown')

  // In welchem Bestand arbeite ich? Ohne Antwort (alte Datenbank, Fehler):
  // im eigenen — das ist der Stand vor den Teams und nie ein fremder.
  const { data: poolData, error: poolError } = await supabase.rpc('my_pool_owner')
  const uid: string = !poolError && typeof poolData === 'string' ? poolData : me

  if (!holds(here())) return fail('unknown')
  const state = readSyncState()
  // Arbeitet dieses Gerät in einem Team, ist «keine Antwort» kein Austritt:
  // der Teambestand verliesse sonst wegen eines Serverfehlers das Gerät,
  // samt allem, was noch nicht oben ist.
  if (poolError && state.pool != null && state.pool !== me) return fail('unknown')
  let poolSwitched = false
  /** Bei einem früheren Beitritt mitgenommen: So heisst die eigene erste Person im Team seither. */
  let earlier = ''
  const previous = state.pool ?? me
  if (previous !== uid) {
    // Aus einem fremden Bestand heraus (previous ≠ ich): nie mitnehmen.
    // In einen fremden hinein: nur, wenn beim Beitritt so gewählt.
    const carry = previous === me && readCarryChoice() === 'carry'
    // Zuerst ins eigene Konto, was dort noch fehlt — vor allem Löschungen: sie
    // stehen in keiner Sicherung, und der Eintrag käme beim Zurückkehren wieder.
    // Wer seinen Bestand mitnimmt und nie abgeglichen hat, schickt dort nichts hin.
    // Ist die Herkunft unbekannt, geht nichts ins eigene Konto: es kann der Bestand eines Teams sein.
    if (previous === me && !strayed && (!carry || readSyncBase()?.pool === me) && countPending(target.read()) > 0) {
      const last = await runIn(supabase, target, { me, uid: me, epoch }, consent, deletions, '', true)
      // Unlesbares im Konto hält niemanden auf: es bleibt dort liegen, die hiesige Fassung kommt in die Sicherung.
      if (last.reason === 'unknown' || last.reason === 'storage_full') return last
    }
    if (!carry && !(await leavePool(target, { me, uid: previous, epoch }, state.lastSyncedAt, strayed))) return fail('unknown')
    const first = carry ? target.read().athletes.find((a) => a.id === FIRST && !isBlankPlaceholder(a)) : undefined
    // Ihre Personenkennung reist mit: Nur an ihr findet ein anderes Gerät sie im Team wieder.
    const own = first ? await ownUid(supabase, me, first) : { selfUid: '', selfLoose: false }
    if (!own) return fail('unknown')
    const { selfNot } = state
    // Wurde bestritten, dass der Eintrag mit dieser Kennung im Team sie ist, geht sie dort unter einer neuen ein. Zusammengelegt wird nichts.
    const selfUid = own.selfUid && own.selfUid === selfNot ? newId() : own.selfUid
    const { selfLoose } = own
    const before = selfUid ? await namedInTeam(supabase, uid, selfUid) : ''
    if (before == null) return fail('unknown')
    earlier = before
    // Mit «mitnehmen» räumt niemand, also prüft auch niemand: seit dem letzten Wartepunkt kann das Gerät geleert sein.
    if (!holds({ me, uid: previous, epoch })) return fail('unknown')
    clearCarryChoice()
    poolSwitched = true
    // Mitgenommen: Die eigene erste Person ist im Team keine andere (`healthRowId.ts`).
    // Gleich festhalten: nach einem Abbruch darf der Wechsel nicht ein zweites Mal räumen.
    writeSyncBase(emptyBase(uid))
    writeSyncState({ lastSyncedAt: null, conflicts: [], pool: uid, deleted: {}, legacy: null, halfway: false, self: first ? FIRST : null, selfUid: selfUid || null, selfNobody: false, selfWrong: false, selfNot, selfSince: null, selfLoose, born: [] })
  } else if (!poolError) {
    // Kein Wechsel: eine Wahl von einem Beitritt, der nicht zustande kam, gilt nicht für den nächsten.
    clearCarryChoice()
  }

  // Ohne Antwort sieht der nächste Lauf nach, spätestens der Gesundheitsabgleich.
  await findSelf(supabase, me, target.read)
  await rootSelf(supabase, me)
  if (!holds({ me, uid, epoch })) return fail('unknown')
  takeBackDeletions(me, uid, target.read().athletes.map((a) => a.id))

  try {
    const report = await runIn(supabase, target, { me, uid, epoch }, consent, deletions, earlier)
    return { ...report, poolSwitched }
  } catch (error) {
    if (!(error instanceof PoolChanged)) throw error
    // Gleich noch einmal von vorn: dann mit dem Wechsel am Anfang.
    return again ? syncUnlocked(target, deletions, false) : { ...fail('unknown'), poolSwitched }
  }
}

/** Ein ganzer Lauf gegen einen Bestand. Wechselt der Bestand dabei, wirft er {@link PoolChanged}. */
async function runIn(supabase: SupabaseClient, target: SyncTarget, binding: Binding, consent: ConsentState, deletions: string | null, earlier = '', leaving = false): Promise<SyncReport> {
  const mine = binding.uid === binding.me
  const rule = sensitiveRule(consent.answer, mine, consent.cleared ?? readSensitiveMode() === 'without')
  // Ab dem ersten Schreibvorgang können dort Angaben von diesem Gerät liegen.
  // Und ein neuer Widerruf ist offen, bis der Server das Räumen bestätigt hat.
  if (rule !== 'hold') writeSensitiveMode('with')
  // Ein anderes Gerät hat geräumt; hier fehlt höchstens, was dieses danach noch schrieb. Ist nicht vermerkt, ob es das tat,
  // wird nachgesehen: Mit der App, die noch nicht fragte, lud es alles hoch.
  let left: SyncReport['reason'] = null
  if (consent.cleared && mine && readSensitiveMode() !== 'without') {
    left = await removed(new Run(supabase, target, binding, 'strip', deletions), 'mine')
    if (!holds(binding)) return fail('unknown')
    if (!left) writeSensitiveMode('without')
  }
  const run = new Run(supabase, target, binding, rule, deletions, earlier, leaving)
  let settled = false
  const refused = versionRefusals()
  try {
    for (let round = 0; round < ROUNDS && !settled; round++) settled = await run.round()
  } catch (error) {
    if (!(error instanceof Interrupted)) throw error
    if (holds(binding)) {
      run.dropAnswered()
      run.saveState(false)
    }
    if (error instanceof PoolChanged) throw error
    if (versionRefusals() > refused) {
      // Misslingt auch das, bleibt die Löschung vorgemerkt; der Grund dieses Laufs ist die Abweisung.
      await run.entombUnread().catch((e: unknown) => {
        if (!(e instanceof Interrupted)) throw e
      })
    }
    return { ...run.counts(), ok: false, reason: error instanceof StorageFull ? 'storage_full' : 'unknown' }
  }
  if (!holds(binding)) return { ...run.counts(), ok: false, reason: 'unknown' }
  run.dropAnswered()
  run.saveState(settled && !run.unsaved)
  const counts = run.counts()
  if (!settled) return { ...counts, ok: false, reason: 'unknown' }
  if (run.unreadable) return { ...counts, ok: false, reason: 'unreadable' }
  if (run.newer) return { ...counts, ok: false, reason: 'newer_version' }
  if (run.unsaved) return { ...counts, ok: false, reason: 'storage_full' }
  if (rule === 'strip') {
    // Der Widerruf gilt erst als erledigt, wenn der Server es bestätigt: nachgelesen und festgehalten.
    left = await removed(run, 'all')
    if (!holds(binding)) return { ...counts, ok: false, reason: 'unknown' }
    left ??= (await markCleared(supabase, binding.me, consent)) ? null : 'unknown'
    if (!holds(binding)) return { ...counts, ok: false, reason: 'unknown' }
    if (!left) writeSensitiveMode('without')
  }
  if (left) return { ...counts, ok: false, reason: left }
  return { ...counts, ok: counts.conflicts.length === 0, reason: null }
}

/** Entfernen und bestätigen lassen; der Grund, wenn das nicht gelang. */
async function removed(run: Run, what: 'all' | 'mine'): Promise<SyncReport['reason']> {
  try {
    return (await run.sweep(what)) ? null : 'unknown'
  } catch (error) {
    if (!(error instanceof Interrupted)) throw error
    return error instanceof StorageFull ? 'storage_full' : 'unknown'
  }
}

/**
 * Den Bestand von diesem Gerät räumen. Was noch nicht oben ist, verschwindet
 * nicht mit: es bleibt als eigene Sicherung liegen, bis jemand entscheidet.
 * Hochgeladen wird es nie.
 *
 * Das Sichern braucht einen Augenblick. Kam in der Zwischenzeit etwas dazu, gilt
 * die Sicherung nicht und wird erneuert; geräumt wird ohne Wartepunkt nach der Prüfung.
 *
 * `strayed`: niemand weiss, aus welchem Bestand die Daten stammen. Dann bleibt alles in der Sicherung.
 */
async function leavePool(target: SyncTarget, binding: Binding, lastSyncedAt: string | null, strayed: boolean): Promise<boolean> {
  const { me, uid: previous } = binding
  for (let attempt = 0; attempt < 5 && holds(binding); attempt++) {
    const saved = readSyncBase()
    const store = target.read()
    const unsent = unsentOnly(store, saved?.pool === previous ? saved : null, previous === me ? undefined : { since: lastSyncedAt })
    const at = new Date().toISOString()
    if (unsent && !(await keepUnsent({ at, count: unsent.count, user: me, owner: strayed ? '' : printOf(previous) }, unsent.data))) return false
    if (holds(binding) && target.read() === store) {
      if (previous === me && !strayed) {
        rememberWithdrawals(store.athletes, me)
        leaveDeletions(me, store.athletes)
      }
      else if (previous !== me) leaveTeamMarks(me, store.athletes)
      target.switchPool()
      return true
    }
    if (unsent) await dropUnsent(at)
  }
  return false
}

interface DocumentPush {
  id: string
  document: Entry
  /** Revision, gegen die geschrieben wird; `null` = einfügen. */
  expected: number | null
  revive: boolean
  items: Record<string, Shared>
  mine: string
  /** Nur beim Einfügen: die Personenkennung. */
  uid?: string
  /** Geht Zurückgehaltenes mit: von welchem Gerät es stammt. */
  from?: string
}

interface PushPlan {
  documents: DocumentPush[]
  tombstones: { id: string; at: string; expected: number; health?: string; held: string[]; name: string }[]
  series: Map<string, SeriesPush[]>
  /** Alte Dokumente mit Zeitreihen darin, deren zurückgehaltene Angaben noch in ihre Zeilen müssen. */
  embedded: Map<string, StoredAthlete>
  /** Anderswo gelöscht, mit Angaben, die nur hier stehen: erst sichern, dann entfernen. */
  leaving: Leaving[]
}

/**
 * Trägt diese Kennung dort jemand anderes? Nur, wenn es belegt ist (`domain/birth.ts`). Hat die Zeile ihre Personenkennung
 * verloren, hat eine ältere App einen Grabstein neu belegt (Migration `person_uid`): Wer es ist, sagt dort niemand mehr.
 */
function bornAnew(here: StoredAthlete, head: DocumentHead, there: DocumentRow | undefined): boolean {
  return isSomeoneElse(here, head.person_uid, birthsIn(there?.document)) || (here.uid !== undefined && head.person_uid === null)
}

/** Heisst sie dort gleich? `null`: Auf einer Seite steht kein Name. */
function sameName(here: StoredAthlete, document: unknown): boolean | null {
  const plain = (name: unknown) => (typeof name === 'string' ? name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase() : '')
  const [a, b] = [plain(here.name), plain((document as { name?: unknown } | null | undefined)?.name)]
  return a && b ? a === b : null
}

/** Dieselben Personen unter neuen Kennungen, überall, wo der Bestand sie nennt. */
function relabel(store: StoredData, renamed: ReadonlyMap<string, string>): StoredData {
  const of = (id: string) => renamed.get(id) ?? id
  return {
    ...store,
    activeAthleteId: of(store.activeAthleteId),
    athletes: store.athletes.map((a) => (renamed.has(a.id) ? { ...a, id: of(a.id) } : a)),
    testDays: store.testDays.map((d) => withIds(d, of)),
  }
}

interface Leaving {
  /** Eine ganze Person; sonst sind es einzelne Einträge (`print`). */
  deleted?: UnsentCopy['deleted']
  print?: string
  data: StoredData
  count: number
}

class Run {
  private readonly me: string
  private readonly uid: string
  private readonly base: SyncBase
  /** Es gibt keinen gemeinsamen Stand: noch nie abgeglichen, oder er ging mit einer Räumung verloren. */
  private unsure: boolean
  /** Was in diesem Durchgang wirklich hinausging: Dokumente («Athlet») und Zeilen («Athlet/Bereich/Kennung»). */
  private readonly tried = new Set<string>()
  private readonly device = deviceId()
  private pushed = 0
  private pulled = 0
  private seriesPushed = 0
  private seriesPulled = 0
  /** Ein Stand aus einer neueren App liegt auf dem Server; er blieb unberührt. */
  newer = false
  /** Etwas im Konto liess sich nicht lesen; es blieb dort unverändert liegen. */
  unreadable = false
  /** Etwas, das nur hier steht, liess sich nicht sichern; es blieb, wo es ist. */
  unsaved = false
  /** Sicherungen anderswo Gelöschter aus diesem Lauf: Athlet → Zeitpunkt. */
  private readonly kept = new Map<string, string>()
  /** Bis zu dieser Revision ist in diesem Lauf alles gelesen. */
  private readTo = Infinity
  private readonly withSensitive: boolean
  /** Migration `delete_person` ist dort noch nicht eingespielt. */
  private withoutDeletePerson = false
  /** Kennungen, die `separate` in diesem Lauf neu vergeben hat (alt → neu). */
  private renamed = new Map<string, string>()
  /** Neue Personen, die der Server in diesem Lauf nicht annahm: in diesem Lauf nicht noch einmal versuchen. */
  private readonly refused = new Set<string>()
  /** Die Spalte `person_uid` gibt es dort nicht. */
  private withoutUid = false
  /** Die Tabelle der aufgehobenen Eingaben gibt es dort nicht. */
  private withoutHeld = false

  constructor(
    private readonly supabase: SupabaseClient,
    private readonly target: SyncTarget,
    private readonly binding: Binding,
    private readonly rule: SensitiveRule,
    private stamp: string | null = null,
    /** Unter welcher Kennung die eigene erste Person schon einmal ins Team mitging. */
    private readonly earlier = '',
    /** Letzter Lauf im eigenen Konto, ehe dieses Gerät ins Team wechselt. */
    private readonly leaving = false,
  ) {
    this.me = binding.me
    this.uid = binding.uid
    this.withSensitive = rule === 'with'
    const saved = readSyncBase()
    this.unsure = saved?.pool !== this.uid
    this.base = saved?.pool === this.uid ? saved : emptyBase(this.uid)
    // Eine neuere App liest womöglich, was die ältere liegen lassen musste.
    if (this.base.schema !== CURRENT_SCHEMA_VERSION) {
      this.base.schema = CURRENT_SCHEMA_VERSION
      this.base.cursor = null
    }
  }

  counts(): Omit<SyncReport, 'ok' | 'reason'> {
    return { pushed: this.pushed, pulled: this.pulled, seriesPushed: this.seriesPushed, seriesPulled: this.seriesPulled, conflicts: [...new Set(this.base.conflicts.map((c) => c.athleteId))] }
  }

  /**
   * Wurde ein Eintrag gelöscht, während der Lauf nach ihm fragte, und fehlt er auch dort, ist die Frage beantwortet: Gemeinsam
   * ist, dass es ihn nicht gibt. Bliebe sie, stünde sie ohne Inhalt da; bliebe nur der offene Stand, gälte ein neuer Eintrag
   * unter derselben Kennung als strittig und ginge nie hinaus.
   */
  dropAnswered(): void {
    const { base } = this
    const store = this.target.read()
    const open = base.conflicts.filter((c) => {
      if (c.theirs || c.mineGone || c.held || c.area === 'person' || c.area === 'diary' || mineOf(store, c) || !store.athletes.some((a) => a.id === c.athleteId)) return true
      const key = `${c.area}/${c.id}`
      const document = base.documents[c.athleteId]
      if ((SERIES_AREAS as readonly string[]).includes(c.area)) (base.series[c.athleteId] ??= {})[key] = [base.series[c.athleteId]?.[key]?.[0] ?? c.revision ?? 0, GONE]
      else if (document) {
        delete document.items[key]
        document.mine = ''
      }
      return false
    })
    if (open.length === base.conflicts.length) return
    base.conflicts = open
    // Nimmt der Speicher es nicht an, bleibt der Stand davor: Der nächste Lauf räumt es.
    writeSyncBase(base)
  }

  saveState(complete: boolean): void {
    const now = readSyncState()
    writeSyncState({
      ...now,
      pool: this.uid,
      conflicts: this.counts().conflicts,
      lastSyncedAt: complete ? new Date().toISOString() : now.lastSyncedAt,
      legacy: this.base.cursor == null ? now.legacy : null,
    })
  }

  /** Vor jedem Vergleichen und jedem Schreiben: gilt dieser Lauf noch? */
  private check(): void {
    if (!holds(this.binding) || runStopped()) throw new Superseded()
  }

  private save(): void {
    this.check()
    // Ohne gespeicherten gemeinsamen Stand nicht schreiben: der nächste Lauf
    // hielte die eigenen Zeilen für fremde.
    if (!writeSyncBase(this.base)) throw new StorageFull()
  }

  /** Was mit dem Gesendeten geschah, ist bekannt; ohne `key`: mit dem Dokument. */
  private settle(id: string, key?: string): void {
    const sent = this.base.sent[id]
    if (!sent) return
    if (key === undefined) delete sent.document
    else if (sent.series) delete sent.series[key]
    if (!sent.document && Object.keys(sent.series ?? {}).length === 0) delete this.base.sent[id]
  }

  /** Abgebrochen: Was gar nicht mehr hinausging, kann drüben niemand gesehen haben. Unterwegs ist nur, was gesendet wurde. */
  private recall(plan: PushPlan): void {
    for (const d of plan.documents) if (!this.tried.has(d.id)) this.settle(d.id)
    for (const [id, pushes] of plan.series) for (const p of pushes) if (!this.tried.has(`${id}/${p.area}/${p.id}`)) this.settle(id, `${p.area}/${p.id}`)
    this.save()
  }

  /** Was dieses Gerät senden und vergleichen darf. */
  private shape(athlete: StoredAthlete): StoredAthlete {
    return this.withSensitive ? athlete : athleteWithoutSensitive(athlete)
  }

  /** Mit anderer Regel abgeglichen als zuletzt — oder Räumen: alles von diesem Athleten neu lesen. */
  private rereads(id: string): boolean {
    const known = this.base.documents[id]
    return known !== undefined && (this.rule === 'strip' || known.sensitive !== this.withSensitive)
  }

  /** Das eigene Dokument, wie dieses Gerät es senden darf. */
  private documentOf(athlete: StoredAthlete): Entry {
    return this.toDocument(this.shape(athlete))
  }

  /** Das Dokument für den Server: ohne Zeitreihen, ohne Gesundheitsschicht, nur Marken seiner eigenen Bereiche. */
  private toDocument(athlete: StoredAthlete): Entry {
    const doc = stripSeries(athlete)
    return { ...doc, deletions: doc.deletions.filter((m) => (DOC_AREAS as readonly string[]).includes(m.area)) } as unknown as Entry
  }

  // --- Lesen -------------------------------------------------------------------------

  /**
   * Alle Köpfe, jede Seite ab der letzten Kennung. Nach der Position gezählt fiele einer aus, wenn der Dienst zwischen
   * zwei Seiten einen alten Grabstein räumt, und seine Person gälte hier als dort endgültig entfernt.
   */
  private async heads(): Promise<DocumentHead[]> {
    const all: DocumentHead[] = []
    for (;;) {
      const query = this.supabase.from('athlete_documents').select(this.withoutUid ? HEAD_COLUMNS : `${HEAD_COLUMNS}, person_uid`).eq('owner_id', this.uid)
      const { data, error } = await (all.length > 0 ? query.gt('athlete_id', all[all.length - 1].athlete_id) : query).order('athlete_id').limit(PAGE)
      if (lacksUid(error) && !this.withoutUid) {
        this.withoutUid = true
        continue
      }
      if (error || !data) throw new Interrupted()
      const rows = data as unknown as DocumentHead[]
      all.push(...rows)
      if (rows.length < PAGE) return all
    }
  }

  /**
   * Ganze Zeilen, Kopf und Inhalt: zwischen zwei Anfragen schreibt vielleicht ein
   * anderes Gerät. Wer den Schreiber aus der einen und die Fassung aus der anderen
   * nimmt, hält dessen Fassung für die eigene und überschreibt sie ohne Frage.
   */
  private async documents(ids: string[]): Promise<Map<string, DocumentRow>> {
    const out = new Map<string, DocumentRow>()
    for (const group of idGroups(ids, 20)) {
      const { data, error } = await this.supabase
        .from('athlete_documents')
        .select(this.withoutUid ? DOCUMENT_COLUMNS : `${DOCUMENT_COLUMNS}, person_uid`)
        .eq('owner_id', this.uid)
        .in('athlete_id', group)
      if (error || !data) throw new Interrupted()
      for (const row of data as unknown as DocumentRow[]) out.set(row.athlete_id, row)
    }
    return out
  }

  private async healthOf(id: string): Promise<HealthSeen> {
    const seen = await healthSeen(this.supabase, this.me, id)
    if (!seen) throw new Interrupted()
    return seen
  }

  /**
   * Alle aufgehobenen Eingaben des Bestands, die ältesten zuerst, jede Seite ab der letzten Kennung. Bei jedem Abgleich
   * alle, nicht nur neue: Solange niemand entschieden hat, bleibt die Frage. Kennt der Server die Tabelle nicht, gibt es keine.
   */
  private async heldRows(athleteId?: string): Promise<HeldRow[]> {
    const all: HeldRow[] = []
    while (!this.withoutHeld) {
      let query = this.supabase.from('athlete_series_held').select('id, athlete_id, kind, entry_id, day, payload, held_at').eq('owner_id', this.uid)
      if (athleteId !== undefined) query = query.eq('athlete_id', athleteId)
      const { data, error, status } = await (all.length > 0 ? query.gt('id', all[all.length - 1].id) : query).order('id').limit(PAGE)
      if (error && (status === 404 || error.code === 'PGRST205' || error.code === '42P01')) this.withoutHeld = true
      else if (error || !data) throw new Interrupted()
      else {
        all.push(...(data as HeldRow[]))
        if (data.length < PAGE) break
      }
    }
    return all.sort((a, b) => (a.held_at < b.held_at ? -1 : a.held_at > b.held_at ? 1 : 0))
  }

  private async dropHeld(ids: string[]): Promise<void> {
    for (const group of idGroups(ids, 50)) {
      this.check()
      const { error } = await this.supabase.from('athlete_series_held').delete().eq('owner_id', this.uid).in('id', group)
      if (error) throw new Interrupted()
    }
  }

  /**
   * Alle Zeilen über `after`, in der Reihenfolge der Revisionen, je Eintrag nur die jüngste. Schreibt ein anderes Gerät
   * zwischen zwei Seiten eine schon gelesene Zeile, kommt sie weiter hinten noch einmal. Blieben beide, gälte die alte,
   * und der Lesestand stünde schon hinter der neuen: Dieses Gerät erführe nie davon und überschriebe sie ohne Frage.
   */
  private async rowsAfter(after: number, athleteIds?: string[]): Promise<SeriesRow[]> {
    const all = new Map<string, SeriesRow>()
    let from = after
    for (;;) {
      const query = this.supabase.from('athlete_series').select(SERIES_COLUMNS).eq('owner_id', this.uid).gt('revision', from)
      const { data, error } = await (athleteIds ? query.in('athlete_id', athleteIds) : query).order('revision').limit(PAGE)
      // Eine Antwort ohne Liste ist keine leere Liste: sonst gälte alles als anderswo gelöscht.
      if (error || !data) throw new Interrupted()
      const rows = data as SeriesRow[]
      for (const row of rows) {
        const key = JSON.stringify([row.athlete_id, row.kind, row.entry_id])
        all.delete(key)
        all.set(key, row)
      }
      if (rows.length < PAGE) return [...all.values()]
      from = rows[rows.length - 1].revision
    }
  }

  /**
   * Wer lange fort war, erfährt aus `purged_through`, dass Löschmarken fehlen. Räumt
   * der Dienst sie genau nach dem ersten Lesen, fehlten sie, ohne dass es jemand merkt.
   * Jünger als 90 Tage räumt er keine: wer öfter abgleicht, braucht nicht nachzusehen.
   */
  private async purgedMeanwhile(before: number): Promise<boolean> {
    const last = readSyncState().lastSyncedAt
    if (last == null || Date.now() - Date.parse(last) < 80 * 86_400_000) return false
    const { data, error } = await this.supabase.from('sync_revisions').select('purged_through').eq('owner_id', this.uid).maybeSingle()
    if (error) throw new Interrupted()
    return Number(data?.purged_through ?? 0) !== before
  }

  /**
   * Das eigene Konto ist geleert: Ein Athlet, den es eben noch hatte, fehlt ohne Grabstein. Eine gelöschte Person steht
   * dort 90 Tage als gelöscht; nur wer länger weg war, trifft auf ihr geräumtes Fehlen. Alles andere ist die Löschung der
   * Daten oder ein Verlust auf dem Server, und beides leert kein Gerät: Es vergisst den gemeinsamen Stand, behält alles und
   * fragt, ehe es etwas davon wieder hochlädt (`askFirst.ts`).
   *
   * Der Stand der Löschungen (`stampNow`) allein genügt nicht: Ohne Migration B folgt der Vermerk erst NACH dem Löschen.
   * Wer länger weg war, wird in `reconcile` je Person gefragt, oder ihr Stand wird vorher gesichert.
   */
  private wiped(heads: ReadonlyMap<string, DocumentHead>, contents: ReadonlyMap<string, DocumentRow>, rows: SeriesRow[] | null, purgedThrough: number, legacy: LegacyState | null): boolean {
    if (this.uid !== this.me) return false
    const { lastSyncedAt: last } = readSyncState()
    const { athletes } = this.target.read()
    if (legacy) return last != null && purgedThrough > 0 && rows != null && athletes.some((a) => this.wipedBefore(a, legacy, heads, contents, rows, last))
    if (last != null && Date.now() - Date.parse(last) >= 80 * 86_400_000) return false
    // Nach ihr ist gefragt oder sie ist hier schon gelöscht: dann stand sie dort zuletzt als gelöscht.
    const settled = (id: string) => this.base.documents[id].skipped || this.base.conflicts.some((c) => c.area === 'person' && c.id === id)
    return athletes.some((a) => this.base.documents[a.id] !== undefined && !settled(a.id) && (!heads.has(a.id) || (rows != null && this.purgedRows(a, rows, purgedThrough).length > 0)))
  }

  /**
   * Dasselbe auf einem Gerät, das eben von der ausgelieferten App kommt. Sie vermerkte nur Personen, deren Dokument sie lesen
   * konnte; Einheiten holte sie auch von anderen. Wer beim letzten Abgleich schon da war und in einem Konto fehlt, aus dem
   * nachweislich etwas entfernt ist, gilt darum nicht als neu. Steht jemand unter der Kennung, zählt, was hier von früher ist:
   * Fehlt dort das meiste, oder ist es belegt jemand anderes, ist das Konto geleert und neu begonnen. Fehlt nur Einzelnes,
   * lebt es; danach fragt `reconcile` je Eintrag.
   */
  private wipedBefore(athlete: StoredAthlete, legacy: LegacyState, heads: ReadonlyMap<string, DocumentHead>, contents: ReadonlyMap<string, DocumentRow>, rows: SeriesRow[], last: string): boolean {
    const { id } = athlete
    if (isBlankPlaceholder(athlete) || isDemoOnly(athlete)) return false
    const head = heads.get(id)
    // Vermerkt und dort fort, oder dort gelöscht: Danach fragt `reconcile` je Person.
    if (!head) return legacy.seen[id] === undefined && athlete.createdAt <= last
    if (head.deleted_at) return false
    const births = birthsIn(contents.get(id)?.document)
    const other = isSomeoneElse(athlete, head.person_uid, births)
    const { missing, present } = this.olderMissing(athlete, contents.get(id), rows, last)
    if (missing.length === 0) return other && present === 0 && (legacy.seen[id] !== undefined || births.every((at) => at > last))
    // Ein einzelner Eintrag belegt nichts, solange nicht auch der Name ein anderer ist.
    return missing.length > present && (missing.length > 1 || other || sameName(athlete, contents.get(id)?.document) === false)
  }

  /** Was beim letzten Lauf der ausgelieferten App schon hier stand: wie viel davon das Konto kennt, auch als gelöscht, und was dort fehlt. */
  private olderMissing(athlete: StoredAthlete, content: DocumentRow | undefined, rows: SeriesRow[], last: string): { present: number; missing: { area: ListArea; entry: Entry }[] } {
    const own = this.shape(athlete)
    // Was während des letzten Laufs eingetragen wurde, kann er ausgelassen haben.
    const until = new Date(Date.parse(last) - LEGACY_RUN_MS).toISOString()
    // Tagebuch und Körperwerte: Derselbe Tag kann dort unter anderer Kennung stehen.
    const dayKey = (area: ListArea, e: Entry) => `${area}/${String((area === 'diary' ? e.day : area === 'biometrics' ? e.measuredOn : undefined) ?? idOf(area, e))}`
    const there = new Set(rows.flatMap((r) => (r.athlete_id === athlete.id ? [`${AREA_OF[r.kind]}/${r.entry_id}`, ...(r.kind === KIND_OF.diary ? [`diary/${r.day}`] : [])] : [])))
    // War das Dokument schon damals strittig, ging davon nichts hinauf: Dann fehlt es dort auch nicht.
    const theirs = content && !readSyncState().conflicts.includes(athlete.id) ? readRemote(content.document, content.schema_version) : null
    for (const area of theirs ? DOC_AREAS : []) for (const e of listOf(theirs!, area)) there.add(`${area}/${idOf(area, e)}`).add(dayKey(area, e))
    for (const m of theirs?.deletions ?? []) if (m.gone) there.add(`${m.area}/${m.id}`)
    let present = 0
    const missing: { area: ListArea; entry: Entry }[] = []
    for (const area of [...(theirs ? DOC_AREAS : []), ...SERIES_AREAS])
      for (const [key, entry] of entriesOf(own, area)) {
        if (String(entry.updatedAt ?? entry.createdAt ?? '') > until) continue
        if (there.has(`${area}/${key}`) || there.has(dayKey(area, entry))) present += 1
        else missing.push({ area, entry })
      }
    return { present, missing }
  }

  /**
   * Das Konto ist geleert, und unter der Kennung von jemandem hier steht dort belegt eine andere Person: Diese hier bekommt eine
   * eigene Kennung, ehe jemand antwortet. Danach weiss das niemand mehr, und «wieder hochladen» mischte beide.
   * Derselbe Name genügt, dass es dieselbe sein kann; dann bleibt sie. Ein anderer Name trennt auch bei gemeinsamem
   * Anlagezeitpunkt, wenn von allem Früheren dort nichts steht: Zwei Einträge für einen Menschen sind zu beheben, Vermischtes nicht.
   */
  private setApart(heads: ReadonlyMap<string, DocumentHead>, contents: ReadonlyMap<string, DocumentRow>, rows: SeriesRow[] | null, legacy: LegacyState | null): void {
    const store = this.target.read()
    const { lastSyncedAt: last } = readSyncState()
    const renamed = new Map(store.athletes.flatMap((a) => {
      const head = heads.get(a.id)
      const document = contents.get(a.id)?.document
      if (!head || head.deleted_at || !document || isBlankPlaceholder(a) || isDemoOnly(a)) return []
      const same = sameName(a, document)
      const foreign = isSomeoneElse(a, head.person_uid, birthsIn(document)) ? same !== true : same === false && legacy != null && last != null && rows != null && this.olderMissing(a, contents.get(a.id), rows, last).present === 0
      return foreign ? [[a.id, newId()] as const] : []
    }))
    if (renamed.size === 0) return
    if (!this.target.write(relabel(store, renamed))) throw new StorageFull()
    followRenamedAthletes(store.athletes, this.target.read().athletes, renamed, true)
  }

  /** Einträge, die hier stehen und dort samt ihrem Grabstein fehlen: gelöscht vor über 90 Tagen, oder das Konto ist geleert. */
  private purgedRows(athlete: StoredAthlete, rows: SeriesRow[], purgedThrough: number): { area: SeriesArea; entry: Entry }[] {
    const there = new Set(rows.filter((r) => r.athlete_id === athlete.id).map((r) => `${AREA_OF[r.kind]}/${r.entry_id}`))
    return Object.entries(this.base.series[athlete.id] ?? {}).flatMap(([key, [revision, shared]]) => {
      if (shared === GONE || revision <= 0 || revision > purgedThrough || there.has(key)) return []
      const area = key.slice(0, key.indexOf('/')) as SeriesArea
      const id = key.slice(area.length + 1)
      const day = area === 'diary' ? stampDay(shared) : null
      const entry = day === null ? entriesOf(athlete, area).get(id) : listOf(athlete, area).find((e) => e.day === day)
      // Danach ist schon gefragt: Dann stand er dort zuletzt als gelöscht, und er bleibt bis zur Antwort.
      if (!entry || this.base.conflicts.some((c) => c.athleteId === athlete.id && c.area === area && (c.id === id || (day !== null && c.day === day)))) return []
      return [{ area, entry }]
    })
  }

  // --- Ein Durchgang -------------------------------------------------------------------

  private async stampNow(): Promise<string> {
    const stamp = await deletionStamp(this.supabase)
    if (stamp == null) throw new Interrupted()
    return stamp
  }

  /** `true`: Gerät und Server stimmen überein, soweit niemand entscheiden muss. */
  async round(): Promise<boolean> {
    const { base } = this
    // Vor dem ersten Lesen: was seither gelöscht wurde, zeigt der zweite Blick unten.
    this.stamp ??= await this.stampNow()
    // Den Zähler ZUERST: jede Revision bis dahin ist sichtbar, wenn danach gelesen wird.
    const { data: counter, error } = await this.supabase.from('sync_revisions').select('revision, purged_through').eq('owner_id', this.uid).maybeSingle()
    if (error) throw new Interrupted()
    const revision = Number(counter?.revision ?? 0)
    const purgedThrough = Number(counter?.purged_through ?? 0)

    const heads = new Map((await this.heads()).map((h) => [h.athlete_id, h]))
    const full = base.cursor == null || purgedThrough > base.cursor
    const delta = await this.rowsAfter(full ? 0 : base.cursor!)

    const { legacy, deleted: waiting } = readSyncState()
    const planned = this.target.read()
    const wanted: string[] = []
    const history: string[] = []
    for (const [id, head] of heads) {
      const known = base.documents[id]
      const own = planned.athletes.find((a) => a.id === id)
      // Hier gelöscht und noch nicht dort: jede Zeile zählt, nicht nur die neuen. Sonst wäre, wonach der letzte Lauf
      // fragte, in diesem schon «gesehen», und der Athlet ginge, ohne dass jemand geantwortet hat.
      if (!full && (!known || known.skipped || known.confirmed != null || id in waiting || this.rereads(id))) history.push(id)
      if (head.deleted_at || head.schema_version > CURRENT_SCHEMA_VERSION) continue
      const open = base.conflicts.some((c) => c.athleteId === id)
      if (!own || !known || known.revision !== head.revision || open || this.rereads(id) || known.mine !== fingerprint(this.documentOf(own))) wanted.push(id)
    }
    const contents = await this.documents(wanted)
    const past: SeriesRow[] = []
    for (const ids of idGroups(history)) past.push(...(await this.rowsAfter(0, ids)))
    // Wer entfernt wurde, liest ohne Fehlermeldung leere Listen — als hätte der
    // Server alles verloren. Deshalb nach dem Lesen noch einmal fragen.
    if (this.uid !== this.me) {
      const { data: pool, error: unsure } = await this.supabase.rpc('my_pool_owner')
      if (unsure || typeof pool !== 'string') throw new Interrupted()
      if (pool !== this.uid) throw new PoolChanged()
    }
    // Ebenso nach einer Löschung der eigenen Daten auf einem anderen Gerät: erst der nächste Lauf vergleicht wieder.
    if (this.uid === this.me && (await this.stampNow()) !== this.stamp) throw new Interrupted()
    if (this.wiped(heads, contents, full ? delta : null, purgedThrough, legacy)) {
      this.check()
      this.setApart(heads, contents, full ? delta : null, legacy)
      // Zuerst die Frage: Ohne sie lüde der nächste Lauf alles wieder hoch.
      if (!askFirst(this.me, 'server')) throw new StorageFull()
      forgetSharedState()
      throw new Superseded()
    }
    // Was seit den Köpfen verschwunden ist, sagt der nächste Durchgang. Sonst gilt je Athlet EINE Antwort.
    if (wanted.some((id) => !contents.has(id)) || (await this.purgedMeanwhile(purgedThrough))) return false
    for (const [id, row] of contents) heads.set(id, row)

    // Mit einer Person gehen auch ihre verschlüsselten Einträge: kennt dieses Gerät sie alle?
    const health = new Map<string, HealthSeen>()
    for (const id of new Set([...Object.keys(waiting), ...planned.deletions.filter((m) => m.area === 'person' && m.gone).map((m) => m.id)])) {
      if (!heads.has(id) || heads.get(id)!.deleted_at || planned.athletes.some((a) => a.id === id)) continue
      health.set(id, await this.healthOf(id))
    }

    const aside = await this.heldRows()

    this.check()
    const plan = this.reconcile({ aside, health, heads, contents, delta, past, history: new Set(history), full, purgedThrough, revision, legacy })
    const saved = await this.keepLeaving(plan.leaving)
    let clean: boolean
    try {
      clean = await this.push(plan)
    } catch (error) {
      if (error instanceof Interrupted) this.recall(plan)
      throw error
    }
    // Jede Antwort ist da und festgehalten.
    if (readSyncState().halfway) writeSyncState({ ...readSyncState(), halfway: false })
    return clean && !plan.repeat && !saved
  }

  /**
   * Was nur hier steht, sichern, bevor sein Athlet geht. `true`: gesichert —
   * entfernt wird er im nächsten Durchgang, und nur, wenn er bis dahin derselbe
   * ist. Gelingt das Sichern nicht, bleibt er; der Lauf sagt es am Ende.
   */
  private async keepLeaving(leaving: Leaving[]): Promise<boolean> {
    this.unsaved = false
    let saved = false
    for (const { deleted, print, data, count } of leaving) {
      this.check()
      // Die Zeit ist auch die Kennung der Sicherung: zwei im selben Augenblick wären eine.
      let at = Date.now()
      const copies = readUnsent(this.me)
      while (copies.some((c) => Date.parse(c.at) === at)) at++
      const copy = new Date(at).toISOString()
      const kept = await keepUnsent({ at: copy, count, user: this.me, owner: printOf(this.uid), ...(deleted ? { deleted } : { print }) }, data)
      if (!holds(this.binding)) {
        // Währenddessen geleert oder abgemeldet: die Sicherung käme danach wieder auf das Gerät.
        await dropUnsent(copy)
        throw new Superseded()
      }
      if (!kept) {
        this.unsaved = true
        continue
      }
      saved = true
      // Nur der eigene Anlauf davor: eine ältere Sicherung unter derselben Kennung hält anderes —
      // ein zurückgeholter Athlet, oder in einem anderen Bestand ein anderer Mensch.
      if (!deleted) continue
      const before = this.kept.get(deleted.id)
      this.kept.set(deleted.id, copy)
      if (before) await dropUnsent(before)
    }
    return saved
  }

  /**
   * Vergleichen und auf dem Gerät speichern — ohne Wartepunkt dazwischen: was
   * hier gelesen wird, ist der Stand, auf dem geschrieben wird.
   */
  private reconcile(input: {
    aside: HeldRow[]
    health: Map<string, HealthSeen>
    heads: Map<string, DocumentHead>
    contents: Map<string, DocumentRow>
    delta: SeriesRow[]
    past: SeriesRow[]
    history: Set<string>
    full: boolean
    purgedThrough: number
    revision: number
    legacy: LegacyState | null
  }): PushPlan & { repeat: boolean } {
    const { base } = this
    const { heads, contents, purgedThrough, legacy } = input
    const stored = this.target.read()
    const state = readSyncState()
    const store = this.separate(stored, heads, contents, legacy)
    const pending = { ...state.deleted }
    if (this.unsure) {
      // Mit dem Gerätespeicher ging womöglich eine Vormerkung verloren. Die Marke
      // sagt nicht, ob die Löschung schon oben war: lebt der Athlet dort, fragt der Abgleich.
      for (const m of stored.deletions) {
        const head = heads.get(m.id)
        if (m.area === 'person' && m.gone && head && !head.deleted_at && !stored.athletes.some((a) => a.id === m.id)) pending[m.id] ??= m.at
      }
    }
    const adopted = Object.fromEntries(Object.entries(pending).filter(([id]) => !(id in state.deleted)))
    let deletions = store.deletions
    const now = new Date().toISOString()

    const documents: DocumentPush[] = []
    const tombstones: PushPlan['tombstones'] = []
    const series = new Map<string, SeriesPush[]>()
    const embedded = new Map<string, StoredAthlete>()
    const leaving: Leaving[] = []
    const replaced = new Set<string>()
    const conflicts: Conflict[] = []
    // Eine offene Frage hält die dortige Fassung fest, wie sie beim Fragen war. Gilt die Einwilligung inzwischen
    // nicht mehr, darf dieses Gerät ihre gesundheitsnahen Angaben nicht noch einmal ins Konto schreiben.
    const previous = base.conflicts.flatMap((c) => {
      // Nach Aufgehobenem wird jedes Mal neu gefragt: Die Zeile daneben steht für sich.
      if (c.held && c.area !== 'person') return []
      if (c.area === 'diary' && c.day) return visibleQuestion(c, store.athletes.find((x) => x.id === c.athleteId)?.diary.find((e) => e.day === c.day), this.visible) ?? []
      return [c.theirs && hides(c.area) ? { ...c, theirs: this.shapeEntry(c.area, c.theirs) } : c]
    })
    let repeat = false
    /** Nicht alles Gelesene ist eingearbeitet: das nächste Mal wieder von Anfang an lesen. */
    let partial = false
    let changed = store !== stored

    /** Zeilen, die diese Fassung nicht lesen kann: zu ihnen fragt hier auch niemand nach Aufgehobenem. */
    const blocked = new Set<string>()

    const rowsOf = (id: string) => {
      const list = input.history.has(id) ? input.past : input.delta
      return { rows: list.filter((r) => r.athlete_id === id), full: input.full || input.history.has(id) }
    }

    /** Zeitreihen eines Athleten; gibt den Stand für dieses Gerät zurück. */
    const withSeries = (raw: StoredAthlete, options: { first: boolean; revive?: boolean; reread?: boolean; embedded?: StoredAthlete | null; absent?: ReadonlySet<string> }): StoredAthlete => {
      const { rows, full } = rowsOf(raw.id)
      const read = this.readRows(raw.id, rows)
      for (const key of read.held) blocked.add(`${raw.id}/${key}`)
      let known: SeriesBase = base.series[raw.id] ?? {}
      let own = raw
      if (legacy && options.first) {
        own = markPending(own, legacy.deletedEntries.filter((e) => e.athlete_id === raw.id).map((e) => ({ area: AREA_OF[e.kind], id: e.entry_id, at: e.at })))
        known = this.legacySeries(own, rows, read.rows, legacy, state.lastSyncedAt)
        for (const key of options.absent ?? []) if ((['workouts', 'decisions', 'meals'] as const).some((area) => key.startsWith(`${area}/`))) known[key] = [purgedThrough, OPEN]
      }
      // Dokumente von vor der Trennung tragen Zeitreihen: was sonst nirgends steht, kommt dazu.
      let embeddedDays: Entry[] = []
      if (options.embedded) {
        if (this.rule === 'hold') embedded.set(raw.id, options.embedded)
        const there = new Set(read.rows.map((r) => `${r.area}/${r.id}`))
        for (const area of SERIES_AREAS) {
          const mine = entriesOf(own, area)
          let extra = [...entriesOf(options.embedded, area)].filter(([id]) => (area === 'diary' || !mine.has(id)) && !there.has(`${area}/${id}`) && !own.deletions.some((m) => m.gone && m.area === area && m.id === id))
          if (area === 'diary') {
            embeddedDays = extra.map(([, e]) => e)
            continue
          }
          // Die zurückgehaltenen Angaben kommen nicht auf dieses Gerät, aber in ihre Zeile (`withHidden`).
          if (this.rule === 'hold') extra = extra.map(([id, e]) => [id, this.shapeEntry(area, e)])
          if (extra.length > 0) own = withList(own, area, [...listOf(own, area), ...extra.map(([, e]) => e)])
        }
      }
      // Das Tagebuch: je Tag, mit allem, was hier steht. Was dieses Gerät davon nicht senden darf, lässt der Vergleich liegen.
      const heldDays = new Set(rows.filter((r) => r.kind === 'diary' && read.held.has(`diary/${r.entry_id}`)).map((r) => String(r.day)))
      const days = reconcileDays(own, read.rows.flatMap((r) => (r.area === 'diary' ? [{ id: r.id, revision: r.revision, day: r.day ?? null, entry: r.value, lists: r.lists ?? {}, own: r.own === true }] : [])), known, {
        owner: this.uid,
        now,
        newId,
        full,
        purgedThrough,
        visible: this.visible,
        foreign: this.uid !== this.me,
        strip: this.rule === 'strip',
        revive: options.revive,
        held: read.held,
        heldDays,
        stranger: state.lastSyncedAt == null && !legacy,
        unsure: this.unsure || state.halfway,
        sent: base.sent[raw.id]?.series,
        embedded: embeddedDays,
        absent: options.absent,
      })
      if (days.unreadable) this.unreadable = true
      if (days.repeat || days.incomplete) repeat = true
      // Was hier nicht eingearbeitet ist, steht auch nicht im gemeinsamen Stand: Bis dahin jedes Mal alles lesen.
      if (days.incomplete || days.unreadable || days.crowded || heldDays.size > 0) partial = true
      if (days.changed || days.deletions !== own.deletions) own = { ...own, diary: days.diary, tage: days.tage, deletions: days.deletions }
      conflicts.push(...days.conflicts, ...previous.filter((c) => c.athleteId === raw.id && c.area === 'diary' && (days.incomplete || heldDays.has(String(c.day)))))
      this.seriesPulled += days.pulled

      const answered = Object.fromEntries(Object.values(base.settling).flatMap((x) => (x.athleteId === raw.id && x.answered ? [[x.answered.key, x.answered]] : [])))
      const plan = reconcileSeries(this.shape(own), read.rows, days.base, previous, { full, purgedThrough, revive: options.revive, held: read.held, reread: options.reread, unsure: this.unsure, halfway: state.halfway, sent: base.sent[raw.id]?.series, answered })
      plan.pushes.unshift(...days.pushes)
      // Dort steht eine neuere Fassung, und sie ist verglichen: ob das Gesendete ankam, ist geklärt.
      for (const row of read.rows) if (row.revision !== known[`${row.area}/${row.id}`]?.[0]) this.settle(raw.id, `${row.area}/${row.id}`)
      base.series[raw.id] = plan.base
      if (this.rule === 'strip') {
        // Räumen: jede Zeile, an der dort noch etwas Zurückgehaltenes steht — auch, wenn sich sonst nichts geändert hat.
        const planned = new Set(plan.pushes.map((p) => `${p.area}/${p.id}`))
        for (const row of read.rows) {
          if (row.area === 'diary' || !row.value || !row.raw || planned.has(`${row.area}/${row.id}`) || canonicalJson(row.raw) === canonicalJson(row.value)) continue
          const shared = plan.base[`${row.area}/${row.id}`]?.[1] ?? sharedOf(row.area, row.value)
          plan.pushes.push({ area: row.area, id: row.id, value: row.value, expected: row.revision, shared })
        }
        // Was dieses Gerät davon noch nicht hatte, behält es: danach steht es nirgends mehr.
        const has = new Set(own.decisions.map((d) => d.id))
        const rescued = read.rows.filter((row) => row.area === 'decisions' && row.raw && !has.has(row.id) && !own.deletions.some((m) => m.gone && m.area === row.area && m.id === row.id)).map((row) => row.raw!)
        if (rescued.length > 0) own = withList(own, 'decisions', [...listOf(own, 'decisions'), ...rescued])
      }
      if (plan.pushes.length > 0) series.set(raw.id, plan.pushes)
      conflicts.push(...plan.conflicts)
      this.seriesPulled += plan.pulled
      if (plan.incomplete) partial = repeat = true
      if (plan.pulled === 0 && plan.local.deletions === own.deletions) return own
      const merged = adoptRemote(own, plan.local, this.withSensitive)
      return { ...own, workouts: merged.workouts, decisions: merged.decisions, meals: merged.meals, deletions: merged.deletions }
    }

    /** Die Personenkennung für eine neue Zeile. Trägt schon jemand anderes in diesem Bestand dieselbe (kopiert, zurückgespielt), bleibt offen, wer sie hat: Dann geht sie ohne hoch. */
    const uidFor = ({ id, uid }: StoredAthlete): string | null => {
      // Ohne die Spalte vergibt der Server keine Kennung: Eine von hier sähe später aus wie die eines anderen.
      if (this.withoutUid) return null
      if (!uid) return newId()
      const taken = [...heads.values()].some((h) => h.athlete_id !== id && !h.deleted_at && h.person_uid === uid) || documents.some((d) => d.id !== id && d.uid === uid)
      return taken ? null : uid
    }

    const insert = (athlete: StoredAthlete, expected: number | null, revive: boolean) => {
      const document = this.documentOf(athlete)
      documents.push({ id: athlete.id, document, expected, revive, items: sharedDocument(this.shape(athlete)), mine: fingerprint(document), ...(expected == null && athlete.uid ? { uid: athlete.uid } : {}) })
    }

    const mineHere = this.uid === this.me
    /** Lebt dort noch jemand, den dieses Gerät von dort kennt? Sonst ist das Konto wohl geleert, auch wenn schon jemand Neues darin steht. */
    const survived = store.athletes.some((a) => {
      const head = base.documents[a.id] && heads.get(a.id)
      return head && !head.deleted_at && !(a.uid && head.person_uid && a.uid !== head.person_uid)
    })
    const kept: StoredAthlete[] = []
    const yielding = new Map<string, StoredAthlete>()

    for (const athlete of store.athletes) {
      const { id } = athlete
      const head = heads.get(id)
      const known = base.documents[id]
      const reread = this.rereads(id)
      const seen = known !== undefined || legacy?.seen[id] !== undefined
      // Was nur ein frischer Bestand ist, verdeckt den Stand vom Konto nicht:
      // jeder frische Bestand heisst `athlete-1`. Ein leerer Platzhalter und
      // ein nur eingerichteter weicht, wenn dieses Gerät den Athleten noch
      // nicht vom Konto kennt — und nur im eigenen Bestand: im Team ist
      // `athlete-1` eine andere Person, ihre Körpermasse gehören nicht dorthin.
      // Steht im Profil schon Eigenes und im Konto jemand unter dieser Kennung, weicht er nicht still: Dann vergleicht der
      // Lauf wie sonst und fragt, wo beide etwas anderes sagen.
      const own = head && !head.deleted_at && this.uid === this.me && !sameAs(emptyAthlete().profile, athlete.profile, SETUP)
      if (isBlankPlaceholder(athlete) && !known && !own) {
        yielding.set(id, athlete)
        continue
      }
      // Beispieldaten gehören in kein Konto. Sie bleiben, wo sie sind.
      if (!known && isDemoOnly(athlete)) {
        kept.push(athlete)
        continue
      }
      // Was schon einmal abgeglichen war, ist nicht frisch — es hat nur seinen gemeinsamen Stand verloren.
      const fresh = state.lastSyncedAt == null || athlete.createdAt > state.lastSyncedAt
      if (head && !head.deleted_at && this.uid === this.me && !seen && fresh && !own && isFreshSetup(athlete)) {
        yielding.set(id, athlete)
        continue
      }

      // Holt ihn ein anderes Gerät zurück, bevor hier jemand antwortet, muss dieses Gerät alle seine Zeilen lesen: Sonst
      // meldete es «abgeglichen», obwohl hier steht, was dort gelöscht ist.
      const stay = () => {
        if (known) base.documents[id] = { ...known, skipped: true }
        kept.push(athlete)
      }
      // Ohne Kopf im Konto: geräumt. War die Person dort nach dem Vermerk der ausgelieferten App schon einmal, oder steht die Frage
      // nach ihr noch offen (den alten Vermerk gibt es nur bis zum ersten vollständigen Lauf), wird sie nicht still neu angelegt.
      const goneThere = head
        ? head.deleted_at != null
        : known !== undefined
          ? purgedThrough >= known.revision
          : legacy?.seen[id] !== undefined || base.conflicts.some((c) => c.area === 'person' && c.id === id && !c.mineGone)
      // Unter ihrer Kennung steht inzwischen jemand anderes: Sie wurde dort gelöscht und die Kennung neu vergeben, ehe dieses
      // Gerät davon erfuhr. Zusammengeführt stünden ihre Angaben bei ihm. Im eigenen Konto zählt dafür nur die
      // Personenkennung: Anlagezeitpunkte trennen dort auch zwei Geräte desselben Menschen.
      const another = athlete.uid !== undefined && head?.person_uid !== undefined && athlete.uid !== head.person_uid
      if (known && head && !goneThere && (another || (this.uid !== this.me && bornAnew(athlete, head, contents.get(id))))) {
        // Ist ihre Zeile dort vielleicht ganz entfernt und nicht als gelöscht vermerkt, kann das eigene Konto geleert und neu
        // begonnen sein: Dann steht auch das Abgeglichene nirgends mehr.
        const rest = unsentOnly({ ...store, athletes: [athlete], testDays: [] }, mineHere && purgedThrough >= known.revision ? null : base)
        const print = rest ? fingerprint(athlete) : ''
        if (rest && !readUnsent(this.me).some((c) => c.deleted?.id === id && c.deleted.print === print)) {
          leaving.push({ deleted: { id, name: athlete.name || athlete.profile.firstName, print }, ...rest })
          kept.push(athlete)
          continue
        }
        // Wer dort jetzt steht, kommt im nächsten Durchgang samt allen Zeilen.
        delete base.documents[id]
        delete base.series[id]
        replaced.add(id)
        changed = repeat = true
        continue
      }

      if (goneThere) {
        const mark = deletions.find((m) => m.area === 'person' && m.id === id)
        if (mark && !mark.gone && !known && !this.refused.has(id)) {
          // Ausdrücklich zurückgeholt.
          base.series[id] = {}
          const next = withUid(withSeries(athlete, { first: false, revive: true }), head ? head.person_uid : uidFor(athlete))
          insert(next, head?.revision ?? null, true)
          kept.push(next)
          changed ||= next !== athlete
          continue
        }
        // Was die löschende Seite noch nicht gelesen hatte, hat dort niemand gesehen: das geht nicht still mit.
        const by = head ? knownAtDeletion(head.device_id) : null
        const unseen = by ? Object.values(base.series[id] ?? {}).some(([at, shared]) => shared !== GONE && at > by.revision) || healthAfter(id, by.health) : head?.deleted_at != null && newestEntry(athlete) > head.deleted_at
        // Verglichen mit derselben Regel, nach der der gemeinsame Stand entstand.
        const mine = known?.sensitive ? athlete : athleteWithoutSensitive(athlete)
        const untouched =
          known !== undefined
            ? changedInDocument(mine, known.items).length === 0 &&
              !holdsDisputed(mine, known.items) &&
              unsentDays(mine, base.series[id] ?? {}).length === 0 &&
              reconcileSeries(mine, [], base.series[id] ?? {}, [], { full: false, purgedThrough: 0 }).pushes.length === 0
            : legacy?.base[id] !== undefined && legacy.base[id] === this.legacyPrint(athlete) && !this.legacyChanged(athlete, legacy)
        // Nach langer Abwesenheit ist im eigenen Konto niemand Bekanntes mehr: Gelöscht und geräumt sieht dann genauso aus wie
        // eine halbe Kontolöschung oder ein Verlust auf dem Server (`wiped`). Das entscheidet ein Mensch, für jede Person bis zur Antwort.
        const emptied = !head && mineHere && (!survived || base.conflicts.some((c) => c.area === 'person' && c.id === id && !c.mineGone))
        if (untouched && !unseen && !emptied) {
          // Zurückgehaltenes und was das Gerät nie verlässt, stand dort nie: es geht nicht still mit. Fehlt auch der Grabstein,
          // sagt niemand, dass jemand sie gelöscht hat: Dann bleibt alles in der Sicherung.
          const rest = !head && mineHere ? unsentOnly({ ...store, athletes: [athlete], testDays: [] }, null) : onlyHere(store, athlete, mine)
          const print = rest ? fingerprint(athlete) : ''
          if (rest && !readUnsent(this.me).some((c) => c.deleted?.id === id && c.deleted.print === print)) {
            leaving.push({ deleted: { id, name: athlete.name || athlete.profile.firstName, print }, ...rest })
            stay()
            continue
          }
          delete base.documents[id]
          delete base.series[id]
          deletions = remark(deletions, 'person', [id], [], head?.deleted_at ?? now)
          changed = true
          continue
        }
        // Dort gelöscht, hier geändert: das entscheidet ein Mensch.
        const asked = base.conflicts.find((c) => c.area === 'person' && c.id === id && !c.mineGone)
        const stranger = asked ? asked.stranger : head && !seen && !(athlete.uid && athlete.uid === head.person_uid)
        conflicts.push({ athleteId: id, area: 'person', id, fields: [], theirs: null, mineGone: false, markN: 0, revision: head?.revision ?? null, ...(stranger ? { stranger: true as const } : {}) })
        stay()
        continue
      }

      if (!head) {
        // Für den Server neu — auch, wenn er den Athleten verloren hat.
        delete base.documents[id]
        base.series[id] = {}
        // Ist das Konto schon in einem Team, trägt sie dort vielleicht längst eine Kennung, von einem anderen Gerät: Die eigene erste Person bleibt hier ohne, bis es feststeht (`rootSelf`).
        const open = this.leaving && id === FIRST && this.uid === this.me
        const next = withUid(withSeries(athlete, { first: false }), open ? (athlete.uid ?? null) : uidFor(athlete))
        insert(next, null, false)
        kept.push(next)
        changed ||= next !== athlete
        continue
      }

      if (head.schema_version > CURRENT_SCHEMA_VERSION) {
        this.newer = true
        conflicts.push(...previous.filter((c) => c.athleteId === id))
        kept.push(athlete)
        continue
      }

      // Einträge fehlen dort samt Grabstein: Ehe sie auch hier gehen, liegen sie in einer Sicherung.
      const rows = rowsOf(id)
      const purged: { area: ListArea; entry: Entry }[] = known && mineHere && rows.full ? this.purgedRows(athlete, rows.rows, purgedThrough) : []
      // Von der ausgelieferten App, und dort fehlt Einzelnes ohne Grabstein: gelöscht und geräumt, oder nie gesendet (eingespielt).
      // Das weiss nur ein Mensch. Gesichert wird es vorher, und bis zur Antwort bleibt es hier und geht nicht hinauf.
      const absent = new Set<string>()
      if (!known && legacy && mineHere && purgedThrough > 0 && state.lastSyncedAt != null)
        for (const m of this.olderMissing(athlete, legacy.seen[id] === undefined || this.legacyKnew(legacy, head) ? undefined : contents.get(id), rows.rows, state.lastSyncedAt).missing) {
          absent.add(`${m.area}/${idOf(m.area, m.entry)}`)
          purged.push(m)
        }
      if (purged.length > 0) {
        const print = fingerprint([id, purged])
        if (!readUnsent(this.me).some((c) => c.print === print)) {
          const rest = [...DOC_AREAS, ...SERIES_AREAS].reduce((a, area) => withList(a, area, purged.filter((p) => p.area === area).map((p) => p.entry)), { ...emptyAthlete(id), name: athlete.name, isSelf: athlete.isSelf, createdAt: athlete.createdAt })
          leaving.push({ print, data: { ...store, athletes: [rest], testDays: [], deletions: [], activeAthleteId: id }, count: purged.length })
          conflicts.push(...previous.filter((c) => c.athleteId === id))
          kept.push(athlete)
          partial = repeat = true
          continue
        }
      }

      // Das Zurückholen ist erledigt; eine spätere Löschung anderswo gilt wieder.
      if (deletions.some((m) => m.area === 'person' && m.id === id && !m.gone)) deletions = deletions.filter((m) => !(m.area === 'person' && m.id === id))

      const content = contents.get(id)
      let next = athlete
      let embedded: StoredAthlete | null = null
      /*
       * Unlesbar: am Dokument nichts anfassen, nichts überschreiben. Das Training
       * liegt in eigenen Zeilen und gleicht weiter ab — jede Zeile wird nur einmal
       * geholt, übergangen fehlte sie hier auf Dauer.
       */
      const leave = () => {
        this.unreadable = true
        conflicts.push(...previous.filter((c) => c.athleteId === id && !(known && (SERIES_AREAS as readonly string[]).includes(c.area))))
        const rest = known ? withSeries(athlete, { first: false, reread }) : athlete
        kept.push(rest)
        changed ||= rest !== athlete
      }
      if (content) {
        const theirs = readRemote(content.document, head.schema_version)
        if (!theirs) {
          leave()
          continue
        }
        if (carriesSeries(content.document)) embedded = theirs
        const remote = this.shape(theirs)
        const mine = this.shape(athlete)
        let items: Record<string, Shared> | undefined = known?.items
        if (!items && legacy) {
          if (this.legacyKnew(legacy, head)) items = sharedDocument(remote)
          else if (legacy.base[id] !== undefined && legacy.base[id] === this.legacyPrint(athlete)) items = sharedDocument(mine)
        }
        // Selbst gesendet, nur die Antwort ging verloren: gemeinsam ist, was davon dort steht.
        const sent = base.sent[id]?.document
        if (sent) items = learnedDocument(remote, items, sent, known !== undefined && known.revision !== content.revision)
        if (known?.revision !== content.revision) this.settle(id)
        const merged = mergeDocuments(mine, remote, items, { trustAbsence: head.schema_version < 51 && items !== undefined, absent })
        let local = adoptRemote(athlete, merged.local, this.withSensitive)
        if (this.rule === 'strip') local = adoptRemote(withoutMarked(theirs, athlete), local, false)
        next = { ...local, diary: athlete.diary, tage: athlete.tage, workouts: athlete.workouts, decisions: athlete.decisions, meals: athlete.meals, activities: athlete.activities, health: athlete.health, peakWeeks: athlete.peakWeeks }
        if (sameDocument(stripSeries(next), stripSeries(athlete))) next = athlete
        // Beim Zurückhalten geht mit, was dort schon steht; beim Räumen gerade nicht.
        const document = this.rule === 'hold' ? this.toDocument(keepHidden(theirs, merged.server)) : this.documentOf(merged.server)
        const differs = !sameDocument(document, content.document) || head.schema_version < CURRENT_SCHEMA_VERSION
        // Fangnetz: Was hier entstanden ist und niemand mehr lesen könnte, wird weder gespeichert noch gesendet.
        if ((next !== athlete && !parseAthlete(stripSeries(next))) || (differs && !parseAthlete(document))) {
          leave()
          continue
        }
        conflicts.push(...merged.conflicts)
        if (next !== athlete) this.pulled += 1
        const print = fingerprint(this.documentOf(next))
        base.documents[id] = { revision: content.revision, items: merged.base, mine: differs ? '' : print, sensitive: this.withSensitive }
        const from = this.rule === 'hold' && !sameDocument(this.toDocument(theirs), this.documentOf(theirs)) ? originOf(content.device_id) : undefined
        if (differs) documents.push({ id, document, from, expected: content.revision, revive: false, items: withOpen(sharedDocument(this.shape(merged.server)), merged.server, merged.conflicts), mine: print })
      } else {
        // Nichts gelesen, weil sich nichts geändert hatte. Hat sich INZWISCHEN
        // hier etwas geändert, ist es im nächsten Lauf dran.
        conflicts.push(...previous.filter((c) => c.athleteId === id && !(SERIES_AREAS as readonly string[]).includes(c.area)))
      }
      const final = withUid(withSeries(next, { first: known === undefined, reread, embedded, absent }), head.person_uid)
      kept.push(final)
      changed ||= final !== athlete
    }

    // --- Athleten, die dieses Gerät nicht hat ---
    const local = new Set(kept.map((a) => a.id))
    let arrived = false
    for (const [id, head] of heads) {
      if (local.has(id) || replaced.has(id)) continue
      if (id in pending) {
        if (head.deleted_at) {
          delete pending[id]
          continue
        }
        // Nach einem Bestandswechsel steht nur noch die Vormerkung da; die Gesundheitszeilen räumt, wer die Marke sieht.
        if (!deletions.some((m) => m.area === 'person' && m.id === id && m.gone)) deletions = remark(deletions, 'person', [id], [], pending[id])
        const known = base.documents[id]
        const { rows } = rowsOf(id)
        const upTo = known?.confirmed ?? known?.revision
        // Wer es dort geschrieben hat, sagt nichts: gekannt ist, was so im gemeinsamen Stand steht oder von hier gesendet wurde.
        const sent = base.sent[id]
        const document = contents.get(id)
        const theirs = document && known ? readRemote(document.document, head.schema_version) : null
        const seenSoFar = theirs && known ? ((sent?.document && learnedDocument(this.shape(theirs), known.items, sent.document, known.revision !== head.revision)) ?? known.items) : null
        // Eine unbeantwortete Frage heisst: Die dortige Fassung hat hier niemand angenommen. Mit der ganzen Person geht sie nur nach einer Antwort.
        const documentSeen = known
          ? known.confirmed != null && head.revision <= known.confirmed || (seenSoFar !== null ? !holdsDisputed(this.shape(theirs!), seenSoFar) && (head.revision <= upTo! || changedInDocument(this.shape(theirs!), seenSoFar).length === 0) : head.revision <= upTo!)
          : legacy != null && this.legacyKnew(legacy, head)
        const read = new Map(this.readRows(id, rows).rows.map((r) => [`${r.area}/${r.id}`, r]))
        const rowsSeen = rows.every((r) => {
          if (known?.confirmed != null) return r.revision <= known.confirmed
          const key = `${AREA_OF[r.kind]}/${r.entry_id}`
          const now = read.get(key)
          // Auch hier: offene Fragen, im Tagebuch an den Listen des Tages zu erkennen.
          if (known && now?.value && (isOpen(base.series[id]?.[key]?.[1]) || disputed(only(now.lists ?? {}, this.visible)).length > 0)) return false
          if (known) return base.series[id]?.[key]?.[0] === r.revision || r.deleted_at != null || (read.get(key)?.value != null && this.isAsSent(read.get(key)!, sent?.series?.[key]))
          return legacy?.seriesSyncedAt != null && r.updated_at <= legacy.seriesSyncedAt
        })
        const health = input.health.get(id) ?? NOTHING
        const healthKnown = health.unknown === '' || health.unknown === known?.confirmedHealth
        // Mit der Person gingen auch die aufgehobenen Eingaben: nur, wenn jemand davon weiss.
        const aside = input.aside.filter((r) => r.athlete_id === id).map((r) => r.id)
        const answered = aside.filter((held) => known?.confirmedHeld?.includes(held) || base.settling[held])
        const given = (contents.get(id)?.document as { name?: unknown } | undefined)?.name
        const name = typeof given === 'string' ? given : ''
        if (documentSeen && rowsSeen && healthKnown && answered.length === aside.length) tombstones.push({ id, at: pending[id], expected: head.revision, health: known?.confirmedHealth, held: answered, name })
        else conflicts.push({ athleteId: id, area: 'person', id, fields: [], theirs: { id, name }, mineGone: true, markN: 0, revision: Math.max(head.revision, ...rows.map((r) => r.revision)), health: health.unknown, ...(aside.length > 0 ? { held: aside } : {}) })
        continue
      }
      if (head.deleted_at) {
        delete base.documents[id]
        delete base.series[id]
        deletions = remark(deletions, 'person', deletions.some((m) => m.area === 'person' && m.id === id && m.gone) ? [] : [id], [], head.deleted_at)
        continue
      }
      if (head.schema_version > CURRENT_SCHEMA_VERSION) {
        this.newer = true
        continue
      }
      const content = contents.get(id)
      const theirs = content ? readRemote(content.document, head.schema_version) : null
      if (!content || !theirs) {
        if (!content) repeat = true
        else this.unreadable = true
        continue
      }
      delete base.series[id]
      base.documents[id] = { revision: content.revision, items: sharedDocument(this.shape(theirs)), mine: '', sensitive: this.withSensitive }
      // Ohne Einwilligung kommen gesundheitsnahe Angaben gar nicht erst auf
      // dieses Gerät — ausser beim Räumen: danach stünden sie nirgends mehr.
      const strip = this.rule === 'strip'
      const arriving = strip ? theirs : this.shape(theirs)
      // Was hier vor einem Bestandswechsel gelöscht wurde, bleibt es: der Gesundheitsabgleich trägt es nach.
      let athlete: StoredAthlete = { ...arriving, deletions: [...arriving.deletions, ...leftMarks(this.me, id)], diary: [], tage: {}, workouts: [], decisions: [], meals: [] }
      // Gewicht und Termine aus dem Einstieg gehen mit, wo das Konto nichts hat.
      const setup = yielding.get(id)
      if (setup) {
        yielding.delete(id)
        const days = new Set(arriving.biometrics.map((b) => b.measuredOn))
        const dates = new Set(theirs.assessments.map((a) => a.id))
        athlete = {
          ...athlete,
          biometrics: [...arriving.biometrics, ...setup.biometrics.filter((b) => !days.has(b.measuredOn))].sort((x, y) => y.measuredOn.localeCompare(x.measuredOn)),
          assessments: [...theirs.assessments, ...setup.assessments.filter((a) => !dates.has(a.id))],
        }
      }
      athlete = withSeries(withUid(athlete, head.person_uid), { first: false, embedded: carriesSeries(content.document) ? theirs : null })
      base.documents[id].mine = setup || strip ? '' : fingerprint(this.documentOf(athlete))
      if (strip) repeat = true
      deletions = remark(deletions, 'person', [], [id], now)
      kept.push(athlete)
      arrived = true
      changed = true
      this.pulled += 1
      if (setup && (setup.biometrics.length > 0 || setup.assessments.length > 0)) repeat = true
    }
    for (const id of Object.keys(pending)) if (!heads.has(id)) delete pending[id]
    for (const id of Object.keys(base.documents)) if (!heads.has(id) && !kept.some((a) => a.id === id)) delete base.documents[id]
    for (const id of Object.keys(base.series)) if (!base.documents[id] && !kept.some((a) => a.id === id)) delete base.series[id]

    // Ein leerer Platzhalter weicht, sobald echte Athleten kommen — sonst
    // stünde neben dem Teambestand ein namenloser.
    let athletes = store.athletes.flatMap((a) => kept.find((k) => k.id === a.id) ?? (yielding.has(a.id) && !arrived ? [a] : []))
    athletes.push(...kept.filter((k) => !store.athletes.some((a) => a.id === k.id)))
    // Ein Bestand ohne Athleten ist nicht darstellbar: dann ein leerer.
    if (athletes.length === 0) athletes = [emptyAthlete()]
    const aside = this.readHeld(input.aside)
    const waiting = askHeld(athletes, aside, conflicts, base.settling, blocked)
    conflicts.push(...waiting.conflicts)
    for (const row of waiting.same) base.settling[row.id] = { athleteId: row.athleteId, key: heldKey(row) }
    // Hat ein anderes Gerät den Vermerk schon erledigt, gilt die Antwort hier, bis sie im Konto steht (`push`).
    for (const id of Object.keys(base.settling)) if (!input.aside.some((r) => r.id === id) && !athletes.some((a) => a.id === base.settling[id].athleteId)) delete base.settling[id]
    const asked = new Set([...Object.keys(base.settling), ...conflicts.flatMap((c) => c.held ?? [])])
    base.waiting = aside.filter((r) => !asked.has(r.id)).map((r) => ({ athleteId: r.athleteId, area: r.area, id: r.entryId, entry: r.value }))
    for (const id of Object.keys(base.ownerOnly)) if (!(id in pending) || conflicts.some((c) => c.area === 'person' && c.id === id)) delete base.ownerOnly[id]
    const stores = changed || deletions !== stored.deletions || athletes.length !== store.athletes.length
    const sends = documents.length > 0 || tombstones.length > 0 || series.size > 0 || embedded.size > 0
    if ((stores || sends) && !state.halfway) writeSyncState({ ...readSyncState(), halfway: true })
    base.conflicts = conflicts
    for (const id of Object.keys(base.sent)) if (!base.documents[id] && !kept.some((a) => a.id === id)) delete base.sent[id]
    for (const d of documents) (base.sent[d.id] ??= {}).document = d.items
    for (const [id, pushes] of series) {
      const sent = ((base.sent[id] ??= {}).series ??= {})
      for (const p of pushes) if (!p.value || p.shared != null) sent[`${p.area}/${p.id}`] = p.value ? p.shared! : GONE
    }
    this.readTo = input.delta.reduce((max, r) => Math.max(max, r.revision), Math.max(input.revision, base.cursor ?? 0))
    if (partial) base.cursor = null
    else if (base.cursor != null || !repeat) base.cursor = this.readTo
    if (stores) {
      const activeAthleteId = athletes.some((a) => a.id === store.activeAthleteId) ? store.activeAthleteId : nextActive(athletes, store.role)
      // Nicht dauerhaft gespeichert (Speicher voll): dann darf der gemeinsame
      // Stand nicht behaupten, dieses Gerät habe die neuen Einträge.
      announceSyncBase(base, { athletes, deletions })
      if (this.uid !== this.me) dropWrongSelf(athletes)
      const put = () => this.target.write({ ...store, athletes, activeAthleteId, deletions })
      if (!put()) {
        // Vielleicht fehlt der Platz nur, weil der Vermerk ihn braucht: Er hilft, nötig ist er nicht.
        dropAnnounced()
        if (!put()) {
          // Abgewiesen, weil hier gerade ein anderes Konto einzieht: das ist kein voller Speicher.
          this.check()
          this.target.write(stored)
          throw new StorageFull()
        }
      }
      if (arrived) dropLeftMarks(this.me, athletes.map((a) => a.id))
    }
    const written = this.target.read()

    let fits = writeSyncBase(base)
    if (!fits) {
      dropAnnounced()
      // Reicht der Platz nur ohne den Vermerk, was unterwegs ist, dann ohne: auch er hilft nur.
      fits = writeSyncBase(base) || writeSyncBase({ ...base, sent: {}, waiting: [] })
    }
    if (!fits) {
      // Und umgekehrt: ohne gemeinsamen Stand gälte das Geholte als hier entstanden.
      if (written !== stored) this.target.write(stored)
      throw new StorageFull()
    }
    if (stores) dropAnnounced()
    this.unsure = false
    writeSyncState({ ...readSyncState(), pool: this.uid, deleted: { ...adopted, ...stillPending(readSyncState().deleted, state.deleted, pending) }, conflicts: this.counts().conflicts, halfway: sends })
    followRenamedAthletes(stored.athletes, written.athletes, this.renamed, this.uid === this.me)
    return { documents, tombstones, series, embedded, leaving, repeat }
  }

  /**
   * Zwei verschiedene Personen unter einer Kennung trennen.
   *
   * Jeder frische Bestand beginnt mit `athlete-1`. Trifft so ein Athlet auf
   * einen anderen gleichen Namens — im Bestand eines Teams, oder auf den
   * Grabstein eines früher gelöschten —, bekommt der hiesige eine neue Kennung.
   * Sonst flössen die Messwerte zweier Menschen zusammen.
   */
  private separate(store: StoredData, heads: Map<string, DocumentHead>, contents: Map<string, DocumentRow>, legacy: LegacyState | null): StoredData {
    const known = readSyncState()
    /** Eben mitgenommen und noch unter der Kennung, die im Team vielleicht jemand anderem gehört. */
    const carried = this.uid !== this.me && known.self === FIRST && !this.base.documents[FIRST]
    if (carried && known.selfUid && store.athletes.some((a) => a.id === FIRST && a.uid !== known.selfUid)) store = { ...store, athletes: store.athletes.map((a) => (a.id === FIRST ? withUid(a, known.selfUid) : a)) }
    // Was ihr eigenes Konto über sie weiss, gehört auch ins Team. Belegt ist sie durch die Personenkennung.
    const mine = this.uid !== this.me && known.self && known.selfUid ? store.athletes.find((a) => a.id === known.self && a.uid === known.selfUid) : undefined
    if (mine && known.born.some((at) => !birthsOf(mine).includes(at))) store = { ...store, athletes: store.athletes.map((a) => (a === mine ? { ...a, ...joinBirths(a, known.born) } : a)) }
    const renamed = (this.renamed = new Map<string, string>())
    // Schon einmal mitgenommen: Dann heisst sie wieder wie damals und steht nicht zweimal da.
    const again = contents.get(this.earlier) && !store.athletes.some((a) => a.id === this.earlier) ? this.earlier : ''
    /** Ein anderes Gerät war schneller und hat sie unter einer anderen Kennung eingetragen: belegt nur durch dieselbe Personenkennung. */
    const elsewhere = (a: StoredAthlete): string | undefined => {
      const there = a.uid ? [...heads.values()].find((h) => h.athlete_id !== a.id && !h.deleted_at && h.person_uid === a.uid)?.athlete_id : undefined
      return there === undefined || store.athletes.some((x) => x.id === there) || [...renamed.values()].includes(there) ? undefined : there
    }
    for (const a of store.athletes) {
      const head = heads.get(a.id)
      if (this.base.documents[a.id] || legacy?.seen[a.id] !== undefined || isBlankPlaceholder(a)) continue
      if (store.deletions.some((m) => m.area === 'person' && m.id === a.id)) continue
      if (!head) {
        const there = elsewhere(a)
        if (there) renamed.set(a.id, there)
        continue
      }
      // Wer eine andere Personenkennung trägt, steht nicht unter dieser: Dieses Gerät kann seinen gemeinsamen Stand verloren haben, und die Kennung ist
      // neu vergeben. Trägt die Zeile keine, trennen im eigenen Konto die Anlagezeitpunkte nur, wer dort schon einmal stand. Alle anderen gelten dort als dieselbe Person.
      const other = head.deleted_at
        ? a.createdAt > head.deleted_at || isSomeoneElse(a, head.person_uid, [])
        : this.uid !== this.me
          ? bornAnew(a, head, contents.get(a.id)) || (carried && a.id === FIRST && (!a.uid || a.uid !== head.person_uid))
          : (a.uid !== undefined && head.person_uid !== undefined && isSomeoneElse(a, head.person_uid, birthsIn(contents.get(a.id)?.document))) || namedOther(a, contents.get(a.id)?.document)
      if (other) renamed.set(a.id, elsewhere(a) ?? ((a.id === FIRST && again) || newId()))
    }
    if (renamed.size === 0) return store
    // Vor dem Bestand festgehalten: Unter ihrer alten Kennung steht hier gleich jemand anderes.
    const { self } = readSyncState()
    const own = (self && renamed.get(self)) || (store.athletes.some((a) => a.id === self) ? undefined : renamed.get(FIRST))
    if (own && this.uid !== this.me && self) writeSyncState({ ...readSyncState(), self: own })
    return relabel(store, renamed)
  }

  // --- Schreiben --------------------------------------------------------------------------

  /**
   * Eine Person dort als gelöscht vermerken, wenn ihr Dokument noch auf `expected` steht. `false`: tut es nicht.
   *
   * Der Server prüft Dokument, Zeitreihen und Gesundheitszeilen in EINEM Zug (`delete_person`). Vorher galt die Bedingung
   * nur dem Dokument: Was zwischen dem letzten Nachsehen und dem Löschen ankam, ging mit. Kennt der Server die Funktion
   * noch nicht, bleibt es dabei. `direct`: ohne sie, für eine abgewiesene App-Fassung (`entombUnread`).
   */
  private async entomb({ id, at, expected, held, name }: PushPlan['tombstones'][number], health: HealthSeen, direct = false): Promise<boolean> {
    const { base } = this
    this.check()
    const by = deletedBy(this.device, this.readTo, health.upTo)
    // Im Team löscht eine Person nur der Inhaber, in der Teamverwaltung. Der Server setzt das auch selbst durch (`owner_only`).
    let done = this.uid !== this.me ? 'owner' as const : direct || !Number.isFinite(this.readTo) ? null : await this.deletePerson(id, expected, health, by, held)
    if (done === 'owner') {
      // Kein Fehler und nichts, was dieses Gerät noch tun könnte: Die Löschung bleibt vorgemerkt, alles andere geht weiter.
      base.ownerOnly[id] = name
      this.save()
      return true
    }
    if (done == null) {
      this.check()
      const { data, error } = await this.supabase
        .from('athlete_documents')
        .update({ deleted_at: at, device_id: by })
        .eq('owner_id', this.uid)
        .eq('athlete_id', id)
        .eq('revision', expected)
        .select('revision')
        .maybeSingle()
      if (error) throw new Interrupted()
      done = data != null
    }
    if (!done) return false
    delete base.documents[id]
    delete base.series[id]
    this.save()
    const { [id]: _done, ...deleted } = readSyncState().deleted
    writeSyncState({ ...readSyncState(), deleted })
    this.pushed += 1
    return true
  }

  /**
   * `null`: der Server kennt die Funktion noch nicht. `owner`: Im Team hat der Inhaber Gesundheitsangaben zu dieser Person.
   * Zu sehen sind sie hier nicht, also kann sie auch niemand hier bestätigen; endgültig löschen kann nur er.
   */
  private async deletePerson(id: string, expected: number, health: HealthSeen, by: string, held: string[], again = true): Promise<boolean | null | 'owner'> {
    if (this.withoutDeletePerson) return null
    // Gesundheitszeilen hängen am eigenen Konto: Im Bestand eines Teams sind die des Inhabers hier nicht zu sehen.
    const known = this.uid === this.me ? health.rows : []
    const { data, error } = await this.supabase.rpc('delete_person', { p_owner: this.uid, p_athlete_id: id, p_expected: expected, p_seen: this.readTo, p_health: known, p_device: by })
    if (error?.code === 'PGRST202') {
      this.withoutDeletePerson = true
      return null
    }
    if (error) throw new Interrupted()
    // Alles andere («conflict», «gone», «same») klärt der nächste Durchgang: Er liest neu und fragt, wo es nötig ist.
    const { status, why } = (data ?? {}) as { status?: unknown; why?: unknown }
    if (status === 'owner_only' || (status === 'conflict' && why === 'health' && this.uid !== this.me)) return 'owner'
    // Nach allem, was dort aufgehoben ist, wurde gefragt: Dann geht es mit der Person. Kam etwas dazu, fragt der nächste Durchgang.
    if (status === 'conflict' && why === 'held' && again && held.length > 0) {
      if ((await this.heldRows(id)).some((r) => !held.includes(r.id))) return false
      await this.dropHeld(held)
      return this.deletePerson(id, expected, health, by, held, false)
    }
    return status === 'ok'
  }

  /**
   * Der Server weist diese Fassung ab (426): Er gibt nichts mehr heraus und nimmt nur noch Löschungen. Eine Löschung darf
   * nicht liegen bleiben, bis jemand die App erneuert, aber auch nichts mitnehmen, was hier niemand kennt. Das sagt der
   * Zähler, der lesbar bleibt: Jede Zeile bekommt genau eine Nummer. Ist seit dem letzten Lesen jede Nummer von hier
   * vergeben, hat niemand sonst etwas geschrieben. Sonst wartet die Löschung und wird nach dem Erneuern verglichen oder gefragt.
   */
  async entombUnread(): Promise<void> {
    const { base } = this
    const waiting = Object.entries(readSyncState().deleted).filter(([id]) => {
      const known = base.documents[id]
      return known && !known.skipped && !this.rereads(id) && !base.conflicts.some((c) => c.athleteId === id) && !this.target.read().athletes.some((a) => a.id === id)
    })
    if (this.unsure || base.cursor == null || waiting.length === 0) return
    const { data, error } = await this.supabase.from('sync_revisions').select('revision, purged_through').eq('owner_id', this.uid).maybeSingle()
    if (error || !data) return
    const upTo = Number(data.revision)
    const mine = new Set([...Object.values(base.documents).map((d) => d.revision), ...Object.values(base.series).flatMap((rows) => Object.values(rows).map(([revision]) => revision))])
    for (let r = base.cursor + 1; r <= upTo; r++) if (!mine.has(r)) return
    if (Number(data.purged_through) > base.cursor) return
    this.readTo = upTo
    for (const [id, at] of waiting) {
      const known = base.documents[id]
      const health = await this.healthOf(id)
      if ((await this.heldRows(id)).some((r) => !known.confirmedHeld?.includes(r.id) && !base.settling[r.id])) continue
      if (health.unknown === '' || health.unknown === known.confirmedHealth) await this.entomb({ id, at, expected: known.revision, held: [], name: '' }, health, true)
    }
  }

  /** `false`: jemand war schneller, der Lauf beginnt von vorn. */
  private async push(plan: PushPlan): Promise<boolean> {
    const { base, supabase, uid } = this
    let clean = true
    const missed = new Set<string>()
    this.tried.clear()

    for (const t of plan.tombstones) {
      // Der Grabstein leert auch die Zeilen: unmittelbar davor noch einmal nachsehen, ob inzwischen jemand etwas
      // eingetragen hat. Was danach noch ankommt, sieht der Server (`delete_person`). Dann fragt der nächste Durchgang.
      const health = await this.healthOf(t.id)
      if ((await this.rowsAfter(this.readTo, [t.id])).some((r) => !r.deleted_at) || (health.unknown !== '' && health.unknown !== t.health)) {
        clean = false
        continue
      }
      if (!(await this.entomb(t, health))) clean = false
    }

    // Zeitreihen aus einem alten Dokument zuerst in ihre Zeilen: das neue trägt sie nicht mehr.
    for (const [id, old] of plan.embedded) if (!(await this.pushSeries(id, plan.series.get(id) ?? [], old))) clean = false

    for (const d of plan.documents) {
      this.check()
      this.tried.add(d.id)
      const payload = { owner_id: uid, athlete_id: d.id, schema_version: CURRENT_SCHEMA_VERSION, document: d.document, device_id: writtenBy(this.device, d.from), ...(d.revive ? { deleted_at: null } : {}), ...(d.uid && d.expected == null && !this.withoutUid ? { person_uid: d.uid } : {}) }
      const table = supabase.from('athlete_documents')
      /*
       * Vergleich-und-Setze: die Bedingung «Revision wie gesehen» steht IN der
       * Abfrage. Eine Prüfung davor und ein Schreiben danach wären zwei
       * Vorgänge, und dazwischen passt genau der fremde Schreibvorgang, den es
       * zu verhindern gilt.
       */
      const { data, error } =
        d.expected == null
          ? await table.insert(payload).select('revision').maybeSingle()
          : await table.update(payload).eq('owner_id', uid).eq('athlete_id', d.id).eq('revision', d.expected).select('revision').maybeSingle()
      // Ein Doppelschlüssel heisst: ein anderes Gerät war schneller. Jeder
      // andere Fehler (Netz, Server) ist ein Abbruch.
      const { code, hint } = (error ?? {}) as { code?: string; hint?: string }
      // Ein Mitglied hat die Person ausgeleert: Das nimmt der Server nur vom Inhaber. Hier bleibt es offen
      // vorgemerkt, bis wieder etwas dasteht; die anderen Personen gleichen weiter ab.
      if (hint === 'owner_only') {
        this.settle(d.id)
        missed.add(d.id)
        continue
      }
      // Diese eine Person passt dem Server nicht (Wert oder Bedingung): Ihre Änderung bleibt hier und offen, die übrigen gleichen weiter ab.
      if (code !== '23505' && /^2[23]\w{3}$/.test(code ?? '')) {
        this.settle(d.id)
        clean = false
        missed.add(d.id)
        continue
      }
      if (error && code !== '23505' && code !== REFUSED) throw new Interrupted()
      this.settle(d.id)
      // Oder ihre Personenkennung steht dort schon an einer anderen Zeile. Beim Einfügen sieht das der nächste Lauf (`uidFor`), beim Zurückholen entscheidet ein Mensch.
      const twice = code === '23505' && d.expected != null && !this.refused.has(d.id)
      if (twice) {
        this.refused.add(d.id)
        base.conflicts = [...base.conflicts.filter((c) => c.area !== 'person' || c.id !== d.id), { athleteId: d.id, area: 'person', id: d.id, fields: [], theirs: null, mineGone: false, markN: 0, revision: null, stranger: true }]
      }
      // Der Server hält sie für geräumt: Das entscheidet ein Mensch, die anderen Personen gleichen weiter ab.
      if (code === REFUSED) this.refused.add(d.id)
      if (code === REFUSED && !base.conflicts.some((c) => c.area === 'person' && c.id === d.id)) base.conflicts.push({ athleteId: d.id, area: 'person', id: d.id, fields: [], theirs: null, mineGone: false, markN: 0, revision: null })
      if (error || !data) {
        clean = false
        missed.add(d.id)
        continue
      }
      base.documents[d.id] = { revision: Number((data as { revision: number }).revision), items: d.items, mine: d.mine, sensitive: this.withSensitive }
      this.save()
      this.pushed += 1
    }

    for (const [athleteId, pushes] of plan.series) {
      // Ohne Dokument keine Zeilen: ein zweites Gerät holte einen Athleten ohne Profil.
      if (plan.embedded.has(athleteId)) continue
      if (missed.has(athleteId) && !base.documents[athleteId]) {
        for (const p of pushes) this.settle(athleteId, `${p.area}/${p.id}`)
        continue
      }
      if (!(await this.pushSeries(athleteId, pushes))) clean = false
    }
    // Zuletzt, und je Vermerk erst, wenn die Antwort im Konto steht: Bis dahin ist er die einzige Ablage der anderen Fassung.
    const waits = new Set(Object.values(base.settling).map((s) => s.athleteId))
    const athletes = this.target.read().athletes.flatMap((a) => (waits.has(a.id) ? [this.shape(a)] : []))
    const done = Object.keys(base.settling).filter((id) => heldIsDone(base.settling[id], athletes, base.series, base.conflicts))
    if (done.length > 0) {
      await this.dropHeld(done)
      for (const id of done) delete base.settling[id]
      this.save()
    }
    return clean
  }

  /**
   * Nachsehen, was im Konto noch gesundheitsnah ist, und es entfernen. `true`:
   * bestätigt, dort steht nichts mehr davon.
   *
   *   'all'   nach dem Räumen: alles bis zum Lesestand dieses Laufs — auch, was
   *           er nicht anfassen konnte, weil jemand entscheiden muss. Später
   *           Geschriebenes hat jemand mit gültiger Einwilligung eingetragen.
   *   'mine'  Nachzügler: ein anderes Gerät hat schon geräumt, während dieses
   *           noch mit Einwilligung schrieb. Nur, was von DIESEM Gerät stammt,
   *           auch wenn es seither ein anderes mitgenommen hat.
   */
  async sweep(what: 'all' | 'mine'): Promise<boolean> {
    const upTo = this.readTo
    const due = (row: { device_id: string | null; revision: number; deleted_at: string | null }) => !row.deleted_at && (what === 'mine' ? originOf(row.device_id) === this.device : Number(row.revision) <= upTo)
    let clean = true
    const contents = await this.documents((await this.heads()).filter(due).map((h) => h.athlete_id))
    for (const [id, content] of contents) {
      if (!due(content)) continue
      const athlete = readRemote(content.document, content.schema_version)
      if (!athlete) {
        // Unlesbar: ob dort etwas steht, weiss niemand.
        clean = false
        continue
      }
      if (sameDocument(this.toDocument(athlete), this.documentOf(athlete))) continue
      this.check()
      const { data, error } = await this.supabase
        .from('athlete_documents')
        .update({ document: this.documentOf(athlete), schema_version: CURRENT_SCHEMA_VERSION, device_id: this.device })
        .eq('owner_id', this.uid)
        .eq('athlete_id', id)
        .eq('revision', content.revision)
        .select('revision')
        .maybeSingle()
      if (error) throw new Interrupted()
      if (!data) clean = false
    }
    const byAthlete = new Map<string, SeriesRow[]>()
    for (const r of (await this.rowsAfter(0)).filter(due)) byAthlete.set(r.athlete_id, [...(byAthlete.get(r.athlete_id) ?? []), r])
    for (const [id, list] of byAthlete) {
      const { rows, held } = this.readRows(id, list)
      if (held.size > 0) clean = false
      const left = rows.filter((r) => (r.raw && canonicalJson(r.raw) !== canonicalJson(r.value)) || Object.keys(hiddenLists(r.lists ?? {})).length > 0)
      if (left.length === 0) continue
      const done = await this.pushSeries(id, left.map((r) => {
        if (r.area !== 'diary') return { area: r.area, id: r.id, value: r.value, expected: r.revision, shared: sharedOf(r.area, r.value!) }
        const lists = only(r.lists!, this.visible)
        return { area: r.area, id: r.id, value: { ...r.value, [LISTS]: lists }, expected: r.revision, shared: dayStamp(r.day!, lists) }
      }))
      if (!done) clean = false
    }
    return clean
  }

  private async pushSeries(athleteId: string, pushes: SeriesPush[], embedded?: StoredAthlete): Promise<boolean> {
    const { base, supabase, uid } = this
    let clean = true
    const known = (base.series[athleteId] ??= {})
    const out: HeldPush[] = this.rule === 'hold' ? await this.withHidden(athleteId, pushes, embedded) : pushes
    for (const batch of batches(out)) {
      this.check()
      for (const p of batch) this.tried.add(`${athleteId}/${p.area}/${p.id}`)
      if (batch.some((p) => p.again)) clean = false
      const { data, error } = await supabase.rpc('push_series', {
        p_owner: uid,
        p_rows: batch.map((p) => ({
          athlete_id: athleteId,
          kind: KIND_OF[p.area],
          entry_id: p.id,
          deleted: p.value == null,
          ...(p.value ? { day: String(p.area === 'decisions' ? p.value.decidedOn : p.value.day), payload: p.value } : {}),
          expected: p.expected,
          device_id: writtenBy(this.device, p.from),
          schema_version: CURRENT_SCHEMA_VERSION,
        })),
      })
      if (error || !Array.isArray(data) || data.length !== batch.length) throw new Interrupted()
      ;(data as { status: string; revision: number | null }[]).forEach((answer, i) => {
        const p = batch[i]
        const key = `${p.area}/${p.id}`
        this.settle(athleteId, key)
        if (answer.status === 'ok' || answer.status === 'same') {
          // Schon gelöscht, aber nicht in der Fassung, die hier bekannt war: das war jemand anders. Noch einmal lesen und vergleichen.
          if (!p.value && answer.status === 'same' && answer.revision != null && answer.revision !== p.expected) {
            clean = false
            base.cursor = null
          } else if (p.shared == null || answer.revision == null) delete known[key]
          else known[key] = [Number(answer.revision), p.shared]
          // Eine offene Frage hält fest, was dort steht. Das ist ab jetzt dies: Verglichen mit der Fassung von vorher, fehlte
          // darin, was eben dazukam — und mit der Antwort ginge es dort wieder weg, als hätte es jemand geleert.
          const { theirs } = p
          if (theirs) base.conflicts = base.conflicts.map((c) => (c.athleteId === athleteId && c.area === p.area && c.id === p.id ? { ...c, theirs, revision: Number(answer.revision) } : c))
          if (answer.status === 'ok') this.seriesPushed += 1
          return
        }
        clean = false
        // Liegt die fremde Zeile schon hinter dem Lesestand, käme sie nicht noch einmal.
        if (answer.status === 'gone' || (answer.revision != null && base.cursor != null && answer.revision <= base.cursor)) base.cursor = null
      })
      // Ohne gemeinsamen Stand (`sweep` vor dem ersten Vergleich) nichts festhalten: ein halber gälte dem
      // Lauf danach als ganzer, und was hier gelöscht wurde, käme ohne Frage zurück.
      if (!this.unsure) this.save()
    }
    return clean
  }

  /**
   * Was dieses Gerät nicht sehen darf, geht unverändert mit zurück: vor dem
   * Schreiben die Zeile holen, wie sie dort steht, und ihre gesundheitsnahen
   * Angaben übernehmen, beim Tagebuch samt ihren Listen. Eine zweite Zeile
   * desselben Tages geht erst, wenn auch das in der bleibenden steht. Eine
   * gelöschte Entscheidung geht mit allem, was daran hängt. Geschrieben
   * wird gegen die gelesene Revision — ist sie nicht die erwartete, sagt der
   * Server Nein und der Lauf beginnt von vorn.
   */
  private async withHidden(athleteId: string, pushes: SeriesPush[], embedded: StoredAthlete | undefined): Promise<HeldPush[]> {
    const ids = [...new Set(pushes.filter((p) => hides(p.area)).flatMap((p) => (p.into ? [p.id, p.into] : [p.id])))]
    if (ids.length === 0) return pushes
    const there = new Map<string, RawRow>()
    const locked = new Set<string>()
    for (const group of idGroups(ids)) {
      const { data, error } = await this.supabase
        .from('athlete_series')
        .select(SERIES_COLUMNS)
        .eq('owner_id', this.uid)
        .eq('athlete_id', athleteId)
        .in('kind', HIDING.map((area) => KIND_OF[area]))
        .in('entry_id', group)
      if (error || !data) throw new Interrupted()
      const { rows, held } = this.readRows(athleteId, data as SeriesRow[])
      for (const r of rows) there.set(`${r.area}/${r.id}`, r)
      for (const key of held) locked.add(key)
    }
    return pushes.flatMap((p) => {
      if (!hides(p.area)) return p
      const key = `${p.area}/${p.id}`
      if (locked.has(key)) return []
      const row = there.get(key)
      if (p.area === 'diary') return this.withHiddenDay(p, row, p.into === undefined ? undefined : there.get(`diary/${p.into}`))
      const { expected } = p
      let raw = row?.raw
      // Eine unerwartete Fassung: der Server lehnt ab, verglichen wird im nächsten Durchgang.
      if (raw && expected !== row!.revision) return p
      raw ??= embedded && entriesOf(embedded, p.area).get(p.id)
      if (!raw) return p
      const from = row?.raw && canonicalJson(row.raw) !== canonicalJson(row.value) ? row.from : undefined
      return p.value ? { ...p, from, value: withPrivateDecision(p.value as unknown as Decision, raw as unknown as Decision) as unknown as Entry } : p
    })
  }

  /** Dasselbe für einen Tag im Tagebuch. `into`: die Zeile, die statt dieser bleibt. */
  private withHiddenDay(p: SeriesPush, row: RawRow | undefined, into: RawRow | undefined): HeldPush | [] {
    // Eine unerwartete Fassung: der Server lehnt ab, verglichen wird im nächsten Durchgang.
    if (row && p.expected !== row.revision) return p
    const own = hiddenLists(row?.lists ?? {})
    if (p.value) {
      const hidden = union(own, p.hidden ?? {})
      if (Object.keys(hidden).length === 0) return p
      return { ...p, from: Object.keys(own).length > 0 ? row!.from : undefined, value: withHiddenLists(p.value, hidden, row?.raw) }
    }
    if (Object.keys(own).length === 0) return p
    // Ohne die bleibende Zeile geht diese nicht: Hier steht etwas, das dieses Gerät nicht führt.
    if (!into?.value) return []
    const kept = hiddenLists(into.lists ?? {})
    const all = union(kept, own)
    if (listsHash(all) === listsHash(kept)) return p
    const lists = only(into.lists!, this.visible)
    return { area: 'diary', id: into.id, expected: into.revision, shared: dayStamp(into.day!, lists), from: Object.keys(kept).length > 0 ? into.from : row!.from, value: withHiddenLists({ ...into.value, [LISTS]: lists }, all, into.raw), again: true }
  }

  /** Welche Felder des Tagebuchs dieses Gerät senden und vergleichen darf. */
  private readonly visible = (key: string): boolean => this.withSensitive || !isSensitiveKey(key)

  /** Ob dort steht, was dieses Gerät zuletzt gesendet hat. */
  private isAsSent(row: RawRow, sent: Shared | undefined): boolean {
    return row.area === 'diary' && typeof sent === 'string' ? sent === dayStamp(row.day!, only(row.lists!, this.visible)) : isShared(row.area, row.value!, sent)
  }

  // --- Zeilen lesen ----------------------------------------------------------------------------

  /** Zeilen prüfen wie jeden fremden Stand. Was diese Fassung nicht versteht, bleibt liegen. */
  private readRows(athleteId: string, rows: SeriesRow[]): { rows: RawRow[]; held: Set<string> } {
    const out: RawRow[] = []
    const held = new Set<string>()
    const live = new Map<number, SeriesRow[]>()
    for (const r of rows) {
      const area = AREA_OF[r.kind]
      if (!area) continue
      const revision = Number(r.revision)
      if (r.deleted_at) out.push({ area, id: r.entry_id, revision, value: null, ...(r.day ? { day: r.day } : {}), own: writerOf(r.device_id) === this.device })
      else if (r.schema_version > CURRENT_SCHEMA_VERSION) {
        held.add(`${area}/${r.entry_id}`)
        this.newer = true
      } else {
        // 0 = von einer App vor den Revisionen; ihr Stand war höchstens 50.
        const version = r.schema_version || 50
        live.set(version, [...(live.get(version) ?? []), r])
      }
    }
    for (const [version, group] of live) {
      const shell: Entry = { id: athleteId, profile: {}, createdAt: new Date(0).toISOString() }
      for (const area of SERIES_AREAS) shell[area] = group.filter((r) => AREA_OF[r.kind] === area).map((r) => r.payload)
      const { athlete } = readAthlete(shell, version)
      for (const r of group) {
        const area = AREA_OF[r.kind]
        const value = athlete && entriesOf(athlete, area).get(r.entry_id)
        // Die Listen stehen nur in der rohen Zeile; `readAthlete` kennt sie nicht.
        const lists = value && area === 'diary' ? parseDayLists(listsOfRow(r.payload as Entry, this.uid, Number(r.revision))) : undefined
        if (value && lists !== null) out.push({ area, ...(lists ? { lists, day: String(value.day) } : {}), id: r.entry_id, revision: Number(r.revision), value: this.shapeEntry(area, value), own: writerOf(r.device_id) === this.device, ...(hides(area) && !this.withSensitive ? { raw: value, from: originOf(r.device_id) } : {}) })
        else {
          held.add(`${area}/${r.entry_id}`)
          this.unreadable = true
        }
      }
    }
    return { rows: out, held }
  }

  /** Aufgehobene Eingaben prüfen wie jede Zeile. Was sich nicht lesen lässt, bleibt liegen; was hier nicht ganz zu zeigen ist, sagt es (`partly`). */
  private readHeld(rows: HeldRow[]): HeldEntry[] {
    return rows.flatMap((r) => {
      const area = heldArea(r.kind)
      if (!area) return []
      const { athlete } = readAthlete({ id: r.athlete_id, profile: {}, createdAt: new Date(0).toISOString(), [area]: [r.payload] }, HELD_VERSION)
      const value = athlete && entriesOf(athlete, area).get(r.entry_id)
      if (!value) {
        this.unreadable = true
        return []
      }
      const shown = this.shapeEntry(area, value)
      return [{ id: r.id, athleteId: r.athlete_id, area, entryId: r.entry_id, value: shown, ...(canonicalJson(shown) === canonicalJson(value) ? {} : { partly: true as const }) }]
    })
  }

  private shapeEntry(area: SeriesArea, value: Entry): Entry {
    if (this.withSensitive || !hides(area)) return value
    return listOf(this.shape(withList(emptyAthlete(), area, [value])), area)[0]
  }

  // --- Übergang vom Abgleich vor den Revisionen ---------------------------------------------------

  /**
   * Kannte dieses Gerät den Stand, der dort steht? `seen` allein sagt es nicht: «Diesen Bestand hochladen» vermerkte in der
   * ausgelieferten App den fremden Zeitstempel, ohne den Inhalt zu holen. Kam das Schreiben danach nicht an, gälte jeder
   * Unterschied als eigene, neuere Änderung. Jene App schrieb jedes Dokument, das sie holte, im selben Lauf zurück: Was sie
   * wirklich kannte, trägt ihre Gerätekennung, und zwar als Schreiber: Als blosse Herkunft (`Schreiber<Herkunft`) steht sie auch
   * an Fassungen, die ein anderes Gerät geändert hat. Spätere Fassungen legten den Fingerabdruck `base` dazu.
   */
  private legacyKnew(legacy: LegacyState, head: DocumentHead): boolean {
    const id = head.athlete_id
    return legacy.seen[id] === head.updated_at && (legacy.base[id] !== undefined || writerOf(head.device_id) === this.device)
  }

  private legacyPrint(athlete: StoredAthlete): string {
    // Damals blieb ein Körperwert auch dann stehen, wenn ohne die zurückgehaltenen Angaben nichts übrig war,
    // und die Merkstände der Hinweise gingen ungefiltert mit.
    const then = this.withSensitive ? athlete : { ...this.shape(athlete), insightState: athlete.insightState, biometrics: athlete.biometrics.map((b) => ({ ...b, bodyFatPercent: null, restingHr: null })) }
    const { deletions: _new, ...document } = stripSeries(then)
    return fingerprint(document)
  }

  private legacyChanged(athlete: StoredAthlete, legacy: LegacyState): boolean {
    return SERIES_AREAS.some((area) => listOf(athlete, area).some((e) => legacy.seriesPushedAt == null || String(e.updatedAt ?? '') > legacy.seriesPushedAt))
  }

  /**
   * Ein letztes Mal nach der Uhr — nur um zu erkennen, welche Seite seit dem
   * letzten alten Abgleich NICHT geändert hat. Haben beide, entscheidet auch
   * hier ein Mensch.
   *
   * Die ausgelieferte Fassung (ohne `seriesPushedAt`) hat nicht hinterlassen, was sie kannte: Ihr Lesestand liegt auch
   * hinter Zeilen, die ein anderes Gerät mitten in ihren Lauf schrieb und die sie nie geholt hat. Belegt ist dort nur,
   * was sie selbst zuletzt schrieb. Alles andere, das verschieden ist, wird gefragt.
   */
  private legacySeries(own: StoredAthlete, raw: SeriesRow[], read: ReadRow[], legacy: LegacyState, lastSyncedAt: string | null): SeriesBase {
    const stamps = new Map(raw.map((r) => [`${AREA_OF[r.kind]}/${r.entry_id}`, r.updated_at]))
    const marked = new Set(legacy.deletedEntries.map((e) => `${AREA_OF[e.kind]}/${e.entry_id}`))
    const out: SeriesBase = {}
    const shaped = this.shape(own)
    // Beides die Uhr dieses Geräts. Was während des letzten Laufs eingetragen wurde, kann er schon ausgelassen haben.
    const untouchedSince = lastSyncedAt ? new Date(Date.parse(lastSyncedAt) - LEGACY_RUN_MS).toISOString() : ''
    for (const row of read) {
      const key = `${row.area}/${row.id}`
      const mine = entriesOf(shaped, row.area).get(row.id)
      const hereSame = mine && legacy.seriesPushedAt != null && String(mine.updatedAt ?? '') <= legacy.seriesPushedAt
      const thereSame = legacy.seriesSyncedAt != null && (stamps.get(key) ?? '') <= legacy.seriesSyncedAt
      // Die Revision -1 gibt es nicht: die Zeile gilt damit als neu gelesen.
      const told = legacy.seriesPushedAt != null || marked.has(key) || row.own
      if (hereSame) out[key] = [-1, sharedOf(row.area, mine)]
      else if (thereSame && row.value && told && (mine || marked.has(key))) out[key] = [-1, sharedOf(row.area, row.value)]
      else if (mine && row.value && !told) out[key] = [-1, sharedAsFarAsKnown(row.area, mine, row.value, !thereSame && String(mine.updatedAt ?? '') < untouchedSince)]
    }
    return out
  }
}

/*
 * Wer eine Zeile schreibt, ohne ihre gesundheitsnahen Angaben senden zu dürfen, gibt sie unverändert mit zurück. Damit stammen
 * sie nicht von ihm. Bei der Gerätekennung steht dann auch, von wem (`Schreiber<Herkunft`): Sonst fände dieses Gerät nach einem
 * Widerruf nicht mehr, was von ihm dort liegt.
 */
const writtenBy = (device: string, from?: string): string => (from && from !== device ? `${device}<${from}` : device)
const writerOf = (by: string | null): string => (by ?? '').split('<')[0]
const originOf = (by: string | null): string => (by ?? '').split('<').at(-1)!

/*
 * Ein Grabstein sagt, bis zu welcher Revision die löschende Seite gelesen hatte,
 * und bis zu welchem Zeitpunkt sie die verschlüsselten Zeilen kannte.
 * Zwischen ihrem letzten Lesen und dem Grabstein liegt eine Anfrage; trägt ein
 * anderes Gerät genau dann etwas ein, leert der Server auch das. Jenes Gerät hat
 * es noch und fragt — wissen kann es das nur von hier. Der Vermerk steht bei der
 * Gerätekennung, weil der Server das Dokument eines Grabsteins leert.
 */
const deletedBy = (device: string, readTo: number, health: string): string => (Number.isFinite(readTo) ? `${device}#${readTo}#${health}` : device)
/** `null`: eine ältere App hat gelöscht, sie sagt es nicht. */
function knownAtDeletion(by: string): { revision: number; health: string } | null {
  const [, revision, health = ''] = by.split('#')
  return revision ? { revision: Number(revision), health } : null
}
/** Wann an diesem Athleten zuletzt etwas eingetragen wurde (Geräteuhr); reicht, wo es nichts Genaueres gibt. */
function newestEntry(athlete: StoredAthlete): string {
  return [...SERIES_AREAS, ...LOCAL_AREAS].flatMap((area) => listOf(athlete, area).map((e) => String(e.updatedAt ?? e.createdAt ?? ''))).reduce((a, b) => (a > b ? a : b), '')
}

/** Eine gelesene Zeile; ohne Einwilligung in {@link HIDING} zusätzlich, wie sie wirklich dort steht. */
interface RawRow extends ReadRow {
  /** Tagebuch: die Listen, mit allem, was dort steht. */
  lists?: DayLists
  raw?: Entry
  /** Von welchem Gerät `raw` stammt. */
  from?: string
}

/** `from`: von wem die zurückgehaltenen Angaben stammen. `again`: Danach ist noch etwas zu tun, der Lauf beginnt von vorn. */
type HeldPush = SeriesPush & { from?: string; again?: boolean }

/** Ein Stand vom Server ohne das, was auf diesem Gerät ausdrücklich gelöscht ist. */
function withoutMarked(theirs: StoredAthlete, own: StoredAthlete): StoredAthlete {
  const gone = new Set(own.deletions.filter((m) => m.gone).map((m) => `${m.area}/${m.id}`))
  return {
    ...theirs,
    diary: [],
    biometrics: theirs.biometrics.filter((b) => !gone.has(`biometrics/${b.measuredOn}`)),
    observations: theirs.observations.filter((o) => !gone.has(`observations/${o.id}`)),
  }
}

/** Das Dokument einer Serverzeile, oder `null`, wenn diese Fassung es nicht vollständig lesen kann. */
function readRemote(document: unknown, version: number): StoredAthlete | null {
  /*
   * Ein Bestand aus einer NEUEREN App-Fassung wird nicht angefasst. Ihn
   * herunterzurechnen hiesse, Felder wegzuwerfen, die diese Fassung nicht
   * kennt — und das wäre ein Datenverlust auf dem Server, den niemand
   * bemerkt.
   */
  if (version > CURRENT_SCHEMA_VERSION) return null
  // Geprüft, nicht geglaubt: ältere Fassungen angehoben, fehlende Felder mit Vorgaben.
  const { athlete, quarantine } = readAthlete(document, version)
  // Unlesbares nicht übernehmen: das nächste Schreiben löschte es auch auf dem Server.
  return quarantine.length > 0 ? null : athlete
}

/** Strittige Datensätze haben keinen gemeinsamen Stand, auch nach dem Schreiben nicht. */
function withOpen(items: Record<string, Shared>, server: StoredAthlete, conflicts: Conflict[]): Record<string, Shared> {
  for (const c of conflicts) {
    const key = `${c.area}/${c.id}`
    const value = c.area === 'profile' ? (server.profile as unknown as Entry) : c.area === 'athlete' ? (server as unknown as Entry) : entriesOf(server, c.area as ListArea).get(c.id)
    items[key] = value ? sharedOf(c.area, value, c.fields.length > 0 ? c.fields : [OPEN]) : OPEN
  }
  return items
}

/** Vormerkungen am Ende: was der Lauf erledigt hat, fällt weg; was währenddessen dazukam, bleibt. */
function stillPending(now: Record<string, string>, atStart: Record<string, string>, left: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(now).filter(([id]) => !(id in atStart) || id in left))
}

/** Kennungen auf Anfragen verteilen; eine Kennung mit Umlauten oder Schriftzeichen zählt mehrfach. */
function idGroups(ids: string[], most = 100): string[][] {
  const out: string[][] = []
  let chars = 0
  for (const id of ids) {
    // Kodiert, dazu Komma und Anführungszeichen (je drei Zeichen).
    const size = new URLSearchParams([['', id]]).toString().length + 8
    if (out.length === 0 || out[out.length - 1].length >= most || chars + size > ID_CHARS) {
      out.push([])
      chars = 0
    }
    out[out.length - 1].push(id)
    chars += size
  }
  return out
}

function batches<T extends SeriesPush>(pushes: T[]): T[][] {
  const out: T[][] = []
  let chars = 0
  for (const p of pushes) {
    const size = p.value ? canonicalJson(p.value).length : 100
    if (out.length === 0 || out[out.length - 1].length >= PUSH_ROWS || chars + size > PUSH_CHARS) {
      out.push([])
      chars = 0
    }
    out[out.length - 1].push(p)
    chars += size
  }
  return out
}

// --- Offene Änderungen ---------------------------------------------------------------------

/**
 * Wie viele Datensätze dieses Gerät noch nicht übertragen hat. Aus dem
 * Unterschied zum gemeinsamen Stand gezählt, nicht aus einer Liste: die Zahl
 * stimmt auch nach einem Absturz.
 */
export function countPending(store: StoredData): number {
  const base = readSyncBase()
  let count = Object.keys(readSyncState().deleted).length
  for (const raw of store.athletes) {
    if (isBlankPlaceholder(raw)) continue
    // Verglichen mit derselben Regel, nach der der gemeinsame Stand entstand.
    const known = base?.documents[raw.id]
    if (!known && isDemoOnly(raw)) continue
    const athlete = (known ? known.sensitive : readSensitiveMode() === 'with') ? raw : athleteWithoutSensitive(raw)
    count += unsentKeys(athlete, base)?.length ?? 1 + SERIES_AREAS.reduce((n, area) => n + listOf(athlete, area).length, 0)
  }
  return count
}

// --- Entscheidungen --------------------------------------------------------------------------

export function readConflicts(): Conflict[] {
  return readSyncBase()?.conflicts ?? []
}

/** Der hiesige Datensatz zu einem Konflikt. */
export function mineOf(store: StoredData, c: Conflict): Entry | undefined {
  const athlete = store.athletes.find((a) => a.id === c.athleteId)
  if (!athlete) return undefined
  if (c.area === 'person') return athlete as unknown as Entry
  if (c.area === 'profile') return athlete.profile as unknown as Entry
  if (c.area === 'athlete') return athlete as unknown as Entry
  if (c.area === 'diary' && c.day) return athlete.diary.find((e) => e.day === c.day) as unknown as Entry | undefined
  return entriesOf(athlete, c.area).get(c.id)
}

/**
 * Einen Konflikt entscheiden.
 *
 * Geschrieben wird hier nur auf dem Gerät; hoch geht das Ergebnis mit dem
 * nächsten Abgleich, wieder nur gegen den Stand, der hier entschieden wurde.
 * Kommt bis dahin eine weitere fremde Änderung, fragt er noch einmal. Ohne
 * Netz möglich. `false`: nicht entschieden. Wirft {@link SyncHeld}.
 */
export async function resolveConflict(target: SyncTarget, conflict: Pick<Conflict, 'athleteId' | 'area' | 'id'>, choice: Choice): Promise<boolean> {
  return withSyncLock(() => asRun(async () => {
    // Fehlt die Person dort ohne Vermerk, ist das hier womöglich ihre einzige Kopie: Erst liegt sie in einer Sicherung, dann geht sie.
    const alone = choice === 'theirs' && conflict.area === 'person' && readSyncBase()?.conflicts.some((c) => conflictKey(c) === conflictKey(conflict) && !c.mineGone && c.revision === null)
    if (!alone) return decideConflict(target, conflict, choice)
    if (isWriteLocked() || storeIsForeign()) return false
    const [user, store] = [storedUser()?.id, target.read()]
    const rest = unsentOnly({ ...store, athletes: store.athletes.filter((a) => a.id === conflict.id), testDays: [] }, null)
    if (!user || !rest) return decideConflict(target, conflict, choice)
    const at = new Date().toISOString()
    const kept = await keepUnsent({ at, count: rest.count, user, owner: printOf(readSyncBase()?.pool ?? user), print: at }, rest.data)
    // Währenddessen hat sich hier etwas geändert: Die Frage bleibt stehen.
    if (kept && storedUser()?.id === user && target.read() === store && decideConflict(target, conflict, choice)) return true
    if (kept) await dropUnsent(at)
    return false
  }))
}

function decideConflict(target: SyncTarget, which: Pick<Conflict, 'athleteId' | 'area' | 'id'>, choice: Choice): boolean {
  // Über den Bestand eines anderen Kontos entscheidet niemand hier.
  if (isWriteLocked() || storeIsForeign()) return false
  const base = readSyncBase()
  const c = base?.conflicts.find((x) => conflictKey(x) === conflictKey(which))
  if (!base || !c) return false
  const store = target.read()
  const finish = (next: StoredData | null): boolean => {
    if (next && !target.write(next)) return false
    base.conflicts = base.conflicts.filter((x) => x !== c)
    if (!writeSyncBase(base)) return false
    writeSyncState({ ...readSyncState(), conflicts: [...new Set(base.conflicts.map((x) => x.athleteId))] })
    return true
  }
  const at = new Date().toISOString()

  if (c.area === 'person') {
    if (c.mineGone) {
      if (choice === 'mine') base.documents[c.id] = { ...base.documents[c.id], revision: c.revision ?? 0, mine: '', items: {}, confirmed: c.revision ?? 0, confirmedHealth: c.health, confirmedHeld: c.held }
      else {
        const { [c.id]: _back, ...deleted } = readSyncState().deleted
        writeSyncState({ ...readSyncState(), deleted })
        delete base.documents[c.id]
        delete base.series[c.id]
      }
      return finish(null)
    }
    delete base.documents[c.id]
    delete base.series[c.id]
    if (choice === 'mine' && c.stranger) {
      // Der Grabstein gehört jemand anderem oder lässt es offen: Sie kommt als eigene Person dazu, ihn belegt niemand neu.
      const id = newId()
      const of = (x: string) => (x === c.id ? id : x)
      const next = { ...store, activeAthleteId: of(store.activeAthleteId), athletes: store.athletes.map((a) => (a.id === c.id ? { ...a, id } : a)), testDays: store.testDays.map((d) => withIds(d, of)) }
      if (!finish(next)) return false
      followRenamedAthletes(store.athletes, target.read().athletes, new Map([[c.id, id]]), base.pool === storedUser()?.id)
      return true
    }
    if (choice === 'mine') {
      // Ausdrücklich behalten: der Grabstein auf dem Server wird überschrieben.
      const known = store.deletions.find((m) => m.area === 'person' && m.id === c.id)
      return finish({ ...store, deletions: [...store.deletions.filter((m) => m !== known), { area: 'person', id: c.id, at, n: (known?.n ?? 0) + 1, gone: false }] })
    }
    const rest = store.athletes.filter((a) => a.id !== c.id)
    const athletes = rest.length > 0 ? rest : [emptyAthlete()]
    return finish({ ...store, athletes, activeAthleteId: athletes.some((a) => a.id === store.activeAthleteId) ? store.activeAthleteId : nextActive(athletes, store.role), deletions: remark(store.deletions, 'person', [c.id], [], at) })
  }

  const index = store.athletes.findIndex((a) => a.id === c.athleteId)
  if (index < 0) return false
  const athlete = store.athletes[index]
  const mine = mineOf(store, c)
  if (choice === 'both' && !canKeepBoth(c, mine)) return false
  // Im Tagebuch löst die Antwort ab, was beim Fragen zu sehen war; der gemeinsame Stand bleibt, wie er ist.
  if (c.area === 'diary' && c.day) {
    const answered = c.held ? (choice === 'mine' ? keepDay : takeHeldDay)(athlete, c, newId(), at) : answerDay(athlete, c, choice, newId(), at)
    if (!answered || (!parseAthlete(answered) && parseAthlete(athlete))) return false
    if (c.held) Object.assign(base.settling, settledBy(c, choice, answered === athlete ? undefined : mine))
    return finish({ ...store, athletes: store.athletes.map((a, i) => (i === index ? answered : a)) })
  }
  const key = `${c.area}/${c.id}`
  const isSeries = (SERIES_AREAS as readonly string[]).includes(c.area)

  // Eine aufgehobene Eingabe steht neben der Zeile: Der gemeinsame Stand bleibt, und der Vermerk geht erst nach der Antwort.
  if (c.held) {
    // Eine eigene Kennung, auch für das Behaltene (unten): Sonst sähe die Fassung für ein drittes Gerät aus wie eine alte.
    if (choice !== 'mine') c.theirs = restamp(c.area, c.theirs!, [], stampId(newId)())
    Object.assign(base.settling, settledBy(c, choice, mine))
  }
  // Der gemeinsame Stand: die dortige Fassung ist gesehen.
  else if (isSeries) {
    const series = (base.series[c.athleteId] ??= {})
    const known = series[key]
    // Steht unter dieser Kennung dort nichts, kam die Fassung unter einer anderen (`syncSeries.ts`): geschrieben wird diese erst noch.
    if (!c.theirs) series[key] = [known?.[0] ?? c.revision ?? 0, GONE]
    else if (known && known[1] !== GONE) series[key] = [known[0], standing(c.area, known[1], c.theirs)!]
  } else {
    const document = base.documents[c.athleteId]
    if (!document) return false
    const shared = settleShared(c, document.items[key])
    if (shared === undefined) delete document.items[key]
    else document.items[key] = shared
    document.mine = ''
  }

  let next = athlete
  const put = (value: Entry | undefined, copy?: Entry) => {
    if (c.area === 'profile') next = { ...next, profile: value as unknown as StoredAthlete['profile'] }
    else if (c.area === 'athlete') next = { ...next, ...(value as Partial<StoredAthlete>) }
    else {
      const area = c.area as ListArea
      const entries = entriesOf(next, area)
      if (value) entries.set(c.id, value)
      else entries.delete(c.id)
      if (copy) entries.set(String(copy.id), copy)
      next = withList(next, area, [...entries.values()])
    }
  }
  const mark = (gone: boolean) => {
    const known = next.deletions.find((m) => m.area === c.area && m.id === c.id)
    const n = Math.max(known?.n ?? 0, c.markN) + (gone && c.markN > (known?.n ?? 0) ? 0 : 1)
    next = { ...next, deletions: [...next.deletions.filter((m) => m !== known), { area: c.area as RecordArea, id: c.id, at, n, gone }] }
  }

  if (choice === 'both') {
    if (c.area === 'athlete') put(enterFields('athlete', mine, { ...mine, notes: [mine?.notes, c.theirs?.notes].filter(Boolean).join('\n\n').slice(0, 4000) }, stampId(newId)))
    else put(mine && restamp(c.area, mine, c.fields, stampId(newId)()), copyOf(c))
  } else if (choice === 'theirs') {
    // Was hier zurückgehalten wird, hat die dortige Fassung nicht: es bleibt.
    put(takeTheirs(c, mine))
    if (!c.theirs) mark(true)
    else if (c.mineGone) mark(false)
    if (!base.documents[c.athleteId]?.sensitive) next = adoptRemote(athlete, next, false)
  } else {
    if (mine && c.area !== 'diary') put(restamp(c.area, mine, c.fields, stampId(newId)()))
    if (!c.theirs) mark(false)
  }

  // Eine Antwort, nach der niemand den Athleten mehr lesen könnte, gilt nicht: die Frage bleibt stehen.
  if (next !== athlete && !parseAthlete(next) && parseAthlete(athlete)) return false
  return finish({ ...store, athletes: store.athletes.map((a, i) => (i === index ? next : a)) })
}

/** Im Team gelöschte Personen, zu denen der Inhaber Gesundheitsangaben hat: Endgültig löschen kann nur er. */
export function waitingForOwner(): { id: string; name: string }[] {
  if (storeIsForeign()) return []
  const { deleted } = readSyncState()
  return Object.entries(readSyncBase()?.ownerOnly ?? {}).flatMap(([id, name]) => (id in deleted ? [{ id, name }] : []))
}

/** Eine solche Löschung zurücknehmen: Der nächste Abgleich holt die Person wieder. `false`: nicht geschehen. Wirft {@link SyncHeld}. */
export async function takeBackDeletion(id: string): Promise<boolean> {
  return withSyncLock(() => asRun(async () => {
    const base = readSyncBase()
    const { [id]: waiting, ...deleted } = readSyncState().deleted
    if (isWriteLocked() || storeIsForeign() || !base || waiting === undefined) return false
    delete base.documents[id]
    delete base.series[id]
    delete base.ownerOnly[id]
    if (!writeSyncBase(base)) return false
    writeSyncState({ ...readSyncState(), deleted })
    return true
  }))
}

/**
 * «Wer bist du in diesem Team?» beantworten; `null`: niemand davon. `false`: Das ging nicht, die Frage bleibt. Wirft {@link SyncHeld}.
 * Eine bestrittene Zuordnung ändert hier niemand selbst: Das prüft der Betreiber. Möglich ist nur, den Einwand zurückzunehmen.
 */
export async function chooseSelf(target: SyncTarget, athleteId: string | null): Promise<boolean> {
  return withSyncLock(() => asRun(async () => {
    const supabase = await getSupabase()
    const me = storedUser()?.id
    const { selfWrong, self } = readSyncState()
    if (selfWrong && athleteId !== self) return false
    return supabase != null && me != null && !storeIsForeign() && answerSelf(supabase, me, target, athleteId)
  }))
}

/** «Das stimmt nicht»: Bis der Betreiber es geprüft hat, ruht der Gesundheitsabgleich. Ohne Netz möglich. Wirft {@link SyncHeld}. */
export async function disputeSelf(): Promise<boolean> {
  return withSyncLock(() => asRun(async () => {
    if (isWriteLocked() || storeIsForeign() || readSyncState().self == null) return false
    writeSyncState({ ...readSyncState(), selfWrong: true })
    return readSyncState().selfWrong
  }))
}
