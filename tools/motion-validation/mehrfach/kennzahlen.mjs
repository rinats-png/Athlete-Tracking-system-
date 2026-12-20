/**
 * Kennzahlen für Mehrfachsätze und Negativbeispiele (R13.20-V). Rein, ohne
 * Dateien und ohne Zähler: Eingabe sind die Fallergebnisse aus `index.mjs`
 * (je Fall: wahr, gezählt, richtig zugeordnet, Zeitfehler je Zuordnung …).
 *
 * Erweitert die Satz-Kennzahlen aus tests/motion/kennzahlen.ts (Präzision,
 * Trefferquote, F1, exakt, MAE je Satz) um das, was R13.20 §7/§9 verlangt:
 * Über-/Unterzählung, Zeitfehler je Ereignis, bewusst abgelehnte Aufnahmen,
 * Fehlzählrate auf Negativbeispielen, Unsicherheit (Wilson, Bootstrap nach
 * Person) und triviale Vergleichsgrößen. Dieselben Begriffe, kein zweites
 * Zuordnungsverfahren: die Zuordnung macht `vergleicheZaehlung`
 * (src/domain/motionValidation.ts) — eine Zählung gehört zu einer markierten
 * Wiederholung, wenn sie zwischen deren Beginn und Ende + Nachlauf liegt
 * (Nachlauf = min(1 s, 0,6 × mittlere Wdh.-Dauer des Falls)), eins zu eins,
 * gierig nach frühestem Fensterende.
 *
 * Begriffe:
 * - positiv: Fall mit der eigenen Regel der Bewegung und markierten Wdh.
 * - abgelehnt: die Variante hat den Fall bewusst nicht bewertet (nichts
 *   gezählt und einen Grund genannt, z. B. Ansicht). Abgelehnte Fälle gehen
 *   nicht in «auswertbar» ein, ihr Anteil wird eigens berichtet; «alle» zählt
 *   sie als 0 gezählte Wiederholungen.
 * - exakt: gezählt = wahr und alle Zählungen zugeordnet (keine Fehlzählung).
 * - negativ: Fall ohne wahre Wiederholung für die gewählte Regel (fremde
 *   Bewegung, fremde Regel, Stehen, nur Abbrüche). Fehlzählrate = Anteil der
 *   Fälle mit mindestens einer Zählung; dazu Zählungen je Minute.
 * - verwandt: Bewegung unter einer Regel, die dieselbe Bewegung bewusst mitzählt
 *   (z. B. Kniebeuge unter Ausfallschritt) — getrennt, nie in der Fehlzählrate.
 */
import { mulberry32 } from '../referenz/split.mjs'

export const r3 = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null)
const r1 = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 10) / 10 : null)
const mittel = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN)
const quote = (a, b) => (b > 0 ? a / b : null)

export function median(xs) {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function perzentil(xs, p) {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]
}

/** Wilson-Intervall (95 %) für k Treffer aus n. */
export function wilson(k, n, z = 1.96) {
  if (!n) return null
  const p = k / n
  const d = 1 + (z * z) / n
  const m = (p + (z * z) / (2 * n)) / d
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
  return { unten: r3(Math.max(0, m - h)), oben: r3(Math.min(1, m + h)) }
}

/**
 * Perzentil-Bootstrap (95 %) über Personen: Personen mit Zurücklegen ziehen,
 * alle ihre Fälle übernehmen, Kennzahl neu rechnen. Fester Keim.
 */
export function bootstrapPersonen(faelle, kennzahl, { laeufe = 1000, keim = 20261220 } = {}) {
  const g = new Map()
  for (const f of faelle) g.set(f.person, [...(g.get(f.person) ?? []), f])
  const gruppen = [...g.values()]
  if (gruppen.length < 2) return null
  const z = mulberry32(keim)
  const werte = []
  for (let b = 0; b < laeufe; b++) {
    const zug = []
    for (let i = 0; i < gruppen.length; i++) zug.push(...gruppen[Math.floor(z() * gruppen.length)])
    const w = kennzahl(zug)
    if (w != null && Number.isFinite(w)) werte.push(w)
  }
  if (werte.length < laeufe / 2) return null
  werte.sort((a, b) => a - b)
  return { unten: r3(werte[Math.floor(0.025 * werte.length)]), oben: r3(werte[Math.ceil(0.975 * werte.length) - 1]), personen: gruppen.length }
}

