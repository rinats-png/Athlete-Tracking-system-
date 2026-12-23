import { expect, test } from '@playwright/test'

/**
 * MODELL zum Vorschlag docs/sync/VORSCHLAG-TAGESENTSCHEIDUNG.md, kein Produktcode und keine Abnahme. Zwei oder drei Geräte, ein Tag,
 * zwei Felder, ein Server mit Revision je Zeile. Durchgerechnet werden ALLE Reihenfolgen bis `KYDON_TIEFE` Schritte.
 *
 * Je Feld steht in der Zeile, welche Einträge gelten (`live`) und welche ein Mensch wissentlich abgelöst hat (`over`).
 * Zusammenführen ist Vereinigen: Reihenfolge, Wiederholung und verlorene Antworten ändern das Ergebnis nicht.
 */
const TIEFE = Number(process.env.KYDON_TIEFE ?? 4)
/** Absichtlich kaputte Fassungen: Der Prüfer muss jede finden. */
type Bruch = 'nichts' | 'löscht zu früh' | 'vergisst Abgelöstes' | 'gleiche Werte werden einer' | 'ohne Bedingung'

type Feld = 'w' | 's'
type Wert = number | null
interface Eintrag { id: number; v: Wert }
interface F { live: Eintrag[]; over: number[] }
type Tag = Record<Feld, F>
interface Zeile { rev: number; tag: Tag | null }
interface Lauf { rev: Record<string, number>; phase: 'gelesen' | 'bestätigt' }
interface Geraet { tag: Tag; eigene: string; zeigt: Record<Feld, Wert>; lauf: Lauf | null }
interface Welt {
  g: Geraet[]
  konto: Record<string, Zeile>
  rev: number
  n: number
  /** Das Buch des Prüfers: was getippt wurde, und welche Einträge jemand ablöste, der sie vor sich hatte. */
  getippt: { id: number; feld: Feld; v: Wert }[]
  abgeloest: number[]
  /** Einträge, die das Konto je hatte. */
  imKonto: number[]
}

const leer = (): Tag => ({ w: { live: [], over: [] }, s: { live: [], over: [] } })
const kopie = <T>(x: T): T => structuredClone(x)
const sortiert = (l: Eintrag[]) => l.sort((a, b) => a.id - b.id)

export function vereinige(a: Tag, b: Tag, bruch: Bruch = 'nichts'): Tag {
  const out = leer()
  for (const f of ['w', 's'] as const) {
    const over = [...new Set([...a[f].over, ...b[f].over])].sort((x, y) => x - y)
    let live = sortiert([...new Map([...a[f].live, ...b[f].live].map((e) => [e.id, e])).values()].filter((e) => !over.includes(e.id)))
    if (bruch === 'gleiche Werte werden einer') live = live.filter((e, i) => live.findIndex((x) => x.v === e.v) === i)
    out[f] = { live, over: bruch === 'vergisst Abgelöstes' ? [] : over }
  }
  return out
}
const werte = (f: F) => [...new Set(f.live.map((e) => e.v))]
const strittig = (f: F) => werte(f).length > 1
/** Was am Bildschirm steht: der eigene Wert, solange er gilt, sonst der einzige oder erste. */
const zeige = (g: Geraet) => {
  for (const f of ['w', 's'] as const) {
    const w = werte(g.tag[f])
    if (!w.includes(g.zeigt[f])) g.zeigt[f] = w.length ? w[0] : null
  }
}

function trageEin(w: Welt, i: number, f: Feld, v: Wert, alles: boolean) {
  const g = w.g[i]
  const id = ++w.n
  const weg = g.tag[f].live.filter((e) => alles || e.v === g.zeigt[f]).map((e) => e.id)
  g.tag[f] = { live: sortiert([...g.tag[f].live.filter((e) => !weg.includes(e.id)), { id, v }]), over: [...g.tag[f].over, ...weg].sort((a, b) => a - b) }
  g.zeigt[f] = v
  w.getippt.push({ id, feld: f, v })
  w.abgeloest.push(...weg)
}

type Schritt = string
/** Alle Handlungen, die gerade möglich sind. */
function moeglich(w: Welt): Schritt[] {
  const out: Schritt[] = []
  for (const i of w.g.keys()) {
    const g = w.g[i]
    out.push(`${i} Gewicht`, `${i} Schritte`)
    if (g.zeigt.w !== null) out.push(`${i} leert Gewicht`)
    if (strittig(g.tag.w)) out.push(`${i} antwortet hier`, `${i} antwortet dort`)
    if (!g.lauf) out.push(`${i} liest`)
    else if (g.lauf.phase === 'gelesen') out.push(`${i} schreibt`, `${i} schreibt, Antwort verloren`, `${i} bricht ab`)
    else out.push(`${i} räumt`, `${i} räumt, Antwort verloren`, `${i} bricht ab`)
  }
  return out
}

