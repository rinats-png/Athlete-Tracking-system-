import { expect, test } from '@playwright/test'
import { attempted, derivedId, enter, idsShowing, lift, listsHash, listsOfRow, rowPayload, shownFields, union, type DayLists } from '../src/domain/syncDay'
import { hashOf, type Entry } from '../src/domain/syncRecords'
import { dayTrigger } from './tagesAusloeser'

/**
 * Die Tagesregel durchgerechnet, bevor der Abgleich sie benutzt: alle Reihenfolgen von Eintragen, Leeren, Antworten, Lesen,
 * Schreiben, Zusammenlegen, verlorener und verspäteter Anfrage, alter App, Aktualisierung und Kontowechsel.
 *
 * Gerechnet wird mit den ECHTEN Funktionen (`src/domain/syncDay.ts`) und dem nachgebauten Auslöser. Der PRÜFER kennt keine
 * Listen. Er führt ein Buch: Welche Aussage traf ein Mensch, und welche hatte er dabei vor sich? Jedes Gerät und jede Zeile
 * trägt mit, von welchen Aussagen sie erfahren hat. Daraus folgt, was gelten muss. Keine Abnahme.
 *
 * `KYDON_TIEFE` stellt die Schrittzahl der vollständigen Suche, `KYDON_ZUFALL` die Zahl der Zufallsläufe je Aufstellung.
 */
const KEY = 'weightKg'
const TAG = '2026-12-01'
type Wert = number | null

interface Aussage { v: Wert; ersetzt: number[] }
interface Zeile { rev: number; payload: Entry; weg: boolean; geraet: string; k: number[] }
interface Konto { zeilen: Record<string, Zeile>; rev: number }
interface Plan { art: 'schreibt' | 'räumt'; ziele: { id: string; erwartet: number | null }[]; payload: Entry; k: number[]; hash: string }
/** `stand`: wie das Feld nach dem letzten Abgleich hier stand. Wer etwas einträgt und wieder leert, steht dort, wo er war. */
interface AltZeile { v: Wert; uhr: number; k: number[]; offen: boolean; stand: { v: Wert; k: number[] } }
interface Geraet {
  name: string; konto: number; neu: boolean
  l: DayLists; zeigt: Wert; k: number[]
  tippt: { seen: string[]; k: number[]; wert?: Wert } | null
  bekannt: Record<string, { rev: number; hash: string }>; bis: number
  lies: { offen: string[]; gelesen: [string, Zeile][]; bis: number } | null
  plan: Plan | null
  alt: Record<string, AltZeile>
  /** Die alte App hat den Tag gelöscht: Davor sitzt nun jemand, der ihn leer sieht. */
  leer: number[]
  /** Aus der alten App aktualisiert, ihr Bestand ist noch nicht verglichen. */
  hebt: boolean
}
interface Welt { g: Geraet[]; konten: Konto[]; buch: Aussage[]; uhr: number; id: number; post: { plan: Plan; konto: number; geraet: string }[]; stoerungen: number
  /** Aussagen, die ein Gerät je zu senden versucht hat. Nur die kann jemand anders kennen. */
  raus: number[] }

/** Absichtlich kaputte Fassungen: Der Prüfer muss jede finden. */
type Fehler = 'T1' | 'T2' | 'früh geräumt' | 'ohne Revision' | 'kein Auslöser' | 'T4' | null
let fehler: Fehler = null

const feld = (l: DayLists) => l[KEY]
const werte = (l: DayLists): Wert[] => [...new Set((feld(l)?.live ?? []).map((e) => e.v as Wert))]
const plus = (a: number[], b: number[]) => [...new Set([...a, ...b])].sort((x, y) => x - y)
/** Was nach allem, wovon jemand erfahren hat, gelten muss. */
const gilt = (w: Welt, k: number[]): number[] => k.filter((n) => !k.some((m) => w.buch[m].ersetzt.includes(n)))
const giltWerte = (w: Welt, k: number[]): Wert[] => [...new Set(gilt(w, k).map((n) => w.buch[n].v))]
const kennung = (w: Welt) => `e${String(++w.id).padStart(3, '0')}`
const zeige = (g: Geraet) => void (g.zeigt = (shownFields(g.l, new Map(g.zeigt === null ? [] : [[KEY, g.zeigt]])).get(KEY) as Wert) ?? null)

