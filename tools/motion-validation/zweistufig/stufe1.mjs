/**
 * Stufe 1 der zweistufigen Erkennung (R13.22-N):
 *   «Ist die beobachtete Bewegung mit der gewählten Übung vereinbar?»
 * Stufe 2 ist der unveränderte Zähler («Liegt eine vollständige Wiederholung vor?»).
 *
 * Stufe 1 entscheidet je gezähltem Zyklus aus den Bewegungsmerkmalen
 * (`merkmale.ts`) und der gewählten Regel. Sie kann nur Zählungen entfernen,
 * nie hinzufügen (Verlust an richtigen Wiederholungen wird gemessen).
 * Eingabe: Merkmale und Regelkennung. Nie: Dateinamen, Referenzlabels, Person.
 *
 * Varianten (alle werden nur an Trainingsfalten angepasst, `loso.mjs`):
 *   direkt       keine Stufe 1 (heutiger Zähler)
 *   regel        je Regelfamilie wenige vorab festgelegte Merkmale mit Richtung
 *                (positiv: «muss vorhanden sein», negativ: «darf nicht auftreten»);
 *                Schranke = Rand der Trainings-Positiven plus Spielraum δ
 *   fuss         EIN vorab festgelegtes negatives Merkmal: «ein Fuß hebt ab» (Abheben des
 *                höheren Knöchels, anhaltend, größer als 0,5 Rumpflängen). Feste Grenze,
 *                keine Anpassung; die Grenze wurde nach Sichtung der Entwicklungsdaten
 *                gesetzt (keine unabhängige Schätzung, §4 der Doku)
 *   huelle       wie `regel`, aber alle Merkmale beidseitig (Einhüllende der
 *                Positiven der Familie) — ohne Negative zu benutzen
 *   logistisch   Abweichung vom Typischen der Familie (Atypie) je Merkmal,
 *                logistische Regression gegen Negative, Merkmalsauswahl und
 *                Schwelle nur auf der Trainingsfalte
 */
export const STUFE1_VERSION = 'stufe1-v3'

/** Regelfamilien; Regeln ohne Familie werden nicht geprüft (durchgelassen). */
export const FAMILIE = {
  back_squat: 'beugen',
  front_squat: 'beugen',
  deadlift: 'huefte',
  hip_hinge: 'huefte',
  kettlebell_swing: 'huefte',
  lunge: 'ausfall',
}

/** Alle Merkmale (Reihenfolge fest). */
export const MERKMALE = ['kniedifferenz', 'kniePaar', 'knieUmfang', 'huefteUmfang', 'rumpfUmfang', 'abhebenMax', 'abhebenP80', 'knoechelWechsel', 'huefteSenkt', 'hueftWeg', 'knoechelBreite']

/**
 * Beidseitige Merkmale (Vergleich beider Beine) gelten nur, wenn auch die schlechter erkannte
 * Körperseite zuverlässig gemessen ist (`sichtFern` ≥ Grenze). Seitlich aufgenommen liegt die
 * abgewandte Seite bei Posenmodellen oft darunter: dann ist das Merkmal «nicht zuverlässig
 * auswertbar» und entscheidet nicht (statt eine verrauschte Gegenseite als Beweis zu nehmen).
 */
export const BEIDSEITIG = new Set(['kniedifferenz', 'kniePaar'])
export const SICHT_BEIDSEITIG = 0.7

/**
 * Vorab festgelegte Merkmale je Familie (vor der Auswertung der Daten gewählt, aus der
 * Bewegungsbeschreibung): 'max' = darf nicht größer sein (negatives Merkmal),
 * 'min' = muss mindestens so groß sein (positives Merkmal).
 */
export const REGEL_MERKMALE = {
  // Kniebeuge: Füße bleiben am Boden, beide Beine beugen gemeinsam, die Hüfte sinkt
  beugen: [['abhebenP80', 'max'], ['knoechelWechsel', 'max'], ['kniedifferenz', 'max'], ['kniePaar', 'min'], ['huefteSenkt', 'min']],
  // Hüftbeuge/Schwung: Füße am Boden, beide Beine gleich, der Rumpf neigt sich, die Hüfte sinkt wenig
  huefte: [['abhebenP80', 'max'], ['knoechelWechsel', 'max'], ['kniedifferenz', 'max'], ['rumpfUmfang', 'min'], ['huefteSenkt', 'max']],
  // Ausfallschritt: Füße bleiben am Boden, die Hüfte sinkt
  ausfall: [['abhebenP80', 'max'], ['huefteSenkt', 'min']],
}

