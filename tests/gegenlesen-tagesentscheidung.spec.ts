import { expect, test } from '@playwright/test'

/**
 * Fremdprüfung zu docs/sync/VORSCHLAG-TAGESENTSCHEIDUNG.md (`e8e65e0b`). Eigenes Modell, unabhängig vom dortigen:
 *
 * - Der Prüfer führt Buch darüber, welche Einträge der Mensch vor sich hatte, als er zu tippen begann. Im Vorschlag schreibt
 *   dieselbe Zeile Code «abgelöst» in die Regel und ins Buch des Prüfers; einen Fehler darin kann er nicht finden.
 * - Tippen dauert: Zwischen Beginn und Fertig kann ein Abgleich liegen.
 * - Das Gerät entscheidet beim Schreiben nur mit dem, was es gelesen hat, und liest Zeilen einzeln.
 *
 * T1 bis T5 sind Funde: Sie sind grün, solange die Lücke im Vorschlag besteht. Kein Produktcode, keine Abnahme. `KYDON_TIEFE` stellt die Schrittzahl.
 */
const TIEFE = Number(process.env.KYDON_TIEFE ?? 8)
type Wert = number | null
type Eintrag = { id: string; v: Wert }
type Feld = { live: Eintrag[]; over: string[] }
type Zeile = { rev: number; f: Feld | null }
interface Regel {
  /** Was «Fertig» ablöst: den Bestand in diesem Augenblick, oder was beim Beginn zu sehen war. */
  loest: 'bestand' | 'gesehen'
  /** «Was nie gesendet war, muss nicht hinein»: gemessen am bestätigten Senden, am Versuch, oder gar nicht gekürzt. */
  kuerzt: 'nie' | 'unbestätigt' | 'unversucht'
}
interface Geraet { f: Feld; eigene: string; zeigt: Wert; tippt: { ids: string[]; werte: Wert[]; antwort: boolean } | null; lies: { offen: string[]; rev: Record<string, number>; lebt: string[]; fertig: boolean } | null; raeumt: string[] | null; bestaetigt: string[]; versucht: string[]; von: string[] }
interface Welt { g: Geraet[]; konto: Record<string, Zeile>; rev: number; n: number; buch: Eintrag[]; weg: string[]; stoerungen: number }

const werte = (f: Feld) => [...new Set(f.live.map((e) => e.v))]
const vereinige = (a: Feld, b: Feld): Feld => {
  const over = [...new Set([...a.over, ...b.over])].sort()
  const live = [...new Map([...a.live, ...b.live].map((e) => [e.id, e])).values()].filter((e) => !over.includes(e.id)).sort((x, y) => (x.id < y.id ? -1 : 1))
  return { live, over }
}
const zeige = (g: Geraet) => { const w = werte(g.f); if (!w.includes(g.zeigt)) g.zeigt = w[0] ?? null }

function moeglich(w: Welt): string[] {
  const out: string[] = []
  w.g.forEach((g, i) => {
    if (g.tippt) out.push(`${i} fertig`)
    else { out.push(`${i} beginnt`); if (werte(g.f).length > 1) out.push(`${i} öffnet Frage`) }
    if (g.raeumt) out.push(`${i} räumt`)
    else if (!g.lies) out.push(`${i} liest`)
    else if (!g.lies.fertig) out.push(`${i} liest weiter`)
    else { out.push(`${i} schreibt`); if (w.stoerungen < 1) out.push(`${i} schreibt, Antwort verloren`) }
  })
  return out
}

