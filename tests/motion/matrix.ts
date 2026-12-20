/**
 * Prüfstand Verwechslungsmatrix (R12.3).
 *
 * Schickt künstliche Aufnahmen (Generator in diesem Ordner, Herkunft
 * `synthetisch`) durch den Kamerazähler der App und vergleicht mit der
 * Wahrheit des Generators über `src/domain/motionValidation.ts`.
 *
 * Teil A — Verwechslung: jede Zählregel der App × jede Bewegung (Übungen der
 *   Bibliothek und Störungen ohne Satz) unter Standardbedingungen (drei
 *   Ansichten, wechselnde Körperbauten).
 * Teil B — Bedingungen: jede Übung mit der Regel, die die App für sie wählt,
 *   unter einzeln veränderten Bedingungen (Ansicht, Bildrate, Rauschen,
 *   Verdeckung, Körperbau, Kamera, Tempo, Teilwiederholungen, Störungen,
 *   zweite Person, versetzte Kamera); dazu Winkel, Dauern, Tempo.
 * Teil C — Abhängigkeit der Verwechslungen von Ansicht und Bildrate für eine
 *   feste Auswahl von Bewegungen, mit allen Regeln.
 *
 * Ein Befehl (siehe docs/r12/validierung.md):
 *   KYDON_NO_SERVER=1 MOTION_MATRIX=1 npx playwright test tests/motion/matrix.spec.ts --project=phone --workers=1
 *
 * Das Ergebnis ist ein BERICHT, keine Abnahme: Grenzen setzt der Koordinator.
 * Es enthält keine Zeitstempel und ist bei gleichem Code Byte für Byte gleich.
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { AngleId } from '../../src/data/cameraExercises'
import { abweichung, HOECHSTE_STUFE, quoten, summiereZaehlung, verteilung, vergleicheZaehlung, type Messpunkt, type Paar, type Zaehlvergleich, type Zeitabschnitt } from '../../src/domain/motionValidation'
import { aufbauen, aufnahme, type Aufnahme, type Perspektive, type Szenario, type VerdeckungsArt } from './aufnahme'
import { KOERPERBAUTEN, type WahreWinkel } from './koerper'
import { STOERUNG_NAMEN, type StoerungId } from './stoerungen'
import { UEBUNG_BY_ID, UEBUNGEN, type Uebung } from './uebungen'
import { alleRegeln, regelFuer, zaehle, type Regel, type Zaehllauf } from './zaehler'

export const MATRIX_FORMAT = 'kydon.verwechslungsmatrix.v1'

// --- Bewegungen und Bedingungen --------------------------------------------------------------

export interface Bewegung {
  id: string
  name: string
  art: 'uebung' | 'stoerung'
  /** Regel, die die App für diese Übung wählt (Satz-Log); null = nicht mit der Kamera zählbar. */
  eigeneRegel: string | null
  /** Regeln verwandter Übungen (Zählen dort ist keine Verwechslung im engeren Sinn). */
  verwandteRegeln: string[]
}

const STOERUNGEN_OHNE_SATZ: StoerungId[] = ['stehen', 'aufheben', 'ablegen', 'hinsetzen_aufstehen', 'gehen', 'satzvorbereitung', 'trinken', 'handy', 'handtuch', 'dehnen', 'zufall', 'kamera_verstellt', 'zweite_person']

export function bewegungen(): Bewegung[] {
  const eigen = (u: Uebung) => regelFuer(u.bibliothek)?.id ?? null
  const ue: Bewegung[] = UEBUNGEN.map((u) => ({
    id: u.id,
    name: u.name,
    art: 'uebung',
    eigeneRegel: eigen(u),
    verwandteRegeln: [...new Set(u.verwandt.map((v) => UEBUNG_BY_ID.get(v)).flatMap((v) => (v && eigen(v) ? [eigen(v)!] : [])))].filter((r) => r !== eigen(u)),
  }))
  const st: Bewegung[] = STOERUNGEN_OHNE_SATZ.map((s) => ({ id: s, name: STOERUNG_NAMEN[s], art: 'stoerung', eigeneRegel: null, verwandteRegeln: [] }))
  return [...ue, ...st]
}

/** Standardbedingungen der Teile A: Ansicht und Körperbau wechseln je Lauf. */
const STANDARD_ANSICHTEN: Perspektive[] = ['seitlich', 'frontal', 'schraeg']

function standardSzenario(b: Bewegung, lauf: number): Szenario {
  const basis: Szenario = { perspektive: STANDARD_ANSICHTEN[lauf % STANDARD_ANSICHTEN.length], koerper: KOERPERBAUTEN[lauf % KOERPERBAUTEN.length].id, seed: 100 + lauf }
  return b.art === 'uebung' ? { ...basis, uebung: b.id } : { ...basis, stoerung: b.id as StoerungId }
}

export interface Variante {
  id: string
  gruppe: string
  szenario: (u: Uebung, basis: Szenario) => Partial<Szenario>
}

