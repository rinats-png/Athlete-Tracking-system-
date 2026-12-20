/**
 * R13.20-K · Auswertung der Punkte 2–4 mit Leave-One-Subject-Out (Punkt 8).
 *
 * Datengrundlage: Zyklus-Datensätze (`datensatz.mjs`). Rollen:
 *   Einstellen (in der Falte): MyDeadlift der vier Trainingspersonen,
 *     Ermüdungs-Kniebeugen Entwicklung, synthetische Abstimmungsdaten.
 *   Prüfen (nie eingestellt): MyDeadlift der ausgelassenen Person,
 *     Ermüdungs-Kniebeugen Kalibrierung, synthetische Prüfdaten, eigene Prüffälle.
 *
 * In jeder Falte wird je Verfahrensfamilie der Kandidat gewählt, der auf den
 * Trainingspersonen die meisten Videos exakt zählt, OHNE auf den
 * Trainingsnegativen mehr Fehlzählungen und auf den Ermüdungs-Kniebeugen
 * (Entwicklung) weniger richtige Wiederholungen oder exakte Sätze als die
 * App zu haben. Gleichstand: der App-nächste (erste) Kandidat.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { AUSGABE, ERGEBNIS, aufnahmeNummer, entwicklungsvideos } from './daten.mjs'
import { SEITEN_VARIANTEN, teil } from './datensatz.mjs'
import { clusterBootstrap, mcnemarExakt, runde, wilson } from './statistik.mjs'
import { FEST, ereignisse, lerneLogistisch, verfahrensName } from './verfahren.mjs'
import { satzErgebnis } from './zyklen.mjs'

export const PERSONEN = ['S01', 'S02', 'S03', 'S05', 'S06']
const WURZEL = path.resolve(new URL('../../..', import.meta.url).pathname)

// --- Kennzahlen --------------------------------------------------------------------------------------

function kennzahlen(k, units, v) {
  let exakt = 0
  let korrekt = 0
  let wahr = 0
  let fp = 0
  let erkannt = 0
  let mitZaehlung = 0
  const je = []
  for (const u of units) {
    const ev = ereignisse(k, u, v)
    const r = satzErgebnis(k, u, ev)
    exakt += r.exakt ? 1 : 0
    korrekt += r.korrekt
    wahr += r.wahr
    fp += r.fp
    erkannt += r.erkannt
    if (ev.length) mitZaehlung++
    je.push({ u, r })
  }
  return { n: units.length, exakt, korrekt, wahr, fp, erkannt, mitZaehlung, je }
}

const kurz = (s) => ({ n: s.n, exakt: s.exakt, exaktQuote: wilson(s.exakt, s.n), wdhTreffer: s.wahr ? runde(s.korrekt / s.wahr) : null, korrekt: s.korrekt, wahr: s.wahr, fp: s.fp, erkannt: s.erkannt, mitZaehlung: s.mitZaehlung })

function jePerson(s) {
  const m = {}
  for (const { u, r } of s.je) {
    m[u.person] ??= { n: 0, exakt: 0 }
    m[u.person].n++
    m[u.person].exakt += r.exakt ? 1 : 0
  }
  return Object.fromEntries(Object.entries(m).map(([p, x]) => [p, { ...x, quote: runde(x.exakt / x.n) }]))
}

/** Gepaarter Vergleich zweier Verfahren auf denselben Einheiten (McNemar, Cluster-Bootstrap über Personen). */
function gepaart(sa, sb) {
  let b = 0
  let c = 0
  const paare = sa.je.map((x, i) => ({ person: x.u.person, a: x.r.exakt ? 1 : 0, b: sb.je[i].r.exakt ? 1 : 0 }))
  for (const p of paare) {
    if (p.a && !p.b) b++
    if (!p.a && p.b) c++
  }
  const diff = clusterBootstrap(paare, (p) => p.person, (zs) => (zs.length ? zs.reduce((s, p) => s + p.b - p.a, 0) / zs.length : null))
  return { nurA: b, nurB: c, mcnemarP: mcnemarExakt(b, c).p, differenzBminusA: diff }
}

// --- Datenzugriff -------------------------------------------------------------------------------------