function neuesGeraet(name: string, neu = true, konto = 0): Geraet {
  return { name, konto, neu, l: {}, zeigt: null, k: [], tippt: null, bekannt: {}, bis: 0, lies: null, plan: null, alt: {}, leer: [], hebt: false }
}
const welt = (g: Geraet[]): Welt => ({ g, konten: [{ zeilen: {}, rev: 0 }, { zeilen: {}, rev: 0 }], buch: [], uhr: 0, id: 0, post: [], stoerungen: 0, raus: [] })
const besitzer = (konto: number) => `konto-00${konto}`

/** Eine Aussage ins Buch: Ersetzt ist, was der Mensch vor sich hatte, samt allem, was jenes schon ersetzt hatte. */
function sagt(w: Welt, v: Wert, vorSich: number[]): number {
  w.buch.push({ v, ersetzt: plus(vorSich, vorSich.flatMap((n) => w.buch[n].ersetzt)) })
  return w.buch.length - 1
}

/** Ob von diesen Aussagen oder von dem, was sie ersetzten, etwas je hinausging. Sonst ist Eintragen und wieder Leeren keine Aussage. */
const kennenAndere = (w: Welt, k: number[]) => k.some((n) => [n, ...w.buch[n].ersetzt].some((m) => w.raus.includes(m)))

// --- Der Server ---------------------------------------------------------------------------

function schreibe(w: Welt, konto: number, id: string, next: { payload: Entry; weg: boolean; geraet: string; k: number[] }) {
  const { zeilen } = w.konten[konto]
  const old = zeilen[id] ?? null
  const rev = ++w.konten[konto].rev
  const out = fehler === 'kein Auslöser' ? { payload: next.payload, deleted: next.weg } : dayTrigger(old && { payload: old.payload, deleted: old.weg, device: old.geraet, revision: old.rev }, { payload: next.payload, deleted: next.weg, device: next.geraet, revision: rev }, besitzer(konto))
  zeilen[id] = { rev, payload: out.payload, weg: out.deleted, geraet: next.geraet, k: out.deleted ? [] : plus(old && !old.weg && (next.weg || next.payload.felder === undefined) ? old.k : [], next.k) }
}
/** Wie `push_series`: Vergleich-und-Setze je Zeile. */
function kommtAn(w: Welt, plan: Plan, konto: number, geraet: string): ('ok' | 'nein')[] {
  return plan.ziele.map(({ id, erwartet }) => {
    const z = w.konten[konto].zeilen[id]
    if (plan.art === 'räumt') {
      if (!z || z.weg) return 'ok'
      if (z.rev !== erwartet && fehler !== 'ohne Revision') return 'nein'
      schreibe(w, konto, id, { payload: {}, weg: true, geraet, k: [] })
      return 'ok'
    }
    if (z && !z.weg && hashOf(z.payload) === hashOf(plan.payload)) return 'ok'
    if ((z?.rev ?? null) !== erwartet && fehler !== 'ohne Revision') return 'nein'
    schreibe(w, konto, id, { payload: plan.payload, weg: false, geraet, k: plan.k })
    return 'ok'
  })
}

// --- Die Schritte ---------------------------------------------------------------------------