const bz = (teil: Partial<NonNullable<Szenario['bildzeit']>>) => ({ bildzeit: { fps: 30, streuung: 0.1, ...teil } })

export const VARIANTEN: Variante[] = [
  { id: 'basis', gruppe: 'basis', szenario: () => ({}) },
  ...(['seitlich', 'seitlich_rechts', 'frontal', 'schraeg', 'schraeg_hinten'] as Perspektive[]).map((p) => ({ id: `ansicht:${p}`, gruppe: 'ansicht', szenario: () => ({ perspektive: p }) })),
  ...[10, 15, 24, 60].map((f) => ({ id: `bildrate:${f}`, gruppe: 'bildrate', szenario: () => bz({ fps: f }) })),
  { id: 'bildzeit:unregelmaessig', gruppe: 'bildzeit', szenario: () => bz({ streuung: 0.45 }) },
  { id: 'bildzeit:verlust20', gruppe: 'bildzeit', szenario: () => bz({ verlust: 0.2 }) },
  { id: 'bildzeit:luecken', gruppe: 'bildzeit', szenario: () => bz({ luecken: { rate: 0.15, dauer: [0.3, 1.2] } }) },
  { id: 'bildzeit:ohnePerson5', gruppe: 'bildzeit', szenario: () => bz({ keinePerson: 0.05 }) },
  { id: 'rauschen:0.012', gruppe: 'rauschen', szenario: () => ({ fehler: { rauschen: 0.012 } }) },
  { id: 'rauschen:0.025', gruppe: 'rauschen', szenario: () => ({ fehler: { rauschen: 0.025, ausreisser: 0.005 } }) },
  ...(['arm_nah', 'bein_nah', 'handgelenke', 'unterkoerper'] as VerdeckungsArt[]).map((v) => ({ id: `verdeckung:${v}`, gruppe: 'verdeckung', szenario: () => ({ verdeckung: { art: v, anteil: 0.3 } }) })),
  ...KOERPERBAUTEN.slice(1).map((k) => ({ id: `koerper:${k.id}`, gruppe: 'koerperbau', szenario: () => ({ koerper: k.id }) })),
  { id: 'kamera:tief', gruppe: 'kamera', szenario: () => ({ kamera: { hoehe: 0.4, neigung: -10 } }) },
  { id: 'kamera:hoch', gruppe: 'kamera', szenario: () => ({ kamera: { hoehe: 1.7, neigung: 15 } }) },
  { id: 'kamera:nah', gruppe: 'kamera', szenario: () => ({ kamera: { abstand: 1.8 } }) },
  { id: 'kamera:formatGewechselt', gruppe: 'kamera', szenario: (u) => ({ kamera: { quer: !u.quer } }) },
  {
    id: 'kamera:versetzt',
    gruppe: 'kamera',
    szenario: (_u, basis) => {
      const k = aufbauen(basis).kam
      return { kameraVersetzt: { bei: 0.45, azimut: k.azimut + 35, abstand: k.abstand * 1.15, hoehe: k.hoehe + 0.25 } }
    },
  },
  { id: 'tempo:schnell', gruppe: 'tempo', szenario: () => ({ tempo: 0.6 }) },
  { id: 'tempo:langsam', gruppe: 'tempo', szenario: () => ({ tempo: 1.7 }) },
  ...[0.3, 0.5, 0.7].map((x) => ({ id: `teilwdh:${x}`, gruppe: 'teilwiederholung', szenario: () => ({ teilwdh: [{ nach: 2, anteil: x }, { nach: 5, anteil: x }] }) })),
  { id: 'stoerung:mitten', gruppe: 'stoerung', szenario: () => ({ mitten: [{ nach: 3, stoerung: 'trinken' as StoerungId }, { nach: 6, stoerung: 'handy' as StoerungId }] }) },
  { id: 'stoerung:vorNach', gruppe: 'stoerung', szenario: () => ({ vorher: ['aufheben', 'satzvorbereitung'] as StoerungId[], nachher: ['ablegen', 'handtuch'] as StoerungId[] }) },
  { id: 'stoerung:zufall', gruppe: 'stoerung', szenario: () => ({ vorher: ['zufall'] as StoerungId[], nachher: ['dehnen'] as StoerungId[] }) },
  { id: 'stoerung:zweitePerson', gruppe: 'stoerung', szenario: () => ({ zweitePerson: { bei: 0.4, dauer: 1.5 } }) },
]

/** Teil C: Bewegungen, deren Verwechslungen über Ansicht und Bildrate verfolgt werden. */
export const FOKUS = ['kabelrudern', 'butterfly', 'clean_and_jerk', 'kb_clean_press', 'medizinball_brustwurf', 'seitheben', 'strecksprung', 'kniebeuge', 'liegestuetz', 'kreuzheben']
const FOKUS_VARIANTEN = VARIANTEN.filter((v) => v.gruppe === 'ansicht' || v.gruppe === 'bildrate' || v.id === 'basis')

