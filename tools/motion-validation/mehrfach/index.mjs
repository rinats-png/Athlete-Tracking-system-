#!/usr/bin/env node
/**
 * R13.20-V: eine Zählvariante auf den Mehrfach-Prüfsatz anwenden und den
 * Kennzahlenbericht schreiben. Schnittstelle für die Pakete K und H.
 *
 *   npm run motion:mehrfach                                   # KYDON, aktueller Stand
 *   npm run motion:mehrfach -- --variante pfad/zu/variante.ts # eigene Variante (@kydon/… = src/)
 *   npm run motion:mehrfach -- --kydon-wurzel /pfad/alter-stand --name vor-r12-19
 *   npm run motion:mehrfach -- --manifest                     # Prüfsatz-Manifest neu schreiben
 *
 * Weitere Schalter: --name <kurz> · --gruppen entwicklung,kalibrierung ·
 * --quellen M,F,S · --repo (aggregierten Bericht nach docs/r13/mehrfach/) ·
 * --vergleich <bericht.json> (Bericht «alt-neu» gegen einen früheren Lauf) ·
 * --schnell (jeder fünfte Satz, nur zum Ausprobieren).
 *
 * Programmatisch: `import { werteAus } from './index.mjs'` →
 *   werteAus({ variante: 'kydon' | Pfad | Modul, kydonWurzel, gruppen, quellen }) → { ergebnisse, bericht, kopf }
 *
 * Rohwerte (je Fall) nur unter $KYDON_DATEN/_ergebnisse/r13-20v/<name>/; ins
 * Repository nur aggregierte Kennzahlen. Die Testgruppen (M: S01/S06/S08,
 * F: F05/F06/F10, S: jedes fünfte Rezept) bleiben gesperrt.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { bericht as kennzahlenBericht, HERKUENFTE } from './kennzahlen.mjs'
import { DATEN, fallHash, materialisiere, pruefsatz, synth, WURZEL } from './pruefsatz.mjs'
import { ladeVariante } from './variante.mjs'

const MANIFEST = new URL('./manifest.json', import.meta.url)
const AUSGABE = path.join(DATEN, '_ergebnisse/r13-20v')

/** Schlüssel der Aufnahme eines Falls: gleiche Aufnahme (auch Rauschen) unter verschiedenen Regeln. */
export function aufnahmeSchluessel(f) {
  const inhalt = f.quelle === 'S' ? `${JSON.stringify(f.szenario)}|${f.regelArt}` : `${f.satz}|${f.perspektive}|${f.fps}|${JSON.stringify(f.plan)}`
  return createHash('sha256').update(`${f.quelle}|${inhalt}`).digest('hex').slice(0, 16)
}

const zuletzt = { schluessel: null, aufnahme: null }
async function aufnahme(f, o) {
  const k = aufnahmeSchluessel(f)
  if (zuletzt.schluessel !== k) {
    zuletzt.aufnahme = await materialisiere(f, { ...o, rauschKeim: k })
    zuletzt.schluessel = k
  }
  // Marken und Wertungsfenster gehören zum Fall (dieselbe Aufnahme unter fremder Regel hat keine wahren Wdh.).
  return f.quelle === 'S' ? zuletzt.aufnahme : { ...zuletzt.aufnahme, markiert: f.markiert, fenster: f.fenster ?? null }
}

const FELDER = ['id', 'quelle', 'herkunft', 'klasse', 'kategorie', 'gruppe', 'person', 'uebung', 'perspektive', 'regel', 'regelArt']

