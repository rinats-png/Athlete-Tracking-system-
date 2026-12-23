import { emptyAthlete } from '../src/lib/store/schema'
import { GONE, standing, takeTheirs, type Conflict, type Shared } from '../src/domain/syncMerge'
import { answerDay, settledDay, takeDay } from '../src/domain/syncDay'
import { reconcileSeries, type ReadRow, type SeriesBase, type SeriesPush } from '../src/domain/syncSeries'
import { fieldsOf, hashOf, remark, type DeletionMark, type Entry } from '../src/domain/syncRecords'

/**
 * Die kleine Welt der Tagesregel: zwei Geräte, ein Tag, zwei Felder. Jeder Handgriff und jeder
 * Schritt eines Abgleichs ist eine Handlung, und zwischen je zweien kann alles andere geschehen.
 * Gerechnet wird mit den echten reinen Funktionen (`syncSeries.ts`, `syncDay.ts`); Speicher, Netz
 * und Server sind hier nachgebaut, so klein es geht. Kein Zufall: Alle Reihenfolgen werden besucht.
 *
 * Geprüft wird jede erreichte Lage: Es wird Ruhe, und dann gelten die Datenregeln.
 */

export const FELDER = ['weightKg', 'steps'] as const
export type Feld = (typeof FELDER)[number]
const DAY = '2026-12-05'
const T0 = '2026-12-05T08:00:00.000Z'
const HUELLE = { day: DAY, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, adherence: null, sessions: [], note: '', createdAt: T0 }
const eintrag = (id: string, w: number | null, s: number | null): Entry => ({ id, ...HUELLE, weightKg: w, steps: s, updatedAt: T0 })

interface Zeile {
  id: string
  rev: number
  value: Entry | null
  /** Welche Ereignisse kannte, wer sie zuletzt schrieb. */
  kannte: number[]
}
interface Lauf { wissen: Record<string, number[]>; pushes: SeriesPush[]; bestaetigt: string[]; zweiter: boolean; runde: number; nochmal: boolean; sauber: boolean }
interface Geraet {
  diary: Entry[]
  marks: DeletionMark[]
  base: SeriesBase
  conflicts: Conflict[]
  sent: Record<string, Shared>
  cursor: number | null
  halfway: boolean
  lauf: Lauf | null
  /** Der letzte Lauf endete ohne Abbruch und ohne Rest. */
  fertig: boolean
  geloescht: Entry | null
  angelegt: number
  /** Welche Ereignisse der Mensch an diesem Gerät kennt: gesehen, oder in dem enthalten, was er sieht. */
  sah: number[]
  /** Zuletzt gelesen, je Kennung: was der Schreiber der Zeile kannte. */
  las: Record<string, number[]>
}
interface Ereignis {
  feld: Feld
  wert: number | null
  geraet: number
  kannte: number[]
}
export interface Welt { zeilen: Zeile[]; rev: number; geraete: [Geraet, Geraet]; buch: Ereignis[]; naechster: number; taten: number[] }

const leer = (): Geraet => ({ diary: [], marks: [], base: {}, conflicts: [], sent: {}, cursor: null, halfway: false, lauf: null, fertig: true, geloescht: null, angelegt: 0, sah: [], las: {} })
export const neueWelt = (): Welt => ({ zeilen: [], rev: 0, geraete: [leer(), leer()], buch: [], naechster: 60, taten: [] })
/** Wer etwas eingetragen, geändert, geleert oder gelöscht hat, auch einen leeren Tag. */
const beteiligt = (w: Welt) => [...new Set([...w.taten, ...w.buch.map((e) => e.geraet)])].sort()
export const kopie = (w: Welt): Welt => JSON.parse(JSON.stringify(w)) as Welt

const wertVon = (e: Entry | null | undefined, f: Feld): number | null => (e?.[f] as number | null | undefined) ?? null
export const zeigt = (g: Geraet, f: Feld): number | null => wertVon(g.diary[0], f)

