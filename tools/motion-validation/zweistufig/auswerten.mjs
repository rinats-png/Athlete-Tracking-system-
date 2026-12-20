/**
 * R13.22-N: Auswertung der Stufe-1-Varianten (direkt gegen zweistufig) auf dem V-Prüfsatz
 * (Entwicklung + Kalibrierung, nie Testgruppen) und den MyDeadlift-Entwicklungsvideos.
 *
 *   node tools/motion-validation/zweistufig/auswerten.mjs        # Zwischenspeicher aus tabelle.mjs nötig
 *
 * Ausgabe: /home/user/kydon-daten/_ergebnisse/r13-22n/ (Ergebnis-JSON, Ursachenmatrix CSV/JSON/MD),
 * Dashboard-Berichte nach _ergebnisse/berichte/r13-22n-*.json, kleine Repo-Kopien unter docs/r13/.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { lade, AUSGABE, ladeBruecke } from './tabelle.mjs'
import { entscheideAlle, fallErgebnisse, flach, mydeadliftErgebnis, rolle } from './loso.mjs'
import { FUSS_GRENZE, FUSS2_WECHSEL, REGEL_MERKMALE, STUFEN, STUFE1_VERSION, SICHT_BEIDSEITIG } from './stufe1.mjs'
import { alsCsv, ursachenZeilen } from './ursachen.mjs'
import { bericht, bootstrapPersonen, ereignisse, HERKUENFTE, je, median, negativKennzahlen, positivKennzahlen, r3, wilson } from '../mehrfach/kennzahlen.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HIER, '../../..')
const BERICHTE = '/home/user/kydon-daten/_ergebnisse/berichte'
const VARIANTEN = ['direkt', 'fuss', 'fuss2', 'regel', 'regel-sauber', 'logistisch']
const quote = (a, b) => (b > 0 ? a / b : null)
const schreibe = (pfad, obj) => {
  mkdirSync(path.dirname(pfad), { recursive: true })
  writeFileSync(pfad, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1) + '\n')
}

/** Zufällig richtige Gesamtzahl: erkannt = wahr, aber nicht alle Zählungen sind echte Wiederholungen. */
const zufaellig = (f) => !f.abgelehnt && f.wahr > 0 && f.erkannt === f.wahr && f.korrekt < f.wahr
const exakt = (f) => !f.abgelehnt && f.erkannt === f.wahr && f.korrekt === f.wahr

function positivStatistik(fs) {
  const aus = fs.filter((f) => !f.abgelehnt)
  const ev = ereignisse(aus)
  return {
    saetze: fs.length,
    zuverlaessigAuswertbar: r3(quote(aus.length, fs.length)),
    exakt: r3(quote(aus.filter(exakt).length, aus.length)),
    zufaelligRichtigeGesamtzahl: aus.filter(zufaellig).length,
    gesamtzahlRichtig: aus.filter((f) => f.erkannt === f.wahr).length,
    wahr: ev.wahr, erkannt: ev.erkannt, korrekt: ev.korrekt,
    falschPositiv: ev.falschPositiv, falschNegativ: ev.uebersehen,
    praezision: ev.praezision, trefferquote: ev.trefferquote, f1: ev.f1,
  }
}

/** Getrennte Auswertung (Auftragspunkt 5) für eine Menge positiver Fälle. */
function getrennt(pos) {
  const jePerson = je(pos, 'person', (x) => positivStatistik(x))
  const werte = Object.entries(jePerson).filter(([, v]) => v.trefferquote != null)
  const schlecht = werte.sort((a, b) => a[1].trefferquote - b[1].trefferquote)[0]
  const trefferJePerson = werte.map(([, v]) => v.trefferquote)
  return {
    gesamt: positivStatistik(pos),
    jeVideo: { saetze: pos.length, exakt: pos.filter(exakt).length, zufaelligRichtig: pos.filter(zufaellig).length, abgelehnt: pos.filter((f) => f.abgelehnt).length },
    jePerson,
    schlechtestePerson: schlecht ? { person: schlecht[0], trefferquote: schlecht[1].trefferquote, saetze: schlecht[1].saetze } : null,
    medianJePerson: { trefferquote: r3(median(trefferJePerson)), personen: trefferJePerson.length },
    jeUebung: je(pos, 'uebung', positivStatistik),
    jePerspektive: je(pos, 'perspektive', positivStatistik),
    jeQuelle: je(pos, 'quelle', positivStatistik),
    jeEreignis: ereignisse(pos.filter((f) => !f.abgelehnt)),
    bootstrapPerson: { trefferquote: bootstrapPersonen(pos.filter((f) => !f.abgelehnt), (x) => ereignisse(x).trefferquote), exakt: bootstrapPersonen(pos.filter((f) => !f.abgelehnt), (x) => quote(x.filter(exakt).length, x.length)) },
  }
}

