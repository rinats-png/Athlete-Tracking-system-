/**
 * Validierungsrahmen der Bewegungserkennung (R12.3, technischer Teil von R12.14).
 *
 * DAS PROBLEM, DAS DIESE DATEI LÖST: «Der Zähler zählt richtig» lässt sich
 * nur gegen etwas sagen, das man unabhängig vom Zähler kennt — eine Zählung
 * von Hand, eine Markierung im Video, eine Kontaktmatte, einen Encoder oder
 * die Wahrheit eines Generators. Und es gilt immer nur für die Daten, gegen
 * die geprüft wurde: Ein Zähler, der künstliche Bewegungen fehlerfrei zählt,
 * ist damit noch nicht an einem einzigen echten Menschen geprüft.
 *
 * WAS HIER PASSIERT: reine Vergleiche, ohne React, Netz, Speicher oder DOM.
 * - Zählung: automatische Zählzeitpunkte gegen markierte Wiederholungen
 *   (richtig, falsch gezählt, übersehen, doppelt, Teilwiederholung gezählt,
 *   Verzögerung).
 * - Winkel, Dauern, Geschwindigkeiten: geschätzt gegen bekannt
 *   (systematische Abweichung, mittlerer und quadratischer Fehler,
 *   95. Perzentil, Übereinstimmungsgrenzen nach Bland & Altman).
 * - Phasen: automatisch erkannte gegen markierte Zeitabschnitte.
 * - Fehlerverteilung je Übung, Bedingung, Körperbau.
 * - Importformat `kydon.bewegung.v1` für reale Aufnahmen mit Markierung von
 *   Hand (z. B. aus dem Echtgeräte-Prüfmodus R12.17).
 *
 * HERKUNFT: Jede Datenreihe trägt ihre Herkunft — `synthetisch` (Generator),
 * `real` (echte Aufnahme, von Hand markiert) oder `referenz` (gegen ein
 * unabhängiges Messsystem). Auswertungen mischen sie NIE: jede Funktion, die
 * mehrere Reihen zusammenfasst, bricht bei gemischter Herkunft ab
 * ({@link HerkunftGemischt}); `nachHerkunft` trennt vorher.
 *
 * Dazu trägt jede reale oder Referenzreihe das Messsystem der Referenz und
 * die Lizenzklasse der Daten (Hinweis aus R12.14): P = Produktentwicklung
 * erlaubt, I = nur interne Validierung nach Prüfung, N = nicht kommerziell,
 * U = unklar. Die Klasse wird hier nur geführt und geprüft, nicht entschieden.
 *
 * WAS HIER NICHT PASSIERT: keine Grenzwerte, ab denen etwas «gut genug» ist
 * (setzt der Koordinator nach der Integration), keine Speicherung, kein
 * Video, keine Bild-für-Bild-Skelettdaten im Importformat.
 */

// --- Herkunft --------------------------------------------------------------------------------

export type Herkunft = 'synthetisch' | 'real' | 'referenz'
export const HERKUNFTE: readonly Herkunft[] = ['synthetisch', 'real', 'referenz']

/**
 * Höchste Entwicklungsstufe (Briefing R12, Stufen 0–6), die eine Prüfung mit
 * Daten dieser Herkunft belegen kann: synthetisch geprüft (3), mit realen
 * Aufnahmen geprüft (4), gegen unabhängige Referenzmessungen validiert (5).
 * Stufe 6 (Echtgeräte unter Zielbedingungen) folgt nie aus Daten allein —
 * dazu gehört der Nachweis der Zielbedingungen.
 */
export const HOECHSTE_STUFE: Record<Herkunft, 3 | 4 | 5> = { synthetisch: 3, real: 4, referenz: 5 }

/** Womit die Vergleichswerte gewonnen wurden. */
export type Messsystem = 'generator' | 'hand' | 'annotation' | 'kontaktmatte' | 'encoder' | 'lichtschranke' | 'markerbasiert' | 'sonstiges'
export const MESSSYSTEME: readonly Messsystem[] = ['generator', 'hand', 'annotation', 'kontaktmatte', 'encoder', 'lichtschranke', 'markerbasiert', 'sonstiges']