/** Was an diesem Gerät eingetragen wurde, kennt der Mensch dort. */
const eigene = (w: Welt, i: number) => w.buch.forEach((e, n) => void (e.geraet === i && !w.geraete[i].sah.includes(n) && w.geraete[i].sah.push(n)))
const merke = (g: Geraet, w: Welt, f: Feld, kannte: number[]) => {
  for (const n of kannte) if (w.buch[n].feld === f && !g.sah.includes(n)) g.sah.push(n)
}

/** Ein Handgriff des Menschen: Was sich dabei ändert, hat er eingetragen, geleert oder gelöscht. */
function handgriff(w: Welt, i: number, tue: (g: Geraet) => void) {
  const g = w.geraete[i]
  const vorher = FELDER.map((f) => zeigt(g, f))
  tue(g)
  const kannte = [...g.sah].sort((a, b) => a - b)
  if (!w.taten.includes(i)) w.taten.push(i)
  FELDER.forEach((feld, n) => {
    if (zeigt(g, feld) !== vorher[n]) w.buch.push({ feld, wert: zeigt(g, feld), geraet: i, kannte })
  })
  eigene(w, i)
}

export const setze = (w: Welt, i: number, f: Feld, wert: number | null) =>
  handgriff(w, i, (g) => {
    if (g.diary.length === 0) {
      // Gerät 0 vergibt b, d, f …, Gerät 1 a, c, e …: So ist mal die eine, mal die andere Kennung die kleinere.
      const id = String.fromCharCode(98 - i + 2 * g.angelegt++)
      g.diary = [eintrag(id, null, null)]
    }
    g.diary = g.diary.map((e, n) => (n === 0 ? { ...e, [f]: wert } : e))
  })

function loesche(g: Geraet) {
  g.geloescht = g.diary[0]
  g.marks = remark(g.marks, 'diary', g.diary.map((e) => String(e.id)), [], T0)
  g.diary = []
}
function zurueck(g: Geraet) {
  g.diary = [g.geloescht!]
  g.marks = remark(g.marks, 'diary', [], [String(g.geloescht!.id)], T0)
  g.geloescht = null
}

/** Wie `decideConflict` in `sync.ts`. */
export function antworte(w: Welt, i: number, wahl: 'mine' | 'theirs') {
  const g = w.geraete[i]
  const c = g.conflicts[0]
  const mine = g.diary.find((e) => e.id === c.id)
  const orte = c.fields.length > 0 ? c.fields : [...new Set([...(mine ? fieldsOf('diary', mine).keys() : []), ...(c.theirs ? fieldsOf('diary', c.theirs).keys() : [])])]
  const key = `diary/${c.id}`
  const known = g.base[key]
  if (c.rows) answerDay(g.base, c)
  else if (!c.theirs) g.base[key] = [known?.[0] ?? c.revision ?? 0, GONE]
  else if (known && known[1] !== GONE) g.base[key] = [known[0], standing('diary', known[1], c.theirs)!]
  const mark = (gone: boolean) => {
    const m = g.marks.find((x) => x.id === c.id)
    const n = Math.max(m?.n ?? 0, c.markN) + (gone && c.markN > (m?.n ?? 0) ? 0 : 1)
    g.marks = [...g.marks.filter((x) => x !== m), { area: 'diary', id: c.id, at: T0, n, gone }]
  }
  const heute = !mine && c.theirs ? g.diary[0] : undefined
  if (wahl === 'theirs' && heute) g.diary = g.diary.map((e) => (e === heute ? takeDay(c, e) : e))
  else if (wahl === 'theirs') {
    const next = takeTheirs(c, mine)
    g.diary = [...g.diary.filter((e) => e.id !== c.id), ...(next ? [next] : [])]
    if (!c.theirs) mark(true)
    else if (c.mineGone || (!mine && next)) mark(false)
  } else if (!c.theirs) mark(false)
  g.conflicts = g.conflicts.filter((x) => x !== c)
  // Wer antwortet, hat beide Fassungen vor sich, und mit der dortigen, was ihr Schreiber abgelöst hat.
  for (const f of orte as Feld[]) for (const id of c.rows ?? [c.id]) merke(g, w, f, g.las[id] ?? [])
  const kannte = [...g.sah].sort((a, b) => a - b)
  for (const f of FELDER) if (orte.includes(f)) w.buch.push({ feld: f, wert: wertVon(g.diary.find((e) => e.id === c.id) ?? (wahl === 'mine' || heute ? g.diary[0] : null), f), geraet: i, kannte })
  eigene(w, i)
}