const summe = (fs, feld) => fs.reduce((s, f) => s + (f[feld] ?? 0), 0)

/** P, R, F1 je Ereignis über eine Fallmenge (Summen). */
export function ereignisse(fs) {
  const wahr = summe(fs, 'wahr')
  const erkannt = summe(fs, 'erkannt')
  const korrekt = summe(fs, 'korrekt')
  const p = quote(korrekt, erkannt)
  const r = quote(korrekt, wahr)
  return { wahr, erkannt, korrekt, falschPositiv: erkannt - korrekt, uebersehen: wahr - korrekt, praezision: r3(p), trefferquote: r3(r), f1: p != null && r != null && p + r > 0 ? r3((2 * p * r) / (p + r)) : null }
}

const f1Von = (fs) => ereignisse(fs).f1
const istExakt = (f) => f.erkannt === f.wahr && f.korrekt === f.wahr
const exaktAnteil = (fs) => quote(fs.filter(istExakt).length, fs.length)

function zeitStat(werteS) {
  const w = werteS.filter((x) => x != null && Number.isFinite(x)).map((x) => x * 1000)
  if (!w.length) return null
  return { n: w.length, biasMs: r1(mittel(w)), maeMs: r1(mittel(w.map(Math.abs))), p95AbsMs: r1(perzentil(w.map(Math.abs), 0.95)) }
}

/** Kennzahlen einer Menge positiver Fälle (eigene Regel). */
export function positivKennzahlen(fs, o = {}) {
  const abg = fs.filter((f) => f.abgelehnt)
  const aus = fs.filter((f) => !f.abgelehnt)
  const fehler = aus.map((f) => f.erkannt - f.wahr)
  const ex = aus.filter(istExakt).length
  const ev = ereignisse(aus)
  const zeiten = aus.flatMap((f) => f.zeiten ?? [])
  const gruende = {}
  for (const f of abg) gruende[f.abgelehnt] = (gruende[f.abgelehnt] ?? 0) + 1
  const boot = o.bootstrap !== false
  return {
    saetze: fs.length,
    personen: new Set(fs.map((f) => f.person)).size,
    abgelehnt: { n: abg.length, anteil: r3(quote(abg.length, fs.length)), ki: wilson(abg.length, fs.length), gruende },
    auswertbar: aus.length,
    exakt: { n: ex, anteil: r3(quote(ex, aus.length)), wilson: wilson(ex, aus.length), bootstrapPerson: boot ? bootstrapPersonen(aus, exaktAnteil) : null },
    exaktAlle: r3(quote(fs.filter((f) => !f.abgelehnt && istExakt(f)).length, fs.length)),
    maeZaehlung: r3(mittel(fehler.map(Math.abs))),
    biasZaehlung: r3(mittel(fehler)),
    ueberzaehlt: r3(quote(fehler.filter((x) => x > 0).length, aus.length)),
    unterzaehlt: r3(quote(fehler.filter((x) => x < 0).length, aus.length)),
    ...ev,
    f1Bootstrap: boot ? bootstrapPersonen(aus, f1Von) : null,
    trefferquoteBootstrap: boot ? bootstrapPersonen(aus, (x) => ereignisse(x).trefferquote) : null,
    doppelt: summe(aus, 'doppelt'),
    teilwdhGezaehlt: summe(aus, 'teilwdh'),
    teilwdhMarkiert: summe(aus, 'teilwdhMarkiert'),
    zeit: {
      beginn: zeitStat(zeiten.map((z) => z.beginn)),
      umkehr: zeitStat(zeiten.map((z) => z.umkehr)),
      ende: zeitStat(zeiten.map((z) => z.ende)),
      zaehlung: zeitStat(zeiten.map((z) => z.zaehlung)),
    },
  }
}

