import { unpackAthletes } from '../src/domain/dayPack'
import { trackDays } from '../src/domain/trackDays'
import { expect, test, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredWorkout } from '../src/lib/store/localStore'
import { canonicalJson } from '../src/domain/fingerprint'
import type { Entry } from '../src/domain/syncRecords'
import { dayFields } from '../src/domain/syncDay'
import { stubSession } from './helpers'
import { clearLists, dayTrigger, type SeriesVersion } from './tagesAusloeser'

/**
 * Gefälschter Server mit Zustand für den Abgleich, den sich mehrere Geräte
 * teilen, und die Geräte dazu. Nur synthetische Daten; keine Anfrage geht nach
 * aussen.
 */

export const USER = '00000000-0000-4000-8000-000000000001'
/** Ein zweites Konto: Trainer im Team von `USER`. */
export const TRAINER = '00000000-0000-4000-8000-000000000003'

export type Row = Record<string, unknown>

/**
 * PostgREST im Kleinen: eq/gt/is/in, order, limit/offset, insert, update,
 * upsert — mit den Revisionen aus 20261222100000_sync_revisions.sql.
 *
 * Eine NACHBILDUNG. Sie belegt die Entscheidungen der App, nicht das Verhalten
 * der Datenbank (RLS, Sperren, Trigger); das prüft nur eine echte.
 */
/** `jsonb` ordnet Schlüssel um — wie der echte Server. */
const reorder = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(reorder) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().reverse().map((k) => [k, reorder((v as Row)[k])])) : v

/**
 * `timestamptz` rechnet in Mikrosekunden und kommt als «…:00.123456+00:00»
 * heraus, ohne Nullen am Ende. Wer einen solchen Zeitpunkt durch ein `Date`
 * schickt, kürzt ihn und trifft die Zeile nicht mehr.
 */
const micros = (at: string): number => Date.parse(at) * 1000 + Number((/\.(\d+)/.exec(at)?.[1] ?? '').padEnd(6, '0').slice(3, 6))
const timestamptz = (us: number): string => {
  const fraction = String(us % 1_000_000).padStart(6, '0').replace(/0+$/, '')
  return `${new Date(Math.floor(us / 1000)).toISOString().slice(0, 19)}${fraction && `.${fraction}`}+00:00`
}
const isTime = (key: string, value: unknown): value is string => /(_at|_withdrawal)$/.test(key) && typeof value === 'string' && !Number.isNaN(Date.parse(value))
const asStored = (row: Row): Row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, isTime(key, value) ? timestamptz(micros(value)) : value]))

export class FakeServer {
  /** Die Daten sind gelöscht, das Anmeldekonto steht noch (`app_metadata.data_deleted`). */
  halfDeleted = false
  documents: Row[] = []
  series: Row[] = []
  consent: Row[] = []
  aiConsent: Row[] = []
  /** Die verschlüsselte Gesundheitsschicht: nur das eigene Konto, auch kein Trainer. */
  health: Row[] = []
  /** Freigaben an Trainer: schreiben darf der Athlet, lesen auch der Trainer. Dessen Verknüpfung prüft die Nachbildung nicht. */
  shares: Row[] = []
  private clock = 0
  revision = 0
  deletedAt: string | null | undefined
  purgedThrough = 0
  /** Schreibvorgänge an Dokumenten und Zeilen, in Reihenfolge. */
  writes: string[] = []
  /** Jede Anfrage an die Daten. */
  calls: string[] = []
  /** Wessen Bestand `my_pool_owner` nennt — für Teams ein anderer als das Konto. */
  poolOwner = USER
  /** Dasselbe je Konto, wenn mehrere Konten mitspielen. */
  pools: Record<string, string> = {}
  /** Als wäre 20261222150000_health_person_tombstone.sql eingespielt: der Grabstein vermerkt die Gesundheitszeilen der Person als gelöscht, mit seinem Zeitpunkt. */
  clearsHealth = false
  /** Als wäre 20261223100000_series_day_lists.sql eingespielt. Massgeblich ist die Migration (`tagesregel-postgres.spec.ts`). */
  dayLists = true
  /** Als wäre `delete_person` eingespielt (Migration B, B1). Massgeblich ist der SQL-Entwurf. `KYDON_OHNE_B=1`: überall ohne. */
  personRpc = !process.env.KYDON_OHNE_B
  /** Als wäre `person_uid` eingespielt. `false`: Die Spalte fehlt. */
  personUid = true
  /** Als wäre Stufe A des Serverschutzes eingespielt: Ein Dokument mit kleinerer Schemanummer als der gespeicherten wird still übergangen. */
  skipsStale = false
  /** Ebenso Stufe A: Was eine alte App an eine Zeile der neuen schreibt, wird daneben aufgehoben (`athlete_series_held`). `false`: Die Tabelle fehlt. */
  holdsStale = false
  held: Row[] = []
  /** Prüfwerte entschiedener Eingaben. Kein Gerät kann sie lesen. */
  settled = new Set<string>()
  /** Als wäre Stufe C eingespielt und der Schreiber gälte als alt: Gesundheitszeilen zu einer Person ohne Dokument werden abgewiesen. */
  healthNeedsDocument = false
  /** Ebenso für neue Dokumente: Personen, die der Server für geräumt hält. */
  readonly purgedPeople = new Set<string>()
  /** Höchstens so viele Zeilen je Antwort, wie beim echten Dienst. */
  maxRows = 1000
  /** Längere Adressen lehnt der Dienst ab — gemessen am lokalen Stack: 200 Kennungen gehen, 250 nicht. */
  maxUrl = 8192
  /** Die längste Adresse, die jemand angefragt hat. */
  longestUrl = 0
  /** Antworten auf Bestellung: die nächste passende Anfrage bekommt diesen Fehler; 'lost' = geschrieben, Antwort verloren. */
  faults: { match: (method: string, url: string) => boolean; status: number | 'lost' }[] = []
  private gate: { match: (method: string, url: string) => boolean; reached: () => void; open: Promise<void> } | null = null