function daten(k, sv) {
  const d = (t) => teil(k, sv, t)
  const ermE = d('erm-entwicklung')
  const ermK = d('erm-kalibrierung')
  const synP = d('syn-pruefung')
  // Abstimmungsdaten nur für die Grenzwert-/Schutzfamilien (auf der App-Seitenwahl).
  const synA = sv === 'fest' ? d('syn-abstimmung') : []
  return {
    md: { mp: d('md-mp'), rt: d('md-rt'), rtroh: d('md-rtroh') },
    ermE: ermE.filter((u) => u.regel === 'front_squat'),
    ermK: ermK.filter((u) => u.regel === 'front_squat'),
    ermEneg: ermE.filter((u) => u.regel === 'deadlift'),
    ermKneg: ermK.filter((u) => u.regel === 'deadlift'),
    ermKback: ermK.filter((u) => u.regel === 'back_squat'),
    synPeigen: synP.filter((u) => u.art === 'eigen'),
    synPfremd: synP.filter((u) => u.art === 'fremd'),
    synAneg: synA.filter((u) => u.art === 'fremd'),
    synAkreuz: synA.filter((u) => u.art === 'eigen'),
    eigen: d('eigen'),
  }
}

const nummer = new Map(entwicklungsvideos().map((v) => [v.sha, aufnahmeNummer(v.rel)]))

/** Kalibrierwerte: je Person das Verhältnis des größten Zyklus in den ersten zwei Aufnahmen (bekannte Übung). */
function kalibrierung(md) {
  const kal = {}
  const ids = new Set()
  for (const p of PERSONEN) {
    const eig = md.filter((u) => u.person === p).sort((a, b) => (nummer.get(a.id) ?? 0) - (nummer.get(b.id) ?? 0) || a.id.localeCompare(b.id))
    const werte = []
    for (const u of eig.slice(0, 2)) {
      ids.add(u.id)
      const z = [...u.zyklen].sort((a, b) => b.rom - a.rom)[0]
      if (z?.werte.hipDominant != null) werte.push(z.werte.hipDominant)
    }
    kal[p] = werte.length ? Math.max(...werte) : null
  }
  return { kal, ids }
}

/** Hauptzyklus eines MyDeadlift-Videos (größter Umfang, Messqualität ausreichend) als Positivbeispiel. */
const hauptzyklus = (u) => [...u.zyklen].filter((z) => z.urteil === 'counted').sort((a, b) => b.rom - a.rom)[0] ?? null

// --- Verfahrensfamilien -------------------------------------------------------------------------------

const gitter = (obj) => {
  let out = [{}]
  for (const [n, werte] of Object.entries(obj)) out = out.flatMap((o) => werte.map((w) => ({ ...o, [n]: w })))
  return out
}

/** Kandidaten einer Familie für eine Falte (Trainingspersonen `train`). */
function familien(D, quelle) {
  const md = D.md[quelle]
  const kal = kalibrierung(md)
  return {
    fest: { kandidaten: () => [FEST] },
    wert: { kandidaten: () => [0.85, 0.9, 0.95, 1.0].map((wert) => ({ grenze: { art: 'wert', wert }, schutz: {} })) },
    proportion: {
      kandidaten: (train) => {
        const props = md.filter((u) => train.includes(u.person) && u.proportion != null).map((u) => u.proportion).sort((a, b) => a - b)
        const p0 = props[props.length >> 1]
        return [0, -1, -0.5, 0.5, 1, 2].map((a) => ({ grenze: { art: 'proportion', a, p0: runde(p0, 3) }, schutz: {} }))
      },
    },
    kalibrierung: {
      ausschluss: kal.ids,
      kandidaten: () => [0.85, 0.9, 0.95, 1.0, 1.1].map((kappe) => ({ grenze: { art: 'kalibrierung', kappe, kalibrierung: kal.kal }, schutz: {} })),
    },
    phase: { kandidaten: () => [{ grenze: { art: 'phase', h0: 180, b: 0.85 }, schutz: {} }, ...gitter({ h0: [60, 70, 80, 90], b: [0.95, 1.05, 1.2] }).map((g) => ({ grenze: { art: 'phase', ...g }, schutz: {} }))] },
    kombination: { kandidaten: () => gitter({ hk: [0, 0.1, 0.2, 0.3], tr: [30, 40, 50, 60] }).map((g) => ({ grenze: { art: 'kombination', ...g }, schutz: {} })) },
    logistisch: {
      kandidaten: (train) => {
        const pos = md.filter((u) => train.includes(u.person)).map(hauptzyklus).filter((z) => z && z.werte.hipDominant != null)
        const neg = [...D.synAneg, ...D.ermEneg].flatMap((u) => u.zyklen.filter((z) => z.urteil === 'counted' && z.werte.hipDominant != null))
        return [{ grenze: { art: 'logistisch', modell: lerneLogistisch(pos, neg) }, schutz: {} }]
      },
    },
    schutz_zeitlich: { kandidaten: () => gitter({ dmin: [0, 0.3, 0.5, 0.7, 0.9], tArm: [0, 0.5, 1] }).map((s) => ({ grenze: { art: 'fest' }, schutz: s })) },
    schutz_bewegung: { kandidaten: () => gitter({ sprungMax: [0, 120, 90, 60, 45], romRel: [0, 0.4, 0.6], lueckeMax: [0, 0.5] }).map((s) => ({ grenze: { art: 'fest' }, schutz: s })) },
    schutz_kombiniert: { kandidaten: () => gitter({ dmin: [0, 0.5, 0.7], tArm: [0, 0.5], sprungMax: [0, 90, 60], romRel: [0, 0.5] }).map((s) => ({ grenze: { art: 'fest' }, schutz: s })) },
  }
}