/** Lizenzklasse der Daten (R12.14): P Produktentwicklung erlaubt, I nur interne Validierung nach Prüfung, N nicht kommerziell, U unklar. */
export type Lizenzklasse = 'P' | 'I' | 'N' | 'U'
export const LIZENZKLASSEN: readonly Lizenzklasse[] = ['P', 'I', 'N', 'U']

export class HerkunftGemischt extends Error {
  constructor(public readonly gefunden: Herkunft[]) {
    super(`Auswertung mischt Herkünfte (${gefunden.join(', ')}) — vorher mit nachHerkunft trennen`)
    this.name = 'HerkunftGemischt'
  }
}

/** Die gemeinsame Herkunft; bricht bei gemischter Herkunft ab. Leere Liste: null. */
export function einheitlicheHerkunft(reihen: readonly { herkunft: Herkunft }[]): Herkunft | null {
  const set = [...new Set(reihen.map((r) => r.herkunft))]
  if (set.length > 1) throw new HerkunftGemischt(set)
  return set[0] ?? null
}

/** Reihen nach Herkunft trennen (Reihenfolge innerhalb bleibt). */
export function nachHerkunft<T extends { herkunft: Herkunft }>(reihen: readonly T[]): Partial<Record<Herkunft, T[]>> {
  const out: Partial<Record<Herkunft, T[]>> = {}
  for (const r of reihen) (out[r.herkunft] ??= []).push(r)
  return out
}

// --- Kleine Statistik ------------------------------------------------------------------------

const mittel = (xs: readonly number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN)

/** Perzentil nach dem Rangverfahren (nächster Rang), p in [0, 1]. */
export function perzentil(xs: readonly number[], p: number): number {
  if (!xs.length) return NaN
  const s = [...xs].sort((a, b) => a - b)
  const i = Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))
  return s[i]
}

const r3 = (x: number) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : x)

// --- Zählung ---------------------------------------------------------------------------------

/** Eine markierte (von Hand oder vom Generator bekannte) Wiederholung. */
export interface MarkierteWdh {
  /** Beginn der Bewegung (s). */
  start: number
  /** Ende der Bewegung, zurück in der Ausgangsstellung (s). */
  ende: number
  /** false = Teilwiederholung (soll nicht gezählt werden). Fehlt: vollständig. */
  vollstaendig?: boolean
}

/** Ein benannter Zeitabschnitt der Aufnahme (Ruhe, Vorbereitung, Störung …). */
export interface Zeitabschnitt {
  art: string
  von: number
  bis: number
}

export interface ZaehlOptionen {
  /**
   * Wie lange nach dem markierten Ende eine Zählung noch zu dieser
   * Wiederholung gehört (s). Fehlt: 1 s, höchstens 60 % der mittleren
   * Wiederholungsdauer — sonst fiele die Zählung kurzer Wiederholungen
   * (Hampelmann) in das Fenster der vorigen.
   */
  nachlaufS?: number
  /** Benannte Abschnitte, um falsche Zählungen ihrem Ort zuzuordnen. */
  abschnitte?: readonly Zeitabschnitt[]
}

export interface Fehlzaehlung {
  t: number
  /** `doppelt`, `teilwiederholung`, die Art des Abschnitts (z. B. `stoerung`) oder `ausserhalb`. */
  ort: string
}

export interface Zaehlvergleich {
  /** Vollständige markierte Wiederholungen. */
  wahr: number
  /** Zählereignisse der Automatik. */
  erkannt: number
  korrekt: number
  falschPositiv: number
  uebersehen: number
  /** Davon: zweite Zählung innerhalb einer schon gezählten Wiederholung. */
  doppelt: number
  /** Davon: Zählung einer Teilwiederholung. */
  teilwdhGezaehlt: number
  fehlzaehlungen: Fehlzaehlung[]
  /** Zählzeitpunkt minus markiertes Ende (s) der richtig gezählten Wiederholungen. */
  verzoegerungS: { mittel: number; max: number } | null
  /** Zuordnung: Index in `ereignisse` ↔ Index in `markiert` (Eingabereihenfolge). */
  zuordnung: { ereignis: number; markiert: number }[]
}