  /** Die Uhr des Dienstes. Bleibt richtig, auch wenn ein Prüffall die des Geräts verstellt. */
  time: () => number = Date.now

  now(): string {
    // Bruchteile, die kein `Date` kennt. Zwei Schreibvorgänge fallen oft in dieselbe Millisekunde.
    this.clock = Math.max(this.time() * 1000 + 457, this.clock + 1)
    return timestamptz(this.clock)
  }

  /** Die nächste passende Anfrage anhalten. `reached` meldet ihr Eintreffen, `release` lässt sie durch. */
  hold(match: (method: string, url: string) => boolean): { reached: Promise<void>; release: () => void } {
    let release!: () => void
    let reached!: () => void
    const open = new Promise<void>((r) => (release = r))
    const arrived = new Promise<void>((r) => (reached = r))
    this.gate = { match, reached, open }
    return { reached: arrived, release }
  }

  /** Jeder Schreibvorgang bekommt die nächste Nummer, wie im Trigger. */
  stamp(row: Row): Row {
    return Object.assign(row, { revision: ++this.revision, updated_at: this.now() })
  }

  /**
   * Eine Zeile schreiben, mit dem Auslöser der Tagesregel. `user`: wer schreibt; `upsert`: der Weg der ausgelieferten App,
   * auf dem der Auslöser zuerst fürs Einfügen läuft, dann fürs Ändern, und sein eigenes Ergebnis bekommt.
   */
  private writeSeries(row: Row, next: Row, user: string, { fresh = false, upsert = false } = {}): Row {
    const version = (r: Row, revision: number): SeriesVersion => ({ payload: r.payload as Entry, deleted: Boolean(r.deleted_at), device: String(r.device_id), revision })
    const old = fresh ? null : version(JSON.parse(JSON.stringify(row)) as Row, Number(row.revision))
    this.stamp(Object.assign(row, next))
    if (row.kind !== 'diary' || !this.dayLists) return row
    const withdrawn = this.consent.some((c) => c.user_id === user && c.withdrawn_at != null)
    const own = row.owner_id === user
    const put = ({ payload, deleted }: { payload: Entry; deleted: boolean }) => Object.assign(row, { payload, deleted_at: deleted ? row.deleted_at : null })
    if (upsert) {
      put(dayTrigger(null, version(row, Number(row.revision)), String(row.owner_id), withdrawn, { own }))
      if (old) this.stamp(row)
    }
    if (!upsert || old) put(dayTrigger(old, version(row, Number(row.revision)), String(row.owner_id), withdrawn, { own, upsert }))
    return row
  }

  /**
   * Stufe A für Zeilen (`stale_series_guard`): Die alte App schreibt an `push_series` vorbei. Trifft sie eine Zeile der neuen,
   * bleibt diese stehen und die Eingabe liegt daneben. `true`: übergangen.
   */
  private holdsBack(row: Row, incoming: Row): boolean {
    if (!this.holdsStale || row.kind === 'diary' || !Number(row.schema_version) || row.deleted_at || incoming.deleted_at) return false
    const content = (r: Row) => canonicalJson({ ...(r.payload as Row), updatedAt: null, day: r.day })
    if (content(row) === content(incoming)) return true
    const print = canonicalJson([row.owner_id, row.athlete_id, row.kind, row.entry_id, incoming.day, incoming.payload])
    if (this.settled.has(print) || this.held.some((h) => h.print === print)) return true
    this.held.push({ id: `00000000-0000-4000-9000-${String(this.held.length + this.settled.size + 1).padStart(12, '0')}`, owner_id: row.owner_id, athlete_id: row.athlete_id, kind: row.kind, entry_id: row.entry_id, day: incoming.day, payload: JSON.parse(JSON.stringify(incoming.payload)), device_id: incoming.device_id ?? '', held_at: this.now(), print })
    return true
  }

