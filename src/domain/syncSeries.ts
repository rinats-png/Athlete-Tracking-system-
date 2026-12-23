import type { StoredAthlete } from '@/lib/store/localStore'
import { arrange, entriesOf, fieldsOf, hashOf, listOf, markKey, newerMark, packMarks, signatureOf, twinKey, withList, SERIES_AREAS, type DeletionMark, type Entry, type SeriesArea } from './syncRecords'
import { GONE, OPEN, decide, isOpen, isShared, learned, sharedOf, standing, takeTheirs, type Conflict, type Shared } from './syncMerge'
import type { DayLists } from './syncDay'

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
  /** Dazu ist eine Frage offen: Gelingt das Schreiben, ist DIES die dortige Fassung, um die es geht. */
  theirs?: Entry
  /** Tagebuch: gesundheitsnahe Listen aus einem alten Dokument, die unverändert mitgehen. Noch nicht ausgewertet. */
  hidden?: DayLists
  /** Tagebuch: Diese weitere Zeile geht, weil alles in jener steht. Noch nicht ausgewertet. */
  into?: string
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
  /** Eine weitere Zeile eines Tages wartet, bis ein Mensch die offene Frage dazu beantwortet hat. Bis dahin jedes Mal alles lesen. */
  waiting: boolean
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
    /** Zeilen, die weiterführen, was hier gelöscht wurde: ein anderes Gerät hat den Tag inzwischen unter eine andere Kennung gelegt. */
    const moved = new Map<string, Shared>()
    // Hier entstanden und gesendet, die Antwort ging verloren, und seither hier gelöscht: kein neuer Eintrag von
    // anderswo. Ohne das käme er still zurück, denn einen gemeinsamen Stand mit dieser Zeile gibt es nicht.
    const recalled = (r: ReadRow) => options.sent?.[`${area}/${r.id}`] !== undefined && marks.get(`${area}/${r.id}`)?.gone === true

    /*
     * Derselbe Eintrag unter zwei Kennungen: ein Tagebuchtag, den zwei Geräte
     * je für sich angelegt haben (je Tag gibt es genau einen), oder dieselbe
     * Einheit aus zwei Importen. Es bleibt die kleinste Kennung, auf jedem Gerät
     * dieselbe; die Inhalte werden zusammengeführt.
     *
     * IMMER NUR ZWEI AUFS MAL, und nur, wenn an der hiesigen Zeile nichts offen
     * ist: keine Frage, und keine dortige Änderung, die hier noch nicht verglichen
     * ist. Sonst ginge mit der abgelösten Zeile ein Wert, den niemand gesehen hat.
     * Was warten muss, bleibt im Konto stehen und ist hier noch kein Eintrag.
     */
    if (area === 'diary' || area === 'workouts') {
      // Aus einem Fremdprogramm übernommene Einheiten erkennt man am Inhalt: der Erfassungszeitpunkt ist der des Imports.
      const match = (e: Entry) => (area === 'diary' ? String(e.day) : e.origin ? signatureOf(e) : twinKey(e))
      const groups = <T extends { id: string }>(list: T[], of: (x: T) => Entry) => {
        const out = new Map<string, T[]>()
        for (const x of list.sort((p, q) => (p.id < q.id ? -1 : 1))) out.set(match(of(x)), [...(out.get(match(of(x))) ?? []), x])
        return out
      }
      const arriving = groups([...read.values()].filter((r) => r.value && !mine.has(r.id) && base[`${area}/${r.id}`] === undefined && !recalled(r)), (r) => r.value!)
      const here = groups([...mine].map(([id, value]) => ({ id, value })), (e) => e.value)
      const later = (rows: ReadRow[]) => {
        for (const r of rows) done.add(r.id)
        return rows.length > 0
      }

      /** Zwei Kennungen werden eine. Gibt zurück, ob nun ein Mensch gefragt ist. `strict`: Auch was hier fehlt, ist strittig. */
      const join = (id: string, row: ReadRow & { value: Entry }, strict = false): boolean => {
        const keep = id < row.id ? id : row.id
        const drop = keep === id ? row.id : id
        // Ist die hiesige Kennung dort schon abgelöst, hat das andere Gerät
        // unseren Stand zusammengeführt: verglichen wird mit dem gemeinsamen,
        // sonst fragte dieses Gerät dasselbe noch einmal. Steht sie noch da,
        // kennt die fremde Zeile unsere Angaben nicht — was ihr fehlt, ist
        // dann nicht gelöscht.
        const entry = mine.get(id)!
        const had = base[`${area}/${id}`]
        const replaced = read.has(id) ? read.get(id)!.value === null : options.full && had !== undefined && had[0] <= options.purgedThrough
        const all = strict ? Object.fromEntries([...fieldsOf('diary', row.value).keys()].map((k) => [k, OPEN])) : undefined
        const v = area === 'diary' ? decide('diary', entry, row.value, all ?? (replaced ? learned('diary', row.value, had?.[1], options.sent?.[`diary/${id}`]) : undefined)) : { local: entry, server: entry, conflict: null }
        const fields = v.conflict?.fields ?? []
        const server = { ...v.server!, id: keep }
        out.delete(id)
        out.delete(row.id)
        out.set(keep, { ...v.local!, id: keep })
        done.add(id).add(row.id)
        forget(drop, now)
        const mark = marks.get(`${area}/${keep}`)
        if (mark?.gone) marks.set(`${area}/${keep}`, { ...mark, n: mark.n + 1, gone: false, at: now })
        pulled += 1
        const knownAt = (x: string) => (x === row.id ? row.revision : (read.get(x)?.revision ?? base[`${area}/${x}`]?.[0] ?? null))
        pushes.push({ area, id: keep, value: server, expected: knownAt(keep), shared: sharedOf(area, server, fields), ...(v.conflict ? { theirs: server } : {}) })
        if (knownAt(drop) != null) pushes.push({ area, id: drop, value: null, expected: knownAt(drop), shared: null })
        // Bricht das Schreiben ab, weiss der nächste Lauf noch, was dort steht — unter beiden Kennungen.
        const kept = keep === id ? read.get(id) : undefined
        if (kept) nextBase[`${area}/${id}`] = [kept.revision, kept.value ? sharedOf(area, kept.value) : GONE]
        nextBase[`${area}/${row.id}`] = [row.revision, sharedOf(area, row.value, keep === row.id ? fields : [])]
        if (v.conflict) conflicts.push({ athleteId: own.id, area, id: keep, fields, theirs: { ...row.value, id: keep }, mineGone: false, markN: 0, revision: row.revision })
        return v.conflict !== null
      }

      if (area === 'workouts') {
        for (const [key, list] of here) for (const { id } of list) {
          const row = base[`${area}/${id}`] === undefined ? arriving.get(key)?.shift() : undefined
          if (row) join(id, row as ReadRow & { value: Entry })
        }
      } else {
        for (const [day, list] of here) {
          const rows = arriving.get(day) ?? []
          arriving.delete(day)
          // Hier gelöscht, dort verändert, und gefragt ist schon; inzwischen steht hier wieder etwas an diesem Tag:
          // dann geht es nicht mehr ums Löschen, sondern um diese beiden Fassungen. Was dort mehr steht, ist auch gefragt.
          const asked = [...stated.values()].flatMap((c): ReadRow[] => {
            if (c.area !== 'diary' || !c.mineGone || !c.theirs || mine.has(c.id) || String(c.theirs.day) !== day) return []
            const row = read.get(c.id) ?? { area, id: c.id, revision: base[`diary/${c.id}`]?.[0] ?? c.revision ?? 0, value: c.theirs }
            return row.value ? [row] : []
          })
          // Derselbe Tag steht hier zweimal (aus einer älteren Fassung, oder zurückgeholt): die übrigen zählen wie Zeilen von dort.
          const [{ id }, ...doubles] = list
          if (rows.length + asked.length + doubles.length === 0) continue
          const question = (x: string) => stated.has(`diary/${x}`) || isOpen(base[`diary/${x}`]?.[1])
          // Neu zu lesen heisst: Der gemeinsame Stand kannte womöglich nicht jedes Feld. Verglichen ist die Zeile, sobald er alles kennt.
          const unread = (x: string) => {
            const row = read.get(x)
            const known = base[`diary/${x}`]
            return row?.value != null && (row.revision !== known?.[0] || (options.reread === true && !isShared('diary', row.value, known[1])))
          }
          const settled = ({ id: x, value }: { id: string; value: Entry }) => read.get(x)?.value !== null && isShared('diary', value, base[`diary/${x}`]?.[1])
          if (list.some((e) => question(e.id))) {
            if (later(rows)) waiting = true
          } else if (list.some((e) => unread(e.id)) || !doubles.every(settled) || (doubles.length > 0 && read.get(id)?.value === null)) {
            if (later(rows) || doubles.length > 0) incomplete = true
          } else {
            const [next, ...rest] = [...rows, ...asked, ...doubles.map((e) => ({ area, id: e.id, revision: base[`diary/${e.id}`][0], value: e.value }))].sort((p, q) => (p.id < q.id ? -1 : 1))
            const stays = later(rest.filter((r) => rows.includes(r))) || rest.length > 0
            const isAsked = join(id, next as ReadRow & { value: Entry }, asked.includes(next))
            if (stays && isAsked) waiting = true
            else if (stays) incomplete = true
          }
        }
        /*
         * Zwei Kennungen wurden hier eine, und bevor das oben ankam, hat jemand die abgelöste Zeile gelöscht. Was aus ihr
         * herüberkam, wäre unter der anderen Kennung still wieder da. Gelöscht wird es hier auch nicht still: Vielleicht hat
         * es seither jemand selbst eingetragen. Also fragen; im Konto steht es bis zur Antwort nicht.
         */
        for (const [id, entry] of mine) {
          const old = done.has(id) ? undefined : [...read.values()].find((r) => r.value === null && !r.own && r.day === String(entry.day) && r.id !== id && !mine.has(r.id) && marks.get(`diary/${r.id}`)?.gone && typeof base[`diary/${r.id}`]?.[1] === 'object')
          const there = read.get(id)
          const known = there?.value ? sharedOf('diary', there.value) : base[`diary/${id}`]?.[1]
          if (!old || there?.value === null || typeof known === 'string') continue
          const from = base[`diary/${old.id}`][1] as Record<string, string>
          const fields = [...fieldsOf('diary', entry)].flatMap(([k, v]) => (from[k] === hashOf(v) && (known?.[k] !== from[k] || there?.own) ? [k] : []))
          if (fields.length === 0) continue
          done.add(id)
          const ask = (theirs: Entry | null, open: string[], revision: number) => conflicts.push({ athleteId: own.id, area, id, fields: open, theirs, mineGone: false, markN: 1, revision })
          if (!known) {
            nextBase[`diary/${id}`] = [old.revision, OPEN]
            ask(null, [], old.revision)
          } else if (!there?.value) {
            // Was unter der bleibenden Kennung dort steht, ist noch zu lesen; bis dahin gilt auch die andere als offen.
            done.add(old.id)
            incomplete = true
          } else {
            // Herausgenommen wird nur, was wirklich von der abgelösten Zeile stammt. Steht dort inzwischen etwas anderes, hat es
            // jemand bewusst eingetragen: Es bleibt stehen, und gefragt wird zwischen beiden Werten.
            const written = fieldsOf('diary', there.value)
            const carried = fields.filter((k) => written.has(k) && hashOf(written.get(k)) === from[k])
            const without = carried.length === 0 ? there.value : takeTheirs({ athleteId: own.id, area, id, fields: carried, theirs: { id }, mineGone: false, markN: 0, revision: null }, there.value)!
            const before = learned('diary', there.value, base[`diary/${id}`]?.[1], options.sent?.[`diary/${id}`])
            const v = decide('diary', entry, without, { ...(typeof before === 'object' ? before : (sharedOf('diary', without) as Record<string, string>)), ...Object.fromEntries(fields.map((k) => [k, OPEN])) })
            const open = v.conflict?.fields ?? fields
            out.set(id, v.local!)
            nextBase[`diary/${id}`] = [there.revision, sharedOf('diary', without, open)]
            ask(without, open, there.revision)
            if (!isShared('diary', v.server!, known)) pushes.push({ area, id, value: v.server!, expected: there.revision, shared: sharedOf('diary', v.server!, open), theirs: v.server! })
          }
        }
        // Hier steht an diesem Tag noch nichts, dort gleich zweimal: eine nach der anderen.
        for (const [day, [first, ...rest]] of arriving) {
          if (later(rest)) incomplete = true
          const there = fieldsOf('diary', first.value!)
          for (const [key, m] of marks) {
            const shared = m.gone && m.area === 'diary' && !mine.has(m.id) ? base[key]?.[1] : undefined
            if (typeof shared !== 'object') continue
            const known = Object.entries(shared)
            const same = known.filter(([k, hash]) => there.has(k) && hashOf(there.get(k)) === hash).length
            const old = read.get(m.id)
            // Der alte Eintrag ist dort weg und war von diesem Tag; oder er steht noch da, und der neue enthält ihn ganz.
            if (old?.value === null && old.day ? old.day === day && same > 0 : !old && same > 0 && same === known.length) moved.set(first.id, shared)
          }
          if (moved.has(first.id)) forget(first.id, now)
        }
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
      let shared = before?.[1] ?? moved.get(id)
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
  return { local: { ...local, deletions: sameMarks ? own.deletions : deletions }, base: nextBase, pushes, conflicts, pulled, incomplete, waiting }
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