// --- Ein Abgleich, Schritt für Schritt ------------------------------------------------------

const ATHLET = emptyAthlete()

function lies(w: Welt, i: number, runde = 0) {
  const g = w.geraete[i]
  // Steht eine Frage offen, liest die App diesen Bestand ganz (`history` in `sync.ts`).
  const full = g.cursor === null || g.conflicts.length > 0
  const rows: ReadRow[] = w.zeilen.filter((z) => full || z.rev > g.cursor!).map((z) => ({ area: 'diary', id: z.id, revision: z.rev, value: z.value, day: DAY }))
  const plan = reconcileSeries({ ...ATHLET, diary: g.diary, deletions: g.marks } as never, rows, g.base, g.conflicts, { full, purgedThrough: 0, halfway: g.halfway, sent: g.sent })
  for (const r of rows) if (r.revision !== g.base[`diary/${r.id}`]?.[0] && !plan.left.has(`diary/${r.id}`)) delete g.sent[`diary/${r.id}`]
  g.diary = plan.local.diary as unknown as Entry[]
  g.marks = plan.local.deletions
  g.base = plan.base
  g.conflicts = plan.conflicts
  for (const p of plan.pushes) if (!p.after) unterwegs(g, p)
  if (plan.incomplete || plan.waiting) g.cursor = null
  else g.cursor = w.rev
  g.halfway = plan.pushes.length > 0
  g.fertig = false
  for (const z of w.zeilen) {
    if (!rows.some((x) => x.id === z.id)) continue
    g.las[z.id] = [...z.kannte]
    // Übernommen und zu sehen: Dann kennt dieser Mensch auch, was der Schreiber dabei abgelöst hat.
    for (const f of FELDER) if (z.value && wertVon(z.value, f) === zeigt(g, f)) merke(g, w, f, z.kannte)
  }
  // Was der Mensch zu einem Feld weiss, steckt nur dann in der Zeile, wenn dort steht, was er sieht. Zu einer offenen Frage nicht.
  const wissen = Object.fromEntries(plan.pushes.map((p) => [p.id, FELDER.filter((f) => wertVon(p.value, f) === zeigt(g, f)).flatMap((f) => g.sah.filter((n) => w.buch[n].feld === f))]))
  g.lauf = { wissen, pushes: plan.pushes, bestaetigt: [], zweiter: false, runde, nochmal: plan.incomplete, sauber: true }
  if (plan.pushes.length === 0) ende(w, i)
}
const unterwegs = (g: Geraet, p: SeriesPush) => {
  if (!p.value || p.shared != null) g.sent[`${p.area}/${p.id}`] = p.value ? p.shared! : GONE
}

/** Was jetzt hinausginge. */
const naechsteAnfrage = (l: Lauf): SeriesPush[] => l.pushes.filter((p) => (l.zweiter ? p.after !== undefined && l.bestaetigt.includes(p.after) : !p.after))

/** `push_series`: je Zeile Vergleich-und-Setze, alle in einer Transaktion. */
function server(w: Welt, p: SeriesPush, kannte: number[]): { status: string; revision: number | null } {
  const row = w.zeilen.find((z) => z.id === p.id)
  if (row && !p.value && !row.value) return { status: 'same', revision: row.rev }
  if (row?.value && p.value && JSON.stringify(row.value) === JSON.stringify(p.value)) return { status: 'same', revision: row.rev }
  if (!row) {
    if (!p.value) return { status: 'same', revision: null }
    if (p.expected != null) return { status: 'gone', revision: null }
    w.zeilen.push({ id: p.id, rev: ++w.rev, value: p.value, kannte })
    return { status: 'ok', revision: w.rev }
  }
  if (p.expected !== row.rev) return { status: 'conflict', revision: row.rev }
  row.value = p.value
  row.rev = ++w.rev
  row.kannte = [...new Set([...row.kannte, ...kannte])]
  return { status: 'ok', revision: row.rev }
}