/**
 * Güte in der Falte, lexikographisch: (1) exakt gezählte MyDeadlift-Videos der Trainingspersonen,
 * (2) weniger Überzählungen dort, (3) richtige minus falsche Wiederholungen auf den
 * mehrfachen Einstelldaten (Ermüdung Entwicklung, synthetisches Kreuzheben der Abstimmung).
 */
function guete(k, D, tr, v) {
  const m = kennzahlen(k, tr, v)
  const e = kennzahlen(k, D.ermE, v)
  const s = kennzahlen(k, D.synAkreuz, v)
  return [m.exakt, -m.fp, e.korrekt - e.fp + s.korrekt - s.fp]
}
const besser = (a, b) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]
  return false
}

/** Nebenbedingungen auf den Einstelldaten (nie Prüfdaten). */
function nebenbedingung(k, D, v, ref) {
  const neg = kennzahlen(k, [...D.synAneg, ...D.ermEneg], v)
  const erm = kennzahlen(k, D.ermE, v)
  const ok = neg.erkannt <= ref.neg.erkannt && erm.korrekt >= ref.erm.korrekt && erm.exakt >= ref.erm.exakt
  return { ok, neg: neg.erkannt, ermKorrekt: erm.korrekt, ermExakt: erm.exakt }
}

function loso(k, D, quelle, fam, cache) {
  const md = D.md[quelle].filter((u) => !fam.ausschluss?.has(u.id))
  const refKey = 'ref'
  cache[refKey] ??= { neg: kennzahlen(k, [...D.synAneg, ...D.ermEneg], FEST), erm: kennzahlen(k, D.ermE, FEST) }
  const falten = []
  const testJe = []
  for (const p of PERSONEN) {
    const train = PERSONEN.filter((x) => x !== p)
    const tr = md.filter((u) => train.includes(u.person))
    let best = null
    for (const v of fam.kandidaten(train)) {
      const key = JSON.stringify(v)
      const nb = (cache[key] ??= nebenbedingung(k, D, v, cache[refKey]))
      if (!nb.ok) continue
      const s = guete(k, D, tr, v)
      if (!best || besser(s, best.s)) best = { v, s }
    }
    best ??= { v: FEST, s: guete(k, D, tr, FEST) }
    const te = md.filter((u) => u.person === p)
    const st = kennzahlen(k, te, best.v)
    testJe.push(...st.je)
    falten.push({ person: p, gewaehlt: verfahrensName(best.v), trainExakt: `${best.s[0]}/${tr.length}`, trainGuete: best.s, test: { n: st.n, exakt: st.exakt } })
  }
  const pool = { n: testJe.length, exakt: testJe.filter((x) => x.r.exakt).length, je: testJe }
  const fest = kennzahlen(k, md, FEST)
  // gleiche Reihenfolge herstellen
  const idx = new Map(fest.je.map((x, i) => [x.u.id, i]))
  pool.je.sort((a, b) => idx.get(a.u.id) - idx.get(b.u.id))
  return { quelle, n: pool.n, falten, gepoolt: wilson(pool.exakt, pool.n), fest: wilson(fest.exakt, fest.n), vergleich: gepaart(fest, pool), jePerson: jePerson(pool), jePersonFest: jePerson(fest) }
}