/** Einen Fall mit einer Variante zählen und gegen die Marken halten. */
export function werteFallAus(f, a, variante, vergleiche) {
  const t0 = performance.now()
  const lauf = variante.zaehle(a.bilder, { regel: f.regel, seitenverhaeltnis: a.seitenverhaeltnis })
  const ms = performance.now() - t0
  const alle = (lauf.ereignisse ?? []).map((t, j) => ({ t, j }))
  const ev = a.fenster ? alle.filter((e) => e.t >= a.fenster.von && e.t < a.fenster.bis) : alle
  const markiert = (a.markiert ?? []).map((m) => ({ start: m.start, ende: m.ende, vollstaendig: m.vollstaendig }))
  const v = vergleiche(markiert, ev.map((e) => e.t), { abschnitte: a.abschnitte ?? [] })
  const zeiten = v.zuordnung.map((z) => {
    const m = a.markiert[z.markiert]
    const w = lauf.wdh?.[ev[z.ereignis].j]
    return {
      beginn: w ? w.startT - m.start : null,
      umkehr: w && w.turnT != null && m.tief != null ? w.turnT - m.tief : null,
      ende: w ? w.endT - m.ende : null,
      zaehlung: ev[z.ereignis].t - m.ende,
    }
  })
  const orte = {}
  for (const x of v.fehlzaehlungen) orte[x.ort] = (orte[x.ort] ?? 0) + 1
  const dauer = a.fenster ? a.fenster.bis - a.fenster.von : a.bilder.length ? a.bilder[a.bilder.length - 1].t - a.bilder[0].t : 0
  return {
    ...Object.fromEntries(FELDER.map((k) => [k, f[k]])),
    wahr: v.wahr,
    erkannt: ev.length,
    korrekt: v.korrekt,
    doppelt: v.doppelt,
    teilwdh: v.teilwdhGezaehlt,
    teilwdhMarkiert: markiert.filter((m) => m.vollstaendig === false).length,
    abgelehnt: ev.length === 0 && lauf.abgelehnt ? String(lauf.abgelehnt) : null,
    dauerS: Math.round(dauer * 100) / 100,
    zeiten,
    fehlOrte: orte,
    bilder: a.bilder.length,
    rechenMs: Math.round(ms * 10) / 10,
  }
}

/** Eine Variante auf den Prüfsatz anwenden. */
export async function werteAus({ variante = 'kydon', kydonWurzel, gruppen = ['entwicklung', 'kalibrierung'], quellen = ['M', 'F', 'S'], testFreigabe = false, schnell = false, fortschritt = () => {} } = {}) {
  const v = await ladeVariante(variante, kydonWurzel ? { kydonWurzel } : {})
  const { vergleicheZaehlung } = await synth()
  let faelle = await pruefsatz({ gruppen, quellen, testFreigabe })
  if (schnell) {
    const saetze = [...new Set(faelle.map((f) => f.satz))].filter((_, i) => i % 5 === 0)
    faelle = faelle.filter((f) => saetze.includes(f.satz))
  }
  const manifest = existsSync(MANIFEST) ? new Map(JSON.parse(readFileSync(MANIFEST)).faelle.map((f) => [f.id, f.hash])) : null
  const ergebnisse = []
  const abweichend = []
  const start = Date.now()
  let rechenMs = 0
  let bilder = 0
  for (let i = 0; i < faelle.length; i++) {
    const f = faelle[i]
    const a = await aufnahme(f, { testFreigabe })
    if (manifest?.has(f.id) && manifest.get(f.id) !== fallHash(a)) abweichend.push(f.id)
    const e = werteFallAus(f, a, v, vergleicheZaehlung)
    rechenMs += e.rechenMs
    bilder += e.bilder
    ergebnisse.push(e)
    if (i % 200 === 199) fortschritt(`${i + 1}/${faelle.length} Fälle (${((Date.now() - start) / 1000).toFixed(0)} s)`)
  }
  const kopf = {
    schema: 'kydon.r13-20.mehrfach.v1',
    art: 'mehrfach',
    variante: { name: v.name, herkunft: v.herkunft, hash: v.hash, kydonWurzel: v.kydonWurzel ? (v.kydonWurzel === WURZEL ? '.' : v.kydonWurzel) : null },
    pruefsatz: { manifestHash: manifest ? createHash('sha256').update(readFileSync(MANIFEST)).digest('hex').slice(0, 16) : null, faelle: faelle.length, gruppen, quellen, schnell, hashAbweichungen: abweichend.length, abweichendBeispiele: abweichend.slice(0, 5) },
    rechenaufwand: { bilder, zaehlerMs: Math.round(rechenMs), msJeBild: bilder ? Math.round((rechenMs / bilder) * 1000) / 1000 : null, hinweis: 'Zeit nur im Zähler der Variante (Node, eine CPU), ohne Erzeugung und Projektion; kein Gerätewert' },
    erstellt: new Date().toISOString(),
  }
  return { ergebnisse, bericht: { ...kopf, ...kennzahlenBericht(ergebnisse) }, kopf }
}