// --- Auswertung einer Aufnahme ---------------------------------------------------------------

/** Satzzeit: von der ersten bis zur letzten Wiederholung (bzw. Störung ohne Satz). */
export function satzFenster(a: Aufnahme): { von: number; bis: number } {
  const ab = a.wahrheit.abschnitte.filter((x) => (a.art === 'uebung' ? x.art === 'satz' || x.art === 'teilwdh' : x.art === 'stoerung'))
  if (!ab.length) return { von: 0, bis: a.bilder.length ? a.bilder[a.bilder.length - 1].t : 0 }
  return { von: Math.min(...ab.map((x) => x.von)), bis: Math.max(...ab.map((x) => x.bis)) }
}

/** Abschnitte für die Zuordnung falscher Zählungen; Personenwechsel und Verdeckung vorn. */
function orte(a: Aufnahme): Zeitabschnitt[] {
  return [
    ...a.wahrheit.personWechsel.map((p) => ({ art: 'personenwechsel', von: p.von, bis: p.bis + 0.5 })),
    ...a.wahrheit.verdeckungen.map((v) => ({ art: 'verdeckung', von: v.von, bis: v.bis + 0.5 })),
    ...a.wahrheit.abschnitte.map((x) => ({ art: x.art, von: x.von, bis: x.bis })),
  ]
}

export function zaehlvergleich(a: Aufnahme, z: Zaehllauf): Zaehlvergleich {
  return vergleicheZaehlung(
    a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, vollstaendig: w.vollstaendig })),
    z.ereignisse,
    { abschnitte: orte(a) },
  )
}

/** Erkennungsabbrüche im Satz: zusammenhängend ≥ 0,5 s ohne die Punkte der Regel. */
export function abbrueche(a: Aufnahme, z: Zaehllauf): { abbrueche: number; fehlendAnteil: number } {
  const f = satzFenster(a)
  let n = 0
  let imSatz = 0
  let fehlt = 0
  let seit: number | null = null
  a.bilder.forEach((b, i) => {
    if (b.t < f.von || b.t > f.bis) return
    imSatz++
    if (z.fehlend[i]) {
      fehlt++
      if (seit == null) seit = b.t
    } else {
      if (seit != null && b.t - seit >= 0.5) n++
      seit = null
    }
  })
  if (seit != null && f.bis - seit >= 0.5) n++
  return { abbrueche: n, fehlendAnteil: imSatz ? Math.round((fehlt / imSatz) * 1000) / 1000 : 0 }
}

export function wahrerWinkel(w: WahreWinkel, id: AngleId, s: 0 | 1): number {
  switch (id) {
    case 'knee':
      return w.knie[s]
    case 'hip':
      return w.huefte[s]
    case 'elbow':
      return w.ellbogen[s]
    case 'shoulder':
      return w.schulter[s]
    case 'trunk':
      return w.rumpf
  }
}

/** Zählwinkel je Bild im Satz gegen den wahren 3D-Winkel derselben Körperseite (ohne Personenwechsel). */
export function winkelPaare(a: Aufnahme, z: Zaehllauf, r: Regel): Paar[] {
  const f = satzFenster(a)
  const out: Paar[] = []
  a.bilder.forEach((b, i) => {
    if (b.t < f.von || b.t > f.bis) return
    if (a.wahrheit.personWechsel.some((p) => b.t >= p.von - 0.3 && b.t <= p.bis + 0.3)) return
    const s = z.seite[i] ?? 1
    out.push({ geschaetzt: z.winkel[i], wahr: wahrerWinkel(a.wahrheit.winkel[i], r.winkel, s) })
  })
  return out
}

/** Wahrer Winkel zur Zeit t (nächstes Bild). */
function winkelBei(a: Aufnahme, t: number, id: AngleId, s: 0 | 1): number {
  let lo = 0
  let hi = a.bilder.length - 1
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (a.bilder[m].t < t) lo = m + 1
    else hi = m
  }
  const i = lo > 0 && Math.abs(a.bilder[lo - 1].t - t) < Math.abs(a.bilder[lo].t - t) ? lo - 1 : lo
  return wahrerWinkel(a.wahrheit.winkel[i], id, s)
}

