/**
 * R13.22-N: Stufe-1-Varianten mit Leave-one-subject-out über Personen auswerten.
 *
 * Eingabe sind nur die Zwischenspeicher (`tabelle.mjs`): die Zählungen des
 * unveränderten Zählers mit Merkmalen. Je Falte (eine Person) wird die Variante
 * auf allen anderen Personen angepasst und nur auf dieser Person angewendet.
 * Personen: M, F, S (Körperbauten des Generators) und MyDeadlift getrennt
 * geführt (`quelle:person`); MyDeadlift-Quellen (MediaPipe/RTMPose) derselben
 * Person fallen immer in dieselbe Falte.
 *
 * Rollen der Zählungen (nur aus Referenzmarken und Fallart, nie als Eingabe der Erkennung):
 *   pos          korrekt zugeordnete Zählung eines Satzes mit der eigenen Regel
 *                (MyDeadlift: die Zählung eines Videos mit genau einer Zählung)
 *   neg_fremd    Zählung in einem Fall übungsfremder Bewegung/Regel/Störung (Stufe-1-Fehler)
 *   neg_teil     Zählung einer Teil-/Federwiederholung (Stufe-2-Fehler, nicht Aufgabe von Stufe 1)
 *   verwandt     Zählung unter einer Regel, die die Bewegung bewusst mitzählt (nie bestraft)
 *   sonst        übrige Fehlzählungen in positiven Sätzen (doppelt, außerhalb …)
 * Trainiert wird nur mit `pos` (alle Varianten) und `neg_fremd` (nur «logistisch»).
 */
import { werteFallAus } from '../mehrfach/index.mjs'
import { synth } from '../mehrfach/pruefsatz.mjs'
import { entscheide, FAMILIE, trainiere } from './stufe1.mjs'

const TEIL = new Set(['nur_abbruch', 'federn', 'nur_teilwdh', 'abbruch'])
const FREMD_KAT = new Set(['fremde_bewegung', 'fremde_regel', 'stoerung', 'fremde_uebung'])

export function rolle(f, r) {
  if (f.klasse === 'verwandt') return 'verwandt'
  if (f.klasse === 'positiv' && f.regelArt === 'eigen') return r.label === 'korrekt' ? 'pos' : TEIL.has(f.kategorie) || r.label === 'teilwiederholung' ? 'neg_teil' : 'sonst'
  if (f.klasse === 'negativ') return TEIL.has(f.kategorie) ? 'neg_teil' : FREMD_KAT.has(f.kategorie) ? 'neg_fremd' : 'sonst'
  return 'sonst'
}

/** Alle Zählungen beider Tabellen, flach, mit Falte und Rolle. */
export function flach(tabPruef, tabMd) {
  const out = []
  for (const f of tabPruef.faelle) {
    const falte = `${f.quelle}:${f.person}`
    f.reps.forEach((r, i) => out.push({ fall: f.id, i, falte, quelle: f.quelle, person: f.person, regel: f.regel, familie: FAMILIE[f.regel] ?? null, rolle: rolle(f, r), m: r.m, datensatz: 'pruefsatz' }))
  }
  for (const f of tabMd.faelle) {
    const falte = `MD:${f.person}`
    const einzeln = f.reps.length === 1
    f.reps.forEach((r, i) => out.push({ fall: f.id, i, falte, quelle: f.quelle, person: f.person, regel: f.regel, familie: FAMILIE[f.regel] ?? null, rolle: einzeln ? 'pos' : 'sonst', m: r.m, datensatz: 'mydeadlift' }))
  }
  return out
}

/** Entscheidungen je Zählung für eine Variante; `loso: true` = Falte wird herausgehalten, sonst alles im Training (nur zur Kontrolle). */
export function entscheideAlle(art, reps, { loso = true, opt = {} } = {}) {
  const dec = new Map()
  const key = (r) => `${r.fall}#${r.i}`
  const falten = [...new Set(reps.map((r) => r.falte))]
  const fit = (train) => trainiere(art, train.filter((r) => r.rolle === 'pos'), train.filter((r) => r.rolle === 'neg_fremd'), opt)
  const modelle = {}
  if (loso) {
    for (const p of falten) {
      const modell = fit(reps.filter((r) => r.falte !== p))
      modelle[p] = modell.art === 'direkt' ? { art: 'direkt' } : { art: modell.art, schranken: modell.schranken?.huefte?.map((b) => `${b.merkmal}${b.art === 'max' ? '≤' : '≥'}${Math.round(b.grenze * 100) / 100}`), gewaehlt: modell.gewaehlt, schwelle: modell.schwelle, auswahl: modell.auswahl?.slice(0, 5) }
      for (const r of reps.filter((x) => x.falte === p)) dec.set(key(r), entscheide(modell, r.regel, r.m))
    }
  } else {
    const modell = fit(reps)
    for (const r of reps) dec.set(key(r), entscheide(modell, r.regel, r.m))
    modelle.alle = modell
  }
  return { dec, key, modelle }
}

/** Fallergebnisse (wie `werteAus`) aus den Entscheidungen. `art === 'direkt'` ohne Entscheidungen. */
export async function fallErgebnisse(tabPruef, dec, key) {
  const { vergleicheZaehlung } = await synth()
  const out = []
  for (const f of tabPruef.faelle) {
    const behalten = f.reps.filter((r, i) => !dec || (dec.get(key({ fall: f.id, i })) ?? { ok: true }).ok)
    const entfernt = f.reps.length - behalten.length
    const grund = dec ? f.reps.map((r, i) => dec.get(key({ fall: f.id, i }))).find((d) => d && !d.ok)?.grund ?? null : null
    const nbGrund = f.reps.length === 0 ? (f.verworfen.find((v) => ['view', 'oblique', 'occluded', 'lowVisibility', 'fewFrames', 'workingHandMissing'].includes(v.grund)) ?? null) : null
    const a = { bilder: [{ t: f.t0 }, { t: f.t1 }], seitenverhaeltnis: f.seitenverhaeltnis, markiert: f.markiert, abschnitte: f.abschnitte, fenster: f.fenster }
    const v = { zaehle: () => ({ ereignisse: behalten.map((r) => r.zaehlT), wdh: behalten.map((r) => ({ startT: r.startT, turnT: r.turnT, endT: r.endT })), abgelehnt: nbGrund ? nbGrund.grund : null }) }
    const e = werteFallAus(f, a, v, vergleicheZaehlung)
    e.bilder = f.bilder
    e.dauerS = f.dauerS
    e.stufe1 = { entfernt, grund }
    out.push(e)
  }
  return out
}

/** MyDeadlift: Anteil Videos mit genau 1 Zählung vor/nach Stufe 1, je Quelle. */
export function mydeadliftErgebnis(tabMd, dec, key) {
  const je = {}
  for (const f of tabMd.faelle) {
    const kept = f.reps.filter((r, i) => !dec || (dec.get(key({ fall: f.id, i })) ?? { ok: true }).ok).length
    const s = (je[f.quelle] ??= { videos: 0, genau1: 0, null: 0, mehr: 0, entfernt: 0, personen: {} })
    s.videos++
    if (kept === f.wahr) s.genau1++
    else if (kept === 0) s.null++
    else s.mehr++
    s.entfernt += f.reps.length - kept
    const p = (s.personen[f.person] ??= { videos: 0, genau1: 0 })
    p.videos++
    if (kept === f.wahr) p.genau1++
  }
  return je
}