function vergleicht(w: Welt, g: Geraet) {
  const lies = g.lies!
  g.lies = null
  let dort: DayLists = {}
  let k: number[] = []
  for (const [id, z] of lies.gelesen) {
    const l = z.weg ? {} : listsOfRow(z.payload, besitzer(g.konto), z.rev)
    g.bekannt[id] = { rev: z.rev, hash: z.weg ? 'weg' : listsHash(l) }
    if (z.weg) continue
    dort = union(dort, l)
    k = plus(k, z.k)
  }
  g.bis = lies.bis
  const eigenes = Object.values(g.alt).flatMap((a) => a.k)
  if (g.hebt) {
    const a = altZeigt(g)
    g.zeigt = a?.[1].v ?? null
    let l = dort
    for (const [id, a] of Object.entries(g.alt)) {
      const mine = new Map(a.v === null ? [] : [[KEY, a.v]])
      // Wie `legacySeries`: Belegt ist, was dieses Gerät seit seinem letzten Abgleich nicht anfasste oder dort zuletzt selbst schrieb.
      const z = lies.gelesen.find(([x]) => x === id)?.[1]
      const eigene = z && !z.weg && z.geraet === g.name ? { fields: Object.fromEntries(z.payload[KEY] == null ? [] : [[KEY, hashOf(z.payload[KEY])]]), ids: [derivedId(besitzer(g.konto), z.rev)] } : undefined
      l = lift(mine, l, a.offen ? eigene : { fields: Object.fromEntries([...mine].map(([key, v]) => [key, hashOf(v)])), ids: [] }, kennung(w))
    }
    g.l = union(g.l, l)
    g.hebt = false
    g.alt = {}
  } else g.l = union(g.l, dort)
  g.k = plus(plus(g.k, k), eigenes)
  zeige(g)
  const lebt = Object.keys(g.bekannt).filter((id) => g.bekannt[id].hash !== 'weg').sort()
  const ziel = lebt[0] ?? `z-${g.name}`
  const hash = listsHash(g.l)
  const uebrige = lebt.slice(1).map((id) => ({ id, erwartet: g.bekannt[id].rev }))
  if (Object.keys(g.l).length > 0 && (lebt.length === 0 || g.bekannt[ziel].hash !== hash)) {
    if (fehler !== 'T2') g.l = attempted(g.l)
    const payload = rowPayload(g.l, { id: ziel, day: TAG, weightKg: g.zeigt, updatedAt: ++w.uhr })
    w.raus = plus(w.raus, g.k)
    g.plan = { art: 'schreibt', ziele: [{ id: ziel, erwartet: g.bekannt[ziel]?.rev ?? null }], payload, k: g.k, hash }
    if (fehler === 'früh geräumt' && uebrige.length > 0) for (const u of uebrige) if (w.konten[g.konto].zeilen[u.id].rev === u.erwartet) kommtAn(w, { art: 'räumt', ziele: [u], payload: {}, k: [], hash: '' }, g.konto, g.name)
  } else if (uebrige.length > 0) g.plan = { art: 'räumt', ziele: uebrige, payload: {}, k: [], hash: '' }
}

const altZeigt = (g: Geraet): [string, AltZeile] | undefined => Object.entries(g.alt)[0]

function altHolt(w: Welt, g: Geraet) {
  for (const [id, z] of Object.entries(w.konten[g.konto].zeilen)) {
    if (z.rev <= g.bis) continue
    const mine = g.alt[id]
    if (z.weg) delete g.alt[id]
    else if (!mine || Number(z.payload.updatedAt) > mine.uhr) {
      const v = (z.payload[KEY] as Wert) ?? null
      const k = z.k.filter((n) => w.buch[n].v === v)
      g.alt[id] = { v, uhr: Number(z.payload.updatedAt), k, offen: false, stand: { v, k } }
    }
  }
  g.bis = w.konten[g.konto].rev
}
function altSchickt(w: Welt, g: Geraet) {
  for (const [id, a] of Object.entries(g.alt)) {
    if (!a.offen) continue
    schreibe(w, g.konto, id, { payload: { id, day: TAG, [KEY]: a.v, steps: 1, updatedAt: a.uhr }, weg: false, geraet: g.name, k: a.k })
    a.offen = false
    a.stand = { v: a.v, k: a.k }
    w.raus = plus(w.raus, a.k)
  }
}

const fragt = (g: Geraet) => werte(g.l).filter((v) => v !== g.zeigt)