/** Negativ-Kennzahlen nach Teilgruppen (fremde Bewegung, Teilwiederholung, Störung). */
const GRUPPEN = { 'fremde-bewegung': ['fremde_bewegung', 'fremde_regel', 'fremde_uebung'], teilwiederholung: ['nur_abbruch', 'federn', 'nur_teilwdh', 'abbruch'], stoerung: ['stoerung'] }
function negativGruppen(neg, bootstrap) {
  const out = {}
  for (const [g, kat] of Object.entries(GRUPPEN)) {
    const x = neg.filter((f) => kat.includes(f.kategorie))
    if (x.length) out[g] = negativKennzahlen(x, { bootstrap })
  }
  return out
}

/** Für die Fallzahl: wie viele Negativfälle braucht «obere Wilson-Grenze < Ziel» bei k beobachteten Fehlern? */
function fallzahlFuer(ziel, k = 0) {
  const z = 1.96
  for (let n = Math.max(10, k * 10); n < 20000; n++) {
    const p = k / n
    const d = 1 + (z * z) / n
    const oben = (p + (z * z) / (2 * n) + z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
    if (oben < ziel) return n
  }
  return null
}

function zielTabelle(negHerkunft) {
  const ziele = [['kurzfristig', 0.05], ['mittelfristig', 0.02], ['langfristig', 0.01]]
  const out = {}
  for (const [h, k] of Object.entries(negHerkunft)) {
    out[h] = ziele.map(([name, z]) => ({
      ziel: name, grenze: z, faelle: k.faelle, mitZaehlung: k.mitZaehlung, rate: k.fehlzaehlrate, wilson: k.wilson,
      punktErreicht: (k.fehlzaehlrate ?? 1) < z,
      nachgewiesen: k.wilson ? k.wilson.oben < z : false,
      // Fälle, die bei gleichbleibender Rate bzw. bei 0 Fehlern nötig wären
      faelleNoetigBeiNull: fallzahlFuer(z, 0),
      aussage: k.wilson && k.wilson.oben < z ? 'nachgewiesen (obere Wilson-Grenze unter dem Ziel)' : (k.fehlzaehlrate ?? 1) < z ? `Punktschätzung unter dem Ziel, aber nicht nachweisbar (obere Grenze ${k.wilson?.oben}; bei 0 Fehlern ≈ ${fallzahlFuer(z, 0)} Fälle nötig, hier ${k.faelle})` : 'nicht erreicht',
    }))
  }
  return out
}

const hashVon = (obj) => createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0, 16)