/** Kennzahlen einer Menge negativer Fälle (keine wahre Wiederholung unter der gewählten Regel). */
export function negativKennzahlen(fs, o = {}) {
  const mit = fs.filter((f) => f.erkannt > 0).length
  const zaehl = summe(fs, 'erkannt')
  const minuten = summe(fs, 'dauerS') / 60
  return {
    faelle: fs.length,
    personen: new Set(fs.map((f) => f.person)).size,
    mitZaehlung: mit,
    fehlzaehlrate: r3(quote(mit, fs.length)),
    wilson: wilson(mit, fs.length),
    bootstrapPerson: o.bootstrap !== false ? bootstrapPersonen(fs, (x) => quote(x.filter((f) => f.erkannt > 0).length, x.length)) : null,
    zaehlungen: zaehl,
    jeFall: r3(quote(zaehl, fs.length)),
    jeMinute: r3(minuten > 0 ? zaehl / minuten : null),
    abgelehnt: fs.filter((f) => f.abgelehnt).length,
  }
}

/** Verwandte Regeln: Zählungen gegen wahre Wiederholungen (Quote), getrennt berichtet. */
export function verwandtKennzahlen(fs) {
  const wahr = summe(fs, 'wahr')
  const erkannt = summe(fs, 'erkannt')
  return { faelle: fs.length, wahr, erkannt, quote: r3(quote(erkannt, wahr)), mitZaehlung: fs.filter((f) => f.erkannt > 0).length }
}

/**
 * Triviale Vergleichsgrößen für die Satzzahl: konstant 1 und der Median der
 * wahren Satzlängen der TRAININGS-Fälle (Entwicklung, gleiche Quelle) — nie aus
 * der bewerteten Menge. Auf Negativen: «immer 0» wäre perfekt, «Median» nie.
 */
export function baselines(fs, training) {
  const med = median(training.map((f) => f.wahr))
  const b = (wert) => {
    if (wert == null) return null
    const e = fs.map((f) => wert - f.wahr)
    return { vorhersage: wert, exakt: r3(quote(e.filter((x) => x === 0).length, fs.length)), maeZaehlung: r3(mittel(e.map(Math.abs))) }
  }
  return { konstant1: b(1), medianTraining: b(med) }
}

/** Nach einem Merkmal aufschlüsseln. */
export function je(fs, feld, fn) {
  const g = new Map()
  for (const f of fs) g.set(String(f[feld]), [...(g.get(String(f[feld])) ?? []), f])
  return Object.fromEntries([...g.entries()].sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true })).map(([k, x]) => [k, fn(x)]))
}

export const HERKUENFTE = ['real', 'real_veraendert', 'synthetisch']

/** Entwicklungsziele R13.20 §9 (Vergleich, keine Abnahmegrenze). */
export const ZIELE = { einzelwiederholungen: 0.97, exakteSaetze: 0.95, jePersonTrefferquote: 0.9, negativFehlzaehlrateUnter: 0.01 }

function zielVergleich(p, n, jePerson) {
  const nachweis = (ki, ziel, richtung) => (ki == null ? null : richtung === 'min' ? ki.unten >= ziel : ki.oben < ziel)
  return {
    einzelwiederholungen: p ? { ziel: ZIELE.einzelwiederholungen, praezision: p.praezision, trefferquote: p.trefferquote, erreicht: p.praezision != null && p.trefferquote != null && Math.min(p.praezision, p.trefferquote) >= ZIELE.einzelwiederholungen, trefferquoteBootstrap: p.trefferquoteBootstrap } : null,
    exakteSaetze: p ? { ziel: ZIELE.exakteSaetze, wert: p.exakt.anteil, erreicht: (p.exakt.anteil ?? 0) >= ZIELE.exakteSaetze, gesichert: nachweis(p.exakt.wilson, ZIELE.exakteSaetze, 'min') } : null,
    jePerson: jePerson ? { ziel: ZIELE.jePersonTrefferquote, unter: Object.entries(jePerson).filter(([, v]) => v.trefferquote != null && v.trefferquote < ZIELE.jePersonTrefferquote).map(([k, v]) => ({ person: k, trefferquote: v.trefferquote, saetze: v.saetze })) } : null,
    negativ: n ? { ziel: ZIELE.negativFehlzaehlrateUnter, wert: n.fehlzaehlrate, erreicht: (n.fehlzaehlrate ?? 1) < ZIELE.negativFehlzaehlrateUnter, gesichert: nachweis(n.wilson, ZIELE.negativFehlzaehlrateUnter, 'max'), hinweis: 'gesichert = obere Wilson-Grenze unter dem Ziel; bei 0 Fehlern braucht das mindestens ≈ 380 Fälle' } : null,
  }
}