function sende(w: Welt, i: number, was: 'kommt an' | 'Antwort verloren' | 'Abbruch') {
  const g = w.geraete[i]
  const l = g.lauf!
  const batch = naechsteAnfrage(l)
  if (l.zweiter) for (const p of batch) unterwegs(g, p)
  const antworten = was === 'Abbruch' ? [] : batch.map((p) => server(w, p, l.wissen[p.id]))
  if (was !== 'kommt an') {
    g.lauf = null
    return
  }
  const erledigt = new Set<string>()
  batch.forEach((p, n) => {
    const a = antworten[n]
    const key = `${p.area}/${p.id}`
    delete g.sent[key]
    if (a.status === 'ok' || a.status === 'same') {
      if (!p.value && a.status === 'same' && a.revision != null && a.revision !== p.expected) {
        l.sauber = false
        g.cursor = null
        // Inzwischen hier zurückgeholt: Gelöscht ist es dort, und damit ist dieses Löschen erledigt.
        if (g.diary.some((e) => e.id === p.id)) delete g.base[key]
      } else {
        erledigt.add(p.id)
        if (p.shared == null || a.revision == null) delete g.base[key]
        else g.base[key] = [a.revision, p.shared]
      }
      l.bestaetigt.push(key)
      const { theirs } = p
      if (theirs) g.conflicts = g.conflicts.map((c) => (c.id === p.id ? { ...c, theirs, revision: a.revision } : c))
      return
    }
    l.sauber = false
    if (a.status === 'gone' || (a.revision != null && g.cursor != null && a.revision <= g.cursor)) g.cursor = null
  })
  const fehlt = new Set(batch.filter((p) => !erledigt.has(p.id)).map((p) => p.with))
  for (const p of batch) if (erledigt.has(p.id) && p.value && !p.with && !fehlt.has(`diary/${p.id}`)) g.base[`diary/${p.id}`] = [g.base[`diary/${p.id}`][0], settledDay(g.base[`diary/${p.id}`][1])]
  if (!l.zweiter && l.pushes.some((p) => p.after)) {
    l.zweiter = true
    if (naechsteAnfrage(l).length > 0) return
    l.sauber = false
  }
  ende(w, i)
}

const RUNDEN = 4
function ende(w: Welt, i: number) {
  const g = w.geraete[i]
  const l = g.lauf!
  g.halfway = false
  g.lauf = null
  if (l.sauber && !l.nochmal) g.fertig = true
  else if (l.runde + 1 < RUNDEN) lies(w, i, l.runde + 1)
}

function weiter(w: Welt, i: number) {
  while (w.geraete[i].lauf) sende(w, i, 'kommt an')
}
export function gleicheAb(w: Welt, i: number) {
  weiter(w, i)
  lies(w, i)
  weiter(w, i)
}

// --- Handlungen --------------------------------------------------------------------------------

export type Handlung = [name: string, tue: (w: Welt) => void]
/** Alles, was in dieser Lage geschehen kann. */
export function moeglich(w: Welt): Handlung[] {
  const out: Handlung[] = []
  for (const i of [0, 1] as const) {
    const g = w.geraete[i]
    const n = 'AB'[i]
    for (const f of FELDER) {
      out.push([`${n} trägt ${f} ein`, (x) => setze(x, i, f, x.naechster++)])
      if (zeigt(g, f) !== null) out.push([`${n} leert ${f}`, (x) => setze(x, i, f, null)])
      const frueher = [...g.sah].reverse().map((e) => w.buch[e]).find((e) => e.feld === f && e.wert !== null && e.wert !== zeigt(g, f))
      if (frueher) out.push([`${n} stellt ${f} auf einen früheren Wert zurück`, (x) => setze(x, i, f, frueher.wert)])
    }
    if (g.diary.length > 0) out.push([`${n} löscht den Tag`, (x) => handgriff(x, i, loesche)])
    else if (g.geloescht) out.push([`${n} macht das Löschen rückgängig`, (x) => handgriff(x, i, zurueck)])
    if (g.conflicts.length > 0) for (const wahl of ['mine', 'theirs'] as const) out.push([`${n} antwortet «${wahl === 'mine' ? 'hier' : 'dort'}»`, (x) => antworte(x, i, wahl)])
    if (g.lauf) {
      out.push([`${n} schreibt weiter`, (x) => sende(x, i, 'kommt an')])
      out.push([`${n} schreibt, Antwort verloren`, (x) => sende(x, i, 'Antwort verloren')])
      out.push([`${n} bricht ab`, (x) => sende(x, i, 'Abbruch')])
    } else {
      out.push([`${n} gleicht ab`, (x) => gleicheAb(x, i)])
      out.push([`${n} liest und legt zusammen`, (x) => lies(x, i)])
    }
  }
  return out
}

