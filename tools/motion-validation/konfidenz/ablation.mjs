#!/usr/bin/env node
/**
 * R13.21-C: Konfidenz-Ablation auf MyDeadlift (Entwicklung) — rechnet alle
 * Varianten (`varianten.mjs`) durch den App-Zähler (`zaehler.ts`) und schreibt
 * die Rohwerte je Video und Variante. Auswertung: `auswertung.mjs`.
 *
 *   node tools/motion-validation/konfidenz/ablation.mjs [--modell rtmpose-m-halpe26] [--ohne-negative]
 *
 * Nur gespeicherte Punkte, keine Posenerkennung. Vor dem Rechnen die
 * Gleichheitsprobe gegen die im Browser gespeicherte Zählung (`altpose/…/zaehlung`):
 * rt-roh = «roh», rt-schwelle-0.30 = «schwelle», mp = «mediapipe», je Video Zahl,
 * Zeitpunkte und Gründe. Weicht eine ab, bricht das Skript ab.
 *
 * Ausgabe: $KYDON_DATEN/_ergebnisse/r13-21c/laeufe.json (je Variante, Regel, Video).
 * Testgruppe (S04, S07) wird aus dem Manifest erkannt und nie gelesen.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeTs } from '../mehrfach/variante.mjs'
import { gleicheBilder, katalog, quantilAbgleich, BELEGT } from './varianten.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const arg = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] == null ? true : all[i + 1]]] : acc), []))
export const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const DS = 'mydeadlift'
const modell = arg.modell ?? 'rtmpose-m-halpe26'
export const AUS = path.join(DATEN, '_ergebnisse', 'r13-21c')

/** Regel wie die App sie für Kreuzheben wählt (`inference/konfig/mydeadlift.json`). */
export const REGEL = 'EX_STR_BAR_003_KREUZHEBEN'
/** Fremde Regeln (dürfen Kreuzheben nicht zählen) und verwandte (Hüftbeugung, getrennt). Katalog-Ids. */
export const NEGATIV = ['back_squat', 'front_squat', 'lunge', 'squat_jump', 'thruster', 'bent_over_row', 'shoulder_press', 'biceps_curl', 'push_up']
export const VERWANDT = ['hip_hinge', 'kettlebell_swing']
/** Varianten, die auch unter fremden Regeln laufen. */
const NEG_VARIANTEN = new Set(['rt-roh', 'rt-schwelle-0.10', 'rt-schwelle-0.20', 'rt-schwelle-0.30', 'rt-schwelle-0.40', 'rt-schwelle-0.50', 'rt-skaliert-0.30', 'rt-rang-0.30', 'rt-quantil', 'rt-eins', 'rt-mpvis', 'mp', 'mp-rtschwelle-0.30', 'mp-schwelle-0.30', 'mp-eins'])

export function ladeVideos() {
  const manifest = JSON.parse(readFileSync(path.join(DATEN, '_manifeste', `${DS}.json`), 'utf8'))
  const ordnerRt = path.join(DATEN, '_ergebnisse', DS, 'altpose', modell)
  const videos = []
  for (const e of manifest.eintraege) {
    if (e.gruppe !== 'entwicklung') continue // Testgruppe gesperrt: weder öffnen noch zählen
    const rtDatei = path.join(ordnerRt, `${e.sha256}.json`)
    const mpDatei = path.join(DATEN, '_ergebnisse', DS, `${e.sha256}.json`)
    if (!existsSync(rtDatei) || !existsSync(mpDatei)) throw new Error(`Punkte fehlen für ${e.id}`)
    const rt = JSON.parse(readFileSync(rtDatei, 'utf8'))
    const mp = JSON.parse(readFileSync(mpDatei, 'utf8'))
    if (rt.videohash !== e.sha256 || mp.videohash !== e.sha256) throw new Error(`Hash passt nicht: ${e.id}`)
    const r = rt.ergebnis.bilder
    const m = mp.ergebnis.bilder
    if (!gleicheBilder(r, m)) throw new Error(`Bildfolgen verschieden: ${e.id}`)
    const zDatei = path.join(ordnerRt, 'zaehlung', `${e.sha256}.json`)
    const gespeichert = existsSync(zDatei) ? JSON.parse(readFileSync(zDatei, 'utf8')) : null
    videos.push({ id: e.id, sha: e.sha256, person: e.person, kategorie: e.labels?.kategorie ?? null, rt: r, mp: m, gespeichert })
  }
  return videos
}

/** Quantil-Abgleich RTMPose → MediaPipe je belegtem Gelenk, über alle Bilder mit Person in beiden Modellen. */
function quantilAus(videos) {
  const q = new Map(BELEGT.map((j) => [j, []]))
  const z = new Map(BELEGT.map((j) => [j, []]))
  for (const v of videos) {
    for (let i = 0; i < v.rt.length; i++) {
      const a = v.rt[i]
      const b = v.mp[i]
      if (a.ausgelassen || !a.raw || !b.raw) continue
      for (const j of BELEGT) {
        q.get(j).push(a.raw[j][3])
        z.get(j).push(b.raw[j][3])
      }
    }
  }
  return { abb: quantilAbgleich(q, z), q, z }
}

