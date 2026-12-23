import { fieldsOf, hashOf, valueOf, type Entry } from './syncRecords'
import { GONE, OPEN, isReadable, type Conflict, type Shared } from './syncMerge'
import type { SeriesBase, SeriesPush } from './syncSeries'

/**
 * Die Tagesregel: ein Tagebuchtag, mehrere Kennungen (docs/sync/TAGESREGEL.md).
 *
 * Der Tag im Konto ist die Vereinigung aller lebenden Zeilen, Feld für Feld.
 * Verglichen wird, was hier steht, was dieses Gerät je Zeile kannte und was dort
 * steht. Ersetzt wird ein Wert nur von jemandem, der ihn kannte; sonst wird gefragt.
 * Es bleibt die kleinste lebende Kennung, auf jedem Gerät dieselbe.
 *
 * Im gemeinsamen Stand einer Zeile steht je Feld ein Fingerabdruck, ohne Zeichen
 * davor: bekannt, und hier gilt er oder wurde hier ersetzt. Dazu:
 *   `?…`  offen: gelesen, aber dazu steht eine Frage. `?` allein: Dort steht nichts, oder es ist nicht bekannt, was.
 *   `~…`  überholt: Dort noch zu lesen, aber anderswo wissentlich ersetzt; niemand hier hat das entschieden.
 *   `!…`  hier geleert, während eine andere Zeile es noch trägt (mehrere durch Komma). Steht genau das später hier, kann es
 *         Altes sein, das ein anderes Gerät eben noch umgelegt hat: Das wird gefragt.
 *
 * Rein: kein Speicher, kein Netz.
 */

const OUTDATED = '~'
const CLEARED = '!'
const isAsked = (h: string | undefined): boolean => h !== undefined && h.startsWith(OPEN)
const clearedHere = (h: string | undefined): string[] => (h?.startsWith(CLEARED) ? h.slice(1).split(',') : [])
/** Ist hier etwas geleert, das eine andere Zeile noch trug? Dann gilt weiter die Tagesregel, auch wenn nur noch eine Zeile lebt. */
export const hasCleared = (shared: Shared | undefined): boolean => typeof shared === 'object' && Object.values(shared).some((h) => h.startsWith(CLEARED))
/** Der Fingerabdruck ohne Zeichen davor. */
export const bare = (h: string): string => ([OPEN, OUTDATED, CLEARED].some((mark) => h.startsWith(mark)) ? h.slice(1) : h)

export interface DayRow {
  id: string
  revision: number
  /** `null`: dort gelöscht. */
  value: Entry | null
}

export interface DayPlan {
  local: { id: string; value: Entry } | undefined
  /** Die Zeilen, die dort leben, wie sie jetzt bekannt sind. */
  base: SeriesBase
  pushes: SeriesPush[]
  conflict: Omit<Conflict, 'athleteId'> | null
  /** Noch nicht zu Ende: gleich noch einmal, neu gelesen. */
  again: boolean
}

interface Verdict {
  /** Was an diesem Tag gilt; '' = nichts. */
  value: string
  /** Strittige Zeilen: was dort steht. */
  open: Map<string, string>
  /** Hier entschieden (oder eingetragen) und noch nicht überall im Konto. */
  own: boolean
}

