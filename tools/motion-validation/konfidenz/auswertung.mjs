#!/usr/bin/env node
/**
 * R13.21-C: Auswertung der Konfidenz-Ablation (Rohwerte aus `ablation.mjs`).
 *
 *   node tools/motion-validation/konfidenz/auswertung.mjs [--punkte]
 *
 * Schreibt $KYDON_DATEN/_ergebnisse/r13-21c/zusammenfassung.json und die
 * Dashboard-Berichte `_ergebnisse/berichte/r13-21c-*.json` (Formate: Kopf von
 * `dashboard/app.js`). `--punkte` rechnet zusätzlich den Punktabstand
 * RTMPose ↔ MediaPipe je Konfidenzband (liest die gespeicherten Punkte).
 * Mehrfach-Gegenprobe: liest `_ergebnisse/r13-20v/r13-21c-…/bericht.json`, falls vorhanden.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AUS, DATEN, ladeVideos, NEGATIV, REGEL, VERWANDT } from './ablation.mjs'
import { gepaart, losoSchwelle, wilson } from './statistik.mjs'
import { SCHWELLEN } from './varianten.mjs'

const arg = new Set(process.argv.slice(2))

/** Grund, warum ein Video nicht genau einmal zählt (erster nicht gezählter Zyklus, sonst «kein Zyklus»). */
export function grund(x) {
  if (x.anzahl === 1) return 'gezählt'
  if (x.anzahl >= 2) return 'mehrfach'
  if (!x.verworfen.length) return 'keinZyklus'
  const v = x.verworfen[0]
  return `${v.urteil === 'unassessable' ? 'nb' : 'pn'}:${v.grund}`
}

/** Welche Merkmale beim «verdeckt» fehlten (Wert null). */
const fehlend = (x) => (x.verworfen[0] ? Object.entries(x.verworfen[0].werte ?? {}).filter(([, w]) => w == null).map(([k]) => k) : [])

export function kennzahlen(je, videos) {
  const n = videos.length
  const k = { n, genau1: 0, null: 0, mehr: 0, gruende: {}, jePerson: {}, jeKategorie: {}, zyklusSichtbarkeit: null }
  const vis = []
  for (const v of videos) {
    const x = je[v.id]
    if (x.anzahl === 1) k.genau1++
    else if (x.anzahl === 0) k.null++
    else k.mehr++
    const g = grund(x)
    if (g !== 'gezählt') k.gruende[g] = (k.gruende[g] ?? 0) + 1
    for (const [m, key] of [[k.jePerson, v.person], [k.jeKategorie, v.kategorie]]) {
      m[key] ??= { n: 0, genau1: 0 }
      m[key].n++
      if (x.anzahl === 1) m[key].genau1++
    }
    for (const c of [...x.wdh, ...x.verworfen]) if (c.vis != null) vis.push(c.vis)
  }
  k.quote = k.genau1 / n
  k.wilson95 = wilson(k.genau1, n)
  k.zyklusSichtbarkeit = vis.length ? Math.round((vis.reduce((s, y) => s + y, 0) / vis.length) * 1000) / 1000 : null
  return k
}

/** Übergänge Video für Video zwischen zwei Varianten (nur Wechsel genau-1 ↔ nicht). */
export function uebergaenge(jeA, jeB, videos) {
  const out = { gewonnen: [], verloren: [], beideFalschAndererGrund: [] }
  for (const v of videos) {
    const a = jeA[v.id]
    const b = jeB[v.id]
    const ga = grund(a)
    const gb = grund(b)
    const e = { video: v.id, person: v.person, vorher: ga, nachher: gb, fehlendVorher: fehlend(a), fehlendNachher: fehlend(b) }
    // Derselbe Zyklus? (gleicher Beginn/Ende ±0,1 s) — zeigt, ob die neue Zählung der vorher verworfene Zyklus ist.
    const zA = a.wdh[0] ?? a.verworfen[0]
    const zB = b.wdh[0] ?? b.verworfen[0]
    e.gleicherZyklus = zA && zB ? Math.abs(zA.s - zB.s) <= 0.1 && Math.abs(zA.e - zB.e) <= 0.1 : null
    if (ga !== 'gezählt' && gb === 'gezählt') out.gewonnen.push(e)
    else if (ga === 'gezählt' && gb !== 'gezählt') out.verloren.push(e)
    else if (ga !== gb) out.beideFalschAndererGrund.push(e)
  }
  const zaehle = (xs, key) => xs.reduce((m, x) => ({ ...m, [x[key]]: (m[x[key]] ?? 0) + 1 }), {})
  out.kurz = { gewonnen: out.gewonnen.length, verloren: out.verloren.length, gewonnenAus: zaehle(out.gewonnen, 'vorher'), verlorenNach: zaehle(out.verloren, 'nachher'), gewonnenGleicherZyklus: out.gewonnen.filter((e) => e.gleicherZyklus).length }
  return out
}