/**
 * Automatische Zählzeitpunkte den markierten Wiederholungen zuordnen.
 *
 * Eine Zählung gehört zu einer Wiederholung, wenn sie zwischen deren Beginn
 * und Ende plus Nachlauf liegt. Zugeordnet wird höchstens eins zu eins, in
 * zeitlicher Reihenfolge, jeweils zu der offenen Wiederholung, deren Fenster
 * am frühesten schließt — so wird die größtmögliche Zahl richtiger
 * Zuordnungen gefunden (Punkte auf Intervalle, gieriges Verfahren nach
 * frühestem Ende). Was übrig bleibt, ist falsch gezählt bzw. übersehen.
 */
export function vergleicheZaehlung(markiert: readonly MarkierteWdh[], ereignisse: readonly number[], opt: ZaehlOptionen = {}): Zaehlvergleich {
  const vollIdx = markiert.map((m, i) => ({ m, i })).filter((x) => x.m.vollstaendig !== false).sort((a, b) => a.m.start - b.m.start)
  const voll = vollIdx.map((x) => x.m)
  const teil = markiert.filter((m) => m.vollstaendig === false)
  const dauer = mittel(voll.map((m) => m.ende - m.start))
  const nach = opt.nachlaufS ?? (Number.isFinite(dauer) ? Math.min(1, 0.6 * dauer) : 1)
  const evIdx = ereignisse.map((t, j) => ({ t, j })).sort((a, b) => a.t - b.t || a.j - b.j)
  const belegt = new Array<boolean>(voll.length).fill(false)
  const zuordnung: { t: number; i: number; j: number }[] = []
  const rest: number[] = []
  for (const { t, j } of evIdx) {
    let best = -1
    for (let i = 0; i < voll.length; i++) {
      if (belegt[i]) continue
      const m = voll[i]
      if (t < m.start || t > m.ende + nach) continue
      if (best < 0 || m.ende < voll[best].ende) best = i
    }
    if (best >= 0) {
      belegt[best] = true
      zuordnung.push({ t, i: best, j })
    } else rest.push(t)
  }
  const fehlzaehlungen: Fehlzaehlung[] = rest.map((t) => {
    if (voll.some((m) => t >= m.start && t <= m.ende + nach)) return { t, ort: 'doppelt' }
    if (teil.some((m) => t >= m.start && t <= m.ende + nach)) return { t, ort: 'teilwiederholung' }
    const a = opt.abschnitte?.find((x) => t >= x.von && t < x.bis)
    return { t, ort: a ? a.art : 'ausserhalb' }
  })
  const verz = zuordnung.map((z) => z.t - voll[z.i].ende)
  return {
    wahr: voll.length,
    erkannt: ereignisse.length,
    korrekt: zuordnung.length,
    falschPositiv: rest.length,
    uebersehen: voll.length - zuordnung.length,
    doppelt: fehlzaehlungen.filter((f) => f.ort === 'doppelt').length,
    teilwdhGezaehlt: fehlzaehlungen.filter((f) => f.ort === 'teilwiederholung').length,
    fehlzaehlungen,
    verzoegerungS: verz.length ? { mittel: r3(mittel(verz)), max: r3(Math.max(...verz)) } : null,
    zuordnung: zuordnung.map((z) => ({ ereignis: z.j, markiert: vollIdx[z.i].i })),
  }
}

/** Zählvergleiche aufsummieren (Fehlzählungen nach Ort zusammengezählt). */
export function summiereZaehlung(vs: readonly Zaehlvergleich[]): Omit<Zaehlvergleich, 'fehlzaehlungen' | 'verzoegerungS' | 'zuordnung'> & { nachOrt: Record<string, number> } {
  const nachOrt: Record<string, number> = {}
  for (const v of vs) for (const f of v.fehlzaehlungen) nachOrt[f.ort] = (nachOrt[f.ort] ?? 0) + 1
  const sum = (k: 'wahr' | 'erkannt' | 'korrekt' | 'falschPositiv' | 'uebersehen' | 'doppelt' | 'teilwdhGezaehlt') => vs.reduce((s, v) => s + v[k], 0)
  return {
    wahr: sum('wahr'),
    erkannt: sum('erkannt'),
    korrekt: sum('korrekt'),
    falschPositiv: sum('falschPositiv'),
    uebersehen: sum('uebersehen'),
    doppelt: sum('doppelt'),
    teilwdhGezaehlt: sum('teilwdhGezaehlt'),
    nachOrt,
  }
}