interface Grenzen { stoerungen: number; wechsel?: boolean; altLoescht?: boolean; nurAktiv?: number }
function moeglich(w: Welt, gr: Grenzen): string[] {
  const out: string[] = []
  w.g.forEach((g, i) => {
    // Eben aktualisiert: Bis zum ersten Vergleich ändert auch die neue App den Tag ohne Listen.
    if (!g.neu || g.hebt) {
      out.push(`${i} alt trägt ein`)
      if (!g.neu) out.push(`${i} alt gleicht ab`, `${i} aktualisiert`)
      if (altZeigt(g)) {
        if (altZeigt(g)![1].v !== null) out.push(`${i} alt leert`)
        if (!altZeigt(g)![1].offen) out.push(`${i} alt ändert anderes`)
        else if (!g.neu) out.push(`${i} alt schickt blind`)
        if (gr.altLoescht && !g.neu) out.push(`${i} alt löscht den Tag`)
      }
      if (!g.neu) return
    } else if (g.tippt) out.push(`${i} fertig`, ...(g.tippt.wert === undefined ? [`${i} leert`] : []))
    else {
      out.push(`${i} beginnt`)
      if (fragt(g).length > 0) out.push(`${i} öffnet, hier`, `${i} öffnet, dort`)
    }
    if (g.plan) {
      out.push(`${i} sendet`)
      if (w.stoerungen < gr.stoerungen) out.push(`${i} sendet, Antwort verloren`, `${i} sendet, kommt spät`, `${i} bricht ab`)
    } else if (!g.lies) out.push(`${i} liest`)
    else if (g.lies.offen.length > 0) out.push(`${i} liest weiter`)
    else out.push(`${i} vergleicht`)
    // Vor dem Wechsel gleicht die App noch einmal ab; ein Tag ohne Listen kommt so nie in den anderen Bestand.
    if (gr.wechsel && !g.plan && !g.lies && !g.hebt) out.push(`${i} wechselt das Konto`)
  })
  if (w.post.length > 0) out.push('- die späte Anfrage kommt an')
  return out
}