const paare = (jeA, jeB, videos) => videos.map((v) => ({ person: v.person, a: jeA[v.id].anzahl === 1, b: jeB[v.id].anzahl === 1 }))

/** Shapley-Zerlegung im 2 × 2 (P × V): Werte in Videos genau 1. */
export function zerlegung({ mpV0, mpV1, rtV0, rtV1 }) {
  const gesamt = rtV1 - mpV0
  const pAnteil = (rtV0 - mpV0 + (rtV1 - mpV1)) / 2
  const vAnteil = (mpV1 - mpV0 + (rtV1 - rtV0)) / 2
  return { gesamt, positionen: pAnteil, sichtbarkeit: vAnteil, wechselwirkung: rtV1 - rtV0 - mpV1 + mpV0, reihenfolgen: { erstPositionen: { positionen: rtV0 - mpV0, sichtbarkeit: rtV1 - rtV0 }, erstSichtbarkeit: { sichtbarkeit: mpV1 - mpV0, positionen: rtV1 - mpV1 } } }
}

/** Punktabstand RTMPose ↔ MediaPipe je Konfidenzband (Pflichtgelenke der Regel), in Rumpflängen. */
function punktabstand() {
  const GELENKE = { schulter: [11, 12], huefte: [23, 24], knie: [25, 26], knoechel: [27, 28], handgelenk: [15, 16] }
  const baender = [[0, 0.3], [0.3, 0.5], [0.5, 0.7], [0.7, 0.85], [0.85, 2]]
  const videos = ladeVideos()
  const abst = {}
  for (const v of videos) {
    for (let i = 0; i < v.rt.length; i++) {
      const r = v.rt[i]
      const m = v.mp[i]
      if (r.ausgelassen || !r.raw || !m.raw) continue
      const asp = m.aspect
      const mid = (a, b) => ({ x: (m.raw[a][0] + m.raw[b][0]) / 2, y: (m.raw[a][1] + m.raw[b][1]) / 2 })
      const s = mid(11, 12)
      const h = mid(23, 24)
      const T = Math.hypot((s.x - h.x) * asp, s.y - h.y)
      if (!(T > 0.02)) continue
      for (const [g, idx] of Object.entries(GELENKE)) {
        for (const j of idx) {
          if (m.raw[j][3] < 0.9) continue // nur Bilder, in denen MediaPipe den Punkt sicher sieht
          const c = r.raw[j][3]
          const bi = baender.findIndex(([lo, hi]) => c >= lo && c < hi)
          const d = Math.hypot((r.raw[j][0] - m.raw[j][0]) * asp, r.raw[j][1] - m.raw[j][1]) / T
          ;((abst[g] ??= baender.map(() => []))[bi]).push(d)
        }
      }
    }
  }
  const med = (a) => {
    const s = [...a].sort((x, y) => x - y)
    return s.length ? s[Math.floor(s.length / 2)] : null
  }
  const p90 = (a) => {
    const s = [...a].sort((x, y) => x - y)
    return s.length ? s[Math.floor(0.9 * s.length)] : null
  }
  return {
    hinweis: 'Abstand RTMPose-Punkt ↔ MediaPipe-Punkt (nur Bilder mit MediaPipe-Sichtbarkeit ≥ 0,9) in Rumpflängen, je Band der RTMPose-Konfidenz. Unterschied zweier Modelle, keine Wahrheit.',
    baender: baender.map(([lo, hi]) => `${lo}–${hi >= 2 ? '∞' : hi}`),
    gelenke: Object.fromEntries(Object.entries(abst).map(([g, bs]) => [g, bs.map((b) => ({ n: b.length, median: med(b), p90: p90(b) }))])),
  }
}