/** Endauswahl einer Familie auf ALLEN fünf Entwicklungspersonen (für Prüfdaten und Übernahmevorschlag). */
function endauswahl(k, D, quelle, fam, cache) {
  const md = D.md[quelle].filter((u) => !fam.ausschluss?.has(u.id))
  let best = null
  for (const v of fam.kandidaten(PERSONEN)) {
    const nb = (cache[JSON.stringify(v)] ??= nebenbedingung(k, D, v, cache.ref))
    if (!nb.ok) continue
    const s = guete(k, D, md, v)
    if (!best || besser(s, best.s)) best = { v, s }
  }
  return best?.v ?? FEST
}

/** Prüfdaten (nie eingestellt) für ein Verfahren. */
function pruefung(k, D, v) {
  const fremdJeRegel = {}
  for (const u of D.synPfremd) {
    if (!u.merkmale.unterstuetzt) continue
    const ev = ereignisse(k, u, v)
    fremdJeRegel[u.regel] ??= { faelle: 0, mitZaehlung: 0, zaehlungen: 0 }
    const f = fremdJeRegel[u.regel]
    f.faelle++
    if (ev.length) f.mitZaehlung++
    f.zaehlungen += ev.length
  }
  const eigenGruppe = {}
  for (const u of D.eigen) {
    const g = u.merkmale.fallgruppe
    const r = satzErgebnis(k, u, ereignisse(k, u, v))
    eigenGruppe[g] ??= { n: 0, exakt: 0, korrekt: 0, wahr: 0, fp: 0 }
    const e = eigenGruppe[g]
    e.n++
    e.exakt += r.exakt ? 1 : 0
    e.korrekt += r.korrekt
    e.wahr += r.wahr
    e.fp += r.fp
  }
  const synKreuz = kurz(kennzahlen(k, D.synPeigen.filter((u) => u.regel === 'deadlift'), v))
  return {
    ermKalibrierung: kurz(kennzahlen(k, D.ermK, v)),
    ermKalibrierungAlsKreuzheben: kurz(kennzahlen(k, D.ermKneg, v)),
    synPruefungEigen: kurz(kennzahlen(k, D.synPeigen, v)),
    synPruefungEigenUnterstuetzt: kurz(kennzahlen(k, D.synPeigen.filter((u) => u.merkmale.unterstuetzt), v)),
    synPruefungKreuzheben: synKreuz,
    synPruefungFremd: fremdJeRegel,
    eigeneFaelle: eigenGruppe,
  }
}

// --- Hauptlauf ------------------------------------------------------------------------------------------