function tue(w: Welt, s: string) {
  if (s.startsWith('-')) {
    const { plan, konto, geraet } = w.post.shift()!
    kommtAn(w, plan, konto, geraet)
    return
  }
  const i = Number(s[0])
  const g = w.g[i]
  const was = s.slice(2)
  const vorSich = (v: Wert) => g.k.filter((n) => w.buch[n].v === v)
  if (was === 'beginnt') g.tippt = { seen: idsShowing(feld(g.l), g.zeigt), k: vorSich(g.zeigt) }
  else if (was.startsWith('öffnet')) {
    const andere = fragt(g)[0]
    g.tippt = { seen: [...idsShowing(feld(g.l), g.zeigt), ...idsShowing(feld(g.l), andere)], k: [...vorSich(g.zeigt), ...vorSich(andere)], wert: was.endsWith('hier') ? g.zeigt : andere }
  } else if (was === 'fertig' || was === 'leert') {
    const t = g.tippt!
    const v = t.wert !== undefined ? t.wert : was === 'leert' ? null : 60 + w.buch.length
    g.tippt = null
    const seen = fehler === 'T1' ? idsShowing(feld(g.l), g.zeigt) : t.seen
    const vorher = g.l
    g.l = enter(g.l, KEY, v, seen, kennung(w))
    // Nichts geleert, wo nie etwas stand: keine Aussage.
    if (vorher !== g.l) g.k = v !== null || kennenAndere(w, g.k) ? plus(g.k, [sagt(w, v, t.k)]) : []
    g.zeigt = v
    zeige(g)
  } else if (was === 'liest') {
    const { zeilen, rev } = w.konten[g.konto]
    g.lies = { offen: Object.keys(zeilen).filter((id) => zeilen[id].rev > (g.hebt ? 0 : g.bis)).sort(), gelesen: [], bis: rev }
    if (g.lies.offen.length > 0) tue(w, `${i} liest weiter`)
  } else if (was === 'liest weiter') {
    const id = g.lies!.offen.shift()!
    g.lies!.gelesen.push([id, structuredClone(w.konten[g.konto].zeilen[id])])
  } else if (was === 'vergleicht') vergleicht(w, g)
  else if (was === 'bricht ab') {
    g.plan = null
    w.stoerungen++
  } else if (was.startsWith('sendet')) {
    const plan = g.plan!
    g.plan = null
    if (was === 'sendet, kommt spät') {
      w.stoerungen++
      w.post.push({ plan, konto: g.konto, geraet: g.name })
      return
    }
    const antwort = kommtAn(w, plan, g.konto, g.name)
    if (was !== 'sendet') return void w.stoerungen++
    plan.ziele.forEach(({ id }, n) => {
      if (antwort[n] === 'ok') g.bekannt[id] = { rev: w.konten[g.konto].zeilen[id].rev, hash: plan.art === 'räumt' ? 'weg' : plan.hash }
    })
  } else if (was === 'wechselt das Konto') {
    // Wer seinen Bestand in ein Team mitnimmt, hat dort noch nichts abgeglichen. Seine Listen bleiben.
    g.konto = 1 - g.konto
    g.bekannt = {}
    g.bis = 0
  } else if (was === 'alt trägt ein' || was === 'alt leert') {
    const [id, a] = altZeigt(g) ?? [`z-${g.name}`, { v: null, uhr: 0, k: g.leer, offen: false, stand: { v: null, k: g.leer } }]
    const v = was === 'alt leert' ? null : 60 + w.buch.length
    const zurueck = v === null && a.stand.v === null
    g.alt[id] = { stand: a.stand, v, uhr: ++w.uhr, k: zurueck ? a.stand.k : v !== null || kennenAndere(w, a.k) ? [sagt(w, v, a.k)] : [], offen: true }
  } else if (was === 'alt ändert anderes') {
    const a = altZeigt(g)![1]
    a.offen = true
    a.uhr = ++w.uhr
  } else if (was === 'alt gleicht ab') {
    altHolt(w, g)
    altSchickt(w, g)
  } else if (was === 'alt schickt blind') altSchickt(w, g)
  else if (was === 'alt löscht den Tag') {
    const [id, a] = altZeigt(g)!
    delete g.alt[id]
    const neu = kennenAndere(w, a.k) ? [sagt(w, null, a.k)] : []
    g.leer = plus(g.leer, neu)
    const z = w.konten[g.konto].zeilen[id]
    if (z && !z.weg) schreibe(w, g.konto, id, { payload: { ...z.payload }, weg: true, geraet: g.name, k: neu })
  } else if (was === 'aktualisiert') {
    g.neu = true
    g.hebt = true
    const a = altZeigt(g)
    g.k = []
    g.zeigt = a?.[1].v ?? null
    g.l = {}
  } else throw new Error(`Unbekannter Schritt ${s}`)
}

// --- Der Prüfer -------------------------------------------------------------------------------

/** `genau`: Es spielt keine alte App mit. Sonst darf mehr gefragt werden als nötig, aber nichts fehlen. */
function stimmt(w: Welt, k: number[], l: DayLists, genau: boolean): string | null {
  const soll = giltWerte(w, k)
  const ist = werte(l)
  const fehlt = soll.filter((v) => !ist.includes(v))
  if (fehlt.length > 0) return `es fehlt ${JSON.stringify(fehlt)}, da ist ${JSON.stringify(ist)}`
  const mehr = ist.filter((v) => !soll.includes(v))
  if (mehr.length > 0 && (genau || ist.length < 2)) return `gelten muss ${JSON.stringify(soll)}, da ist auch ${JSON.stringify(mehr)}`
  return null
}