/**
 * Schärfestufen der Schranken, von streng nach großzügig: Quantil der Trainings-Positiven plus
 * Spielraum d (in Einheiten p99 − p1). Gewählt wird die strengste Stufe, die in einer inneren
 * Leave-one-person-out-Prüfung die Positiven hält (je Merkmal insgesamt ≥ 99 %, je Datenquelle ≥ 95 %).
 */
export const STUFEN = [
  { q: 0.95, d: 0 },
  { q: 0.97, d: 0 },
  { q: 0.99, d: 0 },
  { q: 1, d: 0 },
  { q: 1, d: 0.1 },
  { q: 1, d: 0.25 },
  { q: 1, d: 0.5 },
  { q: 1, d: 1 },
  { q: 1, d: 2 },
]
const BEHALTEN = 0.99
const BEHALTEN_QUELLE = 0.95

const perz = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1) + 0.5)))]
}
const median = (xs) => perz(xs, 0.5)

/** Statistik der Trainings-Positiven je Familie und Merkmal. */
const zuverlaessig = (m, k, sichtMin) => m?.[k] != null && (!BEIDSEITIG.has(k) || (m.sichtFern != null && m.sichtFern >= sichtMin))

function statistik(pos, merkmale, sichtMin = SICHT_BEIDSEITIG) {
  const out = {}
  for (const fam of new Set(pos.map((r) => r.familie))) {
    out[fam] = {}
    for (const k of merkmale) {
      const v = pos.filter((r) => r.familie === fam && zuverlaessig(r.m, k, sichtMin)).map((r) => r.m[k])
      if (v.length >= 8) {
        const med = median(v)
        out[fam][k] = { n: v.length, werte: [...v].sort((a, b) => a - b), p1: perz(v, 0.01), p99: perz(v, 0.99), med, mad: median(v.map((x) => Math.abs(x - med))) * 1.4826 }
      }
    }
  }
  return out
}

const quantil = (sortiert, q) => sortiert[Math.min(sortiert.length - 1, Math.max(0, Math.ceil(q * sortiert.length) - 1))]

/** `stufe`: eine Stufe für alle oder `(familie, merkmal) → Stufe`. */
function schranken(stat, liste, stufe) {
  const out = {}
  for (const [fam, merk] of Object.entries(liste)) {
    out[fam] = []
    for (const [k, dir] of merk) {
      const s = stat[fam]?.[k]
      if (!s) continue
      const st = typeof stufe === 'function' ? stufe(fam, k) : stufe
      const r = Math.max(s.p99 - s.p1, 1e-6)
      if (dir !== 'min') out[fam].push({ merkmal: k, art: 'max', grenze: quantil(s.werte, st.q) + st.d * r, stufe: st })
      if (dir !== 'max') out[fam].push({ merkmal: k, art: 'min', grenze: quantil(s.werte, st.q === 1 ? 0 : 1 - st.q) - st.d * r, stufe: st })
    }
  }
  return out
}

function pruefeSchranken(sch, familie, m, sichtMin = SICHT_BEIDSEITIG) {
  if (!m) return { ok: true, grund: null }
  for (const b of sch[familie] ?? []) {
    if (!zuverlaessig(m, b.merkmal, sichtMin)) continue
    const v = m[b.merkmal]
    const verletzt = b.art === 'max' ? v > b.grenze : v < b.grenze
    // «und»: zweites Merkmal muss ebenfalls gemessen sein und verletzt werden (fehlt es, wird nichts entfernt)
    const zweites = !b.und || (m[b.und.merkmal] != null && (b.und.art === 'max' ? m[b.und.merkmal] > b.und.grenze : m[b.und.merkmal] < b.und.grenze))
    if (verletzt && zweites) return { ok: false, grund: `${b.merkmal}${b.art === 'max' ? '>' : '<'}${Math.round(b.grenze * 100) / 100}`, merkmal: b.merkmal }
  }
  return { ok: true, grund: null }
}

/**
 * Je Familie und Merkmal die strengste Stufe, bei der dieses Merkmal allein in einer inneren
 * Leave-one-person-out-Prüfung ≥ 99 % der Positiven hält und in jeder Datenquelle mit
 * mindestens 30 Zählungen ≥ 95 % (damit die verrauschten echten Posenerkennungen die Schranke
 * mitbestimmen und nicht nur die sauberen Marker).
 */