function tue(w: Welt, s: string, r: Regel) {
  const i = Number(s[0]); const g = w.g[i]; const was = s.slice(2)
  if (was === 'beginnt' || was === 'öffnet Frage') {
    const antwort = was !== 'beginnt'
    const seen = g.f.live.filter((e) => antwort || e.v === g.zeigt)
    g.tippt = { ids: seen.map((e) => e.id), werte: seen.map((e) => e.v), antwort }
  } else if (was === 'fertig') {
    const t = g.tippt!
    const id = `e${++w.n}`
    const v = t.antwort ? t.werte[0] : 60 + w.n
    const ab = r.loest === 'gesehen' ? g.f.live.filter((e) => t.ids.includes(e.id)) : g.f.live.filter((e) => t.antwort || e.v === g.zeigt)
    // Das Buch: abgelöst ist, was der Mensch beim Beginn vor sich hatte.
    w.weg.push(...w.buch.filter((e) => t.ids.includes(e.id)).map((e) => e.id))
    const merke = ab.map((e) => e.id).filter((x) => r.kuerzt === 'nie' || (r.kuerzt === 'unbestätigt' ? g.bestaetigt : g.versucht).includes(x) || !g.von.includes(x))
    g.f = { live: [...g.f.live.filter((e) => !ab.includes(e)), { id, v }], over: [...new Set([...g.f.over, ...merke])].sort() }
    g.von.push(id); g.zeigt = v; w.buch.push({ id, v }); g.tippt = null
  } else if (was === 'liest' || was === 'liest weiter') {
    g.lies ??= { offen: Object.keys(w.konto).sort(), rev: {}, lebt: [], fertig: false }
    const k = g.lies.offen.shift()
    if (k) { const z = w.konto[k]; g.lies.rev[k] = z.rev; if (z.f) { g.lies.lebt.push(k); g.f = vereinige(g.f, z.f); g.bestaetigt.push(...z.f.live.map((e) => e.id)); zeige(g) } }
    g.lies.fertig = g.lies.offen.length === 0
  } else if (was.startsWith('schreibt')) {
    const l = g.lies!; const ziel = l.lebt[0] ?? g.eigene
    g.versucht.push(...g.f.live.map((e) => e.id))
    const passt = (w.konto[ziel]?.rev ?? 0) === (l.rev[ziel] ?? 0)
    if (passt) w.konto[ziel] = { rev: ++w.rev, f: structuredClone(g.f) }
    const lost = was.endsWith('verloren'); if (lost) w.stoerungen++
    if (passt && !lost) { g.bestaetigt.push(...g.f.live.map((e) => e.id)); if (l.lebt.length > 1) g.raeumt = l.lebt.slice(1).map((k) => `${k}@${l.rev[k]}`) }
    g.lies = null
  } else if (was === 'räumt') {
    for (const x of g.raeumt!) { const [k, rev] = x.split('@'); if (w.konto[k].f && w.konto[k].rev === Number(rev)) w.konto[k] = { rev: ++w.rev, f: null } }
    g.raeumt = null
  }
}
const kopie = (w: Welt): Welt => structuredClone(w)
const neu = (n = 2): Welt => ({ g: ['a', 'b', 'c'].slice(0, n).map((eigene) => ({ f: { live: [], over: [] }, eigene, zeigt: null, tippt: null, lies: null, raeumt: null, bestaetigt: [], versucht: [], von: [] })), konto: {}, rev: 0, n: 0, buch: [], weg: [], stoerungen: 0 })

function pruefe(vorher: Welt, r: Regel): string | null {
  const w = kopie(vorher)
  for (const i of w.g.keys()) if (w.g[i].tippt) return null // mitten im Tippen ist noch nichts entschieden
  for (let runde = 0; runde < 3; runde++) for (const i of w.g.keys()) {
    w.g[i].lies = null; w.g[i].raeumt = null
    tue(w, `${i} liest`, r); while (!w.g[i].lies!.fertig) tue(w, `${i} liest weiter`, r)
    tue(w, `${i} schreibt`, r); if (w.g[i].raeumt) tue(w, `${i} räumt`, r)
  }
  const soll = [...new Set(w.buch.filter((e) => !w.weg.includes(e.id)).map((e) => String(e.v)))].sort().join()
  for (const [i, g] of w.g.entries()) { const ist = werte(g.f).map(String).sort().join(); if (ist !== soll) return `Gerät ${i}: gültig ist [${soll}], es kennt [${ist}]` }
  return Object.values(w.konto).filter((z) => z.f).length > 1 ? 'zwei Zeilen bleiben' : null
}

function besuche(start: Welt, r: Regel, tiefe = TIEFE) {
  let lagen = 0; let fund: string | null = null
  const gesehen = new Map<string, number>()
  // Erst flach, dann tief: Der erste Fund ist ein kürzester.
  for (let t = 1; t <= tiefe && !fund; t++) {
    gesehen.clear(); lagen = 0
    const geh = (w: Welt, rest: number, weg: string[]) => {
      if (fund) return
      const key = JSON.stringify(w)
      if ((gesehen.get(key) ?? -1) >= rest) return
      gesehen.set(key, rest); lagen++
      const f = pruefe(w, r); if (f) { fund = `${f} :: ${weg.join('; ')}`; return }
      if (rest > 0) for (const s of moeglich(w)) { const n = kopie(w); tue(n, s, r); geh(n, rest - 1, [...weg, s]) }
    }
    geh(start, t, [])
  }
  return { lagen, fund: fund as string | null }
}
const nach = (n: number, ...schritte: string[]) => { const w = neu(n); for (const s of schritte) tue(w, s, { loest: 'gesehen', kuerzt: 'nie' }); return w }
const lesen = (i: number, zeilen: number) => [`${i} liest`, ...Array.from({ length: Math.max(zeilen - 1, 0) }, () => `${i} liest weiter`)]
const STARTS: Record<string, () => Welt> = {
  'nichts eingetragen': () => neu(),
  'beide kennen einen Wert': () => nach(2, '0 beginnt', '0 fertig', '0 liest', '0 schreibt', '1 liest', '1 schreibt'),
  'zwei Kennungen, Frage offen': () => nach(2, '0 beginnt', '0 fertig', '1 beginnt', '1 fertig', '0 liest', '1 liest', '0 schreibt', '1 schreibt', ...lesen(0, 2), '0 schreibt'),
  'drei Geräte': () => nach(3, '0 beginnt', '0 fertig', '1 beginnt', '1 fertig', '0 liest', '1 liest', '0 schreibt', '2 liest', '1 schreibt'),
}