function pruefeJetzt(w: Welt, genau: boolean): string | null {
  for (const g of w.g) {
    if (!g.neu || g.hebt) continue
    const f = stimmt(w, g.k, g.l, genau)
    if (f) return `Gerät ${g.name}: ${f}`
    if (feld(g.l)?.live.length && !werte(g.l).includes(g.zeigt)) return `Gerät ${g.name} zeigt ${g.zeigt}, es gilt [${werte(g.l)}]`
  }
  for (const [n, konto] of w.konten.entries()) {
    let alle: DayLists = {}
    for (const [id, z] of Object.entries(konto.zeilen)) {
      if (z.weg) continue
      const l = listsOfRow(z.payload, besitzer(n), z.rev)
      alle = union(alle, l)
      const f = genau && stimmt(w, z.k, l, true)
      if (f) return `Zeile ${id}: ${f}`
    }
    // Eine alte App legt nach dem Löschen eine neue Zeile an. Was sie dort leert, steht nur in der anderen.
    const f = stimmt(w, weiss(w)[n], alle, genau)
    if (f) return `Konto: ${f}`
  }
  return null
}

/** Wovon das Konto weiss. In keinem Schritt darf davon etwas verschwinden: Vielleicht kommt das Gerät, das es noch hätte, nie wieder. */
const weiss = (w: Welt): number[][] => w.konten.map((konto) => Object.values(konto.zeilen).reduce<number[]>((k, z) => (z.weg ? k : plus(k, z.k)), []))
function vergass(vorher: number[][], w: Welt): string | null {
  const nachher = weiss(w)
  const fehlt = vorher.flatMap((k, n) => k.filter((x) => !nachher[n].includes(x)))
  return fehlt.length > 0 ? `das Konto vergass ${JSON.stringify(fehlt.map((n) => w.buch[n].v))}` : null
}

const kopie = (w: Welt): Welt => JSON.parse(JSON.stringify(w)) as Welt

/** Zur Ruhe bringen: alle gleichen ab, bis sich nichts mehr ändert. Dann steht überall dasselbe, und zwar das Richtige. */
function pruefeRuhe(vorher: Welt, genau: boolean): string | null {
  const w = kopie(vorher)
  // Alles, wovon im Konto je eine Zeile wusste, muss dort am Ende noch bekannt sein.
  const wusste = w.konten.map((konto) => Object.values(konto.zeilen).reduce<number[]>((k, z) => plus(k, z.k), []))
  for (let runde = 0; runde < 9; runde++) for (const [i, g] of w.g.entries()) {
    g.tippt = null
    if (!g.neu) {
      tue(w, `${i} alt gleicht ab`)
      continue
    }
    g.lies = null
    g.plan = null
    tue(w, `${i} liest`)
    while (g.lies!.offen.length > 0) tue(w, `${i} liest weiter`)
    tue(w, `${i} vergleicht`)
    if (g.plan) tue(w, `${i} sendet`)
  }
  const f = pruefeJetzt(w, genau)
  if (f) return `in Ruhe, ${f}`
  for (const [n, konto] of w.konten.entries()) {
    const lebt = Object.entries(konto.zeilen).filter(([, z]) => !z.weg)
    const hier = w.g.filter((g) => g.konto === n && g.neu)
    if (hier.length === 0) continue
    if (lebt.length > 1) return `in Ruhe stehen ${lebt.length} Zeilen im Konto`
    if (wusste[n].length > 0 && lebt.length === 0) return 'in Ruhe steht nichts mehr im Konto'
    if (lebt.length === 0) continue
    const z = lebt[0][1]
    const dort = listsHash(listsOfRow(z.payload, besitzer(n), z.rev))
    if (wusste[n].some((k) => !z.k.includes(k))) return 'das Konto hat eine Aussage vergessen'
    for (const g of hier) if (listsHash(g.l) !== dort) return `Gerät ${g.name} kommt nicht zur Ruhe`
  }
  return null
}

/** Der Schlüssel einer Lage. Uhr und Zähler zählen nicht mit: Sie benennen nur. */
const schluessel = (w: Welt) => JSON.stringify([w.g, w.konten, w.post, w.buch, w.stoerungen])