export async function auswerten(k, { log = console.log, repo = false, seiten = Object.keys(SEITEN_VARIANTEN) } = {}) {
  const t0 = Date.now()
  const ergebnis = { schema: 'kydon.r13-20k.varianten.v1', erstellt: new Date().toISOString(), quellHash: k.quellHash, personen: PERSONEN, punkt2: {}, punkt3: {}, punkt4: {}, kombination: {} }

  // Punkt 2: Seitenvarianten (keine Parameter eingestellt; LOSO wählt nur die Variante).
  const Ds = {}
  for (const sv of seiten) {
    const D = (Ds[sv] = daten(k, sv))
    const rechen = (() => {
      const md = D.md.mp
      const ms = md.reduce((a, u) => a + u.ms, 0)
      const b = md.reduce((a, u) => a + u.bilder, 0)
      return { msJeBild: runde(ms / b / 2, 4), hinweis: 'Node, ein Kern; Lauf mit Hinweis-Merkmalen und App-Lauf je Bild halbiert' }
    })()
    const md = Object.fromEntries(Object.entries(D.md).map(([q, us]) => [q, { ...kurz(kennzahlen(k, us, FEST)), jePerson: jePerson(kennzahlen(k, us, FEST)), seitenwechselMittel: runde(us.reduce((a, u) => a + u.seitenwechsel, 0) / us.length, 2) }]))
    ergebnis.punkt2[sv] = { md, ermEntwicklung: kurz(kennzahlen(k, D.ermE, FEST)), pruefung: pruefung(k, D, FEST), rechen, seitenwechselEigen: runde(D.eigen.reduce((a, u) => a + u.seitenwechsel, 0) / D.eigen.length, 2) }
    log(`Punkt 2 ${sv}: MP ${md.mp.exakt}/${md.mp.n}, RT ${md.rt.exakt}/${md.rt.n}, roh ${md.rtroh.exakt}/${md.rtroh.n}`)
  }
  for (const q of ['mp', 'rt', 'rtroh']) {
    const fest = kennzahlen(k, Ds.fest.md[q], FEST)
    ergebnis.punkt2.vergleichGegenFest ??= {}
    ergebnis.punkt2.vergleichGegenFest[q] = Object.fromEntries(seiten.filter((sv) => sv !== 'fest').map((sv) => [sv, gepaart(fest, kennzahlen(k, Ds[sv].md[q], FEST))]))
    // LOSO-Auswahl der Variante
    const testJe = []
    const falten = []
    for (const p of PERSONEN) {
      const train = PERSONEN.filter((x) => x !== p)
      let best = null
      for (const sv of seiten) {
        const s = kennzahlen(k, Ds[sv].md[q].filter((u) => train.includes(u.person)), FEST).exakt
        const erm = kennzahlen(k, Ds[sv].ermE, FEST)
        const ermFest = kennzahlen(k, Ds.fest.ermE, FEST)
        if (erm.korrekt < ermFest.korrekt || erm.exakt < ermFest.exakt) continue
        if (!best || s > best.s) best = { sv, s }
      }
      const st = kennzahlen(k, Ds[best.sv].md[q].filter((u) => u.person === p), FEST)
      testJe.push(...st.je)
      falten.push({ person: p, gewaehlt: best.sv, test: `${st.exakt}/${st.n}` })
    }
    const ex = testJe.filter((x) => x.r.exakt).length
    ergebnis.punkt2.loso ??= {}
    ergebnis.punkt2.loso[q] = { falten, gepoolt: wilson(ex, testJe.length), fest: wilson(fest.exakt, fest.n) }
  }

  // Punkte 3 und 4: auf der App-Seitenwahl (fest) und für die beste Seitenvariante.
  const D = Ds.fest
  for (const q of ['mp', 'rt']) {
    const fam = familien(D, q)
    const cache = {}
    for (const [name, f] of Object.entries(fam)) {
      const ziel = name.startsWith('schutz') || name === 'fest' ? 'punkt4' : 'punkt3'
      const l = loso(k, D, q, f, cache)
      const v = endauswahl(k, D, q, f, cache)
      ergebnis[ziel][name] ??= {}
      ergebnis[ziel][name][q] = { loso: l, endauswahl: verfahrensName(v), pruefung: pruefung(k, D, v), ausgeschlosseneKalibriervideos: f.ausschluss ? f.ausschluss.size : 0 }
      log(`${name} ${q}: LOSO ${l.gepoolt.k}/${l.gepoolt.n} (App ${l.fest.k}/${l.fest.n}), Ende ${verfahrensName(v)}`)
    }
  }
  // Kniebeuge: kneeAndHip-Grenze an der Ermüdungs-Entwicklung eingestellt, Kalibrierung geprüft.
  ergebnis.punkt3.kniebeugeKneeAndHip = [0.8, 0.75, 0.7, 0.65].map((kh) => {
    const v = { grenze: { art: 'fest', knieHuefte: kh }, schutz: {} }
    return { knieHuefte: kh, entwicklung: kurz(kennzahlen(k, D.ermE, v)), kalibrierung: kurz(kennzahlen(k, D.ermK, v)), synFremdFrontSquat: pruefung(k, D, v).synPruefungFremd.front_squat, synFremdBackSquat: pruefung(k, D, v).synPruefungFremd.back_squat, synEigen: kurz(kennzahlen(k, D.synPeigen.filter((u) => u.regel === 'front_squat' || u.regel === 'back_squat'), v)) }
  })

  ergebnis.sekunden = (Date.now() - t0) / 1000
  mkdirSync(AUSGABE, { recursive: true })
  writeFileSync(path.join(AUSGABE, 'varianten.json'), JSON.stringify(ergebnis, null, 1))
  schreibeBerichte(ergebnis, { repo })
  log(`fertig in ${ergebnis.sekunden.toFixed(0)} s → ${path.join(AUSGABE, 'varianten.json')}`)
  return ergebnis
}

// --- Dashboard ----------------------------------------------------------------------------------------

