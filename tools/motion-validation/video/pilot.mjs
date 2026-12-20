#!/usr/bin/env node
/**
 * Pilotserie der adaptiven Extraktion (R13 Nachtrag Punkt 2/10): misst je Video
 * Wandzeit, CPU-Zeit, Spitzenspeicher (über messen.py, inkl. ffmpeg/Python)
 * und die Zahl der Bilder je Stufe. Ein Video nach dem anderen, mit `nice`.
 *
 *   node tools/motion-validation/video/pilot.mjs [--anzahl 10]
 *
 * Auswahl: nur Entwicklungsgruppe; gemischt nach Kategorie (GB/PB/LLK), Person
 * und – soweit vorhanden – nach dem Ergebnis des produktiven Laufs.
 * Ausgabe: /home/user/kydon-daten/_video/pilot-<datum>.json
 */
import path from 'node:path'
import { existsSync, statSync } from 'node:fs'
import { ERGEBNISSE, freigegeben, HIER, lauf, leseJson, PYTHON, schreibeJson, VIDEO_AUS } from './lib.mjs'

/** Ergebnisklasse des produktiven Laufs: '1', '0', '2+' oder 'offen' (noch kein Ergebnis). */
export function ergebnisKlasse(e, regel = 'deadlift') {
  const d = leseJson(path.join(ERGEBNISSE, e.datensatz, `${e.sha256}.json`))
  const r = d?.ergebnis?.auswertung?.regeln?.find((x) => x.regel === regel)
  if (!r) return 'offen'
  const n = r.summary.reps.length
  return n === 1 ? '1' : n === 0 ? '0' : '2+'
}

/**
 * Gemischte Pilotauswahl: zuerst seltene Ergebnisklassen (0, 2+), dann im
 * Wechsel Kategorie × Person, damit keine Gruppe überwiegt. Deterministisch.
 */
export function pilotAuswahl(eintraege, anzahl = 10) {
  const mitKlasse = eintraege.map((e) => ({ e, k: ergebnisKlasse(e), kat: e.labels?.kategorie ?? '?', p: e.person ?? '?' }))
  const aus = []
  const nimm = (x) => { if (x && !aus.includes(x) && aus.length < anzahl) aus.push(x) }
  for (const k of ['0', '2+']) mitKlasse.filter((x) => x.k === k).slice(0, 2).forEach(nimm)
  const gruppen = new Map()
  for (const x of mitKlasse) {
    const g = `${x.kat}|${x.p}`
    gruppen.set(g, [...(gruppen.get(g) ?? []), x])
  }
  // Kategorien reihum, Personen reihum: GB S01, PB S02, LLK S03, …
  const kats = ['GB', 'PB', 'LLK']
  const personen = [...new Set(mitKlasse.map((x) => x.p))].sort()
  for (let runde = 0; aus.length < anzahl && runde < 50; runde++) {
    for (let i = 0; i < personen.length && aus.length < anzahl; i++) {
      const kat = kats[(i + runde) % kats.length]
      const liste = gruppen.get(`${kat}|${personen[i]}`) ?? []
      // bevorzugt Videos mit vorhandenem Ergebnis, dann das erste
      nimm(liste.filter((x) => !aus.includes(x)).sort((a, b) => (a.k === 'offen') - (b.k === 'offen'))[0])
    }
  }
  return aus
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--anzahl')
  const anzahl = i > 0 ? Number(process.argv[i + 1]) : 10
  const auswahl = pilotAuswahl(freigegeben('mydeadlift'), anzahl)
  const zeilen = []
  for (const x of auswahl) {
    const r = lauf(PYTHON, ['-I', path.join(HIER, 'messen.py'), '--', 'node', path.join(HIER, 'vw.mjs'), 'stufen', x.e.sha256])
    const mess = JSON.parse(r.stdout.trim().split('\n').at(-1))
    let p = null
    try { p = JSON.parse(mess.stdout) } catch { p = null }
    const plan = p ?? leseJson(path.join(VIDEO_AUS, 'mydeadlift', x.e.sha256.slice(0, 16), 'plan.json'))
    zeilen.push({
      video: x.e.sha256.slice(0, 16),
      kategorie: x.kat,
      person: x.p,
      kydon: x.k,
      status: mess.status,
      wandS: mess.wandS,
      cpuS: mess.cpuS,
      cpuAnteil: mess.cpuAnteil,
      maxRssMb: mess.maxRssMb,
      bilderVideo: plan?.zahlen?.gesamtVideo ?? null,
      A: plan?.zahlen?.A, B: plan?.zahlen?.B, C: plan?.zahlen?.C, D: plan?.zahlen?.D,
      boegen: plan?.dateien?.length ?? null,
      bytesBoegen: (plan?.dateien ?? []).reduce((a, d) => a + (existsSync(d.datei) ? statSync(d.datei).size : 0), 0),
      planMs: plan?.planMs ?? null,
      zeichnenMs: plan?.zeichnenMs ?? null,
      fehler: mess.status ? mess.stderr.slice(-300) : null,
    })
    console.log(JSON.stringify(zeilen.at(-1)))
  }
  const datei = path.join(VIDEO_AUS, `pilot-${new Date().toISOString().slice(0, 10)}.json`)
  schreibeJson(datei, { format: 'kydon.r13v.pilot.v1', erstellt: new Date().toISOString(), umgebung: { kerne: 4, nice: 10, python: PYTHON }, zeilen })
  console.log('→', datei, existsSync(datei))
}