  /** Der Auslöser aus `person_uid`: einmal gesetzt, bleibt sie. Belegt eine ältere App einen Grabstein neu, gilt sie dort als unbekannt. */
  private uidStands(row: Row, body: Row): boolean {
    if (!this.personUid) return true
    const revived = row.deleted_at != null && 'deleted_at' in body && body.deleted_at == null
    if (revived && Number(body.schema_version ?? row.schema_version) < 58 && !('person_uid' in body)) body.person_uid = null
    else if (row.person_uid != null && 'person_uid' in body && body.person_uid !== row.person_uid) return false
    const uid = body.person_uid === undefined ? row.person_uid : body.person_uid
    const lives = ('deleted_at' in body ? body.deleted_at : row.deleted_at) == null
    return !(uid != null && lives && this.documents.some((d) => d !== row && d.owner_id === (row.owner_id ?? body.owner_id) && d.person_uid === uid && !d.deleted_at))
  }

  /** Das Räumen ist vermerkt: Reste, die nur noch in den Listen stehen, gehen (`series_clear_lists`). */
  private clearRest(consent: Row) {
    if (!this.dayLists || consent.withdrawn_at == null || consent.cleared_withdrawal == null || micros(String(consent.withdrawn_at)) !== micros(String(consent.cleared_withdrawal))) return
    for (const r of this.series) {
      if (r.owner_id !== consent.user_id || r.kind !== 'diary' || r.deleted_at) continue
      const payload = clearLists(r.payload as Entry)
      if (payload) this.stamp(Object.assign(r, { payload }))
    }
  }

  /** Zeilen, die ein Prüffall direkt hineinlegt, bekommen ihre Nummer beim ersten Lesen. */
  private number() {
    for (const row of [...this.documents, ...this.series]) {
      if (row.revision != null) continue
      row.revision = ++this.revision
      if (row.schema_version == null) row.schema_version = CURRENT_SCHEMA_VERSION
    }
  }

  /** Ein anderes Gerät löscht den Athleten: Grabstein, Dokument und Zeitreihen leer. */
  bury(id: string, device = 'fremd') {
    this.number()
    const row = this.documents.find((d) => d.athlete_id === id)!
    this.stamp(Object.assign(row, { deleted_at: this.now(), document: {}, device_id: device }))
    for (const r of this.series.filter((r) => r.athlete_id === id)) this.stamp(Object.assign(r, { deleted_at: r.deleted_at ?? row.deleted_at, payload: {} }))
  }

  /** Der Auslöser `athlete_document_tombstone`: ein Grabstein leert Dokument und Zeitreihen. */
  private emptied(row: Row) {
    row.document = {}
    this.held = this.held.filter((h) => h.owner_id !== row.owner_id || h.athlete_id !== row.athlete_id)
    if (this.clearsHealth) for (const r of this.health) if (r.owner_id === row.owner_id && r.athlete_id === row.athlete_id && !r.deleted_at) this.stamp(Object.assign(r, { deleted_at: row.deleted_at }))
    for (const r of this.series.filter((r) => r.athlete_id === row.athlete_id)) this.stamp(Object.assign(r, { deleted_at: r.deleted_at ?? row.deleted_at, payload: {} }))
  }

  /** Wie `delete_person` im SQL-Entwurf: Dokument, Zeitreihen und Gesundheitszeilen in einem Zug geprüft. */
  private deletePerson(b: { p_owner: string; p_athlete_id: string; p_expected: number; p_seen: number; p_health: { id: string; at: string }[] | null; p_device: string }): Row {
    const of = (r: Row) => r.owner_id === b.p_owner && r.athlete_id === b.p_athlete_id
    const doc = this.documents.find(of)
    if (!doc) return { status: 'gone' }
    if (doc.deleted_at) return { status: 'same', revision: doc.revision }
    const conflict = (why: string) => ({ status: 'conflict', why, revision: doc.revision })
    if (doc.revision !== b.p_expected) return conflict('document')
    if (this.series.some((r) => of(r) && !r.deleted_at && Number(r.revision) > b.p_seen)) return conflict('series')
    if (this.held.some(of)) return conflict('held')
    // Mit erhöhten Rechten geprüft (`person_health_unseen`): Im Team zählen auch die Zeilen des Inhabers, die der Löschende nicht sieht.
    if (this.health.some((h) => of(h) && !h.deleted_at && !(b.p_health ?? []).some((k) => k.id === h.entry_id && micros(k.at) === micros(String(h.updated_at))))) return conflict('health')
    this.stamp(Object.assign(doc, { deleted_at: this.now(), device_id: b.p_device }))
    this.writes.push(`document/${doc.athlete_id} gelöscht`)
    this.emptied(doc)
    return { status: 'ok', revision: doc.revision }
  }