function suche(start: Welt, tiefe: number, gr: Grenzen, genau: boolean, teil = 0, teile = 1) {
  let lagen = 0
  let fund: string | null = null
  const gesehen = new Map<string, number>()
  const geh = (w: Welt, rest: number, weg: string[], vorher?: number[][]) => {
    if (fund) return
    const verlust = vorher ? vergass(vorher, w) : null
    if (verlust) {
      fund = `${verlust} :: ${weg.join('; ')}`
      return
    }
    const key = schluessel(w)
    if ((gesehen.get(key) ?? -1) >= rest) return
    const neu = !gesehen.has(key)
    gesehen.set(key, rest)
    if (neu) {
      lagen++
      const f = pruefeJetzt(w, genau) ?? pruefeRuhe(w, genau)
      if (f) {
        fund = `${f} :: ${weg.join('; ')}`
        return
      }
    }
    if (rest === 0) return
    moeglich(w, gr).forEach((s, n) => {
      if (weg.length === 1 && (n + weg[0].length) % teile !== teil) return
      const next = kopie(w)
      tue(next, s)
      geh(next, rest - 1, [...weg, s], weiss(w))
    })
  }
  geh(start, tiefe, [])
  return { lagen, fund: fund as string | null }
}

/** Eine feste Abfolge; was gerade nicht geht, fällt aus. */
function spiele(start: Welt, schritte: string[], gr: Grenzen, genau: boolean): string | null {
  const w = kopie(start)
  for (const s of schritte) {
    if (!moeglich(w, gr).includes(s)) continue
    const vorher = weiss(w)
    tue(w, s)
    const f = vergass(vorher, w) ?? pruefeJetzt(w, genau)
    if (f) return f
  }
  return pruefeRuhe(w, genau)
}

/** Ein langer Lauf mit gewürfelten Schritten. Ein Fund wird auf die kürzeste Abfolge gekürzt, die ihn noch zeigt. */
function wuerfle(start: Welt, saat: number, schritte: number, gr: Grenzen, genau: boolean): string | null {
  let x = saat
  const zufall = () => {
    x = (x * 1103515245 + 12345) % 2147483648
    return x / 2147483648
  }
  const w = kopie(start)
  let weg: string[] = []
  let fund: string | null = null
  for (let n = 0; n < schritte && !fund; n++) {
    const list = moeglich(w, gr)
    const s = list[Math.floor(zufall() * list.length)]
    weg.push(s)
    const vorher = weiss(w)
    tue(w, s)
    fund = vergass(vorher, w) ?? pruefeJetzt(w, genau)
  }
  fund ??= pruefeRuhe(w, genau)
  if (!fund) return null
  for (let i = weg.length - 1; i >= 0; i--) {
    const kuerzer = weg.filter((_, n) => n !== i)
    const f = spiele(start, kuerzer, gr, genau)
    if (f) [weg, fund] = [kuerzer, f]
  }
  return `${fund} :: ${weg.join('; ')}`
}

// --- Aufstellungen --------------------------------------------------------------------------------

const abgleich = (i: number, mal = 1) => Array.from({ length: mal }, () => i).flatMap((n) => [`${n} liest*`, `${n} vergleicht`, `${n} sendet?`])
function nach(w: Welt, ...schritte: string[]): Welt {
  for (const s of schritte) {
    const g = w.g[Number(s[0])]
    if (s.endsWith('liest*')) {
      tue(w, `${s[0]} liest`)
      while (g.lies!.offen.length > 0) tue(w, `${s[0]} liest weiter`)
    } else if (s.endsWith('sendet?')) {
      if (g.plan) tue(w, `${s[0]} sendet`)
    } else tue(w, s)
  }
  return w
}
const geraete = (n: number, alt = 0) => ['a', 'b', 'c', 'd', 'e'].slice(0, n).map((name, i) => neuesGeraet(name, i < n - alt))