/**
 * Trefferquote (richtig gezählt / markiert) und Genauigkeit (richtig gezählt
 * / gezählt) — die üblichen Kennzahlen «recall» und «precision». null, wo
 * der Nenner 0 ist.
 */
export function quoten(v: { wahr: number; erkannt: number; korrekt: number }): { trefferquote: number | null; genauigkeit: number | null } {
  return {
    trefferquote: v.wahr ? r3(v.korrekt / v.wahr) : null,
    genauigkeit: v.erkannt ? r3(v.korrekt / v.erkannt) : null,
  }
}

// --- Geschätzt gegen bekannt -----------------------------------------------------------------

export interface Paar {
  /** Wert der Automatik; null = nicht geschätzt (verdeckt, nicht erkannt). */
  geschaetzt: number | null
  /** Bekannter Wert (Generator, Markierung, Referenzmesssystem). */
  wahr: number
}

export interface Abweichung {
  /** Paare mit Schätzung. */
  n: number
  /** Paare ohne Schätzung. */
  fehlend: number
  /** Mittlere Differenz geschätzt − wahr (systematische Abweichung). */
  bias: number
  /** Standardabweichung der Differenzen. */
  sd: number
  /** Mittlerer absoluter Fehler. */
  mae: number
  /** Wurzel des mittleren quadratischen Fehlers. */
  rmse: number
  /** 95. Perzentil des absoluten Fehlers. */
  p95: number
  /** Größter absoluter Fehler. */
  max: number
  /**
   * 95-%-Übereinstimmungsgrenzen bias ± 1,96 · sd nach Bland & Altman
   * (Lancet 1986; 327(8476):307–310); erst ab 3 Paaren.
   */
  grenzen: { unten: number; oben: number } | null
}

/** Abweichung geschätzter von bekannten Werten (Winkel, Dauern, Geschwindigkeiten). */
export function abweichung(paare: readonly Paar[]): Abweichung {
  const d = paare.filter((p): p is { geschaetzt: number; wahr: number } => p.geschaetzt != null && Number.isFinite(p.geschaetzt)).map((p) => p.geschaetzt - p.wahr)
  const n = d.length
  const bias = mittel(d)
  const sd = n > 1 ? Math.sqrt(d.reduce((s, x) => s + (x - bias) ** 2, 0) / (n - 1)) : NaN
  const abs = d.map(Math.abs)
  return {
    n,
    fehlend: paare.length - n,
    bias: r3(bias),
    sd: r3(sd),
    mae: r3(mittel(abs)),
    rmse: r3(Math.sqrt(mittel(d.map((x) => x * x)))),
    p95: r3(perzentil(abs, 0.95)),
    max: n ? r3(Math.max(...abs)) : NaN,
    grenzen: n >= 3 && Number.isFinite(sd) ? { unten: r3(bias - 1.96 * sd), oben: r3(bias + 1.96 * sd) } : null,
  }
}

// --- Phasen ----------------------------------------------------------------------------------

export interface Phase {
  /** z. B. `konzentrisch`, `exzentrisch`, `halten`. */
  art: string
  von: number
  bis: number
}

export interface Phasenvergleich {
  art: string
  markiert: number
  erkannt: number
  /** Markierte Phasen, denen eine erkannte derselben Art überlappend zugeordnet wurde. */
  zugeordnet: number
  beginnS: Abweichung
  endeS: Abweichung
  dauerS: Abweichung
}

/**
 * Automatisch erkannte gegen markierte Phasen, je Art. Zuordnung eins zu eins
 * nach größter zeitlicher Überlappung; nicht zugeordnete markierte Phasen
 * zählen bei Beginn, Ende und Dauer als «fehlend».
 */
export function vergleichePhasen(markiert: readonly Phase[], erkannt: readonly Phase[]): Phasenvergleich[] {
  const arten = [...new Set(markiert.map((p) => p.art))]
  return arten.map((art) => {
    const ms = markiert.filter((p) => p.art === art)
    const es = erkannt.filter((p) => p.art === art)
    const frei = new Array<boolean>(es.length).fill(true)
    const beginn: Paar[] = []
    const ende: Paar[] = []
    const dauer: Paar[] = []
    let zugeordnet = 0
    for (const m of ms) {
      let best = -1
      let bestUeb = 0
      es.forEach((e, i) => {
        if (!frei[i]) return
        const ueb = Math.min(m.bis, e.bis) - Math.max(m.von, e.von)
        if (ueb > bestUeb) {
          bestUeb = ueb
          best = i
        }
      })
      const e = best >= 0 ? es[best] : null
      if (e) {
        frei[best] = false
        zugeordnet++
      }
      beginn.push({ geschaetzt: e?.von ?? null, wahr: m.von })
      ende.push({ geschaetzt: e?.bis ?? null, wahr: m.bis })
      dauer.push({ geschaetzt: e ? e.bis - e.von : null, wahr: m.bis - m.von })
    }
    return { art, markiert: ms.length, erkannt: es.length, zugeordnet, beginnS: abweichung(beginn), endeS: abweichung(ende), dauerS: abweichung(dauer) }
  })
}

