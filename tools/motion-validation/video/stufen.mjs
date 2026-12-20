/**
 * Adaptive Einzelbildextraktion in vier Stufen (R13 Nachtrag Punkt 2).
 *
 *  A Übersicht      gleichmäßige Bilder; aktive Abschnitte aus Bilddifferenzen
 *                   (und, falls vorhanden, aus dem Hüftwinkel des Laufs);
 *                   Start, Ende, Aufnahmequalität
 *  B Bewegung       dichter in aktiven Abschnitten; Umkehrpunkte und Extremwinkel
 *                   aus den produktiven Winkeln; Teilwiederholungen, Verdächtiges
 *  C Detail         volle Bildrate in Problembereichen mit echten Zeitstempeln;
 *                   nichts interpoliert, nichts als Referenz ausgegeben
 *  D Gegenprüfung   Kontaktbögen (roh und Skelett getrennt) aus B und C
 *
 * Der Plan ist eine Liste echter Bildindizes mit ihren dekodierten Zeitpunkten.
 * Er ist eine Auswahl zum Ansehen, KEINE Annotation und keine Referenz.
 */
import path from 'node:path'
import { pruefeFreigabe, r2, r3, schreibeJson } from './lib.mjs'
import { abschnitte, bewegungssignal, extrema, glaette, meta } from './meta.mjs'
import { boegen, gleichmaessig, kachelFuer, kydonSicht, ordnerFuer } from './werkzeuge.mjs'
import { zeichne } from './lib.mjs'

export const STANDARD = {
  uebersicht: 12, // Bilder Stufe A
  dichteB: 3, // jedes n-te Bild in aktiven Abschnitten (30 fps → 10 Bilder/s)
  maxB: 36,
  prominenz: 20, // Grad Rückweg für einen Umkehrpunkt
  teilAnteil: 0.6, // Umfang < 60 % des größten Umfangs = mögliche Teilwiederholung
  detailRand: 4, // Bilder vor/nach einem Problempunkt in Stufe C
  maxC: 48,
  minSicht: 0.5,
  sprung: 25,
  proBogen: 12,
}