/** Je richtig gezählter Wiederholung: Umfang, Dauern, Tempo gegen die Wahrheit. */
export function wdhPaare(a: Aufnahme, z: Zaehllauf, r: Regel, v: Zaehlvergleich): { rom: Paar[]; konz: Paar[]; exz: Paar[]; tempo: Paar[] } {
  const rom: Paar[] = []
  const konz: Paar[] = []
  const exz: Paar[] = []
  const tempo: Paar[] = []
  for (const { ereignis, markiert } of v.zuordnung) {
    const rep = z.wdh[ereignis]
    const w = a.wahrheit.wiederholungen[markiert]
    if (!rep || !w) continue
    // Seite: die der Zähler in dieser Wiederholung überwiegend gesehen hat.
    let links = 0
    let rechts = 0
    a.bilder.forEach((b, i) => {
      if (b.t < w.start || b.t > w.ende) return
      if (z.seite[i] === 0) links++
      else if (z.seite[i] === 1) rechts++
    })
    const s: 0 | 1 = links + rechts === 0 ? w.seite : links > rechts ? 0 : 1
    const werte = a.bilder.flatMap((b, i) => (b.t >= w.start && b.t <= w.ende ? [wahrerWinkel(a.wahrheit.winkel[i], r.winkel, s)] : []))
    if (werte.length) rom.push({ geschaetzt: rep.romDeg, wahr: Math.max(...werte) - Math.min(...werte) })
    if (!rep.timed) continue
    if (w.konzentrischS != null) konz.push({ geschaetzt: rep.concentricS, wahr: w.konzentrischS })
    if (w.exzentrischS != null) exz.push({ geschaetzt: rep.eccentricS, wahr: w.exzentrischS })
    if (w.konzentrischS != null && w.konzentrischS > 0) {
      const [t0, t1] = w.konzentrisch === 'zurueck' ? [w.rueckStart, w.ende] : [w.start, w.umkehr]
      const wahr = Math.abs(winkelBei(a, t1, r.winkel, s) - winkelBei(a, t0, r.winkel, s)) / w.konzentrischS
      tempo.push({ geschaetzt: rep.speed, wahr })
    }
  }
  return { rom, konz, exz, tempo }
}

// --- Stand der geprüften Dateien ---------------------------------------------------------------

function dateien(ordner: string, filter: (n: string) => boolean): string[] {
  if (!existsSync(ordner)) return []
  return readdirSync(ordner)
    .sort()
    .flatMap((n) => {
      const p = join(ordner, n)
      return statSync(p).isDirectory() ? dateien(p, filter) : filter(n) ? [p] : []
    })
}

function stand(pfade: string[]): string {
  const h = createHash('sha256')
  for (const p of pfade) h.update(p.replace(/^.*?(src|tests)\//, '$1/')).update(readFileSync(p))
  return h.digest('hex').slice(0, 16)
}

function wurzel(): string {
  const w = new URL('../../', import.meta.url).pathname
  return existsSync(join(w, 'src/domain/repCounter.ts')) ? w : process.cwd()
}

export function zaehlerStand(): string {
  const w = wurzel()
  return stand([join(w, 'src/domain/repCounter.ts'), join(w, 'src/domain/smoothing.ts'), join(w, 'src/data/cameraExercises.ts'), ...dateien(join(w, 'src/domain/motionModels'), (n) => n.endsWith('.ts'))].filter(existsSync))
}

export function generatorStand(): string {
  return stand(dateien(join(wurzel(), 'tests/motion'), (n) => n.endsWith('.ts') && !n.endsWith('.spec.ts')))
}

// --- Matrix ----------------------------------------------------------------------------------

export interface MatrixOptionen {
  /** «klein»: wenige Aufnahmen (Prüffall ohne Umgebungsvariable); «voll»: der Bericht. */
  umfang: 'voll' | 'klein'
  fortschritt?: (text: string) => void
}

const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null)
const median = (xs: number[]) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b)
  return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN
}