  private pushSeries(body: { p_owner: string; p_rows: Row[] }, user: string): Row[] {
    return body.p_rows.map((r) => {
      const deleted = Boolean(r.deleted)
      const row = this.series.find((s) => s.owner_id === body.p_owner && s.athlete_id === r.athlete_id && s.kind === r.kind && s.entry_id === r.entry_id)
      if (row && deleted && row.deleted_at) return { status: 'same', revision: row.revision }
      if (row && !deleted && !row.deleted_at && canonicalJson(row.payload) === canonicalJson(r.payload)) return { status: 'same', revision: row.revision }
      if (!deleted && this.documents.some((d) => d.owner_id === body.p_owner && d.athlete_id === r.athlete_id && d.deleted_at)) return { status: 'gone', revision: null }
      if (!row) {
        if (deleted) return { status: 'same', revision: null }
        if (r.expected != null) return { status: 'gone', revision: null }
        const fresh = this.writeSeries({}, { owner_id: body.p_owner, athlete_id: r.athlete_id, kind: r.kind, entry_id: r.entry_id, day: r.day, payload: r.payload, device_id: r.device_id, schema_version: r.schema_version, deleted_at: null }, user, { fresh: true })
        this.series.push(fresh)
        this.writes.push(`${r.kind}/${r.entry_id}`)
        return { status: 'ok', revision: fresh.revision }
      }
      if (r.expected !== row.revision) return { status: 'conflict', revision: row.revision }
      this.writeSeries(row, { payload: deleted ? {} : r.payload, device_id: r.device_id, schema_version: r.schema_version, deleted_at: deleted ? this.now() : null, ...(deleted ? {} : { day: r.day }) }, user)
      this.writes.push(`${r.kind}/${r.entry_id}${deleted ? ' gelöscht' : ''}`)
      // Derselbe Inhalt steht jetzt in der Zeile: nichts mehr zu entscheiden (`settle_held_series`).
      if (!deleted) this.held = this.held.filter((h) => !(h.athlete_id === r.athlete_id && h.kind === r.kind && h.entry_id === r.entry_id && h.day === r.day && canonicalJson({ ...(h.payload as Row), updatedAt: null }) === canonicalJson({ ...(r.payload as Row), updatedAt: null })))
      return { status: 'ok', revision: row.revision }
    })
  }

  live(kind: string): Row[] {
    return this.series.filter((r) => r.kind === kind && !r.deleted_at)
  }

  /** Tagebuchzeilen, in denen etwas steht: Ein gelöschter Tag bleibt als leere Zeile, damit jedes Gerät weiss, was abgelöst ist. */
  days(): Row[] {
    return this.live('diary').filter((r) => dayFields(r.payload as Entry).size > 0)
  }

  /** Wie `can_use_pool`: der eigene Bestand immer, ein fremder nur als Trainer seines Teams. */
  private mayUse(user: string, owner: unknown): boolean {
    return owner === user || owner === (this.pools[user] ?? this.poolOwner)
  }

  async attach(context: BrowserContext | Page, user = USER) {
    await context.route('**/*.supabase.co/**', (route) => this.handle(route, user))
  }

