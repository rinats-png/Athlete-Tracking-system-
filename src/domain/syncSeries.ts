import type { StoredAthlete } from '@/lib/store/localStore'
import { arrange, entriesOf, listOf, markKey, newerMark, packMarks, signatureOf, twinKey, withList, SERIES_AREAS, type DeletionMark, type Entry, type SeriesArea } from './syncRecords'
import { GONE, OPEN, decide, isOpen, isShared, learned, sharedOf, standing, type Conflict, type Shared } from './syncMerge'
import { hasReplaced, learnedDay, plainShared, reconcileDay } from './syncDay'

/**
 * Tägliche Einträge abgleichen: eine Zeile je Eintrag, dieselben drei Stände
 * wie beim Dokument (`syncMerge.ts`). Geholt wird nur, was der Server seit dem
 * letzten Lesen geändert hat; steht keine Zeile da, gilt der gemeinsame Stand.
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
  /** Erst schreiben, wenn diese Zeile («Bereich/Kennung») im selben Lauf bestätigt ist: Vorher stünde dort nicht, was diese hier trägt. */
  after?: string
  /** Geht in derselben Anfrage wie diese Zeile: Erst wenn beide bestätigt sind, ist hier Ersetztes dort wirklich weg (`settledDay`). */
  with?: string
  /** Dazu ist eine Frage offen: Gelingt das Schreiben, ist DIES die dortige Fassung, um die es geht. */
  theirs?: Entry
}