export function reconcileDay(input: {
  mine: { id: string; value: Entry } | undefined
  /** Alle Zeilen dieses Tages, soweit sie diesem Gerät etwas sagen. */
  rows: DayRow[]
  /** Der gemeinsame Stand je Kennung; was unterwegs war, ist schon eingerechnet (`learned`). */
  base: ReadonlyMap<string, Shared>
  /** Hier gelöscht, ohne dass bekannt ist, was darin stand: nie still übernehmen. */
  doubt: ReadonlySet<string>
  /** Der hiesige Eintrag war gelöscht und ist ausdrücklich zurückgeholt. */
  revived: boolean
  now: string
}): DayPlan {
  const { mine, base, doubt, now } = input
  const rows = [...input.rows].sort((p, q) => (p.id < q.id ? -1 : 1))
  const alive = rows.filter((r): r is DayRow & { value: Entry } => r.value !== null)
  const dead = rows.filter((r) => r.value === null)
  const key = (id: string) => `diary/${id}`
  const values = new Map<string, unknown>()
  const hashes = (e: Entry | undefined) => {
    const out = new Map<string, string>()
    for (const [f, v] of e ? fieldsOf('diary', e) : []) {
      out.set(f, hashOf(v))
      values.set(`${f}\n${hashOf(v)}`, v)
    }
    return out
  }
  const here = hashes(mine?.value)
  const there = new Map(alive.map((r) => [r.id, hashes(r.value)]))
  const had = (id: string, f: string): string | undefined => {
    const b = base.get(id)
    return typeof b === 'object' ? b[f] : b === OPEN ? OPEN : undefined
  }
  const known = (id: string) => base.get(id) !== undefined && base.get(id) !== GONE
  const fields = new Set([...here.keys(), ...[...there.values()].flatMap((t) => [...t.keys()]), ...rows.flatMap((r) => (typeof base.get(r.id) === 'object' ? Object.keys(base.get(r.id) as object) : []))])
  const plan: DayPlan = { local: mine, base: {}, pushes: [], conflict: null, again: false }

  // --- Dort lebt keine Zeile mehr -------------------------------------------------------
  if (alive.length === 0) {
    if (!mine) return { ...plan, local: undefined }
    // Danach hier neu eingetragen oder zurückgeholt ist kein Rest des Gelöschten: Das geht hinauf.
    const removed = known(mine.id) || (base.get(mine.id) === undefined && !input.revived && dead.some((r) => r.id === mine.id))
    const at = dead.find((r) => r.id === mine.id)?.revision ?? null
    const push = (): SeriesPush => ({ area: 'diary', id: mine.id, value: mine.value, expected: at, shared: Object.fromEntries(here) })
    if (!removed) return { ...plan, pushes: [push()] }
    const agreed = [...fields].every((f) => {
      const plain = new Set(dead.map((r) => had(r.id, f)).filter((h): h is string => h !== undefined && !h.startsWith(OUTDATED) && !h.startsWith(CLEARED)))
      return here.has(f) ? plain.size === 1 && plain.has(here.get(f)!) : plain.size === 0
    })
    if (here.size === 0 || agreed) return { ...plan, local: undefined }
    // Hier steht etwas, das der Löschende nicht kannte: gefragt ist nach dem ganzen Eintrag.
    const revision = at ?? Math.max(...dead.map((r) => r.revision))
    return { ...plan, base: { [key(mine.id)]: [revision, OPEN] }, conflict: { area: 'diary', id: mine.id, fields: [], theirs: null, mineGone: false, markN: 1, revision } }
  }

  // --- Je Feld --------------------------------------------------------------------------
  const keep = alive[0]
  const deletedHere = !mine && (rows.some((r) => known(r.id)) || alive.some((r) => doubt.has(r.id)))
  /** Der Eintrag selbst stand schon in Frage («dort gelöscht»), und inzwischen lebt der Tag unter anderer Kennung. */
  const wasGone = dead.some((r) => base.get(r.id) === OPEN)
  const outside = (f: string) => {
    const plain = new Set<string>()
    const old = new Set<string>()
    const asked = new Set<string>()
    for (const r of rows) {
      const w = had(r.id, f)
      if (isAsked(w)) asked.add(bare(w!))
      if (w === undefined || isAsked(w) || w.startsWith(CLEARED)) continue
      if (w.startsWith(OUTDATED)) old.add(bare(w))
      else plain.add(w)
    }
    return { plain, old, asked }
  }
  // Eine neue Zeile, die weiterführt, was hier gelöscht ist: Was sie darüber hinaus sagt, wird gefragt.
  const successors = new Set(
    deletedHere ? alive.filter((r) => !known(r.id) && [...there.get(r.id)!].some(([f, v]) => outside(f).plain.has(v) || outside(f).old.has(v))).map((r) => r.id) : [],
  )

  const judge = (f: string): Verdict => {
    const m = here.get(f) ?? ''
    const at = alive.map((r) => ({ id: r.id, v: there.get(r.id)!.get(f) ?? '', was: had(r.id, f) }))
    const { plain, old, asked } = outside(f)
    const live = new Set(at.map((x) => x.v).filter(Boolean))
    // Hier geleert und danach wieder eingetragen ist eine eigene Angabe, auch wenn eine andere Zeile denselben Wert trug.
    const own = m ? !plain.has(m) || plain.size > 1 || at.some((x) => x.was?.startsWith(CLEARED)) : plain.size > 0
    const open = new Map<string, string>()
    const rivals = at.flatMap((x) => {
      if (!x.v || x.v === m) return []
      // Offen ist der Wert, nicht die Zeile: Auch umgelegt bleibt die Frage dazu stehen.
      if (isAsked(x.was) || doubt.has(x.id) || clearedHere(x.was).includes(x.v)) return { ...x, kind: 'open' as const }
      if (x.was !== undefined && bare(x.was) === x.v) return []
      if (asked.has(x.v) && !plain.has(x.v)) return { ...x, kind: 'open' as const }
      if (x.was !== undefined) return { ...x, kind: 'changed' as const }
      // Kommt ein bekannter Wert in einer Zeile dazu, die ihn nicht hatte, wurde er nur umgelegt.
      if (plain.has(x.v) || (old.has(x.v) && (own || !known(x.id)))) return []
      return { ...x, kind: successors.has(x.id) ? ('open' as const) : ('added' as const) }
    })
    /** Eine Zeile hat verloren, was sie hatte: Dort hat es jemand geleert, der es kannte. */
    const cleared = at.filter((x) => x.v === '' && x.was !== undefined && !x.was.startsWith(OUTDATED) && !x.was.startsWith(CLEARED) && (x.was === OPEN || !isAsked(x.was)))
    let value = m
    const settle = (list: typeof rivals) => {
      if (list.length > 0) value = list[0].v
      for (const x of rivals) if (x.v !== value) open.set(x.id, x.v)
    }
    if (!own && m && !live.has(m)) {
      // Unser Wert ist dort nirgends mehr: wissentlich abgelöst oder geleert.
      value = ''
      settle([...rivals.filter((x) => x.kind === 'changed' && x.was === m), ...rivals.filter((x) => !(x.kind === 'changed' && x.was === m) && !doubt.has(x.id))])
    } else if (!own && m) {
      settle(rivals.filter((x) => x.kind === 'changed' && x.was === m))
      // Eine Zeile verlor ihn, eine andere trägt ihn noch: geleert, oder nur noch nicht fertig. Das fragt.
      if (value === m) for (const x of cleared) open.set(x.id, '')
    } else {
      settle(m ? [] : rivals.filter((x) => x.kind !== 'open' && (x.kind === 'added' || !own)))
      if (own && value === m) {
        const others = [...plain].filter((p) => p !== m)
        const holders = at.filter((x) => others.includes(x.v))
        if (m) {
          // Geändert wurde hier, was dort jemand geleert hat.
          if (!live.has(m)) for (const x of cleared) if (x.was === OPEN || others.includes(x.was!)) open.set(x.id, '')
          // Gewählt wurde hier, was dort jemand wissentlich weggenommen hat: noch einmal.
          if (open.size === 0 && !live.has(m)) {
            if (plain.has(m)) for (const x of holders) open.set(x.id, x.v)
            if (others.length > 0 && holders.length === 0) open.set(keep.id, '')
          }
        }
      }
    }
    if (wasGone && m && value === m && open.size === 0 && !live.has(m)) open.set(keep.id, '')
    return { value, open, own: own && value === m }
  }

  let verdicts = new Map([...fields].map((f) => [f, judge(f)]))

  // --- Fangnetz: was zusammen niemand mehr lesen könnte, bleibt je Seite, wie es ist, und wird gefragt ---
  const keepWants = (all: Map<string, Verdict>) => {
    const out = new Map<string, string>()
    for (const [f, v] of all) {
      const stands = there.get(keep.id)!.get(f) ?? ''
      const h = v.open.has(keep.id) || [...v.open.values()].includes('') ? stands : v.value
      if (h) out.set(f, h)
    }
    return out
  }
  const stamp = (field: 'updatedAt') => [mine?.value[field], ...alive.map((r) => r.value[field])].map((v) => String(v ?? '')).reduce((a, b) => (a > b ? a : b))
  const build = (want: Map<string, string>, id: string, like: Entry) => ({ ...valueOf('diary', new Map([...want].map(([f, h]) => [f, values.get(`${f}\n${h}`)])), like), id, updatedAt: stamp('updatedAt') || now })
  const localWants = (all: Map<string, Verdict>) => new Map([...all].flatMap(([f, v]) => (v.value ? [[f, v.value] as [string, string]] : [])))
  const fits = (all: Map<string, Verdict>) => {
    const local = localWants(all)
    return (local.size === 0 || isReadable('diary', build(local, keep.id, mine?.value ?? keep.value))) && isReadable('diary', build(keepWants(all), keep.id, keep.value))
  }
  const differs = [...verdicts].filter(([f, v]) => v.value !== (here.get(f) ?? '') || v.value !== (there.get(keep.id)!.get(f) ?? '')).map(([f]) => f)
  if (differs.length > 0 && !fits(verdicts)) {
    const apart = (f: string): Verdict => {
      const m = here.get(f) ?? ''
      const open = new Map(alive.flatMap((r) => { const v = there.get(r.id)!.get(f) ?? ''; return v !== m && (v || r.id === keep.id) ? [[r.id, v] as [string, string]] : [] }))
      return { value: m, open, own: verdicts.get(f)!.own }
    }
    const wanted = verdicts
    verdicts = new Map([...wanted].map(([f, v]) => [f, differs.includes(f) ? apart(f) : v]))
    for (const f of differs) {
      const tried = new Map(verdicts).set(f, wanted.get(f)!)
      if (fits(tried)) verdicts = tried
    }
  }

  /** Hier geleert, und andere Zeilen tragen es noch. */
  const marksFor = (f: string): string => {
    const v = verdicts.get(f)!
    const others = new Set(alive.slice(1).flatMap((r) => there.get(r.id)!.get(f) ?? []))
    return v.own && !v.value && v.open.size === 0 && others.size > 0 ? CLEARED + [...others].join(',') : ''
  }
  const disputed = [...verdicts].filter(([, v]) => v.open.size > 0).map(([f]) => f)
  /** Was dieses Gerät ab jetzt von einer Zeile weiss, so wie sie dort steht. */
  const standing = (id: string, whole = false): Record<string, string> => {
    const out: Record<string, string> = {}
    for (const [f, v] of verdicts) {
      const h = there.get(id)!.get(f) ?? ''
      const was = had(id, f)
      if (v.open.get(id) === h || (whole && h && (was === undefined || bare(was) !== h))) out[f] = OPEN + h
      else if (!h && id === keep.id && marksFor(f)) out[f] = marksFor(f)
      else if (!h) continue
      else if (h === v.value) out[f] = h
      else if (was === OUTDATED + h) out[f] = was
      // Hier entschieden, oder hier geleert, bevor etwas Neues kam: Das bleibt eine eigene Entscheidung, bis die Zeile weg ist.
      else out[f] = v.own || (!here.has(f) && outside(f).plain.has(h)) ? h : OUTDATED + h
    }
    return out
  }

  // --- Hier gelöscht, und etwas daran ist strittig: gefragt ist nach dem ganzen Tag, bis dahin bleibt alles stehen ---
  if (deletedHere && disputed.length > 0) {
    const union = new Map<string, string>()
    for (const f of fields) {
      const h = [...verdicts.get(f)!.open.values()].find(Boolean) ?? alive.map((r) => there.get(r.id)!.get(f)).find(Boolean)
      if (h) union.set(f, h)
    }
    for (const r of alive) plan.base[key(r.id)] = [r.revision, standing(r.id, true)]
    const theirs = build(union, keep.id, keep.value)
    return { ...plan, local: undefined, conflict: { area: 'diary', id: keep.id, fields: [], theirs, mineGone: true, markN: 0, revision: keep.revision, rows: alive.map((r) => r.id) } }
  }

  // --- Was hier steht ---------------------------------------------------------------------
  const want = localWants(verdicts)
  const sameHere = mine !== undefined && want.size === here.size && [...want].every(([f, h]) => here.get(f) === h)
  if (mine || want.size > 0) plan.local = { id: keep.id, value: sameHere ? (mine.id === keep.id ? mine.value : { ...mine.value, id: keep.id }) : build(want, keep.id, mine?.value ?? keep.value) }
  for (const r of alive) plan.base[key(r.id)] = [r.revision, standing(r.id)]

  if (disputed.length > 0) {
    const union = new Map(want)
    for (const f of disputed) {
      const h = [...verdicts.get(f)!.open.values()][0]
      if (h) union.set(f, h)
      else union.delete(f)
    }
    const holders = alive.filter((r) => disputed.some((f) => verdicts.get(f)!.open.has(r.id))).map((r) => r.id)
    plan.conflict = { area: 'diary', id: keep.id, fields: disputed, theirs: build(union, keep.id, plan.local!.value), mineGone: false, markN: 0, revision: keep.revision, rows: holders }
  }

  // --- Was dort stehen soll ---------------------------------------------------------------
  if (!plan.local) {
    // Der Tag ist hier gelöscht, und dieses Gerät kannte alles: alle Zeilen in einem Aufruf.
    for (const r of alive) plan.pushes.push({ area: 'diary', id: r.id, value: null, expected: r.revision, shared: null })
    return plan
  }
  const stands = there.get(keep.id)!
  const target = keepWants(verdicts)
  const later: SeriesPush[] = []
  let rejects = false
  for (const r of alive.slice(1)) {
    const t = there.get(r.id)!
    const is = standing(r.id)
    const next = new Map(t)
    let waits = false
    let blocked = false
    let carried = false
    for (const [f, h] of t) {
      const v = verdicts.get(f)!
      if (v.open.size > 0) {
        blocked = true
        continue
      }
      const k = stands.get(f) ?? ''
      if (v.value && !k) carried = true
      if (v.value === h) continue
      rejects = true
      if (v.value) next.set(f, v.value)
      else next.delete(f)
      /*
       * Steht der neue Wert schon in der bleibenden Zeile, geht das Alte erst, wenn die bestätigt ist: Sonst wüsste dieses
       * Gerät nach einer Ablehnung nicht mehr, dass es das Alte selbst ersetzt hat. Geleertes geht zugleich: Läse jemand
       * dazwischen, legte er das Geleerte um, und die Bedingung an der bleibenden Zeile hielte ihn nicht auf.
       */
      if (k && k === v.value) waits = true
    }
    const reduced = [...next].some(([f, h]) => t.get(f) !== h) || next.size !== t.size
    const write = (value: Entry | null, late: boolean) => {
      const shared = value && Object.fromEntries([...next].map(([f, h]) => [f, t.get(f) === h && is[f] !== undefined ? is[f] : h]))
      ;(late ? later : plan.pushes).push({ area: 'diary', id: r.id, value, expected: r.revision, shared, ...(late ? { after: key(keep.id) } : {}) })
    }
    if (blocked) {
      if (reduced) write(build(next, r.id, r.value), waits)
    } else if (!carried || waits) {
      // Umgelegtes steht erst in der bleibenden Zeile, dann geht diese.
      write(null, carried || waits)
    } else if (reduced) {
      write(build(next, r.id, r.value), false)
      plan.again = true
    } else write(null, true)
  }
  const moves = target.size !== stands.size || [...target].some(([f, h]) => stands.get(f) !== h)
  if (moves || rejects || later.length > 0) {
    const value = build(target, keep.id, moves ? plan.local.value : keep.value)
    if (!moves) value.updatedAt = now
    const shared: Record<string, string> = {}
    for (const [f, v] of verdicts) {
      const h = target.get(f) ?? ''
      if (v.open.get(keep.id) === h) shared[f] = OPEN + h
      else if (h) shared[f] = h
      else if (marksFor(f)) shared[f] = marksFor(f)
    }
    if (moves || rejects) plan.pushes.unshift({ area: 'diary', id: keep.id, value, expected: keep.revision, shared })
  }
  plan.pushes.push(...later)
  return plan
}