for (const [name, start] of Object.entries(STARTS)) test(`Regel, richtig gelesen (abgelöst wird, was beim Beginn zu sehen war), ${name}: hält`, () => {
  test.setTimeout(600_000)
  const { lagen, fund } = besuche(start(), { loest: 'gesehen', kuerzt: 'nie' }, name === 'drei Geräte' ? TIEFE - 1 : TIEFE)
  console.log(`GEGENMODELL ${name}: ${lagen} Lagen, ${fund ?? 'kein Fund'}`)
  expect(fund).toBeNull()
})
test('T1: abgelöst wird der Bestand beim Fertigwerden, wie im Modell des Vorschlags: ein nie gesehener Wert verschwindet', () => {
  const funde = Object.entries(STARTS).map(([n, s]) => [n, besuche(s(), { loest: 'bestand', kuerzt: 'nie' }).fund] as const)
  funde.forEach(([n, f]) => console.log(`T1 ${n}: ${f}`))
  expect(funde.some(([, f]) => f)).toBe(true)
})
for (const kuerzt of ['unbestätigt', 'unversucht'] as const) test(`T2: «Was nie gesendet war, muss nicht hinein», gemessen als ${kuerzt}`, () => {
  test.setTimeout(600_000)
  const { fund } = besuche(neu(), { loest: 'gesehen', kuerzt }, TIEFE + 1)
  console.log(`T2 ${kuerzt}: ${fund ?? 'kein Fund'}`)
  if (kuerzt === 'unbestätigt') expect(fund).not.toBeNull(); else expect(fund).toBeNull()
})

/** Alte App und Umstellung, nach den Sätzen des Vorschlags. `abgeleitet` ist die Kennung, die jedes Gerät gleich bildet. */
const abgeleitet = (zeile: string, v: Wert): string => `${zeile}/${v}`
const ohneListen = (g: Feld, zeile: string, v: Wert): Feld => (g.live.some((e) => e.v === v) || (v === null && g.live.length === 0) ? g : vereinige(g, { live: [{ id: abgeleitet(zeile, v), v }], over: [] }))
test('T3: 80, hier 81, in der alten App wieder 80: das zweite 80 verschwindet ohne Frage', () => {
  let neuG = ohneListen({ live: [], over: [] }, 'a', 80)
  neuG = { live: [{ id: 'x', v: 81 }], over: [neuG.live[0].id] }
  // Die alte App hat 81 gelesen, jemand tippt 80, sie schreibt die Zeile ohne Listen.
  neuG = ohneListen(neuG, 'a', 80)
  expect(werte(neuG)).toEqual([81])
})
test('T4: die alte App ändert nur ein anderes Feld: ein abgelöster Wert kommt als Frage zurück', () => {
  let a: Feld = { live: [{ id: 'x', v: 80 }], over: [] }
  // Die alte App schreibt die Zeile mit 80, aber ohne Listen. C liest sie als erstes, A erkennt seinen Wert wieder.
  const c = ohneListen({ live: [], over: [] }, 'a', 80)
  a = ohneListen(a, 'a', 80)
  // A ändert auf 81 und löst ab, was es sieht. Danach treffen sich beide.
  a = { live: [{ id: 'y', v: 81 }], over: ['x'] }
  expect(werte(vereinige(a, c))).toEqual([80, 81])
})
test('T5: eine eigene Zeile der alten App ohne Gewicht: «fehlt, was hier gilt: auch fragen» fragt nach nie Geleertem', () => {
  expect(werte(ohneListen({ live: [{ id: 'x', v: 80 }], over: [] }, 'b', null))).toEqual([null, 80])
})