// --- Fehlerverteilung ------------------------------------------------------------------------

/** Ein einzelner Fehlerwert mit seinen Merkmalen (Übung, Bedingung, Körperbau …). */
export interface Messpunkt {
  herkunft: Herkunft
  merkmale: Readonly<Record<string, string>>
  /** Fehler (z. B. gezählt − wahr, oder Winkelfehler in Grad). */
  wert: number
}

export interface Verteilung {
  gruppe: string
  n: number
  mittel: number
  median: number
  p95: number
  min: number
  max: number
  /** Anteil der Werte ≠ 0 (bei Zählfehlern: Anteil der Sätze mit falscher Zahl). */
  anteilUngleichNull: number
}

/** Verteilung der Fehler je Ausprägung eines Merkmals. Bricht bei gemischter Herkunft ab. */
export function verteilung(punkte: readonly Messpunkt[], nach: string): Verteilung[] {
  einheitlicheHerkunft(punkte)
  const gruppen = new Map<string, number[]>()
  for (const p of punkte) {
    const g = p.merkmale[nach] ?? '—'
    const l = gruppen.get(g) ?? []
    l.push(p.wert)
    gruppen.set(g, l)
  }
  return [...gruppen.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([gruppe, xs]) => ({
      gruppe,
      n: xs.length,
      mittel: r3(mittel(xs)),
      median: r3(perzentil(xs, 0.5)),
      p95: r3(perzentil(xs, 0.95)),
      min: r3(Math.min(...xs)),
      max: r3(Math.max(...xs)),
      anteilUngleichNull: r3(xs.filter((x) => x !== 0).length / xs.length),
    }))
}

// --- Importformat für reale Aufnahmen ---------------------------------------------------------

export const PROBENFORMAT = 'kydon.bewegung.v1'

/**
 * Eine Prüfaufnahme mit Markierung, wie sie der Echtgeräte-Prüfmodus (R12.17)
 * oder eine Auswertung am Rechner liefert. Enthält bewusst KEIN Video und
 * KEINE Bild-für-Bild-Körperpunkte — nur Zeitpunkte, Markierungen und
 * einzelne Vergleichswerte.
 */
export interface Bewegungsprobe {
  format: typeof PROBENFORMAT
  herkunft: Herkunft
  /** Womit die Vergleichswerte (Markierung, Referenz) gewonnen wurden. */
  messsystem: Messsystem
  lizenz: Lizenzklasse
  aufnahme: {
    id: string
    /** ISO-Zeitpunkt der Aufnahme. */
    aufgenommen?: string
    /** Gerät frei beschrieben (z. B. Modell, Kamera vorn/hinten). */
    geraet?: string
    /** App-Stand (Version oder Commit), mit dem gezählt wurde. */
    appStand?: string
    ansicht?: string
    bildrate?: number
    seitenverhaeltnis?: number
    /** Freie Bedingungen (Licht, Abstand, Kleidung …) für die Fehlerverteilung. */
    bedingungen?: Record<string, string>
  }
  uebung: {
    /** Tatsächlich ausgeführte Bewegung (frei, z. B. Bibliotheks-Id). */
    ausgefuehrt: string
    /** In der App gewählte Zählregel (Katalog-Id, `pattern_*`). */
    regel: string
  }
  markierung: {
    /** Wer oder was markiert hat (Rolle, nicht der Name einer Person). */
    durch: string
    wiederholungen: MarkierteWdh[]
    phasen?: Phase[]
    abschnitte?: Zeitabschnitt[]
  }
  zaehlung: {
    /** Zeitpunkte (s ab Aufnahmebeginn), zu denen die Anzeige gestiegen ist. */
    ereignisse: number[]
    phasen?: Phase[]
  }
  /** Einzelne Winkel: geschätzt gegen markiert bzw. Referenz (Grad). */
  winkel?: { t: number; gelenk: string; geschaetzt: number | null; wahr: number }[]
  /** Geschwindigkeit je Wiederholung: geschätzt gegen Referenz, mit Einheit. */
  geschwindigkeit?: { wdh: number; einheit: string; geschaetzt: number | null; wahr: number }[]
}