// --- Manifest ----------------------------------------------------------------------------------

/** Manifest des Prüfsatzes (ohne Rohreihen): je Fall Kennung, Herkunft, Gruppe, Klasse, wahre Zahl, Veränderung, Hash. */
export async function schreibeManifest({ fortschritt = () => {} } = {}) {
  const faelle = await pruefsatz({ gruppen: ['entwicklung', 'kalibrierung'] })
  const out = []
  for (let i = 0; i < faelle.length; i++) {
    const f = faelle[i]
    const a = await aufnahme(f, {})
    out.push({ id: f.id, quelle: f.quelle, herkunft: f.herkunft, klasse: f.klasse, kategorie: f.kategorie, gruppe: f.gruppe, person: f.person, uebung: f.uebung, perspektive: f.perspektive, regel: f.regel, regelArt: f.regelArt, wahr: f.wahr ?? a.markiert.filter((m) => m.vollstaendig).length, teilwdh: (a.markiert ?? []).filter((m) => !m.vollstaendig).length, dauerS: Math.round((a.bilder.at(-1)?.t ?? 0) * 10) / 10, veraenderung: f.veraenderung, beschreibung: f.beschreibung, hash: fallHash(a) })
    if (i % 200 === 199) fortschritt(`${i + 1}/${faelle.length}`)
  }
  const zaehle = (fs, k) => fs.reduce((m, f) => ({ ...m, [f[k]]: (m[f[k]] ?? 0) + 1 }), {})
  const s = await synth()
  const testS = s.synthRezepte().filter((r) => r.gruppe === 'test').length
  const manifest = {
    schema: 'kydon.r13-20.pruefsatz.v1',
    erstellt: new Date().toISOString(),
    hinweis: 'Rezepte und Hashes, keine Rohreihen. Bilder und Marken erzeugt tools/motion-validation/mehrfach/pruefsatz.mjs aus den Daten unter $KYDON_DATEN. Testgruppen nicht enthalten (gesperrt).',
    quellen: {
      M: { datensatz: 'Ermüdungs-Kniebeugen, Zenodo 23979972 (CC BY 4.0)', referenz: 'Wiederholungsmarken der Autoren (Markersystem 100 Hz)', split: 'referenz/split-m.json (Seed 20261220)', testGesperrt: ['S01', 'S06', 'S08'] },
      F: { datensatz: 'UI-PRMD, Vakanski et al. 2018 (PDDL 1.0)', referenz: 'Segmentierung der Autoren (Vicon 100 Hz), in der Folge wiedergefunden; Umkehrpunkt aus Beckenmarkern', split: 'mehrfach/split-f.json (Seed 20261220)', testGesperrt: ['F05', 'F06', 'F10'] },
      S: { datensatz: 'unabhängiger Generator tests/motion (Keime ab 71000)', referenz: 'Wahrheit des Generators', testGesperrt: `${testS} Rezepte (jedes fünfte)` },
    },
    umfang: {
      faelle: out.length,
      herkunft: zaehle(out, 'herkunft'),
      klasse: zaehle(out, 'klasse'),
      jeHerkunftUndKlasse: Object.fromEntries(HERKUENFTE.map((h) => [h, zaehle(out.filter((f) => f.herkunft === h), 'klasse')])),
      kategorie: zaehle(out, 'kategorie'),
      gruppe: zaehle(out, 'gruppe'),
      wiederholungenPositiv: Object.fromEntries(HERKUENFTE.map((h) => [h, out.filter((f) => f.herkunft === h && f.klasse === 'positiv').reduce((s2, f) => s2 + f.wahr, 0)])),
    },
    faelle: out,
  }
  // Kopf lesbar, Fälle je eine Zeile (kleinere Datei, gut zu vergleichen)
  const { faelle: liste, ...kopfteil } = manifest
  const kopfText = JSON.stringify(kopfteil, null, 1).replace(/\n}$/, '')
  writeFileSync(MANIFEST, `${kopfText},\n "faelle": [\n${liste.map((f) => `  ${JSON.stringify(f)}`).join(',\n')}\n ]\n}\n`)
  return manifest
}