function waehleStufen(pos, liste, merkmale, sichtMin) {
  const personen = [...new Set(pos.map((r) => r.falte))]
  const letzte = STUFEN[STUFEN.length - 1]
  const out = {}
  const innen = personen.map((p) => ({ stat: statistik(pos.filter((r) => r.falte !== p), merkmale, sichtMin), te: pos.filter((r) => r.falte === p) }))
  for (const [fam, merk] of Object.entries(liste)) {
    out[fam] = {}
    for (const [k, dir] of merk) {
      out[fam][k] = letzte
      if (personen.length < 3) continue
      for (const st of STUFEN) {
        let ok = 0
        let n = 0
        const q = {}
        for (const { stat, te } of innen) {
          const sch = schranken(stat, { [fam]: [[k, dir]] }, st)
          for (const r of te) {
            if (r.familie !== fam || !zuverlaessig(r.m, k, sichtMin)) continue
            const g = (q[r.quelle] ??= { ok: 0, n: 0 })
            n++
            g.n++
            if (pruefeSchranken(sch, fam, r.m, sichtMin).ok) {
              ok++
              g.ok++
            }
          }
        }
        if (n && ok / n >= BEHALTEN && Object.values(q).every((g) => g.n < 30 || g.ok / g.n >= BEHALTEN_QUELLE)) {
          out[fam][k] = st
          break
        }
      }
    }
  }
  return out
}

const alleBeidseitig = (merkmale) => Object.fromEntries(Object.keys(REGEL_MERKMALE).map((f) => [f, merkmale.map((k) => [k, 'beide'])]))

// --- logistische Variante ----------------------------------------------------------------------

function auc(pos, neg) {
  if (!pos.length || !neg.length) return 0.5
  let s = 0
  for (const p of pos) for (const n of neg) s += p > n ? 1 : p === n ? 0.5 : 0
  return s / (pos.length * neg.length)
}

function atypie(stat, familie, m, sichtMin = SICHT_BEIDSEITIG) {
  const out = {}
  for (const k of MERKMALE) {
    const s = stat[familie]?.[k]
    const v = zuverlaessig(m, k, sichtMin) ? m[k] : null
    out[k] = s && v != null ? Math.min(8, Math.abs(v - s.med) / Math.max(s.mad, 0.05 * Math.abs(s.med), 1e-3)) : 0
  }
  return out
}

function logistik(X, y, { lambda = 1, iter = 300, lr = 0.5 } = {}) {
  const d = X[0].length
  const w = new Array(d).fill(0)
  let b = 0
  const wpos = y.length / (2 * Math.max(1, y.filter((v) => v === 1).length))
  const wneg = y.length / (2 * Math.max(1, y.filter((v) => v === 0).length))
  for (let it = 0; it < iter; it++) {
    const gw = new Array(d).fill(0)
    let gb = 0
    for (let i = 0; i < X.length; i++) {
      const z = b + X[i].reduce((s, v, j) => s + v * w[j], 0)
      const p = 1 / (1 + Math.exp(-z))
      const e = (p - y[i]) * (y[i] === 1 ? wpos : wneg)
      for (let j = 0; j < d; j++) gw[j] += e * X[i][j]
      gb += e
    }
    for (let j = 0; j < d; j++) w[j] -= (lr * (gw[j] + lambda * w[j])) / X.length
    b -= (lr * gb) / X.length
  }
  return { w, b }
}
const sig = (z) => 1 / (1 + Math.exp(-z))

// --- Schnittstelle ------------------------------------------------------------------------------

/**
 * @param art 'direkt' | 'regel' | 'huelle' | 'logistisch'
 * @param pos Trainings-Positive: [{ familie, person, m }]
 * @param neg Trainings-Negative (nur 'logistisch'): [{ familie, person, m }]
 */
/** Festgelegte Grenze der Variante «fuss»: Abheben des höheren Knöchels (80. Perzentil über die Bilder) in Rumpflängen. */
export const FUSS_GRENZE = 0.5
/** Variante «fuss2»: zusätzlich muss die Fußhöhen-Differenz links–rechts wechseln (abhebenP80 > 0,5 UND knoechelWechsel > 0,6). */
export const FUSS2_WECHSEL = 0.6