export async function auswerten({ bootstrap = true } = {}) {
  const tp = lade('tabelle-pruefsatz')
  const tm = lade('tabelle-mydeadlift')
  const reps = flach(tp, tm)
  const ergebnis = { schema: 'kydon.r13-22n.auswertung.v1', erstellt: new Date().toISOString(), stufe1Version: STUFE1_VERSION, merkmalVersion: tp.version ?? tp.merkmalVersion ?? null, zaehlungen: reps.length, varianten: {} }
  const alle = {}
  for (const art of VARIANTEN) {
    const { dec, key, modelle } = art === 'direkt' ? { dec: null, key: null, modelle: {} } : entscheideAlle(art, reps)
    const erg = await fallErgebnisse(tp, dec, key)
    const b = bericht(erg, { bootstrap })
    const md = mydeadliftErgebnis(tm, dec, key)
    const pos = erg.filter((f) => f.klasse === 'positiv' && f.regelArt === 'eigen')
    const neg = erg.filter((f) => f.klasse === 'negativ')
    const v = {
      negativ: Object.fromEntries(HERKUENFTE.map((h) => [h, b.negativ[h]?.gesamt])),
      negativGruppen: Object.fromEntries(HERKUENFTE.map((h) => [h, negativGruppen(neg.filter((f) => f.herkunft === h), bootstrap)])),
      negativJeKategorie: Object.fromEntries(HERKUENFTE.map((h) => [h, b.negativ[h]?.je.kategorie])),
      negativJeUebung: Object.fromEntries(HERKUENFTE.map((h) => [h, b.negativ[h]?.je.uebung])),
      positiv: Object.fromEntries(HERKUENFTE.map((h) => [h, b.positiv[h]?.gesamt])),
      getrennt: Object.fromEntries(HERKUENFTE.map((h) => [h, pos.some((f) => f.herkunft === h) ? getrennt(pos.filter((f) => f.herkunft === h)) : null])),
      verwandt: b.verwandt,
      mydeadlift: md,
      stufe1Entfernt: erg.reduce((s, f) => s + (f.stufe1?.entfernt ?? 0), 0),
      modelle,
    }
    ergebnis.varianten[art] = v
    alle[art] = { dec, key, erg }
  }
  ergebnis.ziele = Object.fromEntries(VARIANTEN.map((a) => [a, zielTabelle(Object.fromEntries(HERKUENFTE.map((h) => [h, ergebnis.varianten[a].negativ[h]]).filter(([, k]) => k)))]))

  // Positiv-Verlust gegenüber direkt: Zählungen (Ereignisse) und Sätze, die durch Stufe 1 verloren gehen
  ergebnis.positivVerlust = {}
  for (const art of VARIANTEN.filter((a) => a !== 'direkt')) {
    const d = alle.direkt.erg, x = alle[art].erg
    const je_ = {}
    for (const h of HERKUENFTE) {
      const a = d.filter((f) => f.klasse === 'positiv' && f.regelArt === 'eigen' && f.herkunft === h)
      const bb = x.filter((f) => f.klasse === 'positiv' && f.regelArt === 'eigen' && f.herkunft === h)
      if (!a.length) continue
      const ea = ereignisse(a.filter((f) => !f.abgelehnt)), eb = ereignisse(bb.filter((f) => !f.abgelehnt))
      const ex = (fs) => fs.filter(exakt).length
      je_[h] = { saetze: a.length, richtigeZaehlungenDirekt: ea.korrekt, richtigeZaehlungenZweistufig: eb.korrekt, verlorene: ea.korrekt - eb.korrekt, trefferquoteDirekt: ea.trefferquote, trefferquoteZweistufig: eb.trefferquote, exaktDirekt: ex(a), exaktZweistufig: ex(bb), saetzeMitVerlust: a.filter((f, i) => bb[i].korrekt < f.korrekt).length }
    }
    ergebnis.positivVerlust[art] = je_
  }

  // Ursachenmatrix: mit den Stufe-1-Entscheidungen der Variante «fuss2» (Leave-one-subject-out)
  const { mod: bruecke } = await ladeBruecke()
  const zeilen = await ursachenZeilen(tp, { rollen: rolle, bruecke, dec: alle.fuss2.dec, key: alle.fuss2.key })
  ergebnis.ursachen = { faelle: zeilen.length, zaehlungen: zeilen.reduce((s, z) => s + z.anzahlFehlzaehlungen, 0), jeHerkunft: Object.fromEntries(HERKUENFTE.map((h) => [h, zeilen.filter((z) => z.herkunft === h).length])) }
  return { ergebnis, zeilen, alle, tp, tm }
}

