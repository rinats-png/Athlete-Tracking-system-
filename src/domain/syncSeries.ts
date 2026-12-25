import type { StoredAthlete } from '@/lib/store/localStore'
import { arrange, entriesOf, hashOf, listOf, markKey, newerMark, packMarks, signatureOf, twinKey, withList, SERIES_AREAS, type DeletionMark, type Entry, type SeriesArea } from './syncRecords'
import { GONE, OPEN, copyOf, decide, isShared, learned, sharedOf, standing, type Conflict, type Shared } from './syncMerge'
import type { DayLists } from './syncDay'
import { withStamp } from './entryStamps'

/**
 * Tägliche Einträge abgleichen: eine Zeile je Eintrag, dieselben drei Stände
 * wie beim Dokument (`syncMerge.ts`). Geholt wird nur, was der Server seit dem
 * letzten Lesen geändert hat; steht keine Zeile da, gilt der gemeinsame Stand.
 *
 * Das Tagebuch gehört nicht dazu: Dort ist der Tag der Datensatz, nicht die Zeile (`syncDays.ts`).
 *
 * Rein: kein Speicher, kein Netz.
 */

export type SeriesKind = 'diary' | 'workout' | 'decision' | 'meal'
export const KIND_OF: Record<SeriesArea, SeriesKind> = { diary: 'diary', workouts: 'workout', decisions: 'decision', meals: 'meal' }

/** Eine gelesene Zeile. `value: null` = dort gelöscht. */
export interface ReadRow {
  area: SeriesArea
  id: string
  revision: number
  value: Entry | null
  /** Zu einer gelöschten Zeile: ihr Tag. Der Inhalt ist dort geleert, der Tag nicht. */
  day?: string
  /** Von diesem Gerät zuletzt geschrieben oder gelöscht. Das belegt NICHT, dass es den Inhalt kennt, nur, wessen Schreiben ankam. */
  own?: boolean
}

/** Revision und gemeinsamer Stand je Zeile, Schlüssel «Bereich/Kennung». */
export type SeriesBase = Record<string, [number, Shared]>

export interface SeriesPush {
  area: SeriesArea
  id: string
  value: Entry | null
  /** Die Revision, gegen die geschrieben wird; `null` = der Server kennt den Eintrag nicht. */
  expected: number | null
  /** Der gemeinsame Stand, sobald das Schreiben gelungen ist; `null` = Eintrag vergessen. */
  shared: Shared | null
  /** Dazu ist eine Frage offen: Gelingt das Schreiben, ist DIES die dortige Fassung, um die es geht. */
  theirs?: Entry
  /** Tagebuch: gesundheitsnahe Listen, die dieses Gerät nicht führt und die unverändert mitgehen. */
  hidden?: DayLists
  /** Tagebuch: Diese weitere Zeile geht, weil alles in jener steht. */
  into?: string
}

export interface SeriesPlan {
  local: StoredAthlete
  base: SeriesBase
  pushes: SeriesPush[]
  conflicts: Conflict[]
  /** Aus fremden Zeilen übernommen. */
  pulled: number
  /** Der gemeinsame Stand kennt Zeilen, die hier ohne Löschmarke fehlen: gleich noch einmal, alles neu gelesen. */
  incomplete: boolean
}