/** Den Prüfstand laufen lassen; Ergebnis als Objekt (schreibt nichts). */
export function verwechslungsmatrix(opt: MatrixOptionen) {
  const log = opt.fortschritt ?? (() => {})
  const klein = opt.umfang === 'klein'
  const regeln = alleRegeln()
  const alle = bewegungen()
  const spalten = klein ? alle.filter((b) => ['bizepscurl', 'kabelrudern', 'kniebeuge', 'aufheben'].includes(b.id)) : alle
  const laeufeA = klein ? 1 : 6

  // Teil A ------------------------------------------------------------------------------
  const zeilen = regeln.map((r) => r.id)
  const n = (rows: number, cols: number) => Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
  const gezaehlt = n(regeln.length, spalten.length)
  const mitZaehlung = n(regeln.length, spalten.length)
  const proAnsicht: Record<string, number[][]> = Object.fromEntries(STANDARD_ANSICHTEN.map((p) => [p, n(regeln.length, spalten.length)]))
  const wahrJeSpalte = new Array<number>(spalten.length).fill(0)
  const wahrProAnsicht: Record<string, number[]> = Object.fromEntries(STANDARD_ANSICHTEN.map((p) => [p, new Array<number>(spalten.length).fill(0)]))
  const laeufeProAnsicht: Record<string, number> = Object.fromEntries(STANDARD_ANSICHTEN.map((p) => [p, 0]))
  for (let lauf = 0; lauf < laeufeA; lauf++) laeufeProAnsicht[STANDARD_ANSICHTEN[lauf % STANDARD_ANSICHTEN.length]]++
  const art = regeln.map((r) => spalten.map((b) => (b.eigeneRegel === r.id ? 'E' : b.verwandteRegeln.includes(r.id) ? 'V' : 'F')))
  const diagonale: Record<string, unknown>[] = []
  const diagPunkte: Messpunkt[] = []
  spalten.forEach((b, c) => {
    const eigen: Zaehlvergleich[] = []
    const eigenAnsicht: Record<string, Zaehlvergleich[]> = {}
    let abbr = 0
    for (let lauf = 0; lauf < laeufeA; lauf++) {
      const sz = standardSzenario(b, lauf)
      const a = aufnahme(sz)
      const p = sz.perspektive!
      const wahr = a.wahrheit.wiederholungen.filter((w) => w.vollstaendig).length
      wahrJeSpalte[c] += wahr
      wahrProAnsicht[p][c] += wahr
      regeln.forEach((r, i) => {
        const z = zaehle(a, r)
        gezaehlt[i][c] += z.ereignisse.length
        proAnsicht[p][i][c] += z.ereignisse.length
        if (z.ereignisse.length) mitZaehlung[i][c]++
        if (r.id === b.eigeneRegel) {
          const v = zaehlvergleich(a, z)
          eigen.push(v)
          ;(eigenAnsicht[p] ??= []).push(v)
          abbr += abbrueche(a, z).abbrueche
          diagPunkte.push({ herkunft: a.herkunft, merkmale: { uebung: b.id, ansicht: p, koerper: a.koerper }, wert: v.erkannt - v.wahr })
        }
      })
    }
    if (b.eigeneRegel) {
      const s = summiereZaehlung(eigen)
      diagonale.push({
        bewegung: b.id,
        regel: b.eigeneRegel,
        laeufe: eigen.length,
        ...s,
        ...quoten(s),
        abbrueche: abbr,
        nachAnsicht: Object.fromEntries(Object.entries(eigenAnsicht).map(([p, vs]) => {
          const t = summiereZaehlung(vs)
          return [p, { wahr: t.wahr, erkannt: t.erkannt, korrekt: t.korrekt }]
        })),
      })
    }
    log(`A ${c + 1}/${spalten.length} ${b.id}`)
  })
  const jeSatz = gezaehlt.map((row) => row.map((g) => r2(g / laeufeA)))
  const quote = gezaehlt.map((row) => row.map((g, c) => (wahrJeSpalte[c] ? r2(g / wahrJeSpalte[c]) : null)))
  const verwechslungen = regeln
    .flatMap((r, i) =>
      spalten.map((b, c) => ({
        regel: r.id,
        bewegung: b.id,
        art: art[i][c],
        jeSatz: jeSatz[i][c],
        quote: quote[i][c],
        laeufeMitZaehlung: mitZaehlung[i][c],
        laeufe: laeufeA,
        nachAnsicht: Object.fromEntries(STANDARD_ANSICHTEN.map((p) => [p, !laeufeProAnsicht[p] ? null : wahrProAnsicht[p][c] ? r2(proAnsicht[p][i][c] / wahrProAnsicht[p][c]) : r2(proAnsicht[p][i][c] / laeufeProAnsicht[p])])),
      })),
    )
    .filter((x) => x.art !== 'E' && gezaehlt[zeilen.indexOf(x.regel)][spalten.findIndex((b) => b.id === x.bewegung)] > 0)
    .sort((x, y) => Number(x.quote == null) - Number(y.quote == null) || (y.quote ?? y.jeSatz ?? 0) - (x.quote ?? x.jeSatz ?? 0) || x.regel.localeCompare(y.regel) || x.bewegung.localeCompare(y.bewegung))

  // Teil B ------------------------------------------------------------------------------
  const uebB = UEBUNGEN.filter((u) => regelFuer(u.bibliothek) && (!klein || ['bizepscurl', 'kniebeuge'].includes(u.id)))
  const varB = klein ? VARIANTEN.filter((v) => ['basis', 'ansicht:frontal', 'teilwdh:0.5'].includes(v.id)) : VARIANTEN
  const spaltenB = ['uebung', 'regel', 'variante', 'gruppe', 'wahr', 'erkannt', 'korrekt', 'falschPositiv', 'uebersehen', 'doppelt', 'teilwdhGezaehlt', 'fehlOrte', 'abbrueche', 'fehlendAnteil', 'verzoegerungS', 'winkelN', 'winkelFehlend', 'winkelBias', 'winkelMae', 'winkelP95', 'romBias', 'romMae', 'konzMae', 'exzMae', 'tempoBias', 'tempoMae']
  const zeilenB: (string | number | null)[][] = []
  const punkteB: Messpunkt[] = []
  const gruppenB = new Map<string, { vs: Zaehlvergleich[]; winkelMae: number[]; konzMae: number[] }>()
  uebB.forEach((u, ui) => {
    const r = regelFuer(u.bibliothek)!
    varB.forEach((v, vi) => {
      const basis: Szenario = { uebung: u.id, seed: 1000 + vi }
      const sz: Szenario = { ...basis, ...v.szenario(u, basis) }
      const a = aufnahme(sz)
      const z = zaehle(a, r, true)
      const vz = zaehlvergleich(a, z)
      const ab = abbrueche(a, z)
      const w = abweichung(winkelPaare(a, z, r))
      const p = wdhPaare(a, z, r, vz)
      const rom = abweichung(p.rom)
      const konz = abweichung(p.konz)
      const exz = abweichung(p.exz)
      const tempo = abweichung(p.tempo)
      const orteText = Object.entries(summiereZaehlung([vz]).nachOrt).map(([k, x]) => `${k}:${x}`).join(' ')
      zeilenB.push([u.id, r.id, v.id, v.gruppe, vz.wahr, vz.erkannt, vz.korrekt, vz.falschPositiv, vz.uebersehen, vz.doppelt, vz.teilwdhGezaehlt, orteText, ab.abbrueche, ab.fehlendAnteil, vz.verzoegerungS?.mittel ?? null, w.n, w.fehlend, r2(w.bias), r2(w.mae), r2(w.p95), r2(rom.bias), r2(rom.mae), r2(konz.mae), r2(exz.mae), r2(tempo.bias), r2(tempo.mae)])
      punkteB.push({ herkunft: a.herkunft, merkmale: { uebung: u.id, gruppe: v.gruppe, variante: v.id, koerper: a.koerper, ansicht: String(a.bedingung.perspektive) }, wert: vz.erkannt - vz.wahr })
      const g = gruppenB.get(v.id) ?? { vs: [], winkelMae: [], konzMae: [] }
      g.vs.push(vz)
      g.winkelMae.push(w.mae)
      g.konzMae.push(konz.mae)
      gruppenB.set(v.id, g)
    })
    log(`B ${ui + 1}/${uebB.length} ${u.id}`)
  })
  const variantenB = varB.map((v) => {
    const g = gruppenB.get(v.id)!
    const s = summiereZaehlung(g.vs)
    return { variante: v.id, gruppe: v.gruppe, uebungen: g.vs.length, wahr: s.wahr, erkannt: s.erkannt, korrekt: s.korrekt, falschPositiv: s.falschPositiv, uebersehen: s.uebersehen, doppelt: s.doppelt, teilwdhGezaehlt: s.teilwdhGezaehlt, ...quoten(s), saetzeRichtig: g.vs.filter((x) => x.erkannt === x.wahr && x.falschPositiv === 0).length, winkelMaeMedian: r2(median(g.winkelMae)), konzMaeMedian: r2(median(g.konzMae)) }
  })

  // Teil C ------------------------------------------------------------------------------
  const fokus = klein ? ['kabelrudern'] : FOKUS
  const varC = klein ? FOKUS_VARIANTEN.filter((v) => v.id === 'basis' || v.id === 'bildrate:10') : FOKUS_VARIANTEN
  const teilC = fokus.map((id, fi) => {
    const u = UEBUNG_BY_ID.get(id)!
    const zahlen = varC.map((v, vi) => {
      const basis: Szenario = { uebung: id, seed: 2000 + vi }
      const a = aufnahme({ ...basis, ...v.szenario(u, basis) })
      return { wahr: a.wahrheit.wiederholungen.filter((w) => w.vollstaendig).length, je: regeln.map((r) => zaehle(a, r).ereignisse.length) }
    })
    const eigen = regelFuer(u.bibliothek)?.id ?? null
    const genutzt = regeln.map((r, i) => ({ r, i })).filter(({ r, i }) => r.id === eigen || zahlen.some((z) => z.je[i] > 0))
    log(`C ${fi + 1}/${fokus.length} ${id}`)
    return {
      bewegung: id,
      eigeneRegel: eigen,
      varianten: varC.map((v) => v.id),
      wahr: zahlen.map((z) => z.wahr),
      regeln: genutzt.map(({ r }) => r.id),
      gezaehlt: genutzt.map(({ i }) => zahlen.map((z) => z.je[i])),
    }
  })

  return {
    format: MATRIX_FORMAT,
    herkunft: 'synthetisch' as const,
    stufe: HOECHSTE_STUFE.synthetisch,
    hinweis: 'Bericht, keine Abnahme. Nur künstliche Bewegungen (Generator tests/motion). Aussagen gelten für diese Daten, nicht für echte Aufnahmen. Methode, Annahmen und Grenzen: docs/r12/validierung.md.',
    befehl: 'KYDON_NO_SERVER=1 MOTION_MATRIX=1 npx playwright test tests/motion/matrix.spec.ts --project=phone --workers=1',
    umfang: opt.umfang,
    stand: { zaehler: zaehlerStand(), generator: generatorStand() },
    legende: {
      art: { E: 'eigene Regel (die die App für diese Übung wählt)', V: 'Regel einer verwandten Übung', F: 'fremd: jede Zählung ist eine Verwechslung' },
      jeSatz: 'Zählungen je Aufnahme (Mittel über die Läufe)',
      quote: 'Zählungen / vollständige wahre Wiederholungen (1 = jede Wiederholung der Bewegung wird gezählt); bei Störungen null',
      laeufeMitZaehlung: 'Läufe mit mindestens einer Zählung',
    },
    koerperbauten: KOERPERBAUTEN.map((k) => ({ id: k.id, name: k.name, hoehe: k.hoehe })),
    regeln: regeln.map((r) => ({ id: r.id, winkel: r.winkel })),
    bewegungen: spalten,
    teilA: {
      beschreibung: `Jede Regel × jede Bewegung, ${laeufeA} Läufe je Bewegung: Ansicht ${STANDARD_ANSICHTEN.join('/')} im Wechsel, Körperbau im Wechsel, 30 Bilder/s mit ±10 % Schwankung, Rauschen 0,4 % der Körperhöhe im Bild, 8 Wiederholungen.`,
      laeufe: laeufeA,
      zeilen,
      spalten: spalten.map((b) => b.id),
      wahrJeSatz: wahrJeSpalte.map((w) => r2(w / laeufeA)),
      art: art.map((row) => row.join('')),
      jeSatz,
      quote,
      laeufeMitZaehlung: mitZaehlung,
      diagonale,
      verwechslungen,
      verteilung: { nachAnsicht: verteilung(diagPunkte, 'ansicht'), nachKoerper: verteilung(diagPunkte, 'koerper') },
    },
    teilB: {
      beschreibung: 'Jede Übung mit ihrer eigenen Regel; je Zeile genau eine Bedingung gegenüber der Grundeinstellung verändert. Winkel: Zählwinkel im Bild gegen den wahren 3D-Gelenkwinkel derselben Körperseite (Grad). Dauern in s, Tempo in °/s.',
      spalten: spaltenB,
      zeilen: zeilenB,
      varianten: variantenB,
      verteilung: { nachUebung: verteilung(punkteB, 'uebung'), nachGruppe: verteilung(punkteB, 'gruppe'), nachKoerper: verteilung(punkteB, 'koerper') },
    },
    teilC: {
      beschreibung: 'Ausgewählte Bewegungen mit allen Regeln über Ansicht und Bildrate. gezaehlt[Regel][Variante].',
      bewegungen: teilC,
    },
  }
}

