#!/usr/bin/env node
/**
 * R13.22-N: Zwischenspeicher «Zählungen mit Stufe-1-Merkmalen».
 *
 * Je Fall wird der unveränderte App-Zähler EINMAL über die Brücke (`bruecke.ts`)
 * gefahren; je gezählter und je verworfener Zyklus werden Zeiten, Pflichtmerkmale
 * und Bewegungsmerkmale (`merkmale.ts`) gespeichert, dazu die Zuordnung der
 * Zählung zur Referenz (korrekt / doppelt / Teilwiederholung / außerhalb …).
 * Jede Stufe-1-Variante entscheidet danach aus dieser Tabelle (Sekunden statt
 * Minuten, und garantiert dieselben Zählungen wie die App).
 *
 *   node tools/motion-validation/zweistufig/tabelle.mjs pruefsatz      # V-Prüfsatz Entwicklung + Kalibrierung
 *   node tools/motion-validation/zweistufig/tabelle.mjs mydeadlift     # 131 Entwicklungsvideos × 3 Punktquellen
 *   node tools/motion-validation/zweistufig/tabelle.mjs a-zwischenstand # R13-M-Zwischenstand (nur Entwicklungsgruppe)
 *
 * Testgruppen (M S01/S06/S08, F05/F06/F10, MyDeadlift S04/S07, S: jedes fünfte
 * Rezept) sind nicht erreichbar: `pruefsatz()` verweigert sie ohne Freigabe,
 * `entwicklungsvideos()` filtert vor dem Öffnen. Rohwerte nur unter
 * $KYDON_DATEN/_ergebnisse/r13-22n/, nie im Repository.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { aufnahmeSchluessel } from '../mehrfach/index.mjs'
import { DATEN, materialisiere, pruefsatz, synth } from '../mehrfach/pruefsatz.mjs'
import { ladeTs, WURZEL } from '../mehrfach/variante.mjs'
import { entwicklungsvideos, ladeMediapipe, ladeRtmpose } from '../varianten/daten.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
export const AUSGABE = path.join(DATEN, '_ergebnisse/r13-22n')
export const TABELLE_VERSION = 't1'

export async function ladeBruecke(kydonWurzel = WURZEL) {
  // Der Bündel-Cache von `ladeTs` hasht nur die Einstiegsdatei und src/; `merkmale.ts` zählt hier mit.
  for (const n of readdirSync(os.tmpdir())) if (/^kydon-r1320v-bruecke-.*\.mjs$/.test(n)) rmSync(path.join(os.tmpdir(), n), { force: true })
  return ladeTs(path.join(HIER, 'bruecke.ts'), { kydonWurzel })
}

const FELDER = ['id', 'quelle', 'herkunft', 'klasse', 'kategorie', 'gruppe', 'person', 'uebung', 'perspektive', 'regel', 'regelArt']

function zyklusKurz(z) {
  const { m, ...rest } = z
  return { ...rest, m }
}

/** Beschriftung jeder Zählung: korrekt | doppelt | teilwiederholung | ausserhalb | <Abschnitt der Synthese>. */
export function beschrifte(vergleich, ev) {
  const lab = new Array(ev.length).fill(null)
  for (const z of vergleich.zuordnung) lab[z.ereignis] = 'korrekt'
  const rest = vergleich.fehlzaehlungen.map((f) => ({ ...f, benutzt: false }))
  ev.forEach((e, j) => {
    if (lab[j]) return
    const k = rest.findIndex((f) => !f.benutzt && f.t === e.t)
    if (k >= 0) {
      rest[k].benutzt = true
      lab[j] = rest[k].ort
    } else lab[j] = 'ausserhalb'
  })
  return lab
}