function tue(w: Welt, s: Schritt, bruch: Bruch) {
  const i = Number(s[0])
  const was = s.slice(2)
  const g = w.g[i]
  const lebend = () => Object.keys(w.konto).filter((k) => w.konto[k].tag).sort()
  if (was === 'Gewicht') trageEin(w, i, 'w', 60 + w.n, false)
  else if (was === 'Schritte') trageEin(w, i, 's', 5000 + w.n, false)
  else if (was === 'leert Gewicht') trageEin(w, i, 'w', null, false)
  else if (was === 'antwortet hier') trageEin(w, i, 'w', g.zeigt.w, true)
  else if (was === 'antwortet dort') trageEin(w, i, 'w', werte(g.tag.w).find((v) => v !== g.zeigt.w)!, true)
  else if (was === 'liest') {
    for (const k of lebend()) g.tag = vereinige(g.tag, w.konto[k].tag!, bruch)
    zeige(g)
    g.lauf = { rev: Object.fromEntries(Object.entries(w.konto).map(([k, z]) => [k, z.rev])), phase: 'gelesen' }
  } else if (was.startsWith('schreibt')) {
    // Es bleibt die kleinste Kennung, die beim Lesen lebte; ohne eine die eigene.
    const alle = Object.keys(g.lauf!.rev).filter((k) => w.konto[k]?.tag).sort()
    const bleibt = alle[0] ?? g.eigene
    const passt = bruch === 'ohne Bedingung' || (w.konto[bleibt]?.rev ?? 0) === (g.lauf!.rev[bleibt] ?? 0)
    if (passt) {
      w.konto[bleibt] = { rev: ++w.rev, tag: kopie(g.tag) }
      g.lauf!.rev[bleibt] = w.rev
      for (const f of ['w', 's'] as const) for (const e of g.tag[f].live) if (!w.imKonto.includes(e.id)) w.imKonto.push(e.id)
    }
    if (bruch === 'löscht zu früh') for (const k of alle) if (k !== bleibt && w.konto[k].rev === g.lauf!.rev[k]) w.konto[k] = { rev: ++w.rev, tag: null }
    g.lauf = passt && !was.endsWith('verloren') && alle.length > 1 && bruch !== 'löscht zu früh' ? { ...g.lauf!, phase: 'bestätigt' } : null
  } else if (was.startsWith('räumt')) {
    // Eine eigene Anfrage, erst nach der Bestätigung, je Zeile mit der gelesenen Revision.
    const alle = Object.keys(g.lauf!.rev).sort().filter((k) => w.konto[k]?.tag)
    for (const k of alle.slice(1)) if (w.konto[k].rev === g.lauf!.rev[k]) w.konto[k] = { rev: ++w.rev, tag: null }
    g.lauf = null
  } else g.lauf = null
}

function gleicheAb(w: Welt, i: number, bruch: Bruch) {
  w.g[i].lauf = null
  tue(w, `${i} liest`, bruch)
  tue(w, `${i} schreibt`, bruch)
  if (w.g[i].lauf) tue(w, `${i} räumt`, bruch)
}

function pruefe(vorher: Welt, bruch: Bruch): string | null {
  // Jederzeit: Was das Konto je hatte und niemand wissentlich ablöste, steht im Konto. Sonst ginge es mit dem Gerät verloren.
  const da = Object.values(vorher.konto).flatMap((z) => (z.tag ? [...z.tag.w.live, ...z.tag.s.live] : [])).map((e) => e.id)
  const fehlt = vorher.imKonto.find((id) => !da.includes(id) && !vorher.abgeloest.includes(id))
  if (fehlt !== undefined) return `Eintrag ${fehlt} ist aus dem Konto verschwunden`
  const w = kopie(vorher)
  for (let r = 0; r < 3; r++) for (const i of w.g.keys()) gleicheAb(w, i, bruch)
  for (const f of ['w', 's'] as const) {
    // Unabhängig vom Verfahren gerechnet: gültig ist, was getippt und von niemandem wissentlich abgelöst wurde.
    const soll = [...new Set(w.getippt.filter((e) => e.feld === f && !w.abgeloest.includes(e.id)).map((e) => String(e.v)))].sort()
    for (const [i, g] of w.g.entries()) {
      const ist = werte(g.tag[f]).map(String).sort()
      if (ist.join() !== soll.join()) return `Gerät ${i}, ${f}: gültig ist [${soll}], es kennt [${ist}]`
      if (soll.length === 1 && String(g.zeigt[f]) !== soll[0]) return `Gerät ${i}, ${f}: zeigt ${g.zeigt[f]}, gültig ist ${soll}`
    }
  }
  if (Object.values(w.konto).filter((z) => z.tag).length > 1) return 'zwei Zeilen bleiben'
  return null
}