export interface SeriesPlan {
  local: StoredAthlete
  base: SeriesBase
  pushes: SeriesPush[]
  conflicts: Conflict[]
  /** Aus fremden Zeilen übernommen. */
  pulled: number
  /** Der gemeinsame Stand kennt Zeilen, die hier ohne Löschmarke fehlen, oder ein Tag ist noch nicht fertig zusammengelegt: gleich noch einmal, alles neu gelesen. */
  incomplete: boolean
  /** Ein Tag steht noch unter mehreren Kennungen: Bis er es nicht mehr tut, jedes Mal alles lesen. */
  waiting: boolean
  /** Zeilen, die in diesem Durchgang niemand verglichen hat. */
  left: ReadonlySet<string>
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
}): SeriesPlan {
  const nextBase: SeriesBase = { ...base }
  const pushes: SeriesPush[] = []
  const conflicts: Conflict[] = []
  const marks = new Map(own.deletions.map((m) => [markKey(m), m]))
  let local = own
  let pulled = 0
  let incomplete = false
  let waiting = false
  const left = new Set<string>()

  const stated = new Map(open.filter((c) => c.athleteId === own.id).map((c) => [`${c.area}/${c.id}`, c]))

  for (const area of SERIES_AREAS) {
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

    /*
     * Dieselbe Einheit aus zwei Importen: Es bleibt die kleinste Kennung, auf jedem Gerät dieselbe. Aus einem
     * Fremdprogramm Übernommenes erkennt man am Inhalt: der Erfassungszeitpunkt ist der des Imports.
     */
    if (area === 'workouts') {
      const match = (e: Entry) => (e.origin ? signatureOf(e) : twinKey(e))
      const arriving = new Map<string, ReadRow[]>()
      const fresh = [...read.values()].filter((r) => r.value && !mine.has(r.id) && base[`${area}/${r.id}`] === undefined && !recalled(r))
      for (const r of fresh.sort((p, q) => (p.id < q.id ? -1 : 1))) arriving.set(match(r.value!), [...(arriving.get(match(r.value!)) ?? []), r])
      for (const [id, entry] of [...mine].sort(([p], [q]) => (p < q ? -1 : 1))) {
        const row = base[`${area}/${id}`] === undefined ? arriving.get(match(entry))?.shift() : undefined
        if (!row) continue
        const [keep, drop] = id < row.id ? [id, row.id] : [row.id, id]
        out.delete(id)
        out.set(keep, { ...entry, id: keep })
        done.add(id).add(row.id)
        forget(drop, now)
        const mark = marks.get(`${area}/${keep}`)
        if (mark?.gone) marks.set(`${area}/${keep}`, { ...mark, n: mark.n + 1, gone: false, at: now })
        pulled += 1
        const server = { ...row.value!, id: keep }
        const knownAt = (x: string) => (x === row.id ? row.revision : (read.get(x)?.revision ?? null))
        pushes.push({ area, id: keep, value: server, expected: knownAt(keep), shared: sharedOf(area, server) })
        if (knownAt(drop) != null) pushes.push({ area, id: drop, value: null, expected: knownAt(drop), shared: null })
        // Bricht das Schreiben ab, weiss der nächste Lauf noch, was dort steht — unter beiden Kennungen.
        const kept = keep === id ? read.get(id) : undefined
        if (kept) nextBase[`${area}/${id}`] = [kept.revision, kept.value ? sharedOf(area, kept.value) : GONE]
        nextBase[`${area}/${row.id}`] = [row.revision, sharedOf(area, row.value!)]
      }
    }

    /*
     * Ein Tagebuchtag, den zwei Geräte je für sich angelegt haben, steht dort unter mehreren Kennungen: Dafür gilt die
     * Tagesregel (`syncDay.ts`). Sie braucht alle Zeilen des Tages; war dies kein vollständiges Lesen, bleibt der Tag
     * diesmal, wie er ist. Ein Tag mit nur einer Kennung geht unten den gewöhnlichen Weg.
     */
    if (area === 'diary') {
      const held = (id: string) => options.held?.has(`diary/${id}`) === true
      const days = new Map<string, { entries: { id: string; value: Entry }[]; rows: ReadRow[] }>()
      const at = (day: string) => days.get(day) ?? days.set(day, { entries: [], rows: [] }).get(day)!
      for (const [id, value] of mine) if (!held(id)) at(String(value.day)).entries.push({ id, value })
      for (const r of read.values()) {
        if (held(r.id)) continue
        const day = mine.has(r.id) ? String(mine.get(r.id)!.day) : r.value ? String(r.value.day) : r.day
        const matters = r.value || mine.has(r.id) || (base[`diary/${r.id}`] !== undefined && base[`diary/${r.id}`][1] !== GONE)
        if (day && matters) at(day).rows.push(r)
      }
      // Vollständig gelesen, und die Zeile fehlt: ihr Grabstein ist schon abgeräumt.
      for (const [id, value] of mine) {
        const known = base[`diary/${id}`]
        if (options.full && known && known[0] <= options.purgedThrough && !read.has(id) && !held(id)) at(String(value.day)).rows.push({ area, id, revision: known[0], value: null })
      }
      // Hier gelöscht, dort noch bekannt, und die Zeile ist diesmal nicht dabei: Ihr Tag ist unbekannt.
      const deletedUnread = !options.full && Object.keys(base).some((k) => k.startsWith('diary/') && base[k][1] !== GONE && marks.get(k)?.gone && !mine.has(k.slice(6)) && !read.has(k.slice(6)))
      for (const { entries, rows } of days.values()) {
        const ids = new Set([...entries.map((e) => e.id), ...rows.map((r) => r.id)])
        const [first, ...doubles] = entries.sort((p, q) => (p.id < q.id ? -1 : 1))
        // Neu hier oder dort, und zu diesem Tag kann eine Zeile gehören, die diesmal nicht dabei ist.
        const strange = deletedUnread && (rows.some((r) => r.value && base[`diary/${r.id}`] === undefined) || entries.some((e) => base[`diary/${e.id}`] === undefined && !read.has(e.id)))
          // Hier zurückgeholt, und wie der Tag dort gelöscht wurde, ist nicht mehr bekannt.
          || entries.some((e) => base[`diary/${e.id}`] === undefined && !read.has(e.id) && marks.get(`diary/${e.id}`)?.gone === false)
        const special = rows.some((r) => {
          const known = base[`diary/${r.id}`]?.[1]
          // Eine offene Frage, oder hier gelöscht und dort geändert: Was dieses Gerät je Feld kannte, geht nur hier nicht verloren.
          return known !== undefined && (isOpen(known) || hasReplaced(known) || (r.value !== null && entries.length === 0 && marks.get(`diary/${r.id}`)?.gone === true))
        })
        if (ids.size < 2 && !strange && !special) continue
        const leave = (which: Iterable<string>) => {
          for (const id of which) {
            done.add(id)
            left.add(`diary/${id}`)
            const c = stated.get(`diary/${id}`)
            if (c) conflicts.push(c)
          }
        }
        if (!options.full && (ids.size > 1 || strange)) {
          leave(ids)
          incomplete = true
          continue
        }
        if (rows.filter((r) => r.value).length > 1) waiting = true
        const alive = (r: ReadRow) => r.value !== null || options.revive !== true
        // Steht der Tag hier zweimal (alte Fassung, zurückgeholt), geht erst jeder Eintrag für sich hinauf; dann wird verglichen.
        if (doubles.length > 0) {
          const settled = (e: { id: string; value: Entry }) => {
            const row = read.get(e.id)
            const shared = base[`diary/${e.id}`]?.[1]
            return row?.value != null && shared !== undefined && isShared('diary', e.value, plainShared(shared)) && isShared('diary', row.value, plainShared(shared))
          }
          if (!entries.every(settled)) {
            leave([...ids].filter((id) => !mine.has(id)))
            if (!entries.some((e) => stated.has(`diary/${e.id}`))) incomplete = true
            continue
          }
        }
        const knownHere = new Map<string, Shared>()
        const doubt = new Set<string>()
        for (const r of rows) {
          if (doubles.some((e) => e.id === r.id)) continue
          const key = `diary/${r.id}`
          const shared = learnedDay(r.value, base[key]?.[1], options.sent?.[key], r.revision !== base[key]?.[0])
          const gone = marks.get(key)?.gone === true
          // Bekannt, hier nicht zu sehen und nie gelöscht: Dieses Gerät hat sie verloren. Dann ist sie neu.
          if (shared !== undefined && (entries.length > 0 || gone)) knownHere.set(r.id, shared)
          else if (r.value && gone && (options.unsure || options.halfway || recalled(r))) doubt.add(r.id)
        }
        const plan = reconcileDay({ mine: first, rows: rows.filter(alive), base: knownHere, doubt, revived: first !== undefined && marks.get(`diary/${first.id}`)?.gone === false, now })
        for (const id of ids) {
          done.add(id)
          out.delete(id)
          delete nextBase[`diary/${id}`]
          if (id !== plan.local?.id) forget(id, now)
        }
        Object.assign(nextBase, plan.base)
        if (Object.values(plan.base).some(([, shared]) => hasReplaced(shared))) waiting = true
        const dead = options.revive ? new Map(rows.filter((r) => r.value === null).map((r) => [r.id, r.revision])) : null
        for (const p of plan.pushes) pushes.push(dead?.has(p.id) ? { ...p, expected: dead.get(p.id)! } : p)
        if (plan.conflict) conflicts.push({ athleteId: own.id, ...plan.conflict })
        if (plan.again) incomplete = true
        if (plan.local) {
          out.set(plan.local.id, plan.local.value)
          const mark = marks.get(`diary/${plan.local.id}`)
          if (mark?.gone) marks.set(`diary/${plan.local.id}`, { ...mark, n: mark.n + 1, gone: false, at: now })
        }
        if (plan.local?.value !== first?.value || doubles.length > 0) pulled += 1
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
      let shared = before && plainShared(before[1])
      // Unverändert seit dem letzten Lesen (auch: die eigene, eben geschriebene Zeile).
      if (row && before && row.revision === before[0] && !options.reread) row = undefined
      // Vollständig gelesen, und die Zeile fehlt: ihr Grabstein ist schon abgeräumt.
      if (!row && !read.has(id) && options.full && before && before[0] <= options.purgedThrough) row = { area, id, revision: before[0], value: null }

      // Gesendet, die Antwort ging verloren, und inzwischen hat ein anderes Gerät dieselbe Zeile geändert.
      const sent = options.sent?.[key]
      if (row) shared = learned(area, row.value ?? undefined, shared, sent && plainShared(sent), row.revision !== before?.[0])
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
      const v = decide(area, m, row.value ?? undefined, shared, mm, tm)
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
  const undone = (m: DeletionMark) => disputed.has(markKey(m)) || m.gone === ((nextBase[markKey(m)]?.[1] ?? GONE) !== GONE)
  const deletions = packMarks(marks.values(), undone, (m) => (SERIES_AREAS as readonly string[]).includes(m.area))
  const sameMarks = deletions.length === own.deletions.length && deletions.every((m, i) => m === own.deletions[i])
  return { local: { ...local, deletions: sameMarks ? own.deletions : deletions }, base: nextBase, pushes, conflicts, pulled, incomplete, waiting, left }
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