// --- Die Lage, ohne Zufälliges ------------------------------------------------------------------------

const abdruecke = new Map<string, number>()
for (let v = 0; v < 400; v++) abdruecke.set(hashOf(v), v)

/** Zwei Lagen, die sich nur in Zahlen und Zählern unterscheiden, sind dieselbe. */
export function gestalt(w: Welt): string {
  const namen = new Map<number, number>()
  const v = (x: number | null) => (x === null ? '-' : (namen.get(x) ?? namen.set(x, namen.size).get(x)!))
  const h = (s: string) => s.replace(/2-[0-9a-z]+-[0-9a-z]+/g, (x) => String(v(abdruecke.get(x) ?? -1)))
  const sh = (s: Shared) => (typeof s === 'string' ? `"${s}"` : FELDER.map((f) => (s[f] === undefined ? '-' : h(s[f]))).join(','))
  const e = (x: Entry | null | undefined) => (x ? `${String(x.id)}:${v(wertVon(x, 'weightKg'))},${v(wertVon(x, 'steps'))}` : '0')
  const revs = [...new Set([0, w.rev, ...w.zeilen.map((z) => z.rev), ...w.geraete.flatMap((g) => [g.cursor ?? 0, ...Object.values(g.base).map((b) => b[0]), ...(g.lauf?.pushes ?? []).map((p) => p.expected ?? 0)])])].sort((a, b) => a - b)
  const r = (x: number | null | undefined) => (x == null ? '-' : revs.indexOf(x))
  const sort = (o: string[]) => o.sort().join(' ')
  const nachId = <T extends { id: string }>(o: readonly T[]) => [...o].sort((p, q) => (p.id < q.id ? -1 : 1))
  const eintraege = <T,>(o: Record<string, T>) => Object.entries(o).sort(([p], [q]) => (p < q ? -1 : 1))
  const teile = [
    nachId(w.zeilen).map((z) => `${z.id}@${r(z.rev)}${e(z.value)}`).join(' '),
    ...w.geraete.map((g) =>
      [
        g.diary.map(e).join(' '),
        sort(g.marks.map((m) => `${m.id}${m.gone ? '-' : '+'}${m.n}`)),
        eintraege(g.base).map(([k, [rev, s]]) => `${k.slice(6)}@${r(rev)}${sh(s)}`).join(' '),
        eintraege(g.sent).map(([k, s]) => `${k.slice(6)}${sh(s)}`).join(' '),
        g.conflicts.map((c) => `${c.id}[${c.fields.join()}]${e(c.theirs)}${c.mineGone}${c.rows?.join() ?? ''}`).join(' '),
        `${r(g.cursor)}${g.halfway}${g.fertig}${g.angelegt}`,
        e(g.geloescht),
        g.lauf ? `${g.lauf.runde}${g.lauf.zweiter}${g.lauf.sauber}${g.lauf.nochmal}${g.lauf.bestaetigt.join()}${g.lauf.pushes.map((p) => `${p.id}${r(p.expected)}${e(p.value)}${p.shared ? sh(p.shared) : ''}${p.after ?? ''}`).join(' ')}` : '',
      ].join('|'),
    ),
  ]
  // Ereignisse, die ein späteres mit Kenntnis abgelöst hat und deren Wert nirgends mehr vorkommt, können nichts mehr zeigen.
  const lebt = w.buch.map((x, n) => (x.wert !== null && namen.has(x.wert)) || !w.buch.some((y, k) => k > n && y.feld === x.feld && y.kannte.includes(n)))
  const nr = new Map<number, number>()
  w.buch.forEach((_, n) => lebt[n] && nr.set(n, nr.size))
  const nrn = (o: number[]) => o.flatMap((k) => nr.get(k) ?? []).sort((a, b) => a - b).join('.')
  teile.push(w.buch.flatMap((x, n) => (lebt[n] ? [`${x.feld[0]}${v(x.wert)}${x.geraet}:${nrn(x.kannte)}`] : [])).join(' '))
  teile.push(w.geraete.map((g) => `${nrn(g.sah)};${eintraege(g.las).map(([k, o]) => k + nrn(o)).join()}`).join('/'), nachId(w.zeilen).map((z) => nrn(z.kannte)).join('/'), beteiligt(w).join(''))
  return teile.join('\n')
}