function mehrfach() {
  const ordner = path.join(DATEN, '_ergebnisse/r13-20v')
  if (!existsSync(ordner)) return null
  const out = {}
  for (const n of readdirSync(ordner).filter((x) => x.startsWith('r13-21c-')).sort()) {
    const f = path.join(ordner, n, 'bericht.json')
    if (!existsSync(f)) continue
    const b = JSON.parse(readFileSync(f, 'utf8'))
    const je = {}
    for (const h of Object.keys(b.positiv ?? {})) {
      const p = b.positiv[h]?.gesamt
      const q = b.negativ?.[h]?.gesamt
      je[h] = { exakt: p?.exakt?.anteil ?? null, exaktAlle: p?.exaktAlle?.anteil ?? p?.exaktAlle ?? null, f1: p?.f1 ?? null, praezision: p?.praezision ?? null, trefferquote: p?.trefferquote ?? null, abgelehnt: p?.abgelehnt?.anteil ?? null, saetze: p?.saetze ?? null, fehlzaehlrate: q?.fehlzaehlrate ?? null, negativFaelle: q?.faelle ?? null }
    }
    const kat = (h) => Object.fromEntries(Object.entries(b.positiv?.[h]?.je?.kategorie ?? {}).map(([k, x]) => [k, { saetze: x.saetze, exakt: x.exakt?.anteil ?? null, f1: x.f1 ?? null, praezision: x.praezision ?? null, abgelehnt: x.abgelehnt?.anteil ?? null }]))
    const negKat = (h) => Object.fromEntries(Object.entries(b.negativ?.[h]?.je?.kategorie ?? {}).map(([k, x]) => [k, { faelle: x.faelle, mitZaehlung: x.mitZaehlung, fehlzaehlrate: x.fehlzaehlrate }]))
    out[n] = { variante: b.variante?.name, faelle: b.pruefsatz?.faelle, hashAbweichungen: b.pruefsatz?.hashAbweichungen, gruppen: b.pruefsatz?.gruppen, je, synthetischKategorie: kat('synthetisch'), negativKategorie: { real: negKat('real'), real_veraendert: negKat('real_veraendert'), synthetisch: negKat('synthetisch') } }
  }
  // Gepaart je Fall gegen den unveränderten Zähler (`r13-21c-roh`): positiv exakt (wie `kennzahlen.istExakt`,
  // abgelehnt = nicht exakt), negativ «mindestens eine Zählung».
  const basis = path.join(ordner, 'r13-21c-roh', 'faelle.json')
  if (existsSync(basis)) {
    const roh = new Map(JSON.parse(readFileSync(basis, 'utf8')).map((f) => [f.id, f]))
    const exakt = (f) => !f.abgelehnt && f.erkannt === f.wahr && f.korrekt === f.wahr
    for (const n of Object.keys(out)) {
      if (n === 'r13-21c-roh') continue
      const fs = JSON.parse(readFileSync(path.join(ordner, n, 'faelle.json'), 'utf8'))
      const gep = {}
      for (const h of ['real', 'real_veraendert', 'synthetisch']) {
        const pos = fs.filter((f) => f.herkunft === h && f.klasse === 'positiv' && roh.has(f.id))
        const neg = fs.filter((f) => f.herkunft === h && f.klasse === 'negativ' && roh.has(f.id))
        const sp = gepaart(pos.map((f) => ({ person: `${f.quelle}:${f.person}`, a: exakt(roh.get(f.id)), b: exakt(f) })), { ziehungen: 2000 })
        // Negativ: «richtig» = nichts gezählt.
        const sn = gepaart(neg.map((f) => ({ person: `${f.quelle}:${f.person}`, a: roh.get(f.id).erkannt === 0, b: f.erkannt === 0 })), { ziehungen: 2000 })
        const neuFalsch = neg.filter((f) => f.erkannt > 0 && roh.get(f.id).erkannt === 0).map((f) => f.kategorie)
        gep[h] = {
          positiv: { n: sp.n, exaktVorher: sp.A, exaktNachher: sp.B, nurVorher: sp.nurA, nurNachher: sp.nurB, mcnemarP: sp.mcnemarP, newcombe95: sp.newcombe95 },
          negativ: { n: sn.n, ohneZaehlungVorher: sn.A, ohneZaehlungNachher: sn.B, neuGezaehlt: sn.nurA, nichtMehrGezaehlt: sn.nurB, mcnemarP: sn.mcnemarP, neuGezaehltKategorie: neuFalsch.reduce((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {}) },
        }
      }
      out[n].gegenRoh = gep
    }
  }
  return out
}

function main() {
  const d = JSON.parse(readFileSync(path.join(AUS, 'laeufe.json'), 'utf8'))
  const videos = d.videos
  const L = (name, regel = REGEL) => d.laeufe[name]?.regeln[regel]
  const varianten = Object.keys(d.laeufe)
  const tab = Object.fromEntries(varianten.map((n) => [n, { P: d.laeufe[n].P, V: d.laeufe[n].V, ...kennzahlen(L(n), videos) }]))
  const g = (n) => tab[n].genau1

  // Paare und Übergänge (Design §1.4)
  const PAARE = [
    ['rt-roh', 'rt-schwelle-0.30', 'Kernfrage 106 → 120'],
    ['rt-roh', 'rt-schwelle-0.50', 'nur das Mittel springt (gleiche erkannte Punkte)'],
    ['rt-schwelle-0.50', 'rt-schwelle-0.30', 'mehr erkannte Punkte (binär)'],
    ['rt-roh', 'rt-skaliert-0.30', 'mehr erkannte Punkte (abgestuft)'],
    ['rt-skaliert-0.30', 'rt-schwelle-0.30', 'nur das Mittel springt (gleiche erkannte Punkte)'],
    ['rt-schwelle-0.30', 'rt-eins', 'Konfidenz ganz ignoriert'],
    ['rt-schwelle-0.30', 'rt-rang-0.30', 'nur die Seitenwahl (Reihenfolge der Konfidenz erhalten)'],
    ['rt-roh', 'rt-rang-0.30', 'mehr erkannte Punkte, Seitenwahl wie roh, Mittel ≥ 0,9'],
    ['rt-roh', 'rt-quantil', 'Umskalierung auf MediaPipe-Verteilung'],
    ['mp', 'rt-mpvis', 'Positionen (Sichtbarkeit MediaPipe)'],
    ['mp-eins', 'rt-eins', 'Positionen (Sichtbarkeit 1)'],
    ['mp', 'mp-eins', 'Sichtbarkeit (Positionen MediaPipe)'],
    ['rt-mpvis', 'rt-eins', 'Sichtbarkeit (Positionen RTMPose)'],
    ['mp', 'mp-teilmenge', 'nur die 21 belegten Plätze'],
    ['mp', 'rt-roh', 'Modellwechsel roh'],
    ['mp', 'rt-schwelle-0.30', 'Modellwechsel mit Schwelle'],
    ['mp', 'mp-schwelle-0.30', 'Schwelle 0,3 auf MediaPipe'],
  ].filter(([a, b]) => tab[a] && tab[b])
  const vergleiche = PAARE.map(([a, b, was]) => ({ a, b, was, statistik: gepaart(paare(L(a), L(b), videos)), uebergaenge: uebergaenge(L(a), L(b), videos) }))

  const z = {
    eigeneSichtbarkeit: zerlegung({ mpV0: g('mp'), mpV1: g('mp-schwelle-0.30'), rtV0: g('rt-roh'), rtV1: g('rt-schwelle-0.30') }),
    sichtbarkeitEins: zerlegung({ mpV0: g('mp'), mpV1: g('mp-eins'), rtV0: g('rt-mpvis'), rtV1: g('rt-eins') }),
    kreuztausch: zerlegung({ mpV0: g('mp'), mpV1: g('mp-rtschwelle-0.30'), rtV0: g('rt-mpvis'), rtV1: g('rt-schwelle-0.30') }),
  }
  // 106 → 120 in Stellen S1/S2 (erkannte Punkte) gegen S3/S4 (Mittel): zwei Wege.
  const s1s2 = {
    wegUeberSchwelle05: { mittel: g('rt-schwelle-0.50') - g('rt-roh'), punkte: g('rt-schwelle-0.30') - g('rt-schwelle-0.50') },
    wegUeberSkaliert03: { punkte: g('rt-skaliert-0.30') - g('rt-roh'), mittel: g('rt-schwelle-0.30') - g('rt-skaliert-0.30') },
    // Nachträglich (§2.3): S1/S2 (mehr Punkte) → S3/S4 (Mittel) → S5 (Seitenwahl) einzeln.
    dreiStufen: { punkte: g('rt-skaliert-0.30') - g('rt-roh'), mittel: g('rt-rang-0.30') - g('rt-skaliert-0.30'), seitenwahl: g('rt-schwelle-0.30') - g('rt-rang-0.30') },
  }

  // Schwellenkurven und LOSO
  const kurve = (prefix) => {
    const m = new Map()
    for (const tau of SCHWELLEN) {
      const je = L(`${prefix}-schwelle-${tau.toFixed(2)}`)
      const pp = new Map()
      for (const v of videos) {
        const x = pp.get(v.person) ?? { richtig: 0, n: 0 }
        x.n++
        if (je[v.id].anzahl === 1) x.richtig++
        pp.set(v.person, x)
      }
      m.set(tau, pp)
    }
    return m
  }
  const kurven = {}
  for (const p of ['rt', 'mp']) {
    const k = kurve(p)
    kurven[p] = {
      punkte: SCHWELLEN.map((tau) => ({ tau, genau1: g(`${p}-schwelle-${tau.toFixed(2)}`), mehr: tab[`${p}-schwelle-${tau.toFixed(2)}`].mehr })),
      jePerson: SCHWELLEN.map((tau) => ({ tau, ...Object.fromEntries([...k.get(tau)].map(([person, x]) => [person, x.richtig])) })),
      loso: losoSchwelle(k),
    }
  }

  // Negative und verwandte Regeln (reale Videos, fremde Regel)
  const neg = {}
  for (const n of varianten) {
    const r = d.laeufe[n].regeln
    if (!r[NEGATIV[0]]) continue
    const jeRegel = {}
    let mit = 0
    let faelle = 0
    let zaehlungen = 0
    for (const regel of NEGATIV) {
      const je = r[regel]
      const k = videos.filter((v) => je[v.id].anzahl > 0).length
      jeRegel[regel] = k
      mit += k
      faelle += videos.length
      zaehlungen += videos.reduce((s, v) => s + je[v.id].anzahl, 0)
    }
    const verw = Object.fromEntries(VERWANDT.map((regel) => [regel, videos.filter((v) => r[regel][v.id].anzahl === 1).length]))
    neg[n] = { faelle, mitZaehlung: mit, fehlzaehlrate: mit / faelle, wilson95: wilson(mit, faelle), zaehlungen, jeRegel, verwandtGenau1: verw }
  }

  // Zeitliche Übereinstimmung: wo MediaPipe und RTMPose (Schwelle 0,3) genau einmal zählen, Abstand der Zählzeitpunkte.
  const dt = videos.filter((v) => L('mp')[v.id].anzahl === 1 && L('rt-schwelle-0.30')[v.id].anzahl === 1).map((v) => Math.abs(L('mp')[v.id].ereignisse[0] - L('rt-schwelle-0.30')[v.id].ereignisse[0]))
  dt.sort((x, y) => x - y)
  const zeit = { n: dt.length, median: dt[Math.floor(dt.length / 2)] ?? null, p90: dt[Math.floor(0.9 * dt.length)] ?? null, max: dt.at(-1) ?? null, ueber05s: dt.filter((x) => x > 0.5).length }
  // Neu gezählte Videos (nur RTMPose): liegt die Zählung auf einem Zyklus, den MediaPipe verwarf?
  const nurRt = videos.filter((v) => L('rt-schwelle-0.30')[v.id].anzahl === 1 && L('mp')[v.id].anzahl !== 1).map((v) => {
    const w = L('rt-schwelle-0.30')[v.id].wdh[0]
    const m = L('mp')[v.id]
    const zyklen = [...m.wdh, ...m.verworfen]
    const nahe = zyklen.find((c) => Math.abs(c.e - w.e) <= 0.5 && Math.abs(c.s - w.s) <= 0.5)
    return { video: v.id, person: v.person, mp: grund(m), mpZyklusGleich: Boolean(nahe) }
  })

  // Plausibilität der gezählten Zyklen je Person: Dauer, Merkmalswerte, Zyklus-Sichtbarkeit (Median).
  const median = (a) => {
    const s = a.filter((x) => x != null).sort((x, y) => x - y)
    return s.length ? Math.round(s[Math.floor(s.length / 2)] * 1000) / 1000 : null
  }
  const plausibel = {}
  for (const n of ['mp', 'rt-roh', 'rt-schwelle-0.30', 'rt-eins']) {
    const je = L(n)
    plausibel[n] = {}
    for (const p of [...new Set(videos.map((v) => v.person))].sort()) {
      const ws = videos.filter((v) => v.person === p).flatMap((v) => je[v.id].wdh)
      plausibel[n][p] = { wdh: ws.length, dauerS: median(ws.map((w) => w.e - w.s)), kneeHipRatio: median(ws.map((w) => w.werte?.hipDominant)), wristOverKnee: median(ws.map((w) => w.werte?.handsBelowKnee)), sichtbarkeit: median(ws.map((w) => w.vis)) }
    }
  }

  const zusammenfassung = {
    format: 'kydon.r13-21c.zusammenfassung.v1',
    erstellt: new Date().toISOString(),
    quelle: { laeufe: path.join(AUS, 'laeufe.json'), erstellt: d.erstellt, codeHash: d.codeHash, gleichheitsprobe: d.gleichheitsprobe, modell: d.modell },
    n: videos.length,
    personen: [...new Set(videos.map((v) => v.person))].sort(),
    varianten: tab,
    vergleiche,
    zerlegung: z,
    stellen106nach120: s1s2,
    kurven,
    negativ: neg,
    zeit,
    nurRtGezaehlt: nurRt,
    plausibel,
    skalen: d.skalen,
    punktabstand: arg.has('--punkte') ? punktabstand() : null,
    mehrfach: mehrfach(),
  }
  writeFileSync(path.join(AUS, 'zusammenfassung.json'), JSON.stringify(zusammenfassung, null, 1))

  // Dashboard-Berichte
  const B = path.join(DATEN, '_ergebnisse/berichte')
  mkdirSync(B, { recursive: true })
  const schreibe = (name, obj) => writeFileSync(path.join(B, `r13-21c-${name}.json`), JSON.stringify(obj, null, 1))
  schreibe('konfidenz-uebersicht', { art: 'uebersicht', titel: 'R13.21-C Konfidenz-Ablation (MyDeadlift, Entwicklung)', datensaetze: 1, personen: zusammenfassung.personen.length, videos: videos.length, verarbeitet: videos.length, wiederholungen_real: videos.length, hinweis: 'Gespeicherte Punkte (RTMPose-m Halpe-26, MediaPipe lite), App-Zähler unverändert; Referenz: eine Wiederholung je Video (Datensatzaufbau)' })
  schreibe('konfidenz-verfahren', {
    art: 'verfahrensvergleich',
    titel: 'Konfidenz-Ablation: Positionen × Sichtbarkeit (Regel deadlift)',
    metriken: ['genau1', 'quote', 'null', 'mehr', 'verdeckt', 'hipDominant', 'handsBelowKnee', 'keinZyklus', 'fehlzaehlrate_fremd'],
    eintraege: varianten.map((n) => ({
      verfahren: n,
      uebung: `Kreuzheben · P=${tab[n].P} · V=${tab[n].V}`,
      genau1: tab[n].genau1,
      quote: Math.round(tab[n].quote * 1000) / 1000,
      null: tab[n].null,
      mehr: tab[n].mehr,
      verdeckt: tab[n].gruende['nb:occluded'] ?? 0,
      hipDominant: tab[n].gruende['pn:hipDominant'] ?? 0,
      handsBelowKnee: tab[n].gruende['pn:handsBelowKnee'] ?? 0,
      keinZyklus: tab[n].gruende.keinZyklus ?? 0,
      fehlzaehlrate_fremd: neg[n] ? Math.round(neg[n].fehlzaehlrate * 10000) / 10000 : null,
      n: videos.length,
    })),
  })
  for (const n of ['rt-roh', 'rt-schwelle-0.30', 'rt-eins', 'mp']) {
    const t = tab[n]
    schreibe(`konfidenz-matrix-${n}`, { art: 'verwechslungsmatrix', titel: `MyDeadlift ${n}: Zählung mit Regel deadlift (Referenz: 1 Wiederholung je Video, Datensatzaufbau)`, quelle: 'real', klassen: ['0', '1', 'mehr'], zeilen: [[0, 0, 0], [t.null, t.genau1, t.mehr], [0, 0, 0]] })
  }
  const ae = []
  for (const p of zusammenfassung.personen) ae.push({ uebung: `Kreuzheben · ${p}`, metrik: 'genau 1 (Anteil)', alt: tab['rt-roh'].jePerson[p].genau1 / tab['rt-roh'].jePerson[p].n, neu: tab['rt-schwelle-0.30'].jePerson[p].genau1 / tab['rt-schwelle-0.30'].jePerson[p].n, n: tab['rt-roh'].jePerson[p].n })
  ae.push({ uebung: 'Kreuzheben · alle', metrik: 'genau 1 (Anteil)', alt: tab['rt-roh'].quote, neu: tab['rt-schwelle-0.30'].quote, n: videos.length })
  if (neg['rt-roh'] && neg['rt-schwelle-0.30']) ae.push({ uebung: 'fremde Regeln · alle', metrik: 'Fehlzählrate', alt: neg['rt-roh'].fehlzaehlrate, neu: neg['rt-schwelle-0.30'].fehlzaehlrate, n: neg['rt-roh'].faelle })
  if (zusammenfassung.mehrfach && Object.keys(zusammenfassung.mehrfach).length) {
    const eintraege = []
    for (const [n, m] of Object.entries(zusammenfassung.mehrfach)) for (const [h, x] of Object.entries(m.je)) eintraege.push({ verfahren: n.replace('r13-21c-', ''), uebung: `Mehrfach-Prüfsatz · ${h}`, exakt: x.exakt, f1: x.f1, abgelehnt: x.abgelehnt, fehlzaehlrate: x.fehlzaehlrate, n: x.saetze })
    schreibe('konfidenz-mehrfach', { art: 'verfahrensvergleich', titel: 'Gegenprobe Sichtbarkeitslogik auf dem Mehrfach-Prüfsatz (Marker/Generator, keine Posenkonfidenz)', metriken: ['exakt', 'f1', 'abgelehnt', 'fehlzaehlrate'], eintraege })
  }
  schreibe('konfidenz-alt-neu', { art: 'alt-neu', titel: 'RTMPose roh (alt) gegen Schwelle 0,3 (neu), je Person', eintraege: ae })

  // Kurzausgabe
  const f = (x) => (x == null ? '–' : typeof x === 'number' ? (Number.isInteger(x) ? String(x) : x.toFixed(3)) : String(x))
  console.log('Variante                 genau1  0  ≥2  Gründe')
  for (const n of varianten) console.log(`${n.padEnd(24)} ${String(tab[n].genau1).padStart(5)} ${String(tab[n].null).padStart(3)} ${String(tab[n].mehr).padStart(3)}  ${JSON.stringify(tab[n].gruende)}${neg[n] ? `  fremd ${neg[n].mitZaehlung}/${neg[n].faelle}` : ''}`)
  for (const v of vergleiche) {
    const s = v.statistik
    console.log(`${v.a} → ${v.b}: ${s.A} → ${s.B}, +${s.nurB}/−${s.nurA}, McNemar p=${f(s.mcnemarP)}, Newcombe [${s.newcombe95.map(f).join(', ')}], Bootstrap Personen [${s.bootstrapPersonen95.map(f).join(', ')}], Vorzeichen ${s.vorzeichen.plus}+/${s.vorzeichen.minus}− p=${f(s.vorzeichen.p)}  ${JSON.stringify(v.uebergaenge.kurz)}`)
  }
  console.log('Zerlegung', JSON.stringify(z))
  console.log('Stellen', JSON.stringify(s1s2))
  console.log('LOSO', JSON.stringify(kurven.rt.loso), JSON.stringify(kurven.mp.loso))
  console.log('Zeit', JSON.stringify(zeit), 'nur RT:', nurRt.length, 'davon MP-Zyklus gleich', nurRt.filter((x) => x.mpZyklusGleich).length)
  if (zusammenfassung.punktabstand) console.log(JSON.stringify(zusammenfassung.punktabstand.gelenke))
  if (zusammenfassung.mehrfach) console.log(JSON.stringify(zusammenfassung.mehrfach, null, 1))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