/** Felder, die nicht in eine Probe gehören (Datensparsamkeit: kein Video, kein Skelett je Bild). */
const VERBOTEN = ['video', 'bild', 'bilder', 'frames', 'landmarks', 'punkte', 'skelett']

const istZahl = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const istText = (x: unknown): x is string => typeof x === 'string' && x.length > 0
const istObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x != null && !Array.isArray(x)

/** Eine Probe prüfen und lesen. Fehler werden gesammelt, nicht beim ersten abgebrochen. */
export function leseBewegungsprobe(x: unknown): { ok: true; probe: Bewegungsprobe } | { ok: false; fehler: string[] } {
  const f: string[] = []
  if (!istObjekt(x)) return { ok: false, fehler: ['Probe ist kein Objekt'] }
  if (x.format !== PROBENFORMAT) f.push(`format muss «${PROBENFORMAT}» sein`)
  if (!HERKUNFTE.includes(x.herkunft as Herkunft)) f.push('herkunft muss synthetisch, real oder referenz sein')
  if (!MESSSYSTEME.includes(x.messsystem as Messsystem)) f.push(`messsystem muss eines von ${MESSSYSTEME.join(', ')} sein`)
  if (!LIZENZKLASSEN.includes(x.lizenz as Lizenzklasse)) f.push('lizenz muss P, I, N oder U sein')
  if (x.herkunft === 'synthetisch' && x.messsystem !== 'generator') f.push('synthetische Proben haben das Messsystem generator')
  if (x.herkunft !== 'synthetisch' && x.messsystem === 'generator') f.push('reale und Referenzproben haben kein Messsystem generator')
  const suche = (o: unknown, pfad: string) => {
    if (!istObjekt(o)) return
    for (const k of Object.keys(o)) {
      if (VERBOTEN.includes(k.toLowerCase())) f.push(`${pfad}${k}: Video und Körperpunkte je Bild gehören nicht in eine Probe`)
      else suche(o[k], `${pfad}${k}.`)
    }
  }
  suche(x, '')
  const a = x.aufnahme
  if (!istObjekt(a) || !istText(a.id)) f.push('aufnahme.id fehlt')
  else {
    if (a.bildrate != null && !(istZahl(a.bildrate) && a.bildrate > 0)) f.push('aufnahme.bildrate muss positiv sein')
    if (a.seitenverhaeltnis != null && !(istZahl(a.seitenverhaeltnis) && a.seitenverhaeltnis > 0)) f.push('aufnahme.seitenverhaeltnis muss positiv sein')
  }
  const u = x.uebung
  if (!istObjekt(u) || !istText(u.ausgefuehrt) || !istText(u.regel)) f.push('uebung.ausgefuehrt und uebung.regel fehlen')
  const m = x.markierung
  const zeitspanne = (o: unknown) => istObjekt(o) && istZahl(o.von) && istZahl(o.bis) && o.bis >= o.von && istText(o.art)
  if (!istObjekt(m) || !istText(m.durch) || !Array.isArray(m.wiederholungen)) f.push('markierung.durch und markierung.wiederholungen fehlen')
  else {
    m.wiederholungen.forEach((w, i) => {
      if (!istObjekt(w) || !istZahl(w.start) || !istZahl(w.ende) || w.ende < w.start) f.push(`markierung.wiederholungen[${i}]: start ≤ ende (s) nötig`)
      else if (w.vollstaendig != null && typeof w.vollstaendig !== 'boolean') f.push(`markierung.wiederholungen[${i}].vollstaendig muss wahr/falsch sein`)
    })
    if (m.phasen != null && !(Array.isArray(m.phasen) && m.phasen.every(zeitspanne))) f.push('markierung.phasen: je art, von ≤ bis')
    if (m.abschnitte != null && !(Array.isArray(m.abschnitte) && m.abschnitte.every(zeitspanne))) f.push('markierung.abschnitte: je art, von ≤ bis')
  }
  const z = x.zaehlung
  if (!istObjekt(z) || !Array.isArray(z.ereignisse) || !z.ereignisse.every(istZahl)) f.push('zaehlung.ereignisse: Liste von Zeitpunkten (s) nötig')
  else if (z.phasen != null && !(Array.isArray(z.phasen) && z.phasen.every(zeitspanne))) f.push('zaehlung.phasen: je art, von ≤ bis')
  if (x.winkel != null && !(Array.isArray(x.winkel) && x.winkel.every((w) => istObjekt(w) && istZahl(w.t) && istText(w.gelenk) && (w.geschaetzt === null || istZahl(w.geschaetzt)) && istZahl(w.wahr)))) f.push('winkel: je t, gelenk, geschaetzt (Zahl oder null), wahr')
  if (x.geschwindigkeit != null && !(Array.isArray(x.geschwindigkeit) && x.geschwindigkeit.every((w) => istObjekt(w) && istZahl(w.wdh) && istText(w.einheit) && (w.geschaetzt === null || istZahl(w.geschaetzt)) && istZahl(w.wahr)))) f.push('geschwindigkeit: je wdh, einheit, geschaetzt (Zahl oder null), wahr')
  return f.length ? { ok: false, fehler: f } : { ok: true, probe: x as unknown as Bewegungsprobe }
}