// --- Was am Ende gelten muss ------------------------------------------------------------------------------

const lebende = (w: Welt) => w.zeilen.filter((z) => z.value !== null)
const inhalt = (e: Entry | null | undefined) => FELDER.map((f) => wertVon(e, f)).join('/')
const bild = (w: Welt) => `${w.rev}${JSON.stringify(w.geraete.map((g) => [g.diary, g.conflicts, g.base]))}`

/** Bis nichts mehr geschieht. Was dabei nicht stimmt, als Satz. */
function ruhe(w: Welt, zeig?: Zeig): string | null {
  for (let n = 0; n < 10; n++) {
    const vorher = bild(w)
    for (const i of [0, 1]) {
      gleicheAb(w, i)
      zeig?.(`Ruhe ${'AB'[i]}`, w)
      const g = w.geraete[i]
      if (!g.fertig || g.conflicts.length > 0) continue
      const dort = lebende(w)
      const einig = FELDER.every((f) => dort.every((z) => [null, zeigt(g, f)].includes(wertVon(z.value, f))) && (zeigt(g, f) === null || dort.some((z) => wertVon(z.value, f) === zeigt(g, f))))
      if (!einig) return `Gerät ${'AB'[i]} meldet «abgeglichen», zeigt aber ${inhalt(g.diary[0])}, dort steht ${dort.map((z) => `${z.id}:${inhalt(z.value)}`).join(' ')}`
    }
    if (vorher === bild(w)) return null
  }
  return 'kommt nie zur Ruhe'
}

/**
 * Ist etwas still verloren? Belegt wird mit dem Inhalt, wie in der App:
 *
 * 1. Jeder eingetragene Wert steht im Konto, oder jemand hat ihn ersetzt oder geleert, der diesen Wert kannte.
 * 2. Was im Konto steht, hat niemand, der diese Angabe kannte, danach ersetzt oder geleert. Sonst ist Altes zurückgekommen.
 */
function verloren(w: Welt, ausser: ReadonlySet<Feld>): string | null {
  for (const feld of FELDER) {
    if (ausser.has(feld)) continue
    const jetzt = lebende(w).map((z) => wertVon(z.value, feld)).find((x) => x !== null) ?? null
    const hier = w.buch.map((e, n) => ({ ...e, n })).filter((e) => e.feld === feld)
    const kenntWert = (y: Ereignis, wert: number | null) => y.kannte.some((k) => w.buch[k].feld === feld && w.buch[k].wert === wert)
    for (const e of hier) {
      if (e.wert === null || e.wert === jetzt) continue
      if (!hier.some((y) => y.n !== e.n && y.wert !== e.wert && kenntWert(y, e.wert))) return `still verloren: ${feld} ${e.wert} von Gerät ${'AB'[e.geraet]}, im Konto ${jetzt ?? 'nichts'}`
    }
    if (hier.length > 0 && !hier.some((e) => e.wert === jetzt && !hier.some((y) => y.wert !== jetzt && y.kannte.includes(e.n)))) return `still zurück: ${feld} ${jetzt ?? 'leer'}, obwohl es jemand ersetzt hat, der es kannte`
  }
  return null
}