export function trainiere(art, pos, neg = [], opt = {}) {
  if (art === 'direkt') return { art }
  if (art === 'fuss2') return { art: 'regel', sichtMin: SICHT_BEIDSEITIG, schranken: Object.fromEntries(Object.keys(REGEL_MERKMALE).map((f) => [f, [{ merkmal: 'abhebenP80', art: 'max', grenze: FUSS_GRENZE, und: { merkmal: 'knoechelWechsel', art: 'max', grenze: FUSS2_WECHSEL } }]])) }
  if (art === 'fuss') return { art: 'regel', sichtMin: SICHT_BEIDSEITIG, schranken: Object.fromEntries(Object.keys(REGEL_MERKMALE).map((f) => [f, [{ merkmal: 'abhebenP80', art: 'max', grenze: FUSS_GRENZE }]])) }
  const posF = pos.filter((r) => r.familie && r.m)
  if (art === 'regel' || art === 'regel-sauber' || art === 'huelle') {
    const liste = art !== 'huelle' ? REGEL_MERKMALE : alleBeidseitig(MERKMALE)
    const merk = art !== 'huelle' ? [...new Set(Object.values(REGEL_MERKMALE).flat().map((x) => x[0]))] : MERKMALE
    const sichtMin = opt.sichtMin ?? (art === 'regel-sauber' ? 0.5 : SICHT_BEIDSEITIG)
    const stufen = opt.stufe ? () => opt.stufe : (() => { const w = waehleStufen(posF, liste, merk, sichtMin); return (f, k) => w[f][k] })()
    const sch = schranken(statistik(posF, merk, sichtMin), liste, stufen)
    return { art: 'regel', sichtMin, schranken: sch }
  }
  if (art === 'logistisch') {
    const sichtMin = opt.sichtMin ?? SICHT_BEIDSEITIG
    const stat = statistik(posF, MERKMALE, sichtMin)
    const negF = neg.filter((r) => r.familie && r.m)
    const A = (r) => atypie(stat, r.familie, r.m, sichtMin)
    const ap = posF.map(A)
    const an = negF.map(A)
    // Auswahl der k Merkmale mit größter Trennung (AUC der Atypie) nur auf der Trainingsfalte
    const k = opt.k ?? 4
    const rang = MERKMALE.map((f) => ({ f, a: auc(an.map((x) => x[f]), ap.map((x) => x[f])) })).sort((a, b) => b.a - a.a)
    const gewaehlt = rang.slice(0, k).filter((r) => r.a > 0.6).map((r) => r.f)
    if (!gewaehlt.length || negF.length < 5) return { art, leer: true, grund: 'zu wenige Negative im Training', stat, sichtMin }
    const X = [...ap, ...an].map((x) => gewaehlt.map((f) => x[f]))
    const y = [...ap.map(() => 1), ...an.map(() => 0)]
    const { w, b } = logistik(X, y)
    // Schwelle: 99 % der Trainings-Positiven bleiben (Wahrscheinlichkeit «vereinbar» ≥ Schwelle)
    const sp = ap.map((x) => sig(b + gewaehlt.reduce((s, f, j) => s + w[j] * x[f], 0))).sort((a, c) => a - c)
    const schwelle = sp[Math.floor((1 - BEHALTEN) * sp.length)]
    return { art, stat, sichtMin, gewaehlt, w, b, schwelle: Math.min(schwelle, 0.5), auswahl: rang.map((r) => [r.f, Math.round(r.a * 100) / 100]) }
  }
  throw new Error(`Variante ${art} unbekannt`)
}

/** Urteil für einen Zyklus: { ok, grund } — `ok === false` heißt: Bewegung passt nicht zur gewählten Übung. */
export function entscheide(modell, regel, m) {
  const familie = FAMILIE[regel]
  if (modell.art === 'direkt' || !familie || !m) return { ok: true, grund: null, geprueft: false }
  if (modell.art === 'regel' || modell.art === 'huelle') return { ...pruefeSchranken(modell.schranken, familie, m, modell.sichtMin), geprueft: true }
  if (modell.art === 'logistisch') {
    if (modell.leer) return { ok: true, grund: null, geprueft: false }
    const a = atypie(modell.stat, familie, m, modell.sichtMin)
    const z = modell.b + modell.gewaehlt.reduce((s, f, j) => s + modell.w[j] * a[f], 0)
    const p = sig(z)
    if (p >= modell.schwelle) return { ok: true, grund: null, geprueft: true, p }
    const top = modell.gewaehlt.map((f, j) => [f, modell.w[j] * a[f]]).sort((x, y) => x[1] - y[1])[0]
    return { ok: false, grund: `atypisch:${top[0]}`, merkmal: top[0], geprueft: true, p }
  }
  throw new Error('Modell unbekannt')
}