export function plan(eintrag, opt = {}) {
  const o = { ...STANDARD, ...opt }
  pruefeFreigabe(eintrag)
  const t0 = performance.now()
  const m = meta(eintrag.datei)
  const sig = bewegungssignal(eintrag.datei, m)
  const sicht = kydonSicht(eintrag, m)
  const n = m.bilder
  const zeit = (j) => m.zeiten[j]
  const mitZeit = (js) => [...new Set(js)].filter((j) => j >= 0 && j < n).sort((a, b) => a - b).map((j) => ({ bild: j, t: zeit(j) }))

  // ---------------- Stufe A ----------------
  const aktivBild = abschnitte(sig.diff)
  const hueft = sicht ? sicht.proBild.map((b) => b.hueft) : null
  let aktivWinkel = []
  if (hueft) {
    const g = glaette(hueft, 3)
    const geschw = g.map((x, i) => (i === 0 || x == null || g[i - 1] == null ? 0 : Math.abs(x - g[i - 1])))
    aktivWinkel = abschnitte(geschw, { anteil: 0.15 })
  }
  const alle = [...aktivBild, ...aktivWinkel]
  const start = alle.length ? Math.min(...alle.map((a) => a.von)) : 0
  const ende = alle.length ? Math.max(...alle.map((a) => a.bis)) : n - 1
  const hellMittel = sig.hell.reduce((s, x) => s + x, 0) / sig.hell.length
  const schaerfeMittel = sig.schaerfe.reduce((s, x) => s + x, 0) / sig.schaerfe.length
  const ruhe = [...sig.diff].sort((a, b) => a - b)[Math.floor(sig.diff.length * 0.2)]
  const qualitaet = {
    helligkeit: r2(hellMittel),
    dunkel: hellMittel < 50,
    ueberbelichtet: hellMittel > 210,
    schaerfe: r2(schaerfeMittel),
    unscharf: schaerfeMittel < 4,
    ruheRauschen: r2(ruhe), // Bilddifferenz in Ruhe: Kamerawackeln/Rauschen
    kameraUnruhig: ruhe > 3,
    variableBildrate: m.variableBildrate,
    luecken: m.luecken.length,
    sichtbarkeitMedian: sicht ? median(sicht.proBild.map((b) => b.sichtbarkeit)) : null,
    bilderOhneKydon: sicht ? sicht.proBild.filter((b) => !b.vorhanden).length : null,
  }
  const A = { bilder: mitZeit(gleichmaessig(0, n - 1, o.uebersicht)), abschnitteBild: aktivBild.map(zeitspanne(m)), abschnitteWinkel: aktivWinkel.map(zeitspanne(m)), start: { bild: start, t: zeit(start) }, ende: { bild: ende, t: zeit(ende) }, qualitaet }

  // ---------------- Stufe B ----------------
  const bIdx = []
  for (const a of alle.length ? alle : [{ von: 0, bis: n - 1 }]) for (let j = a.von; j <= a.bis; j += o.dichteB) bIdx.push(j)
  const umkehr = hueft ? extrema(hueft, o.prominenz) : []
  const umkehrBilder = umkehr.map((u) => u.bild)
  // Bewegungsumfänge zwischen aufeinanderfolgenden Umkehrpunkten (Halbzyklen).
  const halb = []
  for (let i = 1; i < umkehr.length; i++) halb.push({ von: umkehr[i - 1].bild, bis: umkehr[i].bild, umfang: r2(Math.abs(umkehr[i].wert - umkehr[i - 1].wert)) })
  const maxUmfang = Math.max(0, ...halb.map((h) => h.umfang))
  const teil = halb.filter((h) => h.umfang < o.teilAnteil * maxUmfang).map((h) => ({ ...h, grund: `Umfang ${h.umfang}° < ${Math.round(o.teilAnteil * 100)} % von ${maxUmfang}°` }))
  const winkelWerte = (k) => (sicht ? sicht.proBild.map((b) => b[k]).filter((x) => x != null) : [])
  const extremWinkel = sicht ? Object.fromEntries(['hueft', 'knie', 'rumpf'].map((k) => {
    const w = sicht.proBild.map((b) => b[k])
    let lo = null
    let hi = null
    w.forEach((x, i) => { if (x != null) { if (lo == null || x < w[lo]) lo = i; if (hi == null || x > w[hi]) hi = i } })
    return [k, winkelWerte(k).length ? { min: { bild: lo, t: zeit(lo), wert: w[lo] }, max: { bild: hi, t: zeit(hi), wert: w[hi] } } : null]
  })) : null
  const verdaechtig = []
  if (sicht) {
    sicht.proBild.forEach((b, j) => {
      const g = []
      if (!b.vorhanden) g.push('keinKydonBild')
      else {
        if (b.fehlend?.length) g.push('punkteFehlen')
        if (b.ansichtPasst === false) g.push('ansicht')
        if (b.sichtbarkeit != null && b.sichtbarkeit < o.minSicht) g.push('sichtbarkeit')
        const v = sicht.proBild[j - 1]
        if (v?.hueft != null && b.hueft != null && Math.abs(b.hueft - v.hueft) > o.sprung) g.push('winkelsprung')
        if (v?.seite != null && b.seite != null && v.seite !== b.seite) g.push('seitenwechsel')
      }
      if (g.length) verdaechtig.push({ bild: j, t: zeit(j), gruende: g })
    })
  }
  const phasen = sicht ? sicht.reps.flatMap((r) => (r.phases ?? []).map((p) => ({ wdh: r.index, art: p.kind === 'concentric' ? 'konzentrisch' : 'exzentrisch', von: p.startT, bis: p.endT }))) : []
  const B = {
    bilder: mitZeit(ausduennen([...new Set(bIdx)], o.maxB).concat(umkehrBilder)),
    umkehrpunkte: umkehr.map((u) => ({ ...u, t: zeit(u.bild), wert: r2(u.wert) })),
    extremWinkel,
    phasenKydon: phasen,
    teilwiederholungen: teil,
    verdaechtig,
    kydonGezaehlt: sicht ? sicht.reps.length : null,
    kydonVerworfen: sicht ? sicht.verworfen.length : null,
    quelleWinkel: sicht ? `produktiver Lauf, Regel ${sicht.regel}` : 'kein Ergebnis – nur Bildsignal',
  }

  // ---------------- Stufe C ----------------
  // Problembereiche: verdächtige Bilder, Teilwiederholungen, Umkehrpunkte, Abschnittsränder
  // und Bereiche, in denen Bildsignal und Winkel nicht übereinstimmen.
  const problem = new Set()
  const rund = (j) => { for (let k = j - o.detailRand; k <= j + o.detailRand; k++) problem.add(k) }
  verdaechtig.forEach((v) => rund(v.bild))
  teil.forEach((t) => { rund(t.von); rund(t.bis) })
  umkehr.forEach((u) => rund(u.bild))
  if (sicht && sicht.reps.length !== 1) { rund(start); rund(ende) }
  let cIdx = [...problem].filter((j) => j >= 0 && j < n).sort((a, b) => a - b)
  const cGekappt = cIdx.length > o.maxC
  if (cGekappt) cIdx = ausduennen(cIdx, o.maxC)
  const C = { bilder: mitZeit(cIdx), gekappt: cGekappt, hinweis: 'Volle Bildrate nur in Problembereichen; echte, dekodierte Bilder mit Zeitstempel aus ffprobe; keine Zwischenbilder, keine Referenz.' }

  // ---------------- Stufe D ----------------
  const dIdx = [...new Set([...B.bilder.map((b) => b.bild), ...C.bilder.map((b) => b.bild)])].sort((a, b) => a - b)
  const D = { bilder: dIdx.length, boegenRoh: Math.ceil(dIdx.length / o.proBogen), boegenSkelett: sicht ? Math.ceil(dIdx.length / o.proBogen) : 0 }

  return {
    format: 'kydon.r13v.extraktionsplan.v1',
    video: eintrag.sha256.slice(0, 16),
    datensatz: eintrag.datensatz,
    meta: { ...m, zeiten: undefined },
    stufen: { A, B, C, D },
    zahlen: { A: A.bilder.length, B: B.bilder.length, C: C.bilder.length, D: dIdx.length, gesamtVideo: n },
    planMs: Math.round(performance.now() - t0),
    _intern: { m, sicht, dIdx },
  }
}