// --- Dashboard-Berichte ------------------------------------------------------------------------

const KLASSEN = ['0', '1', '2–5', '6–10', '11–16', '> 16']
const klasseVon = (n) => (n === 0 ? 0 : n === 1 ? 1 : n <= 5 ? 2 : n <= 10 ? 3 : n <= 16 ? 4 : 5)

export function dashboardBerichte(name, b, ergebnisse, vorher = null) {
  const out = {}
  const u = b.umfang
  out.uebersicht = { art: 'uebersicht', titel: `Mehrfach-Prüfsatz (${name})`, datensaetze: new Set(ergebnisse.map((e) => e.quelle)).size, personen: new Set(ergebnisse.filter((e) => e.quelle !== 'S').map((e) => e.person)).size, videos: 0, verarbeitet: ergebnisse.length, wiederholungen_real: (u.real?.wiederholungen ?? 0) + (u.real_veraendert?.wiederholungen ?? 0), hinweis: 'Punktdaten aus Markern (M, F) und Generator (S), keine Videos; Testgruppen gesperrt' }
  const eintraege = []
  for (const h of HERKUENFTE) {
    const p = b.positiv[h]
    if (p) for (const [ue, k] of Object.entries(p.je.uebung)) eintraege.push({ verfahren: name, uebung: `${ue} · ${h}`, f1: k.f1, exakt: k.exakt.anteil, mae: k.maeZaehlung, abgelehnt: k.abgelehnt.anteil, fehlzaehlrate: null, n: k.saetze })
    const n = b.negativ[h]
    if (n) eintraege.push({ verfahren: name, uebung: `negativ · ${h}`, f1: null, exakt: null, mae: null, abgelehnt: null, fehlzaehlrate: n.gesamt.fehlzaehlrate, n: n.gesamt.faelle })
  }
  out.verfahren = { art: 'verfahrensvergleich', titel: `Mehrfachsätze und Negativbeispiele (${name})`, metriken: ['f1', 'exakt', 'mae', 'abgelehnt', 'fehlzaehlrate'], eintraege }
  for (const h of HERKUENFTE) {
    const fs = ergebnisse.filter((e) => e.herkunft === h && (e.klasse === 'negativ' || (e.klasse === 'positiv' && e.regelArt === 'eigen')) && !e.abgelehnt)
    if (!fs.length) continue
    const z = KLASSEN.map(() => KLASSEN.map(() => 0))
    for (const e of fs) z[klasseVon(e.wahr)][klasseVon(e.erkannt)]++
    out[`matrix-${h}`] = { art: 'verwechslungsmatrix', titel: `Satzzahl wahr gegen gezählt (${h}, ${name})`, quelle: h === 'synthetisch' ? 'synthetisch' : 'real', klassen: KLASSEN, zeilen: z }
  }
  if (vorher) {
    const ae = []
    for (const h of HERKUENFTE) {
      const a = vorher.positiv?.[h]
      const n = b.positiv[h]
      if (a && n) {
        for (const ue of Object.keys(n.je.uebung)) {
          const x = a.je.uebung[ue]
          const y = n.je.uebung[ue]
          if (!x || !y) continue
          ae.push({ uebung: `${ue} · ${h}`, metrik: 'F1', alt: x.f1, neu: y.f1, n: y.saetze }, { uebung: `${ue} · ${h}`, metrik: 'exakt', alt: x.exakt.anteil, neu: y.exakt.anteil, n: y.saetze })
        }
      }
      if (vorher.negativ?.[h] && b.negativ[h]) ae.push({ uebung: `negativ · ${h}`, metrik: 'Fehlzählrate', alt: vorher.negativ[h].gesamt.fehlzaehlrate, neu: b.negativ[h].gesamt.fehlzaehlrate, n: b.negativ[h].gesamt.faelle })
    }
    out['alt-neu'] = { art: 'alt-neu', titel: `${vorher.variante?.name ?? 'vorher'} (${vorher.name ?? ''}) gegen ${name}`, eintraege: ae }
  }
  return out
}