function ursachenMarkdown(zeilen, ergebnis) {
  const k = (x) => String(x ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')
  const kopf = '| Fall | Herkunft | Gewählte Regel | Tatsächliche Bewegung | Perspektive | Gelenke | Auslösung | Phase | Sicht | n | Rolle | Stufe 1 | Gegenmaßnahme |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|'
  const z = zeilen.map((r) => `| ${k(r.fall)} | ${r.herkunft} | ${k(r.gewaehlteRegel)} | ${k(r.ausgefuehrteBewegung)} | ${k(r.perspektive)} | ${k(r.beteiligteGelenke)} | ${k(r.ausloesendeRegel)} | ${k(r.bewegungsphase)} | ${r.sichtbarkeit.zyklus}/${r.sichtbarkeit.schlechtereSeite} | ${r.anzahlFehlzaehlungen} | ${r.rolle} | ${r.stufe1 ? `${r.stufe1.entfernt} entfernt` : '–'} | ${k(r.gegenmassnahme)} |`)
  return `# R13.22-N Ursachenmatrix der Fehlzählungen\n\nErzeugt von \`tools/motion-validation/zweistufig/auswerten.mjs\`. ${zeilen.length} Negativfälle mit mindestens einer Zählung (${ergebnis.ursachen.zaehlungen} Zählungen), Prüfsatz Entwicklung + Kalibrierung. Posenmodell im V-Satz: keines (Marker-Gelenkpunkte), siehe Spalte in der CSV.\n\n${kopf}\n${z.join('\n')}\n`
}

/** Festschreibung (wie verfahren-k.json): Verfahren, Parameter, Metriken, Entscheidungskriterien, Hash. */
export function festschreibung() {
  const verfahren = [
    { name: 'direkt', beschreibung: 'Zähler der App unverändert (Stufe 2 allein)' },
    { name: 'fuss', beschreibung: 'Stufe 1 fest: anhaltendes Abheben eines Fußes über der Grenze', merkmal: 'abhebenP80', einheit: 'Rumpflängen', grenze: FUSS_GRENZE, familien: ['beugen', 'huefte', 'ausfall'], sichtBeidseitig: SICHT_BEIDSEITIG },
    { name: 'fuss2', beschreibung: 'Stufe 1 fest, nachträglich nach Sichtung der 4 MediaPipe-Ausreißer festgelegt: anhaltendes Abheben UND wechselnde Fußhöhen-Differenz', merkmal: 'abhebenP80', grenze: FUSS_GRENZE, und: { merkmal: 'knoechelWechsel', grenze: FUSS2_WECHSEL }, familien: ['beugen', 'huefte', 'ausfall'], sichtBeidseitig: SICHT_BEIDSEITIG, kennzeichnung: 'nachträgliche Entwicklung' },
    { name: 'regel', beschreibung: 'Stufe 1 aus Quantilschranken der Trainings-Positiven je Familie, strengste Stufe mit innerer Retention ≥ 99 %', merkmale: REGEL_MERKMALE, stufen: STUFEN, sichtBeidseitig: SICHT_BEIDSEITIG },
    { name: 'regel-sauber', beschreibung: 'wie regel, beidseitige Merkmale schon ab Sichtbarkeit 0,5 (nur für saubere Punkte)', sichtBeidseitig: 0.5 },
    { name: 'logistisch', beschreibung: 'L2-logistische Regression auf Atypie-Merkmalen der Familie (Top-4 nach AUC auf der Trainingsfalte), Schwelle behält 99 % der Trainings-Positiven' },
  ]
  const festgelegt = {
    zweck: 'R13.22-N: festgelegte Verfahren für die spätere Endauswertung der zweistufigen Erkennung (Stufe 1 «mit der Übung vereinbar?» vor dem Zähler). Nicht von N ausgeführt: die Testgruppen gehören der unabhängigen Endauswertung.',
    stufe1Version: STUFE1_VERSION,
    verfahren,
    metriken: ['Anteil Negativfälle mit ≥ 1 Zählung (Wilson 95 %, Bootstrap über Personen)', 'Zählungen je Fall', 'Fehlzählungen je Minute Aufnahmezeit', 'Positiv: Trefferquote, Präzision, F1 je Ereignis, exakter Satzanteil', 'MyDeadlift: Anteil Videos mit genau einer Zählung je Punktquelle', 'getrennt je Video, Person, Übung, Perspektive, Ereignis; schlechteste Person; Median je Person; Anteil zuverlässig auswertbar'],
    entscheidungskriterien: {
      uebernahme: 'Stufe 1 gilt als empfohlen, wenn (a) die Negativ-Fehlzählrate der realen Herkunft gegenüber direkt sinkt und die Wilson-Intervalle sich nicht vollständig überdecken, (b) kein Positiv-Verlust > 1 Prozentpunkt Trefferquote je Herkunft, (c) kein Verlust exakter MyDeadlift-Videos > 2 Prozentpunkte je Punktquelle ohne Begründung, (d) keine Verschlechterung der schlechtesten Person.',
      ziele: { kurzfristig: 0.05, mittelfristig: 0.02, langfristig: 0.01, nachweis: 'obere Wilson-Grenze unter dem Ziel' },
      sperre: 'Testgruppen (MyDeadlift S04/S07, M S01/S06/S08, F05/F06/F10, N/P-Testgruppen, S: jedes fünfte Rezept) dürfen nicht zur Anpassung benutzt werden; Anpassung nur auf Entwicklung/Kalibrierung.',
    },
  }
  return { ...festgelegt, hash: hashVon(festgelegt) }
}

async function main() {
  const t0 = Date.now()
  const { ergebnis, zeilen, alle } = await auswerten()
  const ziel = AUSGABE
  schreibe(path.join(ziel, 'auswertung.json'), ergebnis)
  schreibe(path.join(ziel, 'ursachen/ursachenmatrix.json'), zeilen)
  schreibe(path.join(ziel, 'ursachen/ursachenmatrix.csv'), zeilen.length ? alsCsv(zeilen) : '')
  schreibe(path.join(ziel, 'ursachen/ursachenmatrix.md'), ursachenMarkdown(zeilen, ergebnis))
  const f = festschreibung()
  schreibe(path.join(HIER, 'verfahren-n.json'), f)

  // Dashboard-Berichte
  const metrik = ['fehlzaehlrate_real', 'fehlzaehlrate_real_veraendert', 'fehlzaehlrate_synthetisch', 'trefferquote_real', 'exakt_real', 'mydeadlift_mediapipe', 'mydeadlift_rtmpose_roh']
  const eintraege = VARIANTEN.map((a) => {
    const v = ergebnis.varianten[a]
    return { verfahren: a, uebung: 'V-Prüfsatz + MyDeadlift (Entwicklung)', fehlzaehlrate_real: v.negativ.real?.fehlzaehlrate, fehlzaehlrate_real_veraendert: v.negativ.real_veraendert?.fehlzaehlrate, fehlzaehlrate_synthetisch: v.negativ.synthetisch?.fehlzaehlrate, trefferquote_real: v.positiv.real?.trefferquote, exakt_real: v.positiv.real?.exakt.anteil, mydeadlift_mediapipe: r3(v.mydeadlift.mediapipe?.genau1 / v.mydeadlift.mediapipe?.videos), mydeadlift_rtmpose_roh: r3(v.mydeadlift['rtmpose-roh']?.genau1 / v.mydeadlift['rtmpose-roh']?.videos), n: v.negativ.real?.faelle }
  })
  schreibe(path.join(BERICHTE, 'r13-22n-verfahren.json'), { art: 'verfahrensvergleich', titel: 'R13.22-N: direkte Zählung gegen zweistufige Erkennung (Leave-one-subject-out)', metriken: metrik, eintraege })
  const altNeu = []
  for (const h of HERKUENFTE) {
    const d = ergebnis.varianten.direkt.negativ[h], n = ergebnis.varianten.fuss.negativ[h], r = ergebnis.varianten.regel.negativ[h]
    if (d) altNeu.push({ uebung: `Negativfälle ${h}: Stufe 1 fest (fuss)`, metrik: 'Fehlzählrate', alt: d.fehlzaehlrate, neu: n.fehlzaehlrate, n: d.faelle }, { uebung: `Negativfälle ${h}: Stufe 1 angepasst (regel, LOSO)`, metrik: 'Fehlzählrate', alt: d.fehlzaehlrate, neu: r.fehlzaehlrate, n: d.faelle })
  }
  schreibe(path.join(BERICHTE, 'r13-22n-alt-neu.json'), { art: 'alt-neu', titel: 'R13.22-N: Fehlzählrate vorher/nachher (kleiner ist besser)', eintraege: altNeu })
  const kennz = { art: 'kennzahlen', titel: 'R13.22-N: Negativ-Kennzahlen und Ziele je Variante', varianten: Object.fromEntries(VARIANTEN.map((a) => [a, { negativ: ergebnis.varianten[a].negativ, ziele: ergebnis.ziele[a] }])) }
  schreibe(path.join(BERICHTE, 'r13-22n-kennzahlen.json'), kennz)
  schreibe(path.join(BERICHTE, 'r13-22n-uebersicht.json'), { art: 'uebersicht', datensaetze: 3, personen: new Set(zeilen.map((z) => `${z.quelle}:${z.person}`)).size, videos: zeilen.length, verarbeitet: zeilen.length, wiederholungen_real: ergebnis.ursachen.zaehlungen })

  // kleine Repo-Kopien
  const kopie = path.join(REPO, 'docs/r13')
  schreibe(path.join(kopie, 'r13-22-ursachenmatrix.csv'), zeilen.length ? alsCsv(zeilen) : '')
  schreibe(path.join(kopie, 'r13-22-ursachenmatrix.json'), zeilen)
  const klein = { ...ergebnis, varianten: Object.fromEntries(Object.entries(ergebnis.varianten).map(([a, v]) => [a, { ...v, modelle: undefined }])) }
  schreibe(path.join(kopie, 'r13-22-auswertung.json'), klein)
  console.log(`fertig in ${Math.round((Date.now() - t0) / 1000)} s; Ursachenfälle ${zeilen.length}; Hash ${f.hash}`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main()