/**
 * Der ganze Kennzahlenbericht über Fallergebnisse. `training`: Fallergebnisse
 * der Entwicklungsgruppe (für die Median-Vergleichsgröße), Standard: die
 * Entwicklungsfälle aus `ergebnisse`.
 */
export function bericht(ergebnisse, { training = null, bootstrap = true } = {}) {
  const o = { bootstrap }
  const pos = ergebnisse.filter((f) => f.klasse === 'positiv' && f.regelArt === 'eigen')
  const neg = ergebnisse.filter((f) => f.klasse === 'negativ')
  const ver = ergebnisse.filter((f) => f.klasse === 'verwandt')
  const train = (training ?? ergebnisse).filter((f) => f.gruppe === 'entwicklung' && f.klasse === 'positiv' && f.regelArt === 'eigen')
  const positiv = {}
  const negativ = {}
  const verwandt = {}
  for (const h of HERKUENFTE) {
    const p = pos.filter((f) => f.herkunft === h)
    if (p.length) {
      const jePerson = je(p, 'person', (x) => positivKennzahlen(x, { bootstrap: false }))
      positiv[h] = {
        gesamt: positivKennzahlen(p, o),
        je: {
          quelle: je(p, 'quelle', (x) => positivKennzahlen(x, o)),
          kategorie: je(p, 'kategorie', (x) => positivKennzahlen(x, o)),
          uebung: je(p, 'uebung', (x) => positivKennzahlen(x, o)),
          perspektive: je(p, 'perspektive', (x) => positivKennzahlen(x, o)),
          gruppe: je(p, 'gruppe', (x) => positivKennzahlen(x, o)),
          person: jePerson,
        },
        baselines: je(p, 'quelle', (x) => baselines(x.filter((f) => !f.abgelehnt), train.filter((t) => t.quelle === x[0].quelle && t.herkunft === h))),
      }
    }
    const n = neg.filter((f) => f.herkunft === h)
    if (n.length) negativ[h] = { gesamt: negativKennzahlen(n, o), je: { quelle: je(n, 'quelle', (x) => negativKennzahlen(x, o)), kategorie: je(n, 'kategorie', (x) => negativKennzahlen(x, o)), regel: je(n, 'regel', (x) => negativKennzahlen(x, o)), uebung: je(n, 'uebung', (x) => negativKennzahlen(x, o)) } }
    const v = ver.filter((f) => f.herkunft === h)
    if (v.length) verwandt[h] = { gesamt: verwandtKennzahlen(v), je: { regel: je(v, 'regel', verwandtKennzahlen), uebung: je(v, 'uebung', verwandtKennzahlen) } }
  }
  // Fehlzählungen innerhalb positiver Sätze nach Ort (Pause, Vorbereitung, Teilwdh. …)
  const orte = {}
  for (const f of pos) for (const [k, x] of Object.entries(f.fehlOrte ?? {})) orte[k] = (orte[k] ?? 0) + x
  const ziele = Object.fromEntries(HERKUENFTE.map((h) => [h, zielVergleich(positiv[h]?.gesamt, negativ[h]?.gesamt, positiv[h]?.je.person)]))
  return {
    umfang: Object.fromEntries(HERKUENFTE.map((h) => [h, { positiv: pos.filter((f) => f.herkunft === h).length, negativ: neg.filter((f) => f.herkunft === h).length, verwandt: ver.filter((f) => f.herkunft === h).length, wiederholungen: summe(pos.filter((f) => f.herkunft === h), 'wahr') }])),
    positiv,
    negativ,
    verwandt,
    fehlzaehlungenInPositivenNachOrt: orte,
    ziele,
  }
}