export async function baueTabellePruefsatz({ gruppen = ['entwicklung', 'kalibrierung'], quellen = ['M', 'F', 'S'], fortschritt = () => {} } = {}) {
  const { mod, hash } = await ladeBruecke()
  const { vergleicheZaehlung } = await synth()
  const faelle = await pruefsatz({ gruppen, quellen })
  const out = []
  let letzterKey = null
  let letzte = null
  const t0 = Date.now()
  for (let i = 0; i < faelle.length; i++) {
    const f = faelle[i]
    const k = aufnahmeSchluessel(f)
    if (letzterKey !== k) {
      letzte = await materialisiere(f, { rauschKeim: k })
      letzterKey = k
    }
    const a = f.quelle === 'S' ? letzte : { ...letzte, markiert: f.markiert, fenster: f.fenster ?? null }
    const lauf = mod.analysiere(a.bilder, { regel: f.regel, seitenverhaeltnis: a.seitenverhaeltnis })
    const alle = lauf.ereignisse.map((t, j) => ({ t, j }))
    const ev = a.fenster ? alle.filter((e) => e.t >= a.fenster.von && e.t < a.fenster.bis) : alle
    const markiert = (a.markiert ?? []).map((m) => ({ start: m.start, ende: m.ende, vollstaendig: m.vollstaendig }))
    const v = vergleicheZaehlung(markiert, ev.map((e) => e.t), { abschnitte: a.abschnitte ?? [] })
    const lab = beschrifte(v, ev)
    const dauer = a.fenster ? a.fenster.bis - a.fenster.von : a.bilder.length ? a.bilder[a.bilder.length - 1].t - a.bilder[0].t : 0
    out.push({
      ...Object.fromEntries(FELDER.map((x) => [x, f[x]])),
      fps: f.fps,
      beschreibung: f.beschreibung ?? null,
      veraenderung: f.veraenderung ?? null,
      markiert,
      abschnitte: a.abschnitte ?? [],
      fenster: a.fenster ?? null,
      seitenverhaeltnis: a.seitenverhaeltnis,
      bilder: a.bilder.length,
      t0: a.bilder[0]?.t ?? 0,
      t1: a.bilder.at(-1)?.t ?? 0,
      dauerS: Math.round(dauer * 100) / 100,
      seitenWechsel: lauf.seiten.reduce((s, x, n, arr) => s + (n && x !== arr[n - 1] && x >= 0 && arr[n - 1] >= 0 ? 1 : 0), 0),
      reps: ev.map((e, j) => ({ ...zyklusKurz(lauf.gezaehlt[e.j] ?? { startT: e.t, turnT: e.t, endT: e.t, m: null }), zaehlT: e.t, label: lab[j] })),
      verworfen: lauf.verworfen.map(zyklusKurz),
    })
    if (i % 200 === 199) fortschritt(`${i + 1}/${faelle.length} Fälle (${((Date.now() - t0) / 1000).toFixed(0)} s)`)
  }
  return { schema: 'kydon.r13-22n.tabelle.v1', version: TABELLE_VERSION, art: 'pruefsatz', bruecke: hash, merkmalVersion: mod.MERKMAL_VERSION, gruppen, quellen, erstellt: new Date().toISOString(), faelle: out }
}

export async function baueTabelleMydeadlift({ fortschritt = () => {} } = {}) {
  const { mod, hash } = await ladeBruecke()
  const videos = entwicklungsvideos()
  const out = []
  const quellen = [
    ['mediapipe', (v) => ladeMediapipe(v.sha)],
    ['rtmpose-schwelle', (v) => ladeRtmpose(v.sha, 'schwelle')],
    ['rtmpose-roh', (v) => ladeRtmpose(v.sha, 'roh')],
  ]
  for (const [q, lade] of quellen) {
    for (const v of videos) {
      const d = lade(v)
      if (!d) continue
      const lauf = mod.analysiere(d.bilder, { regel: 'deadlift', seitenverhaeltnis: d.aspect })
      out.push({
        id: `${q}_${v.id}`,
        quelle: q,
        video: v.id,
        person: v.person,
        kategorie: v.kategorie,
        regel: 'deadlift',
        wahr: v.wiederholungen,
        bilder: d.bilder.length,
        dauerS: d.bilder.length ? Math.round((d.bilder.at(-1).t - d.bilder[0].t) * 100) / 100 : 0,
        reps: lauf.gezaehlt.map((z, j) => ({ ...zyklusKurz(z), zaehlT: lauf.ereignisse[j] ?? z.endT })),
        verworfen: lauf.verworfen.map(zyklusKurz),
      })
    }
    fortschritt(`${q}: ${videos.length} Videos`)
  }
  return { schema: 'kydon.r13-22n.tabelle.v1', version: TABELLE_VERSION, art: 'mydeadlift', bruecke: hash, merkmalVersion: mod.MERKMAL_VERSION, erstellt: new Date().toISOString(), faelle: out }
}

export function speichere(name, tab) {
  mkdirSync(AUSGABE, { recursive: true })
  const p = path.join(AUSGABE, `${name}.json`)
  writeFileSync(p, JSON.stringify(tab))
  return p
}
export function lade(name) {
  const p = path.join(AUSGABE, `${name}.json`)
  if (!existsSync(p)) throw new Error(`${p} fehlt — zuerst: node tools/motion-validation/zweistufig/tabelle.mjs ${name}`)
  return JSON.parse(readFileSync(p, 'utf8'))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const was = process.argv[2]
  const log = (s) => console.log(s)
  if (was === 'pruefsatz') {
    const t = await baueTabellePruefsatz({ fortschritt: log })
    log(`geschrieben: ${speichere('tabelle-pruefsatz', t)} (${t.faelle.length} Fälle)`)
  } else if (was === 'mydeadlift') {
    const t = await baueTabelleMydeadlift({ fortschritt: log })
    log(`geschrieben: ${speichere('tabelle-mydeadlift', t)} (${t.faelle.length} Läufe)`)
  } else {
    console.error('Aufruf: tabelle.mjs pruefsatz | mydeadlift')
    process.exit(2)
  }
}