function neu(schritte: Schritt[] = [], geraete = 2): Welt {
  const g = (eigene: string): Geraet => ({ tag: leer(), eigene, zeigt: { w: null, s: null }, lauf: null })
  const w: Welt = { g: ['a', 'b', 'c'].slice(0, geraete).map(g), konto: {}, rev: 0, n: 0, getippt: [], abgeloest: [], imKonto: [] }
  for (const s of schritte) tue(w, s, 'nichts')
  return w
}
/** Beide lesen das leere Konto, dann schreibt jedes seine eigene Zeile. */
const zugleich = ['0 liest', '1 liest', '0 schreibt', '1 schreibt']
const gleichViel = (): Welt => {
  const w = neu()
  for (const i of [0, 1]) trageEin(w, i, 'w', 50, false)
  for (const s of zugleich) tue(w, s, 'nichts')
  return w
}
const STARTS: Record<string, () => Welt> = {
  'nichts eingetragen': () => neu(),
  'eine Kennung, beide kennen sie': () => neu(['0 Gewicht', '0 Schritte', '0 liest', '0 schreibt', '1 liest', '1 bricht ab']),
  'zwei Kennungen, verschiedene Felder': () => neu(['0 Gewicht', '1 Schritte', ...zugleich]),
  'zwei Kennungen, derselbe Wert': gleichViel,
  'zwei Kennungen, verschiedene Werte': () => neu(['0 Gewicht', '1 Gewicht', ...zugleich]),
}
/** Das dritte Gerät hat nur die Zeile des ersten gelesen, bevor die des zweiten kam. */
const DREI = () => neu(['0 Gewicht', '1 Gewicht', '2 Schritte', '0 liest', '1 liest', '0 schreibt', '2 liest', '1 schreibt'], 3)

function besuche(start: Welt, tiefe: number, bruch: Bruch, hoechstens = 3) {
  const funde: string[] = []
  const gesehen = new Map<string, number>()
  let lagen = 0
  const geh = (w: Welt, rest: number, weg: Schritt[]) => {
    if (funde.length >= hoechstens) return
    const key = JSON.stringify(w)
    if ((gesehen.get(key) ?? -1) >= rest) return
    gesehen.set(key, rest)
    lagen++
    const f = pruefe(w, bruch)
    if (f) return void funde.push(`${f} :: ${weg.join('; ')}`)
    if (rest === 0) return
    for (const s of moeglich(w)) {
      const next = kopie(w)
      tue(next, s, bruch)
      geh(next, rest - 1, [...weg, s])
    }
  }
  geh(start, tiefe, [])
  return { lagen, funde }
}

for (const [name, start, tiefe] of [...Object.entries(STARTS).map(([n, s]) => [n, s, TIEFE] as const), ['drei Geräte, zwei Kennungen', DREI, Math.max(TIEFE - 1, 4)] as const])
  test(`${name}: alle Reihenfolgen bis ${tiefe} Schritte halten`, () => {
    test.setTimeout(3_600_000)
    const t = Date.now()
    const { lagen, funde } = besuche(start(), tiefe, 'nichts')
    console.log(`MODELL ${name}: ${lagen} Lagen, ${funde.length} Funde, ${((Date.now() - t) / 1000).toFixed(0)} s`)
    expect(funde).toEqual([])
  })

for (const bruch of ['löscht zu früh', 'vergisst Abgelöstes', 'gleiche Werte werden einer', 'ohne Bedingung'] as const)
  test(`Gegenprobe «${bruch}»: der Prüfer findet es`, () => {
    test.setTimeout(3_600_000)
    const funde = [...Object.values(STARTS), DREI].flatMap((s) => besuche(s(), 5, bruch, 1).funde)
    console.log(`MODELL Bruch ${bruch}: ${funde[0]}`)
    expect(funde).not.toEqual([])
  })