  protected async handle(route: Route, user: string) {
    const req = route.request()
    const url = new URL(req.url())
    const method = req.method()
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const gate = this.gate
    if (gate?.match(method, req.url())) {
      this.gate = null
      gate.reached()
      await gate.open
    }
    const path = url.pathname
    this.longestUrl = Math.max(this.longestUrl, req.url().length)
    if (req.url().length > this.maxUrl) return route.fulfill({ status: 414, contentType: 'text/html', body: '<html><head><title>414 Request-URI Too Large</title></head></html>' })
    const at = this.faults.findIndex((f) => f.match(method, req.url()))
    const fault = at >= 0 ? this.faults.splice(at, 1)[0].status : null
    if (typeof fault === 'number') return json(fault, { message: 'Fehler im Prüflauf' })
    if (path.endsWith('/auth/v1/token')) return json(200, stubSession(undefined, user))
    if (path.endsWith('/auth/v1/logout')) return route.fulfill({ status: 204 })
    if (path.endsWith('/auth/v1/user')) return json(200, { id: user, email: 'pruef@baseline.test', ...(this.halfDeleted ? { app_metadata: { data_deleted: true } } : {}) })
    // Migration B fehlt, solange ein Fall keinen Zeitpunkt setzt: wie beim echten Dienst «Funktion unbekannt».
    if (path.endsWith('/rest/v1/rpc/my_data_deleted_at')) return this.deletedAt === undefined ? json(404, { code: 'PGRST202', message: 'Funktion fehlt' }) : json(200, this.deletedAt)
    if (path.endsWith('/rest/v1/rpc/my_pool_owner')) return json(200, this.pools[user] ?? this.poolOwner)
    this.calls.push(`${method} ${path.split('/').pop()}`)
    this.number()
    if (path.endsWith('/rest/v1/rpc/push_series')) {
      const body = req.postDataJSON() as { p_owner: string; p_rows: Row[] }
      if (!this.mayUse(user, body.p_owner)) return json(403, { code: '42501', message: 'nicht dein Bestand' })
      const answers = this.pushSeries(body, user)
      return fault === 'lost' ? route.abort('connectionreset') : json(200, answers)
    }
    if (path.endsWith('/rest/v1/rpc/delete_person')) {
      if (!this.personRpc) return json(404, { code: 'PGRST202', message: 'Funktion fehlt' })
      const body = req.postDataJSON() as Parameters<FakeServer['deletePerson']>[0]
      if (body.p_expected == null || body.p_seen == null) return json(400, { code: '22004', message: 'Revision und Lesestand sind Pflicht' })
      if (!this.mayUse(user, body.p_owner)) return json(403, { code: '42501', message: 'nicht dein Bestand' })
      const answer = this.deletePerson(body)
      return fault === 'lost' ? route.abort('connectionreset') : json(200, answer)
    }
    if (path.endsWith('/rest/v1/athlete_series_held') && !this.holdsStale) return json(404, { code: 'PGRST205', message: "Could not find the table 'public.athlete_series_held' in the schema cache" })
    const table: Row[] | null = path.endsWith('/rest/v1/athlete_series_held') ? this.held : path.endsWith('/rest/v1/sync_revisions') ? [...new Set([user, this.pools[user] ?? this.poolOwner])].map((owner) => ({ owner_id: owner, revision: this.revision, purged_through: this.purgedThrough })) : path.endsWith('/rest/v1/athlete_documents') ? this.documents : path.endsWith('/rest/v1/athlete_series') ? this.series : path.endsWith('/rest/v1/sensitive_consents') ? this.consent : path.endsWith('/rest/v1/ai_consents') ? this.aiConsent : path.endsWith('/rest/v1/health_entries') ? this.health : path.endsWith('/rest/v1/health_shares') ? this.shares : null
    if (!table) return path.includes('/rest/v1/') ? json(200, []) : route.abort()

    const filters = [...url.searchParams].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k))
    // Zeilenschutz: Fremdes fehlt still, wie beim echten Dienst.
    const own = table === this.health || table === this.shares
    if (table === this.documents && !this.personUid) {
      const asks = `${url.searchParams.get('select') ?? ''} ${filters.map(([key]) => key).join(' ')}`.includes('person_uid')
      if (asks) return json(400, { code: '42703', message: 'column athlete_documents.person_uid does not exist' })
    }
    const matches = (row: Row) =>
      (own ? row.owner_id === user || (table === this.shares && method === 'GET' && row.coach_id === user) : row.owner_id === undefined || this.mayUse(user, row.owner_id)) &&
      filters.every(([key, value]) => {
        const [op, ...rest] = value.split('.')
        const arg = rest.join('.')
        // `spalte->>feld`: ein Feld in einer JSON-Spalte, als Text.
        const [column, field] = key.split(/->>?/)
        const there = field ? (row[column] as Row | null)?.[field] : row[key]
        if (isTime(key, there) && ['eq', 'neq', 'gt'].includes(op)) {
          const apart = micros(there) - micros(arg)
          return op === 'eq' ? apart === 0 : op === 'neq' ? apart !== 0 : apart > 0
        }
        if (op === 'eq') return String(there) === arg
        // Text vergleicht die Datenbank nach derselben Regel, nach der sie ihn unten ordnet.
        if (op === 'gt') return typeof row[key] === 'number' ? row[key] > Number(arg) : String(row[key]).localeCompare(arg) > 0
        if (op === 'neq') return String(row[key]) !== arg
        if (op === 'is') return row[key] == null
        if (op === 'in') return arg.slice(1, -1).split(',').map((v) => v.replace(/^"|"$/g, '')).includes(String(row[key]))
        // jsonb @> für eine Liste von Texten; fehlt das Feld, trifft es nicht.
        if (op === 'cs') return Array.isArray(there) && (JSON.parse(arg) as unknown[]).every((v) => (there as unknown[]).includes(v))
        throw new Error(`Filter ${op} nicht nachgebildet`)
      })
    const single = (req.headers()['accept'] ?? '').includes('pgrst.object')
    const answer = (rows: Row[]) => {
      if (fault === 'lost') return route.abort('connectionreset')
      rows = rows.map((row) => reorder(asStored(row))) as Row[]
      if (!single) return json(200, rows)
      return rows.length === 1 ? json(200, rows[0]) : json(406, { code: 'PGRST116', details: 'The result contains 0 rows', message: 'no rows' })
    }

    if (method === 'GET') {
      let rows = table.filter(matches)
      const order = (url.searchParams.get('order') ?? '').split(',').filter(Boolean).map((o) => o.split('.'))
      if (order.length) {
        rows = [...rows].sort((a, b) => {
          for (const [key, dir] of order) {
            const [x, y] = [a[key], b[key]]
            const c = typeof x === 'number' ? x - Number(y) : isTime(key, x) && isTime(key, y) ? micros(x) - micros(y) : String(a[key]).localeCompare(String(b[key]))
            if (c) return dir === 'desc' ? -c : c
          }
          return 0
        })
      }
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Math.min(Number(url.searchParams.get('limit') ?? this.maxRows), this.maxRows)
      // `name:spalte->feld`: ein Feld aus einer JSON-Spalte unter eigenem Namen.
      const named = (url.searchParams.get('select') ?? '').split(',').map((c) => /^\s*(\w+):(\w+)->(\w+)$/.exec(c)?.slice(1) ?? []).filter((c) => c.length > 0)
      rows = rows.slice(offset, offset + limit)
      return answer(named.length === 0 ? rows : rows.map((row) => ({ ...row, ...Object.fromEntries(named.map(([name, column, field]) => [name, (row[column] as Row | null)?.[field] ?? null])) })))
    }

    if (method === 'DELETE') {
      const rows = table.filter(matches)
      for (const row of rows) table.splice(table.indexOf(row), 1)
      if (table === this.held) for (const row of rows) this.settled.add(String(row.print))
      return answer(rows)
    }
    const body = req.postDataJSON() as Row | Row[]
    if (method === 'PATCH') {
      const stale = (row: Row) => this.skipsStale && table === this.documents && Number((body as Row).schema_version) < Number(row.schema_version)
      const rows = table.filter((row) => matches(row) && !stale(row))
      if (table === this.documents && rows.some((row) => !this.uidStands(row, body as Row))) return json(409, { code: '23505', message: 'person_uid' })
      for (const row of rows) {
        // Wie der Auslöser athlete_document_tombstone: ein Grabstein leert Dokument und Zeitreihen.
        const buried = table === this.documents && (body as Row).deleted_at && row.deleted_at !== (body as Row).deleted_at
        if (table === this.series) this.writeSeries(row, body as Row, user)
        else this.stamp(Object.assign(row, body))
        if (table === this.consent) this.clearRest(row)
        if (table === this.documents) this.writes.push(`document/${row.athlete_id}${buried ? ' gelöscht' : ''}`)
        if (!buried) continue
        this.emptied(row)
      }
      return answer(rows)
    }
    if (method === 'POST') {
      const conflict = url.searchParams.get('on_conflict')?.split(',') ?? (table === this.documents ? ['owner_id', 'athlete_id'] : [])
      const written: Row[] = []
      for (const incoming of Array.isArray(body) ? body : [body]) {
        if (own ? incoming.owner_id !== user : incoming.owner_id !== undefined && !this.mayUse(user, incoming.owner_id)) return json(403, { code: '42501', message: 'new row violates row-level security policy' })
        if (table === this.health && this.healthNeedsDocument && !this.documents.some((d) => d.owner_id === incoming.owner_id && d.athlete_id === incoming.athlete_id)) return json(409, { code: 'PT409', message: 'Zu dieser Person gibt es hier kein Dokument' })
        if (table === this.documents && this.purgedPeople.has(String(incoming.athlete_id))) return json(409, { code: 'PT409', message: 'Diese Person wurde hier endgültig gelöscht' })
        const found = table.find((r) => conflict.every((k) => r[k] === incoming[k]))
        if (found && !url.searchParams.get('on_conflict')) return json(409, { code: '23505', message: 'duplicate key' })
        // `on conflict do nothing`: die vorhandene Zeile bleibt, und in der Antwort fehlt sie.
        if (found && (req.headers()['prefer'] ?? '').includes('ignore-duplicates')) continue
        if (found && table === this.series && this.holdsBack(found, incoming)) continue
        if (table === this.documents && !this.uidStands(found ?? {}, incoming)) return json(409, { code: '23505', message: 'person_uid' })
        const row = found ?? { deleted_at: null, ...(table === this.documents && this.personUid ? { person_uid: null } : {}) }
        if (table === this.series) this.writeSeries(row, JSON.parse(JSON.stringify(incoming)) as Row, user, { fresh: !found, upsert: true })
        else this.stamp(Object.assign(row, JSON.parse(JSON.stringify(incoming))))
        if (table === this.consent) this.clearRest(row)
        if (table === this.documents) this.writes.push(`document/${row.athlete_id}`)
        if (!found) table.push(row)
        written.push(row)
      }
      return answer(written)
    }
    return route.abort()
  }
}