/** Eine Frage ist beantwortet: Was sie nannte, ist gesehen. Eine dritte Fassung bleibt offen und wird danach gefragt. */
export function answerDay(series: SeriesBase, c: Pick<Conflict, 'fields' | 'theirs' | 'rows'>): void {
  const theirs = c.theirs ? fieldsOf('diary', c.theirs) : new Map<string, unknown>()
  for (const id of c.rows ?? []) {
    const row = series[`diary/${id}`]
    if (!row || typeof row[1] !== 'object') continue
    const next = { ...row[1] }
    for (const f of c.fields.length > 0 ? c.fields : Object.keys(next)) {
      const h = theirs.has(f) ? hashOf(theirs.get(f)) : ''
      if (!isAsked(next[f]) || (next[f] !== OPEN && bare(next[f]) !== h)) continue
      if (h) next[f] = h
      else delete next[f]
    }
    series[`diary/${id}`] = [row[0], next]
  }
}

/**
 * Was dieses Gerät von einer Zeile weiss, das Gesendete ohne Antwort eingerechnet: `learned` (`syncMerge.ts`) mit den Zeichen
 * von oben. `later`: Dort wurde seither geschrieben. Steht trotzdem das Alte da, kam das Gesendete nie an, oder jemand hat
 * es gesehen und zurückgestellt. Zu unterscheiden ist das nicht, also ist es offen.
 */