/** Höchstens `max` Einträge, gleichmäßig über die Liste verteilt. */
const ausduennen = (xs, max) => (xs.length <= max ? xs : xs.filter((_, k) => k % Math.ceil(xs.length / max) === 0))
const median = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null }
const zeitspanne = (m) => (a) => ({ ...a, vonT: r3(m.zeiten[a.von]), bisT: r3(m.zeiten[a.bis]) })

/** Plan erzeugen, speichern und die Bögen der Stufen A und D zeichnen. */
export function ausfuehren(eintrag, opt = {}) {
  const p = plan(eintrag, opt)
  const { m, sicht, dIdx } = p._intern
  delete p._intern
  const o = { ...STANDARD, ...opt }
  const ordner = ordnerFuer(eintrag)
  const t0 = performance.now()
  const ausgaben = [
    ...boegen(path.join(ordner, 'A-roh-{n}.jpg'), p.stufen.A.bilder.map((b) => kachelFuer(m, b.bild)), { proBogen: o.proBogen }),
    ...boegen(path.join(ordner, 'D-roh-{n}.jpg'), dIdx.map((j) => kachelFuer(m, j, { rahmen: p.stufen.C.bilder.some((c) => c.bild === j) ? 'gelb' : null })), { proBogen: o.proBogen }),
  ]
  if (sicht) ausgaben.push(...boegen(path.join(ordner, 'D-skelett-{n}.jpg'), dIdx.map((j) => kachelFuer(m, j, { sicht, skelett: true })), { proBogen: o.proBogen }))
  const r = zeichne({ video: eintrag.datei, ausgaben })
  p.dateien = r.ausgaben
  p.zeichnenMs = Math.round(performance.now() - t0)
  schreibeJson(path.join(ordner, 'plan.json'), p)
  return p
}