export function schreibeBerichte(e, { repo = false } = {}) {
  const eintraege = []
  const add = (verfahren, uebung, werte, n) => eintraege.push({ verfahren, uebung, ...werte, n })
  for (const [sv, r] of Object.entries(e.punkt2)) {
    if (!r.md) continue
    add(`Seite: ${sv}`, 'Kreuzheben (MyDeadlift)', { exakt_mp: r.md.mp.exaktQuote.p, exakt_rtmpose: r.md.rt.exaktQuote.p, ms_bild: r.rechen.msJeBild }, r.md.mp.n)
    add(`Seite: ${sv}`, 'Goblet-Kniebeuge (Ermüdung, Kal.)', { saetze_exakt: r.pruefung.ermKalibrierung.exaktQuote.p, wdh_treffer: r.pruefung.ermKalibrierung.wdhTreffer, fehlzaehlungen: r.pruefung.ermKalibrierung.fp }, r.pruefung.ermKalibrierung.n)
    add(`Seite: ${sv}`, 'Synthetik Prüfung (eigene Regel)', { saetze_exakt: r.pruefung.synPruefungEigen.exaktQuote.p, wdh_treffer: r.pruefung.synPruefungEigen.wdhTreffer, fehlzaehlungen: r.pruefung.synPruefungEigen.fp }, r.pruefung.synPruefungEigen.n)
  }
  for (const teil of ['punkt3', 'punkt4']) {
    for (const [name, je] of Object.entries(e[teil])) {
      if (!je.mp) continue
      for (const q of ['mp', 'rt']) {
        const r = je[q]
        add(`${name} (${q === 'mp' ? 'MediaPipe' : 'RTMPose'})`, 'Kreuzheben (MyDeadlift, LOSO)', { exakt_loso: r.loso.gepoolt.p, exakt_app: r.loso.fest.p, ki_lo: r.loso.gepoolt.lo, ki_hi: r.loso.gepoolt.hi, mcnemar_p: r.loso.vergleich.mcnemarP }, r.loso.n)
        add(`${name} (${q === 'mp' ? 'MediaPipe' : 'RTMPose'})`, 'Negative: Kniebeuge als Kreuzheben', { faelle_mit_zaehlung: r.pruefung.ermKalibrierungAlsKreuzheben.mitZaehlung, fremde_synth_dl: r.pruefung.synPruefungFremd.deadlift?.mitZaehlung ?? null }, r.pruefung.ermKalibrierungAlsKreuzheben.n)
      }
    }
  }
  const metriken = ['exakt_mp', 'exakt_rtmpose', 'exakt_loso', 'exakt_app', 'ki_lo', 'ki_hi', 'mcnemar_p', 'saetze_exakt', 'wdh_treffer', 'fehlzaehlungen', 'faelle_mit_zaehlung', 'fremde_synth_dl', 'ms_bild']
  const berichte = {
    'r13-20k-verfahren': { art: 'verfahrensvergleich', titel: 'R13.20-K Verfahren (Seite, Grenzwerte, Schutz)', quelle: 'real+synthetisch', metriken, eintraege },
  }
  // Alt-neu: App (R12-Stand) gegen die beste LOSO-Familie je Quelle.
  const altNeu = []
  for (const q of ['mp', 'rt']) {
    let best = null
    for (const teil of ['punkt3', 'punkt4'])
      for (const [name, je] of Object.entries(e[teil])) {
        if (!je[q]) continue
        if (!best || je[q].loso.gepoolt.p > best.p) best = { name, p: je[q].loso.gepoolt.p, r: je[q] }
      }
    if (best) altNeu.push({ uebung: `Kreuzheben ${q === 'mp' ? 'MediaPipe' : 'RTMPose'} (beste: ${best.name})`, metrik: 'exakt (LOSO)', alt: best.r.loso.fest.p, neu: best.p, n: best.r.loso.n })
  }
  berichte['r13-20k-alt-neu'] = { art: 'alt-neu', titel: 'R13.20-K: App gegen beste Variante (LOSO)', eintraege: altNeu }
  const ziel = path.join(ERGEBNIS, 'berichte')
  mkdirSync(ziel, { recursive: true })
  for (const [n, b] of Object.entries(berichte)) {
    writeFileSync(path.join(ziel, `${n}.json`), JSON.stringify(b, null, 1))
    if (repo) writeFileSync(path.join(WURZEL, 'docs/r13', `${n}.json`), JSON.stringify(b, null, 1) + '\n')
  }
}