export function learnedDay(theirs: Entry | null, base: Shared | undefined, sent: Shared | undefined, later: boolean): Shared | undefined {
  if (sent === undefined || base === OPEN) return base
  if (!theirs) return sent === GONE ? GONE : base
  const old = typeof base === 'object' ? base : {}
  const gone = typeof sent !== 'object'
  if (gone && typeof base !== 'object') return base
  const there = fieldsOf('diary', theirs)
  const said = (h: string | undefined) => (h === undefined || h.startsWith(CLEARED) ? '' : bare(h))
  const out = { ...old }
  let changed = false
  for (const f of new Set([...Object.keys(old), ...(gone ? [] : Object.keys(sent))])) {
    const s = gone ? undefined : sent[f]
    if (isAsked(old[f]) || isAsked(s) || said(s) === said(old[f])) continue
    const now = there.has(f) ? hashOf(there.get(f)) : ''
    if (now === said(s)) {
      if (s === undefined) delete out[f]
      else out[f] = s
    } else if (later && now === said(old[f])) out[f] = OPEN + now
    else continue
    changed = true
  }
  return changed ? out : base
}

/** Für den Weg je Kennung: Dort gibt es weder «überholt» noch «hier geleert». */
export function plainShared(shared: Shared): Shared {
  if (typeof shared !== 'object' || !Object.values(shared).some((h) => h.startsWith(OUTDATED) || h.startsWith(CLEARED))) return shared
  return Object.fromEntries(Object.entries(shared).flatMap(([f, h]) => (h.startsWith(CLEARED) ? [] : [[f, h.startsWith(OUTDATED) ? bare(h) : h]])))
}