export type Matrix = ReturnType<typeof verwechslungsmatrix>

// --- Ausgabe ---------------------------------------------------------------------------------

/** JSON mit Zeilen für Listen und flache Objekte — gut lesbar und gut zu vergleichen. */
export function alsJson(x: unknown, ein = ''): string {
  const prim = (v: unknown) => v === null || typeof v !== 'object'
  const p = (v: unknown) => JSON.stringify(v === undefined ? null : v)
  if (prim(x)) return p(x)
  if (Array.isArray(x)) {
    if (x.every(prim)) return `[${x.map(p).join(', ')}]`
    return `[\n${x.map((v) => `${ein}  ${alsJson(v, `${ein}  `)}`).join(',\n')}\n${ein}]`
  }
  const e = Object.entries(x as Record<string, unknown>).filter(([, v]) => v !== undefined)
  if (!e.length) return '{}'
  if (e.every(([, v]) => prim(v))) return `{ ${e.map(([k, v]) => `${JSON.stringify(k)}: ${p(v)}`).join(', ')} }`
  return `{\n${e.map(([k, v]) => `${ein}  ${JSON.stringify(k)}: ${alsJson(v, `${ein}  `)}`).join(',\n')}\n${ein}}`
}

const pz = (x: number | null) => (x == null ? '–' : `${Math.round(x * 100)} %`)
const zahl = (x: number | null) => (x == null ? '–' : String(x).replace('.', ','))