export function reconcileSeries(own: StoredAthlete, rows: ReadRow[], base: SeriesBase, open: Conflict[], options: {
  /** `rows` ist alles, was der Server von diesem Athleten hat. */
  full: boolean
  purgedThrough: number
  /** Der Athlet war dort gelöscht und wird ausdrücklich zurückgeholt: seine Grabsteine gelten nicht. */
  revive?: boolean
  /** Zeilen, die diese App-Fassung nicht lesen kann: nicht anfassen. */
  held?: ReadonlySet<string>
  /** Der gemeinsame Stand kennt nur einen Teil jeder Zeile (ohne gesundheitsnahe Angaben): auch Bekanntes neu lesen. */
  reread?: boolean
  /** Dieses Gerät hat keinen gemeinsamen Stand mehr: eine Marke hier kann noch unterwegs gewesen sein. */
  unsure?: boolean
  /** Der letzte Lauf brach mittendrin ab: der gemeinsame Stand kann eine Zeile nicht kennen, die hier war. */
  halfway?: boolean
  /** Was dieses Gerät gesendet hat, ohne eine Antwort zu bekommen, je «Bereich/Kennung». */
  sent?: Record<string, Shared>
  /** Hier beantwortete Fragen nach Aufgehobenem, je «Bereich/Kennung»: die Fingerabdrücke beider Fassungen (`heldEntries.ts`). */
  answered?: Record<string, { kept: string; held: string }>
}): SeriesPlan {
  const nextBase: SeriesBase = { ...base }
  const pushes: SeriesPush[] = []
  const conflicts: Conflict[] = []
  const marks = new Map(own.deletions.map((m) => [markKey(m), m]))
  let local = own
  let pulled = 0
  let incomplete = false

  const stated = new Map(open.filter((c) => c.athleteId === own.id).map((c) => [`${c.area}/${c.id}`, c]))

  for (const area of SERIES_AREAS) {
    if (area === 'diary') continue
    const mine = entriesOf(own, area)
    const read = new Map(rows.filter((r) => r.area === area).map((r) => [r.id, r]))
    const out = new Map(mine)
    const done = new Set<string>()

    const forget = (id: string, at: string) => {
      const key = markKey({ area, id })
      const known = marks.get(key)
      if (!known?.gone) marks.set(key, { area, id, at, n: (known?.n ?? 0) + 1, gone: true })
    }
    const now = new Date().toISOString()
    // Hier entstanden und gesendet, die Antwort ging verloren, und seither hier gelöscht: kein neuer Eintrag von
    // anderswo. Ohne das käme er still zurück, denn einen gemeinsamen Stand mit dieser Zeile gibt es nicht.
    const recalled = (r: ReadRow) => options.sent?.[`${area}/${r.id}`] !== undefined && marks.get(`${area}/${r.id}`)?.gone === true

    // Dieselbe Einheit aus zwei Importen, unter zwei Kennungen: Es bleibt die kleinste, auf jedem Gerät dieselbe.
    if (area === 'workouts') {
      // Aus einem Fremdprogramm übernommene Einheiten erkennt man am Inhalt: der Erfassungszeitpunkt ist der des Imports.
      const match = (e: Entry) => (e.origin ? signatureOf(e) : twinKey(e))
      const arriving = new Map<string, (ReadRow & { value: Entry })[]>()
      for (const r of [...read.values()].sort((p, q) => (p.id < q.id ? -1 : 1))) {
        if (!r.value || mine.has(r.id) || base[`${area}/${r.id}`] !== undefined || recalled(r)) continue
        arriving.set(match(r.value), [...(arriving.get(match(r.value)) ?? []), r as ReadRow & { value: Entry }])
      }
      for (const [id, entry] of [...mine].sort(([p], [q]) => (p < q ? -1 : 1))) {
        const row = base[`${area}/${id}`] === undefined ? arriving.get(match(entry))?.shift() : undefined
        if (!row) continue
        const keep = id < row.id ? id : row.id
        const drop = keep === id ? row.id : id
        const server = { ...entry, id: keep }
        out.delete(id)
        out.delete(row.id)
        out.set(keep, server)
        done.add(id).add(row.id)
        forget(drop, now)
        const mark = marks.get(`${area}/${keep}`)
        if (mark?.gone) marks.set(`${area}/${keep}`, { ...mark, n: mark.n + 1, gone: false, at: now })
        pulled += 1
        const knownAt = (x: string) => (x === row.id ? row.revision : (read.get(x)?.revision ?? null))
        pushes.push({ area, id: keep, value: server, expected: knownAt(keep), shared: sharedOf(area, server) })
        if (knownAt(drop) != null) pushes.push({ area, id: drop, value: null, expected: knownAt(drop), shared: null })
        // Bricht das Schreiben ab, weiss der nächste Lauf noch, was dort steht — unter beiden Kennungen.
        const kept = keep === id ? read.get(id) : undefined
        if (kept) nextBase[`${area}/${id}`] = [kept.revision, kept.value ? sharedOf(area, kept.value) : GONE]
        nextBase[`${area}/${row.id}`] = [row.revision, sharedOf(area, row.value)]
      }
    }

    const known = Object.keys(base).filter((k) => k.startsWith(`${area}/`)).map((k) => k.slice(area.length + 1))
    for (const id of new Set([...mine.keys(), ...read.keys(), ...known])) {
      if (done.has(id)) continue
      const key = `${area}/${id}`
      if (options.held?.has(key)) continue
      const m = mine.get(id)
      const mark = marks.get(key)
      let before: SeriesBase[string] | undefined = base[key]
      // Vollständig gelesen, die Zeile fehlt, und geräumt wurde sie nicht: der
      // Server kennt sie nicht (mehr). Dann ist sie für ihn neu.
      if (before && options.full && !read.has(id) && before[0] > options.purgedThrough) {
        delete nextBase[key]
        before = undefined
      }
      const was = stated.get(key)
      let row = read.get(id)
      let shared = before?.[1]
      // Unverändert seit dem letzten Lesen (auch: die eigene, eben geschriebene Zeile).
      if (row && before && row.revision === before[0] && !options.reread) row = undefined
      // Vollständig gelesen, und die Zeile fehlt: ihr Grabstein ist schon abgeräumt.
      if (!row && !read.has(id) && options.full && before && before[0] <= options.purgedThrough) row = { area, id, revision: before[0], value: null }

      // Gesendet, die Antwort ging verloren, und inzwischen hat ein anderes Gerät dieselbe Zeile geändert.
      if (row) shared = learned(area, row.value ?? undefined, shared, options.sent?.[key], row.revision !== before?.[0])
      if (row && !before && shared !== undefined) before = [row.revision, shared]

      if (!row) {
        if (!before && !was) {
          if (m) pushes.push({ area, id, value: m, expected: null, shared: sharedOf(area, m) })
          continue
        }
        if (was) {
          // Noch nicht entschieden. Was daneben geändert wurde, geht trotzdem hoch.
          const v = decide(area, m, was.theirs ?? undefined, shared, mark, was.theirs ? undefined : tombstone(area, id, mark, shared))
          if (v.conflict) {
            conflicts.push({ ...was, fields: v.conflict.fields, theirs: v.conflict.theirs })
            // Verglichen wird mit dem, was unter DIESER Kennung dort steht. Nach einem Zusammenführen zweier Kennungen
            // ist das nicht die Fassung der Frage, und manchmal noch gar nichts: die andere wird gelöscht, also muss es diese geben.
            if (v.server && was.theirs && !isShared(area, v.server, standing(area, shared, was.theirs))) {
              pushes.push({ area, id, value: v.server, expected: before?.[0] ?? null, shared: sharedOf(area, v.server, v.conflict.fields), theirs: v.server })
            }
            continue
          }
          if (v.local) out.set(id, v.local)
          else out.delete(id)
          // Dort schon gelöscht, und hier steht nichts mehr: es gibt nichts zu schreiben.
          if (!v.server && !was.theirs) delete nextBase[key]
          else if (v.server || before) pushes.push({ area, id, value: v.server ?? null, expected: before?.[0] ?? null, shared: v.server ? sharedOf(area, v.server) : null })
          continue
        }
        if (!before) continue
        if (m) {
          if (!isShared(area, m, shared)) pushes.push({ area, id, value: m, expected: before[0], shared: sharedOf(area, m) })
        } else if (shared === GONE) {
          delete nextBase[key]
        } else if (mark?.gone) {
          pushes.push({ area, id, value: null, expected: before[0], shared: null })
        } else {
          delete nextBase[key]
          incomplete = true
        }
        continue
      }

      if (!row.value && options.revive) {
        if (m) pushes.push({ area, id, value: m, expected: row.revision, shared: sharedOf(area, m) })
        continue
      }
      // Lebt die Zeile und kennt dieses Gerät sie nicht (mehr), gilt sie, nicht die alte Marke —
      // ausser der gemeinsame Stand fehlt oder ist unvollständig: dann entscheidet ein Mensch.
      const mm = row.value && !before && !options.unsure && !options.halfway && !recalled(row) ? undefined : mark
      const tm = row.value ? undefined : tombstone(area, id, mark, shared)
      let v = decide(area, m, row.value ?? undefined, shared, mm, tm)
      const answer = v.conflict && m && row.value ? options.answered?.[key] : undefined
      if (answer && [answer.kept, answer.held].sort().join() === [hashOf(m), hashOf(row.value)].sort().join()) {
        // Dieselbe Frage, auf zwei Geräten verschieden beantwortet. Beide Fassungen hat ein Mensch gewollt, also bleiben beide, auf jedem Gerät gleich.
        const [kept, other] = hashOf(m) === answer.kept ? [m!, row.value!] : [row.value!, m!]
        const copy = withStamp(copyOf({ area, id, theirs: other }), undefined)
        const place = `${area}/${String(copy.id)}`
        v = { local: kept, server: kept, conflict: null }
        if (!mine.has(String(copy.id)) && !read.get(String(copy.id))?.value && !marks.get(place)?.gone) {
          out.set(String(copy.id), copy)
          pulled += 1
          pushes.push({ area, id: String(copy.id), value: copy, expected: read.get(String(copy.id))?.revision ?? null, shared: sharedOf(area, copy) })
        }
      } else if (answer) {
        // Seit der Antwort ist eine Seite weiter geändert, die andere ist noch die aufgehobene Fassung. Steht diese schon als Kopie daneben
        // («Beide behalten»), gehört der Platz der geänderten: Sonst stünde die alte Fassung doppelt da.
        const held = hashOf(m) === answer.held ? m! : hashOf(row.value) === answer.held ? row.value! : null
        const copy = held && String(copyOf({ area, id, theirs: held }).id)
        if (copy && (mine.has(copy) || (read.get(copy)?.value && !marks.get(`${area}/${copy}`)?.gone))) {
          const winner = held === m ? row.value! : m!
          v = { local: winner, server: winner, conflict: null }
        }
      }
      const same = m && v.local && isShared(area, v.local, sharedOf(area, m))
      if (!same && (m || v.local)) pulled += 1
      if (v.local) out.set(id, same ? m : v.local)
      else out.delete(id)

      if (row.value) nextBase[key] = [row.revision, sharedOf(area, row.value, v.conflict ? (v.conflict.fields.length > 0 ? v.conflict.fields : [OPEN]) : [])]
      else if (v.conflict) nextBase[key] = [row.revision, OPEN]
      else delete nextBase[key]

      if (v.conflict) conflicts.push({ athleteId: own.id, area, id, ...v.conflict, markN: tm?.n ?? 0, revision: row.revision })
      if (!v.local && !v.conflict && !mark?.gone) forget(id, now)
      if (v.local && !m && mark?.gone) marks.set(key, { ...mark, n: mark.n + 1, gone: false, at: now })

      const wants = v.server
      if (wants && (!row.value || !isShared(area, wants, sharedOf(area, row.value)))) {
        pushes.push({ area, id, value: wants, expected: row.revision, shared: sharedOf(area, wants, v.conflict?.fields), ...(v.conflict ? { theirs: wants } : {}) })
      } else if (!wants && row.value) {
        pushes.push({ area, id, value: null, expected: row.revision, shared: null })
      }
    }

    const list = listOf(own, area)
    if (out.size !== mine.size || [...out].some(([id, e]) => mine.get(id) !== e)) local = withList(local, area, arrange(area, mine.keys(), out))
    else local = withList(local, area, list)
  }

  // Noch nicht im Konto: hier gelöscht, dort noch da — oder hier zurückgeholt, dort noch gelöscht.
  const disputed = new Set(conflicts.map((c) => `${c.area}/${c.id}`))
  // Im Tagebuch sagt die Marke nur noch etwas, solange der gemeinsame Stand aus der Zeit vor den Listen stammt.
  const undone = (m: DeletionMark) => (m.area === 'diary' ? m.gone && typeof nextBase[markKey(m)]?.[1] === 'object' : disputed.has(markKey(m)) || m.gone === ((nextBase[markKey(m)]?.[1] ?? GONE) !== GONE))
  const deletions = packMarks(marks.values(), undone, (m) => (SERIES_AREAS as readonly string[]).includes(m.area))
  const sameMarks = deletions.length === own.deletions.length && deletions.every((m, i) => m === own.deletions[i])
  return { local: { ...local, deletions: sameMarks ? own.deletions : deletions }, base: nextBase, pushes, conflicts, pulled, incomplete }
}

/**
 * Ein Grabstein als Marke. Ausdrücklich Zurückgeholtes (`gone: false`) gilt,
 * solange es noch nicht oben war; stand der Eintrag schon wieder gemeinsam da,
 * ist der Grabstein die jüngere Aussage.
 */
function tombstone(area: SeriesArea, id: string, mark: DeletionMark | undefined, shared: Shared | undefined): DeletionMark {
  const revived = mark?.gone === false && (shared === undefined || shared === GONE)
  return { area, id, at: mark?.at ?? '', n: Math.max(1, (mark?.n ?? 0) + (revived ? -1 : 1)), gone: true }
}

/** Löschungen, die ein Abgleich vor den Revisionen vorgemerkt hatte, als Marken übernehmen. */
export function markPending(own: StoredAthlete, entries: { area: SeriesArea; id: string; at: string }[]): StoredAthlete {
  const marks = new Map(own.deletions.map((m) => [markKey(m), m]))
  for (const e of entries) marks.set(markKey(e), newerMark(marks.get(markKey(e)), { ...e, n: 1, gone: true })!)
  return { ...own, deletions: packMarks(marks.values(), () => true) }
}