// --- Synthetischer Bestand ----------------------------------------------------

export const AT = '2026-12-01T10:00:00.000Z'

export function workout(id: string, title: string): StoredWorkout {
  return {
    id, day: '2026-12-01', title, durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: AT, updatedAt: AT,
    exercises: [{ id: `${id}-e`, exerciseKey: 'back_squat', customName: '', sets: [{ id: `${id}-s`, weightKg: 100, reps: 5, rir: 2 }] }],
  }
}

export function blankStore(): StoredData {
  const store = emptyData()
  store.athletes[0].profile.onboardingCompletedAt = AT
  return store
}

export function filledStore(): StoredData {
  const store = blankStore()
  const a = store.athletes[0]
  a.results = [{
    id: 'r1', testSlug: 'cooper_12min', performedAt: AT, values: { distance_m: 3000 }, metrics: {}, score: 3000,
    bodyWeightKg: 75, ageYears: 30, sex: 'male', assessmentId: null, createdAt: AT,
  } as unknown as StoredAthlete['results'][number]]
  a.workouts = [workout('w1', 'Erste Einheit'), workout('w2', 'Zweite Einheit')]
  const parsed = parseStoredData(JSON.parse(JSON.stringify(store)))
  expect(parsed.report.rejected).toEqual([])
  return parsed.data!
}

