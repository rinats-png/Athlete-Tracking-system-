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
 * Im gemeinsamen Stand einer Zeile steht je Feld ein Fingerabdruck: bekannt, und hier gilt er oder wurde hier ersetzt. Dazu:
 *   `?…`    offen: gelesen, aber dazu steht eine Frage. `?` allein: Dort steht nichts, oder es ist nicht bekannt, was.
 *   `~…`    überholt: Dort noch zu lesen, aber anderswo wissentlich ersetzt; niemand hier hat das entschieden.
 *   `…!x,y` hier ersetzt oder geleert, und noch nicht bestätigt, dass es dort weg ist. Steht genau das später wieder da, kann
 *           es Altes sein, das ein anderes Gerät eben noch umgelegt hat, oder jemand hat es zurückgestellt: Das wird gefragt.
 *
 * Rein: kein Speicher, kein Netz.
 */

const OUTDATED = '~'
const REPLACED = '!'
interface Mark {
  open: boolean
  outdated: boolean
  /** Was dort steht; '' = nichts. */
  hash: string
  /** Hier ersetzt, noch nicht bestätigt. */
  replaced: string[]
}
function markOf(h: string): Mark {
  const [front, rest] = h.split(REPLACED) as [string, string | undefined]
  const open = front.startsWith(OPEN)
  const outdated = front.startsWith(OUTDATED)
  return { open, outdated, hash: open || outdated ? front.slice(1) : front, replaced: rest ? rest.split(',') : [] }
}
const withReplaced = (hash: string, replaced: Iterable<string>): string => {
  const list = [...new Set(replaced)].filter((x) => x && x !== hash)
  return list.length > 0 ? `${hash}${REPLACED}${list.sort().join(',')}` : hash
}
/** Ist hier etwas ersetzt, das dort noch nicht bestätigt weg ist? Dann gilt weiter die Tagesregel, auch wenn nur noch eine Zeile lebt. */
export const hasReplaced = (shared: Shared | undefined): boolean => typeof shared === 'object' && Object.values(shared).some((h) => h.includes(REPLACED))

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
  /** Hier geändert, auch wenn dann ein fremder Wert übernommen ist: Was dieses Gerät kannte, ist damit ersetzt. */
  changed: boolean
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
  const had = (id: string, f: string): Mark | undefined => {
    const b = base.get(id)
    const h = typeof b === 'object' ? b[f] : b === OPEN ? OPEN : undefined
    return h === undefined ? undefined : markOf(h)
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
    // Festgehalten ist, welche Löschung hier überschrieben wird: Steht danach eine spätere dort, galt sie dem Gesendeten.
    if (!removed) return { ...plan, base: at === null ? {} : { [key(mine.id)]: [at, GONE] }, pushes: [{ area: 'diary', id: mine.id, value: mine.value, expected: at, shared: Object.fromEntries(here) }] }
    const agreed = [...fields].every((f) => {
      const marks = dead.flatMap((r) => had(r.id, f) ?? []).filter((w) => !w.outdated)
      const said = new Set(marks.map((w) => (w.open ? OPEN : w.hash)))
      return marks.every((w) => w.replaced.length === 0) && (here.has(f) ? said.size === 1 && said.has(here.get(f)!) : said.size === 0)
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
  const wasGone = (f: string, m: string) => dead.some((r) => base.get(r.id) === OPEN || had(r.id, f)?.replaced.includes(m))
  const outside = (f: string) => {
    /** Was dieses Gerät von diesem Feld kennt: gültig oder hier ersetzt, überholt, offen. */
    const plain = new Set<string>()
    const old = new Set<string>()
    const asked = new Set<string>()
    let unsettled = false
    for (const r of rows) {
      const w = had(r.id, f)
      if (!w) continue
      // Hier ersetzt, und hier steht etwas anderes, als in dieser Zeile zuletzt bekannt war: eine eigene Angabe.
      if (w.replaced.length > 0 && r.value && w.hash !== (here.get(f) ?? '')) unsettled = true
      if (w.hash === '') continue
      ;(w.open ? asked : w.outdated ? old : plain).add(w.hash)
    }
    return { plain, old, asked, unsettled }
  }
  // Eine neue Zeile, die weiterführt, was hier gelöscht ist: Was sie darüber hinaus sagt, wird gefragt.
  const successors = new Set(
    deletedHere ? alive.filter((r) => !known(r.id) && [...there.get(r.id)!].some(([f, v]) => outside(f).plain.has(v) || outside(f).old.has(v))).map((r) => r.id) : [],
  )

  const judge = (f: string): Verdict => {
    const m = here.get(f) ?? ''
    const at = alive.map((r) => ({ id: r.id, v: there.get(r.id)!.get(f) ?? '', was: had(r.id, f) }))
    const { plain, old, asked, unsettled } = outside(f)
    const live = new Set(at.map((x) => x.v).filter(Boolean))
    const own = unsettled || (m ? !plain.has(m) || plain.size > 1 : plain.size > 0)
    const open = new Map<string, string>()
    const rivals = at.flatMap((x) => {
      if (!x.v || x.v === m) return []
      const { was } = x
      // Offen ist der Wert, nicht die Zeile: Auch umgelegt bleibt die Frage dazu stehen.
      if (was?.open || doubt.has(x.id) || was?.replaced.includes(x.v)) return { ...x, kind: 'open' as const }
      if (was?.hash === x.v) return []
      if (asked.has(x.v) && !plain.has(x.v)) return { ...x, kind: 'open' as const }
      if (was?.hash) return { ...x, kind: 'changed' as const }
      // Kommt ein bekannter Wert in einer Zeile dazu, die ihn nicht hatte, wurde er nur umgelegt.
      if (plain.has(x.v) || (old.has(x.v) && (own || !known(x.id)))) return []
      return { ...x, kind: successors.has(x.id) ? ('open' as const) : ('added' as const) }
    })
    /** Eine Zeile hat verloren, was sie hatte: Dort hat es jemand geleert, der es kannte. */
    const cleared = at.filter((x) => x.v === '' && x.was && !x.was.outdated && (x.was.open ? x.was.hash === '' : x.was.hash !== ''))
    let value = m
    const settle = (list: typeof rivals) => {
      if (list.length > 0) value = list[0].v
      for (const x of rivals) if (x.v !== value) open.set(x.id, x.v)
    }
    if (!own && m && !live.has(m)) {
      // Unser Wert ist dort nirgends mehr: wissentlich abgelöst oder geleert.
      value = ''
      const next = (x: (typeof rivals)[number]) => x.kind === 'changed' && x.was?.hash === m
      // Was hier selbst ersetzt wurde, rückt nicht still nach.
      settle([...rivals.filter(next), ...rivals.filter((x) => !next(x) && !doubt.has(x.id) && !x.was?.replaced.includes(x.v))])
    } else if (!own && m) {
      settle(rivals.filter((x) => x.kind === 'changed' && x.was?.hash === m))
      // Eine Zeile verlor ihn, eine andere trägt ihn noch: geleert, oder nur noch nicht fertig. Das fragt.
      if (value === m) for (const x of cleared) open.set(x.id, '')
    } else {
      settle(m ? [] : rivals.filter((x) => x.kind !== 'open' && (x.kind === 'added' || !own)))
      if (own && m && value === m && !live.has(m)) {
        const others = [...plain].filter((p) => p !== m)
        const holders = at.filter((x) => others.includes(x.v))
        // Geändert wurde hier, was dort jemand geleert hat.
        for (const x of cleared) if (x.was!.open || others.includes(x.was!.hash)) open.set(x.id, '')
        // Gewählt wurde hier, was dort jemand wissentlich weggenommen hat: noch einmal.
        if (open.size === 0) {
          if (plain.has(m)) for (const x of holders) open.set(x.id, x.v)
          if (others.length > 0 && holders.length === 0) open.set(keep.id, '')
        }
      }
    }
    if (m && value === m && open.size === 0 && !live.has(m) && wasGone(f, m)) open.set(keep.id, '')
    return { value, open, own: own && value === m, changed: own }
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
      return { value: m, open, own: verdicts.get(f)!.own, changed: verdicts.get(f)!.changed }
    }
    const wanted = verdicts
    verdicts = new Map([...wanted].map(([f, v]) => [f, differs.includes(f) ? apart(f) : v]))
    for (const f of differs) {
      const tried = new Map(verdicts).set(f, wanted.get(f)!)
      if (fits(tried)) verdicts = tried
    }
  }

  const disputed = [...verdicts].filter(([, v]) => v.open.size > 0).map(([f]) => f)
  /** Hier ersetzt oder geleert, und eine Zeile trägt es noch, oder ob sie es noch trägt, ist nicht bestätigt. */
  const replacing = (f: string): Set<string> => {
    const v = verdicts.get(f)!
    if (v.open.size > 0) return new Set()
    const carried = v.changed ? alive.slice(1).map((r) => there.get(r.id)!.get(f) ?? '').filter((h) => v.own || outside(f).plain.has(h)) : []
    return new Set([...(had(keep.id, f)?.replaced ?? []), ...carried].filter((h) => h && h !== v.value))
  }
  /** Was dieses Gerät ab jetzt von einer Zeile weiss, so wie sie dort steht. */
  const standing = (id: string, whole = false): Record<string, string> => {
    const out: Record<string, string> = {}
    for (const [f, v] of verdicts) {
      const h = there.get(id)!.get(f) ?? ''
      const was = had(id, f)
      const plain = !h ? '' : h === v.value || v.own ? h : OUTDATED + h
      if (v.open.get(id) === h || (whole && h && (!was || was.open || was.hash !== h))) out[f] = OPEN + h
      else if (was?.outdated && was.hash === h && h !== v.value) out[f] = OUTDATED + h
      else {
        const noted = id === keep.id ? withReplaced(plain, replacing(f)) : plain
        if (noted) out[f] = noted
      }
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
  // Auch wenn sich an ihr nichts ändert: Verliert eine andere Zeile, was hier ersetzt ist, wird die bleibende mitgeschrieben,
  // in derselben Anfrage. Wer dazwischen beide las und das Alte umlegen will, prallt an ihr ab.
  let touched = [...fields].some((f) => (had(keep.id, f)?.replaced.length ?? 0) > 0)
  for (const r of alive.slice(1)) {
    const t = there.get(r.id)!
    const is = standing(r.id)
    const next = new Map(t)
    let blocked = false
    let carried = false
    for (const [f, h] of t) {
      const v = verdicts.get(f)!
      if (v.open.size > 0) blocked = true
      else if (v.value === h) carried ||= stands.get(f) !== h
      else {
        touched = true
        if (v.value) next.set(f, v.value)
        else next.delete(f)
      }
    }
    const reduced = [...next].some(([f, h]) => t.get(f) !== h) || next.size !== t.size
    const reduce = () => {
      const shared = Object.fromEntries([...next].map(([f, h]) => [f, t.get(f) === h && is[f] !== undefined ? is[f] : h]))
      plan.pushes.push({ area: 'diary', id: r.id, value: build(next, r.id, r.value), expected: r.revision, shared, with: key(keep.id) })
    }
    const remove = (): SeriesPush => ({ area: 'diary', id: r.id, value: null, expected: r.revision, shared: null })
    if (blocked) {
      if (reduced) reduce()
    } else if (!carried) plan.pushes.push({ ...remove(), with: key(keep.id) })
    else if (reduced) {
      reduce()
      plan.again = true
    } else later.push({ ...remove(), after: key(keep.id) }) // Umgelegtes steht erst in der bleibenden Zeile, dann geht diese.
  }
  const moves = target.size !== stands.size || [...target].some(([f, h]) => stands.get(f) !== h)
  if (moves || touched || later.length > 0) {
    const value = build(target, keep.id, moves ? plan.local.value : keep.value)
    if (!moves) value.updatedAt = now
    const shared: Record<string, string> = {}
    for (const [f, v] of verdicts) {
      const h = target.get(f) ?? ''
      const noted = v.open.get(keep.id) === h ? OPEN + h : withReplaced(h, replacing(f))
      if (noted) shared[f] = noted
    }
    plan.pushes.unshift({ area: 'diary', id: keep.id, value, expected: keep.revision, shared })
  }
  plan.pushes.push(...later)
  return plan
}

/**
 * Die Antwort «dort» gilt für den Tag. Ist der hiesige Eintrag seit der Frage gelöscht und für diesen Tag schon ein neuer da,
 * geht sie in den: Zwei Einträge für einen Tag legt keine Antwort an.
 */
export function takeDay(c: Pick<Conflict, 'fields' | 'theirs'>, today: Entry): Entry {
  const theirs = fieldsOf('diary', c.theirs!)
  const own = fieldsOf('diary', today)
  for (const f of c.fields.length > 0 ? c.fields : theirs.keys()) {
    if (theirs.has(f)) own.set(f, theirs.get(f))
    else own.delete(f)
  }
  return valueOf('diary', own, today)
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
      const w = next[f] === undefined ? undefined : markOf(next[f])
      if (!w?.open || (w.hash !== '' && w.hash !== h)) continue
      if (h) next[f] = h
      else delete next[f]
    }
    series[`diary/${id}`] = [row[0], next]
  }
}

/**
 * Was dieses Gerät von einer Zeile weiss, das Gesendete ohne Antwort eingerechnet: `learned` (`syncMerge.ts`) mit den Zeichen
 * von oben. `later`: Dort wurde seither geschrieben. Steht dort nicht das Gesendete, kam es nie an, oder jemand hat es gesehen
 * und geändert oder zurückgestellt. Zu unterscheiden ist das nicht, also wird gefragt, sobald das Eigene abweicht.
 */
export function learnedDay(theirs: Entry | null, base: Shared | undefined, sent: Shared | undefined, later: boolean): Shared | undefined {
  if (sent === undefined || base === OPEN) return base
  if (sent === GONE && (!theirs || typeof base !== 'object')) return theirs ? base : GONE
  const old = typeof base === 'object' ? base : {}
  const there = theirs ? fieldsOf('diary', theirs) : null
  const said = (h: string | undefined) => (h === undefined ? '' : markOf(h).hash)
  const out = { ...old }
  let changed = false
  for (const f of new Set([...Object.keys(old), ...(typeof sent === 'object' ? Object.keys(sent) : [])])) {
    const s = typeof sent === 'object' ? sent[f] : undefined
    if (old[f]?.startsWith(OPEN) || s?.startsWith(OPEN) || said(s) === said(old[f])) continue
    const now = there?.has(f) ? hashOf(there.get(f)) : ''
    // Dort gelöscht: Ob der Löschende das Gesendete vor sich hatte oder das davor, weiss niemand.
    if (!there) {
      if (!later) continue
      out[f] = withReplaced('', [said(old[f]), said(s)])
    } else if (now === said(s)) {
      if (s === undefined) delete out[f]
      else out[f] = s
    } else if (later && now === said(old[f])) {
      if (now) out[f] = withReplaced('', [now])
      else out[f] = OPEN
    } else if (later) out[f] = OPEN + now
    else continue
    changed = true
  }
  return changed ? out : base
}

/** Die bleibende Zeile ist geschrieben, und alles, was mit ihr gehen sollte, ist bestätigt: Ersetztes kann nicht mehr zurückkommen. */
export function settledDay(shared: Shared): Shared {
  if (typeof shared !== 'object' || !hasReplaced(shared)) return shared
  return Object.fromEntries(Object.entries(shared).flatMap(([f, h]) => (h.split(REPLACED)[0] ? [[f, h.split(REPLACED)[0]]] : [])))
}

/** Für den Weg je Kennung: Dort gibt es weder «überholt» noch «hier ersetzt». */
export function plainShared(shared: Shared): Shared {
  if (typeof shared !== 'object' || !Object.values(shared).some((h) => h.startsWith(OUTDATED) || h.includes(REPLACED))) return shared
  return Object.fromEntries(
    Object.entries(shared).flatMap(([f, h]) => {
      const w = markOf(h)
      return w.open ? [[f, OPEN + w.hash]] : w.hash ? [[f, w.hash]] : []
    }),
  )
}