const NEU: Record<string, () => Welt> = {
  'zwei Geräte, nichts eingetragen': () => welt(geraete(2)),
  'zwei Geräte, beide kennen einen Wert': () => nach(welt(geraete(2)), '0 beginnt', '0 fertig', ...abgleich(0), ...abgleich(1)),
  'zwei Geräte, zwei Zeilen, Frage offen': () => nach(welt(geraete(2)), '0 beginnt', '0 fertig', '1 beginnt', '1 fertig', '0 liest', '1 liest', '0 vergleicht', '1 vergleicht', '0 sendet', '1 sendet', ...abgleich(0)),
  'drei Geräte, zwei Zeilen': () => nach(welt(geraete(3)), '0 beginnt', '0 fertig', '1 beginnt', '1 fertig', '0 liest', '1 liest', '0 vergleicht', '1 vergleicht', '0 sendet', '1 sendet'),
}
const GEMISCHT: Record<string, () => Welt> = {
  'neu und alt, nichts eingetragen': () => welt(geraete(2, 1)),
  'neu und alt, beide kennen einen Wert': () => nach(welt(geraete(2, 1)), '0 beginnt', '0 fertig', ...abgleich(0), '1 alt gleicht ab'),
  'neu und alt, der Wert stammt aus der alten App': () => nach(welt(geraete(2, 1)), '1 alt trägt ein', '1 alt gleicht ab', ...abgleich(0)),
  'neu und zwei alte, ein gemeinsamer Wert': () => nach(welt(geraete(3, 2)), '1 alt trägt ein', '1 alt gleicht ab', '2 alt gleicht ab', ...abgleich(0)),
}
const TIEFE = Number(process.env.KYDON_TIEFE ?? 6)
const ZUFALL = Number(process.env.KYDON_ZUFALL ?? 1500)

const melde = (name: string, { lagen, fund }: { lagen: number; fund: string | null }) => console.log(`TAGESREGEL ${name}: ${lagen} Lagen, ${fund ?? 'kein Fund'}`)

for (const [name, start] of Object.entries(NEU)) test(`alle Reihenfolgen, ${name}`, () => {
  test.setTimeout(900_000)
  const r = suche(start(), name.startsWith('drei') ? TIEFE - 1 : TIEFE, { stoerungen: 2 }, true)
  melde(name, r)
  expect(r.fund).toBeNull()
})
for (const [name, start] of Object.entries(GEMISCHT)) test(`alle Reihenfolgen, ${name}`, () => {
  test.setTimeout(900_000)
  const r = suche(start(), name.includes('zwei alte') ? TIEFE - 1 : TIEFE, { stoerungen: 1, altLoescht: true }, false)
  melde(name, r)
  expect(r.fund).toBeNull()
})
test('alle Reihenfolgen, zwei Geräte und ein zweites Konto', () => {
  test.setTimeout(900_000)
  const r = suche(NEU['zwei Geräte, beide kennen einen Wert'](), TIEFE, { stoerungen: 1, wechsel: true }, true)
  melde('Kontowechsel', r)
  expect(r.fund).toBeNull()
})

for (const [n, alt] of [[2, 0], [3, 0], [4, 0], [5, 0], [3, 1], [4, 2], [5, 2]]) test(`gewürfelt, ${n} Geräte, davon ${alt} mit alter App`, () => {
  test.setTimeout(900_000)
  for (const wechsel of [false, true]) for (let saat = 1; saat <= ZUFALL / 2; saat++) {
    const f = wuerfle(welt(geraete(n, alt)), saat * 7919 + n * 31 + alt, 60, { stoerungen: 6, wechsel, altLoescht: true }, alt === 0)
    expect(f, `Saat ${saat}${wechsel ? ' mit Kontowechsel' : ''}`).toBeNull()
  }
})

for (const f of ['T1', 'T2', 'früh geräumt', 'ohne Revision', 'kein Auslöser'] as const) test(`Gegenprobe «${f}»: der Prüfer findet es`, () => {
  test.setTimeout(900_000)
  fehler = f
  try {
    let fund: string | null = null
    const alt = f === 'kein Auslöser' ? 1 : 0
    for (let saat = 1; saat <= 3000 && !fund; saat++) fund = wuerfle(welt(geraete(3, alt)), saat, 60, { stoerungen: 4 }, alt === 0)
    console.log(`GEGENPROBE ${f}: ${fund}`)
    expect(fund).not.toBeNull()
  } finally {
    fehler = null
  }
})