// --- CLI ---------------------------------------------------------------------------------------

function argumente(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue
    const n = argv[i + 1]
    a[argv[i].slice(2)] = n && !n.startsWith('--') ? (i++, n) : true
  }
  return a
}

export async function main(argv = process.argv.slice(2)) {
  const arg = argumente(argv)
  const log = (t) => process.stdout.write(`${t}\n`)
  if (arg.manifest) {
    const m = await schreibeManifest({ fortschritt: log })
    log(`Manifest: ${m.umfang.faelle} Fälle ${JSON.stringify(m.umfang.jeHerkunftUndKlasse)}`)
    return
  }
  if (arg['test-freigabe']) throw new Error('Testgruppen erst in der Endauswertung (R13-Q) — hier nicht freigegeben')
  const variante = arg.variante ?? 'kydon'
  const name = String(arg.name ?? (variante === 'kydon' ? (arg['kydon-wurzel'] ? `kydon-${path.basename(String(arg['kydon-wurzel']))}` : 'kydon-aktuell') : path.basename(String(variante)).replace(/\.[^.]+$/, '')))
  const { ergebnisse, bericht } = await werteAus({
    variante,
    kydonWurzel: arg['kydon-wurzel'] ? path.resolve(String(arg['kydon-wurzel'])) : undefined,
    gruppen: arg.gruppen ? String(arg.gruppen).split(',') : undefined,
    quellen: arg.quellen ? String(arg.quellen).split(',') : undefined,
    schnell: !!arg.schnell,
    fortschritt: log,
  })
  bericht.name = name
  const ordner = path.join(AUSGABE, name)
  mkdirSync(ordner, { recursive: true })
  writeFileSync(path.join(ordner, 'faelle.json'), JSON.stringify(ergebnisse))
  writeFileSync(path.join(ordner, 'bericht.json'), JSON.stringify(bericht, null, 1))
  const vorher = arg.vergleich ? JSON.parse(readFileSync(String(arg.vergleich))) : null
  const berichte = path.join(DATEN, '_ergebnisse/berichte')
  mkdirSync(berichte, { recursive: true })
  for (const [k, d] of Object.entries(dashboardBerichte(name, bericht, ergebnisse, vorher))) writeFileSync(path.join(berichte, `r13-20v-${name}-${k}.json`), JSON.stringify(d, null, 1))
  if (arg.repo) {
    const ziel = path.join(WURZEL, 'docs/r13/mehrfach')
    mkdirSync(ziel, { recursive: true })
    writeFileSync(path.join(ziel, `${name}.json`), JSON.stringify(bericht, null, 1) + '\n')
  }
  const kurz = Object.fromEntries(HERKUENFTE.map((h) => [h, { exakt: bericht.positiv[h]?.gesamt.exakt.anteil, f1: bericht.positiv[h]?.gesamt.f1, abgelehnt: bericht.positiv[h]?.gesamt.abgelehnt.anteil, fehlzaehlrate: bericht.negativ[h]?.gesamt.fehlzaehlrate }]))
  log(`${name}: ${ergebnisse.length} Fälle, Hash-Abweichungen ${bericht.pruefsatz.hashAbweichungen}\n${JSON.stringify(kurz, null, 1)}\nBericht: ${path.join(ordner, 'bericht.json')}`)
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => {
    console.error(e.stack ?? e.message)
    process.exit(1)
  })
}