const kurz = (l) => ({
  anzahl: l.anzahl,
  ereignisse: l.ereignisse,
  wdh: l.wdh.map((w) => ({ s: w.startT, u: w.turnT, e: w.endT, vis: w.sichtbarkeit, werte: w.werte })),
  verworfen: l.verworfen.map((w) => ({ s: w.startT, u: w.turnT, e: w.endT, urteil: w.urteil, grund: w.grund, vis: w.sichtbarkeit, werte: w.werte })),
})

/** Gleichheitsprobe gegen die Browser-Zählung (Regel deadlift). */
function vergleicheGespeichert(eigen, gespeichert) {
  const s = gespeichert.regeln.find((r) => r.regel === 'deadlift' || r.summary.ruleId === 'deadlift').summary
  const probleme = []
  if (s.reps.length !== eigen.anzahl) probleme.push(`Anzahl ${s.reps.length} ≠ ${eigen.anzahl}`)
  const zeiten = (xs) => xs.map((x) => `${x.startT}/${x.turnT}/${x.endT}`).join(',')
  if (zeiten(s.reps) !== zeiten(eigen.wdh)) probleme.push('Zeitpunkte der Wiederholungen')
  const gruende = (xs) => xs.map((x) => `${x.startT}/${x.endT}:${x.assessment?.verdict ?? x.urteil}:${x.assessment?.reason ?? x.grund}`).join(',')
  if (gruende(s.skipped) !== gruende(eigen.verworfen)) probleme.push(`Gründe ${gruende(s.skipped)} ≠ ${gruende(eigen.verworfen)}`)
  return probleme
}

async function main() {
  const { mod: zaehler, hash } = await ladeTs(path.join(HIER, 'zaehler.ts'))
  const videos = ladeVideos()
  console.log(`${videos.length} Entwicklungsvideos, ${new Set(videos.map((v) => v.person)).size} Personen, Code ${hash}`)
  const quantil = quantilAus(videos)
  const varianten = katalog({ quantil: quantil.abb })

  // Gleichheitsprobe
  const probe = { 'rt-roh': 'roh', 'rt-schwelle-0.30': 'schwelle', mp: 'mediapipe' }
  let geprueft = 0
  const abweichungen = []
  for (const v of videos) {
    if (!v.gespeichert) continue
    for (const [name, art] of Object.entries(probe)) {
      const g = v.gespeichert.varianten[art]?.auswertung
      if (!g) continue
      const vt = varianten.find((x) => x.name === name)
      const l = zaehler.zaehle(vt.bilde(v.rt, v.mp), REGEL)
      const p = vergleicheGespeichert(l, g)
      geprueft++
      if (p.length) abweichungen.push({ video: v.id, variante: name, probleme: p })
    }
  }
  console.log(`Gleichheitsprobe: ${geprueft} Läufe, ${abweichungen.length} Abweichungen`)
  if (abweichungen.length) {
    console.error(JSON.stringify(abweichungen.slice(0, 5), null, 1))
    process.exit(1)
  }

  const t0 = performance.now()
  const laeufe = {}
  const regeln = [REGEL, ...(arg['ohne-negative'] ? [] : [...NEGATIV, ...VERWANDT])]
  for (const vt of varianten) {
    laeufe[vt.name] = { P: vt.P, V: vt.V, regeln: {} }
    for (const regel of regeln) {
      if (regel !== REGEL && !NEG_VARIANTEN.has(vt.name)) continue
      const je = {}
      for (const v of videos) je[v.id] = kurz(zaehler.zaehle(vt.bilde(v.rt, v.mp), regel))
      laeufe[vt.name].regeln[regel] = je
    }
  }
  const ms = performance.now() - t0
  // Sichtbarkeitsverteilungen je Gelenk (Beschreibung der Skalen; keine Zielgröße).
  const pz = (a) => {
    const s = Float64Array.from(a).sort()
    const at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]
    return { n: s.length, p05: at(0.05), p25: at(0.25), p50: at(0.5), p75: at(0.75), mittel: s.reduce((x, y) => x + y, 0) / s.length, ab05: s.filter((x) => x >= 0.5).length / s.length, ab03: s.filter((x) => x >= 0.3).length / s.length }
  }
  const skalen = Object.fromEntries(BELEGT.map((j) => [j, { rt: pz(quantil.q.get(j)), mp: pz(quantil.z.get(j)) }]))
  mkdirSync(AUS, { recursive: true })
  const ergebnis = {
    format: 'kydon.r13-21c.laeufe.v1',
    erstellt: new Date().toISOString(),
    modell,
    codeHash: hash,
    regel: REGEL,
    negativ: NEGATIV,
    verwandt: VERWANDT,
    gleichheitsprobe: { laeufe: geprueft, abweichungen: abweichungen.length },
    videos: videos.map((v) => ({ id: v.id, person: v.person, kategorie: v.kategorie, bilder: v.rt.filter((b) => !b.ausgelassen).length, ohnePersonRt: v.rt.filter((b) => !b.ausgelassen && !b.raw).length, ohnePersonMp: v.mp.filter((b) => !b.ausgelassen && !b.raw).length })),
    skalen,
    laeufe,
    msRechnen: Math.round(ms),
  }
  writeFileSync(path.join(AUS, 'laeufe.json'), JSON.stringify(ergebnis))
  console.log(`fertig: ${varianten.length} Varianten, ${Math.round(ms / 1000)} s → ${path.join(AUS, 'laeufe.json')}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