// --- Geräte -------------------------------------------------------------------

/**
 * Geräte des vorigen Falls. Playwright schliesst nur Fenster, die es selbst
 * geöffnet hat; bliebe jedes Gerät offen, hielte der Browser nach hundert Fällen
 * den ganzen Speicher.
 */
let used: { test: string; contexts: BrowserContext[] } = { test: '', contexts: [] }

export async function device(browser: Browser, server: FakeServer, store: StoredData, extra: Record<string, string> = {}, user = USER): Promise<{ context: BrowserContext; page: Page }> {
  const { testId, repeatEachIndex, retry } = test.info()
  const now = [testId, repeatEachIndex, retry].join()
  if (used.test !== now) {
    const before = used.contexts
    used = { test: now, contexts: [] }
    await Promise.all(before.map((c) => c.close().catch(() => undefined)))
  }
  const context = await browser.newContext()
  used.contexts.push(context)
  await context.route('**/fonts.g**', (route) => route.abort())
  await server.attach(context, user)
  await context.addInitScript(({ store, session, extra }) => {
    if (sessionStorage.getItem('geraet')) return
    sessionStorage.setItem('geraet', '1')
    localStorage.setItem('kydon.theme', 'dark')
    localStorage.setItem('kydon.locale', 'de')
    localStorage.setItem('kydon.intro', 'off')
    localStorage.setItem('kydon.whatsnew.seen', '9999-12-31')
    localStorage.setItem('kydon.mode', 'own')
    localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
    localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Prueflauf', email: 'pruef@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }))
    localStorage.setItem('kydon.auth', JSON.stringify(session))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, value)
  }, { store, session: stubSession(undefined, user), extra })
  const page = await context.newPage()
  return { context, page }
}

/** Der Bestand auf dem Gerät, die Listen je Tag ausgepackt wie beim Laden in der App (`dayPack.ts`): gepackt versteht sie `trackDays` nicht. */
export async function storeOf(page: Page): Promise<StoredData> {
  const d = JSON.parse(await page.evaluate(() => localStorage.getItem('kydon.data.v1')!)) as StoredData
  return { ...d, athletes: unpackAthletes(d.athletes) as StoredAthlete[] }
}
export const athlete = async (page: Page): Promise<StoredAthlete> => (await storeOf(page)).athletes[0]

export const syncState = (page: Page): Promise<{ lastSyncedAt: string | null; conflicts: string[] }> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.sync.v1') ?? '{"lastSyncedAt":null,"conflicts":[]}'))

/**
 * Seite (neu) laden und warten, bis der automatische Abgleich einmal durch ist.
 * 60 s: Nach 2 s Startpause folgen acht Anfragen nacheinander, unter Last dauert
 * das über 20 s (docs/sync/konflikte-unter-last.md).
 */
export async function syncRun(page: Page, path = '/') {
  const before = page.url() === 'about:blank' ? null : (await syncState(page)).lastSyncedAt
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  // Ein Bestandswechsel leert den Zeitpunkt zwischendurch: das ist noch kein fertiger Lauf.
  await expect.poll(async () => { const at = (await syncState(page)).lastSyncedAt; return at != null && at !== before }, { timeout: 60_000 }).toBe(true)
}

export const doc = (server: FakeServer, id = 'athlete-1') => server.documents.find((d) => d.athlete_id === id)!.document as StoredAthlete