export interface Probenauswertung {
  id: string
  herkunft: Herkunft
  /** Höchste Stufe, die diese Probe belegen kann (nicht: erreichte Stufe der Funktion). */
  stufe: 3 | 4 | 5
  messsystem: Messsystem
  lizenz: Lizenzklasse
  ausgefuehrt: string
  regel: string
  zaehlung: Zaehlvergleich
  phasen: Phasenvergleich[] | null
  winkel: Abweichung | null
  /** Geschwindigkeit je Einheit getrennt. */
  geschwindigkeit: Record<string, Abweichung> | null
}

/** Eine gelesene Probe auswerten. */
export function werteProbeAus(p: Bewegungsprobe): Probenauswertung {
  const geschw = p.geschwindigkeit?.length
    ? Object.fromEntries([...new Set(p.geschwindigkeit.map((g) => g.einheit))].map((e) => [e, abweichung(p.geschwindigkeit!.filter((g) => g.einheit === e))]))
    : null
  return {
    id: p.aufnahme.id,
    herkunft: p.herkunft,
    stufe: HOECHSTE_STUFE[p.herkunft],
    messsystem: p.messsystem,
    lizenz: p.lizenz,
    ausgefuehrt: p.uebung.ausgefuehrt,
    regel: p.uebung.regel,
    zaehlung: vergleicheZaehlung(p.markierung.wiederholungen, p.zaehlung.ereignisse, { abschnitte: p.markierung.abschnitte }),
    phasen: p.markierung.phasen?.length && p.zaehlung.phasen ? vergleichePhasen(p.markierung.phasen, p.zaehlung.phasen) : null,
    winkel: p.winkel?.length ? abweichung(p.winkel) : null,
    geschwindigkeit: geschw,
  }
}

/**
 * Mehrere Proben derselben Herkunft zu einer Verwechslungsübersicht
 * zusammenfassen: je gewählter Regel × ausgeführter Bewegung die Zählung.
 * Bricht bei gemischter Herkunft ab.
 */
export function probenMatrix(auswertungen: readonly Probenauswertung[]): { herkunft: Herkunft | null; zellen: { regel: string; ausgefuehrt: string; proben: number; summe: ReturnType<typeof summiereZaehlung> }[] } {
  const herkunft = einheitlicheHerkunft(auswertungen)
  const gruppen = new Map<string, Probenauswertung[]>()
  for (const a of auswertungen) {
    const k = `${a.regel}\u0000${a.ausgefuehrt}`
    gruppen.set(k, [...(gruppen.get(k) ?? []), a])
  }
  const zellen = [...gruppen.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, l]) => ({ regel: l[0].regel, ausgefuehrt: l[0].ausgefuehrt, proben: l.length, summe: summiereZaehlung(l.map((x) => x.zaehlung)) }))
  return { herkunft, zellen }
}