/** Zahlenteil für docs/r12/validierung.md (zwischen den Markierungen). */
export function alsMarkdown(m: Matrix): string {
  const L: string[] = []
  type Diag = { bewegung: string; regel: string; wahr: number; erkannt: number; korrekt: number; falschPositiv: number; uebersehen: number; doppelt: number; trefferquote: number | null; genauigkeit: number | null; abbrueche: number; nachAnsicht: Record<string, { wahr: number; erkannt: number; korrekt: number }> }
  L.push(`Stand Zähler \`${m.stand.zaehler}\`, Generator \`${m.stand.generator}\` — Herkunft **synthetisch**, höchstens Stufe ${m.stufe}. Rohdaten: \`docs/r12/verwechslungsmatrix.json\`.`)
  L.push('')
  L.push(`### Teil A — Eigene Regel (Diagonale), ${m.teilA.laeufe} Läufe je Übung`)
  L.push('')
  L.push('Je Ansicht: gezählt/wahr (davon richtig). Gezählt über wahr heißt Doppel- oder Fehlzählung, darunter übersehen.')
  L.push('')
  L.push(`| Übung | Regel der App | wahr | gezählt | richtig | falsch (doppelt) | übersehen | Trefferquote | Genauigkeit | ${STANDARD_ANSICHTEN.join(' | ')} |`)
  L.push(`|---|---|---:|---:|---:|---:|---:|---:|---:|${STANDARD_ANSICHTEN.map(() => '---:').join('|')}|`)
  for (const d of m.teilA.diagonale as unknown as Diag[]) {
    const na = STANDARD_ANSICHTEN.map((p) => (d.nachAnsicht[p] ? `${d.nachAnsicht[p].erkannt}/${d.nachAnsicht[p].wahr} (${d.nachAnsicht[p].korrekt})` : '–')).join(' | ')
    L.push(`| ${d.bewegung} | ${d.regel} | ${d.wahr} | ${d.erkannt} | ${d.korrekt} | ${d.falschPositiv} (${d.doppelt}) | ${d.uebersehen} | ${pz(d.trefferquote)} | ${pz(d.genauigkeit)} | ${na} |`)
  }
  const ohne = m.bewegungen.filter((b) => b.art === 'uebung' && !b.eigeneRegel).map((b) => b.id)
  if (ohne.length) L.push('', `Ohne Kameraregel (in der App nicht zählbar): ${ohne.join(', ')}.`)
  L.push('')
  L.push('### Teil A — Verwechslungen: fremde Regeln, die eine andere Übung zählen')
  L.push('')
  L.push('Quote = Zählungen der gewählten Regel / wahre Wiederholungen der tatsächlich ausgeführten Übung (alle drei Ansichten). 100 % heißt: jede Wiederholung der anderen Übung wird als eigene gezählt. Aufgeführt: Quote ≥ 50 %; verwandte Regeln (V) nicht.')
  L.push('')
  L.push('| ausgeführt | eigene Regel | fremde Regeln mit Quote ≥ 50 % |')
  L.push('|---|---|---|')
  const fremd = m.teilA.verwechslungen.filter((x) => x.art === 'F')
  for (const b of m.bewegungen.filter((x) => x.art === 'uebung')) {
    const l = fremd.filter((x) => x.bewegung === b.id && (x.quote ?? 0) >= 0.5)
    if (l.length) L.push(`| ${b.id} | ${b.eigeneRegel ?? '–'} | ${l.map((x) => `${x.regel} ${pz(x.quote)}`).join(', ')} |`)
  }
  const ueZellen = fremd.filter((x) => x.quote != null)
  const ueGesamt = m.teilA.zeilen.length * m.bewegungen.filter((b) => b.art === 'uebung').length
  L.push('', `Fremde Zellen (Regel × Übung) mit mindestens einer Zählung: ${ueZellen.length} von ${ueGesamt}; mit Quote ≥ 50 %: ${ueZellen.filter((x) => (x.quote ?? 0) >= 0.5).length}; mit Quote ≥ 90 %: ${ueZellen.filter((x) => (x.quote ?? 0) >= 0.9).length}.`)
  L.push('')
  L.push('### Teil A — Störungen ohne Satz (Zählungen je Aufnahme)')
  L.push('')
  L.push('| Störung | Regeln mit Zählung (je Aufnahme) |')
  L.push('|---|---|')
  for (const b of m.bewegungen.filter((x) => x.art === 'stoerung')) {
    const l = fremd.filter((x) => x.bewegung === b.id)
    L.push(`| ${b.id} | ${l.length ? l.map((x) => `${x.regel} ${zahl(x.jeSatz)}`).join(', ') : 'keine'} |`)
  }
  L.push('')
  L.push('### Teil B — Bedingungen (alle Übungen mit eigener Regel, je Zeile eine Bedingung verändert)')
  L.push('')
  L.push('| Bedingung | wahr | gezählt | richtig | falsch | übersehen | davon doppelt | Teilwdh. gezählt | Trefferquote | Genauigkeit | Sätze exakt | Winkelfehler (Median MAE, °) | konz. Dauer (Median MAE, s) |')
  L.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
  for (const v of m.teilB.varianten) L.push(`| ${v.variante} | ${v.wahr} | ${v.erkannt} | ${v.korrekt} | ${v.falschPositiv} | ${v.uebersehen} | ${v.doppelt} | ${v.teilwdhGezaehlt} | ${pz(v.trefferquote)} | ${pz(v.genauigkeit)} | ${v.saetzeRichtig}/${v.uebungen} | ${zahl(v.winkelMaeMedian)} | ${zahl(v.konzMaeMedian)} |`)
  L.push('')
  L.push('### Teil C — Ausgewählte Bewegungen über Ansicht und Bildrate (Zählungen je Regel)')
  for (const c of m.teilC.bewegungen) {
    L.push('', `**${c.bewegung}** (eigene Regel: ${c.eigeneRegel ?? 'keine'}; wahr je Variante: ${c.wahr.join('/')})`, '')
    L.push(`| Regel | ${c.varianten.join(' | ')} |`)
    L.push(`|---|${c.varianten.map(() => '---:').join('|')}|`)
    c.regeln.forEach((r, i) => L.push(`| ${r === c.eigeneRegel ? `**${r}**` : r} | ${c.gezaehlt[i].join(' | ')} |`))
  }
  return L.join('\n')
}