/** Ein anderes Gerät ändert das Dokument. */
export function changeElsewhere(server: FakeServer, patch: (a: StoredAthlete) => Partial<StoredAthlete>, id = 'athlete-1') {
  const row = server.documents.find((d) => d.athlete_id === id)!
  const current = JSON.parse(JSON.stringify(row.document)) as StoredAthlete
  Object.assign(row, { document: { ...current, ...patch(current) }, device_id: 'fremd' })
  server.stamp(row)
}

export function seriesRow(server: FakeServer, payload: { id: string; day: string }, kind = 'workout', athleteId = 'athlete-1'): Row {
  return { owner_id: USER, athlete_id: athleteId, kind, entry_id: payload.id, day: payload.day, payload, device_id: 'fremd', schema_version: CURRENT_SCHEMA_VERSION, updated_at: server.now(), deleted_at: null }
}

/** Eine zweite, unabhängig erfasste Messung: eigener Erfassungszeitpunkt. Sonst gälte sie beim Zusammenführen als Doppel. */
export const withResult = (a: StoredAthlete, id: string): Partial<StoredAthlete> => ({
  results: [...a.results, { ...filledStore().athletes[0].results[0], id, createdAt: new Date(Date.parse(AT) + Number(id.replace(/\D/g, '') || 1) * 1000).toISOString() }],
})

/** Den Bestand auf dem Gerät ändern, wie es eine Handlung in der App täte. */
export async function changeHere(page: Page, patch: (a: StoredAthlete) => Partial<StoredAthlete>) {
  const before = await athlete(page)
  // Wie jede Eingabe in der App: Was sich am Tagebuch ändert, steht je Feld in den Listen.
  const next = trackDays({ ...emptyData(), athletes: [before] }, { ...emptyData(), athletes: [{ ...before, ...patch(structuredClone(before)) }] }, () => crypto.randomUUID()).athletes[0]
  await page.evaluate((a) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0] = a
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, next)
}

/** Abmelden über die Oberfläche, auch wenn dabei etwas zurückbleibt. */
export async function leaveAccount(page: Page) {
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await leaveAnyway(page)
}
/** Nach dem Knopf «Abmelden»: die Rückfrage bestätigen, falls eine kommt. */
export async function leaveAnyway(page: Page) {
  const go = page.getByTestId('sign-out-go')
  const gate = page.getByLabel('E-Mail')
  await expect(go.or(gate).first()).toBeVisible({ timeout: 20_000 })
  if (await go.isVisible()) await go.click()
  await expect(gate).toBeVisible({ timeout: 20_000 })
}

/** Der Platz des angemeldeten Kontos ist eingeräumt. */
export async function settled(page: Page) {
  await expect.poll(async () => {
    const moving = await page.evaluate(() => localStorage.getItem('kydon.moving.v1'))
    // Auf der noch leeren Seite fehlt beides auch: Erst muss etwas zu sehen sein.
    const shown = await page.evaluate(() => (document.getElementById('root')?.innerText ?? '').trim() !== '')
    // Solange das Tor noch steht, hat der Wechsel nicht einmal begonnen.
    return shown && moving == null && (await page.getByLabel('Passwort').count()) === 0 && (await page.getByTestId('settling').count()) === 0
  }, { timeout: 20_000 }).toBe(true)
}

/**
 * Auf diesem Gerät lässt sich kein Bestand beiseitelegen, bis `freimachen` kommt: Der von A liegt B im Weg
 * (`src/lib/store/place.ts`), wie es ohne Platz in IndexedDB ist.
 */
export async function versperren(page: Page) {
  const lock = () => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
      if (localStorage.getItem('versperrt') && String(key).startsWith('parked:')) throw new DOMException('voll', 'QuotaExceededError')
      return put.call(this, value, key)
    }
  }
  await page.context().addInitScript(lock)
  // Vor dem ersten Öffnen gehört `versperrt: '1'` zu den Angaben des Geräts (`device`).
  if (page.url() === 'about:blank') return
  await page.evaluate(lock)
  await page.evaluate(() => localStorage.setItem('versperrt', '1'))
}
export const freimachen = (page: Page) => page.evaluate(() => localStorage.removeItem('versperrt'))

/** Eine Exportdatei im Profil einlesen: es öffnet sich die Vorschau, geändert ist noch nichts. */
export async function openRestore(page: Page, data: StoredData, extra: Record<string, unknown> = {}) {
  await page.locator('input[type=file][aria-label]').first().setInputFiles({
    name: 'kydon-export.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'KYDON_DATA_EXPORT', schemaVersion: data.version, appVersion: 'x', createdAt: AT, data, ...extra })),
  })
  await expect(page.getByTestId('restore')).toBeVisible()
}

export const ids = (list: { id: string }[]) => list.map((e) => e.id).sort()