function geprueft(w: Welt, zeig?: Zeig): string | null {
  const unruhe = ruhe(w, zeig)
  if (unruhe) return unruhe
  const strittig = new Set<Feld>()
  for (const g of w.geraete) {
    for (const c of g.conflicts) {
      const mine = g.diary.find((e) => e.id === c.id)
      if (inhalt(mine) === inhalt(c.theirs)) return `leere Rückfrage: ${JSON.stringify(c)}`
      for (const f of c.fields.length > 0 ? (c.fields as Feld[]) : FELDER) strittig.add(f)
    }
  }
  const fragt = w.geraete.some((g) => g.conflicts.length > 0)
  const weg = verloren(w, strittig)
  if (weg) return weg
  if (fragt) return beteiligt(w).length < 2 ? 'fragt, obwohl nur ein Gerät etwas geändert hat' : null
  if (w.geraete.some((g) => !g.fertig)) return 'wird nie fertig, obwohl nichts offen ist'
  const zeilen = lebende(w)
  if (zeilen.length > 1) return `zwei Zeilen bleiben stehen: ${zeilen.map((z) => z.id).join()}`
  const [a, b] = w.geraete.map((g) => g.diary.map((e) => `${String(e.id)}:${inhalt(e)}`).join())
  if (a !== b) return `die Geräte zeigen Verschiedenes: ${a} und ${b}`
  return null
}

const WEGE: Record<string, (w: Welt) => void> = {
  'immer «hier»': (w) => antworte(w, w.geraete[0].conflicts.length > 0 ? 0 : 1, 'mine'),
  'immer «dort»': (w) => antworte(w, w.geraete[1].conflicts.length > 0 ? 1 : 0, 'theirs'),
  'beide zugleich «hier»': (w) => w.geraete.forEach((g, i) => void (g.conflicts.length > 0 && antworte(w, i, 'mine'))),
}

type Zeig = (was: string, w: Welt) => void
/** `null`: In dieser Lage hält alles. */
export function pruefe(anfang: Welt, zeig?: Zeig): string | null {
  const w = kopie(anfang)
  const fund = geprueft(w, zeig)
  if (fund || w.geraete.every((g) => g.conflicts.length === 0)) return fund
  for (const [name, antwort] of Object.entries(WEGE)) {
    const x = kopie(w)
    for (let n = 0; x.geraete.some((g) => g.conflicts.length > 0); n++) {
      if (n === 8) return `nach acht Antworten (${name}) wird immer noch gefragt`
      antwort(x)
      zeig?.(name, x)
      const dann = geprueft(x, zeig)
      if (dann) return `${dann} (beantwortet: ${name})`
    }
  }
  return null
}

export interface Fund { schritte: string[]; was: string }

/** Alle Reihenfolgen ab `start` bis `tiefe` Handlungen. Jede Lage einmal. */
export function besuche(start: Welt, tiefe: number, hoechstens = 5): { lagen: number; funde: Fund[] } {
  const gesehen = new Set([gestalt(start)])
  const funde: Fund[] = []
  let rand: { w: string; schritte: string[] }[] = [{ w: JSON.stringify(start), schritte: [] }]
  for (let t = 0; t <= tiefe && rand.length > 0; t++) {
    const naechste: typeof rand = []
    for (const { w, schritte } of rand) {
      const lage = JSON.parse(w) as Welt
      const was = pruefe(lage)
      if (was) {
        funde.push({ schritte, was })
        if (funde.length >= hoechstens) return { lagen: gesehen.size, funde }
        // Was hier schon falsch ist, ist es auch danach: Weitergegangen wird nur von Lagen, die halten.
        continue
      }
      if (t === tiefe) continue
      for (const [name, tue] of moeglich(lage)) {
        const x = JSON.parse(w) as Welt
        tue(x)
        const g = gestalt(x)
        if (gesehen.has(g)) continue
        gesehen.add(g)
        naechste.push({ w: JSON.stringify(x), schritte: [...schritte, name] })
      }
    }
    rand = naechste
  }
  return { lagen: gesehen.size, funde }
}

/** Handlungen nach ihrem Namen ausführen, wie ein Fund sie nennt. */
export function spiele(w: Welt, schritte: readonly string[]): Welt {
  for (const s of schritte) {
    const tue = moeglich(w).find(([name]) => name === s)?.[1]
    if (!tue) throw new Error(`«${s}» geht hier nicht; möglich: ${moeglich(w).map(([n]) => n).join(', ')}`)
    tue(w)
  }
  return w
}
